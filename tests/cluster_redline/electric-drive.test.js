'use strict';
// 1.6.92 (a plug-in hybrid driver of the cafe): with the eDrive preset the blind spot warning, the danger alerts and the
// trip summary work while driving on electricity too; parked, or with another preset, nothing more is read than before.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { EventEmitter } = require('events');
if (!process.argv[2]) { console.error('needs the built package dir'); process.exit(1); }
const root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const { ElectricDrive, HOLD_MS } = require(root + '/electric-drive'), { settings } = require(root + '/policy'), { demand } = require(root + '/data-demand');
{ const e = new ElectricDrive();
  assert.strictEqual(e.tick(0, false, true, true, 0), true, 'the engine runs: driven, any preset'); assert.strictEqual(e.tick(100, false, false, true, 80), false, 'not eDrive: the engine alone counts');
  assert.strictEqual(e.tick(200, true, false, true, 0), false, 'eDrive, not moved yet'); assert.strictEqual(e.tick(300, true, false, true, null), false, 'speed not known');
  assert.strictEqual(e.tick(400, true, false, true, 30), true, 'driving on electricity'); assert.strictEqual(e.tick(500, true, false, true, null), true, 'at the lights');
  assert.strictEqual(e.tick(400 + HOLD_MS - 1, true, false, true, 0), true); assert.strictEqual(e.tick(400 + HOLD_MS, true, false, true, 0), false, 'stood long: parked');
  e.tick(500000, true, false, true, 30); assert.strictEqual(e.tick(500100, true, false, false, 30), false, 'no engine speed any more: switched off'); assert.strictEqual(e.tick(500200, true, false, true, 0), false, 'and it has to move again'); }
{ const RPM = 'de.bmw.infotainment.vehicle.CDS.statusEngineSpeed2', SPEED = 'de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2';
  const quiet = { appEnabled: true, hudCutin: 'off', hudVru: 'off', hudCarAlerts: 'off', hudHeadway: 'off', hudLaunch: 'off', allHudOutput: 'stock', allClusterOutput: 'stock', sportHudOutput: 'stock', sportClusterOutput: 'stock' }, f = (o) => demand(settings(Object.assign({}, quiet, o)), null).fields;
  for (const on of [{ hudTurnBlindSpot: 'on' }, { hudTpms: 'on' }, { hudIce: 'on' }, { hudIceCold: 'on' }, { hudRest: 'on' }, { hudBattery: 'on' }, { greetBye: 'summary' }]) {
    const h = f(Object.assign({ engineProfile: 'hybrid' }, on)); assert(h.has(RPM) && h.has(SPEED), 'asked for: ' + JSON.stringify(on)); }
  assert(!f({ hudTurnBlindSpot: 'on' }).has(SPEED), 'petrol: as before'); assert(!f({ engineProfile: 'hybrid' }).has(SPEED), 'nothing on: nothing asked'); assert(!f({ engineProfile: 'hybrid', hudTurnBlindSpot: 'on', appEnabled: false }).has(SPEED), 'app off'); }
