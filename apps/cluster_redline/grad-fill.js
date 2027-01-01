'use strict';
// (1.7.84) A polygon filled with a colour that changes across it, and a soft light around one: for the pictures of the HUD
// that are drawn once and kept (the car from above, its open doors) or small (the AR arrow). As the kit's fillPolys
// (four lines a pixel row, even-odd, exact across), the colour taken per pixel.
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)), hex = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16)));
/** [[t, colour, alpha?], ...] as a function of t. */
function ramp(stops) {
    const S = stops.map((s) => [s[0], hex(s[1]), s[2] === undefined ? 1 : s[2]]), n = S.length;
    return (t) => { if (t <= S[0][0]) return S[0]; for (let i = 1; i < n; i++) if (t <= S[i][0]) { const a = S[i - 1], b = S[i], k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]); return [t, [0, 1, 2].map((j) => a[1][j] + (b[1][j] - a[1][j]) * k), a[2] + (b[2] - a[2]) * k]; } return S[n - 1]; };
}
/** From x0, y0 (t 0) to x1, y1 (t 1). */
function linear(x0, y0, x1, y1, stops) { const r = ramp(stops), dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1; return (x, y) => r(((x - x0) * dx + (y - y0) * dy) / l); }
function boxOf(cv, pts, m) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; pts.forEach((p) => { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); }); return [Math.max(0, Math.floor(a - m)), Math.max(0, Math.floor(b - m)), Math.min(cv.w, Math.ceil(c + m)), Math.min(cv.h, Math.ceil(d + m))]; }
/** cv: the kit's Canvas; pts and at(x, y) -> [t, [r, g, b], alpha] in its pixels. */
function fill(cv, pts, at, alpha) {
    const [X0, Y0, X1, Y1] = boxOf(cv, pts, 0), n = pts.length, S = 4, k0 = alpha === undefined ? 1 : alpha; if (X1 <= X0 || Y1 <= Y0) return;
    const acc = new Float32Array(X1 - X0), xs = [];
    for (let py = Y0; py < Y1; py++) {
        acc.fill(0);
        for (let k = 0; k < S; k++) {
            const sy = py + (k + 0.5) / S; xs.length = 0;
            for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; if ((a[1] <= sy) !== (b[1] <= sy)) xs.push(a[0] + (sy - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); }
            xs.sort((p, q) => p - q);
            for (let j = 0; j + 1 < xs.length; j += 2) { const l = Math.max(xs[j], X0), r = Math.min(xs[j + 1], X1); for (let px = Math.floor(l); px < r; px++) acc[px - X0] += Math.min(r, px + 1) - Math.max(l, px); }
        }
        for (let px = X0; px < X1; px++) { const cov = acc[px - X0] / S; if (cov > 0.002) { const c = at(px + 0.5, py + 0.5), a = c[2] * k0; if (a > 0) cv._blend(px, py, [c[1][0], c[1][1], c[1][2], 255], Math.min(1, cov) * a); } }
    }
}
/** A light around pts, R pixels wide, a at the edge; nothing inside (the shape is filled over it). */
function halo(cv, pts, R, col, a) {
    const [X0, Y0, X1, Y1] = boxOf(cv, pts, R), n = pts.length, c = hex(col).concat(255);
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
        const px = x + 0.5, py = y + 0.5; let best = R * R, odd = false;
        for (let i = 0, j = n - 1; i < n; j = i++) {
            const p = pts[i], q = pts[j], vx = q[0] - p[0], vy = q[1] - p[1], t = clamp(((px - p[0]) * vx + (py - p[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1), ex = px - p[0] - vx * t, ey = py - p[1] - vy * t, d = ex * ex + ey * ey;
            if (d < best) best = d; if ((p[1] > py) !== (q[1] > py) && px < vx * (py - p[1]) / (vy || 1e-9) + p[0]) odd = !odd;
        }
        if (odd) { cv._blend(x, y, c, a); continue; } if (best < R * R) { const g = 1 - Math.sqrt(best) / R; cv._blend(x, y, c, a * g * g); }
    }
}
module.exports = { fill, halo, linear, ramp };
