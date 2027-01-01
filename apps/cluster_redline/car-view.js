'use strict';
// (1.7.81, the user, from the Figma drawings "새 디자인 시안") The car from above for the HUD's parking radar (pdc-draw.js) and
// door alert (door-alert.js): a white car with its glass, roof window and lamps, open doors, hood and tailgate in glowing red.
// Units: the drawing's; the car's middle at 0, 0, its nose at y -246, 246 its tail, 108 its half width (the mirrors 138).
// Painted once for a size (the callers keep the picture).
const { fill, halo, linear } = require('./grad-fill');
const N = 7, RED = '#ff3b46';
/** A path: [start, [c1, c2, end] or [end], ...] as points. */
function flat(path) {
    const out = [path[0]]; let p = path[0];
    path.slice(1).forEach((s) => {
        if (s.length === 1) { p = s[0]; out.push(p); return; }
        const q = s.length === 2 ? [[p[0] + (s[0][0] - p[0]) * 2 / 3, p[1] + (s[0][1] - p[1]) * 2 / 3], [s[1][0] + (s[0][0] - s[1][0]) * 2 / 3, s[1][1] + (s[0][1] - s[1][1]) * 2 / 3], s[1]] : s;
        for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t; out.push([0, 1].map((k) => u * u * u * p[k] + 3 * u * u * t * q[0][k] + 3 * u * t * t * q[1][k] + t * t * t * q[2][k])); } p = s[s.length - 1];
    });
    return out;
}
/** A right half from the middle down to the middle, with its mirror image. */
const whole = (path) => { const h = flat(path); return h.concat(h.slice(0, -1).reverse().map(([x, y]) => [-x, y])); };
const BODY = whole([[0, -246], [[52, -246], [90, -238], [102, -200]], [[110, -168], [104, -128], [105, -90]], [[106, -20], [106, 60], [105, 120]], [[106, 160], [110, 190], [100, 218]], [[88, 242], [48, 246], [0, 246]]]);
const HOOD = whole([[0, -236], [[42, -236], [74, -230], [84, -200]], [[90, -170], [86, -146], [84, -120]], [[56, -130], [28, -133], [0, -133]]]);
const SCREEN = whole([[0, -130], [[34, -130], [62, -126], [88, -114]], [[84, -94], [80, -82], [77, -66]], [[52, -73], [26, -75], [0, -75]]]);
const ROOF = whole([[0, -72], [[28, -72], [52, -70], [75, -63]], [[78, 10], [78, 60], [75, 116]], [[50, 110], [26, 108], [0, 108]]]);
const REAR = whole([[0, 113], [[28, 113], [52, 115], [75, 122]], [[78, 140], [80, 152], [80, 168]], [[54, 180], [26, 182], [0, 182]]]);
const PANO = whole([[0, -52], [[38, -52]], [[56, -52], [56, -34]], [[56, 62]], [[56, 80], [38, 80]], [[0, 80]]]);
const MIRROR = flat([[100, -108], [[134, -96]], [[140, -93], [138, -82]], [[136, -76]], [[102, -84]]]);
const LAMP = flat([[58, -236], [[90, -228], [97, -196]], [[84, -206], [58, -222]]]);
const SIDE = flat([[92, -106], [[97, -20], [94, 96]], [[82, 132]], [[80, 20], [80, -58]]]);
const TAIL = flat([[98, 196], [[100, 214], [88, 230]], [[42, 238]], [[42, 226]], [[78, 220]], [[90, 212], [92, 196]]]);
const GATE = [[-76, 189], [76, 189], [80, 212], [62, 234], [-62, 234], [-80, 212]];
const DOORS = { driverFront: [-1, -62, 98], passengerFront: [1, -62, 98], driverRear: [-1, 36, 84], passengerRear: [1, 36, 84] };
/** The car on canvas cv (the kit's, pixels), its middle at ox, oy, k pixels a unit; open: door-alert.js's names. */
function paint(cv, ox, oy, k, open) {
    const on = (p) => p.map(([x, y]) => [ox + x * k, oy + y * k]), flip = (p) => p.map(([x, y]) => [-x, y]), L = (a, b, c, d, st) => linear(ox + a * k, oy + b * k, ox + c * k, oy + d * k, st), has = (n) => (open || []).indexOf(n) >= 0, both = (p, g) => { fill(cv, on(p), g); fill(cv, on(flip(p)), g); };
    const bar = (x0, y0, x1, y1, w, c, a) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = -dy / l * w / 2, ny = dx / l * w / 2; fill(cv, on([[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]]), linear(0, 0, 1, 0, [[0, c], [1, c]]), a); };
    const doors = Object.keys(DOORS).filter(has).map((n) => { const [s, y, len] = DOORS[n], q = (a, b) => [s * (102 + a), y + b]; return { s, y, len, q, panel: [q(0, 0), q(len * 0.96, -20), q(len + 4, -12), q(len - 2, 24), q(len - 12, 34), q(0, 28)] }; });
    doors.forEach((d) => halo(cv, on(d.panel), 34 * k, RED, 0.34));   // their light first, the car over it
    both(MIRROR, L(-138, 0, 138, 0, [[0, '#ffffff'], [0.5, '#8d99a8'], [1, '#ffffff']]));
    fill(cv, on(BODY), L(-108, 0, 108, 0, [[0, '#5d6877'], [0.09, '#b9c4d1'], [0.26, '#f6f9fc'], [0.5, '#dfe6ee'], [0.74, '#f6f9fc'], [0.91, '#b9c4d1'], [1, '#5d6877']]));
    fill(cv, on(HOOD), L(0, -236, 0, -120, [[0, '#ffffff'], [1, '#cfd8e2']]));
    [[34, -226, 40, -138], [-34, -226, -40, -138]].forEach((v) => bar(v[0], v[1], v[2], v[3], 4, '#aab6c4', 0.8));
    both(LAMP, L(0, -238, 0, -194, [[0, '#ffffff'], [1, '#8fd0ff']]));
    fill(cv, on(SCREEN), L(-80, -130, 60, -60, [[0, '#6f8aa6'], [0.45, '#1f2b38'], [1, '#0f161e']]));
    both(SIDE, L(0, -106, 0, 130, [[0, '#3a4a5c'], [1, '#121a23']])); [1, -1].forEach((s) => bar(s * 81, 14, s * 96, 14, 5, '#c5cfda'));
    fill(cv, on(ROOF), L(-78, 0, 78, 0, [[0, '#aab6c4'], [0.25, '#ffffff'], [0.6, '#e3eaf1'], [1, '#aab6c4']]));
    fill(cv, on(PANO), L(-56, -52, 56, 80, [[0, '#5b7690'], [0.4, '#24313f'], [1, '#141c25']])); fill(cv, on([[-50, -34], [-8, -46], [-30, 74], [-50, 66]]), linear(0, 0, 1, 0, [[0, '#ffffff'], [1, '#ffffff']]), 0.09);
    fill(cv, on(REAR), L(-70, 113, 70, 182, [[0, '#4f667d'], [0.5, '#1a2430'], [1, '#10171f']]));
    both(TAIL, L(0, 196, 0, 240, [[0, '#ff5a50'], [1, '#c3141c']]));
    const lid = (p, y0, y1) => { halo(cv, on(p), 12 * k, RED, 0.3); fill(cv, on(p), L(0, y0, 0, y1, [[0, '#ff9a98'], [0.4, RED], [1, '#a01320']])); };
    if (has('hood')) lid(HOOD, -236, -122); if (has('trunk')) lid(GATE, 188, 236);
    doors.forEach(({ s, y, len, q, panel }) => {
        fill(cv, on(panel), L(0, y - 20, 0, y + 34, [[0, '#ff9a9a'], [0.35, RED], [1, '#8e0f1b']]));
        fill(cv, on([q(10, 9), q(len - 12, -5), q(len - 16, 13), q(10, 19)]), linear(0, 0, 1, 0, [[0, '#2a1216'], [1, '#2a1216']]), 0.8); const a = q(20, 13), b = q(len * 0.6, 7); bar(a[0], a[1], b[0], b[1], 5, '#ffc9c6', 0.9);
        bar(s * 101, y, s * 101, y + (y < 0 ? 88 : 78), 7, '#1a0a0d', 0.9);
    });
}
module.exports = { paint, LENGTH: 492, HALF: 108 };
