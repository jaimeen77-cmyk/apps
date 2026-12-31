'use strict';
// Seats 0.21.0 (the user: choose between the moves as they are and "by the belt in P"; a G30 with ID6.5, 2026-12-31: the
// driver's buckle, BeltContactSeatOccupancy statusBeltBuckleSwitchDR, changes with each fastening, and the gear comes too):
// with "P: belt" chosen (drivers.js mode 'belt') no move comes from the doors or the ignition; the driver's belt fastened
// -> the memory the driver chose, unfastened -> the exit position. This file only decides; m1.js and offexit.js send the
// moves as ever (Comfort idle, checked at the end, one more at most).
//   - ignition on: only in P and standing; off: standing (whether a car still gives the belt then is not known);
//   - a change counts once it held for HOLD_MS; a value that tells nothing (invalid, not fitted) starts over;
//   - the first value after that or after the ignition came on: fastened counts as just fastened (the belt was put on
//     before the car said so; the seat only goes when it still stands where it was left), unfastened does nothing;
//   - a driver who chose "none", or is not known: nothing, both ways.
const DASS = 'de.bmw.dass.BeltContactSeatOccupancy', INFO = 'de.bmw.infrastructure.VehicleInformation';
const HOLD_MS = 700, DEADLINE_MS = 20000, NO_VALUE_MS = 15000;

/** the value of the field called name anywhere in v (a number or a name), or undefined */
function find(v, name, depth) {
    if (!v || typeof v !== 'object' || (depth || 0) > 5) return undefined;
    if (name in v) { const x = v[name]; return x && typeof x === 'object' ? x.value : x; }
    for (const k of Object.keys(v)) { const r = find(v[k], name, (depth || 0) + 1); if (r !== undefined) return r; }
    return undefined;
}
/** the driver's buckle: true (fastened), false, or null (tells nothing) */
function buckled(v) {
    const x = find(v, 'statusBeltBuckleSwitchDR');
    if (x === 1 || x === 0) return x === 1;
    return typeof x !== 'string' ? null : /NICHT_GESTECKT$/.test(x) ? false : /_GESTECKT$/.test(x) ? true : null;
}
/** the selected gear: 'P', another name, or null (tells nothing) */
function gearOf(v) {
    const x = find(v, 'statusGearSelectionDrive');
    if (typeof x === 'number') return x === 3 ? 'P' : x === 0 || x === 15 ? null : { 1: 'N', 2: 'R' }[x] || 'D';
    return typeof x !== 'string' || /INIT|UNGUELTIG|INVALID/.test(x) ? null : /^_?\d$/.test(x) ? 'D' : x.slice(0, 4);
}

