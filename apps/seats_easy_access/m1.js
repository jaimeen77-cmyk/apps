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
// 0.13.0 (the user, after the logs showed every recall with the car on ending in "STOP unconfirmed" and every move with
// the car off clean: "move to M1 before the ignition"): the driver door from Comfort's log (helper.js, seats-helper
// 0.3.0). With the car off and parked, the driver door closed for the second time or later since the car off (the first
// is getting out), within FRESH_MS, and the opening before it not the car's own "standby, nobody in the car" (getting
// out): the memory is called EARLY_DUE_MS later, with the car off. The driver door opened again before or during it:
// stopped. At the power-on after it, nothing more is called (Comfort's way back is still stopped, as since 0.9.1, and
// the memory is called then only when the seat is not there). No door known (helper missing, the head unit started
// later): the power-on move as before. On the car's logs (2026-11-21..12-19) 120 of 183 power-ons had such a door; in
// 14 the door had closed more than 30 minutes before (someone took something from the car: an empty seat moves).
// 0.13.1 (the user's fifth logs, 18:13: the early move ran, and at the power-on Comfort's way back was stopped before the
// seat moved, but three stops went out within 1.1 s while Comfort still said 'back'; the user: "will it work when another
// driver gets in, with another key?"): one stop per STOP_WAIT_MS (3 s) while Comfort finishes it; and at the power-on
// after an early move the driver is read again (as before, after WAIT_MS): the same driver whose memory was called
// before - nothing (status 'already', note '시동 전 도착'); another driver (the profile read at the door was still the
// last one: on the car the profile changed about a second before the power-on, 2026-12-19 13:41) - that driver's
// choice is called as at any power-on, from where the seat is (not "moved": this app moved it).
const STOP_WAIT_MS = 3000;
// 0.14.0 (the user: "if the car is not started and the door opens, back again"): the driver door opened with the car
// off after this app moved the seat forward before the power-on (or while it moves: stopped first) -> options.onBack()
// 0.17.0 (the user: "as at first: the door shut, the seat forward; ignition off, back"): seats.js gives no onBack, so a
// door opening only stops a move still running (the next door shut moves it again; else the power-on move).
// (seats.js: the exit move again, offexit.js again()); the seat then counts as where it was left, so the next door shut
// moves it again and the power-on as before. Also covers an empty seat moved after someone took something out of the
// car: the next opening of the door brings it back.
// 0.19.0 (the user: "the door shut, it goes forward 1-2 s later; faster?"): 0.3 s after the door line (was 1.5 s), and
// seats.js wakes for it at once (it waited for its next round, up to 1 s more)
// 0.19.1 (a seat nobody touched was taken as moved and left there): the seat at the exit position counts as where it was
// left (Comfort's link lost during the exit move: leftAt still had the place of the power-off), and so does the place
// where Comfort's own way back ended, stopped or not, when the seat had not been moved before it. Moved by hand, by the
// car's key memory: left there, as since 0.12.0.
// 0.21.0: byBelt() - the same recall when the driver's belt is fastened (beltmove.js), ignition on or off; while that is
// chosen the ignition calls nothing (Comfort's own way back is still stopped: the belt alone decides).
const EARLY_DUE_MS = 300, EARLY_DEADLINE_MS = 40000, FRESH_MS = 30000, LEAVE_MS = 1000;
const NEAR = 40, TOL = 80, WAIT_MS = 8000, IDLE_MS = 3000, RETRY_MS = 5000, DEADLINE_MS = 60000, BELT_DEADLINE_MS = 30000, SEEN_MS = 10000, MAX_STOPS = 3;
const NO_DRIVERS = { armed: () => false, pick: () => null };

