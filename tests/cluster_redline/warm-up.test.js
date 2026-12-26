'use strict';
// 1.6.6 (the user): engine warm-up on the HUD, off by default. While the oil is under the warm temperature a badge, and
// the rev bar's red zone and shift lights from the rpm advised; warm once, it stays warm for the drive; the engine off
// for a minute starts a new one. The oil temperature asked for only while it is on.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const W = require(app + '/warm-hud'), DC = require(app + '/display-config'), { settings } = require(app + '/policy'), { demand } = require(app + '/data-demand');
// settings: off, 80 °C, 3500 rpm; anything else back to those
{ const c = settings({}); assert.strictEqual(c.hudWarm, 'off'); assert.strictEqual(c.hudWarmOil, 80); assert.strictEqual(c.hudWarmRpm, 3500);
  const x = settings({ hudWarm: 'x', hudWarmOil: 75, hudWarmRpm: 3200 }); assert.deepStrictEqual([x.hudWarm, x.hudWarmOil, x.hudWarmRpm], ['off', 80, 3500]);
  const y = settings({ hudWarm: 'on', hudWarmOil: 90, hudWarmRpm: 0 }); assert.deepStrictEqual([y.hudWarm, y.hudWarmOil, y.hudWarmRpm], ['on', 90, 0]); }
// the oil temperature read only while it is on
{ const has = (c) => demand(settings(Object.assign({ appEnabled: true, hudDesign: 'rl-standard', hudAuxConfig: JSON.stringify({ mode: 'off', items: [] }) }, c)), null).aux.has('oil');
  assert(!has({}), 'off: not read for it'); assert(has({ hudWarm: 'on' }), 'on: read'); }
// the state
{ const on = settings({ hudWarm: 'on' }), w = new W.WarmUp();
  assert.strictEqual(w.tick(settings({}), 40, true, 0), null, 'off: nothing');
  assert.deepStrictEqual(w.tick(on, 41.6, true, 0), { oil: 42, target: 80, rpm: 3500 });
  assert.strictEqual(w.tick(on, null, true, 10), null, 'no value: nothing');
  assert.strictEqual(w.tick(on, 80, true, 20), null, 'warm');
  assert.strictEqual(w.tick(on, 76, true, 30), null, 'a dip in the same drive: still warm');
  w.tick(on, 76, false, 40); assert.strictEqual(w.tick(on, 76, true, 40 + 30000), null, 'off for 30 s: the same drive');
  w.tick(on, 50, false, 50000); w.tick(on, 50, false, 50000 + W.RESET_MS); assert.deepStrictEqual(w.tick(on, 50, true, 50000 + W.RESET_MS + 10), { oil: 50, target: 80, rpm: 3500 }, 'off a minute: a new drive');
  const hot = new W.WarmUp(); assert.strictEqual(hot.tick(on, 85, true, 0), null, 'already warm at the start: no badge'); }
// (1.7.2) 10 s only: the badge goes 10 s after it first showed, the red zone stays; again on a new drive
{ const c = settings({ hudWarm: 'on', hudWarmShow: '10s' }), w = new W.WarmUp(), v = { oil: 40, target: 80, rpm: 3500 }; assert.strictEqual(settings({}).hudWarmShow, '10s');
  assert.deepStrictEqual(w.tick(c, 40, true, 0), v); assert.deepStrictEqual(w.tick(c, 40, true, 30000), v, 'not shown yet (under a danger alert): not counted'); w.seen(30000); w.seen(35000); assert.deepStrictEqual(w.tick(c, 40, true, 39900), v);
  const d = w.tick(c, 40, true, 40000); assert.strictEqual(d.done, true); assert.strictEqual(W.warmView(c, d).redlineRpm, 3500); assert(!w.tick(settings({ hudWarm: 'on', hudWarmShow: 'always' }), 40, true, 40100).done, 'until warm: stays');
  w.tick(c, 40, false, 50000); w.tick(c, 40, false, 50000 + W.RESET_MS); assert(!w.tick(c, 40, true, 60001 + W.RESET_MS).done, 'a new drive'); }
// the red zone and the shift point at the rpm advised, the same object while nothing changes
{ const c = settings({ hudWarm: 'on' }), v = W.warmView(c, { oil: 40, target: 80, rpm: 3500 });
  assert.deepStrictEqual([v.shiftRpm, v.redlineRpm, v.shiftCap, v.maxRpm], [3500, 3500, 3500, c.maxRpm]);
  assert.strictEqual(W.warmView(c, { oil: 41, target: 80, rpm: 3500 }), v, 'cached');
  assert.strictEqual(W.warmView(c, null), c, 'warm: as set'); assert.strictEqual(W.warmView(c, { oil: 40, target: 80, rpm: 0 }), c, 'As always');
  const { shiftSpec } = require(app + '/shift-alert'); assert.strictEqual(shiftSpec(v, 'S3').shift, 3500); assert(shiftSpec(v, 'S3').red < 3500); }
