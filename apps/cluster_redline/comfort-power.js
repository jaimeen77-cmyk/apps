'use strict';
// (1.5.111, the user: "the goodbye with carOn") the car's power state from IterioDev's Comfort, when it is installed:
// its control socket's documented JSON lines (one {op:'get'} on connecting; Comfort then pushes each change to every
// client), read only: nothing else is ever sent, and none of Comfort's code is here. carOn is the car's state, not the
// engine's: the user's power.log (2026-12-12) showed it on through an auto start-stop stop and off 5.5 s after the engine
// at the real switch-off. Open only while the goodbye wants it; a missing socket is tried again every RETRY_MS.
const net = require('net');
const SOCKET = '/run/iteriodev-comfort/ctl.sock', RETRY_MS = 10000, MAX_LINE = 1 << 20;

class ComfortPower {
    constructor(options) {
        const o = options || {};
        this.path = o.socketPath || SOCKET; this.connectFn = o.connect || net.createConnection; this.now = o.now || Date.now;
        this.socket = null; this.on = false; this.carOn = null; this.at = null; this.state = 'off'; this.retryAt = 0; this.onChange = null;
    }
    /** Open or close (once a frame is fine: it only acts on a change, and retries at most every RETRY_MS). */
    sync(want) {
        if (!want) { if (this.on) this.close(); return; }
        this.on = true;
        if (this.socket || this.now() < this.retryAt) return;
        let s; try { s = this.connectFn(this.path); } catch (e) { this.lost(e); return; }
        this.socket = s; let buf = '';
        if (s.setEncoding) s.setEncoding('utf8');
        s.on('connect', () => { this.state = 'connected'; try { s.write(JSON.stringify({ op: 'get' }) + '\n'); } catch (e) {} });
        s.on('data', (d) => {
            buf += d; if (buf.length > MAX_LINE) buf = '';
            let i;
            while ((i = buf.indexOf('\n')) >= 0) {
                const l = buf.slice(0, i); buf = buf.slice(i + 1);
                if (l.indexOf('"carOn"') < 0) continue;
                let m = null; try { m = JSON.parse(l); } catch (e) { continue; }
                const v = m && m.state && typeof m.state.carOn === 'boolean' ? m.state.carOn : null;
                if (v === null || v === this.carOn) continue;
                this.carOn = v; this.at = this.now();
                if (this.onChange) try { this.onChange(v, this.at); } catch (e) {}
            }
        });
        s.on('error', (e) => { this.error = e.code || e.message; });
        s.on('close', () => { if (this.socket === s) this.lost(); });
    }
    lost(e) {
        if (e) this.error = e.code || e.message;
        this.socket = null; this.carOn = null; this.retryAt = this.now() + RETRY_MS;
        this.state = this.error === 'ENOENT' ? 'none' : 'off';
    }
    /** carOn known (Comfort connected and it has said)? */
    known() { return !!this.socket && this.state === 'connected' && this.carOn !== null; }
    close() { const s = this.socket; this.socket = null; this.on = false; this.carOn = null; this.state = 'off'; this.retryAt = 0; if (s) try { s.destroy(); } catch (e) {} }
}
module.exports = { ComfortPower, SOCKET };
