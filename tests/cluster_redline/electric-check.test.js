'use strict';
// 1.6.93: the electric power's value check: off by default, only with the eDrive preset, read only while on, the values as
// sent with the largest of each; the settings screen's fifth row.
const assert = require('assert'), fs = require('fs'), path = require('path'), repo = path.join(__dirname, '../..');
if (!process.argv[2]) { console.error('needs the built package dir'); process.exit(1); }
const dir = path.join(path.resolve(process.argv[2]), 'source/javascript'), EC = require(dir + '/electric-check'), { settings } = require(dir + '/policy'), { demand } = require(dir + '/data-demand');
assert.strictEqual(settings({}).electricCheck, 'off'); assert.strictEqual(settings({ electricCheck: 'on' }).electricCheck, 'on'); assert.strictEqual(settings({ electricCheck: 1 }).electricCheck, 'off');
const F = EC.IFACE + '.' + EC.FIELD, asked = (o) => demand(settings(Object.assign({ appEnabled: true }, o)), null).fields.has(F);
assert(asked({ electricCheck: 'on', engineProfile: 'hybrid' })); assert(!asked({ electricCheck: 'on' }), 'petrol: not asked'); assert(asked({ engineProfile: 'hybrid' }), '1.6.113: for the rpm bar on electricity'); { const none = { allHudOutput: 'stock', allClusterOutput: 'stock', sportHudOutput: 'stock', sportClusterOutput: 'stock' }; assert(!asked(Object.assign({ engineProfile: 'hybrid' }, none)), 'no rpm shown and off: not asked'); assert(asked(Object.assign({ engineProfile: 'hybrid', electricCheck: 'on' }, none))); } assert(!asked({ electricCheck: 'on', engineProfile: 'hybrid', appEnabled: false }));
const sig = JSON.parse(fs.readFileSync(repo + '/apps/cluster_redline/app.json', 'utf8')).signals[EC.IFACE]; assert.deepStrictEqual(Object.keys(sig).filter((k) => k[0] !== '_'), [EC.FIELD]); assert(sig._optional && !/w/.test(sig[EC.FIELD]), 'read only, optional');
const c = new EC.ElectricCheck(), val = (d, r) => ({ displayActualValuePowerRelativeHybrid: [{ [EC.DRIVE]: d, [EC.RECUP]: r }] });
c.sample(val(9, 9)); assert.strictEqual(c.status().received, 0, 'off: nothing kept'); c.set(true);
[[3, 0], [12, 0], [0, 7], [5, 0]].forEach((x) => c.sample(val(x[0], x[1]))); c.lamps(false, 10, 10); c.lamps(true, 14, 13); c.lamps(false, 20, 19); c.lamps(true, 21, 20);
{ const s = c.status(); assert.deepStrictEqual([s.received, s.drive, s.driveMax, s.recup, s.recupMax, s.lampReads, s.lampGood], [4, 5, 12, 0, 7, 5, 4]); }
c.sample(val(15, 15)); { const s = c.status(); assert.deepStrictEqual([s.drive, s.driveMax, s.recupMax], [15, 12, 7], '1.6.113: 15 is no value, not the largest'); }
c.sample({ other: 1 }); assert.deepStrictEqual([c.drive, c.recup, c.driveMax, c.raw], [null, null, 12, '{"other":1}'], 'an unknown form: raw'); c.sample(null); c.sample('x'); { const loop = {}; loop.a = loop; c.sample(loop); }
// 1.7.18: the moment the power went away, kept though the car is parked after it, and the last values
{ const g = new EC.ElectricCheck(), feed = (l, kmh) => l.forEach((x) => g.sample(val(x[0], x[1]), kmh)), pick = () => { const q = g.status().gone; return [q.before, q.drive, q.recup, q.kmh]; }; g.set(true); assert.deepStrictEqual([g.status().recent, g.status().gone, g.status().goneCount], [[], null, 0]);
  feed([[3, 0], [15, 15]], 0); feed([[0, 5], [0, 2], [15, 0]], 60.4); assert.deepStrictEqual(pick(), [[[15, 15], [0, 5], [0, 2]], 15, 0, 60], 'charging, then no value: on the move before a parked one');
  feed([[9, 0], [12, 0], [14, 0], [14, 0], [15, 0]], 62); const first = pick(); assert.deepStrictEqual(first, [[[9, 0], [12, 0], [14, 0]], 15, 0, 62]);
  feed([[4, 0], [15, 15], [0, 0], [15, 15]], 0); assert.deepStrictEqual(pick(), first, 'parking does not write over it'); assert.strictEqual(g.status().goneCount, 5);
  for (let i = 1; i < 30; i++) g.sample(val(i % 2 ? 90 : 110, 0), 70); assert.deepStrictEqual(pick().slice(1), [110, 0, 70]); assert(g.status().recent.length <= 8); g.sample(val(8, 0)); g.sample(val(15, 0)); g.set(false); g.set(true); assert.strictEqual(g.status().gone, null); }
