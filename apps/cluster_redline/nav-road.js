'use strict';
// (1.7.55, the user, from four Figma drawings) the turn's picture of the HUD's Direction part and of the cluster's guidance,
// one drawing in three styles: 3D (icon) is a thick arrow lying on a road seen from the driver's seat, Glow a white arrow lit in
// the arrow colour on the same road, Basic (drawn) a bevelled arrow seen flat, the roads not taken in grey. Every shape is
// worked out from the maneuver here: no picture files.
const D2R = Math.PI / 180, W = 104, H = 112;
const hex = (c) => { const m = /^#([0-9a-f]{6})$/i.exec(c || ''), n = m ? parseInt(m[1], 16) : 0x37c6ff; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), WHITE = [255, 255, 255], BLACK = [0, 0, 0];
const SURFACE = [37, 48, 61], EDGE = [127, 140, 155], DASH = [170, 182, 196], GREY = [118, 129, 141], PIN = [255, 91, 77];

// ---- paths (a 100 x 100 plan, seen from above, y 100 at the driver) ----
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function smooth(p, r) {
    const o = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
        const q = p[i], a = p[i - 1], b = p[i + 1], la = len(q, a), lb = len(q, b), k = Math.min(r, la * (i > 1 ? 0.5 : 0.95), lb * (i < p.length - 2 ? 0.5 : 0.95));
        const A = [q[0] + (a[0] - q[0]) * k / la, q[1] + (a[1] - q[1]) * k / la], B = [q[0] + (b[0] - q[0]) * k / lb, q[1] + (b[1] - q[1]) * k / lb];
        for (let n = 0; n <= 8; n++) o.push(bez(A, q, B, n / 8));
    }
    o.push(p[p.length - 1]); return o;
}
const bez = (a, m, b, t) => [0, 1].map((k) => (1 - t) * (1 - t) * a[k] + 2 * (1 - t) * t * m[k] + t * t * b[k]);
function dense(p, d) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], l = len(a, b); if (l < 0.01) continue; const n = Math.max(1, Math.ceil(l / d)); for (let j = 1; j <= n; j++) o.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); } return o; }
const ringArc = (cx, cy, r, a, b, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * D2R; o.push([cx + Math.sin(t) * r, cy - Math.cos(t) * r]); } return o; };
const side = (p, d) => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = len(a, b) || 1; return [q[0] - (b[1] - a[1]) / l * d, q[1] + (b[0] - a[0]) / l * d]; });
const band = (p, w) => side(p, -w / 2).concat(side(p, w / 2).reverse());
/** The arrow along p as one outline: w thick, its head 2 hw wide and hl long, the head's back swept by no. */
function arrowLine(p, w, hw, hl, no) {
    const e = p[p.length - 1], q = p[p.length - 2], l = len(q, e), dx = (e[0] - q[0]) / l, dy = (e[1] - q[1]) / l, b = [e[0] - dx * (hl + no), e[1] - dy * (hl + no)], s = [];
    let total = 0; for (let i = 1; i < p.length; i++) total += len(p[i - 1], p[i]);
    for (let i = 0, at = 0, end = total - hl; i < p.length; i++) { const step = i ? len(p[i - 1], p[i]) : 0; if (i && at + step >= end) { const t = (end - at) / step; if (t > 0.01) s.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]); break; } at += step; s.push(p[i]); }
    return side(s, -w / 2).concat([[b[0] + dy * hw, b[1] - dx * hw], e, [b[0] - dy * hw, b[1] + dx * hw]], side(s, w / 2).reverse());
}

