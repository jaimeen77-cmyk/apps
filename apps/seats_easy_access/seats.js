'use strict';
// Seats 0.8.0 (the user: Seats Easy Access made again from the start, light on memory and CPU, its own root helper
// instead of Comfort). This version is the value check only: the seat check (seats-helper 0.1.0) finds how the car
// reports and moves its seats. The automatic moves (door open: exit position; ignition on: M1) come once the
// car's values are known.
//
// The link to the helper (/run/seats-helper/seats.sock). It is open only while the screen is shown or the seat check
// is on; otherwise the app holds no socket and runs no timer. The seat check is off at each app start.
const EventEmitter = require('events');
const net = require('net');
const SOCK = '/run/seats-helper/seats.sock';
const ASK_MS = 1000, RETRY_MS = 3000, MAX_LINE = 65536;

class Helper extends EventEmitter {
    constructor(options) {
        super();
        const o = options || {};
        this.path = o.socketPath || SOCK; this.connect = o.connect || net.createConnection;
        this.socket = null; this.state = 'off'; this.last = null; this.error = null;
        this.checkOn = false; this.shown = false; this.timer = null; this.retry = null;
    }
    /** wanted: the screen shown or the check on */
    wanted() { return this.shown || this.checkOn; }
    setShown(on) { this.shown = !!on; this.sync(); }
    setCheck(on) {
        this.checkOn = !!on;
        if (!this.checkOn) this.write({ t: 'cmd', check: false });
        this.sync(); this.ask(); this.emit('change');
    }
    sync() {
        if (this.wanted()) {
            if (!this.socket && !this.retry) this.open();
            if (!this.timer && this.checkOn) this.timer = setInterval(() => this.ask(), ASK_MS);
            if (this.timer && !this.checkOn) { clearInterval(this.timer); this.timer = null; }
        } else this.close();
    }
    ask() { if (this.checkOn) this.write({ t: 'cmd', check: true }); }
    write(m) { if (this.socket && this.state === 'connected') try { this.socket.write(JSON.stringify(m) + '\n'); } catch (e) {} }
    open() {
        let s;
        this.state = 'connecting';
        try { s = this.connect(this.path); } catch (e) { return this.lost(e); }
        this.socket = s; let buf = '';
        s.setEncoding && s.setEncoding('utf8');
        s.on('connect', () => { if (this.socket !== s) return; this.state = 'connected'; this.error = null; this.ask(); this.emit('change'); });
        s.on('data', (d) => {
            buf += d; if (buf.length > MAX_LINE) buf = '';
            let i;
            while ((i = buf.indexOf('\n')) >= 0) {
                const l = buf.slice(0, i); buf = buf.slice(i + 1);
                let m = null; try { m = JSON.parse(l); } catch (e) { continue; }
                if (m && m.t === 'seats') { this.last = m; this.emit('change'); }
            }
        });
        s.on('error', (e) => { this.error = String(e.code || e.message); });
        s.on('close', () => { if (this.socket === s) this.lost(); });
    }
    lost(e) {
        if (e) this.error = String(e.code || e.message);
        this.socket = null; this.last = null; this.state = this.error === 'ENOENT' || this.error === 'ECONNREFUSED' ? 'missing' : 'off';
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
        return { state: this.state, error: this.error, checkOn: this.checkOn, version: m ? m.v : null,
            check: m ? m.check : null, page: m ? m.page : null, saved: !!(m && m.saved) };
    }
}

function start(ctx, options) {
    const helper = new Helper(options);
    if (ctx && ctx.app && ctx.app.on) ctx.app.on('shutdown', () => { helper.checkOn = false; helper.close(); });
    return { helper, close: () => helper.close() };
}
module.exports = { start, Helper, SOCK };
