'use strict';
// (1.6.105, the user: "nixie tube digits", a switch like the M mark's) The HUD's large white figures (gear, rpm, clock,
// speed) as a nixie tube's: a thin bright wire with an orange glow. Only what is drawn white: a warning's red figure and a
// layout's own coloured figures stay the plain bold ones, so the orange never stands for a warning.
// By day the wire is thicker and nearly white (the user: will it be readable on the HUD?), after sunset thin and orange,
// in steps with the sun (evening.js night). Each character is painted once per size and look and kept.
const kit = () => require('./kit/canvas');   // loaded as it is first drawn: host tests read the sources without the kit
const W = 0.56, M = W / 2;   // a character's box: W wide, 1 high, y down
const arc = (cx, cy, rx, ry, a, b) => { const n = 22, o = []; for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180; o.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); } return o; };
const DOT = (y) => [[M, y], [M, y]];
const WIRES = {
    0: [arc(M, 0.5, M, 0.5, 0, 360)], 1: [[[M, 0], [M, 1]]], 2: [arc(M, 0.27, M, 0.27, 185, 375).concat([[0, 1], [W, 1]])],
    3: [arc(M, 0.245, M * 0.9, 0.245, 195, 450), arc(M, 0.745, M, 0.255, 270, 525)], 4: [[[W * 0.78, 1], [W * 0.78, 0], [0, 0.7], [W, 0.7]]],
    5: [[[W * 0.92, 0], [W * 0.14, 0], [W * 0.05, 0.44]].concat(arc(M, 0.68, M, 0.32, 222, 512))], 6: [[[W * 0.74, 0], [W * 0.3, 0.36]].concat(arc(M, 0.69, M, 0.31, 205, 565))],
    7: [[[0, 0], [W, 0], [W * 0.36, 1]]], 8: [arc(M, 0.235, M * 0.86, 0.235, 0, 360), arc(M, 0.735, M, 0.265, 0, 360)], 9: [[[W * 0.26, 1], [W * 0.7, 0.64]].concat(arc(M, 0.31, M, 0.31, 25, 385))],
    P: [[[0, 1], [0, 0], [W * 0.5, 0]].concat(arc(W * 0.5, 0.27, W * 0.5, 0.27, 270, 450), [[0, 0.54]])], R: [[[0, 1], [0, 0], [W * 0.5, 0]].concat(arc(W * 0.5, 0.27, W * 0.5, 0.27, 270, 450), [[0, 0.54]]), [[W * 0.45, 0.54], [W, 1]]],
    N: [[[0, 1], [0, 0], [W, 1], [W, 0]]], D: [[[0, 0], [W * 0.35, 0]].concat(arc(W * 0.35, 0.5, W * 0.65, 0.5, 270, 450), [[0, 1], [0, 0]])], M: [[[0, 1], [0, 0], [M, 0.55], [W, 0], [W, 1]]],
    S: [arc(M, 0.25, M, 0.25, 335, 90).concat(arc(M, 0.75, M, 0.25, 270, 515))], '-': [[[W * 0.1, 0.5], [W * 0.9, 0.5]]], ':': [DOT(0.3), DOT(0.74)],
    // (1.7.27) the Readouts only layout's values: 1.10, 96°, 84 %
    '.': [DOT(1)], '%': [arc(W * 0.2, 0.2, W * 0.2, 0.15, 0, 360), arc(W * 0.8, 0.8, W * 0.2, 0.15, 0, 360), [[W * 0.92, 0], [W * 0.08, 1]]], '°': [],
};
/** What can be shown so: a number, a clock, a gear (4, S4, D, --). */
const TEXT = /^(?:[DSM]?\d{1,5}|\d{1,2}:\d{2}|-{1,4}|[PRND])$/;
// (1.7.27, the user) a readout's value where the readouts are the layout (Readouts only): also a decimal, a degree, per cent
const VALUE = /^(?:-?\d{1,5}(?:\.\d{1,2})?[°%]?|\d{1,3}:\d{2}|--:--|[SM])$/, SMALL = { ':': 0.4, '.': 0.4, '°': 0.5 }, THIN = { '%': 0.62, '°': 0.7 };
const PARTS = ['gear', 'rpm', 'clock', 'speed'];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// by day, at night
const CORE = [[255, 240, 210], [255, 208, 134]], EDGE = [[255, 178, 88], [255, 146, 44]], GLOW = [255, 92, 16], HALF = [0.086, 0.06], SHINE = [0.45, 0.58];
/** The state's look: null when off, else 0 (day) .. 1 (night) in quarters. */
function look(state) { const c = state && state.config; if (!c || c.hudRlNixieHidden !== false) return null; const n = (state.aux || {}).night; return typeof n === 'number' && isFinite(n) ? Math.max(0, Math.min(1, Math.round(n * 4) / 4)) : 0; }
/** Whether a text is one of those figures: white, and one of the parts (part: the element drawn, or undefined: a large one). */
function mine(text, size, colour, part, values) {
    if (part ? PARTS.indexOf(part) < 0 && !(values && /^read/.test(part)) : !(size >= 30)) return false; if (!TEXT.test(String(text)) && !(values && VALUE.test(String(text)))) return false;
    const c = kit().rgba(colour); return Math.min(c[0], c[1], c[2]) >= 200 && c[3] >= 200;
}
const distance = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0; return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy); };
const kept = new Map(), MOST = 160;
/** One character, h high in a cell w wide: {cv, pad}, the picture with pad around it for the glow. */
function glyph(ch, w, h, n) {
    const key = ch + '|' + w + '|' + h + '|' + n, hit = kept.get(key); if (hit) return hit;
    const half = Math.max(1.05, h * (HALF[0] + (HALF[1] - HALF[0]) * n) * (THIN[ch] || 1)), reach = half + Math.max(2.5, h * 0.17), pad = Math.ceil(reach), core = mix(CORE[0], CORE[1], n), edge = mix(EDGE[0], EDGE[1], n), shine = SHINE[0] + (SHINE[1] - SHINE[0]) * n;
    const narrow = ch === ':' || ch === '.', gw = narrow ? 0 : Math.max(1, Math.min(w * 0.8, h * 0.6) - 2 * half), left = pad + (w - gw) / 2, r = narrow ? half * 1.3 : half;
    const wires = (WIRES[ch] || []).map((l) => l.map((p) => [left + p[0] / W * gw, pad + half + p[1] * (h - 2 * half)])), cv = new (kit().Canvas)(w + 2 * pad, h + 2 * pad), d = cv.d; cv.clear([0, 0, 0, 0]);
    if (ch === '°') wires.push(arc(pad + w / 2, pad + half + h * 0.12, h * 0.12, h * 0.12, 0, 360));   // round whatever the cell
    for (let y = 0, i = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++, i += 4) {
        let m = Infinity; for (const l of wires) for (let k = 1; k < l.length; k++) { const v = distance(x + 0.5, y + 0.5, l[k - 1], l[k]); if (v < m) m = v; }
        if (m > reach) continue;
        const c = Math.max(0, Math.min(1, r + 0.5 - m)), g = shine * Math.pow(1 - Math.max(0, Math.min(1, (m - r) / (reach - r))), 2.4), a = c + (1 - c) * g; if (a < 0.012) continue;
        const wire = mix(edge, core, Math.min(1, Math.max(0, 1 - m / (r + 0.5)) * 1.8));
        for (let k = 0; k < 3; k++) d[i + k] = Math.round((wire[k] * c + GLOW[k] * (1 - c) * g) / a); d[i + 3] = Math.round(a * 255);
    }
    if (kept.size >= MOST) kept.delete(kept.keys().next().value); const v = { cv, pad }; kept.set(key, v); return v;
}
/** The text from x (its left), width wide as the plain one would be, on the baseline y. cv: anything with blit(). */
function draw(cv, text, x, y, size, width, n) {
    const s = String(text), part = (ch) => SMALL[ch] || 1, cell = width / Array.from(s).reduce((a, ch) => a + part(ch), 0), h = Math.max(6, Math.round(size * 0.71)); let at = x;
    for (const ch of s) { const w = cell * part(ch), g = glyph(ch, Math.max(3, Math.round(w)), h, n); cv.blit(g.cv, Math.round(at) - g.pad, Math.round(y) - h - g.pad); at += w; }
}
module.exports = { look, mine, draw, glyph, TEXT, PARTS };
