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
  assert.deepStrictEqual(l.map((x) => x.kind === 'pair' ? x.v.map((y) => y.kind) : x.kind), [['tpms', 'rest'], 'battery'], '(1.7.11) two at a time');
  assert.deepStrictEqual(G.itemsOf({ low: ['FL'] }, { ice: 2, cold: 8 }).map((x) => x.kind === 'pair' ? x.v.map((y) => [y.kind, y.v.ice, y.v.cold]) : [x.kind, x.v.ice, x.v.cold]), [[['tpms', undefined, undefined], ['ice', 2, null]], ['ice', null, 8]], 'the ice and the cold tyres are two'); assert.deepStrictEqual(G.itemsOf(null, null, null, null, null), []);
  assert(G.has(l, 'rest') && G.has(l, 'battery') && !G.has(l, 'warm'));
  assert.deepStrictEqual([0, 1999, 2000, 4000, 6000].map((t) => G.turnOf(3, t)), [0, 0, 1, 2, 0]); assert.strictEqual(G.turnOf(1, 5000), 0);
  { const none = { hudCutin: 'off', hudVru: 'off' }; assert(!G.anyOn(settings(none))); assert(G.anyOn(settings(Object.assign({ hudRest: 'on' }, none)))); } }
// one place; the old tyre / ice places are it
{ const c = settings({ hudDangerOffsetY: 20 }); assert.deepStrictEqual(DC.tpmsRect(c), DC.dangerRect(c)); assert.deepStrictEqual(DC.iceRect(c), DC.dangerRect(c)); assert(DC.STRETCH.includes('hudDanger')); }
// the worker
{ const src = fs.readFileSync(app + '/worker.js', 'utf8');
  assert(/restNow = live && config\.appEnabled \? restAlert\.tick\(config, driveOn, at\) : null;/.test(src));
  assert(/batteryNow = live && config\.appEnabled \? batteryAlert\.tick\(config, auxNow && auxNow\.batteryCharge, driveOn, at\) : null;/.test(src));
  assert(/dangerOverlay\.tick\(turn\.list, config, dangerPv, at - dangerHeld, dangerPlace\)/.test(src)); assert(/alertPlace = alertNow && alertNow\.shown && !alertNow\.preview \? D\.navRect\(config, 'CarAlert'\) : null;/.test(src));
  assert(/dangerUp = dangerShown && !dangerPv && config\.hudDangerHides === 'on';/.test(src));
  assert(/tpms: !!tpmsNow, ice: !!iceNow, rest: !!restNow, battery: !!batteryNow/.test(src), 'the sounds'); assert(/dangerOverlay\.close\(\)/.test(src)); }
