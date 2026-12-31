'use strict';
// (1.5.112, the user: the mock-up's option 2) AR navigation's text readouts at the top left and right of the HUD.
// node tests/cluster_redline/ar-aux-text.test.js <built stage>
const assert = require('assert'), path = require('path');
if (!process.argv[2]) { console.log('usage: node ar-aux-text.test.js <stage>'); process.exit(2); }
const js = path.join(path.resolve(process.argv[2]), 'source/javascript');
const HUD = require(js + '/hud-compose'), RL = require(js + '/redline-hud'), D = require(js + '/display-config'), { settings } = require(js + '/policy'), A = require(js + '/ar-nav'), { migrate } = require(js + '/migrate');
try { require(js + '/render-state').auxHold(0); } catch (e) {}
const nav = { visible: true, maneuverVisible: true, maneuver: 'LEFT', distanceText: '120 m', description: 'Road', kind: 'intersection' };
const cfgOf = (aux) => settings({ hudDesign: 'rl-arnav', hudNavigationEnabled: true, hudAuxConfig: JSON.stringify(aux) });
const st = (aux) => ({ renderRpm: true, rpm: 2400, gear: 'D3', mode: 'COMFORT', now: 1000, config: cfgOf(aux), navigation: nav, aux: { arNav: Object.assign({}, A.SAMPLE), speedNow: 42, oil: 96, coolant: 88, boost: 0.6, batteryVoltage: 14.2 } });
const keys = (aux) => RL.elements(cfgOf(aux), 'hud').map(e => e.key);
// text mode: one element per readout; gauges (the default, from another layout) or off: none, as before
assert.deepStrictEqual(keys({ mode: 'values', items: ['oil', 'coolant', 'boost', 'batteryVoltage'] }), ['RlReadA', 'RlReadB', 'RlReadC', 'RlReadD']);
assert.deepStrictEqual(keys({ mode: 'values', items: ['oil'] }), ['RlReadA']);
assert.deepStrictEqual(keys({ mode: 'gauges', items: ['boost', 'torque'] }), []);
assert.deepStrictEqual(keys({ mode: 'off', items: [] }), []);
assert.deepStrictEqual(D.visibleMetrics(cfgOf({ mode: 'gauges', items: ['boost', 'torque'] }), 'hud'), [], 'no data asked for gauges');
assert.deepStrictEqual(D.visibleMetrics(cfgOf({ mode: 'values', items: ['oil', 'boost'] }), 'hud'), ['oil', 'boost']);
// drawn at the top: 1 and 2 left of the middle, 3 and 4 right of it; nothing new below
const lit = (c, x0, x1, y0, y1) => { let k = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = (y * c.w + x) * 4; if (c.d[p + 3] > 200 && c.d[p] > 200 && c.d[p + 1] > 200 && c.d[p + 2] > 200) k++; } return k; };
const off = HUD.draw(st({ mode: 'off', items: [] })), on = HUD.draw(st({ mode: 'values', items: ['oil', 'coolant', 'boost', 'batteryVoltage'] })), g = HUD.draw(st({ mode: 'gauges', items: ['boost', 'torque'] }));
assert(lit(on, 119, 330, 100, 200) - lit(off, 119, 330, 100, 200) > 300, 'top left readouts: ' + lit(on, 119, 330, 100, 200));
assert(lit(on, 480, 681, 100, 200) - lit(off, 480, 681, 100, 200) > 300, 'top right readouts: ' + lit(on, 480, 681, 100, 200));
assert.strictEqual(lit(on, 0, 800, 200, 480), lit(off, 0, 800, 200, 480), 'the arrow and the stock navigation unchanged');
assert(Buffer.from(g.d).equals(Buffer.from(off.d)), 'gauges: the AR HUD as before');
// the migration: an AR HUD with a text choice left from another layout shows none, once; other layouts untouched
const run = (v) => { Object.assign(v, { _displaySettingsV: 2, _layoutV3: 1, _visibilityV4: 1, _laneOwnV: 1 }); const store = { get: k => v[k], set: (k, x) => { v[k] = x; } }; migrate(store, Object.assign({}, v)); return v; };
assert.strictEqual(JSON.parse(run({ hudDesign: 'rl-arnav', hudAuxConfig: JSON.stringify({ mode: 'values', items: ['oil'] }) }).hudAuxConfig).mode, 'off');
assert.strictEqual(JSON.parse(run({ hudDesign: 'rl-aux', hudAuxConfig: JSON.stringify({ mode: 'values', items: ['oil'] }) }).hudAuxConfig).mode, 'values');
{ const v = run({ hudDesign: 'rl-arnav', hudAuxConfig: JSON.stringify({ mode: 'values', items: ['oil'] }), _arAuxV: 1 }); assert.strictEqual(JSON.parse(v.hudAuxConfig).mode, 'values', 'once only'); }
// 1.6.100 (the user: "with four on AR, 3 and 4 run into each other"): two on a side never touch, whichever they are, nor does one move with its value
{
    const { placement } = require(js + '/layout'), F = require(js + '/hud-draw'), M = D.metricsNow().filter((m) => !D.GAUGE_ONLY.includes(m)), aux = { boost: -0.85, gforce: 1.25, outside: -18, oil: 118, coolant: 108, gearbox: 104, batteryCharge: 100, batteryVoltage: 14.4, economy: 12.8, avgSpeed: 118, tripTime: 125 };
    const boxes = (items, a) => { const cfg = cfgOf({ mode: 'values', items }), face = placement(cfg, 'hud', F), s = { config: cfg, rpm: 2400, gear: 'D3', mode: 'COMFORT', aux: a, torqueNm: 450, powerPS: 320, renderRpm: true }; return RL.placed(s, RL.rect(cfg, face, 'hud'), 'hud', face).map((e) => { const c = RL.partPainter(s, e.id, e.b, e.r, 'hud').draw(s); let x0 = 1e9, x1 = -1; for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.d[(y * c.w + x) * 4 + 3] > 90) { x0 = Math.min(x0, e.r.x + x); x1 = Math.max(x1, e.r.x + x); } return { r: e.r, x0, x1 }; }); };
    M.forEach((a) => M.forEach((b) => { if (a === b) return; const rest = M.filter((m) => m !== a && m !== b).slice(0, 2);
        [boxes([a, b, ...rest], aux).slice(0, 2), boxes([...rest, a, b], aux).slice(2)].forEach(([l, r]) => { assert(r.x0 - l.x1 >= 6, a + ', ' + b + ': ' + (r.x0 - l.x1) + ' px apart'); assert(l.r.x + l.r.w <= r.r.x + 3, a + ', ' + b + ': the boxes too'); assert(l.x0 >= 119 && r.x1 <= 681); }); }));
    const items = ['oil', 'coolant', 'avgSpeed', 'economy']; assert.deepStrictEqual(boxes(items, aux).map((x) => x.r), boxes(items, { oil: 5, coolant: 5, avgSpeed: 5, economy: 5 }).map((x) => x.r));
}
console.log('ar-aux-text: ok');
