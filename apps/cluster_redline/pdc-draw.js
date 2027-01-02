'use strict';
// The HUD parking radar's picture (1.4.45; the mock-up the user chose, 2026-12-02): the car from above (door-alert.js's
// top view) with the sectors around it hugging the body: front and rear 4 a side along the bumper (1 the corner, round
// the car's corner by the lights; 4 the middle), the sides 6 bars by the doors. Each sector 3 bands, the near one lit:
// <= 150 cm green, then orange, then red (LIMITS: front 100 / 60, rear 80 / 60, sides 80 / 50; 1.5.24); 253 / 254 dark. The nearest distance under the car in its colour; the gear
// (R / D / N) at the top left. Dark is see-through on the HUD glass. (The canvas is loaded when drawing.)
const DW = 300, DH = 330, CAR_W = 150, CAR_H = 189, TOP = 40;
// (1.7.84, the Figma drawings) a lit band has a light edge and a soft glow; the others of its sector a little of its colour
const COL = { near: [255, 68, 56], mid: [255, 176, 32], far: [55, 224, 122] }, DIM = [29, 39, 50], EDGE = { near: [255, 176, 168], mid: [255, 226, 160], far: [176, 255, 208] };
const tint = (c) => c.map((n, i) => Math.round(DIM[i] * 0.55 + n * 0.28)), LIGHT = [[6, 26], [3, 46]], NEAREST = [[10, 40], [6, 70], [3, 110]];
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
    for (let d = L1; d > 0; d -= 0.5) pts.push([cx + s * hw, cy - v * (R + d), s, 0]);
    for (let a = 0; a <= 90; a += 1.5) { const r = a * Math.PI / 180, nx = s * Math.cos(r), ny = v * Math.sin(r); pts.push([cx + s * (hw - R) + nx * R, cy - v * R + ny * R, nx, ny]); }
    for (let x = hw - R; x >= 0; x -= 0.5) pts.push([cx + s * x, cy, 0, v]);
    return pts;
}
// (1.8.16) every sector's shape is worked out once and kept with the overlay: which pixels it covers and how much of each
// (marks). Another colour then only blends it, as the canvas does (_blend), so the picture is the same to the pixel.
// Working the shapes out again at each change took most of the radar's time and left the garbage of it. paint(sc): draws it
// on sc, white; marks null (no hold): drawn straight.
function stamp(cv, marks, id, c, paint) {
    if (!marks) { paint(cv, c); return; }
    let m = marks.get(id);
    if (!m) {
        const at = [], cov = [], to = Object.create(cv.canvas), sc = Object.create(cv), w = cv.canvas.w;
        to._blend = (x, y, q, a) => { if (x >= 0 && y >= 0 && x < w && y < cv.canvas.h) { at.push((y * w + x) * 4); cov.push(a); } };
        sc.canvas = to; paint(sc, [255, 255, 255, 255]); m = { at: Int32Array.from(at), cov: Float64Array.from(cov) }; marks.set(id, m);
    }
    const d = cv.canvas.d, n = m.at.length, r = c[0], g = c[1], b = c[2], A = c[3];
    for (let j = 0; j < n; j++) {
        const i = m.at[j], sa = (A / 255) * m.cov[j], da = d[i + 3] / 255, oa = sa + da * (1 - sa); if (oa <= 0) continue;
        const k = da * (1 - sa); d[i] = (r * sa + d[i] * k) / oa; d[i + 1] = (g * sa + d[i + 1] * k) / oa; d[i + 2] = (b * sa + d[i + 2] * k) / oa; d[i + 3] = oa * 255;
    }
}
// near (1.5.25, the user): the nearest distance when its sector glows (Nearest glow on), its band widened in its colour
function pathOf(cx, cy, hw, R, L1, s, v) {
    const p = halfPath(cx, cy, hw, R, L1, s, v), L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    return { p, L, T: L[L.length - 1] };
}
function bumper(cv, cx, cy, hw, R, L1, s, v, dist, near, marks) {
    let path = null; const gap = 2, of = () => path || (path = pathOf(cx, cy, hw, R, L1, s, v)), half = 'b' + s + v;
    // one band of a sector as one shape (no seams): r0..r1 out from the bumper, a..b along it
    const strip = (i, out, r0, r1, c) => stamp(cv, marks, half + i + '|' + out + '|' + r0 + '|' + r1, c, (sc, col) => {
        const { p, L, T } = of(), a = T * i / 4 + gap / 2 - out, b = T * (i + 1) / 4 - gap / 2 + out, q = p.filter((n, k) => L[k] >= a && L[k] <= b);
        if (q.length > 1) sc.fill(q.map((n) => [n[0] + n[2] * r1, n[1] + n[3] * r1]).concat(q.slice().reverse().map((n) => [n[0] + n[2] * r0, n[1] + n[3] * r0])), col); });
    dist.forEach((dcm, i) => {
        const b = bandOf(dcm, v < 0 ? 'front' : 'rear');
        if (b) (near !== null && near !== undefined && dcm === near ? NEAREST : LIGHT).forEach(([g, a]) => strip(i, g, BANDS[b][0] - g, BANDS[b][1] + g, COL[b].concat([a])));
        ORDER.forEach((name) => {
            const [r0, r1] = BANDS[name], on = b === name;
            strip(i, 0, r0, r1, (on ? COL[name] : b && ORDER.indexOf(name) < ORDER.indexOf(b) ? tint(COL[b]) : DIM).concat([255]));
            if (on) strip(i, 0, r1 - 2.6, r1, EDGE[name].concat([255]));
        });
    });
}
function side(cv, x, top, h, dir, dist, near, marks) {
    const step = h / dist.length, bw = 9, gap = 3;
    const bar = (bx, by, w, hh, r, c) => stamp(cv, marks, 's' + bx + '|' + by + '|' + w + '|' + hh, c, (sc, col) => sc.roundRect(bx, by, w, hh, r, col));
    dist.forEach((d, i) => {
        const b = bandOf(d, 'side'), y = top + i * step + 1.5, hh = step - 3;
        if (b) { const k = ['near', 'mid', 'far'].indexOf(b), xx = dir < 0 ? x - 3 - (k + 1) * bw - k * gap : x + 3 + k * (bw + gap); (near !== null && near !== undefined && d === near ? [[7, 40], [4.5, 70], [2.5, 110]] : [[4.5, 26], [2.5, 46]]).forEach(([g, a]) => bar(xx - g, y - g, bw + 2 * g, hh + 2 * g, 2.5 + g, COL[b].concat([a]))); }
        ['near', 'mid', 'far'].forEach((name, k) => {
            const xx = dir < 0 ? x - 3 - (k + 1) * bw - k * gap : x + 3 + k * (bw + gap);
            bar(xx, y, bw, hh, 2.5, (b === name ? COL[name] : b && k > ['near', 'mid', 'far'].indexOf(b) ? tint(COL[b]) : DIM).concat([255]));
            if (b === name) bar(dir < 0 ? xx + 0.8 : xx + bw - 3.2, y + 1, 2.4, hh - 2, 1.2, EDGE[name].concat([255]));
        });
    });
}
/** The scaled canvas as lit.js wants it. */
const at = (cv, k) => ({ text: (...a) => cv.text(...a), textWidth: (...a) => cv.textWidth(...a), raw: (fn) => fn(cv.canvas, k, k, 0, 0) });
const carCache = {};
function car(w, h) { const k = w + 'x' + h; if (!carCache[k]) { Object.keys(carCache).forEach((n) => delete carCache[n]); carCache[k] = require('./door-alert').drawSized([], w, h); } return carCache[k]; }
/** v: {front: [8], rear: [8], left: [6], right: [6], m: nearest cm | null, gear: 'R' | 'D' | 'N' | ''} */
// hold (1.5.11): the caller's object, its two canvases reused while the size is the same (the radar redraws several times
// a second while parking: new ones each time grew the app's memory)
function drawSized(v, w, h, hold) {
    const { Canvas, ScaledCanvas } = require('./kit/canvas');
    const W1 = Math.max(1, w), H1 = Math.max(1, h), k = Math.min(w / DW, h / DH);
    const out = hold && hold.out && hold.out.w === W1 && hold.out.h === H1 ? hold.out : new Canvas(W1, H1); out.clear([0, 0, 0, 0]);
    const cv = hold && hold.cv && hold.cv.k === k ? hold.cv : new ScaledCanvas(DW, DH, k);
    if (hold) { hold.out = out; hold.cv = cv; }
    const cx = DW / 2, hw = Math.round(CAR_W * 0.236), R = Math.round(CAR_W * 0.1), L1 = 2, by0 = TOP + CAR_H * 0.071, by1 = TOP + CAR_H * 0.918;
    const near = v.glow && typeof v.m === 'number' ? v.m : null;
    // (1.8.13) while parking mostly the nearest distance alone changes: the car and the sectors are drawn again only when a
    // sector's colour changes, else put back as they were (the whole picture each time, with its shapes, took 12-16 % of a
    // core in the car, and the garbage of it as much again)
    if (hold && hold.marksK !== k) { hold.marks = new Map(); hold.marksK = k; }
    const marks = hold ? hold.marks : null, bk = bodyKey(v, near), kept = hold && hold.body && hold.bodyK === k && hold.body.length === cv.canvas.d.length ? hold.body : null;
    if (kept && hold.bodyKey === bk) cv.canvas.d.set(kept);
    else {
    cv.clear([0, 0, 0, 0]);
    cv.canvas.blit(car(Math.round(CAR_W * k), Math.round(CAR_H * k)), Math.round((cx - CAR_W / 2) * k), Math.round(TOP * k));
    bumper(cv, cx, by1, hw, R, L1, -1, 1, v.rear.slice(0, 4), near, marks); bumper(cv, cx, by1, hw, R, L1, 1, 1, v.rear.slice(4, 8), near, marks);
    bumper(cv, cx, by0, hw, R, L1, -1, -1, v.front.slice(0, 4), near, marks); bumper(cv, cx, by0, hw, R, L1, 1, -1, v.front.slice(4, 8), near, marks);
    const sideTop = by0 + R + L1 + 4, sideH = by1 - by0 - 2 * (R + L1 + 4);
    side(cv, cx - hw, sideTop, sideH, -1, v.left, near, marks); side(cv, cx + hw, sideTop, sideH, 1, v.right, near, marks);
    if (hold) { if (kept) kept.set(cv.canvas.d); else hold.body = new Uint8Array(cv.canvas.d); hold.bodyK = k; hold.bodyKey = bk; }
    }
    // the nearest in the colour of the side it is on (a front one with the front's limits)
    const has = (a) => typeof v.m === 'number' && (a || []).indexOf(v.m) >= 0, b = bandOf(v.m, has(v.front) ? 'front' : has(v.rear) ? 'rear' : 'side');
    if (b) {
        const o = { font: 'bold', literal: true }, n = String(v.m), w1 = cv.textWidth(n, 32, o), x = cx - (w1 + 5 + cv.textWidth('cm', 20, o)) / 2, y = DH - 8, LIT = require('./lit');
        if (b === 'near') LIT.text(at(cv, k), n, x, y, 32, 'red', o); else cv.text(n, x, y, 32, hex(COL[b]), o); cv.text('cm', x + w1 + 5, y, 20, hex(COL[b].map((c) => Math.round(c * 0.85 + 30))), o);
    }
    if (v.gear) { cv.roundRect(6, 5, 32, 32, 8, '#5b6c7e'); cv.roundRect(7.3, 6.3, 29.4, 29.4, 6.8, '#1a242f'); cv.text(v.gear, 22, 29.5, 23, '#e6edf5', { align: 'center', font: 'bold', literal: true }); }
    out.blit(cv.canvas, Math.round((w - cv.canvas.w) / 2), Math.round((h - cv.canvas.h) / 2));
    return out;
}
// what the car and the sectors around it show: each sector's band, and with Nearest glow which ones are the nearest
const bodyKey = (v, near) => [[v.front, 'front'], [v.rear, 'rear'], [v.left, 'side'], [v.right, 'side']].map(([a, f]) => (a || []).map((d) => { const b = bandOf(d, f); return b ? b[0] + (near !== null && d === near ? '*' : '') : '-'; }).join('')).join('|');
// what is drawn: each sector's band, the nearest, the gear
function key(v) { if (!v) return ''; const s = (a, f) => (a || []).map((d) => { const b = bandOf(d, f); return b ? b[0] : '-'; }).join(''); return [s(v.front, 'front'), s(v.rear, 'rear'), s(v.left, 'side'), s(v.right, 'side'), typeof v.m === 'number' && bandOf(v.m) ? v.m : '', v.gear || '', v.glow ? 'g' : ''].join('|'); }
const F = 253, E = 254;
const SAMPLE = { front: [F, F, F, F, F, F, F, F], rear: [F, F, 90, 60, 35, 70, F, F], left: [F, E, E, E, E, 120], right: [F, E, E, E, E, 75], m: 35, gear: 'R' };
module.exports = { drawSized, key, SAMPLE, bandOf, DW, DH };
