'use strict';
// Seats 0.21.0: the moves by the driver's belt in P (beltmove.js), on the app's background (seats.js) against a fake
// Comfort socket: belt on -> M1, belt off -> the exit position, only in P (or with the ignition off) and standing; no
// move by the ignition or the doors while it is chosen; and none by the belt while it is not.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), EventEmitter = require('events');
const app = path.join(__dirname, '../../apps/seats_easy_access');
const Seats = require(app + '/seats'), { buckled, gearOf } = require(app + '/beltmove');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-beltmove-'));
const M1 = { SLV: 3000 }, EXIT = { SLV: 1000 }, B = (on) => ({ aliveCounter: 3, statusBeltBuckleSwitchDR: 'SCHALTER_GURTSCHLOSS_' + (on ? '' : 'NICHT_') + 'GESTECKT', statusBeltBuckleSwitchPS: 'SCHALTER_GURTSCHLOSS_GESTECKT' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error('timeout: ' + what); await wait(20); } }
let count = 0;
async function newCar(o) {
    const dir = path.join(tmp, String(++count)); fs.mkdirSync(dir);
    const c = Object.assign({ carOn: true, parked: true, pos: M1, job: null, sent: [], store: {}, offset: 0, moveMs: 100, back: false, h: {}, shut: 0 }, o);
    const line = () => JSON.stringify({ state: { carOn: c.carOn, parked: c.parked, settings: { easyExit: false }, seats: { pos: { driver: c.pos }, memories: { driver: [M1, null, null] },
        exit: { driver: true }, moving: null, job: c.job, jobSeat: c.job ? 'driver' : null } } }) + '\n';
    const clients = new Set(); c.push = () => clients.forEach((s) => s.write(line()));
    c.server = net.createServer((s) => {
        clients.add(s); s.on('close', () => clients.delete(s)); s.on('error', () => {});
        s.on('data', (d) => String(d).trim().split('\n').forEach((l) => {
            const m = JSON.parse(l);
            if (m.op !== 'get') {
                c.sent.push(m.op); clearTimeout(c.t);
                if (m.op === 'stop') c.job = null;
                else if (m.op !== 'set') { c.job = m.op; c.t = setTimeout(() => { c.job = null; c.pos = m.op === 'exit' ? EXIT : M1; if (m.op === 'exit' && c.back) { c.back = false; c.job = 'back'; } c.push(); }, c.moveMs); }
            }
            s.write(line());
        }));
    });
    await new Promise((r) => c.server.listen(path.join(dir, 's'), r));
    const now = () => Date.now() + c.offset; c.log = path.join(dir, 'comfort.log'); fs.writeFileSync(c.log, '');
    c.door = (w) => fs.appendFileSync(c.log, new Date(now()).toISOString() + ' driver door ' + w + '\n');
    const signals = { hasNative: () => true, proxy: (i) => Promise.resolve({ shutdown() {}, getValue: () => Promise.resolve(/SessionManager/.test(i) ? { value: 'a' } : 'A') }),
        watch: (i, n, h) => { Object.assign(c.h, h); return Promise.resolve({ available: true, error: null, shutdown() { c.shut++; }, proxy: { getValue: () => Promise.reject(new Error('none')) } }); } };
    c.belt = (on) => c.h.StatusBeltContactSeatOccupying(B(on)); c.gear = (g) => c.h.DataPowerTrain2({ statusGearSelectionDrive: g });
    c.app = async () => {
        if (c.bg) { c.bg.close(); await wait(50); }
        c.bg = Seats.start({ app: new EventEmitter(), signals, dataDir: dir, settings: { get: (k) => c.store[k], set: (k, v) => { c.store[k] = v; } } }, { socketPath: path.join(dir, 's'), comfortLog: c.log, now });
        c.seats = c.bg.seats; c.seats.setShown(true); await until(() => c.seats.status().state && c.seats.status().driver, 3000, 'started');
    };
    c.power = (on) => { c.carOn = on; c.push(); };
    c.quiet = async (what, ms) => { const n = c.sent.length; await wait(ms || 2300); assert.deepStrictEqual(c.sent.slice(n), [], what); };
    c.gets = async (ops, what) => { const n = c.sent.length; await until(() => c.sent.length >= n + ops.length, 7000, what); assert.deepStrictEqual(c.sent.slice(n), ops, what); await until(() => c.job === null, 1500, 'done'); await wait(1200); };
    c.close = () => { c.bg.close(); c.server.close(); };
    await c.app(); c.seats.drivers.setExitAt(EXIT); c.seats.choose('m1'); if (!c.door0) c.seats.setMode('belt'); await wait(50);
    return c;
}
async function inP() {
    const c = await newCar();
    c.gear('P'); c.belt(false); await c.quiet('the first value, unfastened: nothing');
    c.belt(true); await c.quiet('fastened, at M1 already'); assert.strictEqual(c.seats.move.status, 'already');
    c.belt(false); await c.gets(['exit'], 'unfastened: the exit position'); assert.strictEqual(c.seats.offExit.status, 'arrived');
    c.belt(true); await c.gets(['memory'], 'fastened: M1'); assert.strictEqual(c.seats.move.status, 'arrived');
    c.belt(false); await wait(300); c.belt(true); await c.quiet('off and on within 0.7 s');
    c.gear('D'); c.belt(false); await c.quiet('unfastened in D'); c.gear('P'); await c.quiet('into P: no late move');
    c.belt(true); await c.quiet('fastened, at M1');
    c.gear('N'); c.belt(false); await c.quiet('N: not P'); c.belt(true); await wait(900); c.gear('P');
    c.parked = false; c.push(); c.belt(false); await c.quiet('rolling'); c.parked = true; c.push(); c.belt(true); await wait(900);
    // invalid values start over
    c.h.StatusBeltContactSeatOccupying({ statusBeltBuckleSwitchDR: 'SIGNAL_UNGUELTIG' }); c.belt(false); await c.quiet('first again');
    c.belt(true); await wait(900);
    // moved by hand: the belt leaves it there
    c.belt(false); await c.gets(['exit'], 'exit'); c.pos = { SLV: 2000 }; c.push(); c.belt(true); await c.quiet('moved by hand'); assert.strictEqual(c.seats.move.status, 'moved');
    c.close();
}
async function ignitionAndDoors() {
    const c = await newCar();
    c.gear('P'); c.belt(true); await wait(900);
    c.power(false); await c.quiet('the ignition off alone: nothing');
    c.belt(false); await c.gets(['exit'], 'unfastened with the ignition off');
    c.door('open'); await wait(300); c.door('closed'); await wait(300); c.door('open'); await wait(300); c.door('closed'); await c.quiet('the doors: nothing');
    c.power(true); c.offset += 9000; await c.quiet('the ignition on alone: nothing');
    c.belt(true); await c.gets(['memory'], 'fastened');
    // fastened before the car says so: the first value after the ignition on
    c.belt(false); await c.gets(['exit'], 'exit'); c.power(false); await wait(100); c.power(true); await wait(100);
    c.belt(true); await c.gets(['memory'], 'first value: fastened, still where it was left');
    // the app restarted in P with the belt on: the mode kept, no move
    await c.app(); assert.strictEqual(c.seats.status().mode, 'belt'); await wait(50); c.gear('P'); c.belt(true); await c.quiet('restart');
    // back to the doors and the ignition: the belt does nothing, the switch-off moves
    c.seats.setMode('door'); await wait(50); assert.strictEqual(c.shut, 5, 'not subscribed any more (3 at the restart, the power state among them)'); c.belt(false); await c.quiet('the belt: nothing');
    c.power(false); await c.gets(['exit'], 'the switch-off again');
    c.close();
}
async function crossing() {
    const c = await newCar({ moveMs: 1500 });
    c.gear('P'); c.belt(true); await wait(900);
    // fastened again while the seat still goes back; unfastened again while it goes forward
    c.belt(false); await until(() => c.job === 'exit', 4000, 'going back'); c.belt(true);
    await until(() => c.job === 'memory', 8000, 'then forward'); c.belt(false); await until(() => c.job === 'exit', 8000, 'then back'); await until(() => !c.job, 3000, 'there');
    assert.deepStrictEqual(c.sent, ['exit', 'memory', 'exit']); await wait(1200);
    // Comfort's own way back right after the exit move, the car on and the door shut: stopped, and no memory called
    c.belt(true); await until(() => c.job === 'memory', 4000, 'forward'); await until(() => !c.job, 3000, 'there'); await wait(1200);
    c.sent.length = 0; c.back = true; c.belt(false); await until(() => c.sent.length > 1, 8000, 'the way back stopped'); await wait(1500);
    assert.deepStrictEqual(c.sent, ['exit', 'stop']);
    // the app switched off: nothing
    c.seats.toggleApp(); c.belt(true); await c.quiet('the app off'); assert.strictEqual(c.seats.status().beltNow, null);
    c.close();
}
async function others() {
    const none = await newCar({ pos: EXIT }); none.seats.choose('none'); none.gear('P'); none.belt(false); none.belt(true); await none.quiet('"none"'); none.belt(false); await none.quiet('"none", unfastened'); none.close();
    const late = await newCar({ pos: EXIT }); late.belt(false); late.belt(true); await late.quiet('no gear known'); late.gear('P'); await late.gets(['memory'], 'the gear after the belt');
    late.close();
    const door = await newCar({ door0: true }); assert.strictEqual(door.seats.status().mode, 'door', 'as before at first'); assert(!door.h.StatusBeltContactSeatOccupying); door.close();
}
(async () => {
    assert.strictEqual(buckled(B(true)), true); assert.strictEqual(buckled({ w: { statusBeltBuckleSwitchDR: 0 } }), false); assert.strictEqual(buckled({ statusBeltBuckleSwitchDR: 3 }), null);
    assert.strictEqual(buckled({ statusBeltBuckleSwitchDR: 'SCHALTER_GURTSCHLOSS_NICHT_VERBAUT' }), null); assert.strictEqual(buckled({ statusBeltBuckleSwitchPS: 1 }), null);
    assert.deepStrictEqual([3, 'P', 1, 'N', 2, 'NP', 7, '_3', 15, 'SIGNAL_UNGUELTIG', 'INITIALISIERUNG'].map((x) => gearOf({ statusGearSelectionDrive: x })), ['P', 'P', 'N', 'N', 'R', 'NP', 'D', 'D', null, null, null]);
    await Promise.all([inP(), ignitionAndDoors(), crossing(), others()]);
    console.log('PASS: Seats 0.21.0: the moves by the driver\'s belt'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
