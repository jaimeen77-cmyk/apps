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
const CONFIRM_MS = 0, DEADLINE_MS = 20000, SEEN_MS = 10000;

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
    active() { return !!(this.pending || this.verify); }
    cancel(why) {
        if (!this.pending && !this.verify) return;
        this.pending = this.verify = null;
        this.set('cancelled', why);
    }
    observe(s) {
        if (!s.carOn && this.lastPower === true && this.prefs.offExit()) {
            const now = this.now();
            this.pending = { due: now + CONFIRM_MS, deadline: now + DEADLINE_MS, at: now };
            this.verify = null; this.set('waiting', '');
        } else if (s.carOn && this.pending) this.cancel('시동 다시 켜짐');
        this.lastPower = s.carOn;
        if (this.pending && !s.parked) this.cancel('차가 움직임');
        const v = this.verify;
        if (v) {
            if (s.job === 'exit' && s.jobSeat === 'driver') v.seen = true;
            else if (v.seen) { this.verify = null; this.set('arrived', ((this.now() - v.at) / 1000).toFixed(1) + '초'); this.onLeft(s.pos); }
            else if (this.now() - v.at > SEEN_MS) { this.verify = null; this.set('short', 'Comfort가 움직이지 않음'); }
        }
    }
    tick() {
        const p = this.pending, now = this.now();
        if (this.busy || !p || now < p.due) return Promise.resolve();
        if (now > p.deadline) { this.cancel('Comfort가 계속 바쁨'); return Promise.resolve(); }
        this.busy = true;
        return this.comfort.refresh().then((s) => {
            if (this.pending !== p) return;
            if (s.carOn) return this.cancel('시동 다시 켜짐');
            if (!s.parked) return this.cancel('차가 움직임');
            if (!this.prefs.offExit()) return this.cancel('꺼짐으로 바뀜');
            if (!s.exitSaved) return this.cancel('하차 위치가 저장되어 있지 않음');
            if (s.busy) return;
            this.pending = null;   // used up before sending: an error never repeats a move
            this.verify = { at: this.now(), seen: false };
            this.set('sent', '');
            return this.comfort.send({ op: 'exit', seat: 'driver', save: false });
        }).catch((e) => { this.pending = this.verify = null; this.set('cancelled', e.message); })
            .then(() => { this.busy = false; });
    }
}
module.exports = { OffExit, CONFIRM_MS, DEADLINE_MS };
