'use strict';
// 1.6.11 (the user): Basic → Alerts → Badge border and background: shown (default) / none, for the weather, danger
// alerts, engine warm-up and vehicle alert badges at once; their keys change with it so they are drawn again.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const { settings } = require(app + '/policy'), BOX = require(app + '/badge-box');
assert.strictEqual(settings({}).hudBadgeBox, 'on'); assert.strictEqual(settings({ hudBadgeBox: 'off' }).hudBadgeBox, 'off'); assert.strictEqual(settings({ hudBadgeBox: 'x' }).hudBadgeBox, 'on');
assert(BOX.on()); BOX.set('off'); assert(!BOX.on()); BOX.set('on'); assert(BOX.on()); BOX.set(undefined); assert(BOX.on(), 'unset: shown');
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), B = require(js + '/badge-box'), { Canvas } = require(js + '/kit/canvas');
  const { SettingsPage } = require(js + '/settings-ui'), D = require(js + '/display-config');
  const draws = [['warm-hud', { oil: 62, target: 80, rpm: 3500 }], ['tpms-hud', { low: ['FL'], tyre: 'FL', bar: 2.1, unit: 'psi', limit: 34 }], ['ice-hud', { ice: 2, cold: null, coldLimit: 15 }], ['weather-draw', { kind: 'rain', intensity: 3, temp: 6, alert: false }], ['alert-draw', { camera: { limit: 60, m: 320 }, speed: 55 }]];
  // a corner pixel: the border's there with it, see-through without; the key differs
  const corner = (m, v) => { const c = require(js + '/' + m).drawSized(v, 270, 96); let a = 0; for (let i = 0; i < c.d.length; i += 4) if (c.d[i + 3] && c.d[i] + c.d[i + 1] + c.d[i + 2] > 40) a++; return a; };   // lit pixels (black is see-through on the HUD)
  draws.forEach(([m, v]) => { const M = require(js + '/' + m);
    B.set('on'); const k1 = M.key(v), on = corner(m, v); B.set('off'); const k2 = M.key(v), off = corner(m, v); B.set('on');
    assert.notStrictEqual(k1, k2, m + ': the key changes'); assert(off > 0, m + ': still drawn');
    assert(on > off * 1.5, m + ': the box gone (' + on + ' / ' + off + ')'); });
  // the screen: under Alerts, shown / none, read back
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  const tap = (id) => { const t = p.draw(new Canvas(1600, 520), '', {}).targets.find((x) => x.id === id); assert(t, id); t.run(); };
  p.selectTab(0); p.activate(p.keys().indexOf('hudAlerts')); assert(p.keys().includes('hudBadgeBox'));
  p.activate(p.keys().indexOf('hudBadgeBox')); assert.strictEqual(p.open, 'badgeBox');
  tap('box-off'); assert.strictEqual(v.hudBadgeBox, 'off'); assert.strictEqual(p.configNow().hudBadgeBox, 'off'); assert(B.on(), 'the preview leaves the switch as it was');
  { const t = p.draw(new Canvas(1600, 520), '', {}).targets; t.forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id)); }
  tap('box-on'); assert.strictEqual(v.hudBadgeBox, 'on');
}
console.log('badge-box: ok');
