'use strict';
// Seats 0.12.0 (the user: "the Seats app's log from the Seats app"): the link to the Seats helper (seats-helper,
// root, /run/seats-helper/seats.sock) for "Get logs". A page for a phone needs the firewall opened for its port, which
// an app cannot do, so the helper opens it. While Get logs is on the app asks once a second with its data folder
// ({t:'cmd', logs:true, dir}); the helper's page gives seats.log (this app's, seatlog.js) and Comfort's comfort.log, and
// tells the app its addresses for the QR code. Off: {logs:false}. Off at each app start, and by itself after OFF_MS (the
// page should not stay open).
// 0.13.0 (the user: "move to M1 before the ignition"): the driver door. The app cannot read the doors from the car and
// Comfort's status has none, but Comfort's own log says "driver door open" / "driver door closed" as it happens (seen on
// the car, 2026-12-19). While the app wants it ({t:'cmd', doors:true} once a second: the car off, a move armed) the
// helper (seats-helper 0.3.0) follows that log and tells the app {door:{driver:'open'|'closed', at, off, on, closes,
// opened, standby}} (times in ms from Comfort's log lines; closes: the driver door closed with the car off since the car
// off). Passed on as the event 'door'.
// The socket is open only while one of the two is wanted.
const EventEmitter = require('events');
const net = require('net');
const SOCK = '/run/seats-helper/seats.sock';
const ASK_MS = 1000, RETRY_MS = 3000, OFF_MS = 15 * 60 * 1000, MAX_LINE = 65536;

class Helper extends EventEmitter {
    constructor(dir, options) {
        super();
        const o = options || {};
        this.dir = dir || null; this.path = o.helperSocket || SOCK; this.connect = o.helperConnect || net.createConnection;
        this.now = o.now || Date.now; this.since = o.since || (() => 0);   // 0.12.2: Delete logs (comfort.log from then on)
        this.socket = null; this.state = 'off'; this.last = null; this.error = null;
        this.on_ = false; this.onAt = 0; this.doors_ = false; this.door = null; this.occ = null; this.timer = null; this.retry = null;
    }
    logsOn() { return this.on_; }
    wanted() { return this.on_ || this.doors_; }
    setLogs(on) {
        on = !!on;
        if (on === this.on_) return;
        this.on_ = on; this.onAt = this.now();
        if (!on) this.write({ t: 'cmd', logs: false });
        this.sync();
        this.emit('change');
    }
    /** 0.13.0: follow the driver door (Comfort's log, through the helper) while on */
    setDoors(on) {
        on = !!on;
        if (on === this.doors_) return;
        this.doors_ = on;
        if (!on) { this.door = null; this.occ = null; }
        this.sync();
    }
    sync() {
        if (this.wanted() && !this.timer) { this.timer = setInterval(() => this.ask(), ASK_MS); if (!this.socket) this.open(); else this.ask(); }
        else if (!this.wanted() && this.timer) this.close();
    }
    ask() {
        if (this.on_ && this.now() - this.onAt > OFF_MS) return this.setLogs(false);
        if (this.on_) {
            const since = this.since();
            this.write(since ? { t: 'cmd', logs: true, dir: this.dir, since } : { t: 'cmd', logs: true, dir: this.dir });
        }
        if (this.doors_) this.write({ t: 'cmd', doors: true });
    }
    write(m) { if (this.socket && this.state === 'connected') try { this.socket.write(JSON.stringify(m) + '\n'); } catch (e) {} }
    open() {
        let s;
        this.state = 'connecting'; this.error = null;
        try { s = this.connect(this.path); } catch (e) { return this.lost(e); }
        this.socket = s; let buf = '';
        if (s.setEncoding) s.setEncoding('utf8');
        s.on('connect', () => { if (this.socket !== s) return; this.state = 'connected'; this.ask(); this.emit('change'); });
        s.on('data', (d) => {
            buf += d; if (buf.length > MAX_LINE) buf = '';
            let i;
            while ((i = buf.indexOf('\n')) >= 0) {
                const l = buf.slice(0, i); buf = buf.slice(i + 1);
                let m = null; try { m = JSON.parse(l); } catch (e) { continue; }
                if (!m || m.t !== 'seats') continue;
                const d2 = m.door && (m.door.driver === 'open' || m.door.driver === 'closed') ? doorOf(m.door) : null;
                if (this.doors_ && d2 && JSON.stringify(d2) !== JSON.stringify(this.door)) { this.door = d2; this.emit('door', d2); }
                // 0.14.0 value check (seats-helper 0.4.0): the car's seat occupancy, raw
                const o = m.occ && typeof m.occ === 'object' ? { offered: typeof m.occ.offered === 'boolean' ? m.occ.offered : null,
                    hex: typeof m.occ.hex === 'string' ? m.occ.hex.slice(0, 128) : null, error: typeof m.occ.error === 'string' ? m.occ.error.slice(0, 80) : null } : null;
                if (this.doors_ && o && JSON.stringify(o) !== JSON.stringify(this.occ)) { this.occ = o; this.emit('occ', o); }
                delete m.door; delete m.occ;
                const was = JSON.stringify(this.last); this.last = m; if (JSON.stringify(m) !== was) this.emit('change');
            }
        });
        s.on('error', (e) => { this.error = String(e.code || e.message); });
        s.on('close', () => { if (this.socket === s) this.lost(); });
    }
    lost(e) {
        if (e) this.error = String(e.code || e.message);
        this.socket = null; this.last = null;
        this.state = this.error === 'ENOENT' || this.error === 'ECONNREFUSED' ? 'missing' : 'off';
        this.emit('change');
        if (this.wanted() && !this.retry) this.retry = setTimeout(() => { this.retry = null; if (this.wanted() && !this.socket) this.open(); }, RETRY_MS);
    }
    close() {
        if (this.timer) { clearInterval(this.timer); this.timer = null; }
        if (this.retry) { clearTimeout(this.retry); this.retry = null; }
        const s = this.socket; this.socket = null; this.state = 'off'; this.last = null;
        if (s) try { s.destroy(); } catch (e) {}
    }
    /** what the screen shows */
    status() {
        const m = this.last;
        return { on: this.on_, state: this.state, version: m ? m.v : null, page: m ? m.page : null, files: m ? m.files : null };
    }
}
const ms = (v) => typeof v === 'number' && isFinite(v) && v > 0 ? v : 0;
function doorOf(d) {
    return { driver: d.driver, at: ms(d.at), off: ms(d.off), on: ms(d.on), closes: Math.max(0, Math.floor(Number(d.closes) || 0)),
        opened: ms(d.opened), standby: ms(d.standby) };
}
module.exports = { doorOf, Helper, SOCK, OFF_MS };
