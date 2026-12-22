'use strict';
// Seats 0.13.0 (the user: "move to M1 before the ignition"; every recall with the car on had ended in Comfort's "STOP
// unconfirmed", every move with the car off was clean): the driver door from Comfort's log (seats-helper 0.3.0) starts
// the memory with the car off - the door closed the second time since the car off (the first is getting out), not with
// the car's "standby, nobody in the car" at its opening, fresh; the door opened again stops it; at the power-on after
// it nothing more is called. No door known: the power-on move as before.
const assert = require('assert'), EventEmitter = require('events');
const { IgnitionMove, EARLY_DUE_MS, FRESH_MS, WAIT_MS } = require('../../apps/seats_easy_access/m1');
const doorOf = (d) => Object.assign({}, d);   // 0.15.0: doorlog.js gives plain numbers
let t = 0; const now = () => t;
class FakeComfort extends EventEmitter {
    constructor(st) { super(); this.state = st; this.sent = []; }
    refresh() { return Promise.resolve(this.state); }
    send(m) { this.sent.push(m); return Promise.resolve(); }
    push(o) { this.state = Object.assign({}, this.state, o); this.emit('state', this.state); }
}
const M1 = { SLV: 33150, SHV: 32400, LNV: 32300 }, EXIT = { SLV: 33067, SHV: 32293, LNV: 32388 };
function setup(o) {
    const st = { m1OffSeen: false }, settings = { get: (k) => st[k], set: (k, v) => { st[k] = v; } };
    const drivers = { armed: () => true, pick: () => (o && o.pickFn ? o.pickFn() : o && o.pick !== undefined ? o.pick : { slot: 0, name: 'A', id: 'a' }), leftAt: () => EXIT };
    const c = new FakeComfort({ carOn: true, parked: true, busy: false, job: null, jobSeat: null, mem: [M1, null], pos: Object.assign({}, M1) });
    const backs = [];
    const m = new IgnitionMove(c, settings, drivers, o && o.bare ? { now } : { now, onBack: (why) => { backs.push(why); return !(o && o.noBack); } });
    m.backs = backs;
    t = 0; c.push({}); t = 1000; c.push({ carOn: false, pos: Object.assign({}, EXIT) });   // power-off, at the exit position
    assert.strictEqual(st.m1OffSeen, true);
    return { c, m, st };
}
const OFF = 1000;
const door = (driver, at, closes, x) => doorOf(Object.assign({ driver, at, off: OFF, on: 0, closes, opened: at - 5000, standby: 0 }, x || {}));
(async () => {
    assert.strictEqual(EARLY_DUE_MS, 300); assert.strictEqual(FRESH_MS, 30000);
    // getting out (first close): nothing; getting in (second close): the memory with the car off
    let { c, m, st } = setup();
    t = 20000; m.door(door('open', 20000, 0)); m.door(door('closed', 24000, 1)); assert.strictEqual(m.status, 'idle', 'the first close: getting out');
    t = 300000; m.door(door('open', 300000, 1)); assert.strictEqual(m.status, 'idle');
    t = 304000; m.door(door('closed', 304000, 2)); assert.strictEqual(m.status, 'door');
    await m.tick(); assert.strictEqual(c.sent.length, 0, 'not before 0.3 s');
    assert.strictEqual(m.nextDue(), 304300, '0.19.0: seats.js polls at the due time');
    t = 304300; await m.tick(); assert.deepStrictEqual(c.sent, [{ op: 'memory', seat: 'driver', slot: 0, save: false }]);
    assert.strictEqual(m.status, 'sent'); assert.strictEqual(m.note, '시동 전'); assert.strictEqual(m.earlyRan, true);
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 312000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    assert.strictEqual(m.status, 'arrived'); assert(/^시동 전, /.test(m.note), m.note);
    // the power-on: Comfort's way back stopped once (0.13.1: not again while Comfort still says 'back', as on the car at
    // 18:13: three stops in 1.1 s), then the same driver read again: nothing more ('시동 전 도착')
    t = 330000; c.push({ carOn: true, busy: true, job: 'back', jobSeat: 'driver' }); assert.strictEqual(st.m1OffSeen, false);
    assert.deepStrictEqual(c.sent[1], { op: 'stop' }, 'the way back stopped'); await new Promise((r) => setImmediate(r));
    t = 330100; c.push({}); t = 331100; c.push({}); t = 332000; c.push({});
    assert.strictEqual(c.sent.length, 2, 'one stop while Comfort finishes it');
    t = 332100; c.push({ busy: false, job: null }); t = 337000; c.push({}); await m.tick(); assert.strictEqual(c.sent.length, 2, 'not before 8 s');
    t = 338500; c.push({}); await m.tick();
    assert.strictEqual(c.sent.length, 2, 'the same driver: nothing sent'); assert.strictEqual(m.status, 'already'); assert.strictEqual(m.note, '시동 전 도착');
    // a way back that goes on 3 s after the stop: stopped again (at most 3)
    ({ c, m } = setup());
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick(); c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 305000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    t = 330000; c.push({ carOn: true, busy: true, job: 'back', jobSeat: 'driver' }); await new Promise((r) => setImmediate(r));
    t = 333100; c.push({}); assert.deepStrictEqual(c.sent.slice(1), [{ op: 'stop' }, { op: 'stop' }], 'again after 3 s');
    // another driver gets in (another key): the profile at the door still the last one (A), at the power-on B: B's choice
    let who = { slot: 0, name: 'A', id: 'a' };
    ({ c, m } = setup({ pickFn: () => who }));
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick(); assert.strictEqual(m.earlyId, 'a');
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 305000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    who = { slot: 1, name: 'B', id: 'b' }; c.state.mem = [M1, { SLV: 32700, SHV: 32350, LNV: 32350 }];
    t = 330000; c.push({ carOn: true }); t = 338000; c.push({}); t = 338100; await m.tick();
    assert.deepStrictEqual(c.sent[1], { op: 'memory', seat: 'driver', slot: 1, save: false }, 'B: M2'); assert.strictEqual(m.who, 'B');
    // B chose none: left where A's memory put it
    who = { slot: 0, name: 'A', id: 'a' };
    ({ c, m } = setup({ pickFn: () => who }));
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick();
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 305000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    who = null; t = 330000; c.push({ carOn: true }); t = 338100; c.push({}); await m.tick();
    assert.strictEqual(m.status, 'skipped'); assert.strictEqual(c.sent.length, 1);
    // the door opened during the early move: Comfort stopped; 0.14.0: then back to the exit position (seats.js: offexit.js
    // again()); the exit move switched off: only stopped
    ({ c, m } = setup({ noBack: true }));
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick(); assert.strictEqual(c.sent.length, 1);
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' });
    t = 303000; m.door(door('open', 303000, 2)); assert.deepStrictEqual(c.sent[1], { op: 'stop' }); assert.strictEqual(m.status, 'cancelled'); assert.strictEqual(m.note, '문 열림');
    assert.deepStrictEqual(m.backs, ['문 열림'], 'asked, switched off');
    // ... and the power-on after it: the memory then, from where it stopped (not "moved": this app moved it)
    t = 320000; c.push({ busy: false, job: null, pos: Object.assign({}, EXIT, { SLV: EXIT.SLV + 300 }) });
    t = 400000; c.push({ carOn: true }); assert(m.pending && !m.pending.early, 'the power-on move');
    t = 400000 + WAIT_MS + 1; c.push({}); t += 3001; c.push({}); await m.tick();
    assert.deepStrictEqual(c.sent[2], { op: 'memory', seat: 'driver', slot: 0, save: false }); assert.strictEqual(m.status, 'sent');
    // 0.14.0: at M1 before the power-on, the door opens with the car still off (getting out again, or the empty seat moved
    // after someone took something): back to the exit position; the next door shut moves it again
    ({ c, m } = setup());
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick();
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 305000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    t = 600000; m.door(door('open', 600000, 2)); assert.strictEqual(c.sent.length, 1, 'no stop: not moving');
    assert.deepStrictEqual(m.backs, ['문 열림']); assert.strictEqual(m.status, 'back'); assert.strictEqual(m.earlyRan, false);
    m.door(door('open', 600000, 2)); assert.strictEqual(m.backs.length, 1, 'once per line');
    c.push({ pos: Object.assign({}, EXIT) });   // offexit.js brought it back
    t = 604000; m.door(door('closed', 604000, 3)); assert.strictEqual(m.status, 'door', 'the next shut: again');
    t = 605600; await m.tick(); assert.deepStrictEqual(c.sent[1], { op: 'memory', seat: 'driver', slot: 0, save: false });
    // not moved by this app (the key memory moved it: left there): the door opening moves nothing; nor with the car on
    ({ c, m } = setup());
    c.state.pos = Object.assign({}, M1); t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick();
    assert.strictEqual(m.status, 'moved'); t = 310000; m.door(door('open', 310000, 2)); assert.deepStrictEqual(m.backs, []);
    ({ c, m } = setup());
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick();
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 305000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    t = 330000; c.push({ carOn: true }); t = 400000; m.door(door('open', 400000, 2)); assert.deepStrictEqual(m.backs, [], 'car on: nothing');
    // opened before it was sent: nothing sent, the power-on move as before
    ({ c, m, st } = setup());
    t = 300000; m.door(door('closed', 300000, 2)); t = 300500; m.door(door('open', 300500, 2));
    assert.strictEqual(m.status, 'cancelled'); assert.strictEqual(c.sent.length, 0, 'no stop: nothing moving');
    t = 400000; c.push({ carOn: true }); assert(m.pending && !m.pending.early, 'the power-on move'); assert.strictEqual(m.pending.due, 400000 + WAIT_MS);
    // not taken: the car's "standby, nobody in the car" at the opening (getting out); a stale line; the car on; the
    // car-off line missing (off <= on); moved since the power-off (the key memory)
    ({ c, m } = setup());
    t = 300000; m.door(door('closed', 300000, 2, { opened: 295000, standby: 295030 })); assert.strictEqual(m.status, 'idle', 'getting out');
    m.door(door('closed', 300000 - FRESH_MS - 1, 3)); assert.strictEqual(m.status, 'idle', 'stale');
    m.door(door('closed', 300000, 2, { on: 2000 })); assert.strictEqual(m.status, 'idle', 'power-on after the off');
    m.door(door('closed', 300000, 2)); assert.strictEqual(m.status, 'door');
    m.door(door('closed', 300000, 2)); assert.strictEqual(m.status, 'door', 'once per line');
    c.state.pos.SLV += 500; t = 301600; await m.tick(); assert.strictEqual(m.status, 'moved'); assert.strictEqual(c.sent.length, 0);
    // the car on before it was sent: the power-on move takes over
    ({ c, m } = setup());
    t = 300000; m.door(door('closed', 300000, 2)); t = 300800; c.push({ carOn: true });
    assert(m.pending && !m.pending.early); assert.strictEqual(m.earlyRan, false);
    // the driver not known: waits; "none": nothing
    ({ c, m } = setup({ pick: null }));
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick(); assert.strictEqual(m.status, 'skipped'); assert.strictEqual(c.sent.length, 0);
    // the early move short: one more recall after 5 s idle, also with the car off
    ({ c, m } = setup());
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick();
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 306000; c.push({ busy: false, job: null, pos: Object.assign({}, M1, { SLV: M1.SLV - 70 }) });
    assert.strictEqual(m.status, 'sent'); assert(m.retry && m.retry.early);
    t = 311100; c.push({}); await m.tick(); assert.strictEqual(c.sent.length, 2); assert.strictEqual(m.note, '시동 전, 한 번 더');
    // 0.17.0 (seats.js gives no onBack): arrived before the power-on, the door opened: nothing sent, left at M1; opened
    // while it moves: only stopped; the next door shut moves it again
    ({ c, m } = setup({ bare: true }));
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick(); assert.strictEqual(c.sent.length, 1);
    c.push({ busy: true, job: 'memory', jobSeat: 'driver' }); t = 306000; c.push({ busy: false, job: null, pos: Object.assign({}, M1) });
    assert.strictEqual(m.status, 'arrived');
    t = 320000; m.door(door('open', 320000, 2)); assert.strictEqual(c.sent.length, 1, '0.17.0: no way back'); assert.strictEqual(m.status, 'arrived');
    t = 330000; m.door(door('closed', 330000, 3)); t = 331600; await m.tick(); t = 336000; await m.tick(); assert.strictEqual(c.sent.length, 1, 'already there: nothing sent');
    ({ c, m } = setup({ bare: true }));
    t = 300000; m.door(door('closed', 300000, 2)); t = 301600; await m.tick(); c.push({ busy: true, job: 'memory', jobSeat: 'driver' });
    t = 303000; m.door(door('open', 303000, 2)); assert.deepStrictEqual(c.sent[1], { op: 'stop' }); assert.strictEqual(m.status, 'cancelled');
    t = 305000; c.push({ busy: false, job: null, pos: Object.assign({}, EXIT, { SLV: EXIT.SLV + 30 }) });
    t = 310000; m.door(door('closed', 310000, 3)); assert.strictEqual(m.status, 'door', 'the next shut: again');
    console.log('PASS: Seats 0.13.0-0.14.0, 0.17.0: the memory before the power-on, from the driver door in Comfort\'s log (second close since the car off, not getting out, fresh), stopped when the door opens and, with the car still off, back to the exit position (0.14.0); at the power-on one stop per 3 s of Comfort\'s way back, the same driver left there, another driver\'s own choice; else the power-on move as before');
})().catch((e) => { console.error(e); process.exit(1); });
