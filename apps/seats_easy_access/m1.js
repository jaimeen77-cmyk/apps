'use strict';
// Seats 0.10.0: ignition on -> the memory the driver chose (M1 or M2, Comfort's own memories saved from the app; not
// the car's memory buttons), per BMW profile (drivers.js). Timing as found on the car with Seats 0.6/0.7: 6 s after
// power-on was too early (the seat module ignored it), 8 s works; Comfort must be idle for 3 s first; when the seat
// ends more than 80 counts short, one more recall after 2 s idle. Never a third.
// One move per power cycle that was seen off while parked (kept in the setting m1OffSeen, so an app restart while
// driving does not move the seat). When the seat already is there nothing is sent. A driver not known (no profile,
// guest, not read within the minute) or who chose "none": nothing moves.
// 0.9.1 (the user: "stop the way back and go straight to M1"): Comfort's own Easy Access way back (door shut with the
// car on: back to the place before the door opened) is stopped with Comfort's {op:'stop'} when it starts for the
// driver within 60 s of the power-on and the driver (known by then) chose a memory; the memory is called instead
// (again, when the way back started after it was done). At most 3 stops per power cycle. Comfort's stop halts every
// seat move, so it is sent only then.
// 0.12.0 (the user: another key moved the seat to its own place - the car's key memory - and the ignition move then
// took it somewhere odd): the memory is called only while the seat still stands where it was left at the power-off (the
// exit move's end, drivers.leftAt(), within TOL on each axis); moved since (the car's key memory, its switches), it
// stays: status 'moved'.
// 0.12.1 (the user's seats.log and comfort.log, 2026-12-19): Comfort's moves overshoot by 20-40 counts and hunt while
// the diagnostic gateway is busy ("no answer", "STOP unconfirmed"); a recall sent again 2 s after such a move made one
// more back-and-forth, and 'already' took a seat 70+ counts away as there. Now: there = every axis within NEAR (40);
// the one more recall waits RETRY_MS (5 s) of Comfort idle, so the gateway has settled; still never a third.
const NEAR = 40, TOL = 80, WAIT_MS = 8000, IDLE_MS = 3000, RETRY_MS = 5000, DEADLINE_MS = 60000, SEEN_MS = 10000, MAX_STOPS = 3;
const NO_DRIVERS = { armed: () => false, pick: () => null };

