'use strict';
// Seats 0.20.1: the seat belt value check (belt.js): what changes is listed in order, counters are left out, nothing is
// read before it is switched on or after it is off, and no value of it reaches the moves.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/seats_easy_access');
const { Belt, SOURCES, leaves } = require(app + '/belt');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    const want = JSON.parse(fs.readFileSync(app + '/app.json')).signals;
    SOURCES.forEach((s) => { assert(want[s.iface][s.field], s.field + ' is asked for in app.json'); assert(want[s.iface]._optional, 'and optional'); });
    assert.deepStrictEqual(leaves({ a: { b: 1, c: [2, 3] }, d: null, e: 'X' }), { 'a.b': '1', 'a.c.0': '2', 'a.c.1': '3', e: 'X' });
    assert.deepStrictEqual(leaves(5), { value: '5' });

    let t = 1000, watched = [], shut = 0, h = {}, polled = 0, buckle = 0;
    const signals = { hasNative: () => true, watch: (i, n, handlers) => {
        watched.push(i); Object.assign(h, handlers);
        if (/VehicleInformation/.test(i)) return Promise.resolve({ available: false, error: 'not here', shutdown() { shut++; } });
        const proxy = { getValue: (f) => { polled++; return f === 'statusBeltContacts2' ? Promise.resolve({ driver: buckle, count: polled }) : Promise.reject(new Error('no getter')); } };
        return Promise.resolve({ available: true, error: null, proxy, shutdown() { shut++; } });
    } };
    const log = [], b = new Belt(signals, { now: () => t, log: (k, d) => log.push([k, d]) });
    assert.strictEqual(b.status(), null); assert.strictEqual(watched.length, 0, 'nothing asked for while off');
    b.toggle(); await wait(20);
    assert.strictEqual(watched.length, 3);
    let s = b.status(); assert.deepStrictEqual(s.sources.map((x) => x.state), ['waiting', 'waiting', 'waiting', 'waiting', 'failed', 'failed']);
    h.StatusBeltContactSeatOccupying({ frontLeft: 0 }); assert.strictEqual(b.status().changes.length, 0, 'the first value is no change');
    t = 2000; h.StatusBeltContactSeatOccupying({ frontLeft: 1 }); h.StatusBeltContactSeatOccupying({ frontLeft: 1 });
    assert.deepStrictEqual(b.status().changes, [{ t: 2000, id: 'C', k: 'frontLeft', from: '0', to: '1' }]);
    // a car that does not push: read each second; its counter goes once it is seen to be one
    await wait(1100); buckle = 1; await wait(1100);
    assert(b.status().changes.some((c) => c.id === 'A' && c.k === 'driver' && c.to === '1'), 'found by reading again');
    for (let i = 0; i < 12; i++) h.statusBeltContacts2({ driver: 1, count: 1000 + i });
    assert(!b.status().changes.some((c) => c.k === 'count'), 'a counter is left out');
    assert(b.status().changes.some((c) => c.k === 'driver'), 'the rest is kept');
    t += 20000; assert.strictEqual(b.status().sources[1].state, 'none');
    assert(log.some((l) => l[0] === 'belt' && l[1].k === 'frontLeft' && l[1].to === '1'), 'also in seats.log');
    b.toggle(); await wait(20); assert.strictEqual(b.status(), null); assert.strictEqual(shut, 3, 'all let go');
    const at = polled; h.StatusBeltContactSeatOccupying({ frontLeft: 0 }); await wait(1200); assert.strictEqual(polled, at, 'no reads once off'); assert.strictEqual(b.status(), null);
    // off again before the answer came
    b.toggle(); b.toggle(); await wait(20); assert.strictEqual(shut, 6, 'a late subscription is let go too');
    const none = new Belt(null); none.toggle(); assert(none.status().sources.every((x) => x.state === 'failed')); none.stop();
    ['comfort.js', 'm1.js', 'offexit.js', 'ignition.js', 'drivers.js', 'beltmove.js'].forEach((f) => assert(!/require\('\.\/belt'\)/.test(fs.readFileSync(path.join(app, f), 'utf8')), f + ' knows nothing of it'));
    console.log('seats belt: ok');
})().catch((e) => { console.error(e); process.exit(1); });