class IgnitionMove {
    /** drivers: { armed(), pick() -> 'wait' | null | { slot, name } } */
    constructor(comfort, settings, drivers, options) {
        const o = options || {};
        this.comfort = comfort; this.settings = settings; this.drivers = drivers || NO_DRIVERS; this.now = o.now || Date.now;
        this.onBack = o.onBack || null;   // 0.17.0: none from seats.js (the door opening only stops a running move)
        this.lastPower = null; this.pending = null; this.verify = null; this.retry = null; this.busy = false;
        this.guard = null;      // the power cycle's window for stopping Comfort's way back: { until, stops }
        this.rest = null;       // 0.19.1: the seat's counters when Comfort last stood idle
        this.status = 'idle';   // idle | waiting | sent | arrived | already | short | cancelled | skipped
        this.note = ''; this.who = ''; this.slot = null;
        this.earlyFor = 0;      // the door line (its time) an early move was started for
        this.earlyRan = false;  // this power-off: the memory called (or found there) before the power-on
        this.earlyTouched = false;  // this power-off: an early recall was sent (the seat is no longer where it was left)
        this.earlyId = null;    // 0.13.1: the driver (profile id) the early memory was for
        comfort.on('state', (s) => this.observe(s));
        comfort.on('lost', () => { this.cancel('Comfort 연결 끊김'); this.lastPower = null; this.guard = null; this.rest = null; });
    }
    armed() { return this.drivers.armed(); }
    there(slot) { const s = this.comfort.state; return !!(s && s.mem[slot]) && !this.short(s, slot).length; }
    beltOnly() { return !!(this.drivers.byBelt && this.drivers.byBelt()); }
    /** touched: this app's own exit move was cut short, so the seat is not where it was left (it was not moved by hand) */
    byBelt(touched) {
        const now = this.now(), s = this.comfort.state;
        this.verify = this.retry = null; this.earlyTouched = this.earlyRan = false;
        this.pending = { due: now, deadline: now + BELT_DEADLINE_MS, idleAt: !s || s.busy ? null : now - IDLE_MS, belt: true, touched: !!touched };
        this.who = ''; this.slot = null; this.set('belt', '');
    }
    /** the exit move with the car on and the door shut: Comfort's own way back after it is stopped as at a power-on */
    guardBack() { this.guard = { until: this.now() + DEADLINE_MS, stops: 0 }; }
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
            if (this.lastPower !== false) { this.cancel('시동 꺼짐'); this.guard = null; this.earlyRan = this.earlyTouched = false; this.earlyId = null; }
            if (s.parked && this.armed() && this.settings.get('m1OffSeen') !== true) this.settings.set('m1OffSeen', true);
        } else if (this.lastPower !== true) {
            const seen = this.settings.get('m1OffSeen') === true;
            if (seen) this.settings.set('m1OffSeen', false);
            if (this.armed() && seen) {
                const now = this.now();
                this.guard = { until: now + DEADLINE_MS, stops: 0 };
                if (this.beltOnly()) { /* the belt alone */ }
                else if (this.earlyRan) {
                    // the early move ran (or still runs): only the driver checked again after WAIT_MS (0.13.1)
                    if (this.pending && this.pending.early) this.pending = null;
                    if (!this.verify && !this.retry) this.pending = { due: now + WAIT_MS, deadline: now + DEADLINE_MS, idleAt: null, check: true };
                } else {
                    this.pending = { due: now + WAIT_MS, deadline: now + DEADLINE_MS, idleAt: null };
                    this.verify = this.retry = null; this.who = ''; this.slot = null;
                    this.set('waiting', '');
                }
            }
        }
        this.lastPower = s.carOn;
        this.followWayBack(s);
        this.stopWayBack(s);
        this.watch(s);
        [this.pending, this.retry].forEach((p) => {
            if (!p) return;
            if (s.busy) p.idleAt = null; else if (p.idleAt === null) p.idleAt = this.now();
        });
        if ((this.pending || this.retry) && !s.parked) this.cancel('차가 움직임');
    }
    /** 0.13.0: the driver door, from Comfort's log (helper.js doorOf) */
    door(d) {
        if (!d) return;
        const early = [this.pending, this.verify, this.retry].some((p) => p && p.early);
        if (d.driver === 'open') {
            const st = this.comfort.state;
            if (!early && !(this.onBack && this.earlyTouched && st && !st.carOn && d.at !== this.backFor)) return;
            this.backFor = d.at;
            const moving = !!(this.verify && this.verify.early) || this.busy;
            this.pending = this.verify = this.retry = null;
            if (moving) this.comfort.send({ op: 'stop' }).catch(() => {});
            this.earlyRan = false;   // stopped short or brought back: the power-on move then
            if (this.earlyTouched && this.onBack && this.onBack('문 열림')) {
                this.earlyTouched = false; this.earlyId = null;
                return this.set('back', '문 열림');
            }
            return this.set('cancelled', '문 열림');
        }
        const s = this.comfort.state;
        if (d.driver !== 'closed' || !s || s.carOn || !s.parked || early) return;
        if (!(d.off > d.on) || d.at < d.off || d.closes < 2 || d.at === this.earlyFor) return;
        if (d.standby && d.opened && Math.abs(d.standby - d.opened) <= LEAVE_MS) return;   // the car: nobody in it
        const now = this.now();
        if (now - d.at > FRESH_MS || !this.armed() || this.settings.get('m1OffSeen') !== true) return;
        if (this.pending || this.verify || this.retry || this.busy) return;
        this.earlyFor = d.at;
        this.pending = { due: now + EARLY_DUE_MS, deadline: now + EARLY_DEADLINE_MS, idleAt: s.busy ? null : now - IDLE_MS, early: true };
        this.who = ''; this.slot = null;
        this.set('door', '');
    }
    /** 0.19.1: Comfort's own way back moves the seat too: where it ends is where the seat was left, unless moved before it */
    followWayBack(s) {
        const g = this.guard;
        if (g && s.carOn && s.job === 'back' && s.jobSeat === 'driver') {
            if (!g.back) g.back = { moved: this.movedSince(Object.assign({}, s, { pos: this.rest || s.pos })) };
        } else if (g && g.back && !s.busy) {
            if (!g.back.moved && this.drivers.setLeftAt && Object.keys(s.pos).length) this.drivers.setLeftAt(s.pos);
            g.back = null;
        }
        if (!s.busy) this.rest = s.pos;
    }
    /** Comfort's own way back for the driver within the power cycle's window: stopped, the memory instead */
    stopWayBack(s) {
        const g = this.guard;
        if (!g || !s.carOn || s.job !== 'back' || s.jobSeat !== 'driver') return;
        if (this.now() > g.until || g.stops >= MAX_STOPS || g.sending) return;
        if (g.stopAt && this.now() - g.stopAt < STOP_WAIT_MS) return;   // 0.13.1: Comfort still finishing the last stop
        const pick = this.drivers.pick();
        if (!pick || pick === 'wait') return;     // driver not known yet, or "none": Comfort's way back runs
        g.stops++; g.sending = true; g.stopAt = this.now();
        this.comfort.send({ op: 'stop' }).catch(() => {}).then(() => { g.sending = false; });
        if (this.beltOnly()) return;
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
        if (!off.length) return this.set('arrived', (v.early ? '시동 전, ' : '') + ((this.now() - v.at) / 1000).toFixed(1) + '초');
        if (v.attempt >= 2) return this.set('short', off.join(', '));
        this.retry = { due: this.now() + RETRY_MS, idleAt: null, deadline: this.now() + 30000, slot: v.slot, early: v.early, belt: v.belt };
        this.set('sent', '한 번 더');
    }
    /** the seat moved since the power-off (counters more than TOL from where it was left and from the exit position); nothing known: false */
    movedSince(s) {
        const left = this.drivers.leftAt ? this.drivers.leftAt() : null;
        if (!left || !s || !s.pos) return false;
        const away = (from) => Object.keys(left).some((a) => num(s.pos[a]) && !(Math.abs(s.pos[a] - from[a]) <= TOL));
        const exit = s.exit || (this.drivers.exitAt ? this.drivers.exitAt() : null);
        return away(left) && !(exit && !away(exit));   // (an axis the exit position does not have: away)
    }
    /** 0.19.0: when the next move is due (ms), or null: seats.js polls then instead of at its next round */
    nextDue() { const p = this.retry || this.pending; return p && !this.busy ? p.due : null; }
    /** called about once a second while active */
    tick() {
        if (this.busy || (!this.pending && !this.retry)) return Promise.resolve();
        const p = this.retry || this.pending, now = this.now();
        if (now > p.deadline) { this.cancel(this.retry ? 'Comfort가 계속 바쁨' : '운전자를 알 수 없음'); return Promise.resolve(); }
        if (now < p.due || p.idleAt === null || now - p.idleAt < (this.retry ? RETRY_MS : IDLE_MS)) return Promise.resolve();
        let slot = p.slot, pid = null;
        if (!this.retry) {
            const pick = this.drivers.pick();
            if (pick && pick !== 'wait' && !this.earlyTouched && !p.touched && !(p.belt && this.there(pick.slot)) && this.movedSince(this.comfort.state)) { this.pending = null; this.set('moved', ''); return Promise.resolve(); }
            if (pick === 'wait') return Promise.resolve();     // the profile not read yet: until the deadline
            if (!pick) { this.pending = null; this.set('skipped', ''); return Promise.resolve(); }
            slot = pick.slot; this.who = pick.name; this.slot = slot; pid = pick.id;
            if (p.check && pick.id === this.earlyId) {
                // 0.13.1: the same driver as before the power-on: left as it is
                this.pending = null; this.set('already', '시동 전 도착'); return Promise.resolve();
            }
        }
        this.busy = true;
        return this.comfort.refresh().then((s) => {
            if ((this.retry || this.pending) !== p) return;
            if (!s.parked || (!p.belt && ((p.early && s.carOn && !this.retry) || (!p.early && !s.carOn)))) return this.cancel('시동이나 정차 상태가 바뀜');
            if (s.busy) { p.idleAt = null; return; }
            if (!s.mem[slot]) return this.cancel('M' + (slot + 1) + '이 저장되어 있지 않음');
            if (!Object.keys(s.pos).length) return this.cancel('시트 위치를 알 수 없음');
            const attempt = this.retry ? 2 : 1;
            this.pending = this.retry = null;   // used up before sending: an error never repeats a move
            if (attempt === 1 && !this.earlyTouched && !p.touched && !(p.belt && !this.short(s, slot).length) && this.movedSince(s)) return this.set('moved', '');
            if (p.early) { this.earlyRan = true; this.earlyId = pid; }
            if (p.early && this.short(s, slot).length) this.earlyTouched = true;
            if (!this.short(s, slot).length) return this.set(attempt === 1 ? 'already' : 'arrived', p.early ? '시동 전' : '');
            this.verify = { at: this.now(), seen: false, attempt, slot, early: !!p.early, belt: p.belt };
            this.set('sent', (p.early ? '시동 전' : '') + (p.early && attempt === 2 ? ', ' : '') + (attempt === 2 ? '한 번 더' : ''));
            return this.comfort.send({ op: 'memory', seat: 'driver', slot, save: false });
        }).catch((e) => { this.pending = this.retry = this.verify = null; this.set('cancelled', e.message); })
            .then(() => { this.busy = false; });
    }
}
const num = (v) => typeof v === 'number' && isFinite(v);
module.exports = { IgnitionMove, TOL, NEAR, WAIT_MS, RETRY_MS, EARLY_DUE_MS, FRESH_MS };
