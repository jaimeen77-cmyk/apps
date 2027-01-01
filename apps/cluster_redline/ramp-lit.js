'use strict';
// The Ramp layout's shaded look (1.7.57, the user, from the Figma drawings: "1 and 2 together, the first revs slightly blue,
// sizes as they were"): the band lit from above, slightly blue at 0, white, then yellow and red towards the redline; the alert
// blocks and the square figures with a light gradient. Everything sits where rl-hud-m.js's flat drawing has it. That one still
// measures the parts (redline-hud.js bounds), so a place or size the user saved stays right.
// Painted pixel by pixel, no polygons: the band's pixels (where along it, where across it) are worked out once for each size
// and kept, a new rpm only chooses the lit or the unlit colour of each.
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16));
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const stops = (list) => list.map((s) => [s[0], hex(s[1])]);
/** The colour at t in stops [[t, [r, g, b]], ...]. */
function at(st, t) {
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mix(st[i - 1][1], st[i][1], clamp((t - st[i - 1][0]) / Math.max(1e-6, st[i][0] - st[i - 1][0]), 0, 1));
    return st[st.length - 1][1];
}
// across the band (0 its top edge, 1 its bottom edge)
const BLUE = stops([[0, '#f2f9ff'], [0.3, '#c2e0ff'], [0.65, '#93c3f2'], [1, '#4f7fae']]), CREAM = stops([[0, '#ffffff'], [0.3, '#f2ecdd'], [0.65, '#d3ccba'], [1, '#8f897a']]),
    AMBER = stops([[0, '#fff0b8'], [0.3, '#ffd34a'], [0.65, '#eeb01e'], [1, '#a06d08']]), RED = stops([[0, '#ffb09c'], [0.3, '#ff5a44'], [0.65, '#e8352a'], [1, '#8c1610']]),
    GREEN = stops([[0, '#c9ffd6'], [0.3, '#5bea82'], [1, '#1f9a47']]);
const FIG = stops([[0, '#ffffff'], [0.45, '#f0eadb'], [1, '#b3ac9b']]), FIG_RED = stops([[0, '#ff9d8a'], [0.5, '#f2402f'], [1, '#b01e14']]);
const TRACK = hex('#e4dfd1'), Z_YELLOW = hex('#f3c936'), Z_RED = hex('#ff4a38'), TICK = hex('#3a372f'), WHITE = [255, 255, 255], TIP = hex('#ff3b2c');
/** One colour as the band's shades (on electricity the band has the power's colour). */
const shadesOf = (col) => { const c = hex(col), K = [0, 0, 0]; return [[0, mix(c, WHITE, 0.65)], [0.3, mix(c, WHITE, 0.18)], [0.65, c], [1, mix(c, K, 0.45)]]; };
const LEAN = 0.62;   // the band's end and its marks lean as the alert blocks do

/** The canvas under cv and where the layout's own units land on it: { c, kx, ky, ox, oy }, null when there are no pixels. */
function surface(cv) { let s = null; if (typeof cv.raw === 'function') cv.raw((c, kx, ky, ox, oy) => { s = { c, kx, ky, ox, oy }; }); if (s) touch(); return s; }
/** The pixels a box of layout units touches. */
function area(s, x0, y0, x1, y1) {
    return [Math.max(0, Math.floor(s.ox + x0 * s.kx) - 1), Math.max(0, Math.floor(s.oy + y0 * s.ky) - 1), Math.min(s.c.w, Math.ceil(s.ox + x1 * s.kx) + 1), Math.min(s.c.h, Math.ceil(s.oy + y1 * s.ky) + 1)];
}
/** Colour r, g, b at cover a (0..1) over what pixel px, py has: the kit's _blend, its commonest cases (nothing there, fully covered) at once. */
function blend(s, px, py, r, g, b, a) {
    if (!(a > 0)) return;
    const d = s.c.d, i = (py * s.c.w + px) * 4, under = d[i + 3];
    if (a >= 1 || !under) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a >= 1 ? 255 : a * 255; return; }
    const k = under / 255 * (1 - a), o = a + k;
    d[i] = (r * a + d[i] * k) / o; d[i + 1] = (g * a + d[i + 1] * k) / o; d[i + 2] = (b * a + d[i + 2] * k) / o; d[i + 3] = o * 255;
}
const put = (s, px, py, c, a) => blend(s, px, py, c[0], c[1], c[2], a);

