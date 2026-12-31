'use strict';
// 1.7.14 (the user, from a cafe user's turn signals in Eco on the stock display): a drive mode of the HUD set to the stock display
// shows nothing of the app: no feature (the lane lines too, whatever their own drive modes say), no guidance, no greeting. The
// other modes, the cluster and the settings' preview are as before. The real worker and overlays, a stand-in for the renderer.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { EventEmitter } = require('events');
const app = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(app + '/' + f);
const D = R('display-config'), P = R('policy'), LL = R('lane-lines'), G = R('driver-greeting'), presence = R('preview-presence'), { demand } = R('data-demand');
const LIGHT = 'de.bmw.body.Light', FES = 'de.bmw.infotainment.drivingexcitement.FES', CDS = 'de.bmw.infotainment.vehicle.CDS';
const setup = (s, c, e, o) => JSON.stringify({ sport: { out: s }, comfort: { out: c }, eco: { out: e }, other: { out: o || 'comfort' } });
// which modes count as the stock display
{ const c = P.settings({ hudModeSetup: setup('redline', 'bc', 'stock') }); assert.deepStrictEqual(['SPORT', 'COMFORT', 'ECO_PRO', 'ADAPTIVE'].map((m) => D.stockHud(c, m)), [false, false, true, false]);
  assert(D.stockHud(P.settings({ hudModeSetup: setup('redline', 'stock', 'redline') }), 'ADAPTIVE'), 'as Comfort');
  // the mode is asked for where it decides whether the features show, also with no Redline layout on
  const f = (x) => demand(P.settings(Object.assign({ sportClusterOutput: 'stock', hudRpmGaugeHidden: true, hudDesign: 'rl-standard', navDisplayMode: 'stock', hudTurnSignals: 'on' }, x)), null).fields.has(FES + '.statusFESVehicleDynamicSwitchHMI');
  assert(f({ hudModeSetup: setup('redline', 'redline', 'stock') })); assert(!f({ hudModeSetup: setup('redline', 'redline', 'redline') })); assert(!f({ hudModeSetup: setup('stock', 'stock', 'stock') })); }
