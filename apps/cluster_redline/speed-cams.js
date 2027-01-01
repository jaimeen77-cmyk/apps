'use strict';
// Speed cameras from the public list (1.3.99): 공공데이터포털 전국무인교통단속카메라표준데이터, built into speed-cams-data.js
// by tools/speed-cams/build.py, read with the car's position from the lead-car helper (redline-lead 0.6.0+, Positioning
// currentLocation about once a second). For the vehicle alerts when the car's own navigation sends no camera events
// (it sends them only while it guides a route); worker.js prefers the navigation's own events when there are any.
//
// (1.6.55, the user) The way each camera faces, worked out from its place words and the map (tools/speed-cams/directions.py):
// certain, likely or not known. One facing the other way (more than 120 degrees off) is left out: always when certain, when
// likely only while the car keeps the limit (a wrong guess never leaves a speeding driver without the alert). With 'quiet'
// one not known also shows only over the limit. A section's start is left out only when certain: the section hangs on it.
// Once shown, a camera stays until it is passed, whatever the speed does (no flicker).
// A camera is taken when it lies ahead along the way the car is going (from
// its last fixes at least 10 m apart), within 25 m to the side, and getting nearer; it is let go once passed (20 m behind
// it), more than 40 m to the side, or not seen again for 5 s.
// (1.6.52, the user: from 1 km) At 80 km/h and more, cameras of 70 km/h and more show from 1 km: those are on such roads
// themselves, not on a side street. Further than 500 m the side allowed grows with the distance (the road bends a little),
// and a nearer camera always takes the place of the one followed.
// (1.6.69, the user: 500 m in town) All others show from 500 m at any speed; until 1.6.68 from 300 m below 80 km/h.
// Between fixes the distance is carried on with the car's speed. Nothing is written anywhere; positions are not kept.
// Section cameras: passing a section's start camera starts the section (its length from the list); the average speed is
// the distance driven over the time since, until the length (plus 300 m) is driven or its end camera is passed.
// (1.6.56) It also ends when the car has left the road: on the section the end camera is never further away, in a straight
// line, than what is left to drive (OFF_M to spare, and 5 % of what was driven). Without an end in the list there is no such check.
// (1.7.5, the user, helper 0.15.29) A file of the driver's own (my-cams.bin in the app's data folder, put there by the
// helper's /cams page) fills the list up on this car: a camera of the file with none of the list within 100 m that can check
// the same way is added, and a list camera not known to face one way gets it from the file, as 'likely' (still shown over the
// limit), where all of the file's within 25 m agree. The list's own places, limits and sections stay. Merged a slice each
// tick; until it is done, and when the file goes, the list alone.
// (1.7.32, the user, helper 0.15.49) The public list's newer CSV, uploaded the same way (pub-cams.bin): the list is brought up to it. A
// camera it still has keeps the list's own place and way (its limit follows the new list), one it no longer has goes, a new one comes
// without a way (or with that of the camera it took the place of, as 'likely'). Section starts and ends are kept: the sections hang on
// them. An older one than the list is not used. The driver's own file then fills up what came of it.
// (1.7.33, the user, with FineVu's consent) FineVu's (파인뷰) camera data comes with the app (fine-cams-data.js, tools/speed-cams/fill.js)
// and fills the list up the same way. A file of the driver's own takes its place.
// (1.7.103, the user) Until the app brings newer data: a file put on the car before the day of the app's data, or dated before it,
// is deleted and the app's data used. One sent from that day on stays.
const LAT_M = 110540, SIDE_M = 25, LET_GO_SIDE_M = 40, PASSED_M = 20, LOST_MS = 5000, HEAD_MIN_M = 10, FIX_STALE_MS = 4000;
// (1.6.53) 37 of the list's 490 section starts had their length written in metres, not km: 655 km, so the section stayed on
// the HUD until some section's end camera. None is longer than 30 km (한국도로공사, 2026-08: at most 28): taken as unknown.
const SECTION_MAX_M = 30000;
const NEAR_M = 500, KEEP_M = 300, FAST_KMH = 80, CELL = 0.01;
const FAR_M = 1000, FAR_LIMIT = 70, side = (m) => SIDE_M + Math.max(0, m - NEAR_M) * 0.1, letGoSide = (m) => LET_GO_SIDE_M + Math.max(0, m - NEAR_M) * 0.2;
const AWAY = 120, OFF_M = 700;
const F = { CHILD: 1, ELDER: 2, START: 4, END: 8, SIGNAL: 16 };
let table = null;
/** The cameras, decoded once: {n, lat[], lon[], limit[], flags[], len[] (m), cells: Map 'i|j' -> [indexes], date}. */
function load(data) {
    if (table && !data) return table;
    const d = data || require('./speed-cams-data'), b = Buffer.from(d.b64, 'base64'), n = Math.floor(b.length / (d.record || 12)), size = d.record || 12;
    const t = { n, date: d.date || null, moved: d.moved || '', lat: new Float64Array(n), lon: new Float64Array(n), limit: new Uint8Array(n), flags: new Uint8Array(n), len: new Uint32Array(n), way: new Uint8Array(n), cells: new Map() };
    for (let i = 0; i < n; i++) {
        const o = i * size; if (size > 12) t.way[i] = b[o + 12]; t.lat[i] = b.readInt32LE(o) / 1e6; t.lon[i] = b.readInt32LE(o + 4) / 1e6; t.limit[i] = b[o + 8]; t.flags[i] = b[o + 9]; t.len[i] = b.readUInt16LE(o + 10) * 10; if (t.len[i] > SECTION_MAX_M) t.len[i] = 0;
        const k = Math.floor(t.lat[i] / CELL) + '|' + Math.floor(t.lon[i] / CELL); let c = t.cells.get(k); if (!c) t.cells.set(k, c = []); c.push(i);
    }
    if (!data) table = t;
    return t;
}
const rad = Math.PI / 180;
// metres east (x) and north (y) from (lat0, lon0)
function local(lat0, lon0, lat, lon) { return [(lon - lon0) * Math.cos(lat0 * rad) * 111320, (lat - lat0) * LAT_M]; }
/** Whether camera i is left out for a car going `heading` at `speed` (km/h or null). */
function hidden(t, i, heading, speed, quiet) {
    const w = t.way[i], over = speed > t.limit[i], start = t.flags[i] & F.START;
    if (!w) return !!quiet && !over && !start;
    const off = Math.abs((heading - (w - 1) % 120 * 3 + 540) % 360 - 180);
    return off > AWAY && (w <= 120 || !over && !start);
}
const PUBLIC = 'pub-cams.bin', HIT_M = 30, HEIR_M = 100;
const MINE = 'my-cams.bin', MINE_HEAD = 16, MINE_SIZE = 12, MINE_MAX = 120000, ADD_M = 100, SAME_M = 25, AGREE = 60, SLICE = 500, LOOK_MS = 5000;
const FILES_FROM = Date.UTC(2026, 11, 20);
const turn = (a, b) => Math.abs((a - b + 540) % 360 - 180), wayOf = (w) => (w - 1) % 120 * 3;
const day = (s) => Number(String(s || '').replace(/-/g, '')) || 0, cell = (la, lo) => Math.floor(la / CELL) + '|' + Math.floor(lo / CELL);
function near(cells, la, lo, f) { const ci = Math.floor(la / CELL), cj = Math.floor(lo / CELL); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = cells.get((ci + a) + '|' + (cj + b)); if (c) for (let k = 0; k < c.length; k++) if (f(c[k])) return true; } return false; }
const apart = (la, lo, lb, lp) => { const d = local(la, lo, lb, lp); return Math.hypot(d[0], d[1]); };
/** pub-cams.bin's bytes as the list's columns; null when they are not one. */
function readPublic(b) {
    if (!b || b.length < MINE_HEAD || b.toString('ascii', 0, 4) !== 'RPUB' || b[4] !== 1) return null;
    const n = b.readUInt32LE(12); return n && n <= MINE_MAX && b.length === MINE_HEAD + n * MINE_SIZE ? { n, date: b.readUInt32LE(8) || 0, b } : null;
}
/** my-cams.bin's bytes: {n, date, at(i) -> [lat, lon, limit, kind, way]}; null when they are not one. */
function readMine(b) {
    if (!b || b.length < MINE_HEAD || b.toString('ascii', 0, 4) !== 'RCAM' || b[4] !== 1) return null;
    const n = b.readUInt32LE(12); if (!n || n > MINE_MAX || b.length !== MINE_HEAD + n * MINE_SIZE) return null;
    return { n, date: b.readUInt32LE(8) || 0, at: (i) => { const o = MINE_HEAD + i * MINE_SIZE; return [b.readInt32LE(o) / 1e6, b.readInt32LE(o + 4) / 1e6, b[o + 8], b[o + 9], b.readUInt16LE(o + 10) % 360]; } };
}
/** The file's header only, for the settings screen: {count, date, bytes, at} or null. */
function mineInfo(dir, which) {
    let fd = null;
    try { const p = require('path').join(dir, which || MINE), fs = require('fs'), st = fs.lstatSync(p); if (!st.isFile()) return null; fd = fs.openSync(p, 'r'); const h = Buffer.alloc(MINE_HEAD); fs.readSync(fd, h, 0, MINE_HEAD, 0);
        const n = h.readUInt32LE(12); return h.toString('ascii', 0, 4) === (which === PUBLIC ? 'RPUB' : 'RCAM') && h[4] === 1 && st.size === MINE_HEAD + n * MINE_SIZE ? { count: n, date: h.readUInt32LE(8), at: st.mtimeMs } : null;
    } catch (e) { return null; } finally { if (fd !== null) try { require('fs').closeSync(fd); } catch (e) {} }
}
/** (1.7.103) Whether a file of the driver's own, {date, at (ms, when it was put there)}, is older than the app's data of that day (YYYYMMDD).
 *  A time from before such files were (the car's clock not set yet) tells nothing: then the file stays unless its own date says it. */
