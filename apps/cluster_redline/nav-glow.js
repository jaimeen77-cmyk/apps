'use strict';
// (1.5.25, the user's reference sheet) the "Glow" arrow style of the HUD's Direction part: a white arrow with a glow in the
// arrow colour (navColor), the distance to the turn as ten steps on the left (lit from the bottom as it comes near) and
// the distance in large white figures on the right. Drawn at the part's size (240 x 112 units through a scaled
// canvas: no resampling); a new picture only when the Direction key (render-state navKey) changes.
const W = 240, H = 112;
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
const rgb = (hex) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return [255, 122, 28]; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
/** "300 m", "1.2 km" (or "300m") as metres and its number / unit for the figures; null when it has no number. */
function metres(text) {
    const m = /^\s*([\d.,]+)\s*([a-zA-Z]*)/.exec(String(text || '')); if (!m) return null;
    const u = m[2] || 'm', k = /^(m|ft|yd)$/i.test(u) && /^\d{1,3}([.,]\d{3})+$/.test(m[1]), n = parseFloat(k ? m[1].replace(/[.,]/g, '') : m[1].replace(',', '.'));   // (1.7.95) 1,200 m is not 1.2 m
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
    if (!shapeOf(state)[0]) return false;
    const col = rgb(colour), d = metres(state.distanceText), on = state.steps !== false;
    if (on) steps(cv, d, col, 2, require('./nav-draw').stepColors(state));
    const v = on ? view(cv, 14, 0, (W - 14) / W) : view(cv, 0, 0, 1);
    require('./nav-road').picture(v, Object.assign({}, state, { arrowStyle: 'glow' }), colour, ink, 0, 0, 1);   // (1.7.55)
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
function drawSized(state, w, h, colour, ink) {
    const { ScaledCanvas } = require('./kit/canvas'), k = Math.min((w || W) / W, (h || H) / H), cv = new ScaledCanvas(W, H, k); cv.clear([0, 0, 0, 0]);
    if (state && state.visible) paint(cv, state, colour, ink);
    return cv.canvas;
}
module.exports = { paint, drawSized, shapeOf, metres, steps, rgb, W, H, FAR };
