'use strict';
// 1.7.71 (the user: the Fuel economy layout stayed with the ACC on; "everything that touches it is hidden, only the alerts and the
// danger alerts stay", the parking radar and an open door too): the HUD layout's parts, the guidance, the turn signals; what does not touch it stays.
// node tests/cluster_redline/acc-touch.test.js <built stage>
const assert = require('assert'), path = require('path'), { EventEmitter } = require('events');
if (!process.argv[2]) { console.log('usage: node acc-touch.test.js <stage>'); process.exit(2); }
const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (n) => require(js + '/' + n);
const HUD = R('hud-compose'), D = R('display-config'), RL = R('redline-hud'), RS = R('render-state'), { settings } = R('policy');
try { RS.auxHold(0); } catch (e) {}
const base = (cfg, x) => Object.assign({ renderRpm: true, rpm: 3520, gear: 'D3', mode: 'COMFORT', now: 1000, config: cfg, aux: { boost: 0.6, oil: 96, coolant: 88 } }, x);
const lit = (c, b) => { let k = 0; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (c.d[(y * c.w + x) * 4 + 3] > 40) k++; return k; }, ALL = { x: 0, y: 0, w: 800, h: 480 };
// every design: nothing of it in the area while the ACC shows, with the retained scene too; back as it was after it
let touched = 0;
['own'].concat(Object.keys(RL.NAMES).map((k) => 'rl-' + k)).forEach((design) => {
    const cfg = settings({ hudDesign: design }), r = D.accRect(cfg), cache = HUD.createCache(), before = HUD.draw(base(cfg)), on = HUD.draw(base(cfg, { accAvoid: r }));
    if (lit(before, r)) { touched++; assert.notStrictEqual(RS.key(base(cfg), 'hud'), RS.key(base(cfg, { accAvoid: r }), 'hud'), 'drawn again: ' + design); }
    assert.strictEqual(lit(on, r), 0, design + ' in the ACC\'s area'); assert(lit(on, ALL) <= lit(before, ALL));
    HUD.draw(base(cfg, { renderCache: cache })); assert.strictEqual(lit(HUD.draw(base(cfg, { renderCache: cache, accAvoid: r })), r), 0, design + ', retained');
    assert.strictEqual(lit(HUD.draw(base(cfg, { renderCache: cache })), r), lit(before, r), design + ': back');
});
assert(touched > 10, 'layouts that touch it: ' + touched);
// the user's: Fuel economy; moved off the area it stays whole
{ const near = settings({ hudDesign: 'rl-fuel' }), far = settings({ hudDesign: 'rl-fuel', hudAccOffsetX: -300, hudAccOffsetY: 200 }); const n = (c) => lit(HUD.draw(base(c, { accAvoid: D.accRect(c) })), ALL);
    assert(n(near) < lit(HUD.draw(base(near)), ALL) / 2); assert.strictEqual(n(far), lit(HUD.draw(base(far)), ALL)); }
// the default design: only its parts that touch it
{ const c = settings({ hudDesign: 'own', hudAccOffsetX: -210, hudAccOffsetY: 60 }), r = D.accRect(c), all = HUD.draw(base(c)), on = HUD.draw(base(c, { accAvoid: r })); if (lit(all, r)) assert(lit(on, ALL) > 0, 'the rest stays'); }
// a turn signal on it, each side by itself; a blind spot sign stays
{ const r0 = D.accRect(settings({})), c0 = settings({ hudTurnSignals: 'on', hudTurnBlindSpot: 'on' }), t = D.turnRect(c0, 'left'), b = D.blindRect(c0, 'left');
    const c = settings({ hudTurnSignals: 'on', hudTurnBlindSpot: 'on', hudDesign: 'rl-none', hudTurnLeftOffsetX: r0.x + 30 - t.x, hudTurnBlindLeftOffsetX: r0.x + 30 - b.x }), s = D.accSides(c);
    assert.deepStrictEqual([s.hudTurnLeftHidden, s.hudTurnRightHidden, s.hudTurnBlindLeftHidden, s.hudTurnBlindRightHidden], [true, false, false, false]); assert.strictEqual(D.accSides(c), s); const f = settings({ hudAccOffsetX: -300 }); assert.strictEqual(D.accSides(f), f, 'none touches: the same settings');
    const turn = (x) => HUD.draw(base(c, Object.assign({ turnInLayer: true, indicator: 'both', turnLit: true }, x))), L = D.turnRect(c, 'left'), Q = D.turnRect(c, 'right'), a = turn(), z = turn({ accAvoid: r0 }); assert(lit(a, L) > 50); assert.strictEqual(lit(z, L), 0); assert.strictEqual(lit(z, Q), lit(a, Q)); assert(lit(z, Q) > 50); }
// the guidance text on it
{ const T = D.navRect(settings({}), 'Text'), r0 = D.accRect(settings({})), c = settings({ hudDesign: 'rl-none', allHudOutput: 'redline', hudTextOffsetX: settings({}).hudTextOffsetX + r0.x - T.x }), nav = { navigation: { visible: true, maneuverVisible: true, road: 'Road', roadName: 'Road', distance: 120, distanceText: '120 m', text: 'Road', instruction: 'Road' } };
    const P = D.navRect(c, 'Text'); assert(D.overlaps(P, r0)); assert.strictEqual(lit(HUD.draw(base(c, Object.assign({ accAvoid: r0 }, nav))), r0), 0); }
// the worker's order: a danger alert is not hidden by the ACC, the rest is
{ const w = require('fs').readFileSync(js + '/worker.js', 'utf8'), src = /const accOver = (\(r, self, noAlert\) => .*);/.exec(w)[1], under = /const underAcc = (\(r\) => .*);/.exec(w)[1], r = { x: 230, y: 180, w: 20, h: 20 };
    const over = (acc, self) => new Function('controller', 'D', 'config', 'alertOver', 'const underAcc = ' + under + '; return ' + src)({ accAvoid: acc }, D, {}, () => false)(r, self);
    const A = D.accRect(settings({})); assert(over(A)); assert(over(A, 'ZoomMap')); assert(!over(A, 'Danger')); assert(!over(null));
    assert(/underAcc\(D\.msgRect\(config\)\)/.test(w) && !/underAcc\(D\.(doorRect|navRect|blindRect|pdcRect)/.test(w), 'the vehicle alerts, the parking radar, an open door and the blind spot warning stay'); }
console.log('PASS: with the stock ACC on, everything that touches its area is hidden (every HUD design, guidance, turn signals); alerts and the blind spot warning stay');
