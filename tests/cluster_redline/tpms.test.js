'use strict';
// 1.6.7 (the user): a tyre pressure alert on the HUD, off by default; psi / bar / kPa (psi by default), the alert under
// 34 psi by default. A tyre under the limit for HOLD_MS shows a badge; always or 10 s a drive. The TPMS pressures asked
// for only while it is on.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const T = require(app + '/tpms-hud'), DC = require(app + '/display-config'), { settings } = require(app + '/policy'), { demand } = require(app + '/data-demand');
// settings
{ const c = settings({}); assert.deepStrictEqual([c.hudTpms, c.hudTpmsUnit, c.hudTpmsLow, c.hudTpmsShow], ['off', 'psi', 34, '10s']);
  assert.strictEqual(settings({ hudTpmsUnit: 'bar', hudTpmsLow: 34 }).hudTpmsLow, 2.3, 'a limit not of the unit: its default');
  assert.strictEqual(settings({ hudTpmsUnit: 'kpa', hudTpmsLow: 220 }).hudTpmsLow, 220); assert.strictEqual(settings({ hudTpmsUnit: 'x' }).hudTpmsUnit, 'psi');
  assert.strictEqual(DC.tpmsLowIn('bar', 34, 'psi'), 2.3); assert.strictEqual(DC.tpmsLowIn('kpa', 34, 'psi'), 230); assert.strictEqual(DC.tpmsLowIn('psi', 220, 'kpa'), 32); }
// units
assert.strictEqual(T.shown(2.3, 'psi'), '33'); assert.strictEqual(T.shown(2.3, 'bar'), '2.3'); assert.strictEqual(T.shown(2.3, 'kpa'), '230');
// (1.7.21, a cafe report: 493 psi) the car sends the pressures in its own unit: the same tyres in each show the same
{ const { AuxInfo, SOURCES } = require(app + '/aux-info'), src = SOURCES.find((s) => s.field === 'statusTyrePressure'), B = require(app + '/briefing');
  const read = (raw) => { const a = new AuxInfo(), v = {}; ['FL', 'FR', 'RL', 'RR'].forEach((c, i) => { v['actualValuePressureTyre' + c + 'H'] = raw[i]; }); a.sample(src, v, 1000); return a.read(1000).tyrePressure; };
  const all = (raw, u) => { const p = read(raw); return ['FL', 'FR', 'RL', 'RR'].map((c) => p[c] === null ? null : T.shown(p[c], u)); };
  assert.deepStrictEqual(all([340, 345, 360, 365], 'psi'), ['34', '35', '36', '37'], 'a car in psi'); assert.deepStrictEqual(all([340, 345, 360, 365], 'bar'), ['2.3', '2.4', '2.5', '2.5']);
  assert.deepStrictEqual(all([23, 24, 25, 25], 'psi'), ['33', '35', '36', '36'], 'a car in bar'); assert.deepStrictEqual(all([23, 24, 25, 25], 'bar'), ['2.3', '2.4', '2.5', '2.5']);
  assert.deepStrictEqual(all([2300, 2400, 2500, 2500], 'psi'), ['33', '35', '36', '36'], 'a car in kPa'); assert.deepStrictEqual(all([2300, 2400, 2500, 2500], 'kpa'), ['230', '240', '250', '250']);
  assert.deepStrictEqual(all([50, 340, 340, 65535], 'psi'), ['5', '34', '34', null], 'a flat tyre in the unit of the others');
  const cfg = settings({ hudTpms: 'on' }), item = B.of({ tyrePressure: read([340, 345, 360, 365]) }, cfg).items[0]; assert.deepStrictEqual([item.value, item.unit, item.tone], ['34', 'psi', 'text'], 'the briefing');
  const a = new T.TpmsAlert(), p = read([310, 345, 360, 365]); a.tick(cfg, p, true, 0); const low = a.tick(cfg, p, true, T.HOLD_MS); assert.deepStrictEqual([low.low, T.shown(low.bar, 'psi')], [['FL'], '31'], 'the alert, its number not rounded to 0.1 bar'); }
// read only while on
{ const has = (c) => demand(settings(Object.assign({ appEnabled: true, hudDesign: 'rl-standard', hudAuxConfig: JSON.stringify({ mode: 'off', items: [] }) }, c)), null).aux.has('tyres');
  assert(!has({}), 'off: not read'); assert(has({ hudTpms: 'on' }), 'on: read'); }