class BeltMove {
    /** parts: { comfort, drivers, move (m1.js), offExit } ; options: { now, log, onChange, wake } */
    constructor(signals, parts, options) {
        const o = options || {};
        this.signals = signals; this.now = o.now || Date.now; this.log = o.log || (() => {});
        this.onChange = o.onChange || (() => {}); this.wake = o.wake || (() => {});
        Object.assign(this, { comfort: parts.comfort, drivers: parts.drivers, move: parts.move, offExit: parts.offExit });
        this.on = false; this.run = 0; this.subs = []; this.reset();
        this.comfort.on('state', (s) => { if (this.on) this.power(s.carOn); });
        this.comfort.on('lost', () => { this.want = null; });
    }
    reset() { this.belt = null; this.gear = null; this.acted = null; this.want = null; this.carOn = null; this.startedAt = this.now(); clearTimeout(this.timer); }
    /** follows the driver's mode and the app switch */
    follow() { const on = this.drivers.byBelt(); if (on !== this.on) { if (on) this.start(); else this.stop(); } }
    start() {
        this.on = true; const run = ++this.run; this.reset(); this.log('beltMove', { on: true });
        const s = this.signals; if (!s || typeof s.watch !== 'function' || (s.hasNative && !s.hasNative())) return;
        const watch = (iface, field, fn) => Promise.resolve()
            .then(() => s.watch(iface, '1', { [field]: (v) => { if (this.on && run === this.run) fn(v); } }))
            .then((sub) => { if (this.on && run === this.run) this.subs.push(sub); else this.drop(sub); }, () => {});
        watch(DASS, 'StatusBeltContactSeatOccupying', (v) => this.takeBelt(buckled(v)));
        watch(INFO, 'DataPowerTrain2', (v) => this.takeGear(gearOf(v)));
    }
    stop() { this.on = false; this.run++; this.reset(); this.subs.splice(0).forEach((x) => this.drop(x)); this.log('beltMove', { on: false }); }
    drop(sub) { if (sub && sub.shutdown) Promise.resolve().then(() => sub.shutdown()).catch(() => {}); }
    power(carOn) {
        // the ignition came on: what the belt was before it may be old (a car may be silent while off): the next value is a
        // first one (the car repeats it all the time: it carries a counter)
        if (carOn && this.carOn === false) { this.belt = this.acted = this.want = null; clearTimeout(this.timer); }
        this.carOn = carOn;
    }
    takeGear(g) {
        if (g === this.gear) return;
        this.gear = g; this.log('beltMove', { gear: g });
        // the first gear known, after the belt: a belt fastened before counts now
        if (g === 'P' && this.belt === true && this.acted !== true) this.consider();
        this.onChange();
    }
    takeBelt(b) {
        if (b === this.belt) return;
        const first = this.belt === null;
        this.belt = b; this.log('beltMove', { belt: b });
        if (b === null) { this.want = null; this.acted = null; clearTimeout(this.timer); }
        else if (first && !b) this.acted = false;
        else this.consider();
        this.onChange();
    }
    /** a belt value to act on, once it held for HOLD_MS */
    consider() {
        const b = this.belt;
        if (b === this.acted) { this.want = null; return; }             // back to what it was within HOLD_MS
        const now = this.now();
        this.want = { to: b, due: now + HOLD_MS, deadline: now + DEADLINE_MS };
        clearTimeout(this.timer); this.timer = setTimeout(() => { if (this.on) { this.drivers.refresh(true).then(() => this.wake(), () => this.wake()); } }, HOLD_MS + 20);
        if (this.timer.unref) this.timer.unref();
    }
    /** may a move start now */
    allowed(st) { return !!st && st.parked && (st.carOn === true ? this.gear === 'P' : st.carOn === false && (this.gear === 'P' || this.gear === null)); }
    active() { return !!this.want; }
    tick() {
        const w = this.want, now = this.now(), st = this.comfort.state;
        if (!w || now < w.due) return;
        const done = (why) => { this.want = null; this.log('beltMove', { to: w.to ? 'memory' : 'exit', why }); };
        // no gear yet: a first "fastened" waits for it (takeGear); else a change outside P is over with
        if (!this.allowed(st)) { if (!(st && st.carOn && this.gear === null)) this.acted = w.to; return done('not in P or not standing'); }
        const pick = this.drivers.pick();
        if (pick === 'wait') { if (now > w.deadline) { this.acted = w.to; done('driver not known'); } return; }
        this.acted = w.to;
        if (!pick || !st.mem[pick.slot]) return done('no memory chosen');
        done('sent');
        if (w.to) {
            const ran = this.offExit.active();   // the exit move still under way: the seat is not where it was left
            this.offExit.cancel('벨트 채움');
            this.move.byBelt(ran);
        } else {
            this.move.cancel('벨트 풂');
            this.move.guardBack();
            this.offExit.byBelt();
        }
    }
    /** for the screen: { belt: true | false | null, gear, none: no belt value came } or null (off) */
    status() { return this.on ? { belt: this.belt, gear: this.gear, none: this.belt === null && this.now() - this.startedAt > NO_VALUE_MS } : null; }
}
module.exports = { BeltMove, buckled, gearOf, HOLD_MS };
