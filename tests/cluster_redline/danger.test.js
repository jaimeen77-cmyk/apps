'use strict';
// 1.6.8 (the user): Basic → Alerts → Danger alerts (tyre pressure, ice warning, rest, low battery) share one place and take
// turns every 2 s; the rest alert (off by default, 2 h, again every 30 min or once), the low battery (off by default, 60 %,
// checked once after the engine starts); their sounds in Alert sounds (off by default).
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const G = require(app + '/danger-hud'), DC = require(app + '/display-config'), { settings } = require(app + '/policy'), { demand } = require(app + '/data-demand'), { EVENTS } = require(app + '/sound-alerts');
const H = 3600000, M = 60000;
// settings
{ const c = settings({}); assert.deepStrictEqual([c.hudRest, c.hudRestHours, c.hudRestRepeat, c.hudBattery, c.hudBatteryLow], ['off', 2, '30m', 'off', 60]);
  assert.strictEqual(settings({ hudRestHours: 1.5 }).hudRestHours, 1.5); assert.strictEqual(settings({ hudRestHours: 5 }).hudRestHours, 2); assert.strictEqual(settings({ hudBatteryLow: 55 }).hudBatteryLow, 60);
  ['soundTpms', 'soundIce', 'soundRest', 'soundBattery'].forEach((k) => { assert.strictEqual(c[k], 'off', k); assert(EVENTS.some((e) => e[1] === k), k + ' in the sounds'); }); }
// the battery read only while on
{ const has = (o) => demand(settings(Object.assign({ appEnabled: true, hudDesign: 'rl-standard', hudAuxConfig: JSON.stringify({ mode: 'off', items: [] }) }, o)), null).aux.has('batteryCharge');
  assert(!has({})); assert(has({ hudBattery: 'on' })); }
// rest: at the hours, 10 s, again every 30 min; once; a 15 min stop starts it again
{ const c = settings({ hudRest: 'on' }), a = new G.RestAlert();
  assert.strictEqual(a.tick(settings({}), true, 0), null);
  assert.strictEqual(a.tick(c, true, 2 * H - 1), null);
  assert.deepStrictEqual(a.tick(c, true, 2 * H), { kind: 'rest', mins: 120 });
  assert(a.tick(c, true, 2 * H + G.SHOW_MS - 1)); assert.strictEqual(a.tick(c, true, 2 * H + G.SHOW_MS), null, '10 s');
  assert.strictEqual(a.tick(c, true, 2 * H + 29 * M), null); assert(a.tick(c, true, 2 * H + 30 * M), 'again 30 min on');
  a.tick(c, false, 3 * H); a.tick(c, true, 3 * H + 10 * M); assert.strictEqual(a.driven(3 * H + 10 * M), 3 * H + 10 * M, 'a 10 min stop: counted on');
  a.tick(c, false, 4 * H); a.tick(c, true, 4 * H + 16 * M); assert.strictEqual(a.driven(4 * H + 16 * M), 0, 'a 16 min stop: from the start'); }
{ const c = settings({ hudRest: 'on', hudRestRepeat: 'once', hudRestHours: 1.5 }), a = new G.RestAlert();
  a.tick(c, true, 0); assert(a.tick(c, true, 1.5 * H)); assert.strictEqual(a.tick(c, true, 2.5 * H), null, 'once'); }
// battery: once after the start
{ const c = settings({ hudBattery: 'on' }), a = new G.BatteryAlert();
  assert.strictEqual(a.tick(c, null, true, 0), null, 'no value yet');
  assert.deepStrictEqual(a.tick(c, 58, true, 5000), { kind: 'battery', pct: 58, limit: 60 });
  assert.strictEqual(a.tick(c, 58, true, 5000 + G.SHOW_MS), null, '10 s');
  a.tick(c, 58, false, 100000); a.tick(c, 58, true, 100000 + 30000); assert.strictEqual(a.tick(c, 58, true, 140000), null, 'a short stop: not again');
  a.tick(c, 58, false, 200000); assert(a.tick(c, 58, true, 200000 + G.START_GAP_MS + 1000), 'a new start: again');
  const b = new G.BatteryAlert(); b.tick(c, null, true, 0); assert.strictEqual(b.tick(c, 50, true, G.CHECK_MS + 1), null, 'later than 1 min: not checked');
  const d = new G.BatteryAlert(); assert.strictEqual(d.tick(c, 75, true, 0), null, 'over the limit'); }
// in turn every 2 s, in the menu's order
{ const l = G.itemsOf({ low: ['FL'] }, null, { kind: 'rest', mins: 120 }, { kind: 'battery', pct: 58, limit: 60 });
  assert.deepStrictEqual(l.map((x) => x.kind), ['tpms', 'rest', 'battery']);
  assert.deepStrictEqual([0, 1999, 2000, 4000, 6000].map((t) => G.turnOf(3, t)), [0, 0, 1, 2, 0]); assert.strictEqual(G.turnOf(1, 5000), 0);
  { const none = { hudCutin: 'off', hudVru: 'off' }; assert(!G.anyOn(settings(none))); assert(G.anyOn(settings(Object.assign({ hudRest: 'on' }, none)))); } }
