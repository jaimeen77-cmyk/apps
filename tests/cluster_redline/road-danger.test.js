'use strict';
// 1.6.119 (the user): the cut-in and pedestrian / cyclist warnings among the danger alerts, each on by default: with the lane
// lines off as a badge in the danger alerts' place, with them on the lane picture; off, nothing shows and nothing sounds.
const assert = require('assert'), fs = require('fs'), path = require('path');
const app = path.join(__dirname, '../../apps/cluster_redline');
const G = require(app + '/danger-hud'), { RoadAlerts } = require(app + '/road-alerts'), { settings } = require(app + '/policy'), { demand } = require(app + '/data-demand'), B = require(app + '/arrange-boxes');
const two = (o) => { const c = settings(o); return [c.hudCutin, c.hudVru]; };
assert.deepStrictEqual(two({}), ['on', 'on']); assert.deepStrictEqual(two({ hudCutin: 'off' }), ['off', 'on']);
assert.deepStrictEqual(two({ hudRoadAlerts: 'off' }), ['off', 'off'], 'switched off before: stays off'); assert.deepStrictEqual(two({ hudRoadAlerts: 'off', hudVru: 'on' }), ['off', 'on']);
assert.strictEqual(settings({}).soundVru, 'off'); assert.strictEqual(settings({}).soundCutin, 'off');
// our speed is asked for with the lane lines off
{ const speed = (o) => JSON.stringify(demand(settings(Object.assign({ appEnabled: true, hudHeadway: 'off', hudLaneLines: 'off', hudCarAlerts: 'off', greetBye: 'on' }, o)), null), (k, v) => (v instanceof Set ? Array.from(v) : v instanceof Map ? Array.from(v) : v)).indexOf('statusCarSpeed2') >= 0;
  assert(speed({ hudCutin: 'off' })); assert(!speed({ hudCutin: 'off', hudVru: 'off' }), 'neither: not asked for'); }
// a person crossing: warned; not with it switched off, and one showing goes at once
const cross = (a) => { let hit = null; for (let i = 0; i < 14; i++) { const h = a.frame(1000 + i * 150, 30, [{ id: 1, type: 0, x: 24 - i * 1.25, y: 1.0 - i * 0.05 }], [{ y: 1.7, angle: 0 }, { y: -1.7, angle: 0 }]); hit = hit || h; } return hit; };
{ const a = new RoadAlerts(); a.choose({ cutin: false, vru: true }); const h = cross(a); assert(h && h.kind === 'vru'); assert(a.view(3000)); a.choose({ cutin: true, vru: false }); assert.strictEqual(a.view(3000), null);
  const b = new RoadAlerts(); b.choose({ cutin: true, vru: false }); assert.strictEqual(cross(b), null, 'off: no warning, so no sound'); }
// (1.7.2, the user) a warning still seen stays 2 s, no longer
{ const a = new RoadAlerts(); assert(cross(a)); const t0 = a.shown.at, seen = (t) => { a.frame(t, 30, [{ id: 1, type: 0, x: 5, y: 0.3 }], []); return !!a.view(t); };
  for (let t = Math.max(t0, 2950) + 100; t <= t0 + 2000; t += 50) assert(seen(t), String(t - t0)); assert(!seen(t0 + 2050)); }
// the helper gone: a warning does not stay
{ const a = new RoadAlerts(); a.shown = { at: 0, kind: 'vru', type: 0, x: 9, y: 0 }; a.frameAt = 5; assert(a.view(100)); assert(a.view(1000)); assert.strictEqual(a.view(1200), null); }
// the danger alerts' switch in the HUD arrangement
{ const p = { key: 'Danger', kind: 'danger', prefix: 'hudDanger' }, off = B.switched(settings({}), p, false, {}); assert.deepStrictEqual([off.values.hudCutin, off.values.hudVru], ['off', 'off']);
  const on = B.switched(settings(off.values), p, true, off.was); assert.deepStrictEqual([on.values.hudCutin, on.values.hudVru, on.values.hudRest], ['on', 'on', 'off'], 'as they were'); }
