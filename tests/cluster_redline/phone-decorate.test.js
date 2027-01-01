'use strict';
// phone app 1.13 (the user: the HUD's design, layout and items chosen on the phone, small and large HUD apart): the Decorate
// tab's engine (native/hud-message/web/engine.js) runs on the car app's own code. Every design and feature draws on both HUDs, and
// what it saves is what the car takes over. (The page itself: tried in a browser by hand, bundle.js.)
// Usage: node phone-decorate.test.js <built stage>
const assert = require('assert'), fs = require('fs'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const { Engine } = require('../../native/hud-message/web/engine'), PS = require(path.join(root, 'phone-screens')), P = require(path.join(root, 'policy'));
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/app.json'), 'utf8')).settings, KEYS = PS.keys(schema, P.DEFAULTS), CH = PS.choicesOf(schema), dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; };
const taken = (v, small, m) => { const l = PS.checkList([{ id: 'a', name: 'n', small, savedAt: 1, values: JSON.parse(JSON.stringify(v)) }], KEYS, dof, CH); assert.strictEqual(l.length, 1, m); assert.deepStrictEqual(l[0].values, v, m + ': the car takes every value as it is'); };
assert.strictEqual(Engine.MOST, 8);
[false, true].forEach((small) => {
    const e = new Engine(null, small), V = e.draw().view; assert(small ? V.w > V.h * 3 : V.w < V.h * 2.2, 'each HUD in its own shape');
    const inside = (r) => { const x = r.x + r.w / 2, y = r.y + r.h / 2; return x > V.x && x < V.x + V.w && y > V.y && y < V.y + V.h; };
    // every feature, alone: drawn, chosen, moved, back
    e.features().filter((f) => f.on).forEach((f) => e.toggle(f.id, false)); assert(!e.features().some((f) => f.on), 'all off');
    const bare = e.draw().layers.length;
    e.features().forEach((f) => {
        e.toggle(f.id, true); e.select(f.id); assert(e.features().find((x) => x.id === f.id).on, f.name + ' on'); const d = e.draw(); assert(d.sel && d.sel.rects.length, f.name + ' has a place');
        const was = JSON.stringify(e.rects(e.part(f.id))), m = e.dragStart(); if (m) { e.drag(m, small ? -12 : -20, small ? -6 : -10); e.settle(); assert.notStrictEqual(JSON.stringify(e.rects(e.part(f.id))), was, f.name + ' moves'); e.undo(); assert.strictEqual(JSON.stringify(e.rects(e.part(f.id))), was, f.name + ' back'); }
        e.toggle(f.id, false);
    });
    assert.strictEqual(e.draw().layers.length, bare);
    e.designs().forEach((d) => { e.setDesign(d.id); assert.strictEqual(e.design(), d.id, d.name); const x = e.draw(); let lit = 0; for (let i = 3; i < x.face.d.length; i += 4) if (x.face.d[i]) lit++; assert(d.id === 'none' ? lit > 0 === !!e.features().find((f) => f.key === 'Direction').on : lit > 300 || /AR/.test(d.name), d.name + ' draws: ' + lit); e.layoutParts().filter((p) => p.on).forEach((p) => e.rects(p).forEach((r) => assert(inside(r), d.name + ', ' + p.name + ' in view'))); taken(e.values(), small, d.name); });
    assert(e.stock().every((r) => inside(r)), 'the car\'s own things in view'); e.suggest(); taken(e.values(), small, 'suggested');
});
// changed, saved and opened again: the same picture
const a = new Engine(null, false); a.setDesign(a.designs()[5].id); const four = a.features().filter((f) => ['Headway', 'Light', 'Weather', 'LaneLines'].includes(f.key)); four.forEach((f) => a.toggle(f.id, true)); a.select(four.find((f) => f.key === 'Headway').id); a.setSize(130); a.settle(); const v = a.values(), b = new Engine(Engine.check(JSON.parse(JSON.stringify(v))), false);
assert.deepStrictEqual(b.values(), v); assert.deepStrictEqual(b.draw().layers.map((l) => [l.id, l.x, l.y, l.w, l.h]), a.draw().layers.map((l) => [l.id, l.x, l.y, l.w, l.h])); assert(Buffer.from(b.draw().face.d).equals(Buffer.from(a.draw().face.d)));
// (마리아: "does it not differ from the car?") moved and resized on the phone, taken over by a car that had other places: the car's own
// painter gives the very same picture, and each feature lies at the same place with the same size
const { SettingsPage } = require(path.join(root, 'settings-ui')), { Canvas } = require(path.join(root, 'kit/canvas')), D = require(path.join(root, 'display-config')), AB = require(path.join(root, 'arrange-boxes'));
let same = 0;
[false, true].forEach((small) => new Engine(null, small).designs().forEach((d, n) => {
    const e = new Engine(null, small); e.setDesign(d.id); e.features().forEach((f) => { if (!f.on) e.toggle(f.id, true); });
    e.chips().forEach((c, i) => { e.select(c.id); const m = e.dragStart(); if (m) { e.drag(m, (i * 7 + n * 5) % 40 - 20, (i * 11 + n * 3) % 30 - 15); e.settle(); } if (i % 3 === n % 3 && e.size()) { e.setSize(80 + (i * 10 + n * 5) % 60); e.settle(); } }); e.select(null);
    const o = {}; schema.forEach((x) => { o[x.key] = x.default; }); Object.assign(o, { hudDesign: 'rl-gg', hudOffsetX: 40, hudOffsetY: -10, hudHeadwayOffsetX: 60, hudWeatherScale: 150, hudRpmGaugeOffsetY: 12 });
    const settings = { schema, get: (k) => o[k], set: (k, x) => { o[k] = x; }, setMany: (x) => { Object.assign(o, x); }, onChange() {} }, page = new SettingsPage(settings, () => {}, '1'), live = { smallHud: small, phoneScreens: { on: true, list: PS.checkList([{ id: 'a', name: 'n', small, savedAt: 1, values: JSON.parse(JSON.stringify(e.values())) }], KEYS, dof, CH) } };
    const tap = (id) => { const cv = new Canvas(1600, 520); page.draw(cv, '', live); const t = cv.targets.find((x) => x.id === id); assert(t, id); (t.act || t.run)(); }; page.selectTab(0); page.focus = page.keys().indexOf('hudPlace'); page.activate(); tap('place-phone'); tap('phone-0');
    const cfg = P.settings(o), phone = e.draw(); assert.strictEqual(D.isSmallHud(), small); assert(Buffer.from(Engine.face(cfg).d).equals(Buffer.from(phone.face.d)), d.name + ': the same picture in the car');
    e.features().filter((f) => f.on).forEach((f) => { same++; assert.deepStrictEqual([].concat(AB.rectOf(cfg, f.chip.p.kind, f.key) || []), e.rects(f), d.name + ', ' + f.name + ' at the same place'); });
}));
D.setSmallHud(false); assert(same > 500, String(same));
// 1.14 (the user: "readouts 1, 2 ... do not move one by one, the ACC does not move, only both sides can be chosen, 3 and 4 run into each
// other on AR"): every part of every design that is on has a place, moves, and moves alone; so does each side
const S = (x) => JSON.stringify(x), READOUT = /^(RlRead[A-D]|Aux(Left|Right))$/, LISTS = [['oil', 'coolant', 'boost', 'outside'], ['oil', 'coolant', 'avgSpeed', 'economy'], ['economy', 'boost', 'torque', 'avgSpeed']]; let moved = 0;
[false, true].forEach((small) => new Engine(null, small).designs().forEach((d) => [1, 2, 4].forEach((n) => {
    const e = new Engine(null, small); e.setDesign(d.id); if (e.aux().none && n > 1) return; e.v.hudAuxConfig = JSON.stringify({ mode: 'values', items: LISTS[n % 3].slice(0, n) });
    const parts = e.layoutParts().filter((p) => p.on), at = {}; parts.forEach((p) => { at[p.id] = S(e.rects(p)); }); assert(e.aux().none || n === 1 || parts.filter((p) => READOUT.test(p.key)).length === n, d.name + ' ' + n);
    parts.forEach((p) => {
        const name = d.name + ' ' + n + ', ' + p.name, r = e.rects(p)[0]; assert(r, name + ' has a place'); e.select(p.id); const m = e.dragStart(); assert(m, name + ' can be dragged'); e.drag(m, r.x > 400 ? -24 : 24, r.y > 240 ? -16 : 16); e.settle(); assert.notStrictEqual(S(e.rects(e.part(p.id))), at[p.id], name + ' moves'); moved++;
        if (READOUT.test(p.key)) parts.filter((q) => q.id !== p.id && q.key !== 'RlRead').forEach((q) => assert.strictEqual(S(e.rects(e.part(q.id))), at[q.id], name + ' moves alone, not ' + q.name)); e.undo();
    });
})));
assert(moved > 500, String(moved)); D.setSmallHud(false);
['gg', 'music'].forEach((k) => { const e = new Engine(null, false); e.setDesign(k); assert.strictEqual(e.aux().none, true, k + ' has no readouts: none to choose'); });
{   // the finger: a readout chosen does not hold on to the one beside it; a whole is dragged whole, a tap on it chooses the part under it
    const e = new Engine(null, false), mid = (id) => { const r = e.rects(e.part(id))[0]; return [r.x + r.w / 2, r.y + r.h / 2]; }; e.setDesign('jam-bar'); e.v.hudAuxConfig = '{"mode":"values","items":["oil","coolant","boost","outside"]}';
    ['A', 'B', 'C', 'D'].forEach((a) => ['A', 'B', 'C', 'D'].forEach((b) => { e.select('l:RlRead' + a); assert.strictEqual(e.grab(...mid('l:RlRead' + b)).key, 'RlRead' + b, a + ' chosen, ' + b + ' touched'); }));
e.setDesign('standard'); const p = mid('l:RlReadB'), keys = (n) => { const l = []; for (let i = 0; i < n; i++) { const t = e.tapped(...p); assert(t); e.select(t.id); l.push(t.key); } return l; };
    e.select('l:RpmGauge', false); assert.strictEqual(e.grab(...p).key, 'RlReadB', 'the layout taken in the picture: a readout in it goes by itself'); e.select('l:RlReadB', false); assert.deepStrictEqual(keys(3), ['RlRead', 'RpmGauge', 'RlReadB'], 'a tap again: the next one lying there');
    ['RpmGauge', 'RlRead'].forEach((k) => { e.select('l:' + k); assert.strictEqual(e.grab(...p).key, k, k + ' chosen in the list: moved whole'); });
}
{   // 1.16 (the user: "what lies in the large AR navigation box always gets the whole chosen"): each feature in it is dragged from the
    // picture whatever was chosen there, the box from where nothing else lies; its two equal boxes are one there
    const e = new Engine(null, false), mid = (c) => { const r = e.rects(c)[0]; return [r.x + r.w / 2, r.y + r.h / 2]; }; e.setDesign('arnav'); const ar = e.chips().find((c) => c.key === 'ArNav').id, box = e.rects(e.part(ar))[0], on = e.chips().filter((c) => c.on && c.feature && e.rects(c).length && D.overlaps(Object.assign({ w: 1, h: 1 }, ((m) => ({ x: m[0], y: m[1] }))(mid(c))), box) && (e.sel = null, (e.at(...mid(c)) || {}).id === c.id)); assert(on.length >= 1, 'features in the box');
    e.select(ar, false); on.forEach((c) => assert.strictEqual(e.grab(...mid(c)).id, c.id, c.name)); assert(!e.under(box.x + 3, box.y + 3).some((n) => n.c.key === 'RpmGauge')); assert.strictEqual(e.grab(box.x + 3, box.y + 3).key, 'ArNav');
    e.select(ar); on.forEach((c) => assert.strictEqual(e.grab(...mid(c)).key, 'ArNav', 'held')); const x = mid(on[0]); e.select(on[0].id, false); const seen = []; for (let i = 0; i < 6; i++) { const t = e.tapped(...x); if (!t) break; e.select(t.id); seen.push(t.key); } assert(seen.includes('ArNav') && seen.includes(on[0].key), String(seen));
}
['Turn', 'Blind'].forEach((k) => {   // each side by itself: moved, off, on; both off is the feature off, and on again it has both
    const e = new Engine(null, false), f = () => e.features().find((x) => x.key === k), id = (s) => 'f:' + k + s, R2 = (s) => S(e.rects(e.part(id(s)))); if (f().on) e.toggle(f().id, false); assert.strictEqual(e.sides(f()).length, 0); e.toggle(f().id, true); assert.deepStrictEqual(e.sides(f()).map((x) => x.key), [k + 'Left', k + 'Right']);
    const l = R2('Left'), r = R2('Right'); e.select(id('Left')); const m = e.dragStart(); e.drag(m, 30, 12); e.settle(); assert.notStrictEqual(R2('Left'), l); assert.strictEqual(R2('Right'), r, k + ': the right one stays');
    const n = () => e.draw().layers.filter((x) => x.id.indexOf(k) === 0).length, both = n(); e.toggle(id('Left'), false); assert.deepStrictEqual(e.sides(f()).map((x) => x.on), [false, true]); assert(n() < both, k + ': one drawn'); e.toggle(id('Left'), true); assert.strictEqual(n(), both);
    e.toggle(id('Left'), false); e.toggle(id('Right'), false); assert.strictEqual(f().on, false); assert.strictEqual(n(), 0); e.toggle(f().id, true); assert.deepStrictEqual(e.sides(f()).map((x) => x.on), [true, true]);
});
{   // (1.58, the user) the stock ACC area: the car's, shown and never moved or sized here, in no screen
    const e = new Engine(null, false), has = (x) => PS.ACC.filter((k) => k in x.values()).length, box = (x) => x.stock().find((r) => r.name === '순정 ACC'), at = () => S(e.rects(e.part('f:Acc'))); assert.strictEqual(has(e), 0); e.select('f:Acc'); assert(e.part('f:Acc').on);
    const plain = ({ x, y, w, h }) => ({ x, y, w, h }); assert.deepStrictEqual(plain(box(e)), D.ACC_AREA, 'no car yet: the measured place'); const car = { hudAccOffsetX: -60, hudAccOffsetY: 40, hudAccScale: 110 }; e.carAcc(car); assert.deepStrictEqual(plain(box(e)), plain(D.accRect(Object.assign({}, D.defaults, car))), 'the car\'s'); assert.strictEqual(at(), S([plain(box(e))]));
    const was = at(); assert.strictEqual(e.dragStart(), null); assert(!e.nudge(1, 0)); assert.strictEqual(e.size(), null); assert.strictEqual(e.spot(), null); assert.strictEqual(e.axes(), false); e.setSize(130); e.first(); assert.strictEqual(at(), was); assert.strictEqual(has(e), 0);
    e.several(true, 'f:Acc'); assert.strictEqual(e.chosen().length, 0); assert.strictEqual(e.pick('f:Acc').fixed, true); e.several(false); e.setDesign('rings'); e.undo(); assert.strictEqual(at(), was, 'undo leaves it');
    const old = new Engine(Object.assign(e.values(), { hudAccOffsetX: 90, hudAccScale: 150 }), false); assert.deepStrictEqual(plain(box(old)), D.ACC_AREA, 'one a phone app before put in is not used'); assert.strictEqual(has(old), 0);
    assert(!PS.ACC.some((k) => k in PS.fitted({ small: false, values: Object.assign(e.values(), car) }, false)), 'the car keeps its own'); e.select('f:Acc'); e.toggle('f:Acc', false); assert.strictEqual(e.part('f:Acc').on, false, 'its switch stays');
}
[false, true].forEach((small) => new Engine(null, small).designs().filter((d) => d.id !== 'none').forEach((d) => {   // 1.15 (the user: "no M mark to add or move, no nixie digits"): the M mark on, moved, sized, off; the nixie digits
    const e = new Engine(null, small), x = (id) => e.extras().find((o) => o.id === id), name = d.name + (small ? ', small' : ''); e.setDesign(d.id); assert.strictEqual(x('mark').on, false); assert.strictEqual(e.markPart(), null); const V = e.draw().view, off = Buffer.from(e.draw().face.d);
    e.setExtra('mark', true); const m = e.markPart(); assert(m && m.on, name + ': a part of the layout'); assert.strictEqual(e.sel, m.id, 'chosen'); const r = e.rects(m)[0]; assert(r && r.x >= V.x && r.y >= V.y && r.x + r.w <= V.x + V.w && r.y + r.h <= V.y + V.h, name + ' in view ' + JSON.stringify(r)); assert(!Buffer.from(e.draw().face.d).equals(off), name + ' drawn');
    const s = e.dragStart(); assert(s, name + ' dragged'); e.drag(s, r.x > 400 ? -30 : 30, 20); e.settle(); assert.notStrictEqual(S(e.rects(e.markPart())), S([r]), name + ' moves'); e.setSize(130); e.settle(); assert.strictEqual(e.size().v, 130, name); taken(e.values(), small, name + ', M mark');
    { const was = Buffer.from(e.draw().face.d); e.setExtra('old', true); assert(x('old').on && e.oldOn()); taken(e.values(), small, name + ', earlier look'); assert.strictEqual(PS.screenOf(e.values()).layout.hudRlOldHidden, false); if (d.id === 'needle' || d.id === 'jam-bar' || d.id === 'ramp') assert(!Buffer.from(e.draw().face.d).equals(was), name + ': drawn as before'); e.undo(); assert(!e.oldOn()); }   // 1.61
    e.setExtra('mark', false); assert.strictEqual(e.markPart(), null); assert.strictEqual(e.sel, null); if (d.id === 'music') { assert.strictEqual(x('nixie'), undefined); return; }
    e.setExtra('nixie', true); assert(x('nixie').on); const v = e.values(); taken(v, small, name + ', nixie'); assert.strictEqual(PS.screenOf(v).layout.hudRlNixieHidden, false, 'a drive mode takes it with the layout'); if (d.id === 'standard' || d.id === 'jam-bar') assert(!Buffer.from(e.draw().face.d).equals(off), name + ' drawn'); e.undo(); assert(!x('nixie').on);
})); D.setSmallHud(false);
assert.strictEqual(Engine.check(null), null); assert.notStrictEqual(Engine.version('a'), Engine.version('b'));
console.log('PASS: the phone\'s Decorate tab: every design and feature on both HUDs, and the car takes what it saves');
