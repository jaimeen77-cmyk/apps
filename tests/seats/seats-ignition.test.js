'use strict';
// Seats 0.20.0: whose word counts for the ignition (ignition.js), on the app's background (seats.js) against a fake
// Comfort socket that says "off" all along, as on the G30 with ID6.5: after one drive the head unit's power state stands
// in for it (exit position at the switch-off, the memory on a door shut or 8 s after the ignition on); nothing moves
// before that, while driving, on a display or sound switched off, on an app restart. A car where Comfort says on: Comfort only.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), EventEmitter = require('events');
const app = path.join(__dirname, '../../apps/seats_easy_access');
const Seats = require(app + '/seats'), { onOf } = require(app + '/ignition'), { Drivers } = require(app + '/drivers');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-ignition-'));
const ON = 'FULL_ON_USER_ON', OFF = 'ENTERTAINMENT_MODE_USER_ON', M1 = { SLV: 3000 }, EXIT = { SLV: 1000 };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error('timeout: ' + what); await wait(20); } }
let count = 0;

/** a car: its fake Comfort, its power state, and the app started on it (again: app()) */
async function newCar(kept) {
    const dir = path.join(tmp, String(++count)); fs.mkdirSync(dir);
    const c = { carOn: false, parked: true, pos: M1, job: null, sent: [], power: OFF, dir, store: {}, offset: 0 };
    if (kept) fs.writeFileSync(path.join(dir, 'drivers.json'), JSON.stringify(Object.assign({ drivers: {}, order: [] }, kept)));
    const line = () => JSON.stringify({ state: { carOn: c.carOn, parked: c.parked, settings: { easyExit: false }, seats: { pos: { driver: c.pos },
        memories: { driver: [M1, null, null] }, exit: { driver: true }, moving: null, job: c.job, jobSeat: c.job ? 'driver' : null } } }) + '\n';
    const clients = new Set();
    c.server = net.createServer((s) => {
        clients.add(s); s.on('close', () => clients.delete(s)); s.on('error', () => {});
        s.on('data', (d) => String(d).trim().split('\n').forEach((l) => {
            const m = JSON.parse(l);
            if (m.op !== 'get') { c.sent.push(m.op); if (m.op !== 'stop' && m.op !== 'set') { c.job = m.op; setTimeout(() => { c.job = null; c.pos = m.op === 'exit' ? EXIT : M1; }, 100); } }
            s.write(line());
        }));
    });
    await new Promise((r) => c.server.listen(path.join(dir, 's'), r));
    c.push = () => clients.forEach((s) => s.write(line()));
    c.log = path.join(dir, 'comfort.log'); fs.writeFileSync(c.log, '');
    c.door = (w) => fs.appendFileSync(c.log, new Date(c.now()).toISOString() + ' driver door ' + w + '\n');
    c.now = () => Date.now() + c.offset;
    c.app = async (silent) => {
        if (c.bg) { c.bg.close(); await wait(50); }
        const signals = { hasNative: () => true, proxy: (i) => Promise.resolve({ shutdown() {}, getValue: (f) => Promise.resolve(/SessionManager/.test(i) ? { value: 'a' } : 'A') }),
            watch: (i, n, h) => { c.say = (v) => { c.power = v; h.powerStateDetailed(v); }; if (!silent) setTimeout(() => h.powerStateDetailed(c.power), 20);
                return Promise.resolve({ available: !silent, error: null, shutdown() {}, proxy: { getValue: () => Promise.resolve(c.power) } }); } };
        c.bg = Seats.start({ app: new EventEmitter(), signals, dataDir: dir, settings: { get: (k) => c.store[k], set: (k, v) => { c.store[k] = v; } } },
            { socketPath: path.join(dir, 's'), comfortLog: c.log, now: c.now });
        c.seats = c.bg.seats; c.seats.setShown(true);
        await until(() => c.seats.status().state && c.seats.status().driver, 3000, 'started'); c.seats.choose('m1');
    };
    c.by = () => c.seats.drivers.ignition();
    c.quiet = async (what, ms) => { const n = c.sent.length; await wait(ms || 2600); assert.deepStrictEqual(c.sent.slice(n), [], what); };
    c.gets = async (ops, what) => { const n = c.sent.length; await until(() => c.sent.length >= n + ops.length, 6000, what); assert.deepStrictEqual(c.sent.slice(n), ops, what); await until(() => c.job === null, 1000, 'done'); };
    c.close = () => { c.bg.close(); c.server.close(); };
    await c.app();
    return c;
}

