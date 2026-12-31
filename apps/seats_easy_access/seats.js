'use strict';
// Seats 0.11.0 (the user: use Comfort as it is; per driver: "driver A: ignition on -> M1, driver B: -> M2"):
//   - save the exit position, M1 and M2 (Comfort's own memories: not the car's memory buttons);
//   - ignition off: the exit position (offexit.js), switched on / off in the app (0.11.0, the user: "ignition off, not
//     door open", as Seats 0.7); Comfort's own door-open Easy Access is switched off once (doorOff in drivers.json);
//   - ignition on: the memory the driver (BMW profile, drivers.js) chose: M1, M2 or none (m1.js).
// Runs in the background from app start. Light: one Comfort status every 2 s (every 1 s while an ignition move is
// being prepared or checked); with no Comfort socket only a connect try every 5 s. The driver's profile is read only
// while the screen is shown or an ignition move is prepared.
// 0.16.0 (the user: "ignition off: back; the door shut: stays; opened and shut again: stays back - the default; once the
// seat occupancy is known we work on it"): the move before the ignition on a door shut (0.13.0-0.15.0) is a switch, off
// by default; and an Occupancy check (seats-helper 0.6.0) writes the car's seat occupancy and belt values to seats.log
// beside the door lines and Comfort's power state, to find a value that tells someone sitting in the seat.
// 0.17.0 (the user's eighth logs: no occupancy value moved with the car off; "as at first: the door shut, the seat
// forward; ignition off, back - and done"): the door-shut move is on by default again (doorMove in drivers.json, a new
// key so 0.16.0's saved "off" does not stay); a door opening no longer brings the seat back (it only stops a move).
// 0.18.0 (the user: "Occupancy check and Get logs off; the switch on the right only the app on / off"): one switch,
// App on / off (appOn in drivers.json, on by default): off, nothing moves (no exit position, no door-shut or ignition
// move). The Seats helper (Get logs, Occupancy check) is no longer used by the app.
// 0.19.2 (value check; a driver whose seat never moved, both "last" lines "idle": the app never saw the car go off): the
// screen shows Comfort's carOn as it is now and how long ago it last went from on to off, kept over a restart.
// 0.19.3 (value check; there Comfort says off with the ignition on too): and the head unit's own power state (power.js)
// with its last values, on the screen and in seats.log. No move depends on it yet.
// 0.20.0 (the user: "fix it"; that car's value follows the ignition): where Comfort never says on, the power state does
// (ignition.js), after one drive; every other car as before.
// 0.21.0 (the user: choose between the moves as they are and the belt in P): what starts the moves is a choice, the doors
// and the ignition (as before, the default) or the driver's belt (beltmove.js).
const EventEmitter = require('events');
const { Comfort } = require('./comfort');
const { IgnitionMove } = require('./m1');
const { Drivers } = require('./drivers');
const { OffExit } = require('./offexit');
const { SeatLog } = require('./seatlog');
const { DoorLog } = require('./doorlog');
const { Power } = require('./power');
const { Ignition } = require('./ignition');
const { Belt } = require('./belt');
const { BeltMove } = require('./beltmove');
const IDLE_MS = 2000, ACTIVE_MS = 1000, MISSING_MS = 5000;