// ---- the turns: t the way to take, f the ways not taken, hw a highway's middle, lanes two lanes of one road, pin the destination.
// Drawn for the side that nav-glow.js shapeOf() names, mirrored for the other.
const SHAPES = {
    straight: { t: [[50, 100], [50, 2]] },
    left: { t: [[72, 100], [72, 27], [2, 27]], r: 24 },
    slightLeft: { t: [[66, 100], [66, 56], [20, 8]], r: 26 },
    sharpLeft: { t: [[74, 100]].concat(ringArc(57, 24, 17, 90, -58, 14), [[15, 59]]), r: 0 },
    uturn: { t: [[73, 100]].concat(ringArc(50, 28, 23, 90, -90, 16), [[27, 76]]), r: 0 },
    lane: { t: [[69, 100], [69, 76], [31, 40], [31, 2]], r: 20, lanes: true },
    fork: { t: [[50, 100], [50, 64], [82, 8]], r: 18, f: [[[50, 100], [50, 64], [18, 8]]] },
    triple0: { t: [[50, 100], [50, 70], [8, 20]], r: 16, f: [[[50, 100], [50, 6]], [[50, 100], [50, 70], [90, 22]]], w: 14 },
    triple1: { t: [[50, 100], [50, 2]], f: [[[50, 100], [50, 72], [10, 22]], [[50, 100], [50, 72], [90, 22]]], w: 14 },
    branch: { t: [[32, 100], [32, 58], [94, 26]], r: 20, f: [[[32, 100], [32, 4]]] },
    // keep on the main road: it bends, a small road goes straight on
    keep: { t: [[36, 100], [36, 58], [84, 10]], r: 30, f: [[[36, 62], [36, 16]]], thin: true },
    merge: { t: [[88, 100], [88, 86], [42, 46], [42, 4]], r: 18, hw: 32 },
    exit: { t: [[42, 100], [42, 66], [94, 22]], r: 20, hw: 32 },
    along: { t: [[61, 100], [61, 4]], hw: 50 },
    destLeft: { t: [[68, 100], [68, 24]], pin: [26, 30] },
    dest: { t: [[50, 100], [50, 56]], pin: [50, 14] },
};
/** A roundabout with right-hand traffic: in at the bottom, the exits counterclockwise, out by exit n. */
function roundabout(n) {
    const k = n || 3, count = Math.max(3, k), ang = (i) => 180 - i * 360 / (count + 1), g = ang(k), end = Math.min(g + 34, 138), at = (a, r) => [50 + Math.sin(a * D2R) * r, 48 - Math.cos(a * D2R) * r];
    const arc = ringArc(50, 48, 25, 142, end, Math.max(1, Math.round((142 - end) / 11))), curve = (a, m, b) => { const o = []; for (let i = 0; i <= 8; i++) o.push(bez(a, m, b, i / 8)); return o; };
    const f = []; for (let i = 1; i <= count; i++) f.push([at(ang(i), 25), at(ang(i), i === k ? 56 : 44)]);
    return { t: [[50, 100]].concat(curve([50, 88], [50, 74], arc[0]), arc.slice(1), curve(arc[arc.length - 1], at(g, 26), at(g, 34)).slice(1), [at(g, 54)]), r: 0, w: 12, head: [17, 19, 3], ring: true, f: f.concat([[[50, 100], [50, 73]]]), stub: count > 5 ? 11 : 21 };
}
function shape(state) {
    const m = String(state.maneuver || ''), b = String(state.branchType || ''), g = require('./nav-glow').shapeOf(state);
    if (!g[0]) return null;
    if (/^HIGHWAY_(IN|OUT)_STRAIGHT$/.test(b)) return ['along', false];
    if (g[0] === 'dest') return m === 'ARRIVAL_LEFT' ? ['destLeft', false] : m === 'ARRIVAL_RIGHT' ? ['destLeft', true] : ['dest', false];
    if (g[0] === 'branch' && /^KEEP_/.test(m) && !/^BRANCH_/.test(b)) return ['keep', g[1]];
    return g[0] === 'roundabout' ? ['roundabout', false, Number.isInteger(state.exitNumber) && state.exitNumber > 0 ? Math.min(12, state.exitNumber) : 0] : g;
}

