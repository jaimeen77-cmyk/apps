'use strict';
// 1.6.11 (the user): the alert badges' border and background, shown (default) or not. 1.7.12 (the user): chosen for the
// danger alerts (with the engine warm-up) and for the vehicle alerts each, under their own settings; until then as the one
// switch before said, which is the weather's now. The badges' keys change with it so they are drawn again.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const { settings } = require(app + '/policy'), BOX = require(app + '/badge-box');
{ const c = settings({}); assert.deepStrictEqual([c.hudBadgeBox, c.hudDangerBox, c.hudCarAlertBox], ['on', 'same', 'same']); assert.strictEqual(settings({ hudDangerBox: 'x' }).hudDangerBox, 'same'); }
const state = (o) => { BOX.set(settings(o)); return ['weather', 'danger', 'car'].map((k) => BOX.on(k)); };
assert.deepStrictEqual(state({}), [true, true, true]); assert.deepStrictEqual(state({ hudBadgeBox: 'off' }), [false, false, false], 'switched off before: stays so for all'); assert.deepStrictEqual(state({ hudDangerBox: 'off' }), [true, false, true]); assert.deepStrictEqual(state({ hudBadgeBox: 'off', hudCarAlertBox: 'on' }), [false, false, true]);
assert.deepStrictEqual(BOX.weather(settings({ hudBadgeBox: 'off', hudCarAlertBox: 'on' }), 'on'), { hudBadgeBox: 'on', hudDangerBox: 'off', hudCarAlertBox: 'on' }, 'the weather alone changes'); BOX.set({}); assert(BOX.on('danger'), 'unset: shown');
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), B = require(js + '/badge-box'), { Canvas } = require(js + '/kit/canvas');
  const { SettingsPage } = require(js + '/settings-ui'), D = require(js + '/display-config');
  const KIND = { 'weather-draw': 'hudBadgeBox', 'alert-draw': 'hudCarAlertBox' }, OTHER = { hudBadgeBox: 'hudCarAlertBox', hudCarAlertBox: 'hudDangerBox', hudDangerBox: 'hudCarAlertBox' };
  const draws = [['warm-hud', { oil: 62, target: 80, rpm: 3500 }], ['tpms-hud', { low: ['FL'], tyre: 'FL', bar: 2.1, unit: 'psi', limit: 34 }], ['ice-hud', { ice: 2, cold: null, coldLimit: 15 }], ['weather-draw', { kind: 'rain', intensity: 3, temp: 6, alert: false }], ['alert-draw', { camera: { limit: 60, m: 320 }, speed: 55 }]];
  // a corner pixel: the border's there with it, see-through without; the key differs
  const corner = (m, v) => { const c = require(js + '/' + m).drawSized(v, 270, 96); let a = 0; for (let i = 0; i < c.d.length; i += 4) if (c.d[i + 3] && c.d[i] + c.d[i + 1] + c.d[i + 2] > 40) a++; return a; };   // lit pixels (black is see-through on the HUD)
  draws.forEach(([m, v]) => { const M = require(js + '/' + m), key = KIND[m] || 'hudDangerBox';
    B.set({}); const k1 = M.key(v), on = corner(m, v); B.set({ [OTHER[key]]: 'off' }); assert.strictEqual(M.key(v), k1, m + ': not by the other one'); B.set({ [key]: 'off' }); const k2 = M.key(v), off = corner(m, v); B.set({});
    assert.notStrictEqual(k1, k2, m + ': the key changes'); assert(off > 0, m + ': still drawn');
    assert(on > off * 1.5, m + ': the box gone (' + on + ' / ' + off + ')'); });
  // the screen: under Alerts, shown / none, read back
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  const tap = (id) => { const t = p.draw(new Canvas(1600, 520), '', {}).targets.find((x) => x.id === id); assert(t, id); t.run(); };
  p.selectTab(0); p.activate(p.keys().indexOf('hudAlerts')); assert(!p.keys().includes('hudBadgeBox'), 'no row for all at once');
  [['hudDanger', 'danger', 'hudDangerBox'], ['hudCarAlerts', 'car', 'hudCarAlertBox']].forEach(([row, kind, key]) => { p.activate(p.keys().indexOf(row)); tap('box-' + kind); assert.strictEqual(p.configNow()[key], 'off'); assert(B.on(kind), 'the preview leaves the switch as it was');
    const t = p.draw(new Canvas(1600, 520), '', {}).targets; t.forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id)); tap('box-' + kind); assert.strictEqual(v[key], 'on'); p.back(); });
  // the weather: its style; the box again there does not bring back the others'
  v.hudBadgeBox = 'off'; v.hudDangerBox = v.hudCarAlertBox = 'same'; p.back(); p.activate(p.keys().indexOf('hudLamps')); p.activate(p.keys().indexOf('hudWeather')); tap('weatherstyle-box'); assert.deepStrictEqual([v.hudBadgeBox, v.hudWeatherStyle, v.hudDangerBox, v.hudCarAlertBox], ['on', 'box', 'off', 'off']);
}
console.log('badge-box: ok');