// the alert
{ const on = settings({ hudTpms: 'on' }), ok = { FL: 2.4, FR: 2.4, RL: 2.5, RR: 2.5 }, low = Object.assign({}, ok, { FL: 2.3, RR: 2.1 }), a = new T.TpmsAlert();
  assert.strictEqual(a.tick(settings({}), low, true, 0), null, 'off: nothing');
  assert.strictEqual(a.tick(on, ok, true, 0), null, 'all at 34 psi or more');
  assert.strictEqual(a.tick(on, low, true, 1000), null, 'not yet held');
  assert.deepStrictEqual(a.tick(on, low, true, 1000 + T.HOLD_MS), { low: ['FL', 'RR'], tyre: 'RR', bar: 2.1, unit: 'psi', limit: 34 }, 'held: the lowest named');
  assert(a.tick(on, ok, true, 7000), 'back up a moment: still shown');
  assert.strictEqual(a.tick(on, ok, true, 7000 + T.HOLD_MS), null, 'back up and held: gone');
  assert.strictEqual(a.tick(on, null, true, 20000), null, 'no values: nothing');
  assert.strictEqual(a.tick(on, { FL: 0, FR: null, RL: 2.5, RR: 2.5 }, true, 21000), null, 'a tyre with no value is not low'); }
{ const c = settings({ hudTpms: 'on', hudTpmsShow: '10s' }), low = { FL: 2.0, FR: 2.4, RL: 2.5, RR: 2.5 }, a = new T.TpmsAlert();
  a.tick(c, low, true, 0); assert(a.tick(c, low, true, T.HOLD_MS)); assert(a.tick(c, low, true, T.HOLD_MS + T.SHOW_MS - 1), '10 s');
  assert.strictEqual(a.tick(c, low, true, T.HOLD_MS + T.SHOW_MS), null, 'then gone for the drive');
  a.tick(c, low, false, 100000); a.tick(c, low, false, 100000 + T.RESET_MS); assert(a.tick(c, low, true, 100000 + T.RESET_MS + 10), 'a new drive: 10 s again'); }
{ const c = settings({ hudTpms: 'on', hudTpmsUnit: 'bar', hudTpmsLow: 2.2 }), a = new T.TpmsAlert(), p = { FL: 2.2, FR: 2.2, RL: 2.1, RR: 2.2 };
  a.tick(c, p, true, 0); assert.deepStrictEqual(a.tick(c, p, true, T.HOLD_MS).low, ['RL'], 'bar: under 2.2, not at it'); }
// its place: inside what the HUD shows; a HUD feature kept by favourites
{ const r = DC.tpmsRect(settings({})); assert(r.x >= DC.HUD_VIEW.x && r.x + r.w <= DC.HUD_VIEW.x + DC.HUD_VIEW.w && r.y >= DC.HUD_VIEW.y && r.y + r.h <= DC.HUD_VIEW.y + DC.HUD_VIEW.h, JSON.stringify(r));
  assert(DC.STRETCH.includes('hudTpms')); }
// the worker: the alert, the badge, the warm-up badge giving way
{ const src = fs.readFileSync(app + '/worker.js', 'utf8');
  assert(/tpmsNow = live && config\.appEnabled \? tpmsAlert\.tick\(config, auxNow && auxNow\.tyrePressure, driveOn, at, offDrive\) : null;/.test(src));
  assert(/tpms: tpmsNow, ice: iceNow, warm: warmNow, rest: restNow, battery: batteryNow, dpf: dpfNow \}/.test(src), '(1.6.8) in the danger alerts'); }
// the settings screen (with a built stage)
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config');
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  p.selectTab(0); p.activate(p.keys().indexOf('hudAlerts')); p.activate(p.keys().indexOf('hudDanger')); assert(p.keys().includes('hudTpms'), 'in Alerts → Danger alerts (1.6.8)');
  { const cv = p.draw(new Canvas(1600, 520)), rows = cv.targets.filter((t) => p.keys().includes(t.id)); assert.strictEqual(rows.length, 7); assert(rows.every((t) => t.y + t.h <= 448), 'the rows above Back'); }
  p.focus = p.keys().indexOf('hudTpms'); p.activate(); assert.strictEqual(p.open, 'tpms');
  const tap = (id) => p.draw(new Canvas(1600, 520)).targets.find((t) => t.id === id).run();
  tap('tpms-hudTpms-on'); assert.strictEqual(v.hudTpms, 'on');
  tap('tpms-hudTpmsUnit-bar'); assert.deepStrictEqual([v.hudTpmsUnit, v.hudTpmsLow], ['bar', 2.3], 'the limit kept in the new unit');
  tap('tpms-hudTpmsLow-2.1'); assert.strictEqual(v.hudTpmsLow, 2.1); tap('tpms-hudTpmsShow-10s'); assert.strictEqual(v.hudTpmsShow, '10s');
  tap('tpms-place'); assert.strictEqual(p.open, 'layout'); assert(p.selectedLayoutParts().some((x) => x.key === 'Danger')); p.back(); assert.strictEqual(p.open, 'tpms');
}
console.log('tpms: ok');