class Seats extends EventEmitter {
    constructor(ctx, options) {
        super();
        const o = options || {};
        this.comfort = o.comfort || new Comfort(o);
        this.settings = (ctx && ctx.settings) || memorySettings();
        this.drivers = o.drivers || new Drivers(ctx && ctx.signals, ctx && ctx.dataDir, { now: o.now, onChange: () => this.emit('change') });
        this.drivers.migrateFrom(this.settings.get('ignitionM1') === true);   // 0.9.2's one switch
        // 0.20.0: Comfort's carOn, or the power state's word on a car where Comfort never says on
        this.ignition = new Ignition(this.drivers, { now: o.now, onChange: () => this.comfort.again(), onAdopt: () => this.adopt() });
        this.comfort.ignition = (on, parked) => this.ignition.carOn(on, parked);
        // 0.12.0: seats.log (seatlog.js): what Comfort reports, what this app sends and why
        this.log = new SeatLog(ctx && ctx.dataDir);
        // 0.15.0: the driver door from Comfort's log, read by this app (doorlog.js; the helper no longer needed for it)
        this.doorLog = o.doorLog || new DoorLog(o);
        const send = this.comfort.send.bind(this.comfort);
        this.comfort.send = (m) => { if (m && m.op !== 'get') this.log.write('send', { m, move: this.move ? this.move.status : '', off: this.offExit ? this.offExit.status : '' }); return send(m); };
        this.comfort.on('state', (st) => this.log.state(st));
        this.move = new IgnitionMove(this.comfort, this.settings, this.drivers, { now: o.now });   // 0.17.0: no way back on a door opening
        this.offExit = new OffExit(this.comfort, this.drivers, { now: o.now, onLeft: (pos) => this.drivers.setLeftAt(pos) });
        this.power = o.power || new Power(ctx && ctx.signals, { now: o.now, onValue: (v) => {
            if (this.powerSeen === v) return;
            this.powerSeen = v; this.drivers.addPower(v);
            this.log.write('power', { v, carOn: this.comfort.state ? this.comfort.comfortOn : null });
            this.ignition.power(v);
            this.emit('change');
        } });
        // 0.20.1: the seat belt value check (belt.js), only while switched on on the screen
        this.belt = new Belt(ctx && ctx.signals, { now: o.now, log: (k, d) => this.log.write(k, d), onChange: () => this.emit('change') });
        this.beltMove = new BeltMove(ctx && ctx.signals, { comfort: this.comfort, drivers: this.drivers, move: this.move, offExit: this.offExit },
            { now: o.now, log: (k, d) => this.log.write(k, d), onChange: () => this.emit('change'), wake: () => this.wake() });
        this.message = ''; this.saving = false; this.closed = false; this.timer = null; this.polling = false; this.shown = false;
        // 0.11.1: a power-off seen in a status Comfort pushed: the exit position at once, not at the next poll
        // 0.11.2: a power-on likewise: the driver read at once (force), so Comfort's own way back (it moves 2 s after
        // power-on) is stopped before the seat moves when the driver chose M1 / M2 (the user: the seat went back and forth)
        this.lastOn = null;
        this.comfort.on('state', (st) => {
            this.doorOff(st);
            const on = st.carOn && this.lastOn === false;
            if (!st.carOn && this.lastOn === true) this.drivers.setOffSeen();
            // 0.12.0: where the seat stands at the power-off (the exit move's end replaces it)
            if (!st.carOn && this.lastOn === true && Object.keys(st.pos).length) this.drivers.setLeftAt(st.pos);
            this.lastOn = st.carOn;
            this.followDoor(st);
            if ((this.offExit.pending || (on && this.move.active())) && !this.closed) {
                if (on) this.drivers.refresh(true);
                if (!this.polling) { clearTimeout(this.timer); this.poll(); }
            }
            this.logStatus();
            this.emit('change');
        });
        this.comfort.on('change', () => this.emit('change'));
        this.comfort.on('lost', () => { this.doorLog.setOn(false); this.ignition.lost(); });
        // 0.13.0: the driver door (Comfort's log; 0.15.0 read by this app) for the move before the power-on
        this.doorLog.on('door', (d) => {
            this.log.write('door', d);
            // 0.13.1: the profile read at each door line, so seats.log shows when another key's profile comes
            if (!this.closed) this.drivers.refresh(true).then(() => this.logStatus(), () => {});
            if (this.drivers.early()) this.move.door(d);
            this.logStatus();
            if (this.move.active() && !this.polling && !this.closed) { clearTimeout(this.timer); this.poll(); }
            this.emit('change');
        });
    }
    /** 0.20.0: the power state counts from now on (in mid-drive): what was seen of the ignition before starts over, no move */
    adopt() {
        this.log.write('ignition', { by: 'power' });
        this.settings.set('m1OffSeen', false);
        this.move.lastPower = this.offExit.lastPower = this.lastOn = null;
    }
    /** 0.13.0: the door followed only while it can start a move: the car off and parked, a memory armed, the power-off seen */
    doorsWanted(st) {
        return !this.closed && !!st && st.carOn === false && !!st.parked && this.drivers.early() && this.move.armed() && this.settings.get('m1OffSeen') === true;
    }
    followDoor(st) { this.doorLog.setOn(this.doorsWanted(st || this.comfort.state), this.ignition.byPower() ? this.drivers.offSeenAt() : 0); }
    /** seats.log: the two moves' status and the driver read, when they change */
    logStatus() {
        this.log.status('move', this.move.status, this.move.note);
        this.log.status('off', this.offExit.status, this.offExit.note);
        const d = this.drivers, id = d.id ? String(d.id).slice(0, 8) : 'none';
        this.log.status('driver', id, d.stable && d.stable() ? 'stable' : '');
    }
    /** Comfort's own door-open Easy Access off, once (the exit position comes with ignition off instead) */
    doorOff(st) {
        if (this.drivers.doorOff() || this.doorOffSending) return;
        if (!st.easyExit) return this.drivers.markDoorOff();
        this.doorOffSending = true;
        this.comfort.send({ op: 'set', settings: { easyExit: false } }).then(() => this.drivers.markDoorOff(), () => {})
            .then(() => { this.doorOffSending = false; });
    }
    /** a poll now instead of at the next round */
    wake() { if (!this.polling && !this.closed) { clearTimeout(this.timer); this.poll(); } }
    active() { return this.beltMove.active() || this.move.active() || this.offExit.active(); }
    start() { this.beltMove.follow(); this.power.start(); this.poll(); return this; }
    setShown(on) { this.shown = !!on; if (this.shown) this.drivers.refresh(true); }
    schedule() {
        if (this.closed) return;
        clearTimeout(this.timer);
        let ms = this.comfort.missing() ? MISSING_MS : this.active() ? ACTIVE_MS : IDLE_MS;
        // 0.19.0: a move due sooner (the door-shut move, 0.3 s after the door): polled then
        const due = this.move.nextDue ? this.move.nextDue() : null;
        const left = typeof due === 'number' ? due - this.move.now() : -1;
        if (left >= 0 && left < ms) ms = left + 10;   // (already due: waiting for Comfort or the driver, the usual round)
        this.timer = setTimeout(() => this.poll(), ms);
        if (this.timer.unref) this.timer.unref();
    }
    poll() {
        if (this.closed || this.polling) return;
        this.polling = true;
        // (every round while the ignition depends on it, or may come to)
        if (this.ignition.byPower()) this.power.refresh(ACTIVE_MS); else if (this.shown || this.drivers.ignition() === null) this.power.refresh();
        const sig = () => [this.move.status, this.move.note, this.offExit.status, this.offExit.note].join('|'), before = sig();
        const who = this.shown || this.move.active() || this.beltMove.active() ? this.drivers.refresh() : Promise.resolve();
        Promise.all([who, this.comfort.refresh().catch(() => null)]).then(() => this.beltMove.tick()).then(() => this.offExit.tick()).then(() => this.move.tick()).catch(() => {})
            .then(() => { this.polling = false; this.logStatus(); if (sig() !== before) this.emit('change'); this.schedule(); });
    }
    /** a save on Comfort, checked by its next status */
    save(label, message, check) {
        if (this.saving) return Promise.resolve();
        this.saving = true; this.say('저장 중…');
        return this.comfort.refresh().then((s) => {
            if (!s.parked) throw new Error('정차 상태에서만 저장할 수 있습니다');
            if (s.busy) throw new Error('시트가 움직이는 중입니다');
            if (!Object.keys(s.pos).length) throw new Error('운전석 위치를 알 수 없습니다');
            return message(s).then(() => this.comfort.refresh());
        }).then((s) => this.say(s && check(s) ? label + josa(label, '을', '를') + ' 저장했습니다' : '저장을 보냈습니다. ' + label + josa(label, '이', '가') + ' 아직 보이지 않습니다'),
            (e) => this.say('저장 안 됨: ' + (this.comfort.missing() ? 'Comfort가 없습니다' : e.message)))
            .then(() => { this.saving = false; this.emit('change'); });
    }
    /** the driver seat's present position -> Comfort's exit position */
    saveExit() {
        // 0.12.2: the counters at the save kept (the exit move is checked against them; Comfort's status has none)
        return this.save('하차 위치', () => this.comfort.send({ op: 'exit', seat: 'driver', save: true }),
            (s) => { if (s.exitSaved && Object.keys(s.pos).length) { this.drivers.setExitAt(s.pos); this.log.write('exitAt', { pos: s.pos }); } return s.exitSaved; });
    }
    /** slot 0 / 1: the driver seat's present position -> Comfort's M1 / M2 (not the car's memory buttons) */
    saveMemory(slot) {
        return this.save('M' + (slot + 1), () => this.comfort.send({ op: 'memory', seat: 'driver', slot, save: true }), (s) => !!s.mem[slot]);
    }
    saveM1() { return this.saveMemory(0); }
    /** 0.18.0: the app on / off (one switch): off, nothing moves */
    toggleApp() {
        const on = !this.drivers.appOn();
        this.drivers.setAppOn(on);
        if (!on) { this.offExit.cancel('꺼짐으로 바뀜'); if (this.move.active()) this.move.cancel('꺼짐으로 바뀜'); }
        this.followDoor(); this.beltMove.follow();
        this.say('');
    }
    /** 0.21.0: 'door' (the doors and the ignition) or 'belt' (the driver's belt, in P); a move not yet done is given up */
    setMode(mode) {
        if (mode === this.drivers.mode()) return;
        this.offExit.cancel('바뀜'); this.move.cancel('바뀜');
        this.offExit.set('idle'); this.move.set('idle'); this.move.guard = null;
        this.drivers.setMode(mode); this.log.write('mode', { mode });
        this.followDoor(); this.beltMove.follow();
        this.say('');
    }
    /** the current driver's choice for ignition on: 'm1' | 'm2' | 'none' */
    choose(choice) {
        if (!this.drivers.setChoice(choice)) return this.say('운전자(BMW 프로필)를 알 수 없습니다');
        this.say(''); this.emit('change');
    }
    say(m) { this.message = m; this.emit('change'); }
    status() {
        const c = this.comfort, d = this.drivers;
        return { comfort: c.connected() ? 'connected' : c.missing() ? 'missing' : 'off', state: c.state,
            driver: d.known() ? { name: d.name(), choice: d.choice() } : null, drivers: d.list(), profiles: d.available,
            move: this.move.status, moveNote: this.move.note, moveWho: this.move.who, moveSlot: this.move.slot,
            appOn: d.appOn(), exitKnown: !!((c.state && c.state.exit) || d.exitAt()), off: this.offExit.status, offNote: this.offExit.note,
            offSeen: d.offSeenAt() ? Math.max(0, Math.floor((d.now() - d.offSeenAt()) / 60000)) : null,   // minutes
            unproved: !!c.state && this.ignition.unproved(), power: this.power.state(), powers: d.powers().slice(),
            mode: d.mode(), beltNow: this.beltMove.status(), belt: this.belt.status(), message: this.message, saving: this.saving };
    }
    close() { this.closed = true; this.doorLog.setOn(false); clearTimeout(this.timer); this.move.cancel('앱 종료'); this.offExit.cancel('앱 종료'); this.comfort.close(); this.drivers.close(); this.power.close(); this.ignition.close(); this.belt.stop(); if (this.beltMove.on) this.beltMove.stop(); }
}
/** the Korean particle after a word: with a final consonant (을 / 이) or without (를 / 가); M1 is "엠일", M2 "엠이" */
function josa(word, withFinal, without) {
    const last = String(word).slice(-1), digits = { 0: 1, 1: 1, 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 1, 8: 1, 9: 0 };
    if (last in digits) return digits[last] ? withFinal : without;
    const c = last.charCodeAt(0) - 0xac00;
    return c >= 0 && c < 11172 && c % 28 ? withFinal : without;
}
function memorySettings() { const v = {}; return { get: (k) => v[k], set: (k, x) => { v[k] = x; } }; }

function start(ctx, options) {
    const seats = new Seats(ctx, options).start();
    if (ctx && ctx.app && ctx.app.on) ctx.app.on('shutdown', () => seats.close());
    return { seats, close: () => seats.close() };
}
module.exports = { start, Seats };