// ---- the outlines in the 104 x 112 box, worked out once a shape ----
const made = new Map();
function outlines(name, flip, n, flat, bare) {
    const key = [name, flip, n, flat, bare].join(); let o = made.get(key); if (o) return o;
    const S = name === 'roundabout' ? roundabout(n) : SHAPES[name], w = S.w || 16, head = S.head || [w * 1.38, w * 1.7, 4], F = (q) => flip ? [100 - q[0], q[1]] : q;
    // the road seen from the driver's seat: narrower and shorter far away
    const V = flat ? (q) => q : (q) => { const t = (100 - q[1]) / 100, k = 1 / (1 + 0.8 * t); return [50 + (q[0] - 50) * k * 1.18, 100 - t * k * 1.8 * 98]; }, all = (p) => p.map((q) => V(F(q)));
    const way = dense(smooth(S.t, S.r || 0), 4), off = (S.f || []).map((p) => dense(smooth(p, 18), 6)), roads = [], lines = [], RW = S.ring ? 21 : 30;
    const dashes = (x) => [92, 72, 52, 32, 12].forEach((y) => lines.push(all(band([[x, y + 5], [x, y - 5]], flat ? 3.4 : 2.8))));
    const x = S.hw || 50;
    if (!bare) {
        if (flat) {
            if (S.hw) [-22, 22].forEach((d) => lines.push(all(band([[x + d, 100], [x + d, 0]], 4))));
            off.forEach((p) => roads.push([null, all(band(p, S.thin ? 9 : S.ring ? Math.min(w, S.stub) : w))]));
        } else {
            const e = way[way.length - 1], q = way[way.length - 2], l = len(q, e), on = name === 'dest' ? dense([[50, 100], [50, 34]], 6) : dense(way.concat([[e[0] + (e[0] - q[0]) / l * 4, e[1] + (e[1] - q[1]) / l * 4]]), 6);
            const list = S.lanes ? [[dense([[50, 100], [50, -2]], 6), 78]] : S.hw ? [[dense([[x, 100], [x, -2]], 6), 46]].concat(name === 'along' ? [] : [[on, 26]]) : (S.ring ? [] : [[on, RW]]).concat(off.map((p) => [p, S.ring && p[0][1] !== 100 ? S.stub : S.thin ? 18 : RW]));
            list.forEach(([p, rw]) => roads.push([all(band(p, rw + 4)), all(band(p, rw))]));
            if (S.ring) roads.push([all(ringArc(50, 48, 37.5, 0, 351, 39)), all(ringArc(50, 48, 35.5, 0, 351, 39))]);
        }
        if (S.hw || S.lanes) dashes(x);
    }
    o = { roads, lines, arrow: all(flat ? arrowLine(way, w, head[0], head[1], head[2]) : arrowLine(way, w * 0.95, head[0] * 0.95, head[1], head[2])), pin: S.pin && V(F(S.pin)), pr: flat ? 16 : 13,
        ring: S.ring && (flat ? { c: V([50, 48]), r: 25, w } : { c: V([50, 48]), outer: all(ringArc(50, 48, 14, 0, 345, 23)), inner: all(ringArc(50, 48, 12, 0, 345, 23)) }) };
    // into the box, as large as it goes (never larger than drawn), standing on its bottom and clear of the road's name above it
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; const see = (p) => p.forEach((q) => { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
    o.roads.forEach((r) => see(r[0] || r[1])); o.lines.forEach(see); see(o.arrow); if (o.pin) see([[o.pin[0] - o.pr, o.pin[1] - o.pr], [o.pin[0] + o.pr, o.pin[1] + o.pr]]);
    if (o.ring && flat && !bare) see([[50 - 31, 48], [50 + 31, 48]]);
    if (!flat) see(o.arrow.map((q) => [q[0], q[1] - 5]));   // (3D lifts it off the road)
    const k = Math.min(1, (W - 8) / (x1 - x0), 94 / (y1 - y0)), P = (q) => [W / 2 + (q[0] - (x0 + x1) / 2) * k, 107 - (y1 - q[1]) * k], T = (p) => p.map(P);
    o.roads = o.roads.map((r) => [r[0] && lean(T(r[0])), lean(T(r[1]))]); o.lines = o.lines.map(T); o.arrow = lean(T(o.arrow)); if (o.pin) o.pin = P(o.pin); o.pr *= k; o.k = k;
    if (o.ring) { o.ring.c = P(o.ring.c); if (flat) { o.ring.r *= k; o.ring.w *= k; } else { o.ring.outer = T(o.ring.outer); o.ring.inner = T(o.ring.inner); } }
    if (made.size >= 24) made.clear();
    made.set(key, o); return o;
}
/** An outline without the points that hardly bend it (every one costs when it is stroked). */
function lean(p) {
    const o = [p[0]]; let a = 0;
    for (let i = 2; i < p.length; i++) { const q = p[a], r = p[i], l = len(q, r) || 1; let off = 0; for (let j = a + 1; j < i; j++) off = Math.max(off, Math.abs((p[j][0] - q[0]) * (r[1] - q[1]) - (p[j][1] - q[1]) * (r[0] - q[0])) / l); if (off > 0.12) { a = i - 1; o.push(p[a]); } }
    o.push(p[p.length - 1]); return o;
}
/** What of a polygon lies on one side of the line at y: below it (z 1) or above it (z -1). */
function cut(p, y, z) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], A = (a[1] - y) * z >= 0, B = (b[1] - y) * z >= 0; if (A) o.push(a); if (A !== B) o.push([a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y]); } return o; }
function below(p, y) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], A = a[1] >= y, B = b[1] >= y; if (A) o.push(a); if (A !== B) o.push([a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y]); } return o; }

