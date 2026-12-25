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
assert.strictEqual(Engine.MOST, 6);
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
    e.designs().forEach((d) => { e.setDesign(d.id); assert.strictEqual(e.design(), d.id, d.name); const x = e.draw(); let lit = 0; for (let i = 3; i < x.face.d.length; i += 4) if (x.face.d[i]) lit++; assert(lit > 300 || /AR/.test(d.name), d.name + ' draws: ' + lit); e.layoutParts().filter((p) => p.on).forEach((p) => e.rects(p).forEach((r) => assert(inside(r), d.name + ', ' + p.name + ' in view'))); taken(e.values(), small, d.name); });
    e.suggest(); taken(e.values(), small, 'suggested');
});
// changed, saved and opened again: the same picture
const a = new Engine(null, false); a.setDesign(a.designs()[5].id); a.features().slice(0, 4).forEach((f) => a.toggle(f.id, true)); a.select(a.features()[0].id); a.setSize(130); a.settle(); const v = a.values(), b = new Engine(Engine.check(JSON.parse(JSON.stringify(v))), false);
assert.deepStrictEqual(b.values(), v); assert.deepStrictEqual(b.draw().layers.map((l) => [l.id, l.x, l.y, l.w, l.h]), a.draw().layers.map((l) => [l.id, l.x, l.y, l.w, l.h])); assert(Buffer.from(b.draw().face.d).equals(Buffer.from(a.draw().face.d)));
assert.strictEqual(Engine.check(null), null); assert.notStrictEqual(Engine.version('a'), Engine.version('b'));
console.log('PASS: the phone\'s Decorate tab: every design and feature on both HUDs, and the car takes what it saves');
