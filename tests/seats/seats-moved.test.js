'use strict';
// Seats 0.19.1: a seat nobody touched is not taken as moved (m1.js movedSince): the link to Comfort lost during the exit
// move, the ignition on before the exit move's one more, Comfort's own way back stopped on its way. One moved by hand
// (or by the car's key memory) is left where it is, also when Comfort's way back came after it.
const assert = require('assert'), EventEmitter = require('events');
const { IgnitionMove } = require('../../apps/seats_easy_access/m1'), { OffExit } = require('../../apps/seats_easy_access/offexit');
const M1 = { SLV: 33950, SHV: 32400, LNV: 32300 }, EXIT = { SLV: 33067, SHV: 32293, LNV: 32388 }, HAND = { SLV: 33500, SHV: 32293, LNV: 32388 };
const plus = (p, n) => Object.assign({}, p, { SLV: p.SLV + n });
let t = 0; const now = () => t, turn = () => new Promise((r) => setImmediate(r));
class FakeComfort extends EventEmitter {
    constructor() { super(); this.sent = []; this.state = { carOn: true, parked: true, busy: false, job: null, jobSeat: null, exitSaved: true, exit: null, mem: [M1, null], pos: M1 }; }
    refresh() { return Promise.resolve(this.state); }
    send(m) { this.sent.push(m.op); return Promise.resolve(); }
    push(o) { this.state = Object.assign({}, this.state, o); this.emit('state', this.state); }
}
/** the car just switched off at the driving position, the exit move sent */
async function off(exitAt) {
    const st = {}, c = new FakeComfort(); let left = null;
    const drivers = { armed: () => true, pick: () => ({ slot: 0, name: 'A', id: 'a' }), offExit: () => true, leftAt: () => left, setLeftAt: (p) => { left = p; }, exitAt: () => exitAt };
    const m = new IgnitionMove(c, { get: (k) => st[k], set: (k, v) => { st[k] = v; } }, drivers, { now });
    const o = new OffExit(c, drivers, { now, onLeft: (p) => { left = p; } });
    t = 0; c.push({}); left = M1; t = 1000; c.push({ carOn: false }); await o.tick();
    assert.deepStrictEqual(c.sent.splice(0), ['exit']); c.push({ busy: true, job: 'exit', jobSeat: 'driver' });
    return { c, m, o, left: () => left };
}
async function on(c, m) { t += 60000; c.push({ carOn: true }); t += 8100; c.push({}); await m.tick(); return c.sent.splice(0); }
const idle = { busy: false, job: null, jobSeat: null };
(async () => {
    // the link lost during the exit move, the seat at the exit position when it is back
    let r = await off(EXIT); r.c.emit('lost'); t = 9000; r.c.push(Object.assign({ pos: plus(EXIT, 30) }, idle));
    assert.deepStrictEqual(r.left(), M1, 'its end not seen'); assert.deepStrictEqual(await on(r.c, r.m), ['memory']);
    // the same, then moved by hand: left there; without a known exit position as before
    r = await off(EXIT); r.c.emit('lost'); t = 9000; r.c.push(Object.assign({ pos: HAND }, idle));
    assert.deepStrictEqual(await on(r.c, r.m), []); assert.strictEqual(r.m.status, 'moved');
    r = await off(null); r.c.emit('lost'); t = 9000; r.c.push(Object.assign({ pos: EXIT }, idle));
    assert.deepStrictEqual(await on(r.c, r.m), []); assert.strictEqual(r.m.status, 'moved');
    // an axis the exit position does not have, moved: moved
    r = await off({ SLV: EXIT.SLV }); r.c.emit('lost'); t = 9000; r.c.push(Object.assign({ pos: Object.assign({}, EXIT, { LNV: 33000 }) }, idle));
    assert.deepStrictEqual(await on(r.c, r.m), []);
    // the exit move ended 120 short, the ignition on before the one more
    r = await off(EXIT); t = 5000; r.c.push(Object.assign({ pos: plus(EXIT, 120) }, idle)); assert.strictEqual(r.o.status, 'sent');
    r.c.push({ carOn: true }); assert.strictEqual(r.o.status, 'cancelled'); t += 8100; r.c.push({}); await r.m.tick();
    assert.deepStrictEqual(r.c.sent, ['memory']);
    // at the exit position, moved by hand after: left there (as since 0.12.0), up to 80 counts not
    r = await off(EXIT); t = 5000; r.c.push(Object.assign({ pos: EXIT }, idle)); r.c.push({ pos: HAND });
    assert.deepStrictEqual(await on(r.c, r.m), []); assert.strictEqual(r.m.status, 'moved');
    r = await off(EXIT); t = 5000; r.c.push(Object.assign({ pos: EXIT }, idle)); r.c.push({ pos: plus(EXIT, 80) });
    assert.deepStrictEqual(await on(r.c, r.m), ['memory']);
    // Comfort's way back took the seat 300 on before it stopped: the memory; moved by hand before it: left there
    for (const [from, want] of [[EXIT, ['stop', 'memory']], [HAND, ['stop']]]) {
        r = await off(EXIT); t = 5000; r.c.push(Object.assign({ pos: EXIT }, idle)); r.c.push({ pos: from });
        t = 60000; r.c.push({ carOn: true }); t = 62000; r.c.push({ busy: true, job: 'back', jobSeat: 'driver', pos: plus(from, 10) }); await turn();
        r.c.push({ pos: plus(from, 200) }); t = 63000; r.c.push(Object.assign({ pos: plus(from, 300) }, idle));
        t = 68100; r.c.push({}); await r.m.tick(); assert.deepStrictEqual(r.c.sent, want);
        assert.strictEqual(r.m.status, want.length > 1 ? 'sent' : 'moved');
    }
    console.log('PASS: Seats 0.19.1: a seat only Comfort moved is not taken as moved (link lost in the exit move, ignition on before its one more, the way back stopped on its way); one moved by hand is left there');
})().catch((e) => { console.error(e); process.exit(1); });