// the worker: the badge, in the danger alerts' place, the lane picture only when it cannot show (1.8.7; run in worker-car-alerts)
{ const s = fs.readFileSync(app + '/worker.js', 'utf8');
  assert(/laneLines\.sync\(lanesOn \|\| laneFaceOn \|\| lightOn \|\| roadWanted\)/.test(s)); assert(/const roadOn = roadWanted;/.test(s));
  assert(/\{ road: roadNow, tpms/.test(s)); assert(/alert: roadUp \? null : roadNow, bend/.test(s)); assert(/const risk = !!\(roadNow \|\| roadHit/.test(s));
  assert(/const laneShows = !!lanesNow && !config\.hudLaneLinesHidden && !accOver\(D\.laneRect\(config\)\);/.test(s)); }
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), GB = require(js + '/danger-hud'), { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), D = require(js + '/display-config'), P = require(js + '/policy');
  // (1.8.7, the user) a vehicle alert covered by it: not seen for that time, still counted as shown; no new picture sent for it
  { const { AlertOverlay } = require(js + '/alert-overlay'), set = []; let up = 0; const o = new AlertOverlay({ image: () => 1, pixels: () => { up++; }, set: (r, v) => set.push(v), drop() {} }), c = P.settings({}), v = { speeding: { limit: 50 }, speed: 63 };
    assert(o.tick(c, v).shown); assert.deepStrictEqual(set.pop(), { visible: true }); assert(o.tick(c, v, true).shown); assert.deepStrictEqual(set.pop(), { visible: false }); o.tick(c, v, true); assert.strictEqual(set.length, 0);
    o.tick(c, v, false); assert.deepStrictEqual(set.pop(), { visible: true }); assert.strictEqual(up, 1); o.tick(c, v, true); set.length = 0; o.tick(c, null, false); assert.strictEqual(set.length, 0); }
  { let up = 0; const client = { image: () => 1, pixels: () => { up++; }, set() {}, drop() {} }, ov = new GB.DangerOverlay(client), c = P.settings({}), it = (x) => [{ kind: 'road', v: { kind: 'vru', type: 0, x, y: -1.4, level: 'red', label: 'Pedestrian' } }];
    assert(ov.tick(it(12), c, false, 0)); ov.tick(it(12.3), c, false, 100); assert.strictEqual(up, 1, 'the same metre: not drawn again'); ov.tick(it(10.9), c, false, 200); assert.strictEqual(up, 2);
    [0, 1, 2, 3, 4].forEach((type) => { const im = GB.drawRoad({ kind: type > 2 ? 'cutin' : 'vru', type, x: 9, y: 2, level: 'amber', label: 'Cut-in' }, 270, 96); assert(im.w === 270); }); }
  const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; });
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
  const tap = (id) => { const t = p.draw(new Canvas(1600, 520), '', {}).targets.find((x) => x.id === id); assert(t, id); t.run(); };
  p.selectTab(0); p.activate(p.keys().indexOf('hudAlerts')); p.activate(p.keys().indexOf('hudDanger'));
  [['hudCutin', 'soundCutin'], ['hudVru', 'soundVru']].forEach(([k, s]) => { p.activate(p.keys().indexOf(k)); assert.strictEqual(p.open, k); assert.strictEqual(p.config()[k], 'on');
    tap(k + '-off'); assert.strictEqual(p.config()[k], 'off'); tap(k + '-on'); assert.strictEqual(p.config()[k], 'on'); tap(s + '-on'); assert.strictEqual(p.config()[s], 'on');
    tap('road-place'); assert.strictEqual(p.open, 'layout'); p.back(); assert.strictEqual(p.open, k); p.back(); assert.strictEqual(p.open, null); assert.strictEqual(p.sub, 'hudDanger'); });
}
console.log('road-danger: ok');
