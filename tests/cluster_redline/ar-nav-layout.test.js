'use strict';
// 1.5.60 (the user, docs/NAV-AR-TURN-PLAN.ko.md): the AR navigation HUD layout. A straight arrow without a turn inside
// 100 m (the user); a left / right turn inside 100 m with its bend coming closer; at the turn the arrow straightens by what the car
// has turned (the yaw rate, else the GPS heading, else in 3 s), then straight; the next turn inside 100 m at once.
// The car's own guidance parts show with it. (1.5.62) the layout draws nothing of its own; the arrow has its own place and
// size; past the corner 1 dart at 100 m, 2 at 80 m, 3 at 50 m, 4 at 30 m (the user's sketch); the dong name without guidance.
const assert = require('assert'), path = require('path');
const A = require('../../apps/cluster_redline/ar-nav');
assert.deepStrictEqual(A.angleOf('LEFT'), { side: -1, deg: 90 }); assert.deepStrictEqual(A.angleOf('SLIGHT_RIGHT'), { side: 1, deg: 45 });
assert.deepStrictEqual(A.angleOf('HARD_LEFT'), { side: -1, deg: 135 }); assert.deepStrictEqual(A.angleOf('UTURN_LEFT'), { side: -1, deg: 180 });
['STRAIGHT_ON', 'LANE_LEFT', 'ARRIVAL_RIGHT', 'ROUNDABOUT', null].forEach((m) => assert.strictEqual(A.angleOf(m), null, String(m)));
const nav = (m, d) => ({ visible: true, maneuver: m, distanceText: d });
// a left turn with the yaw rate: straight from afar, the bend inside 100 m, straightening as the car turns, the next turn
{
    const a = new A.ArNav(); let t = 0; const go = (n, yaw, heading) => { const v = a.tick(t, n, yaw, heading); t += 100; return v; };
    assert.deepStrictEqual(go(null, 0, 10), { side: 0, turn: 0, pre: 0 }, 'no guidance: straight');
    assert.strictEqual(go(nav('LEFT', '400 m'), 0, 10).turn, 0, 'a turn farther than 100 m: straight');
    assert.strictEqual(go(nav('LEFT', '150 m'), 0, 10).turn, 0, '150 m: still straight');
    let v = go(nav('LEFT', '75 m'), 0, 10); assert.deepStrictEqual(v, { side: -1, turn: 90, pre: 2.9 });
    v = go(nav('LEFT', '25 m'), 0, 10); assert.strictEqual(v.pre, 0.7, 'the bend closer');
    go(nav('LEFT', '20 m'), 0, 10); go(nav('LEFT', '10 m'), 0, 10);
    for (let i = 0; i < 25; i++) v = go(nav('STRAIGHT_ON', '900 m'), 18, 10);   // 2.5 s at 18°/s: 45° turned
    assert.strictEqual(v.side, -1); assert(Math.abs(v.turn - 45) <= 5, 'half straightened: ' + v.turn);
    for (let i = 0; i < 25; i++) v = go(nav('STRAIGHT_ON', '900 m'), 18, 10);
    assert.deepStrictEqual(v, { side: 0, turn: 0, pre: 0 }, 'turned: straight');
    // (1.5.63, the user: "30 m after a turn another, and it showed straight") the next turn at once
    v = go(nav('RIGHT', '70 m'), 0, 10); assert.deepStrictEqual(v, { side: 1, turn: 90, pre: 2.7 }, 'then the next turn at once');
}
// (1.5.65, the user) standing: the streaks stand still (no redraw); moving or speed unknown: they move
assert.strictEqual(A.phaseWhile(300, 0, 5), 5); assert.strictEqual(A.phaseWhile(300, 0.4, 5), 5); assert.strictEqual(A.phaseWhile(300, 12, 5), A.phaseAt(300));
assert.strictEqual(A.phaseWhile(300, null, 5), A.phaseAt(300)); assert.strictEqual(A.phaseWhile(300, 0, undefined), 0);
// (1.5.66, probe-5: it kept moving at a stop) the car's last speed up to 5 min old: it may send none while standing
assert(/arPhase = AR\.phaseWhile\(at, carSpeed\.at !== null && at - carSpeed\.at <= 300000 \? carSpeed\.v : null, arPhase\)/.test(require('fs').readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8')), 'the worker holds the phase while standing');
// no yaw rate: the GPS heading; neither: the arrow straightens in 3 s
{
    const a = new A.ArNav(); let t = 0, v; const go = (n, h) => { v = a.tick(t, n, null, h); t += 100; return v; };
    go(nav('RIGHT', '100 m'), 0); go(nav('RIGHT', '25 m'), 0); go(nav('RIGHT', '5 m'), 0);
    go(nav('STRAIGHT_ON', '2 km'), 30); assert.strictEqual(v.turn, 60, 'heading 30° turned: 60 left');
    go(nav('STRAIGHT_ON', '2 km'), 88); assert.strictEqual(v.turn, 0);
    const b = new A.ArNav(); t = 0; const g2 = (n) => { v = b.tick(t, n, null, null); t += 100; };
    g2(nav('LEFT', '30 m')); g2(nav('LEFT', '5 m')); g2(null); assert.strictEqual(v.turn, 90);
    for (let i = 0; i < 15; i++) g2(null); assert(v.turn > 30 && v.turn < 60, 'half way in 1.5 s: ' + v.turn);
    for (let i = 0; i < 20; i++) g2(null); assert.strictEqual(v.turn, 0);
    // a turn guided but left far away (rerouted): no turn shown
    const c = new A.ArNav(); t = 0; c.tick(t, nav('LEFT', '75 m'), null, null); v = c.tick(t + 100, nav('LEFT', '600 m'), null, null); assert.strictEqual(v.turn, 0);
}
// (the user) no guidance: the arrow follows the steering wheel (left positive); with guidance the wheel is not used
{
    const a = new A.ArNav(); let t = 0; const go = (n, st) => { const v = a.tick(t, n, null, null, st); t += 100; return v; };
    assert.deepStrictEqual(go(null, 8), { side: 0, turn: 0, pre: 0 }, 'the play: straight');
    assert.deepStrictEqual(go(null, 44), { side: 0, turn: 0, pre: 0 }, '(1.5.62, the user) under 45°: straight');
    // (1.5.62, the user) one dart at a time: 45° from the wheel's 45° (1 to 4 darts), then 90° from 150° (1 to 4 again)
    assert.deepStrictEqual(go(null, 46), { side: -1, turn: 45, pre: 4, free: 1 }, 'wheel 46° left: one dart bent 45°');
    assert.deepStrictEqual(go(null, 100), { side: -1, turn: 45, pre: 2.4, free: 1 }, 'wheel 100° left');
    assert.deepStrictEqual(go(null, 150), { side: -1, turn: 90, pre: 4, free: 1 }, 'wheel 150°: one dart bent 90°');
    assert.deepStrictEqual(go(null, -350), { side: 1, turn: 90, pre: 0.9, free: 1 }, 'wheel 350° right: four darts bent 90°');
    assert.deepStrictEqual(go(null, -400), { side: 1, turn: 90, pre: 0.9, free: 1 }, '400°: still a turn');
    assert.deepStrictEqual(go(null, -430), { side: 1, turn: 180, pre: 1, free: 1 }, '(the user) wheel near full lock: the U-turn');
    assert.strictEqual(go(null, null).turn, 0, 'no wheel angle: straight');
    assert.strictEqual(go(nav('STRAIGHT_ON', '2 km'), 95).turn, 45, '(1.5.63) guided but no turn near: the wheel followed');
    assert.strictEqual(go(nav('LEFT', '80 m'), -200).side, -1, 'a guided turn near: the guidance, not the wheel');
    assert.strictEqual(A.depth({ side: -1, turn: 90, pre: 0.9, free: 1 }), 0, 'following the wheel: pale');
    const X = require('../../apps/cluster_redline/aux-info');
    // (1.5.61, the user's ar.log) 0x8000 straight ahead, low byte first on the wire; either byte order taken, the nearer one
    const st = (r) => X.steer({ actualValueSteeringAngleDriver: r }), near = (a, b) => Math.abs(a - b) < 0.05;
    X.steer.reset(); assert(near(st(0x8092), 6.4), 'at rest: ' + st(0x8092)); X.steer.reset(); assert(near(st(0x9280), 6.4), 'the bytes the other way round');
    assert(near(st(0x2a9b), 305.6), 'turning (yaw +30): ' + st(0x2a9b)); assert(near(st(0x6338), -323.8), 'the other way (yaw -34)');
    assert(near(st(0x2a9b), 305.6)); assert(near(st(0x9b2a), 305.6), 'kept near the last angle, the bytes either way: ' + st(0x9b2a));
    assert.strictEqual(X.steer.raw(), 0x9b2a); assert.strictEqual(X.steer({}), null); X.steer.reset();
    const { settings } = require('../../apps/cluster_redline/policy'), src = X.SOURCES.find((s) => s.members.steer);
    assert(src.iface === 'de.bmw.chassis.SteeringAngle' && src.pollMs === 200 && src.ttlMs === 1000 && src.fresh);
}
// (1.5.63, the user's drive) a left turn only 60° turned with the wheel back: straight, not a diagonal for 20 s;
// a right turn right after a left one: shown at once; full lock with the car turned 100°: the U, else a turn
{
    const a = new A.ArNav(); let t = 0, v; const go = (n, yaw, st) => { v = a.tick(t, n, yaw, null, st); t += 100; return v; };
    go(nav('LEFT', '40 m'), 0, 0); go(nav('LEFT', '20 m'), 0, 0); go(nav('LEFT', '5 m'), 0, 0);
    for (let i = 0; i < 20; i++) go(nav('STRAIGHT_ON', '900 m'), 20, 300);   // 2 s at 20°/s: 40° turned
    assert(v.side === -1 && v.turn >= 45, 'still turning: ' + JSON.stringify(v));
    for (let i = 0; i < 10; i++) go(nav('STRAIGHT_ON', '900 m'), 20, 300);   // 60° turned
    go(nav('STRAIGHT_ON', '900 m'), 2, 10); assert.strictEqual(a.turning, null, 'the wheel back after 60°: done');
    t += A.DONE_MS; assert.strictEqual(go(nav('STRAIGHT_ON', '900 m'), 0, 10).turn, 0);
    const b = new A.ArNav(); t = 0; const g2 = (n, yaw) => { v = b.tick(t, n, yaw, null, null); t += 100; return v; };
    g2(nav('LEFT', '30 m'), 0); g2(nav('LEFT', '5 m'), 0);
    g2(nav('RIGHT', '35 m'), 20); assert.deepStrictEqual([v.side, v.turn], [1, 90], 'the right turn 35 m on at once: ' + JSON.stringify(v));
    const c = new A.ArNav(); t = 0; const g3 = (yaw, st) => { v = c.tick(t, null, yaw, null, st); t += 100; return v; };
    g3(0, 450); assert.strictEqual(v.turn, 90, 'full lock, not turned yet: a turn');
    for (let i = 0; i < 40; i++) g3(30, 450); assert.strictEqual(v.turn, 180, 'turned 120°: the U');
}
// (1.5.63, the user's ar.log 20:32) the guidance stuck at "LEFT 40 m" while the car turned left: straight once turned,
// and the right turn after it at once (1.5.62 kept a left diagonal through the whole right turn)
{
    const a = new A.ArNav(); let t = 0, v; const go = (n, yaw, w) => { for (let k = 0; k < 10; k++) { v = a.tick(t, n, yaw, null, w); t += 100; } return v; };
    for (let i = 0; i < 3; i++) go(nav('LEFT', '40 m'), 0, 5);
    [8, 13, 13, 17, 16, 15, 6].forEach((y) => go(nav('LEFT', '40 m'), y, 120)); assert.strictEqual(v.turn, 0, 'turned under the stuck guidance: ' + JSON.stringify(v));
    go(nav('RIGHT', '90 m'), 2, 27); assert.deepStrictEqual([v.side, v.turn], [1, 90], 'the right turn at once: ' + JSON.stringify(v));
    // the same maneuver again 60 m on (RIGHT 10 m, then RIGHT 60 m): a new turn
    go(nav('RIGHT', '10 m'), 0, 0); [-5, -10, -17, -18, -3].forEach((y) => go(nav('RIGHT', '10 m'), y, -150)); go(nav('RIGHT', '10 m'), -1, -7); assert.strictEqual(v.turn, 0);
    go(nav('RIGHT', '60 m'), 0, -7); assert.deepStrictEqual([v.side, v.turn, v.pre], [1, 90, 2.2], 'RIGHT 60 m after RIGHT 10 m: the next one');
}
// (the user) the closer the turn, the deeper the colour; straight stays pale
assert.strictEqual(A.depth({ side: 0, turn: 0, pre: 0 }), 0); assert.strictEqual(A.depth({ side: -1, turn: 90, pre: A.PRE_FULL }), 0);
assert(Math.abs(A.depth({ side: 1, turn: 90, pre: A.PRE_FULL / 2 }) - 0.5) < 1e-9); assert.strictEqual(A.depth({ side: 1, turn: 45, pre: 0 }), 1);
// the arrow's path: the part after the bend keeps its length; the bend moves with pre
// (1.5.62, the user's sketches) a 90° left: up, then left at the top; a merge 45°; a U-turn up, across, down
{
    const near = (a, b) => Math.abs(a - b) < 1e-6, end = (p) => A.along(p, p.reduce((s, x) => s + x[1], 0));
    assert.deepStrictEqual(A.path(2, 0, 0), [[0, 2 + 9]]);
    const l = end(A.path(2, 90, -1)); assert(near(l.y, 2) && near(l.x, -9) && l.h === -90, 'left at the top: ' + JSON.stringify(l));
    assert.deepStrictEqual(A.angleOf('KEEP_LEFT'), { side: -1, deg: 45 });
    const m = end(A.path(1, 45, 1)); assert(m.x > 6 && near(m.x, m.y - 1), 'a 45° slant: ' + JSON.stringify(m));
    const u = end(A.path(1, 180, -1)); assert(u.x < -1.5 && u.y < 0 && Math.abs(u.h) === 180, 'a U-turn comes back down: ' + JSON.stringify(u));
    [[100, 4], [80, 3.1], [50, 1.8], [30, 0.9], [10, 0]].forEach(([m2, pre]) => assert.strictEqual(A.preOf(m2, 90), pre, m2 + ' m'));
    assert(A.preOf(100, 180) === A.PRE_U && A.preOf(34, 180) === 1.1 && A.preOf(10, 180) === 1, 'a U-turn: 3 to 1 before it, the U whole');
    assert.strictEqual(A.depth({ side: -1, turn: 180, pre: 1 }), 1, 'a U-turn close: deep');
    // (the user: "all looks white") the arrow's colours stay the navigation colour
    const c = A.colours('#37c6ff'); assert.deepStrictEqual(c.pale, [55, 198, 255], 'no white mixed in'); assert(c.deep[0] < 10 && c.deep[1] < 180 && c.deep[2] === 255, 'deeper near: ' + c.deep);
}
// (1.6.105, the user: "it takes up room for nothing on every side") every arrow lies inside its box, and the box is no
// larger than they need (a few px); the arrow is as large as in the 300 x 200 box
{
    const u = [1e9, 1e9, -1e9, -1e9], cv = { fill: (p) => p.forEach(([x, y]) => { u[0] = Math.min(u[0], x); u[1] = Math.min(u[1], y); u[2] = Math.max(u[2], x); u[3] = Math.max(u[3], y); }) };
    for (let turn = 0; turn <= 180; turn += 5) for (let pre = 0; pre <= A.PRE_FULL; pre += 0.5) [-1, 1].forEach((side) => { for (let phase = 0; phase < 8; phase++) A.paint(cv, { side, turn, pre }, A.W, A.H, phase); });
    assert(u[0] >= 0 && u[1] >= 0 && u[2] <= A.W && u[3] <= A.H, 'every arrow inside its box: ' + u); assert(u[0] < 6 && u[1] < 6 && u[2] > A.W - 6 && u[3] > A.H - 6, 'no empty rim: ' + u);
    const D = require('../../apps/cluster_redline/display-config'), at = (o) => D.arNavRect(Object.assign({ hudDesign: 'rl-arnav' }, o)), r = at({});
    assert.deepStrictEqual(r, { x: 294, y: 224, w: 212, h: 142 }, 'where the arrow was: 44, 44 into the old box (250, 180)');
    // moved, sized and stretched as before: its middle 15 (x size x height) under the old box's
    const m = at({ hudArNavScale: 80, hudArNavScaleY: 140, hudArNavOffsetX: -40, hudArNavOffsetY: -30 }); assert(Math.abs(m.y + m.h / 2 - (380 - 80 - 30 + 15 * 0.8 * 1.4)) <= 1 && Math.abs(m.x + m.w / 2 - 360) <= 1, JSON.stringify(m));
}
// the layout and the HUD (from the built package)
if (process.argv[2]) {
    const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), HUD = require(js + '/hud-compose'), RL = require(js + '/redline-hud'), { settings } = require(js + '/policy'), RS = require(js + '/render-state');
    assert(RL.stylesFor('hud').includes('arnav') && !RL.stylesFor('cluster').includes('arnav'), 'HUD only');
    assert.strictEqual(settings({ clusterDesign: 'rl-arnav' }).clusterDesign, 'own');
    const n = { visible: true, maneuverVisible: true, maneuver: 'LEFT', distanceText: '120 m', description: 'Road', kind: 'intersection' };
    const st = (design, ar) => ({ renderRpm: true, rpm: 2400, gear: 'D3', mode: 'COMFORT', config: settings({ hudDesign: design, hudNavigationEnabled: true }), navigation: n, aux: { arNav: ar, speedNow: 42 } });
    const blue = (c, y0) => { let k = 0; for (let y = y0; y < 480; y++) for (let x = 250; x < 500; x++) { const p = (y * 800 + x) * 4; if (c.d[p + 3] > 200 && c.d[p + 1] > 150 && c.d[p + 2] > 240) k++; /* (1.5.62) the navigation colour, less white */ } return k; };
    const ar = Object.assign({}, A.SAMPLE, { pre: A.PRE_FULL }), on = HUD.draw(st('rl-arnav', ar)), off = HUD.draw(st('rl-music', ar));
    const deepPx = (c) => { let k = 0; for (let y = 180; y < 480; y++) for (let x = 0; x < 800; x++) { const p = (y * 800 + x) * 4; if (c.d[p + 3] > 200 && c.d[p] < 30 && c.d[p + 1] > 140 && c.d[p + 2] > 240) k++; } return k; };
    const near = HUD.draw(st('rl-arnav', Object.assign({}, A.SAMPLE, { pre: 0 })));
    assert(deepPx(near) - deepPx(on) > 200,   /* the stock turn icon is deep blue in both */ 'the turn close: deep blue ' + deepPx(near) + ' (at 100 m ' + deepPx(on) + ')');
    assert(blue(on, 180) - blue(off, 180) > 200, 'the AR arrowheads drawn at the bottom middle (left of the stock turn icon): ' + blue(on, 180) + ' (another layout ' + blue(off, 180) + ')');
    assert(HUD.arView(st('rl-arnav', ar)).v.side === -1 && HUD.arView(st('rl-standard', ar)) === null);
    // (1.5.61, probe-3) drawn into the cache's own picture: the same pixels, no canvas made
    { const { Canvas } = require(js + '/kit/canvas'), AR = require(js + '/ar-nav'), p = AR.painter(AR.W, AR.H), v = Object.assign({ color: '#37c6ff' }, A.SAMPLE), c = new Canvas(AR.W, AR.H); c.clear([0, 0, 0, 0]);
      assert.strictEqual(typeof p.into, 'function'); p.into(c, v); assert(Buffer.from(c.d).equals(Buffer.from(p.draw(v).d)), 'into = draw'); }
    const k1 = RS.key(st('rl-arnav', Object.assign({}, ar, { phase: 1 })), 'hud'), k2 = RS.key(st('rl-arnav', Object.assign({}, ar, { phase: 2 })), 'hud');
    assert.notStrictEqual(k1, k2, 'the streaks move: the frame changes');
    assert(HUD.arView(st('rl-arnav', null)).v.side === 0, 'no view yet: straight');
    // (1.5.64, the user) the dong name its own part; the arrow and the name each move and resize
    { const D = require(js + '/display-config'), AR = require(js + '/ar-nav'), s3 = st('rl-arnav', ar); s3.navigation = null; s3.aux.place = '금호동2가';
      const base = AR.placeView(s3); assert(base && base.v.place === '금호동2가' && base.r.y + base.r.h <= D.arNavRect(s3.config).y, 'the name over the arrow: ' + JSON.stringify(base && base.r));
      s3.config = settings({ hudDesign: 'rl-arnav', hudArPlaceOffsetY: -30, hudArPlaceScale: 150, hudArNavOffsetX: 60, hudArNavScale: 80 });
      const p2 = AR.placeView(s3).r, a2 = D.arNavRect(s3.config); assert(p2.w === 390 && p2.y < base.r.y, 'the name moved and larger: ' + JSON.stringify(p2));
      assert(a2.w === 170 && a2.x === Math.round((800 - 170) / 2 + 60), 'the arrow moved and smaller: ' + JSON.stringify(a2));
      const k1 = RS.key(s3, 'hud'); s3.aux.place = '옥수동'; assert.notStrictEqual(RS.key(s3, 'hud'), k1, 'a new name: a new frame');
      s3.navigation = n; assert.strictEqual(AR.placeView(s3), null, 'guided: no name'); }
    // (1.5.68, the user: "find what takes the CPU") the AR layout's key leaves out what it does not draw (rpm, gear,
    // torque, shift): before, every rpm change repainted the whole HUD while driving; its picture is the same
    { const sa = st('rl-arnav', ar), sb = Object.assign({}, sa, { rpm: 6100, gear: 'D5', torqueNm: 300, powerPS: 200 });
      assert.strictEqual(HUD.key(sa), HUD.key(sb), 'rpm / gear: no repaint');
      assert(Buffer.from(HUD.draw(sa).d).equals(Buffer.from(HUD.draw(sb).d)), 'and the same picture');
      assert.notStrictEqual(HUD.key(sa), HUD.key(Object.assign({}, sa, { aux: Object.assign({}, sa.aux, { arNav: Object.assign({}, ar, { phase: 5 }) }) })), 'the streaks still repaint');
      const sm = st('rl-music', ar); assert.notStrictEqual(HUD.key(sm), HUD.key(Object.assign({}, sm, { gear: 'D5' })), 'other layouts: as before'); }
    // (1.5.66, the user: "the dong name cannot be moved") while the layout is edited the name shows, guidance or not
    { const g = st('rl-arnav', ar); g.aux.place = '금호동2가'; const AR = require(js + '/ar-nav'); assert.strictEqual(AR.placeView(g), null, 'guided: no name');
      g.aux.placeAlways = true; assert(AR.placeView(g), 'being placed: the name shown');
      assert(/controller\.aux\.placeAlways = !!\(pv3 && pv3\.display === 'hud' && config\.hudDesign === 'rl-arnav'\)/.test(require('fs').readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8'))); }
    // (1.5.66, the user: "the AR layout's size does not change") Position / size -> layout: its size buttons work
    { const { SettingsPage } = require(js + '/settings-ui'), spec = require(path.join(path.resolve(process.argv[2]), 'source/javascript/kit/app-spec.json')), vals = {};
      spec.settings.forEach((x) => { vals[x.key] = x.default; }); vals.hudDesign = 'rl-arnav';
      const page = new SettingsPage({ schema: spec.settings, get: (k) => vals[k], set: (k, v) => { vals[k] = v; }, onChange() {} }, () => {}, 't'), D = require(js + '/display-config');
      page.selectTab(0); page.focus = page.keys().indexOf('hudPlace'); page.activate(); page.layoutKind = null; page.placeDisplay = 'hud'; page.open = 'layout';
      const i = page.layoutParts().findIndex((p) => p.key === 'RpmGauge'); assert(i >= 0); page.selectLayoutPart(i, true);
      const w0 = D.arNavRect(page.config()).w; for (let k = 0; k < 4; k++) page.adjust(2, -1); const w1 = D.arNavRect(page.config()).w;
      assert(w1 < w0, 'smaller: ' + w0 + ' -> ' + w1); for (let k = 0; k < 8; k++) page.adjust(2, 1); assert(D.arNavRect(page.config()).w > w0, 'larger'); }
    // (1.5.67, the user: "the AR layout's size screen has no button for the text") the layout's own page lists the arrow and the text
    { const { SettingsPage } = require(js + '/settings-ui'), spec = require(path.join(path.resolve(process.argv[2]), 'source/javascript/kit/app-spec.json')), vals = {};
      spec.settings.forEach((x) => { vals[x.key] = x.default; }); vals.hudDesign = 'rl-arnav'; const D = require(js + '/display-config');
      const page = new SettingsPage({ schema: spec.settings, get: (k) => vals[k], set: (k, v) => { vals[k] = v; }, onChange() {} }, () => {}, 't');
      page.selectTab(0); page.focus = page.keys().indexOf('hudPlace'); page.activate(); page.layoutKind = null; page.placeDisplay = 'hud'; page.open = 'layout';
      const keys = page.layoutParts().map((p) => p.key); assert(keys.includes('ArNav') && keys.includes('ArPlace') && keys.includes('RpmGauge'), keys.join());
      page.selectLayoutPart(keys.indexOf('ArPlace'), true); { const { Canvas } = require(js + '/kit/canvas'); page.draw(new Canvas(1600, 520), '', {}); }   /* drawn with it chosen */
      const r0 = D.arPlaceRect(page.config()); for (let k = 0; k < 3; k++) page.adjust(2, 1); page.adjust(1, -1);
      const r1 = D.arPlaceRect(page.config()); assert(r1.h > r0.h && vals.hudArPlaceScale === 115 && vals.hudArPlaceOffsetY < 0, 'the text larger and moved: ' + JSON.stringify([r0, r1])); }
    // (1.5.69, the user) the QR log page: the probe log and the warnings' recording, each On / Off; (1.5.90) the AR navigation log again; (1.5.110, the user) the power-off log in its place; (1.5.111) that gone too
    { const { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), spec = require(path.join(path.resolve(process.argv[2]), 'source/javascript/kit/app-spec.json')), vals = {};
      spec.settings.forEach((x) => { vals[x.key] = x.default; }); const page = new SettingsPage({ schema: spec.settings, get: (k) => vals[k], set: (k, v) => { vals[k] = v; }, onChange() {} }, () => {}, 't');
      page.selectTab(0); page.open = 'qrLogs'; const cv = new Canvas(1600, 520); page.draw(cv, '', {}); const ids = (cv.targets || []).map((t) => t.id);
      assert(ids.includes('probelog-on') && !ids.some((x) => /^roadlog/.test(x)) && !ids.includes('powerlog-on') && !ids.includes('arlog-on'), ids.join());
      (cv.targets.find((t) => t.id === 'probelog-on').act)(); assert.strictEqual(page.config().probeLog, 'on');
      vals.powerCheck = 'on'; assert.strictEqual(page.config().powerCheck, 'off', '(1.5.111) the power-off check stays off'); }
    // (1.5.67, the user: "the text's size still does not change") the guidance text at the HUD's right edge grows inwards
    { const { SettingsPage } = require(js + '/settings-ui'), spec = require(path.join(path.resolve(process.argv[2]), 'source/javascript/kit/app-spec.json')), vals = {};
      spec.settings.forEach((x) => { vals[x.key] = x.default; }); vals.hudDesign = 'rl-arnav'; const D = require(js + '/display-config');
      const page = new SettingsPage({ schema: spec.settings, get: (k) => vals[k], set: (k, v) => { vals[k] = v; }, onChange() {} }, () => {}, 't');
      page.selectTab(0); page.focus = page.keys().indexOf('hudPlace'); page.activate(); page.layoutKind = 'features'; page.placeDisplay = 'hud'; page.open = 'layout';
      ['Text', 'Direction'].forEach((key) => { page.selectLayoutPart(page.layoutParts().findIndex((p) => p.key === key), true);
        const w0 = D.navRect(page.config(), key).w; for (let k = 0; k < 4; k++) page.adjust(2, 1); const r = D.navRect(page.config(), key);
        assert(r.w > w0 && r.x + r.w <= 681, key + ' larger, inside: ' + w0 + ' -> ' + JSON.stringify(r)); }); }
    // (1.5.64, the user: "the whole layout smaller, the M mark too: the arrow did not change") the layout's own place / size
    { const D = require(js + '/display-config'), c0 = settings({ hudDesign: 'rl-arnav' }), c1 = settings({ hudDesign: 'rl-arnav', hudRpmGaugeWidthScale: 60, hudRpmGaugeHeightScale: 60, hudRpmGaugeOffsetX: 30, hudRpmGaugeOffsetY: -40 });
      const a0 = D.arNavRect(c0), a1 = D.arNavRect(c1), p1 = D.arPlaceRect(c1);
      assert(a1.w === 127 && a1.h === 85 && a1.x === a0.x + 43 + 30 && Math.abs(a1.y - (380 - 200 * 0.6 + 44 * 0.6 - 80)) <= 1, 'the arrow follows the whole layout: ' + JSON.stringify(a1));
      assert(p1.w === 156 && p1.y + p1.h <= a1.y, 'the name over it, smaller too: ' + JSON.stringify(p1));
      assert.deepStrictEqual(D.arNavRect(settings({ hudDesign: 'rl-standard', hudRpmGaugeWidthScale: 60 })), a0, 'another layout: the arrow its own'); }
    // (1.5.63, the user: "the AR navigation shows only with the M mark shown") the M mark hidden: the arrow still drawn
    { const D = require(js + '/display-config'), s2 = st('rl-arnav', ar); s2.config = settings({ hudDesign: 'rl-arnav', hudNavigationEnabled: true, hudRlMarkHidden: true });
      assert(D.faceVisible(s2.config, 'hud'), 'the layout shown without its M mark'); assert(blue(HUD.draw(s2), 180) - blue(off, 180) > 200, 'the arrow drawn without the M mark');
      assert(!D.faceVisible(settings({ hudDesign: 'rl-arnav', hudRpmGaugeHidden: true }), 'hud'), 'the whole layout hidden: not shown'); }
}
console.log('ar-nav-layout: ok');
