'use strict';
// (1.5.53, the user: the song on the HUD with its cover) the cover picture (the helper's small RGB square, probe.js music)
// drawn into a surface: a canvas, the GPU renderer's recorder (a pixel image by id) or anything with blit, as
// car-meter.js does for the Car picture; and text cut to a width with an ellipsis.
const IMAGE_ID = 0x4d550000;
require('./crisp-text');   // (1.7.42) titles in Japanese and others (more-glyphs.js)
let blitCv = null, last = { key: null, w: 0, h: 0, px: null };
const isNum = (x) => typeof x === 'number' && isFinite(x);
/** The picture {w, h, rgb} scaled to w x h as RGBA (kept while the same picture and size come again). */
function rgbaOf(img, w, h) {
    const key = img.seq + '|' + w + 'x' + h;
    if (last.key === key && last.px) return last.px;
    const px = new Uint8ClampedArray(w * h * 4), sw = img.w, sh = img.h, src = img.rgb;
    for (let y = 0; y < h; y++) { const sy = Math.min(sh - 1, Math.floor(y * sh / h));
        for (let x = 0; x < w; x++) { const sx = Math.min(sw - 1, Math.floor(x * sw / w)), s = (sy * sw + sx) * 3, d = (y * w + x) * 4;
            px[d] = src[s]; px[d + 1] = src[s + 1]; px[d + 2] = src[s + 2]; px[d + 3] = 255; } }
    last = { key, w, h, px };
    return px;
}
function cover(r, img, x, y, w, h) {
    if (!img || !img.rgb || !img.w || !img.h) return false;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); if (w < 2 || h < 2) return false;
    if (img.seq === -1 && !r.d && typeof r.circle === 'function') { sampleArt(r, x, y, w, h); return true; }
    const px = rgbaOf(img, w, h);
    if (r.d && isNum(r.w) && isNum(r.h)) {
        const dd = r.d, dw = r.w, x0 = Math.max(0, x), x1 = Math.min(r.w, x + w), y0 = Math.max(0, y), y1 = Math.min(r.h, y + h);
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const s = ((yy - y) * w + (xx - x)) * 4, p = (yy * dw + xx) * 4; dd[p] = px[s]; dd[p + 1] = px[s + 1]; dd[p + 2] = px[s + 2]; dd[p + 3] = 255; }
        return true;
    }
    if (typeof r.image === 'function' && !r.d) { let rec = null; try { rec = require('./kit/record'); } catch (e) {}
        if (rec && typeof rec.setImage === 'function') { const id = (IMAGE_ID + ((w * 131 + h) & 0xffff)) >>> 0; rec.setImage(id, w, h, Buffer.from(px.buffer, px.byteOffset, px.byteLength)); r.image(id, x, y, w, h); return true; } }
    if (typeof r.blit === 'function') { if (!blitCv || blitCv.w !== w || blitCv.h !== h) { const { Canvas } = require('./kit/canvas'); blitCv = new Canvas(w, h); } blitCv.d.set(px); r.blit(blitCv, x, y); return true; }
    return false;
}
/** s cut to fit maxW at that size (an ellipsis at the end), with the surface's own measure. */
function fit(cv, s, size, maxW, o) {
    s = String(s || ''); if (!cv.textWidth || cv.textWidth(s, size, o) <= maxW) return s;
    let lo = 0, hi = s.length;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (cv.textWidth(s.slice(0, m) + '…', size, o) <= maxW) lo = m; else hi = m - 1; }
    return s.slice(0, lo).replace(/\s+$/, '') + '…';
}
/** (1.5.54, the user: a long title goes on to the next line) s in at most n lines of maxW: broken between words (inside
 *  a word only when it alone is too wide), the last line cut with an ellipsis. */
