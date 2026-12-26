'use strict';
// 1.6.9 (the user): the goodbye as Trip summary / Goodbye only / Off; the summary: the drive's time, distance, average and
// top speed, counted by the app since the engine started; its taller picture dropped after the goodbye.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const { TripMeter, RESTART_MS } = require(app + '/trip-meter'), { settings } = require(app + '/policy');
assert.strictEqual(settings({}).greetBye, 'on'); assert.strictEqual(settings({ greetBye: 'summary' }).greetBye, 'summary'); assert.strictEqual(settings({ greetBye: 'x' }).greetBye, 'on');
{ const m = new TripMeter(); assert.strictEqual(m.summary(), null);
  for (let t = 0; t <= 3600000; t += 1000) m.tick(true, t < 1800000 ? 60 : 100, t);
  m.tick(false, 0, 3601000); const s = m.summary(); assert.strictEqual(s.mins, 60); assert(Math.abs(s.km - 80) < 0.2, String(s.km)); assert.strictEqual(s.top, 100); assert(Math.abs(s.avg - 80) <= 1);
  m.tick(false, null, 3601000 + 120000); m.tick(true, 0, 3601000 + 180000); assert.strictEqual(m.summary().mins, 63, 'a short stop: the same drive');
  m.tick(false, null, 4000000); m.tick(true, 0, 4000000 + RESTART_MS); assert.deepStrictEqual(m.summary(), { mins: 0, km: 0, avg: 0, top: 0 }, 'a new drive'); }
// 1.6.59 (another driver: the time right, the distance and the speeds 0): the summary asks for our speed itself, and a drive
// in which it never came shows - for them
{ const { demand } = require(app + '/data-demand'), SPEED = 'de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2';
  const asked = (o) => demand(settings(Object.assign({ appEnabled: true, hudCutin: 'off', hudVru: 'off', hudHeadway: 'off', hudLaunch: 'off' }, o)), null).fields.has(SPEED);
  for (const quiet of [{ hudCarAlerts: 'off' }, { hudCarAlerts: 'camera' }, { hudCarAlertHidden: true }]) {
    assert.strictEqual(asked(Object.assign({ greetBye: 'summary' }, quiet)), true, 'the summary asks for the speed: ' + JSON.stringify(quiet));
    for (const bye of ['on', 'off']) assert.strictEqual(asked(Object.assign({ greetBye: bye }, quiet)), false, 'no summary: not asked'); }
  assert.strictEqual(asked({ greetBye: 'summary', hudCarAlerts: 'off', appEnabled: false }), false, 'the app off: not asked');
  const { summaryRows } = require(app + '/greeting-overlay'), values = (trip) => summaryRows(trip).map((r) => r.slice(1)), m = new TripMeter();
  for (let t = 0; t <= 1800000; t += 1000) m.tick(true, null, t);
  assert.deepStrictEqual(m.summary(), { mins: 30, km: null, avg: null, top: null }, 'the speed never came');
  assert.deepStrictEqual(values(m.summary()), [['0:30', ''], ['-', ''], ['-', ''], ['-', '']]);
  m.tick(true, 0, 1801000); assert.deepStrictEqual(values(m.summary()), [['0:30', ''], ['0.0', 'km'], ['0', 'km/h'], ['0', 'km/h']], 'standing still: 0 is right');
  m.tick(false, null, 1802000); m.tick(true, null, 1802000 + RESTART_MS); assert.strictEqual(m.summary().km, null, 'a new drive starts not known');
  assert.deepStrictEqual(values({ mins: 42, km: 28.4, avg: 40, top: 112 }), [['0:42', ''], ['28.4', 'km'], ['40', 'km/h'], ['112', 'km/h']]); }
{ const src = fs.readFileSync(app + '/worker.js', 'utf8'); assert(/tripMeter\.tick\(driveOn, speedKmh, at\);/.test(src)); assert(/greetingNow\.bye && config\.greetBye === 'summary'/.test(src)); assert(/setOptions\(config\.greetHello !== 'off', config\.greetBye !== 'off'\)/.test(src)); }
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), G = require(js + '/greeting-overlay');
  const layers = new Map(); let n = 0, dropped = 0; const client = { image: (o) => { n++; layers.set(n, Object.assign({}, o)); return n; }, pixels: () => {}, set: (r, o) => Object.assign(layers.get(r), o), drop: () => { dropped++; } };
  const hud = new G.GreetingOverlay(client), trip = { mins: 42, km: 28.4, avg: 40, top: 112 };
  hud.tick({ name: '', bye: true, trip }); assert.strictEqual(layers.get(1).h, G.TH, 'the taller picture'); hud.tick(null); assert.strictEqual(dropped, 1, 'dropped after');
  hud.tick({ name: '', bye: true }); assert.strictEqual(layers.get(2).h, G.H, 'the plain goodbye as before'); hud.tick(null); assert.strictEqual(dropped, 1, 'kept');
  assert.strictEqual(G.draw('', true, { mins: 30, km: null, avg: null, top: null }).h, G.TH, 'drawn without the speed');
  const map = new G.GreetingOverlay(client, 'map'); map.tick({ name: 'A', bye: true, trip }); assert.strictEqual(layers.get(3).h, G.TCH);
  assert.strictEqual(G.draw('', true, trip).h, G.TH); assert.strictEqual(G.drawCluster('', true, trip).h, G.TCH);
  const { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config');
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  p.selectTab(0); p.activate(p.keys().indexOf('driverProfiles')); assert.strictEqual(p.open, 'driver');
  const t = p.draw(new Canvas(1600, 520), '', {}).targets; ['greetBye-summary', 'greetBye-on', 'greetBye-off'].forEach((id) => assert(t.some((x) => x.id === id), id));
  t.find((x) => x.id === 'greetBye-summary').run(); assert.strictEqual(v.greetBye, 'summary');
}
console.log('trip-summary: ok');