/* ---------- the band ---------- */
const shapes = new Map(), paints = new Map(), figures = new Map();
// (the user: only while it is used) let go once Ramp has not been drawn for a while: another layout, the HUD down, the car standing off
const IDLE = 60000; let used = 0, timer = null;
function release() { shapes.clear(); paints.clear(); figures.clear(); if (timer) clearTimeout(timer); timer = null; }
function arm(ms) { timer = setTimeout(() => { timer = null; const left = used + IDLE - Date.now(); if (left > 0 && left <= IDLE) arm(left); else release(); }, ms); if (timer && timer.unref) timer.unref(); }
function touch() { used = Date.now(); if (!timer) arm(IDLE); }
function kept(map, key, make, max) { let v = map.get(key); if (!v) { if (map.size >= (max || 8)) map.clear(); v = make(); map.set(key, v); } return v; }
/** The band's pixels at this size: index, x, y, s (along it), d (across it, + up), e (s along its leaning marks), cov (its outline). */
function shape(s, B) {
    return kept(shapes, [s.c.w, s.c.h, s.kx, s.ky, s.ox, s.oy].join(), () => {
        const out = [], H = B.t / 2, k = Math.sqrt(s.kx * s.ky), a = area(s, B.x0 - H, B.y - H, B.x1, B.y0 + H), cx = B.flatX, cy = B.y + B.r, ux = B.u[0], uy = B.u[1], th = Math.acos(ux);
        for (let py = a[1]; py < a[3]; py++) for (let px = a[0]; px < a[2]; px++) {
            const x = (px + 0.5 - s.ox) / s.kx, y = (py + 0.5 - s.oy) / s.ky; let q, d;
            const an = Math.atan2(cx - x, cy - y);
            if (x >= cx) { q = B.sB + x - cx; d = B.y - y; }
            else if (an >= 0 && an <= th) { q = B.sA + (1 - an / th) * (B.sB - B.sA); d = Math.sqrt((cx - x) * (cx - x) + (cy - y) * (cy - y)) - B.r; }
            else { q = (x - B.x0) * ux + (y - B.y0) * uy; d = (x - B.x0) * uy - (y - B.y0) * ux; }
            const e = q - LEAN * d, cov = clamp((H - Math.abs(d)) * k + 0.5, 0, 1) * clamp(q * k + 0.5, 0, 1) * clamp((B.L - Math.max(q, e)) * k + 0.5, 0, 1);
            if (cov > 0) out.push([px, py, q, d, e, cov]);
        }
        return { k, n: out.length, x: Uint16Array.from(out, (v) => v[0]), y: Uint16Array.from(out, (v) => v[1]), s: Float32Array.from(out, (v) => v[2]), d: Float32Array.from(out, (v) => v[3]), e: Float32Array.from(out, (v) => v[4]), cov: Float32Array.from(out, (v) => v[5]) };
    });
}
/** The lit colour (r, g, b) and the unlit one (r, g, b, a 0..1) of each of its pixels. o: { max, redline, red, ev }. */
function paintOf(s, B, G, o) {
    return kept(paints, [s.c.w, s.c.h, s.kx, s.ky, s.ox, s.oy, o.max, o.redline, !!o.red, o.ev || ''].join(), () => {
        const lit = new Uint8Array(G.n * 3), off = new Float32Array(G.n * 4), H = B.t / 2, S = B.at, one = o.ev ? shadesOf(o.ev) : null;
        const c1 = Math.max(1200, o.redline - 2100), along = [[700, BLUE], [Math.min(2600, c1), CREAM], [c1, CREAM], [Math.max(c1 + 200, o.redline - 670), AMBER], [o.redline + 500, RED]].map((v) => [S(v[0], o.max), v[1]]);
        const sy = o.ev ? Infinity : S(Math.max(2000, o.redline - 600), o.max), sr = o.ev ? Infinity : S(o.redline, o.max), marks = []; for (let r = 1000; r < o.max; r += 1000) marks.push(S(r, o.max));
        for (let i = 0; i < G.n; i++) {
            const t = clamp((H - G.d[i]) / B.t, 0, 1), q = G.s[i], e = G.e[i]; let c;
            if (o.red) c = at(RED, t); else if (one) c = at(one, t);
            else { let j = 1; while (j < along.length - 1 && along[j][0] < q) j++; c = mix(at(along[j - 1][1], t), at(along[j][1], t), clamp((q - along[j - 1][0]) / Math.max(1e-6, along[j][0] - along[j - 1][0]), 0, 1)); }
            let near = Infinity; for (const m of marks) near = Math.min(near, Math.abs(e - m));
            c = mix(c, TICK, 0.75 * clamp((0.8 - near) * G.k + 0.5, 0, 1));
            lit[i * 3] = c[0]; lit[i * 3 + 1] = c[1]; lit[i * 3 + 2] = c[2];
            // unlit: a line along the top, glass fading downwards under it, a short mark every 1000
            const z = e >= sr ? Z_RED : e >= sy ? Z_YELLOW : TRACK, glass = z === TRACK ? 0.2 - 0.16 * t : 0.36 - 0.29 * t, line = clamp((G.d[i] - (H - 2.4)) * G.k + 0.5, 0, 1);
            const mark = 0.9 * clamp((1 - near) * G.k + 0.5, 0, 1) * clamp((G.d[i] + 1) * G.k + 0.5, 0, 1);
            off[i * 4] = z[0]; off[i * 4 + 1] = z[1]; off[i * 4 + 2] = z[2]; off[i * 4 + 3] = Math.max(glass, line, mark);
        }
        return { lit, off };
    });
}
/** A soft light round the lit band's end at (x, y), kept inside the part's own box (13 up, 21 down). */
function glow(s, x, y, right, c) {
    const rx = 34, a = area(s, x - rx, y - 13, Math.min(x + rx, right), y + 21);
    for (let py = a[1]; py < a[3]; py++) for (let px = a[0]; px < a[2]; px++) {
        const dx = (px + 0.5 - s.ox) / s.kx - x, dy = (py + 0.5 - s.oy) / s.ky - y, u = dx / (dx > 0 ? Math.max(1, Math.min(rx, right - x)) : rx), v = dy / (dy < 0 ? 13 : 21);
        put(s, px, py, c, 0.42 * (1 - Math.sqrt(u * u + v * v)));
    }
}
/** o: { rpm, max, redline, red (flashing), ev (its colour) }; B: the band's geometry (rl-hud-m.js RP). */
function band(s, B, o) {
    const G = shape(s, B), P = paintOf(s, B, G, o), on = o.rpm > 50, end = on ? B.at(o.rpm, o.max) : -1e9, k = G.k / Math.sqrt(1 + LEAN * LEAN);
    const tip = o.red || o.rpm >= o.redline || o.ev ? WHITE : TIP;
    if (on) { const p = B.point(end); glow(s, p.x, p.y, B.x1 + 3, o.ev ? hex(o.ev) : o.red || o.rpm >= o.redline ? Z_RED : o.rpm > o.redline - 1200 ? AMBER[1][1] : o.rpm < 2000 ? BLUE[1][1] : hex('#fff3d8')); }
    const lit = P.lit, off = P.off, X = G.x, Y = G.y, E = G.e, C = G.cov, before = end - 4, past = end + 3;
    for (let i = 0, n = G.n; i < n; i++) {
        const e = E[i], i3 = i * 3, i4 = i * 4;
        if (e < before) { blend(s, X[i], Y[i], lit[i3], lit[i3 + 1], lit[i3 + 2], C[i]); continue; }
        if (e > past) { blend(s, X[i], Y[i], off[i4], off[i4 + 1], off[i4 + 2], off[i4 + 3] * C[i]); continue; }
        // the few round the end: part lit, part not, and the light mark over them
        const l = clamp((end - e) * k + 0.5, 0, 1), b = off[i4 + 3] * (1 - l), a = l + b, m = clamp((e - end + 2.6) * k + 0.5, 0, 1) * clamp((end + 0.8 - e) * k + 0.5, 0, 1), A = m + a * (1 - m);
        const q = (j) => (tip[j] * m + (lit[i3 + j] * l + off[i4 + j] * b) * (1 - m)) / (A || 1);
        blend(s, X[i], Y[i], q(0), q(1), q(2), A * C[i]);
    }
}