function older(f, d) {
    if (!f || !d) return false; if (f.date && f.date < d) return true;
    const s = String(d), from = Date.UTC(+s.slice(0, 4), s.slice(4, 6) - 1, +s.slice(6)) - 9 * 3600000;   // the day's start in Korea
    return f.at >= FILES_FROM && f.at < from;
}
/** The list (load()'s) brought up to a newer public one (readPublic()'s), a slice at a time: step() -> the new table once done, else null. */
class Update {
    constructor(t, pub) {
        this.t = t; this.p = pub; this.at = 0; this.part = 0; this.cells = new Map(); this.hit = new Uint8Array(pub.n); this.keep = new Uint8Array(t.n); this.limit = Uint8Array.from(t.limit); this.gone = new Map(); this.o = null;
        this.n = 0; this.say = { count: pub.n, date: pub.date, added: 0, gone: 0, changed: 0 };
        const m = Buffer.from(t.moved || '', 'base64'); this.was = new Map(); for (let i = 0; i + 16 <= m.length; i += 16) { const k = m.readInt32LE(i) + '|' + m.readInt32LE(i + 4), l = this.was.get(k) || []; l.push([m.readInt32LE(i + 8) / 1e6, m.readInt32LE(i + 12) / 1e6]); this.was.set(k, l); }
    }
    lat(i) { return this.p.b.readInt32LE(MINE_HEAD + i * MINE_SIZE) / 1e6; }
    lon(i) { return this.p.b.readInt32LE(MINE_HEAD + i * MINE_SIZE + 4) / 1e6; }
    byte(i, k) { return this.p.b[MINE_HEAD + i * MINE_SIZE + k]; }
    put(la, lo, limit, flags, len, way) { const o = this.o, i = this.n++, k = cell(la, lo); o.lat[i] = la; o.lon[i] = lo; o.limit[i] = limit; o.flags[i] = flags; o.len[i] = len; o.way[i] = way; let c = o.cells.get(k); if (!c) o.cells.set(k, c = []); c.push(i); }
    step(most) {
        const t = this.t, p = this.p; let left = most || SLICE;
        for (; this.part < 4; this.part++, this.at = 0) {
            const end = this.part === 0 || this.part === 2 ? p.n : t.n;
            if (this.part === 3 && !this.o) { const n = t.n + p.n; this.o = { n: 0, date: t.date, moved: t.moved, lat: new Float64Array(n), lon: new Float64Array(n), limit: new Uint8Array(n), flags: new Uint8Array(n), len: new Uint32Array(n), way: new Uint8Array(n), cells: new Map(), pub: this.say }; }
            for (; this.at < end; this.at++) {
                if (left-- <= 0) return null;
                const i = this.at;
                if (this.part === 0) { const k = cell(this.lat(i), this.lon(i)); let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(i); } else if (this.part === 1) {
                    // the list's own: there still? by its place, or the one the public list has for it
                    const seen = new Set(), at = [[t.lat[i], t.lon[i]]].concat(this.was.get(Math.round(t.lat[i] * 1e6) + '|' + Math.round(t.lon[i] * 1e6)) || []);
                    at.forEach((a) => near(this.cells, a[0], a[1], (j) => { if (apart(a[0], a[1], this.lat(j), this.lon(j)) <= HIT_M) { this.hit[j] = 1; seen.add(this.byte(j, 8)); } return false; }));
                    if (seen.size || t.flags[i] & (F.START | F.END)) this.keep[i] = 1; else { this.say.gone++; const k = cell(t.lat[i], t.lon[i]); let g = this.gone.get(k); if (!g) this.gone.set(k, g = []); g.push(i); }
                    if (seen.size === 1 && !seen.has(t.limit[i])) { this.limit[i] = Array.from(seen)[0]; this.say.changed++; }
                } else if (this.part === 2) { if (!this.hit[i]) this.say.added++; } else if (this.keep[i]) this.put(t.lat[i], t.lon[i], this.limit[i], t.flags[i], t.len[i], t.way[i]);
            }
        }
        for (; this.at < p.n; this.at++) {
            if (left-- <= 0) return null;
            const i = this.at; if (this.hit[i]) continue;
            const la = this.lat(i), lo = this.lon(i); let w = 0, d0 = HEIR_M;
            near(this.gone, la, lo, (n) => { const d = apart(la, lo, t.lat[n], t.lon[n]); if (d <= d0 && t.limit[n] === this.byte(i, 8)) { d0 = d; w = t.way[n]; } return false; });
            this.put(la, lo, this.byte(i, 8), this.byte(i, 9), p.b.readUInt16LE(MINE_HEAD + i * MINE_SIZE + 10) * 10, w ? 121 + (w - 1) % 120 : 0);
        }
        this.o.n = this.n; ['lat', 'lon', 'limit', 'flags', 'len', 'way'].forEach((k) => { this.o[k] = this.o[k].slice(0, this.n); });
        return this.o;
    }
}
/** The list (load()'s) and the file (readMine()'s) together, a slice at a time: step() -> the new table once done, else null. */
class Merge {
    constructor(t, mine) { this.t = t; this.m = mine; this.i = 0; this.j = 0; this.cells = new Map(); this.add = []; this.way = Uint8Array.from(t.way); this.filled = 0; }
    step(most) {
        const t = this.t, m = this.m; let left = most || SLICE;
        // 1. the file's cameras: which are not in the list
        for (; this.i < m.n && left > 0; this.i++, left--) {
            const c = m.at(this.i), k = Math.floor(c[0] / CELL) + '|' + Math.floor(c[1] / CELL); let l = this.cells.get(k); if (!l) this.cells.set(k, l = []); l.push(c);
            const known = near(t.cells, c[0], c[1], (n) => { const d = local(c[0], c[1], t.lat[n], t.lon[n]); return Math.hypot(d[0], d[1]) <= ADD_M && (!t.way[n] || turn(wayOf(t.way[n]), c[4]) <= AWAY); });
            if (!known) this.add.push(c);
        }
        if (this.i < m.n) return null;
        // 2. the list's cameras without a way
        for (; this.j < t.n && left > 0; this.j++) {
            const n = this.j; if (t.way[n]) continue; left--;
            let w = null, d0 = Infinity, same = true;
            near(this.cells, t.lat[n], t.lon[n], (c) => { const v = local(t.lat[n], t.lon[n], c[0], c[1]), d = Math.hypot(v[0], v[1]); if (d > SAME_M) return false; if (w !== null && turn(w, c[4]) > AGREE) { same = false; return true; } if (d < d0) { d0 = d; w = c[4]; } return false; });
            if (w !== null && same) { this.way[n] = 121 + Math.round(w / 3) % 120; this.filled++; }
        }
        if (this.j < t.n) return null;
        // 3. the new table
        const n = t.n + this.add.length, grow = (T, a) => { const o = new T(n); o.set(a); return o; };
        const o = { n, date: t.date, lat: grow(Float64Array, t.lat), lon: grow(Float64Array, t.lon), limit: grow(Uint8Array, t.limit), flags: grow(Uint8Array, t.flags), len: grow(Uint32Array, t.len), way: grow(Uint8Array, this.way), cells: new Map(t.cells), pub: t.pub, [m.app ? 'fine' : 'mine']: { count: m.n, date: m.date, added: this.add.length, filled: this.filled } };
        const own = new Set();
        this.add.forEach((c, q) => { const i = t.n + q; o.lat[i] = c[0]; o.lon[i] = c[1]; o.limit[i] = c[2]; o.flags[i] = c[3]; o.way[i] = 1 + Math.round(c[4] / 3) % 120;
            const k = Math.floor(c[0] / CELL) + '|' + Math.floor(c[1] / CELL); if (!own.has(k)) { own.add(k); o.cells.set(k, (o.cells.get(k) || []).slice()); } o.cells.get(k).push(i); });
        return o;
    }
}
class SpeedCams {
    // data, fill: another list and another fill-up than the app's own (another list alone has none)
    constructor(data, fill) { this.quiet = false; this.data = data || null; this.fill = fill || !data; this.t = null; this.base = null; this.dir = null; this.lookAt = -Infinity; this.sig = undefined; this.pubSig = null; this.pubOld = null; this.mineOld = null; this.merge = null; this.update = null; this.reset(); }
    reset() { this.fix = null; this.anchor = null; this.heading = null; this.cam = null; this.section = null; this.lastAt = null; this.fixes = 0; }
    table() { if (!this.t) this.t = this.base = load(this.data); return this.t; }
    /** (1.7.33) FineVu's data that comes with the app, as readMine() gives it; null without. */
    fine() {
        if (this.fill === true) { let m = null, D = null; try { D = require('./fine-cams-data'); m = readMine(Buffer.from(D.b64, 'base64')); } catch (e) {} this.fill = m && Object.assign(m, { app: true, day: day(D.date || D.received) }); }
        return this.fill || null;
    }
    /** (1.7.5) The driver's own file, looked at every 5 s: merged in when it is new; when it is gone, FineVu's data again. */
    mine(now) {
        if (now - this.lookAt >= LOOK_MS) {
            this.lookAt = now; const sig = this.stamp(MINE), pub = this.stamp(PUBLIC);
            if (pub !== this.pubSig) {   // the list anew, then the driver's own file on it
                this.pubSig = pub; this.table(); const list = load(this.data), p = pub && this.file(PUBLIC, readPublic); this.merge = this.update = null; this.sig = undefined;
                this.pubOld = p && p.date < day(list.date) ? { count: p.n, date: p.date } : null;
                if (p && !this.pubOld) this.update = new Update(list, p); else this.rebase(list);
            }
            if (!this.update && sig !== this.sig) this.own(sig);
        }
        if (this.update) { const t = this.update.step(); if (t) { this.update = null; this.rebase(t); this.own(this.stamp(MINE)); } return; }
        if (this.merge) { const t = this.merge.step(); if (t) { this.merge = null; this.swap(t); } }
    }
    stamp(name) { try { const st = require('fs').lstatSync(require('path').join(this.dir, name)); return st.isFile() && st.size <= MINE_HEAD + MINE_MAX * MINE_SIZE ? st.size + '|' + st.mtimeMs + '|' + st.ino : null; } catch (e) { return null; } }
    file(name, read) { try { return read(require('fs').readFileSync(require('path').join(this.dir, name))); } catch (e) { return null; } }
    own(sig) { if (sig && this.drop()) sig = this.stamp(MINE); this.sig = sig; this.table(); const m = sig && !this.stale && this.file(MINE, readMine) || this.fine(); this.merge = m ? new Merge(this.base, m) : null; if (!m) this.swap(this.base); }
    /** (1.7.103) The driver's file older than the app's data: deleted (not used either where that fails). true when it was old. */
    drop() {
        const f = mineInfo(this.dir, MINE), a = this.fine(); this.stale = older(f, a && a.day); if (!this.stale) { this.mineOld = null; return false; }
        this.mineOld = { count: f.count, date: f.date }; try { require('fs').unlinkSync(require('path').join(this.dir, MINE)); } catch (e) {} return true;
    }
    // another list underneath: its numbers are others, so what is followed is found again
    rebase(t) { if (t === this.base) return; this.base = this.t = t; this.cam = null; this.section = null; }
    // the added ones come after the list's own, whose numbers stay: a camera followed or a section of the list goes on
    swap(t) { if (t === this.t) return; const n = this.base.n; this.t = t; if (this.cam && this.cam.i >= n) this.cam = null; if (this.section) this.section.ends = this.section.ends.filter((j) => j < n); }
    /** A position from the helper: {lat, lon, at} (the helper's own time; a new one each second or so). */
    position(p, now) {
        if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number' || p.valid === false) return;
        if (this.fix && this.fix.at === p.at) return;
        this.fix = { lat: p.lat, lon: p.lon, at: p.at, t: now }; this.fixes++;
        if (!this.anchor) { this.anchor = this.fix; return; }
        const [x, y] = local(this.anchor.lat, this.anchor.lon, p.lat, p.lon), d = Math.hypot(x, y);
        if (d >= HEAD_MIN_M) { this.heading = (Math.atan2(x, y) / rad + 360) % 360; this.anchor = this.fix; }
    }
    /** What shows now: {camera: {m, limit, zone, section, inside, avg, remain, over}} or null. speed: km/h (or null). */
    tick(now, speed) {
        const dt = this.lastAt === null ? 0 : Math.max(0, Math.min(2000, now - this.lastAt)) / 1000; this.lastAt = now;
        const v = typeof speed === 'number' && speed >= 0 ? speed / 3.6 : null; this.mine(now);
        if (this.section) {
            if (v !== null) this.section.driven += v * dt;
            this.section.time += dt;
            if (this.section.driven > this.section.len + 300 || this.left(now)) this.section = null;
        }
        if (!this.fix || now - this.fix.t > FIX_STALE_MS || this.heading === null) { this.cam = null; return this.view(speed); }
        // the car's place now: the last fix carried on along the heading with the speed
        const ahead = v !== null ? v * Math.max(0, now - this.fix.t) / 1000 : 0, h = this.heading * rad, ux = Math.sin(h), uy = Math.cos(h);
        const t = this.table(), lat0 = this.fix.lat, lon0 = this.fix.lon, fast = (speed || 0) >= FAST_KMH, reach = (i) => fast && t.limit[i] >= FAR_LIMIT ? FAR_M : NEAR_M;
        const along = (i) => { const [x, y] = local(lat0, lon0, t.lat[i], t.lon[i]); return [x * ux + y * uy - ahead, Math.abs(x * uy - y * ux)]; };
        const h0 = this.heading;
        // the camera followed: kept until passed, off to the side, or gone
        if (this.cam) {
            const [a, s] = along(this.cam.i);
            if (hidden(t, this.cam.i, h0, Infinity, false) || a < -PASSED_M || s > letGoSide(a) || a > this.cam.from + 100) {
                if (a < -PASSED_M && s <= LET_GO_SIDE_M) this.passed(this.cam.i);
                this.cam = null;
            } else { this.cam.m = Math.max(0, a); this.cam.seen = now; }
        }
        if (!this.cam || this.cam.m > KEEP_M) {
            const ci = Math.floor(lat0 / CELL), cj = Math.floor(lon0 / CELL); let best = null;
            for (let di = -1; di <= 1; di++) for (let dj = -2; dj <= 2; dj++) {
                const c = t.cells.get((ci + di) + '|' + (cj + dj)); if (!c) continue;
                for (const i of c) { const [a, s] = along(i); if (a > 0 && a <= reach(i) && s <= side(a) && (!best || a < best.m) && !hidden(t, i, h0, speed, this.quiet)) best = { i, m: a, seen: now, from: reach(i) }; }
            }
            if (!this.cam || best && best.i !== this.cam.i && best.m < this.cam.m - 1) this.cam = best;
        }
        return this.view(speed);
    }
    /** The end cameras a section starting at camera i can have: about its length away, not facing the other way. */
    ends(i) {
        const t = this.table(), out = [], L = t.len[i], n = Math.ceil(L / 850) + 1, ci = Math.floor(t.lat[i] / CELL), cj = Math.floor(t.lon[i] / CELL);
        for (let di = -n; di <= n; di++) for (let dj = -n; dj <= n; dj++) for (const j of t.cells.get((ci + di) + '|' + (cj + dj)) || []) {
            if (!(t.flags[j] & F.END)) continue;
            const [x, y] = local(t.lat[i], t.lon[i], t.lat[j], t.lon[j]), d = Math.hypot(x, y); if (d < L * 0.75 || d > L + 300) continue;
            const w = t.way[i], v = t.way[j]; if (w && v && Math.abs((((w - 1) % 120 - (v - 1) % 120) * 3 + 540) % 360 - 180) > AWAY) continue;
            out.push(j);
        }
        return out;
    }
    /** Whether the car has left the section's road: every end that was possible is now further away than what is left. */
    left(now) {
        const s = this.section, t = this.table(); if (!s.ends.length || !this.fix || now - this.fix.t > FIX_STALE_MS) return false;
        const rest = Math.max(0, s.len - s.driven) + OFF_M + s.driven * 0.05;
        s.ends = s.ends.filter((j) => { const [x, y] = local(this.fix.lat, this.fix.lon, t.lat[j], t.lon[j]); return Math.hypot(x, y) <= rest; });
        return !s.ends.length;
    }
    passed(i) {
        const t = this.table(), f = t.flags[i];
        if (f & F.START && t.len[i] > 0) this.section = { limit: t.limit[i], len: t.len[i], driven: 0, time: 0, ends: this.ends(i) };
        else if (f & F.END) this.section = null;
    }
    view(speed) {
        const t = this.t, s = this.section, c = this.cam, kmh = typeof speed === 'number' ? speed : null;
        if (s) {
            const avg = s.time >= 3 ? Math.round(s.driven / s.time * 3.6) : kmh;
            return { camera: { section: true, inside: true, limit: s.limit, avg, remain: Math.max(0, s.len - s.driven), over: avg !== null && avg > s.limit, zone: null } };
        }
        if (!c) return null;
        const f = t.flags[c.i], limit = t.limit[c.i];
        return { camera: { m: Math.round(c.m), from: c.from, limit, zone: f & F.CHILD ? 'child' : f & F.ELDER ? 'elder' : null, section: !!(f & F.START), inside: false, signal: !!(f & F.SIGNAL), over: kmh !== null && kmh > limit } };
    }
    status() { const t = this.t; return { mine: t && t.mine || null, fine: t && t.fine || null, pub: t && t.pub || null, pubOld: this.pubOld, mineOld: this.mineOld, reading: !!(this.merge || this.update), cameras: t ? t.n : null, date: t ? t.date : null, fixes: this.fixes, heading: this.heading === null ? null : Math.round(this.heading), quiet: this.quiet, following: !!this.cam, section: !!this.section }; }
}
module.exports = { readMine, readPublic, mineInfo, older, Update, Merge, MINE, PUBLIC, hidden, SpeedCams, load, local, F, NEAR_M, FAR_M, SIDE_M };
