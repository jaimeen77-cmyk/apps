'use strict';
// Seats 0.15.0 (the user's sixth logs, 2026-12-19 19:27: this app, its own user, opened Comfort's log - mode 644 - so the
// Seats helper is no longer needed for the door; the user: "make 0.15.0"): the driver door from IterioDev Comfort's own
// log, read by this app. Read only: a plain file, no link followed, nothing of it kept but the times below; Comfort's
// file is never changed. Followed only while on (seats.js: the car off and parked, a memory armed, the power-off seen):
// its new lines every FOLLOW_MS; at the start its last TAIL bytes give the state to start from (no event for them).
// The event 'door' {driver:'open'|'closed', at, off, on, closes, opened, standby} (ms from the lines' times): the last
// driver door line, the last "car off" / "car on", how often the driver door closed with the car off since that car
// off, the last opening, the last "car standby, nobody in the car". (The same as seats-helper 0.3.0-0.4.0 gave.)
// 0.20.0: where Comfort never sees the ignition its log has no true "car on / off": setOn(true, off) gives the
// switch-off's time instead and those lines are passed over.
const EventEmitter = require('events');
const fs = require('fs');
const LOG = '/var/opt/iteriodev-comfort/comfort.log';
// 0.19.0: every 0.15 s (was 0.3 s), still only while the car is off and a memory armed
const FOLLOW_MS = 150, TAIL = 65536, CHUNK = 65536, ISO = '(\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d(?:\\.\\d+)?Z)';
const DOOR_LINE = new RegExp('^' + ISO + ' driver door (open|closed)(, car on)?$');
const CAR_LINE = new RegExp('^' + ISO + ' car (on|off|standby, nobody in the car) \\(');

class DoorLog extends EventEmitter {
    constructor(options) {
        super();
        const o = options || {};
        this.path = o.comfortLog || LOG; this.every = o.followMs || FOLLOW_MS;
        this.timer = null; this.reset();
    }
    reset() {
        this.offset = -1; this.rest = ''; this.ino = null;
        this.d = { driver: null, at: 0, off: this.given || 0, on: 0, closes: 0, opened: 0, standby: 0 };
    }
    following() { return !!this.timer; }
    setOn(on, off) {
        if (on && !this.timer) { this.given = off || 0; this.reset(); this.read(); this.timer = setInterval(() => this.read(), this.every); if (this.timer.unref) this.timer.unref(); }
        else if (!on && this.timer) { clearInterval(this.timer); this.timer = null; this.reset(); }
    }
    lines(text, first) {
        const d = this.d; let changed = false;
        text.split('\n').forEach((raw) => {
            const l = raw.replace(/\r$/, ''), c = CAR_LINE.exec(l), m = c ? null : DOOR_LINE.exec(l);
            if (c) {
                const at = Date.parse(c[1]);
                if (this.given && (c[2] === 'off' || c[2] === 'on')) return;
                if (c[2] === 'off' && at !== d.off) { d.off = at; d.closes = 0; changed = true; }
                else if (c[2] === 'on' && at !== d.on) { d.on = at; changed = true; }
                else if (c[2] !== 'on' && c[2] !== 'off' && at !== d.standby) { d.standby = at; changed = true; }
                return;
            }
            if (!m) return;
            const at = Date.parse(m[1]);
            if (d.driver === m[2] && d.at === at) return;
            d.driver = m[2]; d.at = at; changed = true;
            if (m[2] === 'open') d.opened = at;
            if (m[2] === 'closed' && !m[3] && d.off > d.on && at >= d.off) d.closes++;
        });
        return changed && !first;
    }
    read() {
        let fd = null, changed = false;
        try {
            fd = fs.openSync(this.path, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
            const st = fs.fstatSync(fd); if (!st.isFile()) return;
            const first = this.offset < 0;
            if (first || st.ino !== this.ino || st.size < this.offset) { this.offset = first ? Math.max(0, st.size - TAIL) : 0; this.rest = ''; this.ino = st.ino; }
            while (this.offset < st.size) {
                const b = Buffer.alloc(Math.min(CHUNK, st.size - this.offset)), n = fs.readSync(fd, b, 0, b.length, this.offset); if (!n) break;
                this.offset += n;
                const text = this.rest + b.slice(0, n).toString('utf8'), cut = text.lastIndexOf('\n');
                this.rest = cut < 0 ? text : text.slice(cut + 1);
                if (this.rest.length > CHUNK) this.rest = '';
                if (cut >= 0 && this.lines(text.slice(0, cut), first)) changed = true;
            }
        } catch (e) { /* no log (Comfort missing) or not readable: nothing */ } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
        if (changed && this.d.driver) this.emit('door', Object.assign({}, this.d));
    }
}
module.exports = { DoorLog, LOG };