/** Paint the turn of state in its 104 x 112 box at (x, y), s times the size. color, ink: '#rrggbb'. bare: the arrow alone,
 *  without roads and number (the small one of the turn after the next). False for a turn it has no picture for. */
function picture(cv, state, color, ink, x, y, s, bare) {
    const sh = shape(state); if (!sh) return false;
    const style = state.arrowStyle === 'glow' ? 'glow' : state.arrowStyle === 'drawn' ? 'basic' : '3d', o = outlines(sh[0], !!sh[1], sh[2] || 0, style === 'basic', !!bare), c = hex(color);
    const Q = (p) => p.map((q) => [x + q[0] * s, y + q[1] * s]), a = Q(o.arrow), k = o.k * s;
    const fill = (p, col) => { if (typeof cv.fill === 'function') cv.fill(p, col); else for (let i = 2; i < p.length; i++) cv.quad([p[0], p[i - 1], p[i], p[i]], col); };
    const around = (w, col) => { const p = a.concat([a[0]]); if (typeof cv.stroke === 'function') cv.stroke(p, w * k, col); else cv.polyline(p, w * k, col); };
    let top = Infinity, low = -Infinity; a.forEach((q) => { top = Math.min(top, q[1]); low = Math.max(low, q[1]); });
    // from light at the top to dark at the driver
    // (each shade a slice reaching a little under the next one, so that no seam shows)
    const shaded = (hi, lo, n) => { for (let i = 0; i < n; i++) { let p = i ? cut(a, top + (low - top) * i / n, 1) : a; if (i < n - 1) p = cut(p, top + (low - top) * (i + 1) / n + 2.5 * s, -1); if (p.length > 2) fill(p, mix(hi, lo, i / (n - 1)).concat([255])); } };
    // the lit and the dark edge inside the outline, mitred at its corners
    const bevel = (p, w, tone, light, dark) => {
        let area = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; area += q[0] * r[1] - r[0] * q[1]; }); const z = area > 0 ? -1 : 1, E = [];
        p = p.filter((q, i) => len(q, p[(i + 1) % p.length]) > 0.05);
        p.forEach((q, i) => { const r = p[(i + 1) % p.length], l = len(q, r); E.push([(r[1] - q[1]) / l * z, -(r[0] - q[0]) / l * z]); });
        const inner = p.map((q, i) => { const m = E[(i || E.length) - 1], n = E[i], d = w / Math.max(0.3, 1 + m[0] * n[0] + m[1] * n[1]); return [q[0] + (m[0] + n[0]) * d, q[1] + (m[1] + n[1]) * d]; });
        p.forEach((q, i) => { const j = (i + 1) % p.length, r = p[j], lit = E[i][0] * 0.5 + E[i][1] * 0.87, t = tone((q[1] + r[1]) / 2); fill([q, r, inner[j], inner[i]], (lit > 0 ? mix(t, WHITE, lit * light) : mix(t, BLACK, -lit * dark)).concat([255])); });
    };
    // 1 the roads: every edge first, then every surface, so that roads which meet are one
    o.roads.forEach((r) => { if (r[0]) fill(Q(r[0]), EDGE.concat([255])); });
    if (style === 'basic') {
        const g = (yy) => mix(GREY, BLACK, 0.4 * Math.max(0, Math.min(1, (yy - y) / (H * s))));
        if (o.ring && !bare) cv.arc(x + o.ring.c[0] * s, y + o.ring.c[1] * s, (o.ring.r - o.ring.w / 2) * s, (o.ring.r + o.ring.w / 2) * s, 0, 360, g(y + 48 * s).concat([255]));
        o.roads.forEach((r) => { const p = Q(r[1]); fill(p, g(p[0][1]).concat([255])); });
    } else o.roads.forEach((r) => fill(Q(r[1]), SURFACE.concat([255])));
    if (o.ring && !bare && o.ring.outer) { fill(Q(o.ring.outer), EDGE.concat([255])); fill(Q(o.ring.inner), [11, 15, 20, 255]); }
    o.lines.forEach((p) => fill(Q(p), (style === 'basic' ? GREY : DASH).concat([255])));
    // 2 the arrow
    if (style === 'glow') {
        [[10, 40], [7, 80]].forEach(([w, al]) => around(w, c.concat([al])));
        around(4.4, c.concat([255])); fill(a, [255, 255, 255, 255]);
    } else if (style === '3d') {
        // lifted off the road: the wall under its edge, then the face
        const h = 5 * k, wall = mix(c, BLACK, 0.5).concat([255]), up = a.map((q) => [q[0], q[1] - h]);
        fill(a, wall); fill(a.map((q) => [q[0], q[1] - h / 2]), wall);
        up.forEach((q, i) => { const r = up[(i + 1) % up.length]; if (Math.abs(q[0] - r[0]) > 0.02) cv.quad([q, r, [r[0], r[1] + h], [q[0], q[1] + h]], wall); });
        a.forEach((q, i) => { a[i] = up[i]; }); top -= h; low -= h;
        shaded(mix(c, WHITE, 0.6), mix(c, BLACK, 0.12), 20);
    } else {
        around(4.5, c.concat([56]));
        const hi = mix(c, WHITE, 0.45), lo = mix(c, BLACK, 0.16); shaded(hi, lo, 20);
        bevel(a, 2 * k, (yy) => mix(hi, lo, Math.max(0, Math.min(1, (yy - top) / (low - top)))), 0.7, 0.5);
    }
    // 3 the destination, the exit's number
    if (o.pin && !bare) {
        const px = x + o.pin[0] * s, py = y + o.pin[1] * s, r = o.pr * s, p = ringArc(px, py, r, -125, 125, 20); p.push([px, py + r * 1.95]);
        fill(p, PIN.concat([255])); cv.arc(px, py, 0, r * 0.42, 0, 360, [255, 255, 255, 255]);
    }
    if (o.ring && !bare && sh[2]) { const z = (style === 'basic' ? 22 : 19) * k; cv.text(String(sh[2]), x + o.ring.c[0] * s, y + o.ring.c[1] * s + z * 0.36, z, ink, { align: 'center', font: 'num', literal: true }); }
    return true;
}
module.exports = { picture, shape, W, H };
