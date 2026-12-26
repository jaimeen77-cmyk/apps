'use strict';
// Seats 0.9.0-0.11.0: the link to Comfort (IterioDev's iteriodev-comfort, installed from IterioDev's own Store source and
// used as it is: this file holds none of its code). Comfort moves the seats; this app only sends it a few commands
// over its JSON-lines socket and reads its status:
//   get                                  status
//   exit {seat:'driver', save:true}      the driver seat's present position becomes the exit position
//   exit {seat:'driver', save:false}     (0.11.0) to the exit position now (ignition off, offexit.js); Comfort keeps
//                                        where the seat was and brings it back once the car is on with the door shut
//   set  {settings:{easyExit:true|false}} Comfort's own Easy Access on / off (door open: out, then back; 0.10.0: off too)
//   memory {seat:'driver', slot:0|1, save:false}  M1 / M2 recall (Comfort's own memories, kept by Comfort: not the
//                                        car's memory buttons; 0.10.0: M2 too)
//   memory {seat:'driver', slot:0|1, save:true}   (0.9.2) the driver seat's present position becomes Comfort's M1 / M2
//   stop                                 (0.9.1) only to halt Comfort's own way back for the driver (m1.js)
// Nothing else is accepted (no jog, no passenger moves).
// 0.20.0: carOn may be another source's word (options.ignition, ignition.js) where Comfort never sees the ignition; while
// that is not known yet (null) no 'state' is emitted, so no move starts from it ('status' always is, for refresh()).
const EventEmitter = require('events');
const net = require('net');
const SOCKET = '/run/iteriodev-comfort/ctl.sock';
const MAX_LINE = 65536, WRITE_MS = 700, STATE_MS = 1800, CONNECT_MS = 1500;

function timed(promise, ms, message) {
    return new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error(message)), ms);
        promise.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
    });
}
const num = (v) => typeof v === 'number' && isFinite(v);
function counts(o) {
    const r = {};
    if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (/^[A-Z]{3}$/.test(k) && num(o[k])) r[k] = o[k]; });
    return r;
}

/** Comfort's status line -> the few things this app uses, or null */
// 0.12.3 (value check, seats.log; the user: "move to M1 before the ignition"): the door is needed (the seat must not move
// while the driver gets in) and the app cannot read it from the car itself, so what Comfort's status says about doors is
// logged: its top-level keys and every field whose name has "door" (not the ambient light's zones), cut short.
function doorsOf(st) {
    const out = [];
    const walk = (o, p, d) => {
        if (!o || typeof o !== 'object' || d > 4 || out.length > 12) return;
        Object.keys(o).forEach((k) => {
            const q = p ? p + '.' + k : k;
            if (q === 'ambient' || q === 'seats') return;
            if (/door|tuer/i.test(k)) out.push(q + '=' + JSON.stringify(o[k]).slice(0, 80));
            else walk(o[k], q, d + 1);
        });
    };
    walk(st, '', 0);
    return out.join(' ').slice(0, 400) || null;
}
function stateOf(m) {
    const st = m && m.state, seats = st && st.seats;
    if (!st || typeof st.carOn !== 'boolean' || !seats || typeof seats !== 'object') return null;
    const mem = seats.memories && Array.isArray(seats.memories.driver) ? seats.memories.driver : [];
    const one = (o) => { const c = o && typeof o === 'object' ? counts(o) : null; return c && Object.keys(c).length ? c : null; };
    return {
        carOn: st.carOn,
        parked: st.parked === true,
        easyExit: !!(st.settings && st.settings.easyExit),
        pos: counts(seats.pos && seats.pos.driver),
        mem: [one(mem[0]), one(mem[1])],     // M1, M2
        exitSaved: !!(seats.exit && seats.exit.driver),
        // 0.12.1: the exit position's counters, when Comfort's status gives them (else null: the exit move is not checked)
        exit: one(seats.exit && seats.exit.driver),
        // 0.12.2 (value check, seats.log): what Comfort's status gives for the driver's exit position (0.12.1's check never
        // ran on the car: no counters there), cut short
        keys: Object.keys(st).sort().join(',').slice(0, 200),
        doors: doorsOf(st),
        exitRaw: seats.exit ? JSON.stringify(seats.exit.driver === undefined ? null : seats.exit.driver).slice(0, 160) : null,
        busy: !!(seats.moving || seats.job),
        // 0.12.0 (seats.log): which seat and axis Comfort is moving
        moving: seats.moving && typeof seats.moving === 'object' ? String(seats.moving.seat) + ' ' + String(seats.moving.axis) : null,
        job: typeof seats.job === 'string' ? seats.job : seats.job ? 'busy' : null,
        jobSeat: seats.jobSeat === 'driver' || seats.jobSeat === 'passenger' ? seats.jobSeat : null,
    };
}

