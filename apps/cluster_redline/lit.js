'use strict';
// The shaded look of nine layouts drawn anew (the user's list of 2026-12-31: Data logger, Analog needle, G-force + RPM rings,
// Sport HUD, Tyres & trip, G-G trail, Pedal gauge, Fuel economy gauge, Arc): bands and bars lit from above, a soft light at the
// needle's or the bar's end, figures with a light gradient. rl-hud-new.js and rl-hud-m.js say what goes where; this file paints.
// Pixel by pixel, no polygons: a gauge's pixels (how far along it, lit and unlit colour) are worked out once for a size and
// kept, a new value only chooses between the two; what never moves is one kept picture. Let go a minute after the last use.
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), RAD = Math.PI / 180;
const hex = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16)));
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const stops = (list) => list.map((s) => [s[0], hex(s[1])]);
/** The colour at t in stops [[t, [r, g, b]], ...]. */
function at(st, t) { for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mix(st[i - 1][1], st[i][1], clamp((t - st[i - 1][0]) / Math.max(1e-6, st[i][0] - st[i - 1][0]), 0, 1)); return st[st.length - 1][1]; }
const four = (a, b, c, d) => stops([[0, a], [0.3, b], [0.68, c], [1, d]]);
// from the lit edge (0) to the dark one (1)
const TONES = {
    green: four('#d2ffe0', '#5eec92', '#2fd27a', '#17814a'), amber: four('#fff2c0', '#ffd74f', '#f5b81f', '#a26f08'), red: four('#ffc0b2', '#ff6350', '#f03228', '#8f1712'),
    orange: four('#ffe0c2', '#ff9a4a', '#ff6a1a', '#9a3a08'), silver: four('#ffffff', '#eef3f8', '#c3cedb', '#7f8b9a'), cyan: four('#d8fbff', '#6cecff', '#18cdf2', '#0b6f8c'), ice: four('#ffffff', '#dcedf9', '#b3d2e8', '#6b8ea8'),
    track: four('#4b5665', '#2f3844', '#222a34', '#171d25'), redOff: four('#8d3a3c', '#5d2024', '#471519', '#30100f'), amberOff: four('#7d6a34', '#56481f', '#423613', '#2c240c'), cyanOff: four('#2c7e95', '#17566a', '#103f4f', '#0a2a36'),
};
const own = new Map();
/** A tone by its name, or one colour ('#rrggbb') as a tone. */
function tone(c) { if (TONES[c]) return TONES[c]; let t = own.get(c); if (!t) { const h = hex(c), W = [255, 255, 255], K = [0, 0, 0]; t = [[0, mix(h, W, 0.68)], [0.3, mix(h, W, 0.2)], [0.68, h], [1, mix(h, K, 0.45)]]; if (own.size > 24) own.clear(); own.set(c, t); } return t; }
// figures, top to bottom
const FIGURES = { white: stops([[0, '#ffffff'], [0.5, '#f4f7fb'], [1, '#b9c4d2']]), gear: stops([[0, '#ffffff'], [0.45, '#f4f7fb'], [1, '#a3b0c1']]), yellow: stops([[0, '#fff3a8'], [0.5, '#ffd522'], [1, '#d99a00']]), red: stops([[0, '#ffb3a6'], [0.5, '#ff4a36'], [1, '#c2201a']]) };

// (1.7.100, a cafe comment the user passed on) on the HUD dark is see-through, and the foot of a figure gave half the light of its
// middle: one colour there, its middle one (bold-text.js); the cluster keeps the gradient
const gradient = (look) => { if (!/Flat$/.test(look)) return FIGURES[look] || FIGURES.white; const st = FIGURES[look.slice(0, -4)] || FIGURES.white, c = st.length > 2 ? st[1][1] : at(st, 0.5); return [[0, c], [1, c]]; };