function wrap(cv, s, size, maxW, o, n) {
    s = String(s || '').replace(/\s+/g, ' ').trim(); const out = [], w = (t) => (cv.textWidth ? cv.textWidth(t, size, o) : t.length * size * 0.5);
    while (s && out.length < n - 1 && w(s) > maxW) {
        let cut = 0; for (let i = 1; i <= s.length; i++) { if (w(s.slice(0, i)) > maxW) break; cut = i; }
        const sp = s.lastIndexOf(' ', cut); if (sp > 0 && (cut >= s.length || s[cut] !== ' ')) cut = sp; else if (s[cut] === ' ') { /* a word ends here */ }
        if (!cut) cut = 1;
        out.push(s.slice(0, cut).trim()); s = s.slice(cut).trim();
    }
    if (s) out.push(fit(cv, s, size, maxW, o));
    return out;
}
/** (1.5.55) ms as m:ss (h:mm:ss past an hour). */
function clock(ms) {
    const t = Math.max(0, Math.floor((Number(ms) || 0) / 1000)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, sec = t % 60, two = (n) => (n < 10 ? '0' : '') + n;
    return h ? h + ':' + two(m) + ':' + two(sec) : m + ':' + two(sec);
}
/** (1.5.55) The song time now: the helper's position moved on by the time since it came while playing; null without a length. */
function timeNow(t, playing, now) {
    if (!t || !(t.dur > 0) || typeof t.pos !== 'number') return null;
    const run = playing && t.at > 0 && now > t.at ? Math.min(now - t.at, 10000) : 0;
    return { pos: Math.min(t.dur, t.pos + run), dur: t.dur };
}
// (1.6.50, the user: the Music layout in the cover's colour) the hue the cover has most of: 24 steps of the colour circle, each
// pixel by how strong its colour is; null for a black-and-white cover. Worked out once for a cover, from about 4000 pixels.
let hue = { key: null, rgb: null, v: null };
function hueOf(img) {
    if (!img || !img.rgb || !img.w || !img.h) return null;
    if (hue.key === img.seq && (img.seq === -1 || hue.rgb === img.rgb)) return hue.v;
    const p = img.rgb, H = new Float64Array(24), st = Math.max(1, Math.round(Math.sqrt(img.w * img.h / 4096))); let all = 0, n = 0, v = null;
    for (let y = 0; y < img.h; y += st) for (let x = 0; x < img.w; x += st) { const i = (y * img.w + x) * 3, r = p[i], g = p[i + 1], b = p[i + 2], M = Math.max(r, g, b), d = M - Math.min(r, g, b); n++;
        if (!d) continue; const h = M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4, w = d / 255; all += w; H[Math.floor(h * 4) % 24] += w; }
    if (n && all / n >= 0.06) { let b = 0, bv = -1, s = 0, c = 0; for (let i = 0; i < 24; i++) { const q = H[i] + (H[(i + 1) % 24] + H[(i + 23) % 24]) / 2; if (q > bv) { bv = q; b = i; } }
        for (let k = -1; k <= 1; k++) { const i = (b + k + 24) % 24, a = (i * 15 + 7.5) * Math.PI / 180; s += Math.sin(a) * H[i]; c += Math.cos(a) * H[i]; } v = (Math.atan2(s, c) * 180 / Math.PI + 360) % 360; }
    hue = { key: img.seq, rgb: img.rgb, v }; return v;
}
/** That hue at full brightness, paler until it is light enough to read on the HUD (min: 0..1). */
function tone(h, sat, min) {
    for (let s = sat; ; s -= 0.02) { const f = (k) => { const q = (k + h / 60) % 6; return Math.round(255 * (1 - Math.max(0, s) * Math.max(0, Math.min(q, 4 - q, 1)))); }, c = [f(5), f(3), f(1), 255];
        if (s <= 0 || (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 >= min) return c; }
}
/** The colours of the song's line and of the lyrics line now ('line' / 'words'), or null: as before. */
function tint(img, mode) { const h = mode === 'off' ? null : hueOf(img); return h === null ? null : { line: tone(h, 0.8, 0.42), word: mode === 'line' ? null : tone(h, 0.55, 0.6) }; }
/** A sample for the Position / size preview: a song and a gradient square for its cover. */
// (1.6.48, the user's photo: the pictures to choose from empty in the car) the sample cover as shapes: the settings screen's
// pictures are kept layers, and the car's renderer draws no pixel image inside a layer
function sampleBack(cv, x, y, w, h, dim) { const n = 16; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y0 = Math.round(y + h * i / n), y1 = Math.round(y + h * (i + 1) / n); cv.fillRect(x, y0, w, y1 - y0, [Math.round((40 - 30 * t) * dim), Math.round((90 - 70 * t) * dim), Math.round((160 - 110 * t) * dim), 255]); } }
function sampleArt(cv, x, y, w, h, dim) { const d = dim || 1; sampleBack(cv, x, y, w, h, d); cv.circle(x + w / 2, y + h / 2, Math.min(w, h) * 0.275, [Math.round(85 * d), Math.round(115 * d), Math.round(165 * d), 255]); }
function sample() {
    const n = 48, rgb = Buffer.alloc(n * n * 3);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 3, t = y / n, d = Math.hypot(x - n / 2, y - n / 2) / (n / 2);
        rgb[i] = 40 * (1 - t) + 10 * t + (d < 0.55 ? 60 : 0); rgb[i + 1] = 90 * (1 - t) + 20 * t + (d < 0.55 ? 60 : 0); rgb[i + 2] = 160 * (1 - t) + 50 * t + (d < 0.55 ? 60 : 0); }
    return { title: 'River Flows in You', artist: require('./strings').language() === 'ko' ? '이루마' : 'Yiruma', source: 'Android Auto', playing: true, time: { pos: 83000, dur: 214000 }, cover: { seq: -1, w: n, h: n, rgb } };
}
/** The music line (music-overlay.js): the cover square at the left, the title (on two lines when long, 1.5.58) over the
 *  artist, at w x h (340 x 88 at 100 %). */
