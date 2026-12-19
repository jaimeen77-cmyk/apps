'use strict';
// (1.6.15, the user) the distance to the destination under the navigation (a part of its own, Dest: moved and sized with
// the navigation parts), and "Rerouting" in the Direction part's place for 3 s when the route changes.
// The car's distance to the destination: the lane row's (CarPlay sends it with each lane group, to the metre), else the
// next event's own distance to the destination plus the distance to it (the phone's rounded "900 m"). Neither the phone's
// travel time (always 0 from CarPlay) nor the car's own distances (carDistanceToFinalDestination: 0) are given.
// Rerouting: the distance to the destination grows by more than JUMP_M at once (a missed exit, a new route), or BMW's own
// guidance goes from guiding to calculating the route.
const W = 160, H = 40, JUMP_M = 300, FRESH_MS = 6000, SHOW_MS = 3000;
const { metres } = require('./nav-glow');
/** The car's distance to the destination in metres, or null. */
function toGoOf(nav, lanes) {
    if (lanes && typeof lanes.toGo === 'number' && isFinite(lanes.toGo)) return lanes.toGo;
    if (!nav || typeof nav.toGo !== 'number' || !isFinite(nav.toGo)) return null;
    const d = metres(nav.distanceText);
    return nav.toGo + (d ? d.m : 0);
}
/** "12.4 km", "850 m" ("7.8 mi" when the guidance speaks miles); 100 km and more without the decimal. */
function text(m, imperial) {
    if (typeof m !== 'number' || !isFinite(m) || m < 0) return null;
    if (imperial) { const mi = m / 1609.344; return mi < 0.1 ? Math.round(m / 0.9144 / 10) * 10 + ' yd' : (mi < 100 ? mi.toFixed(1) : String(Math.round(mi))) + ' mi'; }
    if (m < 1000) return (m < 100 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50) + ' m';
    const km = m / 1000; return (km < 100 ? km.toFixed(1) : String(Math.round(km))) + ' km';
}
class DestTrack {
    constructor() { this.key = null; this.m = null; this.at = null; this.calc = false; this.rerouteAt = null; }
    /** now: ms; key: the guidance shown (null: none now: BMW's guidance calculating, a gap); m: the distance now (null: not
     *  known); calculating: BMW's own guidance is calculating a route. A reroute needs a route guided in the last FRESH_MS
     *  that was not about to end (more than 200 m to go). */
    update(now, key, m, calculating) {
        const guided = this.m !== null && this.at !== null && now - this.at <= FRESH_MS && this.m > 200;
        if (calculating && !this.calc && guided) this.rerouteAt = now;
        this.calc = !!calculating;
        if (key === null) return;
        if (key !== this.key) { if (this.key !== null) { this.m = null; this.at = null; } this.key = key; }
        if (typeof m === 'number' && isFinite(m) && m >= 0) {
            if (guided && m - this.m > JUMP_M) this.rerouteAt = now;
            this.m = m; this.at = now;
        }
    }
    read(now, key) {
        return { m: key !== null && key === this.key && this.at !== null && now - this.at <= FRESH_MS ? this.m : null,
            reroute: this.rerouteAt !== null && now >= this.rerouteAt && now - this.rerouteAt < SHOW_MS };
    }
}
const rgb = (hex, a) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); const n = m ? parseInt(m[1], 16) : 0xf4f7fb; return [n >> 16 & 255, n >> 8 & 255, n & 255, a === undefined ? 255 : a]; };
/** The Dest part (160 x 40 units): a chequered flag and the distance. state: {destText, textColor ('#rrggbb')}. */
function paint(cv, state) {
    const t = String(state.destText || ''), m = /^([\d.,]+)\s*(.*)$/.exec(t), ink = rgb(state.textColor);
    cv.line(10, 36, 10, 6, 2.6, ink);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) cv.roundRect(11.5 + i * 6, 6 + j * 6, 6, 6, 0, (i + j) % 2 ? [20, 22, 26, 255] : ink);
    const o = { font: 'num', literal: true }, x = 38;
    if (!m) { cv.text(t, x, 33, 28, ink, o); return cv; }
    let size = 32; while (size > 18 && cv.textWidth(m[1], size, o) + 4 + cv.textWidth(m[2], Math.round(size * 0.55), o) > W - x - 4) size--;
    cv.text(m[1], x, 34, size, ink, o); cv.text(m[2], x + cv.textWidth(m[1], size, o) + 4, 34, Math.round(size * 0.55), ink, o);
    return cv;
}
/** "Rerouting" in the Direction part's place (240 x 112 units): a circular arrow in the arrow colour and the word. */
function paintReroute(cv, state) {
    const col = rgb(state.color), ink = rgb(state.textColor), glow = col.slice(0, 3).concat([60]);
    cv.roundRect(6, 30, 228, 60, 12, glow); cv.roundRect(9, 33, 222, 54, 10, col); cv.roundRect(12, 36, 216, 48, 8, [10, 14, 12, 255]);
    cv.arc(42, 60, 11, 16, 40, 330, col);
    const a = 40 * Math.PI / 180, ex = 42 + 13.5 * Math.sin(a), ey = 60 - 13.5 * Math.cos(a);
    cv.triangle([[ex - 7, ey - 6], [ex + 8, ey - 2], [ex - 1, ey + 9]], col);
    const label = state.label || 'Rerouting', o = { font: 'bold', literal: true };
    let size = 26; while (size > 14 && cv.textWidth(label, size, o) > 160) size--;
    cv.text(label, 68, 60 + size * 0.36, size, ink, o);
    return cv;
}
function sized(fn, w0, h0) {
    return (state, w, h) => { const { ScaledCanvas } = require('./kit/canvas'), k = Math.min((w || w0) / w0, (h || h0) / h0), cv = new ScaledCanvas(w0, h0, k); cv.clear([0, 0, 0, 0]); fn(cv, state); return cv.canvas; };
}
module.exports = { W, H, JUMP_M, SHOW_MS, FRESH_MS, toGoOf, text, DestTrack, paint, paintReroute, drawSized: sized(paint, W, H), reroute: { W: 240, H: 112, drawSized: sized(paintReroute, 240, 112) } };
