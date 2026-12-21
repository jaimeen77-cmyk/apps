'use strict';
// 1.5.105 (the user: the CPU; probe-2 of 2026-12-10: 14 frames a second while the gauge repainted 2-3 times):
// 1. worker.js: nothing sent to the displays for 0.6 s -> 7 frames a second; a change (a repaint, a layer set) -> the usual
//    15 at once; the rpm moving -> 20 as before (the real worker loop and painters, a fake renderer that counts its changes);
// 2. lead-helper.js: the car ahead, the lane lines and the shared helper on one connection, each line read once;
// 3. demand-signals.js: the same field set as the last frame not matched again; a new one is.
// Usage: node steady-frames.test.js <built cluster_redline stage>
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { EventEmitter } = require('events');
const J = path.join(path.resolve(process.argv[2]), 'source/javascript/'), { settings } = require(J + 'policy');
async function frames() {
    let time = 0, timer = null, delay = null; const feeds = {};
    const config = settings({ appEnabled: true, allHudOutput: 'redline', sportHudOutput: 'redline', allClusterOutput: 'stock', sportClusterOutput: 'stock', hudDesign: 'own' });
    let client = null;
    class FakeClient extends EventEmitter {
        constructor() { super(); client = this; this.ready = false; this.connected = true; this.backend = 'id7'; this.targets = 'map:1088x480,hud:800x480'; this.next = 0; this.quarantine = ''; this.layers = new Map(); this.changes = 0; }
        connect() { this.ready = true; this.emit('ready'); }
        image() { this.changes++; return ++this.next; } pixels() { this.changes++; return true; } set() { this.changes++; } uniform() { this.changes++; } transform() { this.changes++; }
        drop() {} close() {} showWhenSent() { return true; } contendWhenSent() { return true; } canPaint() { return true; } frameBytes() { return 0; } status() {}
    }
    const box = { module: { exports: {} }, require: (n) => {
        if (n === 'fs') return { readFileSync: (f) => { if (/manifest\.json$/.test(f)) throw new Error('none'); return JSON.stringify({ id: 'cluster-render', version: '0.4.0' }); }, writeFileSync() {}, renameSync() {}, existsSync: () => false, mkdirSync() {} };
        if (n === 'path') return path; if (n === './cluster_render_client') return { ClusterRender: FakeClient };
        if (n === './kit/readonly-diag') return { ReadOnlyDiag: class { constructor() { return { ready: true, init() { return Promise.resolve(this); }, wake() {}, read() { return Promise.resolve([0x62, 0xD3, 0x47, 0, 0]); } }; } } };
        return require(J + n.slice(2)); },
        process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {} },
        setTimeout: (fn, ms) => { timer = fn; delay = ms; return 1; }, clearTimeout: () => { timer = null; }, setInterval: () => 1, clearInterval() {}, console: { log() {}, warn() {}, error() {}, info() {} }, Buffer };
    vm.runInNewContext(fs.readFileSync(J + 'worker.js', 'utf8'), box, { filename: 'worker.js' });
    const worker = box.module.exports.start({ dataDir: '/data', app: new EventEmitter(), settings: { get: (k) => config[k] }, log: { warn() {}, info() {} },
        signals: { hasNative: () => true, loadConfig: () => ({ fields: {} }), call: () => Promise.resolve(null), watch: (iface, inst, h) => { feeds[iface] = Object.assign(feeds[iface] || {}, h); return Promise.resolve({ available: true, shutdown() {} }); } } });
    const feed = (i, f, v) => { const h = feeds[i] && feeds[i][f]; if (h) h(v); };
    let rpm = 1500;
    const tick = async (at) => { time = at; feed('de.bmw.infotainment.drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: 1 });
        feed('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: rpm * 4 });
        const fn = timer; timer = null; if (fn) fn(); for (let i = 0; i < 4; i++) await Promise.resolve(); };
    let at = 0; for (; at < 3000; at += 50) await tick(at);
    // the gauge settled, nothing changing: 7 a second
    assert(Math.abs(delay - 1000 / 7) < 1, 'steady: ' + delay);
    // the rpm starts moving: 20 a second at the next frame
    rpm = 4000; await tick(at += 140); assert(delay <= 1000 / 15 + 1, 'moving: ' + delay);
    for (let k = 0; k < 40; k++) { rpm = 1500 + (k % 2) * 900; await tick(at += 50); } assert(delay <= 1000 / 15 + 1, 'still moving: ' + delay);
    rpm = 2000; for (let k = 0; k < 60; k++) await tick(at += 50); assert(Math.abs(delay - 1000 / 7) < 1, 'settled again: ' + delay);
    // any change sent (an overlay's layer shown): the usual rate at once
    client.changes++; await tick(at += 140); assert(Math.abs(delay - 1000 / 15) < 1, 'a change: ' + delay);
    worker.stop && worker.stop();
}
function sharedHelper() {
    const net = require('net'), orig = net.connect, socks = [];
    net.connect = () => { const s = new EventEmitter(); s.destroy = () => { s.destroyed = true; }; s.write = () => true; socks.push(s); return s; };
    try {
        const H = require(J + 'lead-helper'); H.resetShared();
        const got = { a: 0, b: 0 }, a = new H.LeadHelper(() => got.a++, () => 0), b = new H.LeadHelper(() => got.b++, () => 0), c = new H.LeadHelper(null, () => 0);
        a.sync(true, 0); b.sync(true, 0); c.sync(true, 0); assert.strictEqual(socks.length, 1, 'one connection for all three');
        socks[0].emit('connect'); socks[0].emit('data', JSON.stringify({ t: 'lead', at: 1, cam: { rx: 1 } }) + '\n' + JSON.stringify({ t: 'wheel', hex: 'ab', at: 2 }) + '\n');
        assert.deepStrictEqual(got, { a: 1, b: 1 }); assert.strictEqual(c.last.cam.rx, 1); assert.strictEqual(a.wheel.hex, 'ab'); assert.strictEqual(b.status().state, 'connected');
        assert.strictEqual(a.send({ t: 'cmd' }), true);
        a.sync(false, 0); assert(!socks[0].destroyed, 'kept while others want it'); assert.strictEqual(a.state, 'off'); assert.strictEqual(a.send({ t: 'cmd' }), false);
        socks[0].emit('data', JSON.stringify({ t: 'lead', at: 3 }) + '\n'); assert.deepStrictEqual(got, { a: 1, b: 2 }, 'not to one that is off');
        b.sync(false, 0); c.sync(false, 0); assert(socks[0].destroyed, 'closed once nobody wants it');
        // a caller's own connect: its own connection, as before
        const own = new EventEmitter(); own.destroy = () => {}; const d = new H.LeadHelper(null, () => 0, () => own); d.sync(true, 0); own.emit('data', JSON.stringify({ t: 'lead', at: 4 }) + '\n'); assert.strictEqual(d.lines, 1); assert.strictEqual(socks.length, 1);
        H.resetShared();
    } finally { net.connect = orig; }
}
function demandSame() {
    const { DemandSignals } = require(J + 'demand-signals');
    const d = new DemandSignals({ loadConfig: () => null, watch: () => Promise.resolve({ available: true, shutdown() {} }) });
    let looked = 0; const handlers = new Proxy({ f: () => {}, g: () => {} }, { ownKeys: (t) => { looked++; return Reflect.ownKeys(t); } });
    d.watch('A', '1', handlers, null, {}); const g = d.groups[0];
    const one = new Set(['A.f']); d.reconcile(one, 0); assert.strictEqual(g.signature, 'f'); const n = looked;
    for (let i = 1; i < 20; i++) d.reconcile(one, i * 50); assert.strictEqual(looked, n, 'the same set: not matched again');
    d.reconcile(new Set(['A.f', 'A.g']), 1000); assert.strictEqual(g.signature, 'f|g', 'a new set: matched');
    d.stop();
}
(async () => { await frames(); sharedHelper(); demandSame(); console.log('steady-frames: ok'); })().catch((e) => { console.error(e); process.exit(1); });
