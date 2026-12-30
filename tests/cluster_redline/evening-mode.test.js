'use strict';
// app 1.6.29 (the user): Basic settings -> Evening mode: off (default) / B / RB / GB. From 40 min before sunset the
// bright parts of the HUD and the cluster get blue, red and blue, or green and blue added (half at sunset, in full at
// night), black and red left as they are; worked out once a minute, sent with the frame (the whole frame once at a new
// level), the cluster's Music cover left as it is.
const assert = require('assert'), fs = require('fs'), path = require('path'), { EventEmitter } = require('events');
const app = path.join(__dirname, '../../apps/cluster_redline');
const E = require(app + '/evening'), { settings } = require(app + '/policy');
const kst = (s) => Date.parse(s + '+09:00'), hm = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
// the sun over Seoul: 20 Dec 07:43 / 17:17, 21 Jun 05:11 / 19:57 (KASI), within 3 minutes
{ const s = E.sunTimes(kst('2026-12-20T12:00:00'), E.SEOUL.lat, E.SEOUL.lon), j = E.sunTimes(kst('2026-06-21T12:00:00'), E.SEOUL.lat, E.SEOUL.lon);
  const near = (ms, want) => { const [h, m] = want.split(':').map(Number), got = hm(ms).split(':').map(Number); return Math.abs(got[0] * 60 + got[1] - h * 60 - m) <= 3; };
  assert(near(s.rise, '07:43') && near(s.set, '17:17'), 'December: ' + hm(s.rise) + ' / ' + hm(s.set));
  assert(near(j.rise, '05:11') && near(j.set, '19:57'), 'June: ' + hm(j.rise) + ' / ' + hm(j.set)); }
// day / sunset (from 40 min before, half) / night (from 30 min after, full) / day again at sunrise, each over 10 min
{ const L = (t) => E.levelAt(kst('2026-12-20T' + t + ':00'), E.SEOUL.lat, E.SEOUL.lon);
  assert.strictEqual(L('12:00'), 0); assert.strictEqual(L('16:30'), 0); assert.strictEqual(L('16:50'), 0.5); assert.strictEqual(L('17:40'), 0.5);
  assert(L('16:42') > 0 && L('16:42') < 0.5, 'into sunset over 10 min'); assert(L('17:52') > 0.5 && L('17:52') < 1, 'into the night over 10 min');
  assert.strictEqual(L('18:00'), 1); assert.strictEqual(L('23:30'), 1); assert.strictEqual(L('03:00'), 1); assert.strictEqual(L('08:00'), 0); }
// the setting: off unless one of the three
assert.strictEqual(settings({}).eveningMode, 'off'); ['b', 'rb', 'gb', 'glow'].forEach((m) => assert.strictEqual(settings({ eveningMode: m }).eveningMode, m)); assert.strictEqual(settings({ eveningMode: 'x' }).eveningMode, 'off');
// once a minute; off / day: nothing
E.reset();
assert.strictEqual(E.update(kst('2026-12-20T22:00:00'), 'off').add, null);
{ const s = E.update(kst('2026-12-20T22:00:00'), 'rb'); assert.deepStrictEqual(s.add, [0.5, 0, 0.6]); assert.strictEqual(s.key, 'rb:1');
  assert.strictEqual(E.update(kst('2026-12-20T22:00:30'), 'rb'), s, 'the same minute: not worked out again');
  assert.deepStrictEqual(E.update(kst('2026-12-20T17:00:00'), 'gb').add, [0, 0.25, 0.3], 'sunset: half');
  assert.strictEqual(E.update(kst('2026-12-20T12:00:00'), 'b').add, null, 'day: nothing'); }
// the car's position when the helper gives one: Busan's sunset is about 10 min from Seoul's; a place outside Korea is not taken
{ E.reset(); E.position(35.18, 129.08); const busan = E.update(kst('2026-12-20T16:41:00'), 'rb').level; E.reset(); const seoul = E.update(kst('2026-12-20T16:41:00'), 'rb').level;
  assert.notStrictEqual(busan, seoul, 'the position changes the time'); E.reset(); E.position(51.5, -0.1); assert.strictEqual(E.update(kst('2026-12-20T16:41:00'), 'rb').level, seoul, 'outside Korea: Seoul'); E.reset(); }