function drawLine(v, w, h) {
    const { Canvas } = require('./kit/canvas'), cv = new Canvas(w, h), k = Math.min(w / 340, h / 88), s = Math.round(h - 4 * k), tx = s + Math.round(12 * k), tw = w - tx - 2, o = { literal: true, font: 'bold' };
    if (!(v.cover && cover(cv, v.cover, 0, Math.round((h - s) / 2), s, s))) {
        const y0 = Math.round((h - s) / 2); cv.fillRect(0, y0, s, s, [38, 40, 46, 255]); const n = s * 0.36, cx = s / 2 - n * 0.15, cy = y0 + s / 2 + n * 0.45;
        cv.circle(cx, cy, n * 0.3, [205, 205, 205, 255]); cv.fillRect(cx + n * 0.22, cy - n * 1.2, n * 0.14, n * 1.2, [205, 205, 205, 255]); cv.fillRect(cx + n * 0.22, cy - n * 1.2, n * 0.6, n * 0.16, [205, 205, 205, 255]);
    }
    // one line at 30 when it fits; else two lines at 25 (an ellipsis only past two), the artist under them
    const one = wrap(cv, v.title, 30 * k, tw, o, 99).length <= 1, z = (one ? 30 : 25) * k, az = (one ? 24 : 21) * k, tl = wrap(cv, v.title, z, tw, o, one ? 1 : 2);
    const step = Math.round(z * 1.08), hgt = z * 0.8 + (tl.length - 1) * step + az * 1.25, top = Math.max(0, (h - hgt) / 2) + z * 0.8, col = v.playing === false ? [190, 190, 190, 255] : [255, 255, 255, 255];
    tl.forEach((t, i) => cv.text(t, tx, Math.round(top + i * step), z, col, o));
    cv.text(fit(cv, v.artist, az, tw, o), tx, Math.round(top + (tl.length - 1) * step + az * 1.25), az, [175, 175, 175, 255], o);
    return cv;
}
/** What the line shows, for its picture's key. */
function key(v) { return JSON.stringify([v.title, v.artist, v.playing, v.cover ? v.cover.seq : null]); }
module.exports = { hueOf, tint, sampleBack, sampleArt, clock, timeNow, wrap, cover, fit, sample, rgbaOf, drawLine, key };