async function start(set) {
    const config = P.settings(Object.assign({ hudDesign: 'rl-standard', hudTurnSignals: 'on', hudLaneLines: 'on', hudLaneModes: 'sport,comfort,eco,adaptive', allClusterOutput: 'redline', sportClusterOutput: 'redline' }, set)), layers = new Map(), feeds = {};
    let time = 0, id = 0; const timers = new Map(); const wall = Date.now(), now = Date.now;
    class Client extends EventEmitter { constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,hud:800x480'; this.next = 0; } connect() { this.ready = true; this.emit('ready'); }
        image(o) { const r = ++this.next; layers.set(r, Object.assign({}, o)); return r; } set(r, o) { Object.assign(layers.get(r), o); } drop(r) { layers.delete(r); } pixels() {} showWhenSent(r) { layers.get(r).visible = true; } close() {} disconnect() {} }
    const line = (y) => ({ y, type: 'dashed', color: 'white', margin: 0.7 });
    class Lanes extends LL.LaneLines { sync() {} read() { return { left: line(1.65), right: line(-1.65), width: 3.3, levels: { left: 'ok', right: 'ok' } }; } }
    const painter = { W: 1088, H: 480, draw: () => ({ d: Buffer.alloc(4) }), difference: () => ({ rects: [], pixels: Buffer.alloc(0) }) }, greeted = [];
    const box = { module: { exports: {} }, Buffer, Date, require: (n) => {
        if (n === 'fs') return Object.assign({}, fs, { readFileSync: (f) => { if (/manifest\.json$/.test(f)) throw new Error('none'); return JSON.stringify({ id: 'cluster-render', version: '0.4.0' }); }, writeFileSync() {}, renameSync() {} });
        if (n === 'path') return path; if (n === './cluster_render_client') return { ClusterRender: Client }; if (n === './draw') return painter; if (n === './hud-compose') return Object.assign({}, painter, { W: 800, H: 480, fullTarget: true });
        if (n === './lane-lines') return Object.assign({}, LL, { LaneLines: Lanes });
        if (n === './greeting-overlay') return { GreetingOverlay: class { constructor(c, t) { this.t = t || 'hud'; } tick(v) { if (v) greeted.push(this.t); return !!v; } close() {} } };
        return R(n.slice(2)); }, process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {} }, setTimeout: (fn, ms) => { timers.set(++id, { fn, at: time + (ms || 0) }); return id; }, clearTimeout: (i) => { timers.delete(i); }, console };
    Date.now = () => wall + time; G.reset(); G.setEnabled(true); vm.runInNewContext(fs.readFileSync(app + '/worker.js', 'utf8'), box, { filename: 'worker.js' });
    const w = box.module.exports.start({ dataDir: '/data', app: new EventEmitter(), settings: { get: (k) => config[k] }, log: { warn() {}, info() {} }, signals: { hasNative: () => true, call: () => Promise.reject(new Error('none')),
        loadConfig: (i) => { if (i === LIGHT) return { fields: { StatusFunctionsIndicators: {} } }; throw new Error('absent'); }, watch: (i, n, h) => { feeds[i] = Object.assign(feeds[i] || {}, h); return Promise.resolve({ available: true, shutdown() {} }); } } });
    const run = async (mode, n) => { for (let k = 0; k < (n || 30); k++) { time += 50; if (feeds[FES] && feeds[FES].statusFESVehicleDynamicSwitchHMI) feeds[FES].statusFESVehicleDynamicSwitchHMI({ actualValueModeDrivingExperience: mode }); if (feeds[CDS] && feeds[CDS].statusEngineSpeed2) feeds[CDS].statusEngineSpeed2({ actualValueRPMEngineCrankshaft: 3200 }); { const g = feeds['de.bmw.infotainment.navigation.guiding.Guidance']; if (g) { if (g.guidanceState) g.guidanceState('INACTIVE'); if (g.guidingProvider) g.guidingProvider('NONE'); } } if (feeds[LIGHT]) feeds[LIGHT].StatusFunctionsIndicators({ controlIndicateDirection: 3 }); for (const [i, t] of [...timers]) if (t.at <= time && timers.delete(i)) t.fn(); for (let i = 0; i < 5; i++) await Promise.resolve(); } };
    const seen = () => { const l = [...layers.values()].filter((o) => o.visible !== false); return { hud: l.filter((o) => o.target === 'hud').length, cluster: l.filter((o) => o.target === 'map').length }; };
    return { w, config, run, seen, greeted, stop: () => { w.stop(); G.reset(); Date.now = now; } };
}
(async () => {
    const b = await start({ hudModeSetup: setup('redline', 'redline', 'stock') });
    await b.run('COMFORT'); const on = b.seen(); assert(on.hud >= 4, 'Comfort on the Redline app: the layout, the lanes and both turn signal layers: ' + on.hud);
    await b.run('ECO_PRO_EFFICIENT'); assert.deepStrictEqual(b.seen().hud, 0, 'Eco on the stock display: nothing on the HUD'); assert.strictEqual(b.seen().cluster, on.cluster, 'the cluster as it was');
    await b.run(null); assert.strictEqual(b.seen().hud, 0, 'the mode not heard for a moment: the last one');
    // while the settings place a part of the HUD it is shown
    const fresh = presence.fresh; presence.fresh = () => true; b.config.layoutPreview = 'hud:LaneLines@' + Date.now(); await b.run('ECO_PRO_EFFICIENT', 60); assert(b.seen().hud >= 1, 'the settings preview'); presence.fresh = fresh; b.config.layoutPreview = '';
    await b.run('ECO_PRO_EFFICIENT', 60); assert.strictEqual(b.seen().hud, 0); await b.run('COMFORT'); assert.strictEqual(b.seen().hud, on.hud, 'back in Comfort: all of it again'); b.stop();
    // the Redline app with its layout off: the features over the car's own HUD
    const f = await start({ hudModeSetup: setup('redline', 'redline', 'redline'), hudRpmGaugeHidden: true }); await f.run('COMFORT'); assert(f.seen().hud >= 1, 'the lanes over the stock HUD'); f.stop();
    // 1.7.13's No layout: in Comfort the features show, in Eco on the stock display they do not
    const n = await start({ hudModeSetup: setup('redline', 'redline', 'stock'), hudDesign: 'rl-none' }); await n.run('COMFORT'); const some = n.seen().hud; assert(some >= 3, 'No layout: lanes and turn signals: ' + some); await n.run('ECO_PRO_EFFICIENT'); assert.strictEqual(n.seen().hud, 0); await n.run('COMFORT'); assert.strictEqual(n.seen().hud, some); n.stop();
    // the greeting: on the cluster alone
    for (const out of ['redline', 'stock']) { const g = await start({ hudModeSetup: setup(out, out, out) }); G.driver('홍길동', false); await g.run('COMFORT', 60); assert(g.greeted.includes('map')); assert.strictEqual(g.greeted.includes('hud'), out === 'redline'); g.stop(); }
    console.log('PASS: a drive mode on the stock display shows nothing of the app on the HUD: turn signals, lanes, layout, greeting; preview, other modes and cluster as before');
})().catch((e) => { console.error(e); process.exitCode = 1; });
