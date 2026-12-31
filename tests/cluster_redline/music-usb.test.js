'use strict';
// 1.6.12 / helper 0.14.14 (another user: the music from the USB inside the centre box not shown): Basic → HUD lamps → Music →
// Centre-box USB off (default) / on; the app sends {usbMore} to the helper only while the music is on.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const { settings } = require(app + '/policy');
assert.strictEqual(settings({}).musicUsbMore, 'off'); assert.strictEqual(settings({ musicUsbMore: 'on' }).musicUsbMore, 'on'); assert.strictEqual(settings({ musicUsbMore: 'x' }).musicUsbMore, 'off');
assert(/cmd\.usbMore = !!\(musicOn && config\.musicUsbMore === 'on'\)/.test(fs.readFileSync(app + '/worker.js', 'utf8')), 'sent with the music only');
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), { Canvas } = require(js + '/kit/canvas');
  const { SettingsPage } = require(js + '/settings-ui'), D = require(js + '/display-config');
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  const targets = () => p.draw(new Canvas(1600, 520), '', {}).targets, tap = (id) => { const t = targets().find((x) => x.id === id); assert(t, id); t.run(); };
  p.selectTab(0); p.activate(p.keys().indexOf('hudLamps')); p.activate(p.keys().indexOf('hudMusic')); assert.strictEqual(p.open, 'music');
  assert.strictEqual(p.configNow().musicUsbMore, 'off');
  tap('go-musicUsbMore'); assert.deepStrictEqual([p.sub, p.keys()[p.focus]], ['cgSound', 'musicUsbMore'], '(1.7.74) in Car settings'); p.activate(); assert.strictEqual(p.choice, 1, 'on what is set');
  p.choose(0); assert.strictEqual(v.musicUsbMore, 'on'); assert.strictEqual(p.configNow().musicUsbMore, 'on', 'read back');
  targets().forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id));
  p.choose(1); assert.strictEqual(v.musicUsbMore, 'off');
}
console.log('music-usb: ok');
