'use strict';
// (1.5.25, the user's reference sheet) the "Glow" arrow style of the HUD's Direction part: a white arrow with a glow in the
// arrow colour (navColor), the distance to the turn as ten steps on the left (lit from the bottom as it comes near) and
// the distance in large white figures on the right. Drawn at the part's size (240 x 112 units through a scaled
// canvas: no resampling); a new picture only when the Direction key (render-state navKey) changes.
const W = 240, H = 112;
// a path with an arrow head at its end, in the arrow's 100 x 100 box: {shaft, head}; r rounds the corners
function smooth(pts, r) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i], a = pts[i - 1], b = pts[i + 1], la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(r, la / 2, lb / 2);
        const A = [p[0] + (a[0] - p[0]) * k / la, p[1] + (a[1] - p[1]) * k / la], B = [p[0] + (b[0] - p[0]) * k / lb, p[1] + (b[1] - p[1]) * k / lb];
        for (let n = 0; n <= 10; n++) { const t = n / 10, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * p[0] + t * t * B[0], u * u * A[1] + 2 * u * t * p[1] + t * t * B[1]]); }
    }
    out.push(pts[pts.length - 1]); return out;
}
function arrowShape(pts, r, hw, hl, w) {
    const p = smooth(pts, r), e = p[p.length - 1], q = p[p.length - 2], l = Math.hypot(e[0] - q[0], e[1] - q[1]) || 1, dx = (e[0] - q[0]) / l, dy = (e[1] - q[1]) / l, base = [e[0] - dx * hl, e[1] - dy * hl];
    // the shaft stops inside the head: the last hl units of the path are the head's
    let acc = 0, cut = p.length - 1;
    for (let i = p.length - 1; i > 0; i--) { acc += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (acc >= hl) { cut = i - 1; break; } }
    return { shaft: p.slice(0, cut + 1).concat([[base[0] + dx * 2, base[1] + dy * 2]]), head: [[base[0] - dy * hw, base[1] + dx * hw], [base[0] + dy * hw, base[1] - dx * hw], e], w };
}
const mirror = (s) => Object.assign({}, s, s.shaft ? { shaft: s.shaft.map(([x, y]) => [100 - x, y]) } : {}, s.head ? { head: s.head.map(([x, y]) => [100 - x, y]).reverse() } : {});
const SHAPES = {
    straight: () => [arrowShape([[50, 100], [50, 14]], 0, 17, 22)],
    left: () => [arrowShape([[64, 100], [64, 46], [16, 46]], 22, 17, 22)],
    slightLeft: () => [arrowShape([[62, 100], [62, 62], [24, 22]], 26, 17, 22)],
    // (1.6.33) a rounder hook: up, then back down to the left
    sharpLeft: () => [arrowShape([[70, 100], [70, 22], [16, 76]], 34, 17, 22)],
    uturn: () => [arrowShape([[68, 100], [68, 40], [68, 18], [32, 18], [32, 40], [32, 76]], 18, 17, 22)],
    lane: () => [arrowShape([[70, 100], [70, 74], [32, 44], [32, 14]], 18, 17, 22)],
    // (1.6.33) a highway: a wide dim road with its edge lines and a dashed line between its two lanes; the entry joins the
    // near lane (this one: on the left), the exit leaves from it
    merge: () => [{ faint: true, shaft: [[28, 100], [28, 6]], w: 38 }, arrowShape([[82, 100], [82, 84], [38, 50], [38, 12]], 20, 17, 22)],
    // the road not taken: a dim road (1.6.33: drawn as a road, from the bottom), no glow; the road to take: the glowing arrow
    exit: () => [{ faint: true, shaft: [[25, 100], [25, 6]], w: 38 }, arrowShape([[34, 100], [34, 72], [52, 52], [90, 42]], 20, 17, 22)],
    fork: () => [{ faint: true, shaft: smooth([[50, 100], [50, 64], [22, 18]], 16), w: 32 }, arrowShape([[50, 100], [50, 64], [78, 18]], 18, 17, 22)],
    branch: () => [{ faint: true, shaft: smooth([[36, 100], [36, 8]], 0), w: 32 }, arrowShape([[36, 100], [36, 66], [86, 36]], 20, 17, 22)],
    triple0: () => [{ faint: true, shaft: smooth([[50, 100], [50, 66], [50, 10]], 0), w: 32 }, { faint: true, shaft: smooth([[50, 100], [50, 66], [84, 22]], 16), w: 32 }, arrowShape([[50, 100], [50, 66], [16, 22]], 16, 17, 22)],
    triple1: () => [{ faint: true, shaft: smooth([[50, 100], [50, 66], [16, 22]], 16), w: 32 }, { faint: true, shaft: smooth([[50, 100], [50, 66], [84, 22]], 16), w: 32 }, arrowShape([[50, 100], [50, 8]], 0, 17, 22)],
};
// the maneuver (and a highway / fork branch) as a shape name, mirrored for the right
function shapeOf(state) {
    const m = String(state.maneuver || ''), b = String(state.branchType || ''), hw = /^HIGHWAY_(IN|OUT)_(LEFT|RIGHT|STRAIGHT)$/.exec(b);
    // (1.6.33) the entry's shape joins on the left: mirrored for the right (it was the other way round)
    if (hw) return hw[2] === 'STRAIGHT' ? ['straight', false] : hw[1] === 'OUT' ? ['exit', hw[2] === 'LEFT'] : ['merge', hw[2] === 'RIGHT'];
    if (/^TRIPLE_FORK_STRAIGHT$/.test(b)) return ['triple1', false];
    if (/^TRIPLE_FORK_(LEFT|RIGHT)$/.test(b)) return ['triple0', /RIGHT/.test(b)];
    if (/^FORK_(LEFT|RIGHT)$/.test(b)) return ['fork', /LEFT/.test(b)];
    if (/^BRANCH_(LEFT|RIGHT)$/.test(b)) return ['branch', /LEFT/.test(b)];
    if (/^ARRIVAL/.test(m)) return ['dest', false];
    if (m === 'ROUNDABOUT') return ['roundabout', false];
    if (m === 'STRAIGHT_ON' || /^TRIPLE_FORK_STRAIGHT$/.test(b)) return ['straight', false];
    if (/^UTURN/.test(m)) return ['uturn', m === 'UTURN_RIGHT'];
    if (/^LANE_/.test(m)) return ['lane', m === 'LANE_RIGHT'];
    // (1.6.33) keep-on-main-road with its main road, as the branch
    if (/^KEEP_/.test(m)) return ['branch', /LEFT/.test(m)];
    if (/^SLIGHT_/.test(m)) return ['slightLeft', /RIGHT/.test(m)];
    if (/^(HARD|SHARP)_/.test(m)) return ['sharpLeft', /RIGHT/.test(m)];
    if (m === 'LEFT' || m === 'RIGHT') return ['left', m === 'RIGHT'];
    return [null, false];
}
// (1.6.33, the user: "draw the grey lines as roads") a road along p, w wide: a dark surface with flat ends, solid edge
// lines and a dashed middle line
function road(box, p, w) {
    const n = p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const off = (d) => p.map((q, i) => [q[0] + n[i][0] * d, q[1] + n[i][1] * d]), L = off(-w / 2), R = off(w / 2), LINE = [150, 158, 170, 255];
    for (let i = 1; i < p.length; i++) box.fill([L[i - 1], R[i - 1], R[i], L[i]], [52, 58, 68, 255]);
    [off(-w / 2 + 3), off(w / 2 - 3)].forEach((e) => box.stroke(e, 2.4, LINE));
    // the middle: 8 on, 8 off along the path
    let run = 0, on = [];
    for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let t = 0; t < l; t += 1) { const q = [a[0] + (b[0] - a[0]) * t / l, a[1] + (b[1] - a[1]) * t / l], lit = (run + t) % 16 >= 4 && (run + t) % 16 < 12;
            if (lit) on.push(q); else if (on.length > 1) { box.stroke(on, 2.4, LINE); on = []; } else on = []; }
        run += l;
    }
    if (on.length > 1) box.stroke(on, 2.4, LINE);
}
// four passes: two soft glows and the arrow colour round the white arrow
function glow(cv, shapes, col) {
    const light = col.map((v) => Math.round(v + (255 - v) * 0.3)).concat([255]);
    [[20, col.concat([34])], [13, col.concat([70])], [7, col.concat([255])], [0, [255, 255, 255, 255]]].forEach(([ex, c0]) => shapes.forEach((s) => {
        // plain: a soft white glow only; lit: the arrow itself in the arrow colour
        let c = c0;
        if (s.plain) { if (ex === 13) return; c = ex === 20 ? [255, 255, 255, 30] : ex === 7 ? [255, 255, 255, 90] : c0; }
        else if (s.lit && !ex) c = light;
        if (s.ring) { cv.arc(s.ring[0], s.ring[1], s.ring[2] - (11 + ex) / 2, s.ring[2] + (11 + ex) / 2, 0, 360, c); return; }
        cv.stroke(s.shaft, (s.w || 11) + ex, c);
        if (s.head) { cv.fill(s.head, c); if (ex) cv.stroke(s.head.concat([s.head[0]]), ex, c); }
    }));
}
function roundabout(cv, n, col, ink) {
    // entry at the bottom, the exits counterclockwise from the right (right-hand traffic), as the drawn diagram
    const count = Math.max(3, n || 1), k = Math.max(1, Math.min(count, n || 1)), ang = (180 - k * 360 / (count + 1)) * Math.PI / 180;
    const cx = 50, cy = 50, R = 20, ex = [cx + Math.sin(ang) * R, cy - Math.cos(ang) * R], out = [cx + Math.sin(ang) * 46, cy - Math.cos(ang) * 46];
    glow(cv, [{ ring: [cx, cy, R] }, { shaft: [[50, 100], [50, cy + R]] }, arrowShape([ex, out], 0, 15, 18)], col);
    if (n) cv.text(String(n), cx, cy + 8, 22, ink, { align: 'center', font: 'bold', literal: true });
}
function flag(cv, col) {
    cv.stroke([[30, 96], [36, 22]], 6, [255, 255, 255, 255]);
    const fx = (u, v) => [36 + u * 52 - v * 3, 22 + v * 36 + Math.sin(u * Math.PI * 1.6) * 6];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) cv.fill([fx(i / 6, j / 4), fx((i + 1) / 6, j / 4), fx((i + 1) / 6, (j + 1) / 4), fx(i / 6, (j + 1) / 4)], (i + j) % 2 ? [20, 22, 26, 255] : [255, 255, 255, 255]);
    cv.stroke([fx(0, 0), fx(1, 0), fx(1, 1), fx(0, 1), fx(0, 0)], 2, [255, 255, 255, 255]);
    cv.circle(80, 82, 9, col.concat([255])); cv.circle(80, 82, 3.5, [20, 20, 20, 255]); cv.fill([[73, 86], [87, 86], [80, 99]], col.concat([255]));
}
const rgb = (hex) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [255, 122, 28]; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/** "300 m", "1.2 km" (or "300m") as metres and its number / unit for the figures; null when it has no number. */
function metres(text) {
    const m = /^\s*([\d.,]+)\s*([a-zA-Z]*)/.exec(String(text || '')); if (!m) return null;
    const n = parseFloat(m[1].replace(',', '.')), u = m[2] || 'm';
    return { m: /^km$/i.test(u) ? n * 1000 : /^mi$/i.test(u) ? n * 1609 : /^ft$/i.test(u) ? n * 0.3048 : /^yd$/i.test(u) ? n * 0.9144 : n, num: m[1], unit: u };
}
const FAR = 600;   // the steps start to light inside 600 m
/** The ten distance steps at x (a 9-unit column, y 22..100), lit from the bottom as the turn comes within FAR. */
/** cols (1.6.51): a colour for each step. */
function steps(cv, d, col, x, cols) {
    if (typeof d === 'string' || d == null) d = metres(d);
    const lit = d ? Math.max(1, Math.min(10, Math.round(10 * (1 - Math.min(1, d.m / FAR))))) : 0;
    for (let i = 0; i < 10; i++) cv.roundRect(x, 93 - i * 9, 9, 7, 1.5, i < lit ? (cols ? cols[i] : col).concat([255]) : [70, 76, 86, 200]);
}
// cv seen through an offset and a scale (strokes, fills, arcs, circles, text, rectangles)
function view(cv, ox, oy, k) {
    const P = (p) => p.map(([x, y]) => [ox + x * k, oy + y * k]);
    return { stroke: (p, w, c) => cv.stroke(P(p), w * k, c), fill: (p, c) => cv.fill(P(p), c),
        arc: (x, y, r0, r1, a0, a1, c) => cv.arc(ox + x * k, oy + y * k, r0 * k, r1 * k, a0, a1, c), circle: (x, y, r, c) => cv.circle(ox + x * k, oy + y * k, r * k, c),
        roundRect: (x, y, w, h, r, c) => cv.roundRect(ox + x * k, oy + y * k, w * k, h * k, r * k, c),
        text: (t, x, y, s, c, o) => cv.text(t, ox + x * k, oy + y * k, s * k, c, o), textWidth: (t, s, o) => cv.textWidth(t, s * k, o) / k };
}
/** Paint the Direction part's Glow style on cv (240 x 112 units). colour, ink: '#rrggbb'. False when the turn has no shape.
 *  (1.5.25, the user) laid out as the other styles (nav-draw.js): the steps at x 2 and the rest 94 % to their right when
 *  on, the arrow in the 96 x 98 box at (4, 8), the highway label and the distance from x 108 at the same heights. */
