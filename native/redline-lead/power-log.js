'use strict';
// redline-lead 0.14.13 (app 1.5.110, the user: "can Comfort's carOn serve HUD Redline's engine-off?"): power.log, a value
// check of the car's power-off, written as root into the app's data folder while the app's power-off check is on
// ({t: 'cmd', power: {ev: [...]}} every second). One JSON line per change, each with its own time (ms):
//   - car: the head unit's Lifecycle (powerStateDetailed, powerStateDetailedExternal) and VehicleCondition (every field
//     it describes with a notifier), raw hex, read here as root (subscribed only: nothing is sent to the car);
//   - comfort: carOn and parked from IterioDev's Comfort, when it is installed: its socket's documented JSON lines, one
//     {op:'get'} on connecting (Comfort then pushes each change), nothing else sent; none of its code is here;
//   - app: what the app saw change (the engine running / stopped by its rpm, the gear, the HUD and the cluster there,
//     the greeting's last), with the app's own times.
// Kept for KEEP_MS after the app last asked: the app (and its HUD) may go before the car's power state does.
// At most 2 MB: power.log up to 1 MB, then it becomes power.log.1.
const fs = require('fs'), net = require('net'), path = require('path'), { specs, describe } = require('./probe');
const NAME = 'power.log', PART = 1024 * 1024, KEEP_MS = 120000, COMFORT = '/run/iteriodev-comfort/ctl.sock', RETRY_MS = 10000;
const LIFECYCLE = 'de.bmw.infotainment.lifecycle.lifecycle.Lifecycle', CONDITION = 'de.bmw.infrastructure.VehicleCondition';
const TARGETS = [[LIFECYCLE, ['powerStateDetailed', 'powerStateDetailedExternal']], [CONDITION, null]];
// a field changing this often (more than BUSY changes in a minute) is written at most every 10 s
const BUSY = 30, BUSY_MS = 10000, LONG = 256;

/** The fields of a description, as named there (an object of fields or a list of {name}). */
function fieldNames(j) {
    const f = j && j.fields; if (!f) return [];
    return Array.isArray(f) ? f.map((x) => x && x.name).filter((n) => typeof n === 'string') : Object.keys(f);
}