c.set(false); c.set(true); assert.strictEqual(c.status().received, 0, 'switched on afresh');
// the screen
const { SettingsPage } = require(dir + '/settings-ui'), { Canvas } = require(dir + '/kit/canvas'), spec = require(dir + '/kit/app-spec.json');
const page = (profile) => { const v = {}; spec.settings.forEach((x) => { v[x.key] = x.default; }); v.engineProfile = profile; const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, () => {}, 'test'); p.selectTab(0); p.focus = p.keys().indexOf('qrLogs'); p.activate();
  return { v, p, draw: (live) => { const cv = new Canvas(1600, 520), said = [], text = cv.text; cv.text = function (t) { said.push(String(t)); return text.apply(this, arguments); }; p.draw(cv, '', live || {}); cv.said = said; return cv; } }; };
assert(!page('petrol').draw().targets.some((t) => /^electric-/.test(t.id)), 'petrol: no such row');
assert(!page('petrol').draw().targets.concat(page('hybrid').draw().targets).some((t) => /^(phonecheck|navcap|navlog)-/.test(t.id)), '1.6.95, 1.7.70: the phone message check and the navigation log are gone');
{ const { v, p, draw } = page('hybrid'); const on = draw().targets.find((t) => t.id === 'electric-on'); (on.run || on.act)(); assert.strictEqual(v.electricCheck, 'on'); assert.strictEqual(p.config().electricCheck, 'on'); v.navShare = 'on';
  const share = { state: 'connected', listening: true, urls: [{ iface: 'wlan_bridge', url: 'http://192.168.1.1:18889/' }], sizes: {} }, x = { state: 'subscribed', received: 231, drive: 5, driveMax: 12, recup: 0, recupMax: 7, raw: '', lampReads: 90, lampGood: 88, blind: true, refused: false, battery: { kw: -123.4, volts: 356, amps: 346.6, motor: -124.1, reads: 99999, good: 99998 }, recent: [[14, 0], [15, 0], [4, 0], [0, 0]], gone: { before: [[9, 0], [12, 0], [14, 0]], drive: 15, recup: 0, kmh: 60 }, goneCount: 3 };
  const cv = draw({ navShare: share, electricCheck: x }), all = cv.said.join('\n'); assert(/12\)/.test(all) && /7\)/.test(all) && /231/.test(all) && /88 \/ 90/.test(all) && /9\/0 12\/0 14\/0 → 15\/0 · 60 km\/h/.test(all), all);
  const lines = p.electricLines(x); lines.concat(p.electricLines(Object.assign({}, x, { drive: 100, driveMax: 254, recup: 100, recupMax: 254, received: 99999, goneCount: 9999, gone: { before: Array(3).fill([100, 100]), drive: 254, recup: 254, kmh: 188 }, recent: Array(8).fill([254, 254]) }))).forEach((l) => assert(780 + cv.textWidth(l[0], 15, { literal: true }) <= 1195, 'left of the QR code: ' + l[0]));
  cv.targets.forEach((q) => assert(q.x + q.w <= 780 || q.x >= 1195 || q.y + q.h <= 232 || q.y >= 246 + (lines.length / 2 - 1) * 21 + 5, 'a button over the values: ' + q.id));
  const t = cv.targets.filter((q) => /^(probelog|qrlog|electric)-/.test(q.id)); assert(t.length >= 9);
  t.forEach((a, i) => { assert(a.y + a.h <= 520); t.slice(i + 1).forEach((b) => assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.id + ' over ' + b.id)); });
  [null, { state: 'not_installed', received: 0 }, { state: 'error', error: 'x', received: 0 }, { state: 'subscribed', received: 0, blind: false }, { state: 'subscribed', received: 2, drive: null, recup: null, raw: '{"a":1}', blind: true, refused: true }].forEach((s) => assert.strictEqual(p.electricLines(s)[0][0].length > 0, true));
  if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, cv.png()); }
console.log('PASS: electric power check (1.6.93): eDrive only, read only while on, the values and the largest, the screen');
process.exit(0);