/* ---------- kept while drawn ---------- */
const gauges = new Map(), stills = new Map(), words = new Map(), figs = new Map();
const IDLE = 60000; let used = 0, timer = null;
function release() { gauges.clear(); stills.clear(); words.clear(); figs.clear(); spare.length = 0; if (timer) clearTimeout(timer); timer = null; }
function arm(ms) { timer = setTimeout(() => { timer = null; const left = used + IDLE - Date.now(); if (left > 0 && left <= IDLE) arm(left); else release(); }, ms); if (timer && timer.unref) timer.unref(); }
function touch() { used = Date.now(); if (!timer) arm(IDLE); }
/** Kept by key, the longest unused one let go first. */
function kept(map, key, make, max) { let v = map.get(key); if (v) { map.delete(key); map.set(key, v); return v; } while (map.size >= max || map === gauges && map.size && bytes() > TABLES) { const k = map.keys().next().value, old = map.get(k); map.delete(k); if (old.mem) give(old.mem); } v = make(); map.set(key, v); return v; }
// (1.7.84) the memory of what was let go is used again: a number that changes with the revs, a design switched or resized, on both
// displays, would else take new memory each time (the app closed that way once, 1.5.11)
const spare = [], SPARE = 3.5 * 1048576, TABLES = 3 * 1048576;   // (TABLES: the kept gauges' together; both displays' of one design are 2.2 at most)
function give(m) { spare.push(m); let sum = 0; for (let i = spare.length - 1; i >= 0; i--) { sum += spare[i].length; if (i < spare.length - 1 && sum > SPARE || spare.length - i > 20) { spare.splice(0, i + 1); break; } } }
/** n bytes at least: the smallest spare piece that holds them (up to three times as large), or a new one, in steps of a half (4, 6, 8, 12 ... KB), so a growing one fits again. */
function memory(n) { let b = -1; for (let i = 0; i < spare.length; i++) if (spare[i].length >= n && spare[i].length <= n * 3 + 16384 && (b < 0 || spare[i].length < spare[b].length)) b = i; if (b >= 0) return spare.splice(b, 1)[0]; let r = 4096; while (r < n) r *= 2; return new Uint8Array(r * 3 / 4 >= n ? r * 3 / 4 : r); }
const bytes = () => { let n = 0; for (const g of gauges.values()) n += g.mem.length; return n; };
const size = () => gauges.size + stills.size + words.size;

/** The canvas under cv and where the layout's units land on it: { c, kx, ky, ox, oy, k }; null while a part is only measured. */
function surface(cv) { let s = null; if (cv && typeof cv.raw === 'function') cv.raw((c, kx, ky, ox, oy) => { s = { c, kx, ky, ox, oy, k: Math.sqrt(kx * ky) }; }); else if (cv && cv.d && cv.w) s = { c: cv, kx: 1, ky: 1, ox: 0, oy: 0, k: 1 }; if (s) touch(); return s; }
const where = (s) => s.c.w + ',' + s.c.h + ',' + s.kx + ',' + s.ky + ',' + s.ox + ',' + s.oy;
function area(s, b) { return [Math.max(0, Math.floor(s.ox + b[0] * s.kx) - 1), Math.max(0, Math.floor(s.oy + b[1] * s.ky) - 1), Math.min(s.c.w, Math.ceil(s.ox + b[2] * s.kx) + 1), Math.min(s.c.h, Math.ceil(s.oy + b[3] * s.ky) + 1)]; }
/** r, g, b at cover a (0..1) over what the pixel has: the kit's _blend, its commonest cases at once. */
function blend(s, px, py, r, g, b, a) {
    if (!(a > 0.008)) return;   // (less than two of 255: nothing to see)
    const d = s.c.d, i = (py * s.c.w + px) * 4, under = d[i + 3];
    if (a >= 1 || !under) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a >= 1 ? 255 : a * 255; return; }
    const k = under / 255 * (1 - a), o = a + k;
    d[i] = (r * a + d[i] * k) / o; d[i + 1] = (g * a + d[i + 1] * k) / o; d[i + 2] = (b * a + d[i + 2] * k) / o; d[i + 3] = o * 255;
}
/** Every pixel of the box b [x0, y0, x1, y1]: fn(x, y) in layout units gives [colour, cover 0..1] or nothing. */
function dab(s, b, fn) { const a = area(s, b); for (let py = a[1]; py < a[3]; py++) for (let px = a[0]; px < a[2]; px++) { const v = fn((px + 0.5 - s.ox) / s.kx, (py + 0.5 - s.oy) / s.ky); if (v) blend(s, px, py, v[0][0], v[0][1], v[0][2], v[1]); } }
/** A soft light at x, y, inside the box clip, gone before its edges. */
function glow(s, x, y, rx, ry, c, a, clip) {
    const b = [x - rx, y - ry, x + rx, y + ry], col = hex(c); if (clip) { b[0] = Math.max(b[0], clip[0]); b[1] = Math.max(b[1], clip[1]); b[2] = Math.min(b[2], clip[2]); b[3] = Math.min(b[3], clip[3]); }
    dab(s, b, (X, Y) => { const u = (X - x) / rx, v = (Y - y) / ry, d = u * u + v * v; return d < 1 ? [col, a * (1 - Math.sqrt(d)) * (clip ? clamp(Math.min(X - clip[0], clip[2] - X) / rx * 3, 0, 1) * clamp(Math.min(Y - clip[1], clip[3] - Y) / ry * 3, 0, 1) : 1)] : null; });
}
/** A lit ball. */
const BALL = stops([[0, '#fffbe0'], [0.35, '#ffe04a'], [1, '#c98f00']]);
function ball(s, x, y, r, st) { const T = st || BALL; dab(s, [x - r, y - r, x + r, y + r], (X, Y) => { const d = Math.hypot(X - x, Y - y), cov = clamp((r - d) * s.k + 0.5, 0, 1); return cov > 0 ? [at(T, Math.hypot(X - x + r * 0.32, Y - y + r * 0.34) / (r * 1.45)), cov] : null; }); }

