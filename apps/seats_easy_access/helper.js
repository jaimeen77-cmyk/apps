'use strict';
// Seats 0.12.0 (the user: "the Seats app's log from the Seats app"): the link to the Seats helper (seats-helper,
// root, /run/seats-helper/seats.sock) for "Get logs". A page for a phone needs the firewall opened for its port, which
// an app cannot do, so the helper opens it. While Get logs is on the app asks once a second with its data folder
// ({t:'cmd', logs:true, dir}); the helper's page gives seats.log (this app's, seatlog.js) and Comfort's comfort.log, and
// tells the app its addresses for the QR code. Off: {logs:false}. Off at each app start, and by itself after OFF_MS (the
// page should not stay open).
// 0.13.0-0.14.0 also took the driver door (and a seat occupancy check) from the helper; 0.15.0 reads the door itself
// (doorlog.js), so the helper is for Get logs only and is optional: without it only Get logs is missing.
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
        this.on_ = false; this.onAt = 0; this.timer = null; this.retry = null;
    }
    logsOn() { return this.on_; }
    wanted() { return this.on_; }
    setLogs(on) {
        on = !!on;
        if (on === this.on_) return;
        this.on_ = on; this.onAt = this.now();
        if (!on) this.write({ t: 'cmd', logs: false });
        this.sync();
        this.emit('change');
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
module.exports = { Helper, SOCK, OFF_MS };