async function noIgnitionFromComfort() {
    const c = await newCar();
    // before the drive: as in 0.19.3, nothing moves
    c.say(ON); await until(() => c.seats.status().unproved, 1000, 'shown: works after one drive');
    c.offset += 60000; await c.quiet('standing, long on: not proved'); assert.strictEqual(c.by(), null);
    c.say(OFF); await c.quiet('switched off before any drive', 4500);
    c.say(ON); await wait(100); c.parked = false; c.push(); await wait(300); assert.strictEqual(c.by(), null, 'not within the first 30 s');
    c.offset += 31000; await until(() => c.by() === 'power', 4000, 'proved by the drive');
    assert.strictEqual(c.seats.status().state.carOn, true); assert.strictEqual(c.seats.status().unproved, false);
    // standing at the lights right after: no move from having only now learnt that it is on
    c.parked = true; c.push(); c.offset += 9000; await c.quiet('proved in mid-drive: no move');
    // the display or the sound off, a short drop, off while rolling: no move
    c.say('FULL_ON_USER_OFF'); await c.quiet('the driver switched the display off');
    c.say(OFF); await wait(600); c.say(ON); await c.quiet('a drop under 2 s');
    c.say('UNKNOWN'); await c.quiet('a name that tells nothing');
    // the switch-off: the exit position, once
    c.say(OFF); await c.gets(['exit'], 'exit position'); await c.quiet('once');
    assert.strictEqual(c.seats.status().offSeen, 0); assert.strictEqual(c.seats.offExit.status, 'arrived');
    // getting out, then in again with the door shut: M1 before the ignition, and no second move at the ignition on
    c.door('open'); await wait(300); c.door('closed'); await c.quiet('getting out');
    c.door('open'); await wait(300); c.door('closed'); await c.gets(['memory'], 'the door shut');
    await until(() => c.seats.move.status === 'arrived', 3000, 'at M1');
    c.say(ON); await wait(300); c.offset += 9000; await c.quiet('already there');
    // off, on without a door: M1 8 s after the ignition on
    c.say(OFF); await c.gets(['exit'], 'exit again'); await wait(2200);
    c.say(ON); await c.quiet('not before 8 s'); c.offset += 9000; await c.gets(['memory'], 'M1 at the ignition on'); await wait(2200);
    // not pushed by the car, only read: the switch-off still seen
    c.power = OFF; await c.gets(['exit'], 'read, not pushed'); await wait(2200);
    c.say(ON); await wait(100); c.offset += 9000; await c.gets(['memory'], 'back at M1'); await wait(2200);
    // the app restarted: standing with the ignition on, and with it off; the value not there yet: nothing known, no move
    await c.app(true); assert.strictEqual(c.by(), 'power', 'kept'); assert.strictEqual(c.seats.status().state.carOn, null);
    c.offset += 9000; await c.quiet('no value yet'); c.say(ON); await wait(200); c.offset += 9000; await c.quiet('restarted with the ignition on');
    c.power = OFF; await c.app(); await c.quiet('restarted with it off', 4500);
    // off while the car rolls: nothing
    c.say(ON); await wait(300); c.parked = false; c.push(); await wait(100); c.say(OFF); await c.quiet('off while rolling', 4500); c.parked = true; await c.quiet('nor after');
    // Comfort says on after all (its update): Comfort's word for good
    c.carOn = true; c.push(); await until(() => c.by() === 'comfort', 1000, 'Comfort again');
    c.say(ON); await wait(200); c.say(OFF); await c.quiet('the power state no longer counts', 4500);
    c.close();
}

async function comfortKnows() {
    // a car whose switch-off 0.19.2 / 0.19.3 saw, and one seen on for the first time now
    for (const kept of [{ offSeenAt: 5 }, null]) {
        const c = await newCar(kept);
        assert.strictEqual(c.by(), kept ? 'comfort' : null);
        c.say(ON); await wait(100); c.carOn = true; c.push(); await until(() => c.by() === 'comfort', 1000, 'Comfort');
        c.parked = false; c.push(); c.offset += 60000; await wait(300); c.parked = true; c.push();
        c.say(OFF); await c.quiet('the power state off, Comfort on: nothing', 4500); c.say(ON);
        c.carOn = false; c.push(); await c.gets(['exit'], 'Comfort off: at once');
        c.say(OFF); await c.quiet('once', 4500);
        c.close();
    }
}

async function neverRolls() {
    // "parked" never changes there: Comfort may not know the speed, so nothing may move
    const c = await newCar();
    c.say(ON); c.offset += 600000; await wait(2500); c.say(OFF); await c.quiet('parked never proved', 4500); assert.strictEqual(c.by(), null);
    c.close();
}

(async () => {
    assert.deepStrictEqual([ON, 'FULL_ON_USER_OFF', OFF, 'ENTERTAINMENT_MODE_USER_', 'UNKNOWN', 'INVALID_VALUE', '63', '', null].map(onOf), [true, true, false, false, null, null, null, null, null]);
    assert.strictEqual(new Drivers(null, null).ignition(), null);
    await Promise.all([noIgnitionFromComfort(), comfortKnows(), neverRolls()]);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log('PASS: Seats 0.20.0: where Comfort never says on, the head unit\'s power state counts for the ignition after one drive (exit position, door shut, ignition on; not on a display off, a short drop, a restart or while rolling); a car where Comfort says on follows Comfort only');
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
