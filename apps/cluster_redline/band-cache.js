'use strict';
// The default HUD design's RPM bar, drawn faster (1.5.3, the user: find what can be made faster). hud-draw.js fills
// the bar with a quad every STEP rpm, each reaching OVER rpm on (75: they overlap), the last ones cut at the rpm now;
// the whole bar was drawn again every frame the rpm changed, up to 160 quads, about a third of a HUD frame.
// The quads before R, the last multiple of STEP with R <= top - (OVER - STEP), are never cut, so they look the same at
// any rpm from there on. Their picture is kept (a running copy, advanced as the rpm rises, and one every CHECK rpm to
// come back to when it falls), copied into the part, and only the quads from R to the rpm now (one or two) are drawn
// on it, in the same order as before: the pixels are the same as drawing them all (test: band-cache).
const STEP = 50, OVER = 75, CHECK = 2000;
const { translated } = require('./component-canvas');
let Canvas = null;
try { ({ Canvas } = require('./kit/canvas')); } catch (e) { /* host tests load sources without the kit */ }
class BandCache {
    constructor() { this.key = null; this.cur = null; this.curR = 0; this.checks = new Map(); }
    /**
     * image / raw: the part's canvas and its bounds (retained-scene.js paints parts so); key: what the quads depend on
     * (the bar's geometry, its colours); top: the rpm now; quad(c, r, b): draws the quad from r to b on c.
     * rows: [top, bottom) the quads can touch (in the frame raw is in): only those rows are kept and copied (the part
     * is cleared before it is painted, so the others stay clear). Returns false when it cannot help (no part canvas):
     * then the caller draws all the quads as before.
     */
    fill(image, raw, key, top, quad, rows) {
        if (!Canvas || !image || !image.d || !raw || image.w !== raw.w || image.h !== raw.h) return false;
        const k = JSON.stringify([key, raw.x, raw.y, raw.w, raw.h]);
        if (k !== this.key) { this.key = k; this.cur = null; this.checks.clear(); }
        const ya = rows ? Math.max(0, Math.floor(rows[0] - raw.y) - 1) : 0, yb = rows ? Math.min(raw.h, Math.ceil(rows[1] - raw.y) + 1) : raw.h;
        const a = ya * raw.w * 4, b = yb * raw.w * 4, keep = () => Buffer.from(this.cur.d.subarray(a, b));
        if (!this.cur) { this.cur = new Canvas(raw.w, raw.h); this.cur.clear([0, 0, 0, 0]); this.curR = 0; }
        const R = Math.max(0, Math.floor((top - (OVER - STEP)) / STEP) * STEP);
        if (R < this.curR) {
            // back to the last kept picture at or under R
            let best = 0; this.checks.forEach((v, at) => { if (at <= R && at > best) best = at; });
            if (best) this.cur.d.set(this.checks.get(best), a); else this.cur.clear([0, 0, 0, 0]);
            this.curR = best;
        }
        if (this.curR < R) {
            const c = translated(this.cur, -raw.x, -raw.y);
            for (let r = this.curR; r < R; r += STEP) {
                quad(c, r, r + OVER);
                const next = r + STEP;
                if (next % CHECK === 0 && !this.checks.has(next)) this.checks.set(next, keep());
            }
            this.curR = R;
        }
        image.d.set(this.cur.d.subarray(a, b), a);
        const c = translated(image, -raw.x, -raw.y);
        for (let r = R; r < top; r += STEP) quad(c, r, Math.min(r + OVER, top));
        return true;
    }
}
module.exports = { BandCache, STEP, OVER, CHECK };
