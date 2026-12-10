'use strict';
// A faster convex polygon fill for this app's canvases (1.5.3, the user: find what can be made faster). The kit's
// Canvas.convex works out, for every pixel of the polygon's bounding box, its coverage from all the edges. The HUD's
// RPM bar is filled with such a quad every 50 rpm (hud-draw.js band), about a third of a HUD frame's time.
// Inside a convex polygon, away from its edges, every edge's term is 1 and so is the coverage. Here each row works out
// where that is (from the same edges, kept a pixel inside so rounding cannot matter), fills those pixels as the kit's
// _blend does at full coverage, and leaves the rest to the kit's own formula, unchanged. The pixels are the same as the
// kit's, byte for byte (test: fast-convex). Idempotent.
let Canvas = null, rgba = null;
try { ({ Canvas, rgba } = require('./kit/canvas')); } catch (e) { /* host tests load sources without the kit */ }
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
function convex(pts, c) {
    c = rgba(c);
    const n = pts.length;
    let area = 0;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    if (Math.abs(area) < 1e-6) return this;
    const s = area > 0 ? 1 : -1, E = [];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.sqrt(ex * ex + ey * ey);
        if (l > 1e-6) { const nx = -ey / l * s, ny = ex / l * s; E.push([nx, ny, -(nx * a[0] + ny * a[1])]); }
        x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
    }
    const d = this.d, W = this.w, opaque = c[3] === 255, K = E.length;
    const pxStart = Math.max(0, Math.floor(x0) - 1), pxEnd = Math.min(this.w, Math.ceil(x1) + 1);
    for (let py = Math.max(0, Math.floor(y0) - 1); py < Math.min(this.h, Math.ceil(y1) + 1); py++) {
        const qy = py + 0.5;
        // where every edge's term (E0 * qx + E1 * qy + E2 + 0.5) is at least 1: fully covered
        let lo = -Infinity, hi = Infinity;
        for (let k = 0; k < K; k++) {
            const e = E[k], b = e[1] * qy + e[2] + 0.5;
            if (e[0] > 1e-9) lo = Math.max(lo, (1 - b) / e[0]);
            else if (e[0] < -1e-9) hi = Math.min(hi, (1 - b) / e[0]);
            else if (b < 1 + 1e-6) { lo = Infinity; break; }
        }
        // pixel px samples qx = px + 0.5; a pixel kept clear of each end so rounding cannot put it outside
        const fullA = lo === -Infinity ? pxStart : Math.ceil(lo - 0.5) + 1, fullB = hi === Infinity ? pxEnd - 1 : Math.floor(hi - 0.5) - 1;
        for (let px = pxStart; px < pxEnd; px++) {
            if (px >= fullA && px <= fullB) {
                if (opaque) { const i = (py * W + px) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } else this._blend(px, py, c, 1);
                continue;
            }
            const qx = px + 0.5;
            let cov = 1;
            for (let k = 0; k < K && cov > 0; k++) cov *= clamp01(E[k][0] * qx + E[k][1] * qy + E[k][2] + 0.5);
            if (cov > 0) this._blend(px, py, c, cov);
        }
    }
    return this;
}
// (1.5.105, the user: the CPU; probe-2 of 2026-12-10: the kit's fillPolys 3.9 % of the JS thread and the sort it calls
// 1.5 % more) the kit's even-odd fill with the same arithmetic in the same order, so the same pixels byte for byte
// (test: fast-fill): the edges kept flat (no [x, y] pairs looked up four times a sub-row), each sub-row's few crossings put
// in order by insertion (no comparator call through Array.sort), and only the pixels a span touched looked at and cleared
// (the kit went over the whole width twice a row).
function fillPolys(polys, c) {
    polys = (polys || []).filter((q) => q && q.length >= 3);
    if (!polys.length) return this;
    c = rgba(c);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const E = [];
    for (let q = 0; q < polys.length; q++) {
        const pts = polys[q], n = pts.length;
        for (let i = 0; i < n; i++) {
            const a = pts[i], b = pts[(i + 1) % n];
            x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]);
            E.push(a[0], a[1], b[0], b[1]);
        }
    }
    const X0 = Math.max(0, Math.floor(x0)), X1 = Math.min(this.w, Math.ceil(x1)), Y0 = Math.max(0, Math.floor(y0)), Y1 = Math.min(this.h, Math.ceil(y1));
    if (X1 <= X0 || Y1 <= Y0) return this;
    const S = 4, NE = E.length, acc = new Float32Array(X1 - X0), xs = [];
    let lo = X1, hi = X0 - 1;
    for (let py = Y0; py < Y1; py++) {
        for (let k = 0; k < S; k++) {
            const sy = py + (k + 0.5) / S;
            let m = 0;
            for (let j = 0; j < NE; j += 4) {
                const ay = E[j + 1], by = E[j + 3];
                if ((ay <= sy) !== (by <= sy)) {
                    const x = E[j] + (sy - ay) * (E[j + 2] - E[j]) / (by - ay);
                    let i = m++;
                    while (i > 0 && xs[i - 1] > x) { xs[i] = xs[i - 1]; i--; }
                    xs[i] = x;
                }
            }
            for (let j = 0; j + 1 < m; j += 2) {
                const l = Math.max(xs[j], X0), r = Math.min(xs[j + 1], X1);
                for (let px = Math.floor(l); px < r; px++) { acc[px - X0] += Math.min(r, px + 1) - Math.max(l, px); if (px < lo) lo = px; if (px > hi) hi = px; }
            }
        }
        if (hi >= lo) {
            for (let px = lo; px <= hi; px++) { const cov = acc[px - X0] / S; if (cov > 0.002) this._blend(px, py, c, Math.min(1, cov)); }
            acc.fill(0, lo - X0, hi - X0 + 1); lo = X1; hi = X0 - 1;
        }
    }
    return this;
}
if (Canvas && Canvas.prototype && typeof rgba === 'function' && Canvas.prototype.convex && !Canvas.prototype._redlineFastConvex) {
    Canvas.prototype._kitConvex = Canvas.prototype.convex;
    Canvas.prototype.convex = convex;
    Canvas.prototype._redlineFastConvex = true;
}
if (Canvas && Canvas.prototype && typeof rgba === 'function' && Canvas.prototype.fillPolys && !Canvas.prototype._redlineFastFill) {
    Canvas.prototype._kitFillPolys = Canvas.prototype.fillPolys;
    Canvas.prototype.fillPolys = fillPolys;
    Canvas.prototype._redlineFastFill = true;
}
module.exports = { convex, fillPolys };