// (1.7.11, the user) a cut-in / pedestrian / cyclist cuts the others' turn short at once, alone; then the same turn goes on, its 10 s kept
{ const c = settings({ hudWarm: 'on' }), now = { road: null, tpms: { low: ['FL'] }, ice: { ice: 2, cold: 8 }, warm: { oil: 40 }, rest: { mins: 120 }, battery: null }, kinds = (t) => t.list.map((x) => x.kind === 'pair' ? x.v.map((y) => y.kind).join('+') : x.kind);
  assert.deepStrictEqual(kinds(G.choose(c, now, false, false)), ['tpms+ice', 'ice+warm', 'rest']);
  [['cutin', 3], ['vru', 0], ['vru', 1]].forEach(([kind, type]) => { const t = G.choose(c, Object.assign({}, now, { road: { kind, type } }), false, false); assert.deepStrictEqual(kinds(t), ['road']); assert.strictEqual(t.list[0].v.type, type); assert.strictEqual(t.wait, true); });
  let held = 0; const seen = [], alert = { firstAt: 0 }; for (let at = 0; at <= 8000; at += 100) { const road = at >= 2900 && at < 4900 ? { kind: 'cutin', type: 3 } : null, t = G.choose(c, Object.assign({}, now, { road }), false, false); if (t.wait) { held += 100; G.hold(100, [[now.tpms, alert]]); } seen.push([at, kinds(t)[G.turnOf(t.list.length, at - held)]]); }
  const at = (ms) => seen.find((x) => x[0] === ms)[1]; assert.deepStrictEqual([0, 2000, 2800, 2900, 4800, 4900, 5900, 6000, 7900, 8000].map(at), ['tpms+ice', 'ice+warm', 'ice+warm', 'road', 'road', 'ice+warm', 'ice+warm', 'rest', 'rest', 'tpms+ice']); assert.strictEqual(alert.firstAt, 2000);
  assert.deepStrictEqual(kinds(G.choose(c, now, true, false)), []); assert.deepStrictEqual(G.choose(c, now, false, true), { list: [], wait: true }, 'under a vehicle alert with no room: they wait');
  assert.deepStrictEqual(kinds(G.choose(settings({ hudDangerHidden: true }), now, false, false)), ['warm'], 'hidden before: stays so, the warm-up apart'); assert.deepStrictEqual(kinds(G.choose(settings({ hudWarmHidden: true }), now, false, false)), ['tpms+ice', 'ice+rest']);
  assert.deepStrictEqual(kinds(G.choose(c, Object.assign({}, now, { warm: { done: true } }), false, false)), ['tpms+ice', 'ice+rest']); }
// (1.7.11) next to the vehicle alert, not under it nor over the speed; what is under it hidden unless chosen; the first place 8 px up
// (1.8.7, the user) a new alert covers the ones before it for 2 s, a vehicle alert ('car') too
{ const N = G.Newest, c = settings({}), T = {}, now = (o) => Object.assign({ road: null, tpms: null, ice: null, warm: null, rest: null, battery: null, dpf: null }, o), names = (o, car, cc) => N.names(cc || c, now(o), car), ice = { ice: 2, cold: 5 };
  assert.deepStrictEqual(names({ tpms: T, ice, warm: { done: false }, rest: T, battery: T, dpf: { done: true } }, true), ['tpms', 'ice', 'cold', 'rest', 'battery', 'dpfDone', 'warm', 'car']);
  assert.deepStrictEqual(names({ tpms: T, warm: { done: true } }, false), ['tpms']); assert.deepStrictEqual(names({ tpms: T, warm: { done: false } }, false, settings({ hudDangerHidden: true })), ['warm']);
  // the names there from each time on, a tick each 100 ms; what covers at the last
  const run = (steps, end) => { const n = new N(); let out; for (let t = 0; t <= end; t += 100) { const q = steps.filter((x) => x[0] <= t).pop(); out = n.tick(q[1], !!q[2], t); } return out; }, A = [[0, ['tpms', 'ice']], [5000, ['tpms', 'ice', 'rest']]];
  assert.strictEqual(run(A, 100), null, 'together: none covers'); assert.deepStrictEqual(run(A, 5000), ['rest']); assert.deepStrictEqual(run(A, 6900), ['rest']); assert.strictEqual(run(A, 7000), null, '2 s');
  const B = A.concat([[7100, ['tpms', 'ice', 'rest', 'car']], [8000, ['tpms', 'rest', 'car', 'battery']], [8200, ['tpms', 'car']]]); assert.deepStrictEqual(run(B, 7100), ['car'], 'a vehicle alert'); assert.deepStrictEqual(run(B, 8000), ['battery'], 'the newest'); assert.strictEqual(run(B, 8200), null, 'the new one gone: the others at once');
  const back = (gap) => run([[0, ['tpms']], [100, ['tpms', 'car']], [5000, ['tpms']], [5000 + gap, ['tpms', 'car']]], 5000 + gap); assert.strictEqual(back(2500), null, 'back within 3 s: not new'); assert.deepStrictEqual(back(4000), ['car']);
  const C = [[0, ['car']], [3000, ['car', 'tpms']], [3100, ['car', 'tpms'], true], [5100, ['car', 'tpms']]]; assert.deepStrictEqual(run(C, 6900), ['tpms'], 'its 2 s after a cut-in'); assert.strictEqual(run(C, 7200), null);
  const all = now({ tpms: T, ice, rest: T }); assert.strictEqual(G.only(all, null), all); const o = G.only(all, ['cold']); assert.deepStrictEqual([o.tpms, o.rest, o.ice], [null, null, { ice: null, cold: 5 }]); assert.strictEqual(G.only(all, ['rest']).ice, null); }
{ const c = settings({}), r = DC.dangerRect(c), cam = DC.navRect(c, 'CarAlert'), b = G.beside(r, cam); assert(DC.overlaps(r, cam)); assert(!DC.overlaps(b, cam)); assert.strictEqual(b.y, r.y, 'sideways'); assert(b.x + b.w <= DC.HUD_VIEW.x + DC.HUD_VIEW.w); assert.strictEqual(G.beside(r, null), r); assert.strictEqual(G.beside(r, DC.HUD_VIEW), null, 'no room');
  assert.strictEqual(c.hudDangerHides, 'on'); assert.strictEqual(settings({ hudDangerClear: 'off' }).hudDangerHides, 'on', 'the old default is no choice'); assert.strictEqual(settings({ hudDangerHides: 'off' }).hudDangerHides, 'off');
  assert.strictEqual(r.y, 242); assert.strictEqual(DC.dangerRect(settings({ hudDangerOffsetX: 30 })).y, 250, 'moved before: stays'); assert.strictEqual(DC.dangerRect(settings({ hudDangerOffsetY: 0 })).y, 250); assert.strictEqual(settings(c).hudDangerOffsetY, -8, 'read again: the same'); }