// its place: inside what the HUD shows, a HUD feature of its own (kept out of BC pages' layouts)
{ const r = DC.warmRect(settings({})); assert(r.x >= DC.HUD_VIEW.x && r.x + r.w <= DC.HUD_VIEW.x + DC.HUD_VIEW.w && r.y >= DC.HUD_VIEW.y && r.y + r.h <= DC.HUD_VIEW.y + DC.HUD_VIEW.h, JSON.stringify(r));
  assert.deepStrictEqual(DC.WARM_PARTS.map((p) => p.key), ['Warm']); assert(DC.STRETCH.includes('hudWarm')); }
// the worker: the state, the view handed to the screens, the badge, the status
{ const src = fs.readFileSync(app + '/worker.js', 'utf8');
  assert(/warmNow = live && config\.appEnabled \? warmUp\.tick\(config, auxNow && auxNow\.oil, engineOn, at\) : null;/.test(src));
  assert(/controller\.tick\(at, WARM\.warmView\(config, warmNow\)\)/.test(src));
  assert(/warmOverlay\.tick\(warmNow && !accOver\(D\.warmRect\(config\)\) && !\(dangerShown && D\.overlaps\(D\.warmRect\(config\), D\.dangerRect\(config\)\)\)/.test(src)); assert(/warmOverlay\.close\(\)/.test(src)); }
// overlay (stub drawing: the kit canvas is not loaded on the host)
{ const Module = require('module'), orig = Module._load;
  Module._load = function (r) { if (r === './kit/canvas') { class C { constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); } clear() {} roundRect() {} strokeRoundRect() {} circle() {} text() {} } return { Canvas: C }; } return orig.apply(this, arguments); };
  const layers = new Map(); let n = 0, up = 0; const client = { image(o) { layers.set(++n, Object.assign({}, o)); return n; }, pixels() { up++; }, set(r, o) { Object.assign(layers.get(r), o); }, drop(r) { layers.delete(r); } };
  const on = settings({ hudWarm: 'on' }), ov = new W.WarmOverlay(client);
  ov.tick(null, on, false); assert.strictEqual(layers.size, 0, 'warm: nothing');
  ov.tick({ oil: 42, target: 80, rpm: 3500 }, on, false); const l = layers.get(1); assert(l.target === 'hud' && l.klass === 'overlay' && l.visible); assert.strictEqual(up, 1);
  ov.tick({ oil: 42, target: 80, rpm: 3500 }, on, false); assert.strictEqual(up, 1, 'the same degree: no pixels');
  ov.tick({ oil: 43, target: 80, rpm: 3500 }, on, false); assert.strictEqual(up, 2, 'a degree more: drawn again');
  ov.tick({ oil: 43, target: 80, rpm: 3500 }, settings({ hudWarm: 'on', hudWarmHidden: true }), false); assert.strictEqual(l.visible, false, 'hidden in Position / size');
  ov.tick(null, settings({}), true); assert.strictEqual(l.visible, true, 'the Position / size preview');
  Module._load = orig; }
// the settings screen (with a built stage)
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config');
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  p.selectTab(0); p.activate(p.keys().indexOf('hudAlerts')); assert(!p.keys().includes('hudWarm')); p.activate(p.keys().indexOf('hudDanger')); assert(p.keys().includes('hudWarm'), 'in Danger alerts (1.7.2)');
  // nine rows: all above Back
  { const cv = p.draw(new Canvas(1600, 520)), rows = cv.targets.filter((t) => p.keys().includes(t.id)); assert.strictEqual(rows.length, p.keys().length); assert(rows.every((t) => t.y + t.h <= 448), 'above Back'); }
  p.focus = p.keys().indexOf('hudWarm'); p.activate(); assert.strictEqual(p.open, 'warm');
  const scr = () => p.draw(new Canvas(1600, 520)).targets, tap = (id) => scr().find((t) => t.id === id).run();
  tap('warm-hudWarm-on'); assert.strictEqual(v.hudWarm, 'on'); tap('warm-hudWarmOil-90'); assert.strictEqual(v.hudWarmOil, 90); tap('warm-hudWarmRpm-0'); assert.strictEqual(v.hudWarmRpm, 0); tap('warm-hudWarmShow-10s'); assert.strictEqual(p.config().hudWarmShow, '10s'); tap('warm-hudWarmShow-always'); assert.strictEqual(p.config().hudWarmShow, 'always');
  tap('warm-place'); assert.strictEqual(p.open, 'layout'); assert(p.selectedLayoutParts().some((x) => x.key === 'Warm')); p.back(); assert.strictEqual(p.open, 'warm', 'back to the warm-up screen');
}
console.log('warm-up: ok');
