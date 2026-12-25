'use strict';
// 1.6.63 (the user): the lane picture's 8-bit look: the same place, size and meaning as lane-lines.js draw(), painted in
// large dots (one is 2 HUD px: 100 x 42 with the side lanes, 56 x 42 without). Our white car, the car ahead violet (a
// truck green), others blue-grey. It has the Basic+ look's four: the bend, the frame round the car ahead, the road
// up to a near one, the turn arrows. The road does not scroll. A dot is [r, g, b]; v as lane-lines.js draw().
const GW = 56, GW_WIDE = 100, GH = 42;
const K = 18, HZ = 2, YB = 39, LN = 13.5, MIN_GAP = 13;   // the perspective; a car nearer than 13 m is drawn there (the number goes on)
const WHITE = [244, 247, 251], CYAN = [62, 200, 245], AMBER = [255, 160, 31], RED = [255, 52, 58], GREEN = [61, 220, 106], TEAL = [40, 150, 170];
const ROAD = [15, 19, 28], GREY = [92, 104, 150], VIOLET = [176, 96, 226], TRUCK = [70, 190, 120], YELLOW = [255, 206, 58], CHANGE = [56, 214, 255];
const LEVEL = { ok: CYAN, amber: AMBER, red: RED }, WARN = { near: AMBER, over: RED, change: CHANGE };
const DARK_GLASS = [20, 40, 66], GLASS_HI = [120, 170, 210], TYRE = [70, 74, 84], LAMP = [190, 30, 44];
// the 5 x 7 dot letters the numbers need (a row a byte), and "km/h" in small dots
const FONT = { 0: '0e11131519110e', 1: '040c040404040e', 2: '0e11010204081f', 3: '1f02040201110e', 4: '02060a121f0202', 5: '1f101e0101110e', 6: '0608101e11110e', 7: '1f010204080808', 8: '0e11110e11110e', 9: '0e11110f01020c', '-': '0000001f000000', '+': '0004041f040400', ' ': '00000000000000', m: '00001a15151515' };
const KMH = ['x.x.xx.x...x.x..', 'x.x.x.x.x..x.x..', 'xx..x.x.x.x..xx.', 'x.x.x.x.x.x..x.x', 'x.x.x.x.x.x..x.x'];
class Dots {
    constructor(w) { this.w = w; this.d = new Uint8Array(w * GH * 4); }
    dot(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= GH) return; const i = (y * this.w + x) * 4; this.d[i] = c[0]; this.d[i + 1] = c[1]; this.d[i + 2] = c[2]; this.d[i + 3] = 255; }
    /** A filled box, both corners in it, in whole dots. */
    box(x0, y0, x1, y1, c) { const a = Math.round(Math.min(x0, x1)), b = Math.round(Math.max(x0, x1)), e = Math.round(Math.max(y0, y1)); for (let y = Math.round(Math.min(y0, y1)); y <= e; y++) for (let x = a; x <= b; x++) this.dot(x, y, c); }
    frame(x0, y0, x1, y1, c) { this.box(x0, y0, x1, y0, c); this.box(x0, y1, x1, y1, c); this.box(x0, y0, x0, y1, c); this.box(x1, y0, x1, y1, c); }
    text(s, x, y, c) { for (const ch of s) { const f = FONT[ch]; if (f) for (let r = 0; r < 7; r++) { const b = parseInt(f.slice(r * 2, r * 2 + 2), 16); for (let i = 0; i < 5; i++) if (b >> (4 - i) & 1) this.dot(x + i, y + r, c); } x += 6; } }
    kmh(x, y, c) { KMH.forEach((l, j) => { for (let i = 0; i < l.length; i++) if (l[i] === 'x') this.dot(x + i, y + j, c); }); }
}
const textW = (s) => s.length * 6 - 1;
/** A car or a truck seen from behind, its bottom at yb, w wide; blink: which rear lamps are amber. Returns its top. */
function vehicle(g, x, yb, w, truck, body, brake, blink) {
    w = Math.max(5, Math.round(w)); const x0 = Math.round(x - w / 2), x1 = x0 + w - 1, q = (f) => Math.max(1, Math.round(w * f)), dark = body.map((c) => Math.round(c * 0.55)), lamp = brake ? RED : LAMP, b = blink || {};
    const box = (a, y0, c, y1, col) => { if (y1 >= y0) g.box(a, y0, Math.max(a, c), y1, col); };
    const wheels = () => { box(x0 + 1, yb - q(0.1) + 1, x0 + q(0.2), yb, TYRE); box(x1 - q(0.2), yb - q(0.1) + 1, x1 - 1, yb, TYRE); };
    if (truck) {
        const top = yb - q(1.15), m = Math.floor((x0 + x1) / 2), a = q(0.16);
        box(x0, top, x1, yb - q(0.2), body); box(x0, top, x1, top + Math.max(0, q(0.06) - 1), WHITE);
        if (w > 9) { box(m, top + q(0.1), w % 2 ? m : m + 1, yb - q(0.24), dark); [0.35, 0.6].forEach((f) => box(x0 + 1, top + q(f), x1 - 1, top + q(f), dark)); }
        box(x0, yb - q(0.2), x1, yb - q(0.1), [60, 66, 80]); box(x0, yb - q(0.2), x0 + a - 1, yb - q(0.12), lamp); box(x1 - a + 1, yb - q(0.2), x1, yb - q(0.12), lamp); wheels(); return top;
    }
    const top = yb - q(0.72), i = q(0.17), belt = yb - q(0.42), a = q(0.22), ly = belt + q(0.08), lh = Math.max(1, q(0.1));
    box(x0 + i + 1, top, x1 - i - 1, top, body); box(x0 + i, top + 1, x1 - i, belt, body);
    if (w > 8) { box(x0 + i + 1, top + q(0.08), x1 - i - 1, belt - 1, DARK_GLASS); box(x0 + i + q(0.1), top + q(0.08), x0 + i + q(0.2), top + q(0.08) + q(0.05) - 1, GLASS_HI); } else box(x0 + i, top + 1, x1 - i, belt - 1, DARK_GLASS);
    box(x0, belt, x1, yb - q(0.1), body); box(x0, yb - q(0.17), x1, yb - q(0.1), dark);
    box(x0, ly, x0 + a - 1, ly + lh - 1, b.left ? AMBER : lamp); box(x1 - a + 1, ly, x1, ly + lh - 1, b.right ? AMBER : lamp);
    if (w > 12) box(x0 + q(0.38), ly, x1 - q(0.38), ly + lh, [210, 216, 226]);
    wheels(); return top;
}
// (1.6.64, the user) people and two-wheelers from behind, a letter a dot (B: the body's colour), near and far
const FIGURE = {
    0: [['..HHH..', '..SSS..', '..SSS..', '.BBBBB.', 'BBBBBBB', 'B.BBB.B', 'B.BBB.B', 'S.BBB.S', '..PPP..', '..P.P..', '..P.P..', '..P.P..', '.KK.KK.'],
        ['..H..', '..S..', '.BBB.', 'BBBBB', 'S.B.S', '.PPP.', '.P.P.', '.P.P.', '.K.K.']],
    1: [['..HHH..', '..SSS..', '.BBBBB.', 'BBBBBBB', 'S.BBB.S', 'MMMMMMM', '..BBB..', '.PPKPP.', '.P.K.P.', '.K.K.K.', '...K...', '...K...'],
        ['..H..', '..S..', '.BBB.', 'MBBBM', '.PPP.', '.PKP.', '..K..', '..K..']],
    2: [['...WWW...', '...WWW...', '...WWW...', '.BBBBBBB.', 'BBBBBBBBB', 'MM.BBB.MM', 'M..BBB..M', '..DDDDD..', '.PDRRRDP.', '.PDDDDDP.', '...KKK...', '...KKK...', '...KKK...'],
        ['..W..', '.WWW.', 'BBBBB', 'MBBBM', '.DDD.', '.RRR.', '..K..', '..K..']],
};
const FIGURE_COLOR = { H: [70, 50, 40], S: [236, 200, 170], P: [70, 96, 170], K: [150, 156, 170], M: [205, 212, 224], W: WHITE, D: [110, 116, 132], R: RED };   // hair, skin, trousers, tyres / shoes, metal, helmet, the bike's rear, its lamp
const NEAR_H = 9.5;
/** A person (0), a cyclist (1) or a motorbike (2), its bottom at yb, about h high. Returns its top and width. */
function person(g, x, yb, h, type, body) {
    const m = (FIGURE[type] || FIGURE[0])[h >= NEAR_H ? 0 : 1], w = m[0].length, x0 = Math.round(x - w / 2), top = yb - m.length + 1;
    m.forEach((l, j) => { for (let i = 0; i < w; i++) if (l[i] !== '.') g.dot(x0 + i, top + j, l[i] === 'B' ? body : FIGURE_COLOR[l[i]]); });
    return { top, w };
}
/** The picture in dots. */
function paint(v) {
    const wide = !!v.wide, W = wide ? GW_WIDE : GW, CX = W / 2, g = new Dots(W), cut = wide && v.cut || {}, bend = (v.bend || 0) / 2, lv0 = v.levels || {};
    const B = (t) => bend * Math.pow(Math.max(0, 1 - t), 1.6) * 1.6, line = (sd) => v[sd] || { type: 'dashed', color: 'white' }, warn = (sd) => (v[sd] ? WARN[lv0[sd]] : null);
    const L = v.lead && typeof v.lead.gap === 'number' ? v.lead : null, go = !!(L && L.go), lcol = L ? go ? GREEN : LEVEL[L.level] || CYAN : null;
    for (let y = HZ + 3; y < GH; y++) {
        const t = (y - HZ) / (YB - HZ), D = K / t - K, px = (o) => CX + o * LN * t + B(t), far = D > 95, on = far ? y % 2 === 0 : ((D % 10) + 10) % 10 < 5;
        g.box(px(wide && !cut.left ? -3.1 : -1.2), y, px(wide && !cut.right ? 3.1 : 1.2), y, ROAD);
        [['left', -1], ['right', 1]].forEach(([sd, o]) => { const c = warn(sd); if (!c) return;   // a warned half of our lane: a checker
            const a = Math.round(px(0)), b = Math.round(px(o)); for (let x = Math.min(a, b); x < Math.max(a, b); x++) if (((x >> 1) + (y >> 1)) % 2 === 0) g.dot(x, y, c); });
        if (L && !go && (L.level === 'red' || L.level === 'amber') && D > 0 && D < Math.max(L.gap, MIN_GAP) && y % 3) g.box(px(-1) + 2, y, px(1) - 2, y, lcol.map((q) => Math.round(q * 0.72)));   // the road up to a near car
        if (wide && on) [['left', -3], ['right', 3]].forEach(([sd, o]) => { if (!cut[sd]) { const x = Math.round(px(o)); g.box(x, y, x + (t > 0.6 ? 1 : 0), y, TEAL); } });
        const w = t < 0.45 ? 1 : 2;
        [['left', -1], ['right', 1]].forEach(([sd, o]) => { const l = line(sd), c = warn(sd) || (l.color === 'yellow' ? YELLOW : WHITE), solid = l.type !== 'dashed' && l.type !== 'dotted'; if (!solid && !on) return;
            const x = Math.round(px(o) - w / 2);
            if (l.type === 'double' && t > 0.3) { g.box(x - 1, y, x - 2 + w, y, c); g.box(x + w, y, x + 2 * w - 1, y, c); } else g.box(x, y, x + w - 1, y, c); });
    }
    // a road user at its distance and side (lanes from ours, + right)
    const put = (gap, side, type, body, brake) => { const t = K / (Math.max(gap, MIN_GAP) + K), y = Math.round(HZ + (YB - HZ) * t), x = CX + side * 2 * LN * t + B(t), slim = type <= 2, w = (type === 4 ? 28 : 23) * t;
        if (slim) { const p = person(g, x, y, (type === 0 ? 22 : 20) * t, type, body); return { x, y, w: p.w, top: p.top }; }
        return { x, y, w, top: vehicle(g, x, y, w, type === 4, body, brake) }; };
    if (wide) (v.others || []).filter((o) => o && typeof o.x === 'number' && typeof o.y === 'number').sort((a, b) => b.x - a.x).forEach((o) => put(o.x, o.y > 0 ? -1 : 1, o.type, GREY));
    const corners = (p, c, two) => { const a = Math.round(p.x - p.w / 2) - 2, e = Math.round(p.x + p.w / 2) + 1, b = Math.max(0, p.top - 2), f = p.y + 1, n = 3;
        for (let th = 0; th < (two ? 2 : 1); th++) [[a - th, 1], [e + th, -1]].forEach(([x, dx]) => [[Math.max(0, b - th), 1], [f + th, -1]].forEach(([y, dy]) => { g.box(x, y, x + dx * n, y, c); g.box(x, y, x, y + dy * (n - 1), c); })); };
    if (v.alert) { const A = v.alert, c = A.level === 'red' ? RED : AMBER, p = put(A.x, -Math.max(-0.9, Math.min(0.9, A.y / 3.3)), A.type, c);
        corners(p, c, true);
        if (A.dir) { const s = A.dir > 0 ? -1 : 1, x = Math.round(p.x + s * (p.w / 2 + 5)), y = Math.round((p.y + p.top) / 2); for (let i = -2; i <= 2; i++) g.box(x, y + i, x - s * (2 - Math.abs(i)), y + i, c); } }   // towards our lane
    if (L) { const p = put(L.gap, 0, L.type === undefined || L.type === null ? 3 : L.type, L.type === 4 ? TRUCK : VIOLET, L.level === 'red' && !go); corners(p, lcol, L.level === 'red' && !go);
        if (go) for (let i = 0; i < 3; i++) g.box(p.x - i, p.top - 6 + i, p.x + i, p.top - 6 + i, GREEN);
        if (!v.alert) { const lf = bend > 2 && !go, s = Math.round(L.gap) + ' m', n = Math.round(L.closing || 0), cl = n ? (n > 0 ? '+' : '') + n : null;   // on a right bend at the top left, clear of the road
            g.text(s, lf ? 1 : W - 1 - textW(s), 0, WHITE);
            if (cl) { const cw = textW(cl); if (wide) { const x = lf ? 1 : W - 19 - cw; g.text(cl, x, 9, lcol); g.kmh(x + cw + 2, 11, lcol); } else { g.text(cl, lf ? 1 : W - 1 - cw, 9, lcol); g.kmh(lf ? 1 : W - 17, 18, lcol); } } } }
    if (wide) [['left', -1], ['right', 1]].forEach(([sd, o]) => { const b = v.blind && v.blind[sd]; if (!b) return; const c = b === 2 ? RED : AMBER, x = CX + o * 2 * LN, top = vehicle(g, x, YB, 17, false, GREY); g.frame(x - 11, top - 3, x + 10, YB + 2, c); g.frame(x - 10, top - 2, x + 9, YB + 1, c); });
    const t = v.turn && v.turn.lit && v.turn.indicator !== 'off' ? v.turn.indicator : null, lit = { left: t === 'left' || t === 'both', right: t === 'right' || t === 'both' };
    vehicle(g, CX, YB, 16, false, WHITE, false, lit);
    const ay = wide ? 16 : 24;   // over a car beside us; without the side lanes under the numbers
    [['left', -1], ['right', 1]].filter(([sd]) => lit[sd]).forEach(([, s]) => { const x = CX + s * 8 - (s > 0 ? 1 : 0);
        g.box(x - s * 3, YB - 7, x + s * 3, YB - 4, AMBER); g.box(x - s, YB - 6, x + s, YB - 5, [255, 236, 170]);
        if (v.arrows !== false) for (let i = 0; i < 3; i++) for (let q = 0; q < 5; q++) { const a = CX + s * (12 + i * 5 + (q < 3 ? q : 4 - q)); g.box(a, ay + q, a + s, ay + q, AMBER); } });
    return g;
}
/** The words (a road alert's, Moving off): the app's letters in half dots (Korean is not legible in whole ones), each
 *  on or off, over the finished picture. */
