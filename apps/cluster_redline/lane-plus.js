'use strict';
// The lane picture's Basic+ look, as the user's chosen mock-up: a road lit towards the car with an edge either side, cars
// with light and shade, chevrons up to a near car ahead, a frame round it, a warned half that fades from its line to the
// middle, the lane beside us lit under a car the mirrors warn of. The same place, sizes, perspective and meaning as
// lane-lines.js drawLane(); v as there. White cars and the green lane keep their own look on this road.
const F = 454, D = 20, EYE = 4.07, HZ = -26, NEAR_D = -3.2, FAR_D = 38, CAR_D = -1.6, LANE = 2.2, OUT = LANE * 1.5, EDGE = 0.4;
const W = 112, W_WIDE = 200, H = 84;
const AMBER = [255, 154, 31], RED = [255, 52, 63], CYAN = [62, 200, 245], GREEN = [61, 220, 106], CHANGE = [56, 214, 255], WHITE = [255, 255, 255], YELLOW = [255, 206, 58];
const LEVEL = { ok: CYAN, amber: AMBER, red: RED }, WARN = { near: AMBER, over: RED, change: CHANGE };
const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), css = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
const FLOORS = [{ key: '', d: null }, { key: '', d: null }];   // (two: the HUD's size and the cluster's) the road alone, which changes only with the size, the bend and the lanes shown
/** Pixels laid over px at i: colour c, a 0..1. */
function lay(px, i, c, a) {
    if (a <= 0.003) return; const da = px[i + 3] / 255, oa = a + da * (1 - a);
    for (let q = 0; q < 3; q++) px[i + q] = Math.round((c[q] * a + px[i + q] * da * (1 - a)) / oa); px[i + 3] = Math.round(oa * 255);
}
/** Light on the road, on a canvas's pixels: full in the middle of an ellipse, gone at its edge. */
function shine(c, x, y, rx, ry, col, a0) {
    for (let r = Math.max(0, Math.floor(y - ry)); r < Math.min(c.h, y + ry); r++) for (let q = Math.max(0, Math.floor(x - rx)); q < Math.min(c.w, x + rx); q++) {
        const e = Math.hypot((q + 0.5 - x) / rx, (r + 0.5 - y) / ry); if (e < 1) lay(c.d, (r * c.w + q) * 4, col, a0 * (1 - e)); }
}
function draw(v, w, h, hold) {
    const { ScaledCanvas } = require('./kit/canvas'), { tr } = require('./strings'), art = require('./hud-art'), base = require('./lane-lines');
    const wide = !!v.wide, cut = wide && v.cut || {}, bend = v.bend || 0, PW = wide ? W_WIDE : W, CX = PW / 2, k = Math.min((w || PW) / PW, (h || H) / H), old = hold && hold.cv;
    const cv = old && old.w === PW && old.h === H && old.k === k ? old : new ScaledCanvas(PW, H, k); if (hold) hold.cv = cv; cv.clear([0, 0, 0, 0]);
    const c = cv.canvas, px = c.d, white = v.cars === 'white', green = v.surface === 'green';
    const shift = (d) => (bend && d > CAR_D ? bend * Math.pow((d - CAR_D) / (FAR_D - CAR_D), 1.3) : 0);
    const at = (d, y) => { const q = d + D; return [CX - F * y / q + shift(d), HZ + F * EYE / q]; };
    // an area of the road between two sides (metres, + left), row by row on the pixels: every row is one distance ahead.
    // paint(t 0 near .. 1 far, u 0 at y0 .. 1 at y1) gives [r, g, b, a 0..1]
    const area = (y0, y1, d0, d1, paint, across) => {
        const top = at(d1, 0)[1] * k, bot = at(d0, 0)[1] * k;
        for (let r = Math.max(0, Math.floor(top)); r < Math.min(c.h, Math.ceil(bot)); r++) {
            const cov = Math.min(r + 1, bot) - Math.max(r, top), d = Math.max(d0, Math.min(d1, F * EYE / ((r + 0.5) / k - HZ) - D));
            const s = (r + 0.5) / k, t = 1 - (s - at(FAR_D, 0)[1]) / (at(NEAR_D, 0)[1] - at(FAR_D, 0)[1]);
            const xa = at(d, y0)[0] * k, xb = at(d, y1)[0] * k, lo = Math.min(xa, xb), hi = Math.max(xa, xb); let p = across ? null : paint(t, 0);
            for (let x = Math.max(0, Math.floor(lo)); x < Math.min(c.w, Math.ceil(hi)); x++) {
                if (across) p = paint(t, Math.max(0, Math.min(1, (x + 0.5 - xa) / (xb - xa))));
                lay(px, (r * c.w + x) * 4, p, p[3] * cov * (Math.min(x + 1, hi) - Math.max(x, lo)));
            }
        }
    };
    const glow = (x, y, rx, ry, col, a0) => shine(c, x * k, y * k, rx * k, ry * k, col, a0);
    const lv0 = v.levels || {}, lv = { left: v.left ? lv0.left : null, right: v.right ? lv0.right : null };
    const yl = wide && !cut.left ? OUT + EDGE : LANE / 2 + EDGE, yr = wide && !cut.right ? -OUT - EDGE : -LANE / 2 - EDGE;
    // the road: dark far ahead, lighter near the car, our own lane a little lighter than those beside; an edge either side
    const key = [PW, k, bend, yl, yr].join('|');
    const FLOOR = FLOORS.find((f) => f.key === key) || FLOORS.reverse()[0];
    if (FLOOR.key === key && FLOOR.d.length === px.length) px.set(FLOOR.d);
    else {
        area(yl, yr, NEAR_D, FAR_D, (t) => mix([54, 66, 79], [27, 35, 46], Math.min(1, t * 1.35)).concat([t > 0.75 ? 1 - (t - 0.75) * 2 : 1]));
        if (wide) area(LANE / 2, -LANE / 2, NEAR_D, FAR_D, (t) => [74, 89, 106, 0.42 * (1 - 0.6 * t)]);
        [[yl, yl - 0.06], [yr + 0.06, yr]].forEach(([a, b]) => area(a, b, NEAR_D, FAR_D, (t) => [133, 151, 172, 1 - 0.75 * t]));
        FLOOR.key = key; FLOOR.d = FLOOR.d && FLOOR.d.length === px.length ? (FLOOR.d.set(px), FLOOR.d) : px.slice();
    }
    if (green) { const lit = (t) => { const q = Math.pow(t, 0.6); return mix([200, 255, 80], [30, 140, 60], q).concat([(210 - 150 * q) / 255]); };
        area(yl, yr, NEAR_D, FAR_D, lit); }
    // a warned half: strongest at its line, gone in the middle of the lane
    [['left', 1], ['right', -1]].forEach(([s, o]) => { const q = WARN[lv[s]]; if (q) area(o * LANE / 2, 0, NEAR_D, FAR_D, (t, u) => q.concat([(green ? 0.95 : 0.78) * Math.pow(1 - u, 1.35)]), true); });
    // the car beside us that the mirrors warn of: its lane lit
    if (wide) [['left', 1], ['right', -1]].forEach(([s, o]) => { const b = v.blind && v.blind[s]; if (b && !cut[s]) { const far = at(7, 0)[1], near = at(NEAR_D, 0)[1], q = b === 2 ? RED : AMBER, y0 = at(NEAR_D, 0)[1], y1 = at(FAR_D, 0)[1];
        area(o * OUT, o * LANE / 2, NEAR_D, 7, (t) => q.concat([0.62 * Math.max(0, (y1 + (1 - t) * (y0 - y1) - far) / (near - far))])); } });
    // chevrons up to a near car ahead, narrower and paler with the distance
    const L = v.lead && typeof v.lead.gap === 'number' ? v.lead : null, go = !!(L && L.go), lcol = L ? go ? GREEN : LEVEL[L.level] || CYAN : null, ld = L ? Math.min(FAR_D - 2, CAR_D + 4.7 + L.gap) : 0;
    if (L && !go && (L.level === 'red' || L.level === 'amber')) for (let i = 0, d = CAR_D + 4.6; d < ld - 2; i++) {
        const deep = 1.5 + i * 0.16, tip = 0.9 + i * 0.12, y = LANE / 2 - 0.24; if (d + deep + tip > ld - 0.6) break;
        cv.fill([at(d, y), at(d + tip, 0), at(d, -y), at(d + deep, -y), at(d + deep + tip, 0), at(d + deep, y)], mix(lcol, WHITE, 0.08).map(Math.round).concat([Math.round(255 * Math.max(0.35, 0.95 - i * 0.07))])); d += deep + 1.5 + i * 0.2; }
    // the painted lines, a soft light round ours
    const line = (y, type, q, dim) => {
        const pieces = [], on = type === 'dotted' ? 0.8 : 3.6, per = type === 'dotted' ? 2.4 : 8; if (type === 'dashed' || type === 'dotted') for (let d = NEAR_D - 1; d < FAR_D; d += per) { if (d + on > NEAR_D) pieces.push([Math.max(NEAR_D, d), Math.min(FAR_D, d + on)]); } else pieces.push([NEAR_D, FAR_D]);
        const hw = dim ? 0.05 : type === 'edge' ? 0.1 : 0.075, mids = type === 'double' ? [-0.11, 0.11] : [0], thin = type === 'double' ? 0.06 : hw;
        if (!dim) pieces.forEach(([a, b]) => { const g = thin + (type === 'double' ? 0.11 : 0); [[0.075, 0.14], [0.035, 0.28]].forEach(([p, al]) => area(y + g + p, y - g - p, a, b, () => q.concat([al]))); });
        pieces.forEach(([a, b]) => mids.forEach((m) => area(y + m + thin, y + m - thin, a, b, (t) => (dim ? [169, 183, 200, 0.75] : mix(q, [223, 231, 241], q === WHITE ? t : 0).concat([1])))));
    };
    const paintOf = (s) => WARN[lv[s]] || (v[s] && v[s].color === 'yellow' ? YELLOW : WHITE);
    if (wide) { if (!cut.left) line(OUT, 'dashed', WHITE, true); if (!cut.right) line(-OUT, 'dashed', WHITE, true); }
    line(LANE / 2, v.left ? v.left.type : 'dashed', paintOf('left')); line(-LANE / 2, v.right ? v.right.type : 'dashed', paintOf('right'));
    // the road users: [picture, metres wide]
    const KIND = { 0: ['pedestrian', 0.55], 1: ['bicycle', 0.6], 2: ['motorbike', 0.8], 4: ['truck', 2.5] }, own = 1.9 * F / (CAR_D + D) * 0.66;
    const put = (d, y, type, o) => { const T = KIND[type] || ['car', 1.85], [x, yb] = at(d, y); let pw = o.w || base.vehW(T[1], d) * (o.big || 1); const ours = !white && (T[0] === 'car' || T[0] === 'truck');
        const pic = (n) => 'lane/' + (o.own ? 'own' : n + (o.brake && n === 'car' ? '-brake' : '')) + '-' + (pw * k <= 22 ? 20 : pw * k <= 44 ? 40 : 80), nm = ours ? pic(T[0]) : 'veh/' + (o.own ? 'own' : T[0]);
        const A = white ? base.WHITE_ART : art, sz = A.size(nm); let ph = pw * sz.h / sz.w; if (ph > yb - 1) { pw *= (yb - 1) / ph; ph = yb - 1; }   // a tall one kept inside the picture
        const foot = ours ? yb + ph * 0.03 : yb; if (o.glow) glow(x, yb - pw * 0.03, pw * 0.95, pw * 0.34, o.glow, 1); A.paint(cv, nm, x - pw / 2, foot - ph + (o.dy || 0), pw, ph); return [x, yb, pw, ph]; };
    const frame = (r, q, thick) => { const p = 2.4, x0 = r[0] - r[2] / 2 - p, x1 = r[0] + r[2] / 2 + p, y0 = Math.max(0.6, r[1] - r[3] - p), y1 = r[1] + p, n = Math.max(3, r[2] * 0.28);
        [[x0, 1], [x1, -1]].forEach(([x, a]) => [[y0, 1], [y1, -1]].forEach(([y, b]) => cv.polyline([[x, y + b * n], [x, y], [x + a * n, y]], thick, q.concat([255])))); };
    if (wide) (v.others || []).filter((o) => o && typeof o.x === 'number' && typeof o.y === 'number').sort((a, b) => b.x - a.x).forEach((o) => put(Math.min(FAR_D - 2, CAR_D + 4.7 + o.x), o.y > 0 ? LANE : -LANE, o.type, {}));
    // a cut-in, a pedestrian or a cyclist: at its place, lit, an arrow towards our lane; what and how far in the corner away from it
    if (v.alert) { const A = v.alert, q = A.level === 'red' ? RED : AMBER, d = Math.min(FAR_D - 2, CAR_D + 4.7 + A.x), r = put(d, Math.max(-LANE * 0.9, Math.min(LANE * 0.9, A.y * LANE / 3.3)), A.type, { glow: q, big: A.type <= 1 ? 1.3 : 1 });
        if (A.dir) { const s = A.dir > 0 ? 1 : -1, x = r[0] - s * (r[2] / 2 + 3), y = r[1] - r[3] / 2; cv.triangle([[x + s * 4, y], [x - s * 2, y - 4], [x - s * 2, y + 4]], css(q)); }
        const x = A.y < 0 ? 0.5 : PW - 0.5, o = { font: 'bold', align: A.y < 0 ? 'left' : 'right', literal: true };
        cv.text(tr(A.label === 'Cut-in' ? 'Cut-in (short)' : A.label), x, 13, 15, css(q), o); cv.text(Math.round(A.x) + ' m', x, 27, 15, css(q), o); }
    if (L) { const r = put(ld, 0, L.type, { glow: lcol, brake: L.level === 'red' && !go }); frame(r, lcol, L.level === 'red' && !go ? 1.7 : 1.3);
        const lf = bend > 4 && !go, x = lf ? 0.5 : PW - 0.5, o = { font: 'bold', align: lf ? 'left' : 'right', literal: true };
        if (!v.alert) { cv.text(Math.round(L.gap) + ' m', x, 14, 17, '#f4f7fb', o);
            // the closing speed clear of the road beside it, smaller where the picture is narrow
            if (L.closing) { const s = (L.closing > 0 ? '+' : '') + Math.round(L.closing) + ' km/h', side = at(F * EYE / (19 - HZ) - D, lf ? LANE / 2 + 0.1 : -LANE / 2 - 0.1)[0], room = (lf ? side : PW - side) - 2, tw = cv.textWidth(s, 13, { font: 'bold' }); cv.text(s, x, 28, Math.max(10, Math.min(13, 13 * room / tw)), css(lcol), o); } }
        if (go) { cv.triangle([[r[0] - 4, r[1] - r[3] - 3.5], [r[0] + 4, r[1] - r[3] - 3.5], [r[0], r[1] - r[3] - 8.5]], css(GREEN)); cv.text(tr('Moving off'), 0.5, 14, 17, css(GREEN), { font: 'bold', literal: true }); } }
    if (wide) ['left', 'right'].forEach((s) => { const b = v.blind && v.blind[s]; if (b) put(CAR_D, s === 'left' ? LANE : -LANE, 3, { w: own * 0.9, glow: b === 2 ? RED : AMBER }); });
    glow(CX, at(CAR_D, 0)[1] - 1, own * 0.72, own * 0.2, [223, 234, 246], 0.5);
    const [, by, cw, ch] = put(CAR_D, 0, 3, { own: true, w: own, dy: white ? 2 : 0 });
    // the turn signal: our rear lamp on that side, three arrows out past the car
    const t = v.turn && v.turn.lit && v.turn.indicator !== 'off' ? v.turn.indicator : null;
    [['left', -1], ['right', 1]].filter(([s]) => t === s || t === 'both').forEach(([, s]) => { const x = CX + s * cw * 0.35, y = by - ch * (white ? 0.36 : 0.385), lw = cw * (white ? 0.3 : 0.17), lh = ch * (white ? 0.2 : 0.09);
        glow(x + s * cw * 0.08, y, cw * 0.27, ch * 0.3, [255, 162, 31], 1); cv.roundRect(x - lw / 2, y - lh / 2, lw, lh, lh / 2, [255, 176, 40, 255]); cv.roundRect(x - lw * 0.32, y - lh * 0.27, lw * 0.64, lh * 0.54, lh * 0.27, [255, 236, 170, 255]);
        if (v.arrows !== false) for (let i = 0; i < 3; i++) { const a = CX + s * (cw / 2 + 5 + i * 6.2), m = by - ch * 0.46; cv.polyline([[a, m - 6], [a + s * 4, m], [a, m + 6]], 2.8, [255, 171, 46, Math.round(255 * (1 - i * 0.12))]); } });
    return c;
}
module.exports = { draw, shine };