// one place; the old tyre / ice places are it
{ const c = settings({ hudDangerOffsetY: 20 }); assert.deepStrictEqual(DC.tpmsRect(c), DC.dangerRect(c)); assert.deepStrictEqual(DC.iceRect(c), DC.dangerRect(c)); assert(DC.STRETCH.includes('hudDanger')); }
// the worker
{ const src = fs.readFileSync(app + '/worker.js', 'utf8');
  assert(/restNow = live && config\.appEnabled \? restAlert\.tick\(config, driveOn, at\) : null;/.test(src));
  assert(/batteryNow = live && config\.appEnabled \? batteryAlert\.tick\(config, auxNow && auxNow\.batteryCharge, driveOn, at\) : null;/.test(src));
  assert(/dangerOverlay\.tick\(accOver\(D\.dangerRect\(config\), 'Danger'\) \? \[\] : roadNow && !laneShows \? \[\{ kind: 'road', v: roadNow \}\] : DANGER\.itemsOf\(tpmsNow, iceNow, restNow, batteryNow\)/.test(src));
  assert(/tpms: !!tpmsNow, ice: !!iceNow, rest: !!restNow, battery: !!batteryNow/.test(src), 'the sounds'); assert(/dangerOverlay\.close\(\)/.test(src)); }
// the overlay and the screens (with a built stage)
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), GB = require(js + '/danger-hud'), { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config'), P = require(js + '/policy');
  // the overlay: drawn again only at a turn
  { let up = 0; const layers = new Map(); let n = 0; const client = { image: (o) => { n++; layers.set(n, Object.assign({}, o)); return n; }, pixels: () => { up++; }, set: (r, o) => Object.assign(layers.get(r), o), drop: () => {} };
    const ov = new GB.DangerOverlay(client), c = P.settings({ hudRest: 'on', hudBattery: 'on' }), items = GB.itemsOf(null, null, GB.SAMPLE_REST, GB.SAMPLE_BATTERY);
    assert(ov.tick(items, c, false, 0)); assert.strictEqual(up, 1); ov.tick(items, c, false, 1500); assert.strictEqual(up, 1, 'the same within 2 s');
    ov.tick(items, c, false, 2000); assert.strictEqual(up, 2, 'the next one'); assert.strictEqual(ov.tick([], c, false, 3000), false); assert.strictEqual(layers.get(1).visible, false);
    assert(ov.tick(null, c, true, 0), 'the Position / size preview');
    assert.strictEqual(ov.tick(items, P.settings({ hudRest: 'on', hudDangerHidden: true }), false, 0), false, 'hidden'); }
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  const tap = (id) => { const t = p.draw(new Canvas(1600, 520), '', {}).targets.find((x) => x.id === id); assert(t, id); t.run(); };
  p.selectTab(0); p.activate(p.keys().indexOf('hudAlerts')); p.activate(p.keys().indexOf('hudDanger'));
  tap('danger-place'); assert.strictEqual(p.open, 'layout'); assert(p.selectedLayoutParts().some((x) => x.key === 'Danger')); p.back(); assert.strictEqual(p.open, null); assert.strictEqual(p.sub, 'hudDanger');
  p.activate(p.keys().indexOf('hudRest')); assert.strictEqual(p.open, 'rest');
  tap('rest-hudRestHours-1.5'); assert.deepStrictEqual([v.hudRest, v.hudRestHours], ['on', 1.5]); tap('rest-hudRestRepeat-once'); assert.strictEqual(v.hudRestRepeat, 'once'); tap('rest-hudRestHours-off'); assert.strictEqual(v.hudRest, 'off');
  tap('rest-place'); assert.strictEqual(p.open, 'layout'); p.back(); assert.strictEqual(p.open, 'rest'); p.back();
  p.activate(p.keys().indexOf('hudBattery')); assert.strictEqual(p.open, 'battery');
  tap('battery-hudBatteryLow-70'); assert.deepStrictEqual([v.hudBattery, v.hudBatteryLow], ['on', 70]); tap('battery-hudBatteryLow-off'); assert.strictEqual(v.hudBattery, 'off');
  tap('battery-place'); assert.strictEqual(p.open, 'layout'); p.back(); assert.strictEqual(p.open, 'battery');
  // the sounds: twelve, none over another
  p.back(); p.back(); p.back(); p.activate(p.keys().indexOf('hudLamps')); p.activate(p.keys().indexOf('alertSounds')); assert.strictEqual(p.open, 'alertSounds');
  { const t = p.draw(new Canvas(1600, 520), '', {}).targets; ['soundTpms', 'soundIce', 'soundRest', 'soundBattery'].forEach((k) => assert(t.some((x) => x.id === k + '-on'), k));
    t.forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id)); }
  // (1.6.9) the screen reads them: on shows on
  t0: { const t = p.draw(new Canvas(1600, 520), '', {}).targets; t.find((x) => x.id === 'soundRest-on').run(); assert.strictEqual(v.soundRest, 'on'); assert.strictEqual(p.configNow().soundRest, 'on', 'read back by the screen'); assert.strictEqual(p.configNow().soundRestId, 16); }
}
console.log('danger: ok');