// the pixels: brightness-proportional, black and red kept, nothing changed with nothing to add, a copy
{ const px = Buffer.from([0, 80, 255, 255, 255, 255, 255, 255, 0, 0, 0, 0, 230, 30, 20, 255, 120, 120, 120, 128]);
  const t = E.tint(px, [0.5, 0, 0.6]);
  assert.notStrictEqual(t, px); assert.deepStrictEqual([...px.slice(0, 4)], [0, 80, 255, 255], 'the source untouched');
  assert.deepStrictEqual([...t.slice(0, 4)], [127, 80, 255, 255], 'blue: red added by its brightness');
  assert.deepStrictEqual([...t.slice(4, 8)], [255, 255, 255, 255], 'white stays white');
  assert.deepStrictEqual([...t.slice(8, 12)], [0, 0, 0, 0], 'black / see-through kept');
  assert.deepStrictEqual([...t.slice(12, 16)], [230, 30, 20, 255], 'red kept');
  assert.deepStrictEqual([...t.slice(16, 20)], [180, 120, 192, 128], 'grey: alpha kept');
  assert.strictEqual(E.tint(px, null), px); assert.strictEqual(E.tint(px, [0, 0, 0]), px); }
// (1.6.31) Sunset -> warm white ('glow'): the colour changes; orange from the sunset step, warm white at night
{ E.reset();
  const day = E.update(kst('2026-12-20T12:00:00'), 'glow'); assert.strictEqual(day.add, null, 'day: nothing');
  const dusk = E.update(kst('2026-12-20T17:00:00'), 'glow').add; assert.deepStrictEqual(dusk, { mode: 'glow', k: 1, w: 0 }, 'sunset: orange in full');
  const night = E.update(kst('2026-12-20T22:00:00'), 'glow').add; assert.deepStrictEqual(night, { mode: 'glow', k: 1, w: 1 }, 'night: warm white');
  const between = E.update(kst('2026-12-20T17:52:00'), 'glow').add; assert(between.k === 1 && between.w > 0 && between.w < 1, 'orange to warm white over 10 min');
  const px = Buffer.from([0, 80, 255, 255, 255, 255, 255, 255, 0, 0, 0, 0, 230, 30, 20, 255, 60, 200, 255, 255]);
  const o = E.tint(px, dusk), w = E.tint(px, night), hue = (b, i) => { const r = b[i], g = b[i + 1], bl = b[i + 2]; return r >= g && g >= bl; };
  assert.deepStrictEqual([...px.slice(0, 4)], [0, 80, 255, 255], 'the source untouched');
  assert(hue(o, 0) && o[0] === 255 && o[2] < 40, 'blue turns orange, as bright: ' + [...o.slice(0, 3)]);
  assert.deepStrictEqual([...o.slice(4, 8)], [255, 230, 204, 255], 'white a little cream');
  assert.deepStrictEqual([...o.slice(8, 12)], [0, 0, 0, 0], 'black / see-through kept');
  assert.deepStrictEqual([...o.slice(12, 16)], [230, 30, 20, 255], 'red kept');
  assert(hue(w, 0) && w[0] === 255 && w[2] > 150 && w[1] > 200, 'blue turns a pale warm white: ' + [...w.slice(0, 3)]);
  assert(hue(o, 16) && hue(w, 16), 'cyan too');
  assert.strictEqual(Buffer.compare(E.tint(px, dusk), o), 0, 'the same again (kept colours)');
  E.reset(); }
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), EV = require(js + '/evening');
  const P = require(js + '/policy'), HUD = require(js + '/hud-compose'), CLUSTER = require(js + '/draw'), { Controller } = require(js + '/controller'), MD = require(js + '/music-draw');
  // the controller: what reaches the display is the frame with the colour; a new level sends it all again; off, as drawn
  const screens = {}; let sends = [];
  class Client extends EventEmitter { constructor() { super(); this.ready = true; this.targets = 'map:1088x480,hud:800x480'; this.n = 0; }
    image(o) { const id = ++this.n; screens[id] = { w: o.iw, h: o.ih, d: Buffer.alloc(o.iw * o.ih * 4) }; return id; }
    pixels(ref, rects, px) { sends.push(rects ? rects.reduce((a, r) => a + r.w * r.h, 0) : -1); const s = screens[ref]; if (!rects) { px.copy(s.d); return; } let o = 0; for (const r of rects) for (let y = r.y; y < r.y + r.h; y++) { px.copy(s.d, (y * s.w + r.x) * 4, o, o + r.w * 4); o += r.w * 4; } }
    showWhenSent() {} set() {} drop() {} close() {} }
  const c = new Client(), out = new Controller(c, CLUSTER, HUD, { liveLayout: true }); out.gear = 'D3'; out.aux = { boost: 0.4, oil: 92 };
  const cfg = (d) => P.settings({ displayTarget: 'map', displayMode: 'all', clusterDesign: d, allClusterOutput: 'redline', sportClusterOutput: 'redline' });
  let t = 1000; const run = (d, n) => { for (let i = 0; i < n; i++) { t += 50; out.policy.modeSample(1, t - 1000); out.policy.rpmSample(2500 + i * 10, t); out.aux.music = d === 'rl-music' ? MD.sample() : null; out.tick(t, cfg(d)); } };
  const surface = () => { const f = out.renderCache.surface; return Buffer.from(f.d.buffer, f.d.byteOffset, f.d.length); };
  EV.reset(); run('own', 40); const s = screens[out.ref]; assert(s, 'a layer');
  assert.strictEqual(Buffer.compare(s.d, surface()), 0, 'off: as drawn');
  EV.update(kst('2026-12-20T22:00:00'), 'rb'); sends = []; run('own', 200);
  assert(sends.some((n) => n === 1088 * 480), 'a new level: the whole frame once (' + sends.join(',') + ')');
  run('own', 20); const night = EV.tint(surface(), [0.5, 0, 0.6]);
  assert.strictEqual(Buffer.compare(s.d, night), 0, 'night: the display is the frame with RB added');
  { let lit = 0, changed = 0; for (let i = 0; i < night.length; i += 4) if (surface()[i + 3] && surface()[i + 2] > 120) { lit++; if (s.d[i] > surface()[i]) changed++; } assert(lit > 50 && changed > lit / 2, 'blue parts got red: ' + changed + ' / ' + lit); }
  sends = []; run('own', 40); assert(!sends.some((n) => n === 1088 * 480), 'the same level: only what changed');
  // the cluster's Music: the cover as it is, then the layout with the colour again
  run('rl-music', 200); { const f = CLUSTER.draw(Object.assign({ config: cfg('rl-music'), aux: { music: MD.sample() } })); assert(f.noTint, 'the cover marked'); }
  run('own', 200); assert.strictEqual(Buffer.compare(s.d, EV.tint(surface(), [0.5, 0, 0.6])), 0, 'after the Music cover: the layout with the colour');
  EV.update(kst('2026-12-21T12:00:00'), 'rb'); run('own', 200); assert.strictEqual(Buffer.compare(s.d, surface()), 0, 'day: as drawn again');
  EV.reset();
  // the music line and the goodbye: their picture with the colour, sent again at a new level
  { const MO = require(js + '/music-overlay'), got = []; const cl = { image: () => 1, pixels: (r, x, px) => got.push(px), set() {}, drop() {} }, o = new MO.MusicOverlay(cl), conf = Object.assign(P.settings({ hudMusic: 'on' })), v = MD.sample();
    o.tick(v, conf, null, 0); EV.update(kst('2026-12-20T22:00:00'), 'gb'); o.tick(v, conf, null, 1); o.tick(v, conf, null, 2);
    assert.strictEqual(got.length, 2, 'sent again once at the new level'); assert.notStrictEqual(Buffer.compare(got[0], got[1]), 0, 'with the colour'); EV.reset(); }
  // the screen: Basic settings -> Evening mode, the five choices, read back
  const { Canvas } = require(js + '/kit/canvas'), { SettingsPage } = require(js + '/settings-ui'), D = require(js + '/display-config');
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((x) => { v[x.key] = x.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  const tap = (id) => { const tg = p.draw(new Canvas(1600, 520), '', {}).targets.find((x) => x.id === id); assert(tg, id); tg.run(); };
  p.selectTab(0); assert(!p.keys().includes('evening'), '(1.7.43, the user) not on Basic'); p.activate(p.keys().indexOf('hudLamps')); const at = p.keys().indexOf('evening'); assert(at >= 0, 'in HUD lamps');
  p.activate(at); assert.strictEqual(p.open, 'evening');
  ['b', 'rb', 'gb', 'glow', 'off'].forEach((m) => { tap('evening-' + m); assert.strictEqual(v.eveningMode, m); assert.strictEqual(p.configNow().eveningMode, m); });
  p.back(); assert.deepStrictEqual([p.open, p.sub, p.keys()[p.focus]], [null, 'hudLamps', 'evening'], 'Back to HUD lamps'); p.activate(at);
  { const tg = p.draw(new Canvas(1600, 520), '', {}).targets; tg.forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id)); }
  { const cv = new Canvas(1600, 520); p.draw(cv, '', {}); const px = (x, y) => { const i = (y * 1600 + x) * 4; return [cv.d[i], cv.d[i + 1], cv.d[i + 2]]; };
    const lit = (x0, y0, w, h) => { let n = 0, r = 0; for (let y = y0; y < y0 + h; y += 2) for (let x = x0; x < x0 + w; x += 2) { const q = px(x, y); if (q[0] + q[1] + q[2] > 120) { n++; r += q[0]; } } return { n, r: n ? r / n : 0 }; };
    const day = lit(160, 310, 249, 100), night = lit(160 + 688, 310, 249, 100);
    assert(day.n > 50 && night.n > 50, 'the HUD samples drawn'); assert(night.r > day.r + 30, 'night adds red (RB shown while off)');
    assert(lit(171, 414, 227, 100).n > 50, 'the cluster sample drawn'); }
  assert(!/hud-compose|require\('\.\/draw'\)\.draw/.test(fs.readFileSync(js + '/settings-ui.js', 'utf8')), 'no whole-screen painter in the settings screen');
}
console.log('evening-mode: ok');