// the real background loop with a pretend car, renderer and mirror lamps
async function drive(profile, rpm, kmh, ms) {
  const config = settings({ engineProfile: profile, electricCheck: 'on', hudTurnBlindSpot: 'on', hudRest: 'on', greetBye: 'summary', allHudOutput: 'stock', allClusterOutput: 'stock', sportHudOutput: 'stock', sportClusterOutput: 'stock' });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-')), feeds = {}, layers = {}; let time = 0, timer = null, next = 0, reads = 0;
  class Client extends EventEmitter { constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,hud:800x480'; } connect() { this.ready = true; this.emit('ready'); } image(o) { layers[++next] = Object.assign({}, o); return next; } pixels() {} set(r, o) { Object.assign(layers[r], o); } drop(r) { delete layers[r]; } close() {} }
  class LeadHelper { constructor() { this.state = 'off'; } sync() {} send() { return true; } status() { return { state: this.state }; } }
  const BS = require(root + '/blind-spot'), link = { ready: true, init() { return Promise.resolve(this); }, wake() {}, read() { reads++; return Promise.resolve([0x62, 0xD3, 0x47, 1, 0]); } };
  class Blind extends BS.BlindSpot { constructor(s, l) { super(s, l, () => link); } }
  const box = { module: { exports: {} }, Buffer, console, setTimeout: (fn) => { timer = fn; return 1; }, clearTimeout: () => { timer = null; }, process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {}, memoryUsage: process.memoryUsage, pid: 1 },
    require: (n) => n === 'fs' ? Object.assign({}, fs, { readFileSync: (p, o) => (/cluster-render/.test(String(p)) ? JSON.stringify({ id: 'cluster-render', version: '0.4.2' }) : fs.readFileSync(p, o)) }) : n === './cluster_render_client' ? { ClusterRender: Client } : n === './lead-helper' ? { LeadHelper } : n === './blind-spot' ? Object.assign({}, BS, { BlindSpot: Blind }) : n[0] === '.' ? require(path.join(root, n)) : require(n) };
  vm.runInNewContext(fs.readFileSync(root + '/worker.js', 'utf8'), box, { filename: 'worker.js' });
  const w = box.module.exports.start({ dataDir: tmp, app: new EventEmitter(), settings: { get: (k) => config[k], set() {} }, log: { info() {}, warn() {}, error() {} }, signals: { hasNative: () => true, loadConfig: () => ({ fields: { statusCarSpeed2: {}, statusEngineSpeed2: {}, statusPowerRelativHybrid: {} } }), watch: (i, n, h) => { feeds[i] = Object.assign(feeds[i] || {}, h); return Promise.resolve({ available: true, shutdown() {} }); }, call: () => Promise.reject(new Error('none')), on: () => Promise.resolve() } });
  for (; time < ms;) { time += 66; const c = feeds['de.bmw.infotainment.vehicle.CDS'], v = feeds['de.bmw.infotainment.vehicle.Vehicle2']; if (c && c.statusEngineSpeed2) c.statusEngineSpeed2({ actualValueRPMEngineCrankshaft: rpm * 4 }); if (v && v.statusCarSpeed2) v.statusCarSpeed2({ speedVehicleCentreOfGravity: kmh * 64 }); const p = feeds['de.bmw.infotainment.drivingexcitement.Efficiencytainment2']; if (p) p.statusPowerRelativHybrid({ x: [{ displayActualValuePowerRelativeDrivingElectric: 6, displayActualValuePowerRelativeRecuperation: 0 }] }); if (timer) { const t = timer; timer = null; t(); } for (let i = 0; i < 12; i++) await Promise.resolve(); }
  const s = w.status(), out = { reads, left: s.blindSpot.left, driven: s.rest.driven, check: s.electricCheck }; w.stop(); fs.rmdirSync(tmp, { recursive: true }); return out;
}
(async () => {
  const ev = await drive('hybrid', 0, 50, 10000); assert(ev.reads > 10 && ev.left === 1, 'on electricity: the car beside is seen ' + JSON.stringify(ev)); assert(ev.driven > 5000, 'the driving time counts');
  // (1.6.93) the electric power's value check through the same loop
  assert.deepStrictEqual([ev.check.state, ev.check.drive, ev.check.driveMax, ev.check.recup], ['subscribed', 6, 6, 0]); assert(ev.check.received > 10 && ev.check.lampGood > 10 && ev.check.blind, JSON.stringify(ev.check));
  const eng = await drive('hybrid', 1500, 50, 10000); assert(eng.reads > 10 && eng.left === 1, 'and with its engine');
  const parked = await drive('hybrid', 0, 0, 10000); assert.deepStrictEqual([parked.reads, parked.driven], [0, null], 'standing with the engine off: nothing read');
  const petrol = await drive('petrol', 0, 50, 10000); assert.strictEqual(petrol.reads, 0, 'petrol: the engine as before'); assert.strictEqual(petrol.check, null); assert.strictEqual(eng.check.lampReads, 0, 'counted on electricity only'); assert((await drive('petrol', 1500, 50, 10000)).reads > 10);
  console.log('PASS: eDrive on electricity (1.6.92): the blind spot, the danger alerts and the trip; parked and other presets as before');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
