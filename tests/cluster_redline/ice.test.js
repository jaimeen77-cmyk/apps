'use strict';
// 1.6.8 (the user): the ice warning (outside temperature, 3 °C or under by default) and cold tyres (TPMS temperatures,
// under 15 °C by default) in one HUD badge, both off by default; and the Basic tab's Alerts menu (engine warm-up, tyre
// pressure, door-open warning, ice warning), out of HUD lamps.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const I = require(app + '/ice-hud'), DC = require(app + '/display-config'), { settings } = require(app + '/policy'), { demand } = require(app + '/data-demand');
// settings
{ const c = settings({}); assert.deepStrictEqual([c.hudIce, c.hudIceTemp, c.hudIceCold, c.hudIceColdTemp, c.hudIceShow], ['off', 3, 'off', 15, '10s']);
  assert.strictEqual(settings({ hudIceTemp: 7 }).hudIceTemp, 3); assert.strictEqual(settings({ hudIceColdTemp: 20 }).hudIceColdTemp, 20); }
// read only while on
{ const d = (c) => demand(settings(Object.assign({ appEnabled: true, hudDesign: 'rl-standard', hudAuxConfig: JSON.stringify({ mode: 'off', items: [] }) }, c)), null).aux;
  assert(!d({}).has('outside') && !d({}).has('tyres'), 'off: not read'); assert(d({ hudIce: 'on' }).has('outside')); assert(d({ hudIceCold: 'on' }).has('tyres')); }
assert.strictEqual(I.meanTyre({ FL: 8, FR: 9, RL: 7, RR: null }), 8); assert.strictEqual(I.meanTyre(null), null);
// the ice warning: at or under the limit, held; it clears 1 °C over it
{ const c = settings({ hudIce: 'on', hudIceShow: 'always' }), a = new I.IceAlert();
  assert.strictEqual(a.tick(settings({}), 0, null, true, 0), null, 'off: nothing');
  assert.strictEqual(a.tick(c, 3.5, null, true, 0), null);
  assert.strictEqual(a.tick(c, 3, null, true, 1000), null, 'not yet held');
  assert.deepStrictEqual(a.tick(c, 3, null, true, 1000 + I.HOLD_MS), { ice: 3, cold: null, iceLimit: 3, coldLimit: 15 }, 'at 3 °C: shown');
  assert(a.tick(c, 3.5, null, true, 20000) && a.tick(c, 3.5, null, true, 30000), 'half a degree over: still shown');
  a.tick(c, 4.5, null, true, 40000); assert.strictEqual(a.tick(c, 4.5, null, true, 40000 + I.HOLD_MS), null, 'over by more than 1 °C: gone');
  assert.strictEqual(a.tick(c, 0, null, false, 60000), null, 'engine off: nothing'); }
// cold tyres: until warm, then not again in the drive
{ const c = settings({ hudIceCold: 'on' }), a = new I.IceAlert(), t = (n) => ({ FL: n, FR: n, RL: n, RR: n });
  a.tick(c, 10, t(8), true, 0); assert.deepStrictEqual(a.tick(c, 10, t(8), true, I.HOLD_MS), { ice: null, cold: 8, iceLimit: 3, coldLimit: 15 });
  a.tick(c, 10, t(15), true, 10000); assert.strictEqual(a.tick(c, 10, t(15), true, 10000 + I.HOLD_MS), null, 'warm: gone');
  a.tick(c, 10, t(12), true, 20000); assert.strictEqual(a.tick(c, 10, t(12), true, 20000 + I.HOLD_MS), null, 'cooler again: not again this drive');
  a.tick(c, 10, t(12), false, 30000); a.tick(c, 10, t(12), false, 30000 + I.RESET_MS);
  a.tick(c, 10, t(12), true, 100000); assert(a.tick(c, 10, t(12), true, 100000 + I.HOLD_MS), 'a new drive: again'); }
