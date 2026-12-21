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
assert.deepStrictEqual(keys({ mode: 'values', items: ['oil', 'coolant', 'boost', 'batteryVoltage'] }), ['RlReadA', 'RlReadB', 'RlReadC', 'RlReadD', 'RlMark']);
assert.deepStrictEqual(keys({ mode: 'values', items: ['oil'] }), ['RlReadA', 'RlMark']);
assert.deepStrictEqual(keys({ mode: 'gauges', items: ['boost', 'torque'] }), ['RlMark']);
assert.deepStrictEqual(keys({ mode: 'off', items: [] }), ['RlMark']);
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
console.log('ar-aux-text: ok');
