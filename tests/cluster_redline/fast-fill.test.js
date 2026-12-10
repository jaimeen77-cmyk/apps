'use strict';
// 1.5.105 (the user: the CPU; probe-2: the kit's fillPolys 3.9 % of the JS thread, the sort it calls 1.5 %): fast-convex.js
// fills fillPolys's shapes with the kit's arithmetic in the kit's order, so the pixels are the same byte for byte
// (random concave and several-polygon shapes, opaque and translucent, partly off the canvas, over random pixels).
// Usage: node fast-fill.test.js <built cluster_redline stage>
const assert = require('assert'), path = require('path'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const { Canvas } = require(root + '/kit/canvas'); require(root + '/component-canvas');
const fast = Canvas.prototype.fillPolys, kit = Canvas.prototype._kitFillPolys;
assert(Canvas.prototype._redlineFastFill && kit && fast !== kit, 'patched, the kit\'s kept');
let seed = 11; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const colors = ['#ff0000', '#00ff0080', '#12345678', '#ffffff', 'rgba(10,200,30,0.4)'];
for (let t = 0; t < 1200; t++) {
    const w = 20 + Math.floor(rnd() * 90), h = 15 + Math.floor(rnd() * 70), a = new Canvas(w, h), b = new Canvas(w, h);
    for (let i = 0; i < a.d.length; i++) { const v = rnd() < 0.3 ? 0 : Math.floor(rnd() * 256); a.d[i] = v; b.d[i] = v; }
    const polys = [], np = 1 + Math.floor(rnd() * 3);
    for (let q = 0; q < np; q++) { const k = 3 + Math.floor(rnd() * 7), pts = [];
        for (let i = 0; i < k; i++) pts.push([rnd() * (w + 20) - 10, rnd() * (h + 20) - 10]);
        if (rnd() < 0.2) pts.push([pts[0][0], pts[0][1] + 3]);   // a level edge, a vertex on a sub-row
        polys.push(pts); }
    if (rnd() < 0.1) polys.push([[1, 1], [2, 2]]);   // too short: left out by both
    const c = colors[t % colors.length];
    fast.call(a, polys, c); kit.call(b, polys, c);
    assert(Buffer.compare(Buffer.from(a.d.buffer, a.d.byteOffset, a.d.byteLength), Buffer.from(b.d.buffer, b.d.byteOffset, b.d.byteLength)) === 0, 'the same pixels, shape ' + t);
}
// nothing to fill, off the canvas
{ const a = new Canvas(10, 10); assert.strictEqual(a.fillPolys([], '#fff'), a); assert.strictEqual(a.fillPolys([[[20, 20], [30, 20], [25, 30]]], '#fff'), a); assert(a.d.every((v) => v === 0)); }
// faster than the kit's on a thin slanted line across the HUD (a lane line's shape: a wide box, few pixels in it)
{ const a = new Canvas(800, 480), polys = [[[100, 470], [106, 470], [706, 10], [700, 10]]];
  const time = (fn) => { const t0 = process.hrtime(); for (let i = 0; i < 20; i++) fn.call(a, polys, '#ff000080'); const d = process.hrtime(t0); return d[0] * 1e3 + d[1] / 1e6; };
  time(fast); time(kit); const f = time(fast), k = time(kit);
  console.log('fillPolys thin line on 800x480: kit', k.toFixed(1), 'ms, ours', f.toFixed(1), 'ms (20 fills)'); assert(f < k, 'faster'); }
console.log('fast-fill: ok');
