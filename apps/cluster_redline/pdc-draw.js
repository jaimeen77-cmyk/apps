'use strict';
// The HUD parking radar's picture (1.4.45; the mock-up the user chose, 2026-12-02): the car from above (door-alert.js's
// top view) with the sectors around it hugging the body: front and rear 4 a side along the bumper (1 the corner, round
// the car's corner by the lights; 4 the middle), the sides 6 bars by the doors. Each sector 3 bands, the near one lit:
// <= 150 cm green, then orange, then red (LIMITS: front 100 / 60, rear 80 / 60, sides 80 / 50; 1.5.24); 253 / 254 dark. The nearest distance under the car in its colour; the gear
// (R / D / N) at the top left. Dark is see-through on the HUD glass. (The canvas is loaded when drawing.)
const DW = 300, DH = 330, CAR_W = 150, CAR_H = 189, TOP = 40;
const COL = { near: [255, 52, 44], mid: [255, 176, 32], far: [61, 220, 106] }, DIM = [90, 100, 112];
const BANDS = { near: [3, 12], mid: [15, 24], far: [27, 36] }, ORDER = ['far', 'mid', 'near'];
const hex = (c) => '#' + c.map((n) => n.toString(16).padStart(2, '0')).join('');
// (1.5.23, the user's car: the front sensors' alarm already red where the radar showed orange) the front sectors change
// colour earlier; (1.5.24, the user) the rear red from 60 cm and the sides from 50 cm too. [red, orange, green] up to cm.
const LIMITS = { front: [60, 100, 150], rear: [60, 80, 150], side: [50, 80, 150] };
function bandOf(cm, where) { const L = LIMITS[where === true ? 'front' : where] || LIMITS.side; return typeof cm !== 'number' || cm >= 253 ? null : cm <= L[0] ? 'near' : cm <= L[1] ? 'mid' : cm <= L[2] ? 'far' : null; }
// one half of a bumper (s: -1 left, 1 right; v: 1 rear (down), -1 front (up)), from the side round the corner to the
// middle: points [x, y, nx, ny] (the outward normal)
function halfPath(cx, cy, hw, R, L1, s, v) {
    const pts = [];
    for (let d = L1; d > 0; d -= 1) pts.push([cx + s * hw, cy - v * (R + d), s, 0]);
    for (let a = 0; a <= 90; a += 5) { const r = a * Math.PI / 180, nx = s * Math.cos(r), ny = v * Math.sin(r); pts.push([cx + s * (hw - R) + nx * R, cy - v * R + ny * R, nx, ny]); }
    for (let x = hw - R; x >= 0; x -= 1) pts.push([cx + s * x, cy, 0, v]);
    return pts;
}
// near (1.5.25, the user): the nearest distance when its sector glows (Nearest glow on), its band widened in its colour
function bumper(cv, cx, cy, hw, R, L1, s, v, dist, near) {
    const p = halfPath(cx, cy, hw, R, L1, s, v), L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const T = L[L.length - 1], gap = 2;
    dist.forEach((dcm, i) => {
        const b = bandOf(dcm, v < 0 ? 'front' : 'rear'), t0 = T * i / 4 + gap / 2, t1 = T * (i + 1) / 4 - gap / 2;
        if (b && near !== null && near !== undefined && dcm === near) [[10, 40], [6, 70], [3, 110]].forEach(([g, a]) => {
            const [r0, r1] = BANDS[b];
            for (let k = 0; k < p.length - 1; k++) {
                if (L[k + 1] < t0 - g || L[k] > t1 + g) continue;
                const q = p[k], e = p[k + 1];
                cv.convex([[q[0] + q[2] * (r0 - g), q[1] + q[3] * (r0 - g)], [q[0] + q[2] * (r1 + g), q[1] + q[3] * (r1 + g)], [e[0] + e[2] * (r1 + g), e[1] + e[3] * (r1 + g)], [e[0] + e[2] * (r0 - g), e[1] + e[3] * (r0 - g)]], COL[b].concat([a]));
            }
        });
        ORDER.forEach((name) => {
            const [r0, r1] = BANDS[name], c = b === name ? COL[name].concat([255]) : DIM.concat([b && ORDER.indexOf(name) < ORDER.indexOf(b) ? 110 : 40]);
            for (let k = 0; k < p.length - 1; k++) {
                if (L[k + 1] < t0 || L[k] > t1) continue;
                const a = p[k], e = p[k + 1];
                cv.convex([[a[0] + a[2] * r0, a[1] + a[3] * r0], [a[0] + a[2] * r1, a[1] + a[3] * r1], [e[0] + e[2] * r1, e[1] + e[3] * r1], [e[0] + e[2] * r0, e[1] + e[3] * r0]], c);
            }
        });
    });
}
function side(cv, x, top, h, dir, dist, near) {
    const step = h / dist.length, bw = 9, gap = 3;
    dist.forEach((d, i) => {
        const b = bandOf(d, 'side'), y = top + i * step + 1.5, hh = step - 3;
        if (b && near !== null && near !== undefined && d === near) { const k = ['near', 'mid', 'far'].indexOf(b), xx = dir < 0 ? x - 3 - (k + 1) * bw - k * gap : x + 3 + k * (bw + gap); [[7, 40], [4.5, 70], [2.5, 110]].forEach(([g, a]) => cv.roundRect(xx - g, y - g, bw + 2 * g, hh + 2 * g, 2.5 + g, COL[b].concat([a]))); }
        ['near', 'mid', 'far'].forEach((name, k) => {
            const xx = dir < 0 ? x - 3 - (k + 1) * bw - k * gap : x + 3 + k * (bw + gap);
            cv.roundRect(xx, y, bw, hh, 2.5, b === name ? COL[name].concat([255]) : DIM.concat([b && k > ['near', 'mid', 'far'].indexOf(b) ? 110 : 40]));
        });
    });
}
const carCache = {};
function car(w, h) { const k = w + 'x' + h; if (!carCache[k]) { Object.keys(carCache).forEach((n) => delete carCache[n]); carCache[k] = require('./door-alert').drawSized([], w, h); } return carCache[k]; }
/** v: {front: [8], rear: [8], left: [6], right: [6], m: nearest cm | null, gear: 'R' | 'D' | 'N' | ''} */
// hold (1.5.11): the caller's object, its two canvases reused while the size is the same (the radar redraws several times
// a second while parking: new ones each time grew the app's memory)
function drawSized(v, w, h, hold) {
    const { Canvas, ScaledCanvas } = require('./kit/canvas');
    const W1 = Math.max(1, w), H1 = Math.max(1, h), k = Math.min(w / DW, h / DH);
    const out = hold && hold.out && hold.out.w === W1 && hold.out.h === H1 ? hold.out : new Canvas(W1, H1); out.clear([0, 0, 0, 0]);
    const cv = hold && hold.cv && hold.cv.k === k ? hold.cv : new ScaledCanvas(DW, DH, k); cv.clear([0, 0, 0, 0]);
    if (hold) { hold.out = out; hold.cv = cv; }
    const cx = DW / 2, hw = Math.round(CAR_W * 0.236), R = Math.round(CAR_W * 0.1), L1 = 2, by0 = TOP + CAR_H * 0.071, by1 = TOP + CAR_H * 0.918;
    cv.canvas.blit(car(Math.round(CAR_W * k), Math.round(CAR_H * k)), Math.round((cx - CAR_W / 2) * k), Math.round(TOP * k));
    const near = v.glow && typeof v.m === 'number' ? v.m : null;
    bumper(cv, cx, by1, hw, R, L1, -1, 1, v.rear.slice(0, 4), near); bumper(cv, cx, by1, hw, R, L1, 1, 1, v.rear.slice(4, 8), near);
    bumper(cv, cx, by0, hw, R, L1, -1, -1, v.front.slice(0, 4), near); bumper(cv, cx, by0, hw, R, L1, 1, -1, v.front.slice(4, 8), near);
    const sideTop = by0 + R + L1 + 4, sideH = by1 - by0 - 2 * (R + L1 + 4);
    side(cv, cx - hw, sideTop, sideH, -1, v.left, near); side(cv, cx + hw, sideTop, sideH, 1, v.right, near);
    // the nearest in the colour of the side it is on (a front one with the front's limits)
    const has = (a) => typeof v.m === 'number' && (a || []).indexOf(v.m) >= 0, b = bandOf(v.m, has(v.front) ? 'front' : has(v.rear) ? 'rear' : 'side');
    if (b) cv.text(v.m + ' cm', cx, DH - 8, 30, hex(COL[b]), { align: 'center', font: 'bold', literal: true });
    if (v.gear) cv.text(v.gear, 14, 26, 22, '#e6edf5', { font: 'bold', literal: true });
    out.blit(cv.canvas, Math.round((w - cv.canvas.w) / 2), Math.round((h - cv.canvas.h) / 2));
    return out;
}
// what is drawn: each sector's band, the nearest, the gear
function key(v) { if (!v) return ''; const s = (a, f) => (a || []).map((d) => { const b = bandOf(d, f); return b ? b[0] : '-'; }).join(''); return [s(v.front, 'front'), s(v.rear, 'rear'), s(v.left, 'side'), s(v.right, 'side'), typeof v.m === 'number' && bandOf(v.m) ? v.m : '', v.gear || '', v.glow ? 'g' : ''].join('|'); }
const F = 253, E = 254;
const SAMPLE = { front: [F, F, F, F, F, F, F, F], rear: [F, F, 90, 60, 35, 70, F, F], left: [F, E, E, E, E, 120], right: [F, E, E, E, E, 75], m: 35, gear: 'R' };
module.exports = { drawSized, key, SAMPLE, bandOf, DW, DH };
