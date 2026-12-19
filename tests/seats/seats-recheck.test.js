'use strict';
// Seats 0.12.1 (the user's seats.log and comfort.log, 2026-12-19: Comfort's exit move hunted and stopped 71 counts off;
// a recall sent again 2 s after an overshoot made one more back-and-forth; 'already' took a seat 70+ counts away as
// there): the exit move is checked against the exit position and sent once more after 5 s idle; never a third.
// The ignition move's "there" is within 40 counts and its one more recall waits 5 s idle.
const assert = require('assert'), EventEmitter = require('events');
const { OffExit, NEAR, RETRY_MS } = require('../../apps/seats_easy_access/offexit');
const M1 = require('../../apps/seats_easy_access/m1');
let t = 0; const now = () => t;
class FakeComfort extends EventEmitter {
    constructor(st) { super(); this.state = st; this.sent = []; }
    refresh() { return Promise.resolve(this.state); }
    send(m) { this.sent.push(m); return Promise.resolve(); }
    push(o) { this.state = Object.assign({}, this.state, o); this.emit('state', this.state); }
}
(async () => {
    assert.strictEqual(NEAR, 40); assert.strictEqual(RETRY_MS, 5000);
    const EXIT = { SLV: 33067, SHV: 32293, LNV: 32388 };
    const base = { carOn: true, parked: true, busy: false, job: null, jobSeat: null, exitSaved: true, exit: EXIT, pos: { SLV: 33114, SHV: 32637, LNV: 32337 } };
    const c = new FakeComfort(base), left = [];
    const o = new OffExit(c, { offExit: () => true }, { now, onLeft: (p) => left.push(p) });
    c.push({}); t = 1000; c.push({ carOn: false });
    await o.tick(); assert.deepStrictEqual(c.sent, [{ op: 'exit', seat: 'driver', save: false }]);
    // Comfort hunts and ends 71 short on LNV
    t = 2000; c.push({ busy: true, job: 'exit', jobSeat: 'driver' });
    t = 30000; c.push({ busy: false, job: null, jobSeat: null, pos: { SLV: 33068, SHV: 32289, LNV: 32317 } });
    assert.strictEqual(o.status, 'sent'); assert(/LNV \+71/.test(o.note), o.note); assert.deepStrictEqual(left, [], 'not left yet');
    t = 33000; await o.tick(); assert.strictEqual(c.sent.length, 1, 'not before 5 s idle');
    t = 35001; await o.tick(); assert.strictEqual(c.sent.length, 2, 'once more after 5 s idle');
    t = 35500; c.push({ busy: true, job: 'exit', jobSeat: 'driver' });
    t = 38000; c.push({ busy: false, job: null, pos: { SLV: 33068, SHV: 32289, LNV: 32400 } });
    assert.strictEqual(o.status, 'arrived'); assert.strictEqual(left.length, 1);
    // still off after the second: short, never a third
    const c2 = new FakeComfort(base), o2 = new OffExit(c2, { offExit: () => true }, { now });
    t = 0; c2.push({}); t = 1000; c2.push({ carOn: false }); await o2.tick();
    c2.push({ busy: true, job: 'exit', jobSeat: 'driver' }); t = 9000; c2.push({ busy: false, job: null, pos: { SLV: 33067, SHV: 32293, LNV: 32300 } });
    t = 15000; await o2.tick(); c2.push({ busy: true, job: 'exit', jobSeat: 'driver' }); t = 20000; c2.push({ busy: false, job: null });
    assert.strictEqual(o2.status, 'short'); t = 40000; await o2.tick(); assert.strictEqual(c2.sent.length, 2, 'never a third');
    // 0.12.2: Comfort gives no counters (as on the car): the counters kept when the exit position was saved from the app
    const c4 = new FakeComfort(Object.assign({}, base, { exit: null })), o4 = new OffExit(c4, { offExit: () => true, exitAt: () => EXIT }, { now });
    t = 0; c4.push({}); t = 1000; c4.push({ carOn: false }); await o4.tick();
    c4.push({ busy: true, job: 'exit', jobSeat: 'driver' }); t = 9000; c4.push({ busy: false, job: null, pos: { SLV: 33068, SHV: 32285, LNV: 32457 } });
    assert.strictEqual(o4.status, 'sent'); assert(/LNV -69/.test(o4.note), o4.note);
    // neither (saved before 0.12.2): not checked

    const c3 = new FakeComfort(Object.assign({}, base, { exit: null })), o3 = new OffExit(c3, { offExit: () => true, exitAt: () => null }, { now });
    t = 0; c3.push({}); t = 1000; c3.push({ carOn: false }); await o3.tick();
    c3.push({ busy: true, job: 'exit', jobSeat: 'driver' }); t = 5000; c3.push({ busy: false, job: null });
    assert.strictEqual(o3.status, 'arrived');
    // the ignition move: within 40 = there, 41+ = short
    const m = Object.create(M1.IgnitionMove.prototype);
    const s = { mem: [{ SLV: 33158 }], pos: { SLV: 33118 } };
    assert.deepStrictEqual(m.short(s, 0), []); s.pos.SLV = 33076; assert.deepStrictEqual(m.short(s, 0), ['SLV +82']);
    s.pos.SLV = 33100; assert.deepStrictEqual(m.short(s, 0), ['SLV +58'], 'was "already" with 80');
    assert.strictEqual(M1.RETRY_MS, 5000); assert.strictEqual(M1.NEAR, 40); assert.strictEqual(M1.TOL, 80, 'moved since: still 80');
    // 0.12.3 (value check): Comfort's top-level keys and door fields for seats.log, the ambient light's zones left out
    const { stateOf } = require('../../apps/seats_easy_access/comfort');
    const v = stateOf({ state: { carOn: false, parked: true, doors: { driver: { open: true } }, ambient: { zones: { doors: {} } }, seats: { pos: { driver: { SLV: 1 } } } } });
    assert.strictEqual(v.keys, 'ambient,carOn,doors,parked,seats'); assert.strictEqual(v.doors, 'doors={"driver":{"open":true}}');
    assert.strictEqual(stateOf({ state: { carOn: true, seats: {} } }).doors, null, 'none: null');
    // 0.14.0: the exit move again with the car off (m1.js: the door opened after the move before the power-on)
    const c5 = new FakeComfort(Object.assign({}, base, { carOn: false, exit: null })), o5 = new OffExit(c5, { offExit: () => true, exitAt: () => EXIT }, { now });
    t = 0; c5.push({}); assert.strictEqual(o5.again('문 열림'), true); assert.strictEqual(o5.status, 'waiting'); assert.strictEqual(o5.note, '문 열림');
    await o5.tick(); assert.deepStrictEqual(c5.sent, [{ op: 'exit', seat: 'driver', save: false }]);
    assert.strictEqual(new OffExit(c5, { offExit: () => false }, { now }).again('문 열림'), false, 'switched off: not taken');
    // 0.14.0 value check: Comfort's log read by the app itself - opened or the error, no link followed, no text kept
    const fs = require('fs'), os = require('os'), path = require('path'), { probe } = require('../../apps/seats_easy_access/logprobe');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-probe-')), f = path.join(dir, 'comfort.log');
    fs.writeFileSync(f, '2026-12-19T18:10:07.539Z driver door open\n2026-12-19T18:10:07.574Z car standby, nobody in the car (03)\n2026-12-19T18:10:14.619Z driver door closed\n');
    let r = probe(f); assert.strictEqual(r.read.ok, true); assert.strictEqual(r.read.doorLines, 2); assert.strictEqual(r.file.file, true);
    assert(!/standby/.test(JSON.stringify(r)), 'no text of the log kept');
    assert.strictEqual(probe(path.join(dir, 'none.log')).read.error, 'ENOENT');
    fs.symlinkSync(f, path.join(dir, 'link.log')); assert.strictEqual(probe(path.join(dir, 'link.log')).read.ok, false, 'a link is not followed');
    fs.rmSync(dir, { recursive: true, force: true });
    console.log('PASS: Seats 0.12.1-0.14.0 (the exit move again on a door opening; the comfort.log read check): the exit move checked (Comfort counters, or those kept at the app save) and sent once more after 5 s idle (never a third), the ignition move there within 40 counts, its one more recall after 5 s');
})().catch((e) => { console.error(e); process.exit(1); });
