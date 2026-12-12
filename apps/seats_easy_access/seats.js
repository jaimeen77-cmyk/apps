'use strict';
// Seats 0.9.0 (the user: use Comfort as it is; the app does two things only):
//   1. "Save exit position": the driver moves the seat with the car's own switches, presses it, and Comfort keeps
//      that position as the exit position (and its Easy Access is switched on: door open, out; then back).
//   2. Ignition on: the driver's M1 (m1.js).
// Runs in the background from app start. Light: one Comfort status every 2 s (every 1 s while an M1 recall is
// being prepared or checked); with no Comfort socket only a connect try every 5 s.
const EventEmitter = require('events');
const { Comfort } = require('./comfort');
const { IgnitionM1 } = require('./m1');
const IDLE_MS = 2000, ACTIVE_MS = 1000, MISSING_MS = 5000;

class Seats extends EventEmitter {
    constructor(ctx, options) {
        super();
        const o = options || {};
        this.comfort = o.comfort || new Comfort(o);
        this.settings = (ctx && ctx.settings) || memorySettings();
        this.m1 = new IgnitionM1(this.comfort, this.settings, { now: o.now });
        this.message = ''; this.saving = false; this.closed = false; this.timer = null; this.polling = false;
        this.comfort.on('state', () => this.emit('change'));
        this.comfort.on('change', () => this.emit('change'));
    }
    start() { this.poll(); return this; }
    schedule() {
        if (this.closed) return;
        clearTimeout(this.timer);
        const ms = this.comfort.missing() ? MISSING_MS : this.m1.active() ? ACTIVE_MS : IDLE_MS;
        this.timer = setTimeout(() => this.poll(), ms);
        if (this.timer.unref) this.timer.unref();
    }
    poll() {
        if (this.closed || this.polling) return;
        this.polling = true;
        const before = this.m1.status + this.m1.note;
        this.comfort.refresh().then(() => this.m1.tick(), () => {})
            .then(() => { this.polling = false; if (this.m1.status + this.m1.note !== before) this.emit('change'); this.schedule(); });
    }
    /** the driver seat's present position -> Comfort's exit position, and Comfort's Easy Access on */
    saveExit() {
        if (this.saving) return Promise.resolve();
        this.saving = true; this.say('저장 중…');
        return this.comfort.refresh().then((s) => {
            if (!s.parked) throw new Error('정차 상태에서만 저장할 수 있습니다');
            if (s.busy) throw new Error('시트가 움직이는 중입니다');
            if (!Object.keys(s.pos).length) throw new Error('운전석 위치를 알 수 없습니다');
            return this.comfort.send({ op: 'exit', seat: 'driver', save: true })
                .then(() => (s.easyExit ? null : this.comfort.send({ op: 'set', settings: { easyExit: true } })))
                .then(() => this.comfort.refresh());
        }).then((s) => {
            this.say(s && s.exitSaved ? '하차 위치를 저장했습니다' : '저장을 보냈습니다. 하차 위치가 아직 보이지 않습니다');
        }, (e) => this.say('저장 안 됨: ' + (this.comfort.missing() ? 'Comfort가 없습니다' : e.message)))
            .then(() => { this.saving = false; this.emit('change'); });
    }
    /** (0.9.2) the driver seat's present position -> Comfort's M1 (Comfort's own memory, not the car's M1 button) */
    saveM1() {
        if (this.saving) return Promise.resolve();
        this.saving = true; this.say('저장 중…');
        return this.comfort.refresh().then((s) => {
            if (!s.parked) throw new Error('정차 상태에서만 저장할 수 있습니다');
            if (s.busy) throw new Error('시트가 움직이는 중입니다');
            if (!Object.keys(s.pos).length) throw new Error('운전석 위치를 알 수 없습니다');
            return this.comfort.send({ op: 'memory', seat: 'driver', slot: 0, save: true }).then(() => this.comfort.refresh());
        }).then((s) => {
            this.say(s && s.m1 ? 'M1을 저장했습니다' : '저장을 보냈습니다. M1이 아직 보이지 않습니다');
        }, (e) => this.say('저장 안 됨: ' + (this.comfort.missing() ? 'Comfort가 없습니다' : e.message)))
            .then(() => { this.saving = false; this.emit('change'); });
    }
    toggleM1() { this.m1.toggle(); this.emit('change'); }
    say(m) { this.message = m; this.emit('change'); }
    status() {
        const c = this.comfort;
        return { comfort: c.connected() ? 'connected' : c.missing() ? 'missing' : 'off', state: c.state, m1On: this.m1.enabled(),
            m1: this.m1.status, m1Note: this.m1.note, message: this.message, saving: this.saving };
    }
    close() { this.closed = true; clearTimeout(this.timer); this.m1.cancel('앱 종료'); this.comfort.close(); }
}
function memorySettings() { const v = {}; return { get: (k) => v[k], set: (k, x) => { v[k] = x; } }; }

function start(ctx, options) {
    const seats = new Seats(ctx, options).start();
    if (ctx && ctx.app && ctx.app.on) ctx.app.on('shutdown', () => seats.close());
    return { seats, close: () => seats.close() };
}
module.exports = { start, Seats };