/* ---------- an alert block ---------- */
const BLOCK = { green: [GREEN, hex('#8fa79a'), hex('#8b958f')], yellow: [AMBER, hex('#b99a4a'), hex('#a58a45')], red: [RED, hex('#c05a4e'), hex('#b0473c')] };
/** Pixels kept as x, y, r, g, b, cover. */
function stamp(s, key, make) {
    const v = kept(figures, [s.c.w, s.c.h, s.kx, s.ky, s.ox, s.oy, key].join(), () => Float32Array.from(make()), 160);
    for (let i = 0; i < v.length; i += 6) blend(s, v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], v[i + 5]);
}
/** q: its corners (top left, top right, bottom right, bottom left). */
function block(s, q, tone, lit) { stamp(s, [q, tone, !!lit].join(), () => blockPixels(s, q, tone, lit)); }
function blockPixels(s, q, tone, lit) {
    const out = [], T = BLOCK[tone], top = q[0][1], bot = q[2][1], lean = (q[0][0] - q[3][0]) / (bot - top), n = 1 / Math.sqrt(1 + lean * lean), k = Math.sqrt(s.kx * s.ky), a = area(s, q[3][0] - 1, top - 1, q[1][0] + 1, bot + 1);
    for (let py = a[1]; py < a[3]; py++) { const y = (py + 0.5 - s.oy) / s.ky, c = mix(at(T[0], (y - top) / (bot - top)), WHITE, y - top < 1 ? 0.5 : 0); for (let px = a[0]; px < a[2]; px++) {
        const x = (px + 0.5 - s.ox) / s.kx - lean * (bot - y), d = Math.min((x - q[3][0]) * n, (q[2][0] - x) * n, y - top, bot - y);   // how far inside
        const inside = clamp(d * k + 0.5, 0, 1), line = lit ? 0 : clamp((0.65 - Math.abs(d)) * k + 0.5, 0, 1), fill = (lit ? 1 : 0.14) * inside * (1 - line), cov = line + fill;
        if (cov > 0) { const v = lit ? c : mix(T[1], T[2], line / cov); out.push(px, py, v[0], v[1], v[2], cov); }
    } }
    return out;
}