// the overlay and the screens (with a built stage)
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), GB = require(js + '/danger-hud'), { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config'), P = require(js + '/policy');
  // the overlay: drawn again only at a turn
  { let up = 0; const layers = new Map(); let n = 0; const client = { image: (o) => { n++; layers.set(n, Object.assign({}, o)); return n; }, pixels: () => { up++; }, set: (r, o) => Object.assign(layers.get(r), o), drop: () => {} };
    const ov = new GB.DangerOverlay(client), c = P.settings({ hudRest: 'on', hudBattery: 'on' }), items = GB.itemsOf(Object.assign({}, require(js + '/tpms-hud').SAMPLE), null, GB.SAMPLE_REST, GB.SAMPLE_BATTERY), l1 = GB.itemsOf(null, null, GB.SAMPLE_REST, null);
    assert(ov.tick(items, c, false, 0)); assert.strictEqual(up, 1); ov.tick(items, c, false, 1500); assert.strictEqual(up, 1, 'the same within 2 s');
    ov.tick(items, c, false, 2000); assert.strictEqual(up, 2, 'the next one'); assert(ov.tick(l1, c, false, 2100)); assert.strictEqual(up, 3, 'one alone'); assert.strictEqual(ov.tick([], c, false, 3000), false); assert.strictEqual(layers.get(1).visible, false);
    assert(ov.tick(null, c, true, 0), 'the Position / size preview');
 }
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
  p.back(); p.back(); p.back(); p.carGo('cgSound', 'alertSounds'); p.activate(); assert.strictEqual(p.open, 'alertSounds');
  { const t = p.draw(new Canvas(1600, 520), '', {}).targets; ['soundTpms', 'soundIce', 'soundRest', 'soundBattery'].forEach((k) => assert(t.some((x) => x.id === k + '-on'), k));
    t.forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id)); }
  // (1.6.9) the screen reads them: on shows on
  t0: { const t = p.draw(new Canvas(1600, 520), '', {}).targets; t.find((x) => x.id === 'soundRest-on').run(); assert.strictEqual(v.soundRest, 'on'); assert.strictEqual(p.configNow().soundRest, 'on', 'read back by the screen'); assert.strictEqual(p.configNow().soundRestId, 16); }
}
console.log('danger: ok');