function paint(cv, state, colour, ink) {
    const [name, flip] = shapeOf(state); if (!name) return false;
    const col = rgb(colour), d = metres(state.distanceText), on = state.steps !== false;
    if (on) steps(cv, d, col, 2, require('./nav-draw').stepColors(state));
    const v = on ? view(cv, 14, 0, (W - 14) / W) : view(cv, 0, 0, 1);
    shapeIn(v, state, name, flip, col, ink);
    // the highway label ("Highway exit") as the other styles; the distance below it, or at 67 alone
    const info = require('./nav-draw').highwayInfo(state);
    if (info) { let ls = 22; while (ls > 14 && v.textWidth(info.label, ls, { font: 'bold' }) > 130) ls--; v.text(info.label, 108, state.then ? 26 : 32, ls, ink, { font: 'bold' }); }
    if (d) {
        const y = info ? (state.then ? 70 : 84) : 67, o = { font: 'num', literal: true }, unit = (s) => Math.round(s * 0.55);
        let size = 40; while (size > 20 && v.textWidth(d.num, size, o) + 4 + v.textWidth(d.unit, unit(size), o) > 130) size--;
        v.text(d.num, 108, y, size, ink, o); v.text(d.unit, 108 + v.textWidth(d.num, size, o) + 4, y, unit(size), ink, o);
    } else if (state.distanceText) v.text(String(state.distanceText), 108, info ? (state.then ? 70 : 84) : 67, 40, ink, { font: 'num', literal: true });
    return true;
}
/** The turn's picture in the 96 x 98 box at (4, 8) of v (240 x 112 units). */
function shapeIn(v, state, name, flip, col, ink) {
    const box = { stroke: (p, w, c) => v.stroke(p.map(([x, y]) => [4 + x * 0.96, 8 + y * 0.98]), w * 0.96, c),
        fill: (p, c) => v.fill(p.map(([x, y]) => [4 + x * 0.96, 8 + y * 0.98]), c), arc: (x, y, r0, r1, a0, a1, c) => v.arc(4 + x * 0.96, 8 + y * 0.98, r0 * 0.96, r1 * 0.96, a0, a1, c),
        circle: (x, y, r, c) => v.circle(4 + x * 0.96, 8 + y * 0.98, r * 0.96, c), text: (t, x, y, s, c, o) => v.text(t, 4 + x * 0.96, 8 + y * 0.98, s * 0.96, c, o) };
    if (name === 'dest') flag(box, col);
    else if (name === 'roundabout') roundabout(box, state.exitNumber, col, ink);
    else {
        const shapes = SHAPES[name]().map((s) => flip ? mirror(s) : s);
        shapes.filter((s) => s.faint).forEach((s) => road(box, s.shaft, s.w));
        glow(box, shapes.filter((s) => !s.faint), col);
    }
}
/** (1.6.44) The picture alone at (x, y), s times the size, on a canvas with stroke() and fill(); false without a shape. */
function figure(cv, state, colour, ink, x, y, s) {
    const [name, flip] = shapeOf(state); if (!name) return false;
    shapeIn(view(cv, x, y, s), state, name, flip, rgb(colour), ink); return true;
}
function drawSized(state, w, h, colour, ink) {
    const { ScaledCanvas } = require('./kit/canvas'), k = Math.min((w || W) / W, (h || H) / H), cv = new ScaledCanvas(W, H, k); cv.clear([0, 0, 0, 0]);
    if (state && state.visible) paint(cv, state, colour, ink);
    return cv.canvas;
}
module.exports = { paint, figure, drawSized, shapeOf, metres, steps, rgb, W, H, FAR };