/* ---------- square figures ---------- */
// where two bars meet and none goes on: that outer corner is rounded. [bar, bar, not this one, x side, y of the corner]
const CORNERS = [['a', 'f', '', 0, 0], ['a', 'b', '', 1, 0], ['d', 'e', '', 0, 3], ['d', 'c', '', 1, 3], ['g', 'f', 'e', 0, 2], ['g', 'e', 'f', 0, 1], ['g', 'b', 'c', 1, 2], ['g', 'c', 'b', 1, 1]];
/** One figure, in one colour where s.flat (1.7.100, the HUD: dark is see-through there) (its bars: BD in rl-hud-m.js), x, y, w, h, bars t thick, lit from above. Its pixels are kept (x, y, r, g, b, cover). */
function figure(s, on, x, y, w, h, t, red) {
    if (!on) return;
    stamp(s, [on, x, y, w, h, t, !!red, !!s.flat].join(), () => figurePixels(s, on, x, y, w, h, t, red));
}
function figurePixels(s, on, x, y, w, h, t, red) {
    const out = [];
    const m = (h - t) / 2, has = (b) => on.indexOf(b) >= 0, st = red ? FIG_RED : FIG, R = { a: [x, y, w, t], g: [x, y + m, w, t], d: [x, y + h - t, w, t], f: [x, y, t, m + t], b: [x + w - t, y, t, m + t], e: [x, y + m, t, h - m], c: [x + w - t, y + m, t, h - m] };
    const bars = on.split('').map((b) => R[b]), rad = t / 2, levels = [y, y + m, y + m + t, y + h], k = Math.sqrt(s.kx * s.ky);
    const cut = CORNERS.filter((c) => has(c[0]) && has(c[1]) && !(c[2] && has(c[2]))).map((c) => { const up = c[4] < 2; return { x: c[3] ? x + w - rad : x + rad, y: levels[c[4]] + (up ? rad : -rad), sx: c[3] ? 1 : -1, sy: up ? -1 : 1 }; });
    const a = area(s, x, y, x + w, y + h), over = (p, lo, hi) => clamp(Math.min(p + 1, hi) - Math.max(p, lo), 0, 1);
    for (let py = a[1]; py < a[3]; py++) { const Y = (py + 0.5 - s.oy) / s.ky, c = at(st, s.flat ? st[1][0] : (Y - y) / h); for (let px = a[0]; px < a[2]; px++) {
        let cov = 0; for (const b of bars) cov = Math.max(cov, over(px, s.ox + b[0] * s.kx, s.ox + (b[0] + b[2]) * s.kx) * over(py, s.oy + b[1] * s.ky, s.oy + (b[1] + b[3]) * s.ky));
        if (!cov) continue;
        const X = (px + 0.5 - s.ox) / s.kx;
        for (const q of cut) { const dx = (X - q.x) * q.sx, dy = (Y - q.y) * q.sy; if (dx > 0 && dy > 0 && dx <= rad + 1 && dy <= rad + 1) cov = Math.min(cov, clamp((rad - Math.sqrt(dx * dx + dy * dy)) * k + 0.5, 0, 1)); }
        out.push(px, py, c[0], c[1], c[2], cov);
    } }
    return out;
}
const size = () => shapes.size + paints.size + figures.size;
module.exports = { surface, band, block, figure, release, size, IDLE };
