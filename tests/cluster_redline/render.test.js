'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const stage = path.resolve(process.argv[2] || path.join(__dirname, '../../dist/cluster_redline'));
const { draw, difference, W, H, layout: L } = require(path.join(stage, 'source/javascript/draw'));
const { settings } = require('../../apps/cluster_redline/policy');
const { Canvas } = require(path.join(stage, 'source/javascript/kit/canvas'));
const text = Canvas.prototype.text, labels = [];
Canvas.prototype.text = function(value, x, y, size) { labels.push({ value: String(value), x, y, size }); return text.apply(this, arguments); };
const normal = { rpm: 3400, gear: 'D4', shift: false, torqueNm: 380, powerPS: 227, torquePeak: 400, powerPeak: 250, config: settings({clusterAlertStyle:'bar'}) };
const face = draw(normal);
Canvas.prototype.text = text;
// (1.7.81) the bar in pieces of 500 rpm, a dark gap between two
{ let gaps = 0, dark = false; const y = 132, x1 = L.right - 10, full = draw(Object.assign({}, normal, { rpm: 0, config: settings({ clusterAlertStyle: 'bar' }) })); for (let x = L.left + 12; x < x1; x++) { const a = full.d[(y * W + x) * 4 + 3] < 120; if (a && !dark) gaps++; dark = a; } assert.strictEqual(gaps, 13, '7000 RPM uses exactly 14 cells (two per 1000)'); }
assert(labels.some((l) => l.value === '4' && l.size >= 90) && labels.some((l) => l.value === 'D' && l.size === 30), 'the gear, its letter small beside it');
assert(labels.some((l) => l.value === 'RPM' && l.y > L.bottom));
assert(labels.some((l) => l.value === 'Boost'));
assert(labels.some((l) => l.value === 'Torque'));
assert.deepStrictEqual([...new Set(labels.filter((l) => l.y === 189).map((l) => l.value))], ['0', '1', '2', '3', '4', '5', '6', '7']);
assert(!labels.some((l) => /REDLINE|SHIFT|SPORT|변속|레드라인/.test(l.value)));
function px(cv, x, y) { return Array.from(cv.d.slice((y * W + x) * 4, (y * W + x) * 4 + 4)); }
for (const point of [[0, 0], [50, 240], [1030, 240], [W - 1, H - 1], [544, 300]]) assert.strictEqual(px(face, point[0], point[1])[3], 0, 'empty widget space must preserve stock cluster');
let visible = 0;
for (let i = 3; i < face.d.length; i += 4) if (face.d[i]) visible++;
assert(visible < W * H * 0.25, 'must not reintroduce an opaque rectangular background');
{ const p = px(face, 250, 70); assert(p[3] > 200 && Math.max(p[0], p[1], p[2]) < 60, 'the unlit alert line is dark: ' + p); }
const partial = draw(Object.assign({}, normal, { rpm: 5000, gear: 'S4' }));
assert(px(partial, 250, 70)[1] > 100);
assert(Math.max(...px(partial, 840, 70).slice(0, 3)) < 60);
function redDigits(cv) {
    let n = 0;
    for (let y = 205; y < 285; y++) for (let x = 300; x < 800; x++) {
        const i = (y * W + x) * 4;
        if (cv.d[i] > 220 && cv.d[i + 1] < 80 && cv.d[i + 2] < 80) n++;
    }
    return n;
}
const before = draw(Object.assign({}, normal, { rpm: 1990, gear: 'S4', config: settings({ engineProfile: 'diesel', shiftGoal: 'eco' }) }));
const alert = draw(Object.assign({}, normal, { rpm: 2000, shift: true, gear: 'S4', config: settings({ engineProfile: 'diesel', shiftGoal: 'eco' }) }));
assert.strictEqual(redDigits(before), 0); assert(redDigits(alert) > 200, 'configured shift threshold colors the actual RPM digits red');
const redzone = draw(Object.assign({}, normal, { rpm: 6200 }));
const rx = Math.round(L.left + (L.right - L.left - L.slant) * 6100 / 7000 + 7);
const tint = px(redzone, rx, 132);
assert(tint[0] > tint[1] && tint[2] > tint[1], 'filled high RPM stays pink/purple as it approaches red at7000');
assert.strictEqual(redDigits(redzone), 0);
const a = Buffer.from(face.d), b = Buffer.from(draw(Object.assign({}, normal, { rpm: 6500, shift: true, gear: 'S4' })).d);
assert.strictEqual(a.length, W * H * 4); assert.strictEqual(difference(a, a).rects.length, 0);
const d = difference(a, b), copy = Buffer.from(a); let off = 0;
assert(d.rects.length > 0 && d.rects.length <= 12);
d.rects.forEach((r) => {
    assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H);
    for (let y = r.y; y < r.y + r.h; y++) { const bytes = r.w * 4; d.pixels.copy(copy, (y * W + r.x) * 4, off, off + bytes); off += bytes; }
});
assert(copy.equals(b)); assert.strictEqual(off, d.pixels.length);
if (JSON.parse(fs.readFileSync(path.join(stage, 'source/javascript/kit/locale.json'))).language === 'ko') {
const atlas = JSON.parse(fs.readFileSync(path.join(stage, 'source/javascript/kit/fonts/korean.json'))).sizes[0].glyphs;
const src = ['app.js', 'draw.js', 'policy.js', 'kit/app-spec.json', 'kit/locale.json'].map((f) => fs.readFileSync(path.join(stage, 'source/javascript', f), 'utf8')).join('\n');
for (const ch of src) if (/[가-힣]/.test(ch)) assert(atlas[ch.charCodeAt(0)], 'Missing Korean glyph: ' + ch);
}
console.log('PASS: transparent stock-preserving face, compact layout, 14 RPM cells, a dark unlit alert line, shift digits, D4/S4, exact alpha-aware frame deltas and Korean glyphs');
