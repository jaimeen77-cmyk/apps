'use strict';
// redline-lead 0.10.2: the parking distance (PDC) for a HUD picture? (the user: look for it as root). QR log collection ->
// pdc-probe.txt. Read only: the car's own descriptions of its parking services (ParkDistanceInformation, PDCFunctions,
// as services.js reads them) give each field's and event's id, group and layout; one redline-someip (our read-only
// subscriber) listens to them for PROBE_MS, and what came is written up: how many, the first and the latest payloads
// (hex), and each one's layout. Nothing is asked of the car but these notifications; nothing is kept on disk.
// The first request starts it ("put the car in reverse or near a wall now, then fetch again"); the result is kept 10 min.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = '/var/opt/public/oap', WANT = /ParkDistanceInformation|PDCFunctions/i, PROBE_MS = 60000, KEEP_MS = 600000, FIRST = 4, MAX_PAYLOAD = 512;
const BIN = process.env.REDLINE_SOMEIP || path.join(__dirname, 'redline-someip');
const hex = (n) => '0x' + Number(n).toString(16);
/** The parking interfaces' descriptions: [{name, serviceId, major, instance, items: [{name, kind, id, group, schema}]}] */
function describe(root) {
    const out = [], seen = new Set(), list = (p) => { try { return fs.readdirSync(p); } catch (e) { return []; } };
    for (const app of list(root || ROOT).filter((n) => /^oap_\d+$/.test(n)).sort()) {
        const dir = path.join(root || ROOT, app, 'someipInterfaces');
        for (const f of list(dir).filter((n) => /\.json$/.test(n) && WANT.test(n))) {
            let j = null; try { const st = fs.lstatSync(path.join(dir, f)); if (st.isFile() && st.size < 2 * 1024 * 1024) j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) {}
            if (!j || typeof j.serviceId !== 'number' || seen.has(j.serviceId)) continue;
            seen.add(j.serviceId);
            const inst = j.instances && typeof j.instances === 'object' ? Number(Object.keys(j.instances)[0]) || 1 : 1, items = [];
            // a field's notification: its notifier {id, groups} (or the field's own id / groups); an event: {id, groups}
            Object.keys(j.fields || {}).forEach((n) => { const v = j.fields[n] || {}, nt = v.notifier || v.notification || v;
                const id = nt.id !== undefined ? nt.id : nt.eventId, g = (nt.groups || nt.eventGroups || v.groups || [])[0];
                if (typeof id === 'number' && typeof g === 'number') items.push({ name: n, kind: 'field', id, group: g, schema: v.schema || nt.schema || null }); });
            Object.keys(j.events || {}).forEach((n) => { const v = j.events[n] || {}, g = (v.groups || [])[0];
                if (typeof v.id === 'number' && typeof g === 'number') items.push({ name: n, kind: 'event', id: v.id, group: g, schema: v.schema || null }); });
            out.push({ name: j.name || f, serviceId: j.serviceId, major: j.version && j.version.major !== undefined ? j.version.major : 1, instance: inst, items, app });
        }
    }
    return out;
}
/** redline-someip's specs: one a (group, field or event) */
function specs(ifs) {
    const out = [];
    ifs.forEach((s) => { const by = {}; s.items.forEach((it) => { const k = it.group + (it.kind === 'field' ? ':f' : ''); (by[k] = by[k] || { g: it.group, f: it.kind === 'field', ids: [] }).ids.push(hex(it.id)); });
        Object.keys(by).forEach((k) => { const b = by[k]; out.push([hex(s.serviceId), s.instance, s.major, b.g, b.ids.join(',')].join(':') + (b.f ? ':f' : '')); }); });
    return out;
}
class PdcProbe {
    constructor(root, clock, bin) { this.root = root || null; this.clock = clock || Date.now; this.bin = bin || BIN; this.run = null; this.result = null; }
    start() {
        const now = this.clock(), ifs = describe(this.root), sp = specs(ifs), run = { at: now, ifs, specs: sp, got: {}, avail: {}, child: 'none', lines: 0 };
        this.run = run; this.result = null;
        if (!sp.length) { run.child = 'nothing to listen to'; return; }
        let c; try { c = spawn(this.bin, sp, { stdio: ['pipe', 'pipe', 'ignore'] }); } catch (e) { run.child = 'error: ' + (e.message || e); return; }
        run.child = 'listening'; let buf = '';
        c.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); this.line(run, l); } if (buf.length > 1e6) buf = ''; });
        c.on('error', (e) => { run.child = 'error: ' + (e.message || e); });
        c.on('exit', () => { if (run.child === 'listening') run.child = 'ended'; });
        run.stop = () => { try { c.stdin.end(); } catch (e) {} setTimeout(() => { try { c.kill('SIGTERM'); } catch (e) {} }, 1000); };
        run.timer = setTimeout(() => this.finish(run), PROBE_MS); if (run.timer.unref) run.timer.unref();
    }
    line(run, l) {
        run.lines++; const p = l.split(' ');
        if (p[0] === 'av') { run.avail[p[1]] = p[3] === '1'; return; }
        if (p[0] !== 'ev' || p.length < 4) return;
        const k = p[1] + ' ' + p[2], g = run.got[k] || (run.got[k] = { n: 0, first: [], last: null }), h = p[3].slice(0, MAX_PAYLOAD * 2);
        g.n++; if (g.first.length < FIRST && g.first.indexOf(h) < 0) g.first.push(h); g.last = h;
    }
    finish(run) { if (run.stop) run.stop(); run.done = this.clock(); if (this.run === run) { this.result = run; this.run = null; } }
    /** The text for the phone: starts a run when none is going or kept */
    read() {
        const now = this.clock();
        if (this.result && now - this.result.done > KEEP_MS) this.result = null;
        if (!this.run && !this.result) { this.start(); if (this.run && this.run.child !== 'listening') this.finish(this.run); }
        return Buffer.from(this.text(this.run || this.result, now), 'utf8');
    }
    text(r, now) {
        const left = r.done ? 0 : Math.max(0, Math.round((r.at + PROBE_MS - now) / 1000));
        const L = ['# Cluster Redline helper · parking distance (PDC) probe, read only · ' + new Date(now).toISOString(),
            r.done ? '# Done (' + Math.round((r.done - r.at) / 1000) + ' s). Fetch again after 10 min for a new run.'
                : '# Listening: ' + left + ' s left. Now put the car in reverse, or drive slowly near a wall or a car so the parking sensors sound; then fetch this page again.',
            '# subscriber: ' + r.child + ' · lines ' + r.lines, ''];
        if (!r.ifs.length) L.push('No parking service description found on this car (ParkDistanceInformation / PDCFunctions).');
        r.ifs.forEach((s) => {
            L.push(s.name + '  ' + hex(s.serviceId) + '  v' + s.major + '  instance ' + s.instance + '  [' + s.app + ']  offered: ' + (r.avail[hex(s.serviceId)] === undefined ? '?' : r.avail[hex(s.serviceId)] ? 'yes' : 'no'));
            s.items.forEach((it) => {
                const g = r.got[hex(s.serviceId) + ' ' + hex(it.id)];
                L.push('  ' + it.kind + ' ' + it.name + '  ' + hex(it.id) + ' group ' + it.group + '  received ' + (g ? g.n : 0));
                if (g) { g.first.forEach((h, i) => L.push('    first' + (i + 1) + ' ' + h)); if (g.last) L.push('    latest ' + g.last); }
                if (it.schema) { let sc = JSON.stringify(it.schema); if (sc.length > 3000) sc = sc.slice(0, 3000) + '…'; L.push('    layout ' + sc); }
            });
            L.push('');
        });
        L.push('specs: ' + r.specs.join(' '));
        return L.join('\n') + '\n';
    }
}
module.exports = { PdcProbe, describe, specs, PROBE_MS };
