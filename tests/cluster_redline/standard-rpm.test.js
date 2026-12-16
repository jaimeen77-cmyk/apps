'use strict';
// (1.6.1, the user: the mock-up's option 1, no label, larger) the Standard layout's rpm number, left of the readouts row.
// node tests/cluster_redline/standard-rpm.test.js <built stage>
const assert = require('assert'), path = require('path');
if (!process.argv[2]) { console.log('usage: node standard-rpm.test.js <stage>'); process.exit(2); }
const js = path.join(path.resolve(process.argv[2]), 'source/javascript');
const HUD = require(js + '/hud-compose'), RL = require(js + '/redline-hud'), { settings } = require(js + '/policy');
try { require(js + '/render-state').auxHold(0); } catch (e) {}
const aux = JSON.stringify({ mode: 'values', items: ['boost', 'oil', 'coolant'] });
const cfgOf = (x) => settings(Object.assign({ hudDesign: 'rl-standard', hudAuxConfig: aux }, x || {}));
const st = (rpm, x) => ({ renderRpm: true, rpm, gear: 'D3', mode: 'COMFORT', now: 1000, config: cfgOf(x), aux: { boost: 0.6, oil: 96, coolant: 88 } });
assert(RL.elements(cfgOf(), 'hud').some(e => e.key === 'RlRpm'), 'Standard has its rpm number');
assert(!RL.elements(settings({ hudDesign: 'rl-vector', hudAuxConfig: aux }), 'hud').some(e => e.key === 'RlRpm'), 'Vector unchanged');
// drawn under the bar, left of the readouts (where the mock-up put it); hidden: gone
const lit = (c, x0, x1, y0, y1) => { let k = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const p = (y * c.w + x) * 4; if (c.d[p + 3] > 200 && c.d[p] > 200 && c.d[p + 1] > 200 && c.d[p + 2] > 200) k++; } return k; };
const on = HUD.draw(st(3520)), off = HUD.draw(st(3520, { hudRlRpmHidden: true }));
assert(lit(on, 255, 350, 165, 220) - lit(off, 255, 350, 165, 220) > 300, 'the rpm number: ' + lit(on, 255, 350, 165, 220) + ' vs hidden ' + lit(off, 255, 350, 165, 220));
// its tile's key follows the number shown (to 10 rpm), not every rpm
const k = (rpm) => RL.keys(st(rpm), 'hud')('rpm');
if (typeof RL.keys === 'function') { assert.strictEqual(k(3521), k(3524), 'same number, same key'); assert.notStrictEqual(k(3521), k(3540), 'a new number, a new key'); }
console.log('standard-rpm: ok');
