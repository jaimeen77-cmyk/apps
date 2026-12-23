'use strict';
// The cut-in / pedestrian warning recording (1.3.100): road-alerts.log in the app's data folder, for checking the warnings
// (road-alerts.js) on the car. Off by default (QR log collection → Warning recording). While on, the last 25 s of the
// helper's camera frames are kept in memory; a warning writes 5 s before it and 3 s after it, "Save a miss" (a cut-in or
// a person the warning missed) writes the last 20 s at once. One JSON line a record: a header {clip, why, at, kind, id,
// helper, frames, keys}, then one line a frame {t (ms from the warning / the press), v (km/h), o: [[id, type, x, y, movement state]],
// ln: [[y, angle]]} (the 1.3.89 scene clips' shape, so the same tools read it). No position is written.
// At most 3 MB: road-alerts.log up to 1.5 MB, then it becomes road-alerts.log.1 (the older .1 goes) and a new one starts.
// Taken off the phone with QR log collection (the helper's page joins the two parts).
const path = require('path');
const KEEP_MS = 25000, BEFORE_MS = 5000, AFTER_MS = 3000, MISS_MS = 20000, PART_BYTES = 1.5 * 1024 * 1024, NAME = 'road-alerts.log';
const r2 = (v) => Math.round(v * 100) / 100;
class RoadLog {
    constructor(o) { o = o || {}; this.fs = o.fs || require('fs'); this.dir = o.dir || null; this.clock = o.clock || Date.now; this.version = o.version || ''; this.frames = []; this.pending = []; this.saved = 0; this.error = null; this.frameAt = null; }
    file() { return this.dir ? path.join(this.dir, NAME) : null; }
    /** One camera frame from the helper's message (kept only while recording). */
    // (1.4.21) with the traffic light alone (no lane lines), a frame of its light only; extra: {acc} (the ACC bytes, Cluster now)
    frame(m, speed, extra) {
        const cam = m && m.cam && Array.isArray(m.cam.objects) && typeof m.cam.at === 'number' ? m.cam : null, li = m && m.light && m.light.data && typeof m.light.at === 'number' ? m.light : null;
        const c = cam || (li ? { at: li.at, objects: [] } : null); if (!c || c.at === this.frameAt) return;
        this.frameAt = c.at;
        const lines = m.lane && m.lane.data && Array.isArray(m.lane.data.lines) ? m.lane.data.lines : [];
        const f = { at: c.at, v: typeof speed === 'number' ? Math.round(speed * 10) / 10 : null, o: c.objects.map((x) => [x.id, x.type, r2(x.x), r2(x.y)].concat(typeof x.mv === 'number' ? [x.mv] : [])), ln: lines.map((l) => [r2(l.y), typeof l.angle === 'number' ? r2(l.angle) : null]) };
        // (1.4.21) the camera's traffic light as sent: [id, arrow, direction, colour, status] (left / right arrows looked for);
        // the ACC's bytes as read (HUD · give way to ACC)
        if (li) { const t = li.data; f.tl = [t.id, t.arrow, t.dir, t.color, t.status]; }
        if (extra && extra.acc) f.acc = extra.acc;
        // (1.4.22) the turn signal as the car sent it: [direction read, notifications, the value] (another body's car)
        if (extra && extra.turn) f.tn = extra.turn;
        // (1.4.24) the Compass layout's position source, no position: see the header's keys
        if (extra && extra.cmp) f.cmp = extra.cmp;
        // (1.4.28) the car's weather recognition as sent: [state, received, its value]
        if (extra && extra.wx) f.wx = extra.wx;
        // (1.4.29) the park distance as sent (park-distance.js frame()): see the header's keys
        if (extra && extra.pd) f.pd = extra.pd;
        // (1.4.42) the side distances (FASuS side protection, left and right, as sent; for the cut-in / pedestrian warnings)
        if (extra && extra.sp) f.sp = extra.sp;
        this.frames.push(f);
        while (this.frames.length && c.at - this.frames[0].at > KEEP_MS) this.frames.shift();
        // a warning's record is written once its 3 s after have come
        this.pending = this.pending.filter((p) => { if (c.at - p.at < AFTER_MS) return true; this.write(p, this.frames.filter((f) => f.at >= p.at - BEFORE_MS && f.at <= p.at + AFTER_MS)); return false; });
    }
    /** A warning (road-alerts.js frame()'s hit): written 3 s later. */
    warned(hit, at) { if (hit && !this.pending.some((p) => p.id === hit.id && Math.abs(p.at - at) < 1000)) this.pending.push({ at, why: hit.kind, kind: hit.kind, id: hit.id }); }
    /** "Save a miss": the last 20 s now. */
    miss() { const last = this.frames.length ? this.frames[this.frames.length - 1].at : null; if (last === null) { this.error = 'no frames'; return false; } this.write({ at: last, why: 'miss' }, this.frames.filter((f) => f.at >= last - MISS_MS)); return true; }
    /** (1.6.38) One line of its own ({why, at, app, ...the values}): the moving-off alert's steps. */
    note(o) {
        const file = this.file(); if (!file || !o) return;
        try { this.fs.appendFileSync(file, JSON.stringify(Object.assign({ why: o.why || 'note', at: new Date(this.clock()).toISOString(), app: this.version }, o)) + '\n'); this.error = null; } catch (e) { this.error = String(e && e.message || e).slice(0, 80); }
    }
    write(p, frames) {
        const file = this.file(); if (!file || !frames.length) return;
        const head = { clip: (this.saved + 1), why: p.why, at: new Date(this.clock()).toISOString(), kind: p.kind || null, id: p.id === undefined ? null : p.id, app: this.version, frames: frames.length, keys: 'o: [id, type, x, y, the camera\'s movement state as sent (1.6.63)]; ln: [y, angle]; tl: [id, arrow, direction, colour, status] (the traffic light); acc: the ACC bytes; tn: [turn signal read, received, its value]; cmp: [helper, position service, offered, received, map valid, map bytes, raw valid, raw fix, taken, invalid, none, last step m, heading] (no position); wx: [weather recognition, received, its value]; pd: [park distance subscription, rear, front, left, right, PDC on, helper probe, helper rear hex, front hex, left hex, right hex, PDC on hex, weather hex]; sp: [side protection left hex, right hex] (6 sectors each, cm; 253 none, 254 not measured)' };
        const text = [JSON.stringify(head)].concat(frames.map((f) => JSON.stringify(Object.assign({ t: f.at - p.at, v: f.v, o: f.o, ln: f.ln }, f.tl ? { tl: f.tl } : {}, f.acc ? { acc: f.acc } : {}, f.tn ? { tn: f.tn } : {}, f.cmp ? { cmp: f.cmp } : {}, f.wx ? { wx: f.wx } : {}, f.pd ? { pd: f.pd } : {}, f.sp ? { sp: f.sp } : {})))).join('\n') + '\n';
        try {
            let size = 0; try { size = this.fs.statSync(file).size; } catch (e) {}
            if (size + text.length > PART_BYTES && size > 0) { try { this.fs.unlinkSync(file + '.1'); } catch (e) {} this.fs.renameSync(file, file + '.1'); }
            this.fs.appendFileSync(file, text); this.saved++; this.error = null;
        } catch (e) { this.error = String(e && e.message || e).slice(0, 80); }
    }
    /** The recording off: what is kept in memory goes (the files stay until Delete logs). */
    stop() { this.frames = []; this.pending = []; this.frameAt = null; }
    /** Delete logs: road-alerts.log and (others) the files named, each with every older part (1.6.62, the user: .1 and any after it). */
    clear(others) {
        const names = [NAME].concat(others || []), dir = this.dir; let n = 0;
        let all = []; try { if (dir) all = this.fs.readdirSync(dir); } catch (e) {}
        const part = (f) => { const m = /^(.+)\.\d+$/.exec(f); return !!m && names.indexOf(m[1]) >= 0; };
        if (dir) names.concat(all.filter(part)).forEach((x) => { try { this.fs.unlinkSync(path.join(dir, x)); n++; } catch (e) {} });
        this.saved = 0; return n;
    }
    size() { const file = this.file(); let k = null; if (file) [file + '.1', file].forEach((p) => { try { k = (k || 0) + this.fs.statSync(p).size; } catch (e) {} }); return k; }
    status() { return { saved: this.saved, kept: this.frames.length, pending: this.pending.length, size: this.size(), error: this.error }; }
}
module.exports = { RoadLog, NAME, PART_BYTES, BEFORE_MS, AFTER_MS, MISS_MS };
