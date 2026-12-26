'use strict';
// phone app 1.25 (the user: fine moves with X, Y and four arrows): Engine.nudge and Engine.spot of the Decorate tab, for every part of
// every design on both HUDs.
// Usage: node phone-nudge.test.js <built stage>
const assert = require('assert'), fs = require('fs'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const D = require(path.join(root, 'display-config')), S = (x) => JSON.stringify(x), { Engine } = require('../../native/hud-message/web/engine'), PS = require(path.join(root, 'phone-screens')), P = require(path.join(root, 'policy'));
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/app.json'), 'utf8')).settings, KEYS = PS.keys(schema, P.DEFAULTS), CH = PS.choicesOf(schema), dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; };
const taken = (v, small, m) => { const l = PS.checkList([{ id: 'a', name: 'n', small, savedAt: 1, values: JSON.parse(JSON.stringify(v)) }], KEYS, dof, CH); assert.strictEqual(l.length, 1, m); assert.deepStrictEqual(l[0].values, v, m + ': the car takes every value as it is'); };
[false, true].forEach((small) => new Engine(null, small).designs().forEach((d) => {   // a press moves by one, alone in its direction; back; held at the edge; one undo
    const e = new Engine(null, small); e.setDesign(d.id); const top = e.history.length;
    e.chips().filter((c) => c.on && (!c.feature || d.id === 'standard' || d.id === 'arnav' || d.id === 'jam-bar')).forEach((c) => {
        const name = d.name + ', ' + c.name; e.select(c.id); const at = e.spot(), was = S(e.values()); if (!at) return; const r0 = e.rects(e.part(c.id))[0];
        [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([x, y]) => { const p = e.spot(), r = e.rects(e.part(c.id))[0]; if (!e.nudge(x, y)) { assert.deepStrictEqual(e.spot(), p, name + ': kept at the edge'); return; } const q = e.spot(), n = e.rects(e.part(c.id))[0]; assert((q.x - p.x) * x > 0 || (q.y - p.y) * y > 0, name); assert.strictEqual(x ? q.y : q.x, x ? p.y : p.x, name + ': one direction'); assert(Math.abs(q.x - p.x) + Math.abs(q.y - p.y) <= 3, name + ': small steps'); const by = x ? (n.x - r.x) * x : (n.y - r.y) * y; assert(by > 0 && by <= 2, name + ' moves by ' + by); });
        if (d.id === 'standard') { let n = 0; while (e.nudge(-1, 0) && n < 900) n++; assert(n < 900, name + ' stops'); } const V = D.HUD_VIEW, l = Math.min(...e.rects(e.part(c.id)).map((r) => r.x)); assert(l >= Math.min(V.x, r0.x) - 1, name + ' in view: ' + l); taken(e.values(), small, name);
        if (e.history.length > top) e.undo(); assert.strictEqual(S(e.values()), was, name + ': one undo'); assert.strictEqual(e.history.length, top);
    });
    e.select(null); assert.strictEqual(e.spot(), null); assert.strictEqual(e.nudge(1, 0), false);
})); D.setSmallHud(false);
console.log('PASS: the phone\'s arrows: every part by one, held at the edge, one undo');