function allowed(m) {
    if (!m || typeof m !== 'object') return false;
    const keys = Object.keys(m).length;
    if (m.op === 'get' || m.op === 'stop') return keys === 1;
    if (m.op === 'exit') return m.seat === 'driver' && typeof m.save === 'boolean' && keys === 3;
    if (m.op === 'memory') return m.seat === 'driver' && (m.slot === 0 || m.slot === 1) && typeof m.save === 'boolean' && keys === 4;
    if (m.op === 'set') return keys === 2 && m.settings && typeof m.settings.easyExit === 'boolean' && Object.keys(m.settings).length === 1;
    return false;
}

class Comfort extends EventEmitter {
    constructor(options) {
        super();
        const o = options || {};
        this.path = o.socketPath || SOCKET; this.connectFn = o.connect || net.createConnection;
        this.socket = null; this.connecting = null; this.state = null; this.error = null;
        this.ignition = o.ignition || null; this.comfortOn = false;
    }
    connected() { return !!(this.socket && !this.socket.destroyed); }
    connect() {
        if (this.connected()) return Promise.resolve();
        if (this.connecting) return this.connecting;
        this.connecting = new Promise((resolve, reject) => {
            let buf = '', up = false, s;
            try { s = this.connectFn(this.path); } catch (e) { this.error = String(e.code || e.message); return reject(e); }
            const t = setTimeout(() => s.destroy(new Error('timeout')), CONNECT_MS);
            if (s.setEncoding) s.setEncoding('utf8');
            s.on('connect', () => { up = true; clearTimeout(t); this.socket = s; this.error = null; resolve(); this.emit('change'); });
            s.on('data', (d) => {
                buf += d; if (buf.length > MAX_LINE) return s.destroy(new Error('oversized'));
                let i;
                while ((i = buf.indexOf('\n')) >= 0) {
                    const l = buf.slice(0, i); buf = buf.slice(i + 1);
                    let p = null; try { p = JSON.parse(l); } catch (e) { continue; }
                    const st = stateOf(p);
                    if (st) { this.comfortOn = st.carOn; this.take(st); }
                }
            });
            s.on('error', (e) => { this.error = String(e.code || e.message); if (!up) reject(e); });
            s.on('close', () => {
                clearTimeout(t);
                if (!up) reject(new Error(this.error || 'closed'));
                if (this.socket === s) this.socket = null;
                this.state = null; this.emit('lost'); this.emit('change');
            });
        });
        const done = () => { this.connecting = null; };
        this.connecting.then(done, done);
        return this.connecting;
    }
    take(st) {
        if (this.ignition) st.carOn = this.ignition(this.comfortOn, st.parked);
        this.state = st;
        if (st.carOn !== null) this.emit('state', st);
        this.emit('status', st);
    }
    /** 0.20.0: the ignition's other source changed: the last status again with its word */
    again() { if (this.connected() && this.state) this.take(Object.assign({}, this.state)); }
    send(m) {
        if (!allowed(m)) return Promise.reject(new Error('not allowed'));
        if (!this.connected()) return Promise.reject(new Error('Comfort not connected'));
        const s = this.socket;
        return timed(new Promise((resolve, reject) => s.write(JSON.stringify(m) + '\n', (e) => (e ? reject(e) : resolve()))), WRITE_MS, 'write timeout');
    }
    /** a fresh status */
    refresh() {
        return this.connect().then(() => new Promise((resolve, reject) => {
            const done = (e, v) => { clearTimeout(t); this.removeListener('status', got); this.removeListener('lost', lost); e ? reject(e) : resolve(v); };
            const got = (v) => done(null, v), lost = () => done(new Error('Comfort disconnected'));
            const t = setTimeout(() => done(new Error('no status')), STATE_MS);
            this.once('status', got); this.once('lost', lost);
            this.send({ op: 'get' }).catch(done);
        }));
    }
    /** missing: no Comfort socket (not installed or not running) */
    missing() { return !this.connected() && (this.error === 'ENOENT' || this.error === 'ECONNREFUSED'); }
    close() { const s = this.socket; this.socket = null; if (s) try { s.destroy(); } catch (e) {} }
}
module.exports = { Comfort, stateOf, allowed, SOCKET };
