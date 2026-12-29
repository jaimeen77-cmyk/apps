'use strict';
// 1.7.39 (the user): a danger or vehicle alert, an open door, the parking radar, the greeting and the goodbye hide other apps'
// pictures on the HUD, and the greeting and the goodbye on the cluster; ours stay. The real worker and overlays, a stand-in for the
// renderer that stacks the layers as cluster-render says it does (class, z, exclusive hides every layer below).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { EventEmitter } = require('events');
const app = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(app + '/' + f);
const D = R('display-config'), P = R('policy'), LL = R('lane-lines'), G = R('driver-greeting'), presence = R('preview-presence'), { demand } = R('data-demand');
let NOW = {}, RPM = 3200, GEAR = 'D';   // what the car reports meanwhile
const LIGHT = 'de.bmw.body.Light', FES = 'de.bmw.infotainment.drivingexcitement.FES', CDS = 'de.bmw.infotainment.vehicle.CDS';
const setup = (s, c, e, o) => JSON.stringify({ sport: { out: s }, comfort: { out: c }, eco: { out: e }, other: { out: o || 'comfort' } });
const O = R('others-off'), VA = R('vehicle-alerts'), DOOR = R('door-alert'), TPMS = R('tpms-hud'), PDC = R('pdc-radar'), RA = R('road-alerts');
async function start(set) {
    const config = P.settings(Object.assign({ hudDesign: 'rl-standard', hudTurnSignals: 'on', hudLaneLines: 'on', hudLaneModes: 'sport,comfort,eco,adaptive', allClusterOutput: 'redline', sportClusterOutput: 'redline' }, set)), layers = new Map(), feeds = {};
    let time = 0, id = 0; const timers = new Map(); const wall = Date.now(), now = Date.now;
    class Client extends EventEmitter { constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,hud:800x480'; this.next = 0; } connect() { this.ready = true; this.emit('ready'); }
        image(o) { const r = ++this.next; layers.set(r, Object.assign({}, o)); shows(); return r; } set(r, o) { Object.assign(layers.get(r), o); shows(); } drop(r) { layers.delete(r); shows(); } pixels() {} showWhenSent(r) { layers.get(r).visible = true; shows(); } close() {} disconnect() {} }
    // two other apps on the HUD (Waze on Map: content; the original Redline: overlay z 0) and one on the cluster, stacked as the renderer does
    layers.set('waze', { target: 'hud', klass: 'content', z: 10 }); layers.set('other', { target: 'hud', klass: 'overlay', z: 0 }); layers.set('map', { target: 'map', klass: 'content', z: 200 });
    const RANK = { ambient: 0, content: 1, overlay: 2, alert: 3 }, over = (a, b) => RANK[a.klass] - RANK[b.klass] || a.z - b.z;
    const glass = (t) => { const l = [...layers].filter(([, o]) => o.target === t && o.visible !== false), top = l.filter(([, o]) => o.exclusive).map((x) => x[1]).sort(over).pop(); return l.filter(([, o]) => !top || over(o, top) >= 0).map((x) => x[0]); };
    const lost = []; let face = 0;   // a change that hides our own HUD face while its layer is up
    const shows = () => { const f = [...layers].find(([, o]) => o.target === 'hud' && o.w === 800 && o.visible !== false); if (f && !glass('hud').includes(f[0])) lost.push(f[0]); if (f) face = f[0]; };
    const line = (y) => ({ y, type: 'dashed', color: 'white', margin: 0.7 });
    class Lanes extends LL.LaneLines { sync() {} read() { return { left: line(1.65), right: line(-1.65), width: 3.3, levels: { left: 'ok', right: 'ok' } }; } }
    const painter = { W: 1088, H: 480, draw: () => ({ d: Buffer.alloc(4) }), difference: () => ({ rects: [], pixels: Buffer.alloc(0) }) }, greeted = [];
    const box = { module: { exports: {} }, Buffer, Date, require: (n) => {
        if (n === 'fs') return Object.assign({}, fs, { readFileSync: (f) => { if (/manifest\.json$/.test(f)) throw new Error('none'); return JSON.stringify({ id: 'cluster-render', version: '0.4.0' }); }, writeFileSync() {}, renameSync() {} });
        if (n === 'path') return path; if (n === './cluster_render_client') return { ClusterRender: Client }; if (n === './draw') return painter; if (n === './hud-compose') return Object.assign({}, painter, { W: 800, H: 480, fullTarget: true });
        if (n === './lane-lines') return Object.assign({}, LL, { LaneLines: Lanes });
        if (n === './vehicle-alerts') return Object.assign({}, VA, { VehicleAlerts: class extends VA.VehicleAlerts { read() { return NOW.vehicle ? VA.SAMPLE : null; } } });
        if (n === './door-alert') return Object.assign({}, DOOR, { DoorState: class extends DOOR.DoorState { get open() { return NOW.door ? ['FL'] : []; } set open(v) {} } });
        if (n === './tpms-hud') return Object.assign({}, TPMS, { TpmsAlert: class extends TPMS.TpmsAlert { tick() { return NOW.danger ? TPMS.SAMPLE : null; } } });
        if (n === './pdc-radar') return Object.assign({}, PDC, { PdcRadar: class extends PDC.PdcRadar { view() { return NOW.pdc ? R('pdc-draw').SAMPLE : null; } } });
        if (n === './road-alerts') return Object.assign({}, RA, { RoadAlerts: class extends RA.RoadAlerts { view() { return NOW.road ? { kind: 'cutin', side: 'left', x: 12, y: 1.5 } : null; } } });
        return R(n.slice(2)); }, process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {} }, setTimeout: (fn, ms) => { timers.set(++id, { fn, at: time + (ms || 0) }); return id; }, clearTimeout: (i) => { timers.delete(i); }, console };
    Date.now = () => wall + time; G.reset(); G.setEnabled(true); vm.runInNewContext(fs.readFileSync(app + '/worker.js', 'utf8'), box, { filename: 'worker.js' });
    const w = box.module.exports.start({ dataDir: '/data', app: new EventEmitter(), settings: { get: (k) => config[k] }, log: { warn() {}, info() {} }, signals: { hasNative: () => true, call: () => Promise.reject(new Error('none')),
        loadConfig: (i) => { if (i === LIGHT) return { fields: { StatusFunctionsIndicators: {} } }; throw new Error('absent'); }, watch: (i, n, h) => { feeds[i] = Object.assign(feeds[i] || {}, h); return Promise.resolve({ available: true, shutdown() {} }); } } });
    const run = async (mode, n) => { for (let k = 0; k < (n || 30); k++) { time += 50; if (feeds[FES] && feeds[FES].statusFESVehicleDynamicSwitchHMI) feeds[FES].statusFESVehicleDynamicSwitchHMI({ actualValueModeDrivingExperience: mode }); if (feeds[CDS] && feeds[CDS].statusEngineSpeed2) feeds[CDS].statusEngineSpeed2({ actualValueRPMEngineCrankshaft: RPM }); { const g = feeds['de.bmw.infotainment.navigation.guiding.Guidance']; if (g) { if (g.guidanceState) g.guidanceState('INACTIVE'); if (g.guidingProvider) g.guidingProvider('NONE'); } } { const g = feeds['de.bmw.infrastructure.VehicleInformation']; if (g && g.statusGearboxDrive) g.statusGearboxDrive({ statusActualStageDrive: GEAR, statusActualGearDrive: 0 }); if (g && g.DataPowerTrain2) g.DataPowerTrain2({ statusGearSelectionDrive: GEAR }); } if (feeds[LIGHT]) feeds[LIGHT].StatusFunctionsIndicators({ controlIndicateDirection: 3 }); for (const [i, t] of [...timers]) if (t.at <= time && timers.delete(i)) t.fn(); for (let i = 0; i < 5; i++) await Promise.resolve(); } };
    const see = () => { const h = glass('hud'), m = glass('map'); return { others: h.includes('waze') + h.includes('other'), mine: h.filter((r) => typeof r === 'number').length, face: h.includes(face), map: m.includes('map'), cluster: m.filter((r) => typeof r === 'number').length }; }; const seen = () => { const l = [...layers.values()].filter((o) => o.visible !== false); return { hud: l.filter((o) => o.target === 'hud').length, cluster: l.filter((o) => o.target === 'map').length }; };
    return { w, config, run, see, lost, layers, seen, greeted, stop: () => { w.stop(); G.reset(); Date.now = now; } };
}
(async () => {
    const warm = [{ kind: 'warm', v: {} }]; assert(!O.wanted({ danger: warm }), 'the engine warm-up is no danger'); assert(O.wanted({ danger: [{ kind: 'pair', v: [warm[0], { kind: 'tpms', v: {} }] }] })); assert(!O.wanted({ danger: [] }));
    const all = setup('redline', 'redline', 'redline'), g = await start({ hudModeSetup: all, greetBrief: 'off', hudPdc: 'on', hudTpms: 'on' });
    G.setEnabled(false); await g.run('COMFORT', 60); const plain = g.see(); assert.strictEqual(plain.others, 2, 'nothing shows: the other apps as they were'); assert(plain.face && plain.mine >= 3, JSON.stringify(plain));
    for (const what of ['vehicle', 'door', 'danger', 'pdc', 'road']) {
        NOW = { [what]: true }; await g.run('COMFORT', 20); const s = g.see(); assert.strictEqual(s.others, 0, what + ': the other apps hidden on the HUD'); assert(s.face, what + ': our own HUD layout stays'); assert(s.map === plain.map, what + ': the cluster as it was');
        assert(s.mine > (what === 'pdc' || what === 'road' ? 1 : plain.mine - 1), what + ': shown, ' + JSON.stringify(s)); NOW = {}; await g.run('COMFORT', 20); assert.deepStrictEqual(g.see(), plain, what + ' over: all as before');
    }
    assert.deepStrictEqual(g.lost, [], 'our HUD layout never hidden with them, not for one change');
    // under the settings' preview they stay
    const fresh = presence.fresh; presence.fresh = () => true; g.config.layoutPreview = 'hud:LaneLines@' + Date.now(); NOW = { vehicle: true }; await g.run('COMFORT', 20); assert.strictEqual(g.see().others, 2, 'the settings preview'); presence.fresh = fresh; g.config.layoutPreview = ''; NOW = {}; await g.run('COMFORT', 60); g.stop();
    // the greeting and the goodbye: alone on the HUD and on the cluster
    RPM = 0; GEAR = 'P'; const w = await start({ hudModeSetup: all, greetBrief: 'off' }); G.driver('홍길동', false); await w.run('COMFORT', 20); assert.strictEqual(w.see().others, 2);
    for (const [name, rpm] of [['greeting', 3200], ['goodbye', 0]]) { RPM = rpm; await w.run('COMFORT', 20); const s = w.see(); assert.deepStrictEqual([s.others, s.map, s.cluster], [0, false, 1], name + ': alone, ' + JSON.stringify(s)); await w.run('COMFORT', 140); const e = w.see(); assert.strictEqual(e.others, 2, name + ' over'); }
    w.stop();
    // a drive mode on the stock display: nothing of ours, so the others stay
    RPM = 3200; NOW = { vehicle: true, door: true }; const k = await start({ hudModeSetup: setup('stock', 'stock', 'stock') }); await k.run('COMFORT', 60); assert.deepStrictEqual([k.see().others, k.see().mine], [2, 0]); k.stop();
    console.log("PASS: danger, vehicle and door alerts, the parking radar, the greeting and the goodbye hide other apps' HUD pictures and give them back; our own HUD stays; the greeting alone on the cluster");
})().catch((e) => { console.error(e); process.exitCode = 1; });
