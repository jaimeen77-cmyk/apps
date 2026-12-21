'use strict';
// redline-lead 0.13.24 (app 1.5.60, the user: "the value check: leave the log with root rights"): ar.log for the AR
// navigation layout, written by the helper (root) into the app's data folder while the app's AR turn check is on
// ({t: 'cmd', ar: {...}} every second). One JSON line a second:
//   - app: what the app has (the guidance's maneuver and metres, the arrow, the yaw rate and the wheel angle as decoded,
//     the GPS heading, the speed; no position);
//   - car: the same fields read here as root, raw (hex): the steering wheel angle (SteeringAngle), the yaw rate (CDS2),
//     and, when they change, the map-matched location (Positioning.currentLocation, instance 128) and the projected
//     guidance's current road (ProjectedModeGuiding.currentRoad) with the text found in them: is the road name there?
// At most 2 MB: ar.log up to 1 MB, then it becomes ar.log.1. Only subscribed: nothing is sent to the car.
const fs = require('fs'), path = require('path'), { specs, textOf } = require('./probe');
const NAME = 'ar.log', PART = 1024 * 1024, ASK_MS = 5000, LONG = 512;
const TARGETS = [
    ['de.bmw.chassis.SteeringAngle', ['ActualSteeringAngleDriver']],
    ['de.bmw.infotainment.vehicle.CDS2', ['statusYawVelocityVehicle']],
    ['de.bmw.infotainment.navigation.positioning.Positioning', ['currentLocation'], { inst: 128 }],
    ['de.bmw.infotainment.navigation.projectedmodeguiding.ProjectedModeGuiding', ['currentRoad']],
];
// the location and the road only when they change (with the text in them), the others every line
const CHANGES = ['currentLocation', 'currentRoad'];
// 0.13.27 (app 1.5.63, the user's ar.log: the app's own SteeringAngle read had no value): also while the app's AR
// navigation layout shows ({ar: {..., log: false}}): the wheel angle read here goes to the app in every message
// (status().wheel); ar.log is written only when the app's AR log is on (log not false)
class ArLog {
    constructor(root) { this.root = root; this.reset(); }
    reset() { this.on = false; this.dir = null; this.askedAt = 0; this.list = []; this.missing = []; this.values = {}; this.logged = {}; this.app = null; this.lines = 0; this.error = null; this.child = 'off'; }
    /** The redline-someip specs (after the app first asks). */
    start() { const r = specs(this.root, {}, TARGETS); this.list = r.list; this.missing = r.missing; return r.list.map((s) => s.spec); }
    /** The app's command: {ar: {...}} with dir its (checked) data folder. Returns true when the log starts. */
    ask(ar, dir, now) {
        this.askedAt = now; this.app = ar && typeof ar === 'object' ? ar : null; if (dir) this.dir = dir;
        if (this.on) return false; this.on = true; return true;
    }
    /** Asked within ASK_MS? */
    wanted(now) { return this.on && now - this.askedAt <= ASK_MS; }
    /** A redline-someip line ('ev <sid> <event> <hex>', 'av ...', 'ok', 'error ...'). */
    line(l, now) {
        const p = String(l).split(' ');
        if (p[0] === 'ok') { this.child = 'registered'; return; }
        if (p[0] === 'error') { this.child = 'error'; return; }
        if (p[0] !== 'ev' || p.length < 4) return;
        const s = this.list.find((x) => '0x' + x.sid.toString(16).padStart(4, '0') === p[1] && '0x' + x.event.toString(16).padStart(4, '0') === p[2]); if (!s) return;
        const h = /^[0-9a-f]*$/i.test(p[3]) ? p[3].slice(0, LONG * 2).toLowerCase() : '';
        const v = this.values[s.field] || (this.values[s.field] = { n: 0, hex: null, at: null }); v.n++; v.hex = h; v.at = now;
    }
    /** The line for now (an object), or null without the app's values. */
    entry(now) {
        if (!this.app) return null;
        const car = {};
        this.list.forEach((s) => {
            const v = this.values[s.field];
            if (CHANGES.indexOf(s.field) < 0) { car[s.field] = v ? { hex: v.hex, n: v.n, age: now - v.at } : null; return; }
            if (!v || this.logged[s.field] === v.hex) return;
            this.logged[s.field] = v.hex; car[s.field] = { hex: v.hex, text: textOf(v.hex) };
        });
        const app = Object.assign({}, this.app); delete app.dir;
        return { t: new Date(now).toISOString(), app, car };
    }
    /** Once a second: a line of ar.log (the first one says what is subscribed). */
    write(now) {
        if (!this.dir || (this.app && this.app.log === false)) return false;
        const e = this.entry(now); if (!e) return false;
        if (!this.lines) e.subscribed = this.list.map((s) => s.field + '=' + s.spec).concat(this.missing.map((m) => 'not: ' + m));
        const p = path.join(this.dir, NAME);
        try {
            let st = null; try { st = fs.lstatSync(p); } catch (x) {}
            if (st && !st.isFile()) { this.error = 'not a file'; return false; }
            if (st && st.size > PART) { const old = p + '.1'; let o = null; try { o = fs.lstatSync(old); } catch (x) {} if (o && !o.isFile()) { this.error = 'not a file'; return false; } fs.renameSync(p, old); }
            // a plain file, never through a link (root writes in the app's folder)
            const C = fs.constants, fd = fs.openSync(p, C.O_WRONLY | C.O_APPEND | C.O_CREAT | (C.O_NOFOLLOW || 0), 0o644);
            try { fs.writeSync(fd, JSON.stringify(e) + '\n'); } finally { fs.closeSync(fd); }
            this.lines++; this.error = null; return true;
        } catch (x) { this.error = x.code || 'error'; return false; }
    }
    /** The latest wheel angle payload {hex, at} (ms since 1970), or null. */
    wheel() { const v = this.values.ActualSteeringAngleDriver; return v && v.hex ? { hex: v.hex.slice(0, 16), at: v.at } : null; }
    status() { return { on: this.on, child: this.child, lines: this.lines, error: this.error, subscribed: this.list.map((s) => s.field), missing: this.missing.length, log: !(this.app && this.app.log === false), wheel: this.wheel() }; }
}
module.exports = { ArLog, TARGETS, NAME };