/* ---------- shapes: how much of a pixel (0..1) ---------- */
const boxIn = (s, x, y, x0, y0, x1, y1) => clamp(Math.min(x - x0, x1 - x) * s.kx + 0.5, 0, 1) * clamp(Math.min(y - y0, y1 - y) * s.ky + 0.5, 0, 1);
/** How far inside a box with round corners (units, negative outside). */
function roundIn(x, y, x0, y0, x1, y1, r) { const qx = Math.abs(x - (x0 + x1) / 2) - ((x1 - x0) / 2 - r), qy = Math.abs(y - (y0 + y1) / 2) - ((y1 - y0) / 2 - r); return r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0); }
/** A band of a dial: [cover, angle, 0 at its outer edge .. 1 at its inner one], or null. */
function bandAt(s, x, y, cx, cy, r0, r1, a0, a1) {
    const dx = x - cx, dy = y - cy, r = Math.sqrt(dx * dx + dy * dy); if (r < r0 - 2 / s.k || r > r1 + 2 / s.k) return null;
    const a = Math.atan2(dx, -dy) / RAD, cov = clamp((r1 - r) * s.k + 0.5, 0, 1) * clamp((r - r0) * s.k + 0.5, 0, 1) * clamp(Math.min(a - a0, a1 - a) * RAD * r * s.k + 0.5, 0, 1);
    return cov > 0 ? [cov, a, clamp((r1 - r) / (r1 - r0), 0, 1)] : null;
}

