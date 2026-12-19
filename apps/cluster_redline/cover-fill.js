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
/** The picture for the song m ({cover}) at w x h (the cluster: 1088 x 480; smaller for the layout list). */
function draw(m, w, h) {
    const { Canvas } = require('./kit/canvas'); w = w || W; h = h || H;
    const cv = new Canvas(w, h), d = cv.d, img = m && m.cover, s = Math.min(w, h), x0 = Math.round((w - s) / 2), y0 = Math.round((h - s) / 2);
    if (!ok(img)) { cv.clear([0, 0, 0, 255]); note(cv, x0, y0, s); if (m) title(cv, m, x0, h); if (m && m.paused) pause(cv, w, h); return cv; }
    const b = blurred(img, w, h), kx = b.w / w, ky = b.h / h, sx = img.w / s, sy = img.h / s;
    for (let y = 0; y < h; y++) { const inY = y >= y0 && y < y0 + s;
        for (let x = 0; x < w; x++) { const o = (y * w + x) * 4;
            if (inY && x >= x0 && x < x0 + s) { const u = (x - x0 + 0.5) * sx - 0.5, v = (y - y0 + 0.5) * sy - 0.5; d[o] = at(img, u, v, 0); d[o + 1] = at(img, u, v, 1); d[o + 2] = at(img, u, v, 2); }
            else { const u = (x + 0.5) * kx - 0.5, v = (y + 0.5) * ky - 0.5; d[o] = at(b, u, v, 0) * DIM; d[o + 1] = at(b, u, v, 1) * DIM; d[o + 2] = at(b, u, v, 2) * DIM; }
            d[o + 3] = 255; } }
    title(cv, m, x0, h);
    if (m.paused) pause(cv, w, h);
    return cv;
}
// (1.6.19, the user's choice A) paused: the whole display darker and a large pause sign in the middle
function pause(cv, w, h) {
    const d = cv.d, k = h / H; for (let i = 0; i < d.length; i += 4) { d[i] *= PAUSE_DIM; d[i + 1] *= PAUSE_DIM; d[i + 2] *= PAUSE_DIM; }
    const cx = w / 2, cy = h / 2, r = 70 * k, bw = 22 * k, bh = 80 * k, gap = 20 * k;
    cv.circle(cx, cy, r, [0, 0, 0, 150]); cv.roundRect(cx - gap / 2 - bw, cy - bh / 2, bw, bh, 5 * k, [255, 255, 255, 240]); cv.roundRect(cx + gap / 2, cy - bh / 2, bw, bh, 5 * k, [255, 255, 255, 240]);
}
// (1.6.18, the user: the title all the time, at the top left) the song's title and artist on the blurred side at the
// left, from the top, the cover not covered: the title up to two lines (smaller first), the artist under it, a short line
// under them
function title(cv, m, x0, h) {
    const MD = require('./music-draw'), k = h / H, pad = Math.round(24 * k), x = pad, tw = x0 - pad - Math.round(16 * k), o = { font: 'bold', literal: true };
    if (tw < 40 * k || !(m.title || m.artist)) return;
    let z = 44 * k, lines = MD.wrap(cv, m.title || '', z, tw, o, 99);
    while (z > 26 * k && (lines.length > 2 || cv.textWidth(lines[0] || '', z, o) > tw)) { z -= 2 * k; lines = MD.wrap(cv, m.title || '', z, tw, o, 99); }
    lines = MD.wrap(cv, m.title || '', z, tw, o, 2);
    const az = Math.round(26 * k), step = Math.round(z * 1.12), top = Math.round(36 * k + z * 0.8);
    lines.forEach((t, i) => cv.text(t, x, top + i * step, z, [255, 255, 255, 255], o));
    const ay = top + (lines.length - 1) * step + Math.round(az * 1.5); if (m.artist) cv.text(MD.fit(cv, m.artist, az, tw, o), x, ay, az, [200, 205, 212, 255], o);
    cv.fillRect(x, ay + Math.round(18 * k), Math.round(60 * k), Math.max(2, Math.round(4 * k)), [255, 255, 255, 200]);
}
/** The key: the picture, the title and the artist (1.6.18), paused or not (1.6.19); a song's time repaints nothing. */
function key(m) { const c = m && m.cover; return !m ? null : (ok(c) ? 'c' + c.seq + ':' + c.w : 'none') + '|t:' + (m.title || '') + '\u0001' + (m.artist || '') + (m.paused ? '|p' : ''); }
module.exports = { W, H, draw, key, blurred, at };