// both; 10 s a drive
{ const c = settings({ hudIce: 'on', hudIceCold: 'on', hudIceShow: '10s' }), a = new I.IceAlert(), t = { FL: 8, FR: 8, RL: 8, RR: 8 };
  a.tick(c, 2, t, true, 0); assert.deepStrictEqual(a.tick(c, 2, t, true, I.HOLD_MS), { ice: 2, cold: 8, iceLimit: 3, coldLimit: 15 }, 'both in one');
  assert(a.tick(c, 2, t, true, I.HOLD_MS + I.SHOW_MS - 1)); assert.strictEqual(a.tick(c, 2, t, true, I.HOLD_MS + I.SHOW_MS), null, '10 s'); }
// its place, a HUD feature kept by favourites
{ const r = DC.iceRect(settings({})); assert(r.x >= DC.HUD_VIEW.x && r.x + r.w <= DC.HUD_VIEW.x + DC.HUD_VIEW.w && r.y >= DC.HUD_VIEW.y && r.y + r.h <= DC.HUD_VIEW.y + DC.HUD_VIEW.h, JSON.stringify(r));
  assert(DC.STRETCH.includes('hudIce')); }
// the worker
{ const src = fs.readFileSync(app + '/worker.js', 'utf8');
  assert(/iceNow = live && config\.appEnabled \? iceAlert\.tick\(config, auxNow && auxNow\.outside, auxNow && auxNow\.tyreTemp, driveOn, at, offDrive\) : null;/.test(src));
  assert(/tpms: tpmsNow, ice: iceNow, warm: warmNow, rest: restNow, battery: batteryNow, dpf: dpfNow \}/.test(src), '(1.6.8) in the danger alerts'); }
// the settings screens (with a built stage)
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config');
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  // the badge: each kind and both draw
  { const IB = require(js + '/ice-hud'); [{ ice: 2, cold: null, coldLimit: 15 }, { ice: null, cold: 8, coldLimit: 15 }, IB.SAMPLE].forEach((x) => { const cv = IB.drawSized(x, 270, 96); assert.strictEqual(cv.w, 270); }); }
  p.selectTab(0); assert.strictEqual(p.keys()[p.keys().indexOf('hudLamps') + 1], 'hudAlerts', 'Alerts after HUD lamps');
  p.activate(p.keys().indexOf('hudLamps')); ['hudWarm', 'hudTpms', 'hudDoorAlert', 'hudIce'].forEach((k) => assert(!p.keys().includes(k), k + ' not in HUD lamps')); p.back();
  p.activate(p.keys().indexOf('hudAlerts')); assert.deepStrictEqual(p.keys(), ['hudDanger', 'hudCarAlerts', 'hudDoorAlert', 'overlap']);
  p.activate(p.keys().indexOf('hudDanger')); assert.deepStrictEqual(p.keys(), ['hudCutin', 'hudVru', 'hudTpms', 'hudIce', 'hudWarm', 'hudRest', 'hudBattery']);
  p.focus = p.keys().indexOf('hudIce'); p.activate(); assert.strictEqual(p.open, 'ice');
  const tap = (id) => p.draw(new Canvas(1600, 520)).targets.find((t) => t.id === id).run();
  tap('ice-hudIce-2'); assert.deepStrictEqual([v.hudIce, v.hudIceTemp], ['on', 2]); tap('ice-hudIce-off'); assert.strictEqual(v.hudIce, 'off');
  tap('ice-hudIceCold-20'); assert.deepStrictEqual([v.hudIceCold, v.hudIceColdTemp], ['on', 20]); tap('ice-hudIceShow-10s'); assert.strictEqual(v.hudIceShow, '10s');
  tap('ice-place'); assert.strictEqual(p.open, 'layout'); assert(p.selectedLayoutParts().some((x) => x.key === 'Danger')); p.back(); assert.strictEqual(p.open, 'ice');
  p.back(); assert.strictEqual(p.open, null); assert.strictEqual(p.sub, 'hudDanger', 'back to Danger alerts'); p.back(); assert.strictEqual(p.sub, 'hudAlerts', 'then Alerts'); assert.strictEqual(p.keys()[p.focus], 'hudDanger'); p.back(); assert.strictEqual(p.sub, null);
}
console.log('ice: ok');