/* ---------- a gauge ---------- */
/** fn(x, y): null or { e: how far along, cov, lit: [r, g, b], off: [r, g, b], a: the unlit one's cover (1) } */
function pixels(s, key, b, fn) {
    // two sizes of one gauge are enough, the HUD's and the cluster's: while it is resized the last size goes first
    const id = where(s) + '|' + key; if (!gauges.has(id)) { const same = [...gauges.keys()].filter((k) => k.endsWith('|' + key)); if (same.length > 1) { give(gauges.get(same[0]).mem); gauges.delete(same[0]); } }
    return kept(gauges, id, () => {
        const a = area(s, b), out = [];
        for (let py = a[1]; py < a[3]; py++) for (let px = a[0]; px < a[2]; px++) { const v = fn((px + 0.5 - s.ox) / s.kx, (py + 0.5 - s.oy) / s.ky); if (v && v.cov > 0) out.push([px, py, v]); }
        const n = out.length, mem = memory(n * 16), m = mem.buffer, G = { n, mem, e: new Float32Array(m, 0, n), x: new Uint16Array(m, n * 4, n), y: new Uint16Array(m, n * 6, n), cov: mem.subarray(n * 8, n * 9), a: mem.subarray(n * 9, n * 10), lit: mem.subarray(n * 10, n * 13), off: mem.subarray(n * 13, n * 16) };
        out.forEach((p, i) => { const v = p[2]; G.x[i] = p[0]; G.y[i] = p[1]; G.e[i] = v.e; G.cov[i] = Math.round(v.cov * 255); G.a[i] = v.a === undefined ? 255 : Math.round(v.a * 255); for (let j = 0; j < 3; j++) { G.lit[i * 3 + j] = v.lit[j]; G.off[i * 3 + j] = v.off[j]; } });
        return G;
    }, 12);
}
/** Lit up to end (-Infinity: nothing). edge: how many e the edge between lit and unlit takes (0: whole pieces). grow: [from, e0], the lit part comes up from the unlit colour. */
function fill(s, G, end, edge, grow) {
    const X = G.x, Y = G.y, E = G.e, C = G.cov, A = G.a, L = G.lit, O = G.off, span = grow ? Math.max(1e-6, end - grow[1]) : 1;
    for (let i = 0, n = G.n; i < n; i++) {
        const e = E[i], j = i * 3; let l = edge ? clamp((end - e) / edge + 0.5, 0, 1) : e < end ? 1 : 0;
        if (l > 0 && grow) l *= grow[0] + (1 - grow[0]) * Math.pow(clamp((e - grow[1]) / span, 0, 1), 1.2);
        if (l >= 1) { blend(s, X[i], Y[i], L[j], L[j + 1], L[j + 2], C[i] / 255); continue; }
        const a = l + A[i] / 255 * (1 - l); if (!(a > 0)) continue; const k = l / a;
        blend(s, X[i], Y[i], O[j] + (L[j] - O[j]) * k, O[j + 1] + (L[j + 1] - O[j + 1]) * k, O[j + 2] + (L[j + 2] - O[j + 2]) * k, a * C[i] / 255);
    }
}

/* ---------- what never moves ---------- */
/** One kept picture of the part: fn(cv2, s2) paints it once for this size. scaled: rl-hud-draw.js's, for shapes drawn on cv2 (none: not needed). */
function still(s, key, scaled, fn) {
    const Canvas = require('./kit/canvas').Canvas;
    const p = kept(stills, where(s) + '|' + key, () => {
        const c = new Canvas(s.c.w, s.c.h); c.clear([0, 0, 0, 0]); fn(scaled ? scaled(c, s.kx, s.ox, s.oy, s.ky) : null, Object.assign({}, s, { c }));
        // only its used part
        let x0 = c.w, y0 = c.h, x1 = 0, y1 = 0; for (let y = 0, i = 3; y < c.h; y++) for (let x = 0; x < c.w; x++, i += 4) if (c.d[i]) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
        if (x1 <= x0) return { x: 0, y: 0, cv: new Canvas(1, 1) };
        const cv = new Canvas(x1 - x0, y1 - y0); for (let y = 0; y < cv.h; y++) cv.d.set(c.d.subarray(((y + y0) * c.w + x0) * 4, ((y + y0) * c.w + x1) * 4), y * cv.w * 4);
        return { x: x0, y: y0, cv };
    }, 12);
    s.c.blit(p.cv, p.x, p.y);
}
/** A small drawing that comes again elsewhere or later (a 7-segment figure): fn(s2) paints it once, b its box; on quarter pixels. */
function figure(s, key, b, fn) {
    const q = (v) => Math.round(v * 4) / 4, X = q(s.ox + b[0] * s.kx), Y = q(s.oy + b[1] * s.ky), ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, w = Math.ceil((b[2] - b[0]) * s.kx + fx) + 1, h = Math.ceil((b[3] - b[1]) * s.ky + fy) + 1;
    const p = kept(figs, [key, s.kx, s.ky, fx, fy, w, h].join('|'), () => { const mem = memory(w * h * 4), c = canvas(mem, w, h); fn(Object.assign({}, s, { c, ox: fx - b[0] * s.kx, oy: fy - b[1] * s.ky })); return { cv: c, mem }; }, 32);
    s.c.blit(p.cv, ix, iy);
}
/** A picture { w, h, z (zlib'd RGBA, base64) } into the box, each pixel the mean of those under it. */
function picture(s, im, x, y, w, h) {
    const d = require('zlib').inflateSync(Buffer.from(im.z, 'base64')), fx = im.w / w, fy = im.h / h;
    const a = area(s, [x, y, x + w, y + h]);
    for (let py = a[1]; py < a[3]; py++) for (let px = a[0]; px < a[2]; px++) {
        const u0 = ((px - s.ox) / s.kx - x) * fx, u1 = u0 + fx / s.kx, v0 = ((py - s.oy) / s.ky - y) * fy, v1 = v0 + fy / s.ky; let r = 0, g = 0, b = 0, al = 0, n = 0;
        for (let v = Math.floor(v0); v < v1; v++) for (let u = Math.floor(u0); u < u1; u++) {
            const m = Math.max(0, Math.min(u + 1, u1) - Math.max(u, u0)) * Math.max(0, Math.min(v + 1, v1) - Math.max(v, v0)); if (!m) continue; n += m; if (u < 0 || v < 0 || u >= im.w || v >= im.h) continue;
            const i = (v * im.w + u) * 4, q = d[i + 3] * m; r += d[i] * q; g += d[i + 1] * q; b += d[i + 2] * q; al += q;
        }
        if (al > 0) blend(s, px, py, r / al, g / al, b / al, al / n / 255);
    }
}

