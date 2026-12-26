'use strict';
// (1.7.11, the user) What a HUD feature shows only at times, drawn faintly in the Position / size preview: "Go" under the
// traffic light, "Moving off" beside the headway, a cut-in in the lane picture. So its place is known before it appears.
// The preview alone: nothing here is drawn while driving.
const ALPHA = 0.42;
let quiet = false;
const clamp = (v, n) => Math.max(0, Math.min(n, Math.round(v)));
/** What `full` has over `bare` (canvases of one size) laid faintly on `base`; area: {x0, y0, x1, y1} in parts of the size, only from
 *  there; dy: moved down by that part of the height. */
function lay(base, bare, full, area) {
    const W = base.w, H = base.h, a = area || {}, dy = Math.round((a.dy || 0) * H), x0 = clamp((a.x0 || 0) * W, W), x1 = clamp((a.x1 === undefined ? 1 : a.x1) * W, W), y0 = clamp((a.y0 || 0) * H, H), y1 = clamp((a.y1 === undefined ? 1 : a.y1) * H, H);
    const b = bare.d, f = full.d, o = base.d;
    for (let y = y0; y < y1; y++) { if (y + dy < 0 || y + dy >= H) continue;
        for (let x = x0; x < x1; x++) { const s = (y * W + x) * 4;
            if (f[s] === b[s] && f[s + 1] === b[s + 1] && f[s + 2] === b[s + 2] && f[s + 3] === b[s + 3]) continue;
            const p = ((y + dy) * W + x) * 4, fa = f[s + 3] / 255 * ALPHA, oa = o[p + 3] / 255 * (1 - fa), t = fa + oa; if (t <= 0) continue;
            for (let i = 0; i < 3; i++) o[p + i] = (f[s + i] * fa + o[p + i] * oa) / t;
            o[p + 3] = t * 255; } }
    return base;
}
/** A picture for keeping or sharing (a saved screen): drawn without the faint parts. */
function without(fn) { const was = quiet; quiet = true; try { return fn(); } finally { quiet = was; } }
module.exports = { ALPHA, lay, without, on: () => !quiet };
