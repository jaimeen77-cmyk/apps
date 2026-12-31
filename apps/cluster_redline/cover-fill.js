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
// place: {s, x, y, dim} the cover's square and the sides' darkness (1.6.46, the looks with lyrics; s 0: the blurred picture alone)
function picture(img, w, h, place) {
    const { Canvas } = require('./kit/canvas'), cv = new Canvas(w, h), d = cv.d, s = place ? place.s : Math.min(w, h), x0 = place ? place.x : Math.round((w - s) / 2), y0 = place ? place.y : Math.round((h - s) / 2), dim = place ? place.dim : DIM;
    if (!ok(img)) { cv.clear([0, 0, 0, 255]); if (s) note(cv, x0, y0, s); return cv; }
    const b = blurred(img, w, h), BX = axis(w, b.w / w, b.w), BY = axis(h, b.h / h, b.h), CX = axis(s, img.w / (s || 1), img.w), CY = axis(s, img.h / (s || 1), img.h), p = img.rgb, g = b.rgb, rw = img.w * 3, gw = b.w * 3;
    for (let y = 0; y < h; y++) { const inY = y >= y0 && y < y0 + s, by = BY.i[y], fy = BY.f[y], g0 = by * gw, g1 = g0 + gw;
        let cy = 0, ey = 0, r0 = 0, r1 = 0; if (inY) { cy = CY.i[y - y0]; ey = CY.f[y - y0]; r0 = cy * rw; r1 = r0 + rw; }
        for (let x = 0, o = y * w * 4; x < w; x++, o += 4) {
            if (inY && x >= x0 && x < x0 + s) { const k = x - x0, fx = CX.f[k], i = r0 + CX.i[k] * 3, j = r1 + CX.i[k] * 3;
                for (let c = 0; c < 3; c++) d[o + c] = (p[i + c] * (1 - fx) + p[i + 3 + c] * fx) * (1 - ey) + (p[j + c] * (1 - fx) + p[j + 3 + c] * fx) * ey; }
            else { const fx = BX.f[x], i = g0 + BX.i[x] * 3, j = g1 + BX.i[x] * 3;
                for (let c = 0; c < 3; c++) d[o + c] = ((g[i + c] * (1 - fx) + g[i + 3 + c] * fx) * (1 - fy) + (g[j + c] * (1 - fx) + g[j + 3 + c] * fx) * fy) * dim; }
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
const TONE = { cold: [120, 190, 255, 255], hot: [255, 90, 80, 255], text: [255, 255, 255, 255], hour: require('./hour-chime').HOUR }, GREY = [190, 198, 210, 255];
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
function compose(base, list, out, row) {
    const { Canvas } = require('./kit/canvas'); if (!out || out.w !== base.w || out.h !== base.h) out = new Canvas(base.w, base.h);
    out.d.set(base.d); (row ? readoutRow : readouts)(out, list, base.w, base.h); return out;
}
/** What the readouts show, for render-state.js: a new number repaints them (the cover itself is kept). */
function readKey(list) { return list.map((r) => r.side + r.label + '\u0001' + r.value + r.unit + r.tone).join('|'); }
/** The key: the picture, the title and the artist (1.6.18), paused or not (1.6.19); a song's time repaints nothing. */
function key(m) { const c = m && m.cover; return !m ? null : (ok(c) ? 'c' + c.seq + ':' + c.w : 'none') + '|t:' + (m.title || '') + '\u0001' + (m.artist || '') + (m.paused ? '|p' : ''); }
// (1.6.46, the user: "the cluster too") the cluster's Music looks with the song's lyrics (lyrics.js): 'cover' the cover smaller at
// the left, three lines big beside it; 'words' the lines alone over the blurred cover. No song time: a new line repaints,
// nothing else does. (1.6.48, the user: the lyrics beside the whole cover taken out)
const LOOKS = ['fill', 'cover', 'words'];
/** The look drawn now: the one chosen, or 'fill' without lyrics. */
function lookOf(state) { const l = (state.config || {}).clusterMusicLook, m = (state.aux || {}).music; return m && m.clusterLyrics && LOOKS.indexOf(l) > 0 ? m.clusterLyrics.look || l : 'fill'; }
/** What the lyrics show, for render-state.js. */
function wordsKey(state) { const k = lookOf(state); if (k === 'fill') return null; const m = state.aux.music, l = m.clusterLyrics; return [k, l.prev, l.now, l.next, l.dots, !!m.paused]; }
/** The picture under the lyrics. low: the readouts have a row at the bottom. */
function base(m, look, low, w, h) {
    const k = (h || H) / H, s = look === 'cover' ? Math.round(290 * k) : 0; w = w || W; h = h || H;
    const cv = picture(m && m.cover, w, h, { s, x: Math.round(48 * k), y: Math.round((low ? 48 : 95) * k), dim: 0.34 }); return cv;
}
function words(cv, m, look, list, w, h) {
    const MD = require('./music-draw'), k = h / H, l = m.clusterLyrics, low = list.length > 0, mid = look === 'words', o = { font: 'bold', literal: true, align: mid ? 'center' : 'left' };
    const x0 = look === 'cover' ? 378 * k : 54 * k, tw = w - x0 - 54 * k, x = mid ? w / 2 : x0;
    const top = (low ? 40 : 60) * k, bottom = h - (low ? 126 : 60) * k;
    const white = m.paused ? [150, 154, 162, 255] : [255, 255, 255, 255], grey = [178, 186, 198, 255], S = mid ? [[84, 1], [70, 1], [60, 2], [48, 3]] : [[68, 1], [58, 1], [50, 2], [42, 3]], sub = Math.round(36 * k), subRows = 1;
    const wrap = (t, z, n) => MD.wrap(cv, t, z, tw, o, n), put = (rows, y, z, col) => rows.forEach((t, i) => cv.text(MD.fit(cv, t, z, tw, o), x, y + i * Math.round(z * 1.18), z, col, o));
    let y0 = top; if (!l.name) { const z = Math.round(26 * k); cv.text(MD.fit(cv, [m.title, m.artist].filter(Boolean).join(' · '), z, tw, o), x, y0 + z, z, grey, o); y0 += 48 * k; }
    const cy = (y0 + bottom) / 2; let half = 24 * k;
    if (l.now) { const p = S.find((q) => MD.wrap(cv, l.now, q[0] * k, tw, o, 99).length <= q[1]) || S[S.length - 1], z = p[0] * k, rows = wrap(l.now, z, p[1]), st = Math.round(z * 1.18); half = rows.length * st / 2; put(rows, cy - half + z * 0.95, z, white); }
    else if (l.dots !== null) { const r = 9 * k, c0 = mid ? x - 36 * k : x + r; for (let i = 0; i < 3; i++) cv.circle(c0 + i * 36 * k, cy, r, i < l.dots ? white : [110, 116, 126, 255]); }
    const st = Math.round(sub * 1.18), gap = 20 * k, room = (n) => Math.max(0, Math.min(subRows, Math.floor(n / st)));
    const a = room(cy - half - gap - y0), b = room(bottom - cy - half - gap);
    if (l.prev && a) { const r = wrap(l.prev, sub, a); put(r, cy - half - gap - r.length * st + sub * 0.95, sub, [140, 147, 158, 255]); }
    if (l.next && b) put(wrap(l.next, sub, b), cy + half + gap + sub * 0.95, sub, grey);
}
/** (1.6.48) The sample song as shapes at x, y, for the settings screen's pictures; look 'fill': the whole cover. */
function sketch(cv, look, ly, x, y, w, h) {
    const MD = require('./music-draw'), k = h / H, m = Object.assign(MD.sample(), { clusterLyrics: ly });
    const o = { text: (t, a, b, z, c, p) => cv.text(t, x + a, y + b, z, c, p), textWidth: (t, z, p) => cv.textWidth(t, z, p), fillRect: (a, b, c, d, e) => cv.fillRect(x + a, y + b, c, d, e), circle: (a, b, c, d) => cv.circle(x + a, y + b, c, d) };
    if (look === 'fill') { const x0 = Math.round((w - h) / 2); MD.sampleBack(o, 0, 0, w, h, DIM); MD.sampleArt(o, x0, 0, h, h); title(o, m, x0, h); return; }
    MD.sampleBack(o, 0, 0, w, h, 0.34); if (look === 'cover') { const s = Math.round(290 * k); MD.sampleArt(o, Math.round(48 * k), Math.round(95 * k), s, s); } words(o, m, look, [], w, h);
}
/** The readouts in one row at the bottom ('cover' and 'words': the blurred sides are the lyrics'). */
function readoutRow(cv, list, w, h) {
    const k = h / H, n = { font: 'num', literal: true, align: 'center' }, l = { literal: true, font: 'bold', align: 'center' }, cw = (w - 96 * k) / list.length;
    list.forEach((r, i) => { const x = 48 * k + cw * (i + 0.5), z = Math.round(48 * k), uz = Math.round(20 * k), vw = cv.textWidth(r.value, z, n), uw = r.unit ? cv.textWidth(r.unit, uz, l) + 6 * k : 0;
        cv.text(r.label, x, h - 78 * k, Math.round(20 * k), GREY, l); cv.text(r.value, x - uw / 2, h - 28 * k, z, TONE[r.tone] || TONE.text, n); if (r.unit) cv.text(r.unit, x - uw / 2 + vw / 2 + 6 * k, h - 28 * k, uz, GREY, { literal: true, font: 'bold' }); });
}
module.exports = { sketch, LOOKS, lookOf, wordsKey, base, words, readoutRow, picture, W, H, draw, key, blurred, at, reads, readouts, compose, readKey, stats };
