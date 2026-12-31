'use strict';
// Seats 0.11.0-0.11.1 (the user: "ignition off: the exit position", as Seats 0.7 did, not when the door opens): when Comfort
// reports the car switched off (its carOn: the head unit's VehicleCondition test / ready to drive / driving, the
// ignition's state, not the engine's speed, so an auto start-stop stop at the lights keeps it on) the driver seat is sent
// to the exit position with Comfort's {op:'exit', seat:'driver', save:false}, once per power-off:
//   - only on a change from on to off seen by this app (an app start with the car off moves nothing);
//   - still standing (Comfort's parked: under 2 km/h); 0.11.1 (the user's power.log, 2026-12-12: carOn stayed on through
//     an auto start-stop stop, went off 5.5 s after the engine at the real switch-off): sent at once, no wait;
//   - Comfort idle; given up 20 s after the power-off (seat modules may stop answering once the car sleeps).
// Comfort keeps where the seat was; once the car is on again with the door shut it brings it back (or, for a driver who
// chose a memory, m1.js stops that way back and calls the memory).
// 0.12.1 (the user's seats.log and comfort.log, 2026-12-19: an exit move hunted on the backrest, +39 -44 +31 and stopped
// 71 counts short, while the diagnostic gateway was busy): once Comfort says done, the seat is checked against the exit
// position (Comfort's status, when it gives the counters): an axis more than NEAR (40) away -> once more after RETRY_MS
// (5 s) of Comfort idle, still off and parked; never a third.
// 0.19.1: where the seat stands is told (onLeft) at the end of the first move too, not only after the one more: the car
// switched on before it left the place of the power-off there, and the seat was taken as moved (m1.js).
// 0.14.0 (the user: "if the car is not started and the door opens, back again"): again(why) - the same exit move with the
// car off, asked by m1.js when the driver door opens after this app moved the seat forward before the power-on.
// 0.21.0: byBelt() - the same move when the driver's belt is unfastened (beltmove.js), with the ignition on too.
const CONFIRM_MS = 0, DEADLINE_MS = 20000, SEEN_MS = 10000, NEAR = 40, RETRY_MS = 5000, RETRY_DEADLINE_MS = 30000;
const num = (v) => typeof v === 'number' && isFinite(v);
// 0.12.2: Comfort's status gave no counters on the car, so the target is the seat's counters when the exit position was
// saved from this app (drivers.exitAt()); Comfort's, if it ever gives them, first.
/** axes more than NEAR from the exit position: ["LNV +71"]; target unknown: [] */
function offBy(s, saved) {
    const t = (s && s.exit) || saved; if (!t || !s || !s.pos) return [];
    return Object.keys(t).filter((a) => num(s.pos[a]) && Math.abs(t[a] - s.pos[a]) > NEAR)
        .map((a) => a + ' ' + (t[a] - s.pos[a] > 0 ? '+' : '') + (t[a] - s.pos[a]));
}

