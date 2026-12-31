'use strict';
// phone app 1.46 (the user: "several chosen cannot be sized"): the chosen parts of the Decorate tab grow and shrink as one picture, on
// designs of each kind and both HUDs.
// Usage: node phone-sizes.test.js <built stage>
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const D = require(path.join(root, 'display-config')), S = (x) => JSON.stringify(x), { Engine } = require('../../native/hud-message/web/engine');
const mid = (e, id) => { const l = e.rects(e.part(id)), x = Math.min(...l.map((r) => r.x)), y = Math.min(...l.map((r) => r.y)), x2 = Math.max(...l.map((r) => r.x + r.w)), y2 = Math.max(...l.map((r) => r.y + r.h)); return { x, y, x2, y2, w: x2 - x, h: y2 - y, cx: (x + x2) / 2, cy: (y + y2) / 2 }; };
let grew = 0, shrank = 0, slow = 0, near = 0;
[false, true].forEach((small) => new Engine(null, small).designs().filter((d) => ['none', 'jam-bar', 'standard', 'classic', 'arnav', 'music'].includes(d.id)).forEach((d) => {
    const pairs = (e) => { const l = e.layoutParts().filter((c) => c.on && e.rects(c).length).map((c) => c.id), f = e.features().filter((c) => c.on && e.rects(c).length).map((c) => c.id); return [f.slice(0, 2), f, l.slice(1, 3), l.slice(1, 2).concat(f.slice(0, 1)), l.slice(0, 1).concat(f.slice(1, 2))].filter((x) => x.length > 1); };
    const n = pairs((() => { const e = new Engine(null, small); e.setDesign(d.id); return e; })()).length;
    for (let i = 0; i < n; i++) [-30, 30].forEach((by) => {
        const e = new Engine(null, small); e.setDesign(d.id); const top = e.history.length; e.several(true); pairs(e)[i].forEach((id) => e.pick(id)); const ids = e.many.slice(), z = e.size(), was = S(e.values()), m = [d.id, small, ids, by].join(' '); if (ids.length < 2) return; assert(z, m);
        const p = ids.map((id) => mid(e, id)), others = () => S(e.chips().filter((c) => c.feature && c.on && c.chip.p.kind !== 'msg' && !ids.includes(c.id)).map((c) => e.rects(c))), o = others(), V = D.HUD_VIEW;
        // as a slider is dragged: there in steps, one change to undo
        const t = Date.now(); for (let k = 5; k <= Math.abs(by); k += 5) e.setSize(z.v + Math.sign(by) * k); slow = Math.max(slow, (Date.now() - t) / (Math.abs(by) / 5)); const got = e.size().v, q = ids.map((id) => mid(e, id)), why = e.why(); e.settle();
        if (by < 0) assert.strictEqual(got, Math.max(z.lo, z.v + by), m + ': smaller always goes'); else if (got !== z.v + by) assert(why, m + ': says why'); if (got === z.v) { assert.strictEqual(S(e.values()), was, m); return; } if (by > 0) grew++; else shrank++;
        const f = got / z.v; q.forEach((r, k) => { assert(by > 0 ? r.w >= p[k].w : r.w <= p[k].w, m + ': each one'); assert(r.x >= Math.min(V.x, ...p.map((x) => x.x)) - 5 && r.x2 <= Math.max(V.x + V.w, ...p.map((x) => x.x2)) + 5 && r.y >= Math.min(V.y, ...p.map((x) => x.y)) - 5 && r.y2 <= Math.max(V.y + V.h, ...p.map((x) => x.y2)) + 5, m + ': in view ' + S(r)); });
        // the gaps: by the same factor when there is room for it, never more, and never on the other side
        const span = (l, a, b) => Math.max(...l.map((r) => r[b])) - Math.min(...l.map((r) => r[a])), room = span(p, 'x', 'x2') * f < V.w - 30 && span(p, 'y', 'y2') * f < V.h - 30;
        if (by > 0) for (let k = 1; k < q.length; k++) ['cx', 'cy'].forEach((c) => { const gap = p[k][c] - p[0][c], now = q[k][c] - q[0][c]; if (room) { near++; assert(Math.abs(now - gap * f) <= 9, m + ': the gaps keep their proportion ' + now + ' ' + gap * f); } });
        if (!ids.some((id) => id[0] === 'l')) assert.strictEqual(others(), o, m + ': the others stay');
        assert.strictEqual(e.history.length, top + 1, m); assert.deepStrictEqual(e.many, ids); e.undo(); assert.strictEqual(S(e.values()), was, m + ': one undo');
    });
}));
{   // different sizes: the largest one's is shown, both by the same factor; there and back in one drag is no change
    const e = new Engine(null, false), [a, b] = ['Headway', 'Weather'].map((k) => e.features().find((c) => c.key === k)), k = [a, b].map((c) => c.chip.p.scale); [80, 100].forEach((v, i) => { e.v[k[i]] = v; });
    e.several(true, a.id); e.pick(b.id); assert.strictEqual(e.size().v, 100); assert.strictEqual(e.size().lo, 65); const was = S(e.values()), n = e.history.length; e.setSize(75); assert.deepStrictEqual(k.map((x) => e.config()[x]), [60, 75]); e.setSize(100); e.settle(); assert.strictEqual(S(e.values()), was); assert.strictEqual(e.history.length, n);
    e.many = []; assert.strictEqual(e.size(), null); assert.strictEqual(e.setSize(120), false);
}
D.setSmallHud(false); assert(grew > 40 && shrank > 40 && near > 40, [grew, shrank, near].join());
console.log(`PASS: several parts sized together on the phone (${grew} grown, ${shrank} smaller, at most ${Math.round(slow)} ms a step)`);