class PowerLog {
    constructor(root, options) {
        const o = options || {};
        this.root = root; this.sock = o.socketPath || COMFORT; this.connect = o.connect || net.createConnection;
        this.reset();
    }
    reset() {
        if (this.socket) try { this.socket.destroy(); } catch (e) {}
        clearTimeout(this.retry);
        this.on = false; this.dir = null; this.askedAt = 0; this.list = []; this.missing = []; this.values = {}; this.busy = {};
        this.lines = 0; this.error = null; this.child = 'off'; this.socket = null; this.retry = null; this.queue = [];
        this.comfort = { state: 'off', carOn: null, parked: null, error: null };
    }
    /** The redline-someip specs (after the app first asks). */
    start() {
        const t = TARGETS.map(([iface, fields]) => [iface, fields || fieldNames(describe(iface, this.root))]).filter((x) => x[1].length);
        const r = specs(this.root, {}, t); this.list = r.list; this.missing = r.missing.concat(t.length < TARGETS.length ? [CONDITION + ': no description'] : []);
        return r.list.map((s) => s.spec);
    }
    /** The app's command: {power: {ev: [...]}} with dir its (checked) data folder. Returns true when the log starts. */
    ask(power, dir, now) {
        this.askedAt = now; if (dir) this.dir = dir;
        const ev = power && Array.isArray(power.ev) ? power.ev.slice(0, 50) : [];
        ev.forEach((e) => { if (e && typeof e === 'object' && typeof e.k === 'string') this.add({ t: num(e.t) ? e.t : now, src: 'app', k: e.k.slice(0, 20), v: plain(e.v) }); });
        if (this.on) return false;
        this.on = true; this.add({ t: now, src: 'log', k: 'start', v: power && power.ver ? String(power.ver).slice(0, 20) : null });
        this.openComfort();
        return true;
    }
    /** Asked within KEEP_MS? */
    wanted(now) { return this.on && now - this.askedAt <= KEEP_MS; }
    add(e) { this.queue.push(e); if (this.queue.length > 500) this.queue.shift(); }
    /** A redline-someip line ('ev <sid> <event> <hex>', 'av ...', 'ok', 'error ...'). */
    line(l, now) {
        const p = String(l).split(' ');
        if (p[0] === 'ok') { this.child = 'registered'; return; }
        if (p[0] === 'error') { this.child = 'error'; return; }
        if (p[0] === 'av' && p.length >= 4) { this.add({ t: now, src: 'car', k: 'offered ' + p[1], v: p[3] === '1' }); return; }
        if (p[0] !== 'ev' || p.length < 4) return;
        const s = this.list.find((x) => '0x' + x.sid.toString(16).padStart(4, '0') === p[1] && '0x' + x.event.toString(16).padStart(4, '0') === p[2]); if (!s) return;
        const h = /^[0-9a-f]*$/i.test(p[3]) ? p[3].slice(0, LONG * 2).toLowerCase() : '';
        const v = this.values[s.field] || (this.values[s.field] = { n: 0, hex: null, at: null, logged: null, loggedAt: 0, changes: [] });
        v.n++; v.at = now;
        if (h === v.hex) return;
        v.hex = h; v.changes.push(now); while (v.changes.length && now - v.changes[0] > 60000) v.changes.shift();
        const busy = v.changes.length > BUSY;
        if (busy && now - v.loggedAt < BUSY_MS) { this.busy[s.field] = true; return; }
        v.logged = h; v.loggedAt = now;
        this.add({ t: now, src: 'car', k: s.iface.split('.').pop() + '.' + s.field, v: h, busy: busy || undefined });
    }
    /** Comfort's socket: {op:'get'} once, then the pushed status lines; carOn / parked written when they change. */
    openComfort() {
        if (!this.on || this.socket) return;
        let s; try { s = this.connect(this.sock); } catch (e) { return this.comfortLost(e); }
        this.socket = s; let buf = '';
        if (s.setEncoding) s.setEncoding('utf8');
        s.on('connect', () => { this.comfort.state = 'connected'; this.comfort.error = null; try { s.write(JSON.stringify({ op: 'get' }) + '\n'); } catch (e) {} });
        s.on('data', (d) => {
            buf += d; if (buf.length > 1e6) buf = '';
            let i;
            while ((i = buf.indexOf('\n')) >= 0) {
                const l = buf.slice(0, i); buf = buf.slice(i + 1);
                let m = null; try { m = JSON.parse(l); } catch (e) { continue; }
                const st = m && m.state; if (!st || typeof st !== 'object') continue;
                const now = Date.now();
                ['carOn', 'parked'].forEach((k) => {
                    const v = typeof st[k] === 'boolean' ? st[k] : null;
                    if (v !== this.comfort[k]) { this.comfort[k] = v; this.add({ t: now, src: 'comfort', k, v }); }
                });
            }
        });
        s.on('error', (e) => { this.comfort.error = e.code || e.message; });
        s.on('close', () => this.comfortLost());
    }
    comfortLost(e) {
        if (e) this.comfort.error = e.code || e.message;
        const was = this.comfort.state;
        this.socket = null; this.comfort.state = this.comfort.error === 'ENOENT' ? 'none' : 'off';
        if (was === 'connected') this.add({ t: Date.now(), src: 'comfort', k: 'closed', v: this.comfort.error || null });
        this.comfort.carOn = this.comfort.parked = null;
        if (this.on) { clearTimeout(this.retry); this.retry = setTimeout(() => this.openComfort(), RETRY_MS); if (this.retry.unref) this.retry.unref(); }
    }
    /** Once a second: the lines gathered since (the first one says what is subscribed). */
    write() {
        if (!this.dir || !this.queue.length) return false;
        const q = this.queue.sort((a, b) => a.t - b.t); this.queue = [];
        if (!this.lines) q.unshift({ t: q[0].t, src: 'log', k: 'subscribed', v: this.list.map((s) => s.field + '=' + s.spec).concat(this.missing.map((m) => 'not: ' + m)) });
        const p = path.join(this.dir, NAME);
        try {
            let st = null; try { st = fs.lstatSync(p); } catch (x) {}
            if (st && !st.isFile()) { this.error = 'not a file'; return false; }
            if (st && st.size > PART) { const old = p + '.1'; let o = null; try { o = fs.lstatSync(old); } catch (x) {} if (o && !o.isFile()) { this.error = 'not a file'; return false; } fs.renameSync(p, old); }
            // a plain file, never through a link (root writes in the app's folder)
            const C = fs.constants, fd = fs.openSync(p, C.O_WRONLY | C.O_APPEND | C.O_CREAT | (C.O_NOFOLLOW || 0), 0o644);
            try { fs.writeSync(fd, q.map((e) => JSON.stringify(Object.assign({ at: new Date(e.t).toISOString() }, e)) + '\n').join('')); } finally { fs.closeSync(fd); }
            this.lines += q.length; this.error = null; return true;
        } catch (x) { this.error = x.code || 'error'; return false; }
    }
    status() {
        return { on: this.on, child: this.child, lines: this.lines, error: this.error, subscribed: this.list.map((s) => s.field), missing: this.missing.length,
            comfort: this.comfort.state, carOn: this.comfort.carOn, busy: Object.keys(this.busy) };
    }
}
function num(v) { return typeof v === 'number' && isFinite(v); }
function plain(v) { return v === null || typeof v === 'boolean' || num(v) ? v : typeof v === 'string' ? v.slice(0, 40) : null; }
module.exports = { PowerLog, TARGETS, NAME, KEEP_MS, fieldNames };
