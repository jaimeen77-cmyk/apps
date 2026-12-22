'use strict';
// (1.6.17, the user: "the cluster filled with the music picture, no gear, the sides blurred"; 1.6.18 the title at the top left) the cluster's Music layout:
// the album cover (the helper's RGB square, 192 x 192 from helper 0.14.17) at the centre display's full height in the
// middle, and both sides the same picture blurred and darkened, so the whole display takes the cover's colours. No gear. Drawn once for each new cover (render-state.js keys it by the cover alone); with no music at all the cluster
// gives way to its own screen (outputs.js).
const W = 1088, H = 480, PAUSE_DIM = 0.45, DIM = 0.45, GRID_W = 24, PASSES = 2;
const isNum = (x) => typeof x === 'number' && isFinite(x);
function ok(img) { return !!(img && img.rgb && isNum(img.w) && isNum(img.h) && img.w > 1 && img.h > 1 && img.rgb.length >= img.w * img.h * 3); }
/** One channel of the picture at (u, v) in its pixels, bilinear. */
function at(img, u, v, c) {
    const mw = img.w - 1.001, mh = img.h - 1.001; u = u < 0 ? 0 : u > mw ? mw : u; v = v < 0 ? 0 : v > mh ? mh : v;
    const x = u | 0, y = v | 0, fx = u - x, fy = v - y, w = img.w, p = img.rgb, i = (y * w + x) * 3 + c, j = i + w * 3;
    return (p[i] * (1 - fx) + p[i + 3] * fx) * (1 - fy) + (p[j] * (1 - fx) + p[j + 3] * fx) * fy;
}
/** The picture's middle band with the display's shape, averaged down to a small grid and blurred: {w, h, rgb}. */
function blurred(img, w, h) {
    const gw = GRID_W, gh = Math.max(2, Math.round(GRID_W * h / w)), bh = Math.min(img.h, img.w * h / w), y0 = (img.h - bh) / 2;
    let g = new Float32Array(gw * gh * 3);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) for (let c = 0; c < 3; c++) g[(y * gw + x) * 3 + c] = at(img, (x + 0.5) * img.w / gw - 0.5, y0 + (y + 0.5) * bh / gh - 0.5, c);
    for (let p = 0; p < PASSES; p++) { const o = new Float32Array(g.length);
        for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) for (let c = 0; c < 3; c++) { let s = 0, n = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue; s += g[(Y * gw + X) * 3 + c]; n++; }
            o[(y * gw + x) * 3 + c] = s / n; }
        g = o; }
    return { w: gw, h: gh, rgb: g };
}
/** The note on a dark square (a song with no picture), as the HUD's Music layout draws it. */
function note(cv, x, y, s) {
    cv.fillRect(x, y, s, s, [38, 40, 46, 255]); const n = s * 0.36, cx = x + s / 2 - n * 0.15, cy = y + s / 2 + n * 0.45, col = [205, 205, 205, 255];
    cv.circle(cx, cy, n * 0.3, col); cv.fillRect(cx + n * 0.22, cy - n * 1.2, n * 0.14, n * 1.2, col); cv.fillRect(cx + n * 0.22, cy - n * 1.2, n * 0.6, n * 0.16, col);
}
// (1.6.27, the user: the cluster's Music a second behind the HUD's music notice on a new song) the picture (the cover and
// its blurred sides) kept for each size and drawn again only for a new cover: a new title copies it and writes the title;
// the picture's loops work from tables of each column's and row's place in the cover (the same pixels as at())
const bases = new Map();
function axis(n, scale, max) { const i = new Int32Array(n), f = new Float32Array(n), m = max - 1.001; for (let k = 0; k < n; k++) { let u = (k + 0.5) * scale - 0.5; u = u < 0 ? 0 : u > m ? m : u; i[k] = u | 0; f[k] = u - i[k]; } return { i, f }; }
function picture(img, w, h) {
    const { Canvas } = require('./kit/canvas'), cv = new Canvas(w, h), d = cv.d, s = Math.min(w, h), x0 = Math.round((w - s) / 2), y0 = Math.round((h - s) / 2);
    if (!ok(img)) { cv.clear([0, 0, 0, 255]); note(cv, x0, y0, s); return cv; }
    const b = blurred(img, w, h), BX = axis(w, b.w / w, b.w), BY = axis(h, b.h / h, b.h), CX = axis(s, img.w / s, img.w), CY = axis(s, img.h / s, img.h), p = img.rgb, g = b.rgb, rw = img.w * 3, gw = b.w * 3;
    for (let y = 0; y < h; y++) { const inY = y >= y0 && y < y0 + s, by = BY.i[y], fy = BY.f[y], g0 = by * gw, g1 = g0 + gw;
        let cy = 0, ey = 0, r0 = 0, r1 = 0; if (inY) { cy = CY.i[y - y0]; ey = CY.f[y - y0]; r0 = cy * rw; r1 = r0 + rw; }
        for (let x = 0, o = y * w * 4; x < w; x++, o += 4) {
            if (inY && x >= x0 && x < x0 + s) { const k = x - x0, fx = CX.f[k], i = r0 + CX.i[k] * 3, j = r1 + CX.i[k] * 3;
                for (let c = 0; c < 3; c++) d[o + c] = (p[i + c] * (1 - fx) + p[i + 3 + c] * fx) * (1 - ey) + (p[j + c] * (1 - fx) + p[j + 3 + c] * fx) * ey; }
            else { const fx = BX.f[x], i = g0 + BX.i[x] * 3, j = g1 + BX.i[x] * 3;
                for (let c = 0; c < 3; c++) d[o + c] = ((g[i + c] * (1 - fx) + g[i + 3 + c] * fx) * (1 - fy) + (g[j + c] * (1 - fx) + g[j + 3 + c] * fx) * fy) * DIM; }
            d[o + 3] = 255; } }
    return cv;
}
/** The picture for the song m ({cover}) at w x h (the cluster: 1088 x 480; smaller for the layout list). */
function draw(m, w, h) {
    const { Canvas } = require('./kit/canvas'); w = w || W; h = h || H; const t0 = Date.now();
    const img = m && m.cover, s = Math.min(w, h), x0 = Math.round((w - s) / 2), sz = w + 'x' + h; let base = bases.get(sz);
    stats.picture = !base || base.img !== (ok(img) ? img : null);
    if (stats.picture) { base = { img: ok(img) ? img : null, cv: picture(img, w, h) }; bases.delete(sz); bases.set(sz, base); if (bases.size > 3) bases.delete(bases.keys().next().value); }
    const cv = new Canvas(w, h); cv.d.set(base.cv.d);
    if (m) title(cv, m, x0, h);
    if (m && m.paused) pause(cv, w, h);
    stats.ms = Date.now() - t0;
    return cv;
}
const stats = { ms: 0, picture: false };
// (1.6.19, the user's choice A) paused: the whole display darker and a large pause sign in the middle
function pause(cv, w, h) {
    const d = cv.d, k = h / H; for (let i = 0; i < d.length; i += 4) { d[i] *= PAUSE_DIM; d[i + 1] *= PAUSE_DIM; d[i + 2] *= PAUSE_DIM; }
    const cx = w / 2, cy = h / 2, r = 70 * k, bw = 22 * k, bh = 80 * k, gap = 20 * k;
    cv.circle(cx, cy, r, [0, 0, 0, 150]); cv.roundRect(cx - gap / 2 - bw, cy - bh / 2, bw, bh, 5 * k, [255, 255, 255, 240]); cv.roundRect(cx + gap / 2, cy - bh / 2, bw, bh, 5 * k, [255, 255, 255, 240]);
}
// (1.6.18, the user: the title all the time, at the top left; 1.6.20: right-aligned, from the blurred side's left edge
// to the cover) the song's title and artist on the blurred side at the left, from the top, the cover not covered: the
// title up to two lines (smaller first), the artist under it, a short line under them
function title(cv, m, x0, h) {
    const MD = require('./music-draw'), k = h / H, pad = Math.round(24 * k), xr = x0 - Math.round(16 * k), tw = xr - pad, o = { font: 'bold', literal: true, align: 'right' };
    if (tw < 40 * k || !(m.title || m.artist)) return;
    let z = 44 * k, lines = MD.wrap(cv, m.title || '', z, tw, o, 99);
    while (z > 26 * k && (lines.length > 2 || cv.textWidth(lines[0] || '', z, o) > tw)) { z -= 2 * k; lines = MD.wrap(cv, m.title || '', z, tw, o, 99); }
    lines = MD.wrap(cv, m.title || '', z, tw, o, 2);
    const az = Math.round(26 * k), step = Math.round(z * 1.12), top = Math.round(36 * k + z * 0.8);
    lines.forEach((t, i) => cv.text(t, xr, top + i * step, z, [255, 255, 255, 255], o));
    const ay = top + (lines.length - 1) * step + Math.round(az * 1.5); if (m.artist) cv.text(MD.fit(cv, m.artist, az, tw, o), xr, ay, az, [200, 205, 212, 255], o);
    const lw = Math.round(60 * k); cv.fillRect(xr - lw, ay + Math.round(18 * k), lw, Math.max(2, Math.round(4 * k)), [255, 255, 255, 200]);
}
// (1.6.20, the user: "readouts such as power and torque too; those at the left right-aligned, those at the right
// left-aligned") the cluster's readouts (Auxiliary information, as for the other layouts) as text on the blurred sides,
// both against the cover, stacked from the bottom: one at the left; two: left and right; three or four: two at the left.
/** The readouts the cluster shows now: [{side, label, value, unit, tone}] (none with Auxiliary information off). */
// A number that changed less than 250 ms ago waits (as the other layouts' readouts, render-state.js), so the cover is
// copied 4 times a second at most; another choice of items shows at once.
const HOLD_MS = 250; let held = { key: null, ids: '', list: [], at: -Infinity };
function reads(state) {
    let r = []; try { r = require('./redline-hud').readouts(state, 'cluster'); } catch (e) { return []; }
    const slots = require('./display-config').metricSlots(r.map((x) => x.id)), ids = r.map((x) => x.id).join(','), now = isNum(state.now) ? state.now : Date.now();
    const list = r.map((x, i) => ({ side: slots[i] ? slots[i].side : 0, label: String(x.label || ''), value: String(x.value), unit: /°$/.test(String(x.value)) ? '' : String(x.unit || ''), tone: x.tone || 'text' })), k = readKey(list);
    if (k === held.key) return held.list;
    if (ids === held.ids && now - held.at < HOLD_MS && now >= held.at) return held.list;
    held = { key: k, ids, list, at: now }; return list;
}
const TONE = { cold: [120, 190, 255, 255], hot: [255, 90, 80, 255], text: [255, 255, 255, 255] }, GREY = [190, 198, 210, 255];
function readouts(cv, list, w, h) {
    const k = h / H, s = Math.min(w, h), x0 = Math.round((w - s) / 2), xr = x0 - Math.round(16 * k), xl = x0 + s + Math.round(16 * k), tw = xr - Math.round(24 * k);
    const vz = Math.round(56 * k), lz = Math.round(22 * k), uz = Math.round(20 * k), row = Math.round(100 * k), bottom = h - Math.round(40 * k), gap = Math.round(6 * k);
    const b = { font: 'bold', literal: true }, n = { font: 'num', literal: true }, l = { literal: true };
    [0, 1].forEach((side) => { const g = list.filter((r) => r.side === side), right = side === 0;
        g.forEach((r, i) => { const y = bottom - (g.length - 1 - i) * row, uw = r.unit ? cv.textWidth(r.unit, uz, l) + gap : 0, col = TONE[r.tone] || TONE.text;
            let z = vz; while (z > 20 * k && cv.textWidth(r.value, z, n) + uw > tw) z--;
            if (right) { cv.text(r.label, xr, y - Math.round(58 * k), lz, GREY, Object.assign({ align: 'right' }, b)); if (r.unit) cv.text(r.unit, xr, y, uz, GREY, Object.assign({ align: 'right' }, l)); cv.text(r.value, xr - uw, y, z, col, Object.assign({ align: 'right' }, n)); }
            else { cv.text(r.label, xl, y - Math.round(58 * k), lz, GREY, b); cv.text(r.value, xl, y, z, col, n); if (r.unit) cv.text(r.unit, xl + cv.textWidth(r.value, z, n) + gap, y, uz, GREY, l); }
        }); });
}
/** The cover picture (draw's canvas, kept) with the readouts over it, into out (reused; a new canvas the first time). */
function compose(base, list, out) {
    const { Canvas } = require('./kit/canvas'); if (!out || out.w !== base.w || out.h !== base.h) out = new Canvas(base.w, base.h);
    out.d.set(base.d); readouts(out, list, base.w, base.h); return out;
}
/** What the readouts show, for render-state.js: a new number repaints them (the cover itself is kept). */
function readKey(list) { return list.map((r) => r.side + r.label + '\u0001' + r.value + r.unit + r.tone).join('|'); }
/** The key: the picture, the title and the artist (1.6.18), paused or not (1.6.19); a song's time repaints nothing. */
function key(m) { const c = m && m.cover; return !m ? null : (ok(c) ? 'c' + c.seq + ':' + c.w : 'none') + '|t:' + (m.title || '') + '\u0001' + (m.artist || '') + (m.paused ? '|p' : ''); }
module.exports = { picture, W, H, draw, key, blurred, at, reads, readouts, compose, readKey, picture, stats };
