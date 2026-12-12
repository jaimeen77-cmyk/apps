'use strict';
// Seats 0.9.0: ignition on -> the driver's M1, through Comfort. Timing as found on the car with Seats 0.6/0.7:
// 6 s after power-on was too early (the seat module ignored it), 8 s works; Comfort must be idle for 3 s first;
// when the seat ends more than 80 counts short, one more recall after 2 s idle. Never a third.
// One recall per power cycle that was seen off while parked (kept in the setting m1OffSeen, so an app restart while
// driving does not move the seat). Comfort's own Easy Access way back (after the door) is waited for, and when the
// seat is already at M1 nothing is sent.
const TOL = 80, WAIT_MS = 8000, IDLE_MS = 3000, RETRY_MS = 2000, DEADLINE_MS = 60000, SEEN_MS = 10000;

class IgnitionM1 {
    constructor(comfort, settings, options) {
        const o = options || {};
        this.comfort = comfort; this.settings = settings; this.now = o.now || Date.now;
        this.lastPower = null; this.pending = null; this.verify = null; this.retry = null; this.busy = false;
        this.status = 'idle';   // idle | waiting | sent | arrived | already | short | cancelled
        this.note = '';
        comfort.on('state', (s) => this.observe(s));
        comfort.on('lost', () => { this.cancel('Comfort 연결 끊김'); this.lastPower = null; });
    }
    enabled() { return this.settings.get('ignitionM1') === true; }
    toggle() {
        this.settings.set('ignitionM1', !this.enabled());
        this.settings.set('m1OffSeen', false);
        this.cancel(this.enabled() ? '' : '끔');
        if (this.enabled()) this.set('idle', '');
        return this.enabled();
    }
    set(status, note) { this.status = status; this.note = note || ''; }
    active() { return !!(this.pending || this.verify || this.retry); }
    cancel(why) {
        if (!this.active()) return;
        this.pending = this.verify = this.retry = null;
        this.set('cancelled', why);
    }
    /** axes of M1 more than TOL away: ["SLV +250"] */
    short(s) {
        const t = s.m1 || {};
        return Object.keys(t).filter((a) => num(s.pos[a]) && Math.abs(t[a] - s.pos[a]) > TOL)
            .map((a) => a + ' ' + (t[a] - s.pos[a] > 0 ? '+' : '') + (t[a] - s.pos[a]));
    }
    observe(s) {
        if (!s.carOn) {
            if (this.lastPower !== false) this.cancel('시동 꺼짐');
            if (s.parked && this.enabled() && this.settings.get('m1OffSeen') !== true) this.settings.set('m1OffSeen', true);
        } else if (this.lastPower !== true) {
            const seen = this.settings.get('m1OffSeen') === true;
            if (seen) this.settings.set('m1OffSeen', false);
            if (this.enabled() && seen) {
                const now = this.now();
                this.pending = { due: now + WAIT_MS, deadline: now + DEADLINE_MS, idleAt: null };
                this.verify = this.retry = null;
                this.set('waiting', '');
            }
        }
        this.lastPower = s.carOn;
        this.watch(s);
        [this.pending, this.retry].forEach((p) => {
            if (!p) return;
            if (s.busy) p.idleAt = null; else if (p.idleAt === null) p.idleAt = this.now();
        });
        if ((this.pending || this.retry) && !s.parked) this.cancel('차가 움직임');
    }
    /** the recall just sent, until Comfort's memory job ends */
    watch(s) {
        const v = this.verify; if (!v) return;
        if (s.job === 'memory' && s.jobSeat === 'driver') { v.seen = true; return; }
        if (!v.seen) { if (this.now() - v.at > SEEN_MS) { this.verify = null; this.set('short', 'Comfort가 움직이지 않음'); } return; }
        this.verify = null;
        const off = this.short(s);
        if (!off.length) return this.set('arrived', ((this.now() - v.at) / 1000).toFixed(1) + '초');
        if (v.attempt >= 2) return this.set('short', off.join(', '));
        this.retry = { due: this.now() + RETRY_MS, idleAt: null, deadline: this.now() + 30000 };
        this.set('sent', '한 번 더');
    }
    /** called about once a second while active */
    tick() {
        if (this.busy || (!this.pending && !this.retry)) return Promise.resolve();
        if (!this.enabled()) { this.cancel('끔'); return Promise.resolve(); }
        const p = this.retry || this.pending, now = this.now();
        if (now > p.deadline) { this.cancel(this.retry ? 'Comfort가 계속 바쁨' : '준비 시간 초과'); return Promise.resolve(); }
        if (now < p.due || p.idleAt === null || now - p.idleAt < (this.retry ? RETRY_MS : IDLE_MS)) return Promise.resolve();
        this.busy = true;
        return this.comfort.refresh().then((s) => {
            if ((this.retry || this.pending) !== p) return;
            if (!s.carOn || !s.parked) return this.cancel('시동이나 정차 상태가 바뀜');
            if (s.busy) { p.idleAt = null; return; }
            if (!s.m1) return this.cancel('M1이 저장되어 있지 않음');
            if (!Object.keys(s.pos).length) return this.cancel('시트 위치를 알 수 없음');
            const attempt = this.retry ? 2 : 1;
            this.pending = this.retry = null;   // used up before sending: an error never repeats a move
            if (!this.short(s).length) return this.set(attempt === 1 ? 'already' : 'arrived', '');
            this.verify = { at: this.now(), seen: false, attempt };
            this.set('sent', attempt === 2 ? '한 번 더' : '');
            return this.comfort.send({ op: 'memory', seat: 'driver', slot: 0, save: false });
        }).catch((e) => { this.pending = this.retry = this.verify = null; this.set('cancelled', e.message); })
            .then(() => { this.busy = false; });
    }
}
const num = (v) => typeof v === 'number' && isFinite(v);
module.exports = { IgnitionM1, TOL, WAIT_MS };