class OffExit {
    /** prefs: { offExit() } */
    constructor(comfort, prefs, options) {
        const o = options || {};
        this.comfort = comfort; this.prefs = prefs; this.now = o.now || Date.now;
        this.onLeft = o.onLeft || (() => {});   // 0.12.0: where the seat stands once the exit move ended
        this.lastPower = null; this.pending = null; this.verify = null; this.busy = false;
        this.status = 'idle';   // idle | waiting | sent | arrived | cancelled | short
        this.note = '';
        comfort.on('state', (s) => this.observe(s));
        comfort.on('lost', () => { this.cancel('Comfort 연결 끊김'); this.lastPower = null; });
    }
    set(status, note) { this.status = status; this.note = note || ''; }
    target() { return this.prefs.exitAt ? this.prefs.exitAt() : null; }
    active() { return !!(this.pending || this.verify); }
    cancel(why) {
        if (!this.pending && !this.verify) return;
        this.pending = this.verify = null;
        this.set('cancelled', why);
    }
    /** 0.14.0: the exit move again with the car off (the door opened after the move before the power-on) */
    again(why) {
        if (!this.prefs.offExit()) return false;
        const now = this.now();
        this.pending = { due: now, deadline: now + DEADLINE_MS, at: now, attempt: 1, idleAt: null };
        this.verify = null; this.set('waiting', why || '');
        return true;
    }
    byBelt() {
        const now = this.now();
        this.pending = { due: now, deadline: now + DEADLINE_MS, at: now, attempt: 1, idleAt: null, belt: true };
        this.verify = null; this.set('waiting', '');
    }
    /** may this move still go: by the belt while that is chosen, else by the ignition's rules */
    allowed(p) { return p.belt ? this.prefs.byBelt() : this.prefs.offExit(); }
    observe(s) {
        if (!s.carOn && this.lastPower === true && this.prefs.offExit()) {
            const now = this.now();
            this.pending = { due: now + CONFIRM_MS, deadline: now + DEADLINE_MS, at: now, attempt: 1, idleAt: null };
            this.verify = null; this.set('waiting', '');
        } else if (s.carOn && this.pending && !this.pending.belt) this.cancel('시동 다시 켜짐');
        this.lastPower = s.carOn;
        if (this.pending && !s.parked) this.cancel('차가 움직임');
        const p = this.pending;
        if (p) { if (s.busy) p.idleAt = null; else if (p.idleAt === null) p.idleAt = this.now(); }
        const v = this.verify;
        if (v) {
            if (s.job === 'exit' && s.jobSeat === 'driver') v.seen = true;
            else if (v.seen) {
                this.verify = null;
                const off = offBy(s, this.target());
                this.onLeft(s.pos);
                if (off.length && v.attempt < 2) {
                    const now = this.now();
                    this.pending = { due: now + RETRY_MS, deadline: now + RETRY_DEADLINE_MS, at: v.start, attempt: 2, idleAt: s.busy ? null : now, belt: v.belt };
                    return this.set('sent', '한 번 더 (' + off.join(', ') + ')');
                }
                if (off.length) this.set('short', off.join(', '));
                else this.set('arrived', ((this.now() - v.start) / 1000).toFixed(1) + '초');
            } else if (this.now() - v.at > SEEN_MS) { this.verify = null; this.set('short', 'Comfort가 움직이지 않음'); }
        }
    }
    tick() {
        const p = this.pending, now = this.now();
        if (this.busy || !p || now < p.due) return Promise.resolve();
        if (p.attempt === 2 && (p.idleAt === null || now - p.idleAt < RETRY_MS) && now <= p.deadline) return Promise.resolve();
        if (now > p.deadline) { this.cancel('Comfort가 계속 바쁨'); return Promise.resolve(); }
        this.busy = true;
        return this.comfort.refresh().then((s) => {
            if (this.pending !== p) return;
            if (s.carOn && !p.belt) return this.cancel('시동 다시 켜짐');
            if (!s.parked) return this.cancel('차가 움직임');
            if (!this.allowed(p)) return this.cancel('꺼짐으로 바뀜');
            if (!s.exitSaved) return this.cancel('하차 위치가 저장되어 있지 않음');
            if (s.busy) return;
            this.pending = null;   // used up before sending: an error never repeats a move
            if (p.attempt === 2 && !offBy(s, this.target()).length) { this.set('arrived', ((this.now() - p.at) / 1000).toFixed(1) + '초'); this.onLeft(s.pos); return; }
            this.verify = { at: this.now(), start: p.attempt === 2 ? p.at : this.now(), seen: false, attempt: p.attempt, belt: p.belt };
            this.set('sent', p.attempt === 2 ? '한 번 더' : '');
            return this.comfort.send({ op: 'exit', seat: 'driver', save: false });
        }).catch((e) => { this.pending = this.verify = null; this.set('cancelled', e.message); })
            .then(() => { this.busy = false; });
    }
}
module.exports = { OffExit, CONFIRM_MS, DEADLINE_MS, NEAR, RETRY_MS };