class IgnitionMove {
    /** drivers: { armed(), pick() -> 'wait' | null | { slot, name } } */
    constructor(comfort, settings, drivers, options) {
        const o = options || {};
        this.comfort = comfort; this.settings = settings; this.drivers = drivers || NO_DRIVERS; this.now = o.now || Date.now;
        this.lastPower = null; this.pending = null; this.verify = null; this.retry = null; this.busy = false;
        this.guard = null;      // the power cycle's window for stopping Comfort's way back: { until, stops }
        this.status = 'idle';   // idle | waiting | sent | arrived | already | short | cancelled | skipped
        this.note = ''; this.who = ''; this.slot = null;
        comfort.on('state', (s) => this.observe(s));
        comfort.on('lost', () => { this.cancel('Comfort 연결 끊김'); this.lastPower = null; this.guard = null; });
    }
    armed() { return this.drivers.armed(); }
    set(status, note) { this.status = status; this.note = note || ''; }
    active() { return !!(this.pending || this.verify || this.retry || (this.guard && this.now() < this.guard.until)); }
    cancel(why) {
        if (!this.pending && !this.verify && !this.retry) return;
        this.pending = this.verify = this.retry = null;
        this.set('cancelled', why);
    }
    /** axes of the memory more than NEAR away: ["SLV +250"] */
    short(s, slot) {
        const t = s.mem[slot] || {};
        return Object.keys(t).filter((a) => num(s.pos[a]) && Math.abs(t[a] - s.pos[a]) > NEAR)
            .map((a) => a + ' ' + (t[a] - s.pos[a] > 0 ? '+' : '') + (t[a] - s.pos[a]));
    }
    observe(s) {
        if (!s.carOn) {
            if (this.lastPower !== false) { this.cancel('시동 꺼짐'); this.guard = null; }
            if (s.parked && this.armed() && this.settings.get('m1OffSeen') !== true) this.settings.set('m1OffSeen', true);
        } else if (this.lastPower !== true) {
            const seen = this.settings.get('m1OffSeen') === true;
            if (seen) this.settings.set('m1OffSeen', false);
            if (this.armed() && seen) {
                const now = this.now();
                this.pending = { due: now + WAIT_MS, deadline: now + DEADLINE_MS, idleAt: null };
                this.verify = this.retry = null; this.who = ''; this.slot = null;
                this.guard = { until: now + DEADLINE_MS, stops: 0 };
                this.set('waiting', '');
            }
        }
        this.lastPower = s.carOn;
        this.stopWayBack(s);
        this.watch(s);
        [this.pending, this.retry].forEach((p) => {
            if (!p) return;
            if (s.busy) p.idleAt = null; else if (p.idleAt === null) p.idleAt = this.now();
        });
        if ((this.pending || this.retry) && !s.parked) this.cancel('차가 움직임');
    }
    /** Comfort's own way back for the driver within the power cycle's window: stopped, the memory instead */
    stopWayBack(s) {
        const g = this.guard;
        if (!g || !s.carOn || s.job !== 'back' || s.jobSeat !== 'driver') return;
        if (this.now() > g.until || g.stops >= MAX_STOPS || g.sending) return;
        const pick = this.drivers.pick();
        if (!pick || pick === 'wait') return;     // driver not known yet, or "none": Comfort's way back runs
        g.stops++; g.sending = true;
        this.comfort.send({ op: 'stop' }).catch(() => {}).then(() => { g.sending = false; });
        if (!this.pending && !this.retry && !this.verify) {
            const now = this.now();
            this.pending = { due: now, deadline: now + 30000, idleAt: null };
        }
        this.set('waiting', '되돌리기 멈춤');
    }
    /** the recall just sent, until Comfort's memory job ends */
    watch(s) {
        const v = this.verify; if (!v) return;
        if (s.job === 'memory' && s.jobSeat === 'driver') { v.seen = true; return; }
        if (!v.seen) { if (this.now() - v.at > SEEN_MS) { this.verify = null; this.set('short', 'Comfort가 움직이지 않음'); } return; }
        this.verify = null;
        const off = this.short(s, v.slot);
        if (!off.length) return this.set('arrived', ((this.now() - v.at) / 1000).toFixed(1) + '초');
        if (v.attempt >= 2) return this.set('short', off.join(', '));
        this.retry = { due: this.now() + RETRY_MS, idleAt: null, deadline: this.now() + 30000, slot: v.slot };
        this.set('sent', '한 번 더');
    }
    /** the seat moved since the power-off (counters more than TOL from where it was left); nothing known: false */
    movedSince(s) {
        const left = this.drivers.leftAt ? this.drivers.leftAt() : null;
        if (!left || !s || !s.pos) return false;
        return Object.keys(left).some((a) => num(s.pos[a]) && Math.abs(s.pos[a] - left[a]) > TOL);
    }
    /** called about once a second while active */
    tick() {
        if (this.busy || (!this.pending && !this.retry)) return Promise.resolve();
        const p = this.retry || this.pending, now = this.now();
        if (now > p.deadline) { this.cancel(this.retry ? 'Comfort가 계속 바쁨' : '운전자를 알 수 없음'); return Promise.resolve(); }
        if (now < p.due || p.idleAt === null || now - p.idleAt < (this.retry ? RETRY_MS : IDLE_MS)) return Promise.resolve();
        let slot = p.slot;
        if (!this.retry) {
            const pick = this.drivers.pick();
            if (pick && pick !== 'wait' && this.movedSince(this.comfort.state)) { this.pending = null; this.set('moved', ''); return Promise.resolve(); }
            if (pick === 'wait') return Promise.resolve();     // the profile not read yet: until the deadline
            if (!pick) { this.pending = null; this.set('skipped', ''); return Promise.resolve(); }
            slot = pick.slot; this.who = pick.name; this.slot = slot;
        }
        this.busy = true;
        return this.comfort.refresh().then((s) => {
            if ((this.retry || this.pending) !== p) return;
            if (!s.carOn || !s.parked) return this.cancel('시동이나 정차 상태가 바뀜');
            if (s.busy) { p.idleAt = null; return; }
            if (!s.mem[slot]) return this.cancel('M' + (slot + 1) + '이 저장되어 있지 않음');
            if (!Object.keys(s.pos).length) return this.cancel('시트 위치를 알 수 없음');
            const attempt = this.retry ? 2 : 1;
            this.pending = this.retry = null;   // used up before sending: an error never repeats a move
            if (attempt === 1 && this.movedSince(s)) return this.set('moved', '');
            if (!this.short(s, slot).length) return this.set(attempt === 1 ? 'already' : 'arrived', '');
            this.verify = { at: this.now(), seen: false, attempt, slot };
            this.set('sent', attempt === 2 ? '한 번 더' : '');
            return this.comfort.send({ op: 'memory', seat: 'driver', slot, save: false });
        }).catch((e) => { this.pending = this.retry = this.verify = null; this.set('cancelled', e.message); })
            .then(() => { this.busy = false; });
    }
}
const num = (v) => typeof v === 'number' && isFinite(v);
module.exports = { IgnitionMove, TOL, NEAR, WAIT_MS, RETRY_MS };
