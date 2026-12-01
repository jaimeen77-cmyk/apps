'use strict';
// The HUD traffic light's picture (1.4.1): a Korean three-lamp light (red, yellow, green), the lit lamp in its colour
// with a glow; "Go" in green under it for the green light alert; a grey light with the distance when only the public
// list knows a light ahead. Dark is see-through on the HUD glass. (The canvas is loaded when drawing.)
const DW = 118, DH = 70;
const COL = { red: [255, 46, 46], yellow: [255, 196, 0], green: [40, 220, 110] };
/** v: {colour: 'red' | 'yellow' | 'green' | null, go, left (the left-turn arrow lit), m (metres to a listed light, when no colour)} */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), tr = require('./strings').tr;
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = 0, lh = 44 * s, grey = !v.colour;
    cv.roundRect(x, y, DW * s, lh, 10 * s, [18, 20, 24, 235]); cv.roundRect(x + 1.5 * s, y + 1.5 * s, DW * s - 3 * s, lh - 3 * s, 9 * s, [40, 44, 52, 255]); cv.roundRect(x + 3 * s, y + 3 * s, DW * s - 6 * s, lh - 6 * s, 8 * s, [10, 12, 15, 255]);
    // (1.4.23) with the left-turn arrow lit: the Korean four-lamp light (red, yellow, the left arrow, green), the arrow lamp a
    // green arrow on black; three lamps otherwise, as before
    const lamps = v.left ? ['red', 'yellow', 'left', 'green'] : ['red', 'yellow', 'green'], step = v.left ? 28 : 39, r = v.left ? 11.5 : 14, x0 = v.left ? 17 : 20;
    lamps.forEach((c, i) => {
        const cx = x + (x0 + i * step) * s, cy = y + lh / 2, arrow = c === 'left', lit = arrow ? true : v.colour === c, col = COL[arrow ? 'green' : c];
        // the glow kept inside the light's frame (17 of the lamp's 14: the frame's inner height is 19)
        if (lit) [[1.22, 60], [1.1, 110]].forEach(([k, a]) => cv.circle(cx, cy, r * s * k, col.concat([a])));
        if (arrow) {
            // the arrow lamp: black, the arrow in green (head and shaft)
            cv.circle(cx, cy, r * s, [8, 10, 12, 255]);
            const u = r * s;
            cv.convex([[cx - u * 0.78, cy], [cx - u * 0.05, cy - u * 0.62], [cx - u * 0.05, cy + u * 0.62]], col);
            cv.fillRect(cx - u * 0.15, cy - u * 0.2, u * 0.85, u * 0.4, col);
            return;
        }
        cv.circle(cx, cy, r * s, lit ? col : grey ? [52, 56, 64, 255] : col.map((n) => Math.round(n * 0.22)).concat([255]));
        if (lit) cv.circle(cx - 4 * s * r / 14, cy - 4 * s * r / 14, 4 * s * r / 14, [255, 255, 255, 110]);
    });
    if (v.go) cv.text(tr('Go'), x + DW * s / 2, y + lh + 22 * s, 20 * s, '#3ddc6a', { align: 'center', literal: true, font: 'bold' });
    else if (grey && typeof v.m === 'number') cv.text(Math.max(0, Math.round(v.m / 10) * 10) + ' m', x + DW * s / 2, y + lh + 20 * s, 17 * s, '#e6edf5', { align: 'center', literal: true, font: 'bold' });
    return cv;
}
// what is drawn (a new picture only when it changes): the colour, go, the distance to 10 m
function key(v) { return v ? JSON.stringify([v.colour || null, !!v.go, !!v.left, v.colour ? null : typeof v.m === 'number' ? Math.round(v.m / 10) : null]) : ''; }
const SAMPLE = { colour: 'red', go: false };
module.exports = { drawSized, key, SAMPLE, DW, DH };