/* ---------- figures ---------- */
/** An empty picture in that memory. */
function canvas(mem, w, h) { const { Canvas } = require('./kit/canvas'), c = new Canvas(1, 1); c.w = w; c.h = h; c.d = new Uint8Array(mem.buffer, 0, w * h * 4); c.clear([0, 0, 0, 0]); return c; }
/** Text with a light gradient from its top (look: FIGURES). paint(cv, v, x, y, size, colour, opt): how a text is drawn there. */
function text(cv, v, x, y, sz, look, opt, paint) {
    const put = paint || ((c, a, b, d, e, f, g) => c.text(a, b, d, e, f, g)), s = surface(cv); if (!s) return put(cv, v, x, y, sz, '#f4f7fb', opt);
    const m = Math.min(s.kx, s.ky), px = sz * m, X = s.ox + x * s.kx, Y = s.oy + y * s.ky, st = gradient(look), fx = Math.round((X - Math.floor(X)) * 4) / 4, fy = Math.round((Y - Math.floor(Y)) * 4) / 4;
    const o = opt || {}, p = kept(words, [v, px, look, o.align, o.font, o.spacing, fx, fy, paint ? 1 : 0].join('|'), () => {
        const w = Math.ceil(s.c.textWidth(String(v), px, o) * 1.08) + 8, left = o.align === 'center' ? Math.ceil(w / 2) + 2 : o.align === 'right' ? w : 4, up = Math.ceil(px * 0.95) + 2;
        const cw = w + 8, ch = up + Math.ceil(px * 0.3) + 2, mem = memory(cw * ch * 4), c = canvas(mem, cw, ch); put(c, v, left + fx, up + fy, px, '#ffffff', o);
        const top = up - px * 0.72; for (let yy = 0, i = 0; yy < c.h; yy++) { const q = at(st, clamp((yy + 0.5 - top) / (px * 0.72), 0, 1)); for (let xx = 0; xx < c.w; xx++, i += 4) if (c.d[i + 3]) { c.d[i] = q[0]; c.d[i + 1] = q[1]; c.d[i + 2] = q[2]; } }
        return { cv: c, left, up, mem };
    }, 24);
    s.c.blit(p.cv, Math.floor(X) - p.left, Math.floor(Y) - p.up);
}
module.exports = { surface, pixels, fill, still, figure, picture, dab, glow, ball, boxIn, roundIn, bandAt, tone, at, hex, mix, stops, text, FIGURES, release, size, bytes, IDLE };
