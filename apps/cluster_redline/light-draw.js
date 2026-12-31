'use strict';
// The HUD traffic light's picture (1.4.1): a Korean three-lamp light (red, yellow, green), the lit lamp in its colour
// with a glow; "Go" in green under it for the green light alert; a grey light with the distance when only the public
// list knows a light ahead. Dark is see-through on the HUD glass. (The canvas is loaded when drawing.)
const DW = 118, DH = 70;
const COL = { red: [255, 46, 46], yellow: [255, 196, 0], green: [40, 220, 110] };
/** The picture of v; v.faint (the Position / size preview): "Go" under it, faintly, as it comes when the light turns green. */
function drawSized(v, w, h) {
    const cv = drawLight(v, w, h);
    return v.faint ? require('./faint').lay(cv, drawLight(v, w, h), drawLight(Object.assign({}, v, { go: true }), w, h)) : cv;
}
/** v: {colour: 'red' | 'yellow' | 'green' | null, go, left (the left-turn arrow lit), m (metres to a listed light, when no colour)} */
function drawLight(v, w, h) {
    const { Canvas } = require('./kit/canvas'), tr = require('./strings').tr;
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = 0, lh = 44 * s, grey = !v.colour;
    if (v.style === 'white') return white(cv, v, s, x, lh, grey, tr);
    cv.roundRect(x, y, DW * s, lh, 10 * s, [18, 20, 24, 235]); cv.roundRect(x + 1.5 * s, y + 1.5 * s, DW * s - 3 * s, lh - 3 * s, 9 * s, [40, 44, 52, 255]); cv.roundRect(x + 3 * s, y + 3 * s, DW * s - 6 * s, lh - 6 * s, 8 * s, [10, 12, 15, 255]);
    // (1.4.23) with the left-turn arrow lit: the Korean four-lamp light (red, yellow, the left arrow, green), the arrow lamp a
    // green arrow on black; three lamps otherwise, as before
    // (1.4.26, the user: the arrow larger) the arrow lamp larger than the others (13.5 against 10.5) and the arrow filling it
    const lamps = v.left ? ['red', 'yellow', 'left', 'green'] : ['red', 'yellow', 'green'], step = v.left ? 28 : 39, x0 = v.left ? 16 : 20;
    lamps.forEach((c, i) => {
        const cx = x + (x0 + i * step + (v.left && i === 3 ? 1.5 : 0)) * s, cy = y + lh / 2, arrow = c === 'left', r = !v.left ? 14 : arrow ? 13.5 : 10.5, lit = arrow ? true : v.colour === c, col = COL[arrow ? 'green' : c];
        // the glow kept inside the light's frame (17 of the lamp's 14: the frame's inner height is 19)
        if (lit) [[1.22, 60], [1.1, 110]].forEach(([k, a]) => cv.circle(cx, cy, r * s * k, col.concat([a])));
        if (arrow) {
            // the arrow lamp: black, the arrow in green (head and shaft)
            cv.circle(cx, cy, r * s, [8, 10, 12, 255]);
            const u = r * s;
            cv.convex([[cx - u * 0.9, cy], [cx + u * 0.02, cy - u * 0.78], [cx + u * 0.02, cy + u * 0.78]], col);
            cv.fillRect(cx - u * 0.1, cy - u * 0.27, u * 0.95, u * 0.54, col);
            return;
        }
        cv.circle(cx, cy, r * s, lit ? col : grey ? [52, 56, 64, 255] : col.map((n) => Math.round(n * 0.22)).concat([255]));
        if (lit) cv.circle(cx - 4 * s * r / 14, cy - 4 * s * r / 14, 4 * s * r / 14, [255, 255, 255, 110]);
    });
    if (v.go) cv.text(tr('Go'), x + DW * s / 2, y + lh + 22 * s, 20 * s, '#3ddc6a', { align: 'center', literal: true, font: 'bold' });
    else if (grey && typeof v.m === 'number') cv.text(Math.max(0, Math.round(v.m / 10) * 10) + ' m', x + DW * s / 2, y + lh + 20 * s, 17 * s, '#e6edf5', { align: 'center', literal: true, font: 'bold' });
    return cv;
}
// (1.5.25, the user's picture) the White frame: a light pill with a white rim and a thin dark line inside it, the lamps
// black and only the lit one in its colour; with the left arrow, a green arrow at the left on the pill itself.
const WCOL = { red: [255, 48, 40], yellow: [255, 190, 0], green: [104, 226, 24] };
function white(cv, v, s, x, lh, grey, tr) {
    const W1 = DW * s, y = 0, R = (o) => (lh - 2 * o) / 2;
    cv.roundRect(x, y, W1, lh, R(0), [236, 238, 240, 255]); cv.roundRect(x + 3.2 * s, y + 3.2 * s, W1 - 6.4 * s, lh - 6.4 * s, R(3.2 * s), [40, 42, 46, 255]);
    cv.roundRect(x + 4.6 * s, y + 4.6 * s, W1 - 9.2 * s, lh - 9.2 * s, R(4.6 * s), [226, 228, 230, 255]);
    const lamps = v.left ? ['left', 'red', 'yellow', 'green'] : ['red', 'yellow', 'green'], r = (v.left ? 12 : 13) * s, step = (v.left ? 26 : 33) * s, x0 = x + (v.left ? 20 : 26) * s, cy = y + lh / 2;
    lamps.forEach((c, i) => {
        const cx = x0 + i * step;
        if (c === 'left') { const col = WCOL.green.concat([255]); cv.convex([[cx - 11 * s, cy], [cx - 3 * s, cy - 7.5 * s], [cx - 3 * s, cy + 7.5 * s]], col); cv.roundRect(cx - 5 * s, cy - 2.6 * s, 16 * s, 5.2 * s, 1.2 * s, col); return; }
        cv.circle(cx, cy, r, v.colour === c ? WCOL[c].concat([255]) : grey ? [120, 124, 130, 255] : [14, 16, 20, 255]);
    });
    if (v.go) cv.text(tr('Go'), x + W1 / 2, y + lh + 22 * s, 20 * s, '#3ddc6a', { align: 'center', literal: true, font: 'bold' });
    else if (grey && typeof v.m === 'number') cv.text(Math.max(0, Math.round(v.m / 10) * 10) + ' m', x + W1 / 2, y + lh + 20 * s, 17 * s, '#e6edf5', { align: 'center', literal: true, font: 'bold' });
    return cv;
}
// what is drawn (a new picture only when it changes): the colour, go, the distance to 10 m
function key(v) { return v ? JSON.stringify([v.colour || null, !!v.go, !!v.left, v.colour ? null : typeof v.m === 'number' ? Math.round(v.m / 10) : null, v.style || '', !!v.faint]) : ''; }
const SAMPLE = { colour: 'red', go: false };
module.exports = { drawSized, key, SAMPLE, DW, DH };