function words(cv, gw, str, c, right) {
    const { Canvas } = require('./kit/canvas'), W = gw * 2, t = new Canvas(W, 22); t.text(str, right ? W - 1 : 1, 17, 18, '#ffffff', { font: 'bold', align: right ? 'right' : 'left', literal: true });
    for (let y = 0; y < Math.min(cv.h, Math.ceil(22 * cv.h / (GH * 2))); y++) for (let x = 0; x < cv.w; x++) { const s = (Math.floor(y * GH * 2 / cv.h) * W + Math.floor(x * W / cv.w)) * 4 + 3; if (t.d[s] > 120) { const p = (y * cv.w + x) * 4; cv.d[p] = c[0]; cv.d[p + 1] = c[1]; cv.d[p + 2] = c[2]; cv.d[p + 3] = 255; } }
}
function draw(v, w, h, hold) {
    const { Canvas } = require('./kit/canvas'), { tr } = require('./strings'), g = paint(v), A = v.alert;
    const ac = A && (A.level === 'red' ? RED : AMBER), ar = A && !(A.y < 0); if (A) { const s = Math.round(A.x) + ' m'; g.text(s, ar ? g.w - 1 - textW(s) : 1, 12, ac); }
    const W = Math.round(w || g.w * 2), H = Math.round(h || GH * 2), old = hold && hold.cv, cv = old && old.bits === W + 'x' + H ? old : new Canvas(W, H);
    if (hold) hold.cv = cv; cv.bits = W + 'x' + H; cv.k = null;
    // each dot a block of whole px, no smoothing
    const o = cv.d; for (let y = 0; y < H; y++) { const gy = Math.floor(y * GH / H) * g.w; for (let x = 0; x < W; x++) { const s = (gy + Math.floor(x * g.w / W)) * 4, p = (y * W + x) * 4; o[p] = g.d[s]; o[p + 1] = g.d[s + 1]; o[p + 2] = g.d[s + 2]; o[p + 3] = g.d[s + 3]; } }
    if (A) words(cv, g.w, tr(A.label === 'Cut-in' ? 'Cut-in (short)' : A.label), ac, ar);
    else if (v.lead && v.lead.go) words(cv, g.w, tr('Moving off'), GREEN, false);
    return cv;
}
module.exports = { draw, paint, GW, GW_WIDE, GH };
