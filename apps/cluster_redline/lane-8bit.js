'use strict';
// 1.6.63 (the user): the lane picture's 8-bit look: the same place, size and meaning as lane-lines.js draw(), painted in
// large dots (one is 2 HUD px: 100 x 42 with the side lanes, 56 x 42 without). Our white car, the car ahead violet (a
// truck green), others blue-grey. It has the Basic+ look's four: the bend, the frame round the car ahead, the road
// up to a near one, the turn arrows. The road does not scroll. A dot is [r, g, b]; v as lane-lines.js draw().
const GW = 56, GW_WIDE = 100, GH = 42;
const K = 18, HZ = 2, YB = 39, LN = 13.5, MIN_GAP = 13;   // the perspective; a car nearer than 13 m is drawn there (the number goes on)
const WHITE = [244, 247, 251], CYAN = [62, 200, 245], AMBER = [255, 160, 31], RED = [255, 52, 58], GREEN = [61, 220, 106];
const ROAD = [[28, 36, 51], [22, 29, 42]], KERB = [[232, 238, 247], [216, 50, 60]];   // each two shades, in turn along the road
const OWN = [[255, 255, 255], [219, 228, 240], [143, 156, 176]], GREY = [[196, 207, 240], [127, 141, 192], [74, 86, 132]], VIOLET = [[231, 184, 255], [176, 95, 230], [107, 47, 156]], TRUCK = [[200, 245, 216], [87, 187, 130], [44, 116, 80]];   // light, body, shade
const YELLOW = [255, 206, 58], CHANGE = [56, 214, 255];
const ARROW_FAR = [201, 118, 15], mix = (a, b, k) => a.map((c, i) => Math.round(c + (b[i] - c) * k));
const LEVEL = { ok: CYAN, amber: AMBER, red: RED }, WARN = { near: AMBER, over: RED, change: CHANGE };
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
// The cars and the truck from behind, a letter a dot (the user's chosen mock-up): W light, B body, b shade, d dark, G glass,
// g its glint, R lamp, r the lamp's edge, P plate, K tyre. Our own size, near, far and very far.
const SPRITE = {
    own: ['.....WWWWWWWWW.....', '....WBBBBBBBBBW....', '...WGGggGGGGGGGW...', '...BGggGGGGGGGGB...', '..WBGgGGGGGGGGGBW..', '.bBBBBBBBBBBBBBBBb.', '.WWWWWWWWWWWWWWWWW.', 'WBBBBBBBBBBBBBBBBBW', 'BrRRRRBBBBBBBRRRRrB', 'BrRRBBBBBBBBBBBRRrB', 'BBBBBBPPPPPPPBBBBBB', 'bbbbbbPPPPPPPbbbbbb', 'bbdddddddddddddddbb', '.KKKdddddddddddKKK.', '.KKK...........KKK.'],
    near: ['...WWWWWWW...', '..WGgGGGGGW..', '..BGGGGGGGB..', '.WWWWWWWWWWW.', 'WBBBBBBBBBBBW', 'BRRRBBBBBRRRB', 'BRBBBPPPBBBRB', 'bbbbbPPPbbbbb', 'bdddddddddddb', '.KK.......KK.'],
    far: ['..WWWWW..', '.WGgGGGW.', '.BGGGGGB.', 'WBBBBBBBW', 'BRRBBBRRB', 'bbbPPPbbb', '.KK...KK.'],
    dot: ['.WWWWW.', '.BGGGB.', 'WBBBBBW', 'RRBBBRR', 'bbbbbbb', '.K...K.'],
    truckNear: ['WWWWWWWWWWWWWWWW', 'WBBBBBBddBBBBBBb', 'WBBBBBBddBBBBBBb', 'WBBBBBBddBBBBBBb', 'WBBBBBBddBBBBBBb', 'WBBWBBBddBBBWBBb', 'WBBWBBBddBBBWBBb', 'WBBBBBBddBBBBBBb', 'WBBBBBBddBBBBBBb', 'WBBBBBBddBBBBBBb', 'WBBBBBBddBBBBBBb', 'bbbbbbbddbbbbbbb', 'dddddddddddddddd', 'RRRddPPPPPPddRRR', 'dddddddddddddddd', '.KKK........KKK.'],
    truck: ['WWWWWWWWWWWWW', 'WBBBBBdBBBBBb', 'WBBBBBdBBBBBb', 'WBBBBBdBBBBBb', 'WBWBBBdBBBWBb', 'WBBBBBdBBBBBb', 'WBBBBBdBBBBBb', 'WBBBBBdBBBBBb', 'bbbbbbdbbbbbb', 'ddddddddddddd', 'RRRddPPPddRRR', '.KK.......KK.'],
    truckFar: ['WWWWWWWWW', 'WBBBdBBBb', 'WBBBdBBBb', 'WBBBdBBBb', 'WBBBdBBBb', 'bbbbdbbbb', 'RRdPPPdRR', '.KK...KK.'],
};
/** One of them, its bottom at yb; body [light, body, shade]; blink: which rear lamps are amber. Returns its place and size. */
function sprite(g, name, x, yb, body, brake, blink) {
    const m = SPRITE[name], w = m[0].length, x0 = Math.round(x - w / 2), top = yb - m.length + 1, b = blink || {};
    const C = { W: body[0], B: body[1], b: body[2], G: [18, 38, 63], g: [127, 180, 221], R: brake ? [255, 74, 74] : [224, 36, 48], r: [255, 138, 128], P: [243, 246, 250], K: [74, 80, 94], d: [42, 48, 60] };
    m.forEach((l, j) => { for (let i = 0; i < w; i++) { const ch = l[i]; if (ch === '.') continue; const lit = (ch === 'R' || ch === 'r') && (i < w / 2 ? b.left : b.right); g.dot(x0 + i, top + j, lit ? (ch === 'r' ? [255, 240, 176] : AMBER) : C[ch]); } });
    return { x: x0 + w / 2, y: yb, w, top };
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
        const el = px(wide && !cut.left ? -3.1 : -1.22), er = px(wide && !cut.right ? 3.1 : 1.22), band = ((D % 8) + 8) % 8 < 4 ? 0 : 1, kw = t < 0.35 ? 1 : t < 0.7 ? 2 : 3;
        g.box(el, y, er - 1, y, ROAD[band]); const kl = Math.round(el), kr = Math.round(er); g.box(kl - kw, y, kl - 1, y, KERB[band]); g.box(kr, y, kr + kw - 1, y, KERB[band]);   // the road, a kerb of blocks either side
        [['left', -1], ['right', 1]].forEach(([sd, o]) => { const c = warn(sd); if (!c) return;   // a warned half of our lane: full at its line, thinner dots to the middle
            const a = px(0), b = px(o), dim = mix(c, ROAD[1], 0.25); for (let x = Math.round(Math.min(a, b)); x < Math.max(a, b); x++) { const q = Math.abs(x - a) / Math.abs(b - a); if (q > 0.66) g.dot(x, y, c); else if (q > 0.33 ? (x + y) % 2 === 0 : x % 2 === 0 && y % 2 === 0) g.dot(x, y, dim); } });
        if (L && !go && (L.level === 'red' || L.level === 'amber') && D > 0 && D < Math.max(L.gap, MIN_GAP) && y % 3) g.box(px(-1) + 3, y, px(1) - 4, y, y % 3 === 1 ? mix(lcol, WHITE, 0.1) : mix(lcol, [0, 0, 0], 0.25));   // the road up to a near car
        const w = t < 0.45 ? 1 : 2;
        [['left', -1], ['right', 1]].forEach(([sd, o]) => { const l = line(sd), c = warn(sd) || (l.color === 'yellow' ? YELLOW : WHITE), solid = l.type !== 'dashed' && l.type !== 'dotted'; if (!solid && !on) return;
            const x = Math.round(px(o) - w / 2);
            if (l.type === 'double' && t > 0.3) { g.box(x - 1, y, x - 2 + w, y, c); g.box(x + w, y, x + 2 * w - 1, y, c); } else g.box(x, y, x + w - 1, y, c); });
    }
    // a road user at its distance and side (lanes from ours, + right)
    const put = (gap, side, type, body, brake) => { const t = K / (Math.max(gap, MIN_GAP) + K), y = Math.round(HZ + (YB - HZ) * t), x = CX + side * 2 * LN * t + B(t), slim = type <= 2, far = Math.max(gap, MIN_GAP);
        if (slim) { const p = person(g, x, y, (type === 0 ? 22 : 20) * t, type, body[1]); return { x, y, w: p.w, top: p.top }; }
        return sprite(g, type === 4 ? far < 18 ? 'truckNear' : far < 32 ? 'truck' : 'truckFar' : far < 18 ? 'near' : far < 32 ? 'far' : 'dot', x, y, body, brake); };
    if (wide) (v.others || []).filter((o) => o && typeof o.x === 'number' && typeof o.y === 'number').sort((a, b) => b.x - a.x).forEach((o) => put(o.x, o.y > 0 ? -1 : 1, o.type, o.type === 4 ? TRUCK : GREY));
    const corners = (p, c) => { const a = Math.round(p.x - p.w / 2) - 2, e = Math.round(p.x + p.w / 2) + 1, b = Math.max(0, p.top - 2), f = p.y + 1;
        [[a, 1], [e, -1]].forEach(([x, dx]) => [[b, 1], [f, -1]].forEach(([y, dy]) => { g.box(x, y, x + dx * 3, y, c); g.box(x, y, x, y + dy * 2, c); })); };
    if (v.alert) { const A = v.alert, c = A.level === 'red' ? RED : AMBER, p = put(A.x, -Math.max(-0.9, Math.min(0.9, A.y / 3.3)), A.type, [mix(c, WHITE, 0.5), c, mix(c, [0, 0, 0], 0.4)]);
        corners(p, c);
        if (A.dir) { const s = A.dir > 0 ? -1 : 1, x = Math.round(p.x + s * (p.w / 2 + 5)), y = Math.round((p.y + p.top) / 2); for (let i = -2; i <= 2; i++) g.box(x, y + i, x - s * (2 - Math.abs(i)), y + i, c); } }   // towards our lane
    if (L) { const p = put(L.gap, 0, L.type === undefined || L.type === null ? 3 : L.type, L.type === 4 ? TRUCK : VIOLET, L.level === 'red' && !go); corners(p, lcol);
        if (go) for (let i = 0; i < 3; i++) g.box(p.x - i, p.top - 6 + i, p.x + i, p.top - 6 + i, GREEN);
        if (!v.alert) { const lf = bend > 2 && !go, s = Math.round(L.gap) + ' m', n = Math.round(L.closing || 0), cl = n ? (n > 0 ? '+' : '') + n : null;   // on a right bend at the top left, clear of the road
            g.text(s, lf ? 1 : W - 1 - textW(s), 0, WHITE);
            if (cl) { const cw = textW(cl); if (wide) { const x = lf ? 1 : W - 19 - cw; g.text(cl, x, 9, lcol); g.kmh(x + cw + 2, 11, lcol); } else { g.text(cl, lf ? 1 : W - 1 - cw, 9, lcol); g.kmh(lf ? 1 : W - 17, 18, lcol); } } } }
    if (wide) [['left', -1], ['right', 1]].forEach(([sd, o]) => { const b = v.blind && v.blind[sd]; if (!b) return; const c = b === 2 ? RED : AMBER, p = sprite(g, 'own', CX + o * 2 * LN, YB, GREY); corners({ x: p.x, y: YB, w: p.w, top: p.top }, c); });
    const t = v.turn && v.turn.lit && v.turn.indicator !== 'off' ? v.turn.indicator : null, lit = { left: t === 'left' || t === 'both', right: t === 'right' || t === 'both' };
    sprite(g, 'own', CX - 0.5, YB + 1, OWN, false, lit);
    const ay = wide ? 15 : 25;   // over a car beside us; without the side lanes under the numbers
    if (v.arrows !== false) [['left', -1], ['right', 1]].filter(([sd]) => lit[sd]).forEach(([, s]) => { for (let i = 0; i < 3; i++) for (let q = 0; q < 7; q++) { const a = CX + s * (12 + i * 5 + (q < 4 ? q : 6 - q)) - (s > 0 ? 1 : 0); g.box(a, ay + q, a + s, ay + q, i < 2 ? AMBER : ARROW_FAR); } });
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
module.exports = { draw, paint, GW, GW_WIDE, GH, SPRITE, VIOLET, WHITE, AMBER };
