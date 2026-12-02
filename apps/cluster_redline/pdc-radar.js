'use strict';
// The HUD parking radar (1.4.45, the user; docs/PDC-RADAR-PLAN.md): when it shows, from the gear, the speed and the
// distances the lead-car helper (0.11.8) reads (front / rear 8 sectors, sides 6, cm; 253 nothing in range, 254 not
// measured). Agreed with the user (2026-12-02):
// - R: shown at once; a parking (the session) starts.
// - Back and forth while parking (R -> D -> R): kept.
// - Ends: P; over FAST_KMH for FAST_MS (left the car park); nothing within NEAR_CM for QUIET_MS out of R (in R it only
//   hides, and shows again when something comes near); the engine or the app off (reset()).
// - Without R (a jam, a car 1 m ahead) it never starts.
const FAST_KMH = 15, FAST_MS = 3000, QUIET_MS = 10000, NEAR_CM = 150, STALE_MS = 2500;
const SIZES = { front: 8, rear: 8, left: 6, right: 6 };
function gapsOf(a, n) { return Array.isArray(a) && a.length >= n ? a.slice(0, n).map((v) => (typeof v === 'number' && v >= 0 && v <= 255 ? v : 255)) : null; }
/** The nearest distance (cm) of a reading, or null: 253 / 254 / 255 are none. */
function nearest(v) { let m = null; if (v) Object.keys(SIZES).forEach((k) => (v[k] || []).forEach((d) => { if (d < 253 && (m === null || d < m)) m = d; })); return m; }
class PdcRadar {
    constructor() { this.v = null; this.reset(); }
    reset() { this.session = false; this.fastSince = null; this.nearAt = null; }
    /** The helper's pdc ({front, rear, left, right, at, child}); called each frame while it comes. */
    fromHelper(p, now) {
        if (!p || typeof p !== 'object') return;
        const v = { t: now, child: p.child || null };
        Object.keys(SIZES).forEach((k) => { v[k] = gapsOf(p[k], SIZES[k]); });
        this.v = v;
    }
    fresh(now) { const v = this.v; return v && now - v.t <= STALE_MS && (v.front || v.rear || v.left || v.right) ? v : null; }
    /** gear: 'P' | 'R' | 'N' | 'D3' … | '--'; speed km/h or null */
    tick(now, gear, speed) {
        const v = this.fresh(now), m = nearest(v);
        if (m !== null && m <= NEAR_CM) this.nearAt = now;
        if (gear === 'R' && !this.session) { this.session = true; this.nearAt = now; }
        if (!this.session) return;
        if (gear === 'P') { this.reset(); return; }
        if (typeof speed === 'number' && speed > FAST_KMH) { if (this.fastSince === null) this.fastSince = now; if (now - this.fastSince >= FAST_MS) { this.reset(); return; } }
        else this.fastSince = null;
        if (gear !== 'R' && now - this.nearAt >= QUIET_MS) this.reset();
    }
    /** What the HUD shows: {front, rear, left, right, m, gear} or null */
    view(now, gear) {
        if (!this.session || now - this.nearAt >= QUIET_MS) return null;
        const v = this.fresh(now), g = gear === 'R' ? 'R' : gear === 'N' ? 'N' : /^(D|S|M)?\d*$/.test(String(gear)) && gear !== '--' ? 'D' : '';
        const none = (n) => new Array(n).fill(253);
        return { front: v && v.front || none(8), rear: v && v.rear || none(8), left: v && v.left || none(6), right: v && v.right || none(6), m: nearest(v), gear: g, data: !!v };
    }
    status(now) { const v = this.fresh(now); return { session: this.session, data: !!v, child: this.v ? this.v.child : null, nearest: nearest(v), front: v && v.front, rear: v && v.rear, left: v && v.left, right: v && v.right }; }
}
module.exports = { PdcRadar, nearest, FAST_KMH, FAST_MS, QUIET_MS, NEAR_CM };
