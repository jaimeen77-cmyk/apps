'use strict';
// The traffic light on the HUD (1.4.1): the colour the front camera sees (redline-lead 0.10.0: TrafficLightRecognition-
// FrontCameraLegacy, about 14 a second), and the green light alert (stopped at a red light, it turned green and the car
// has not moved off).
//
// The codes, from another developer's three drives in Korea (G20, 2026-11-29; their notes, not their code): Color 0 red,
// 2 green, 3 yellow; ID 63 (Color 15) none; the arrow always 0 (no arrow is shown). Several lights at a junction come in
// turn, so the colour seen last is kept HOLD_MS; a new colour is taken once it has held SETTLE_MS (a yellow for a moment
// between red and green is not).
//
// Green light alert: standing (under 1 km/h) at a red light for at least RED_MS, the light turns green, and the car is
// still standing GO_AFTER_MS later: "Go" until it moves (5 km/h) or GO_MS have passed.
const COLOURS = { 0: 'red', 2: 'green', 3: 'yellow' }, LEFT_ARROW = 1;
const HOLD_MS = 1500, SETTLE_MS = 300, RED_MS = 2000, GO_AFTER_MS = 1000, GO_MS = 6000, STAND_KMH = 1, MOVE_KMH = 5;
/** The colour of a helper light {id, color, ...}: 'red' | 'yellow' | 'green' | null (none or unknown). */
function colourOf(d) { return d && typeof d.color === 'number' && d.id !== 63 ? COLOURS[d.color] || null : null; }
class TrafficLight {
    constructor() { this.reset(); }
    reset() { this.leftAt = -Infinity; this.leftFrom = -Infinity; this.raw = null; this.values = {}; this.shown = null; this.shownAt = -Infinity; this.cand = null; this.candAt = 0; this.frameAt = null; this.seen = 0; this.redSince = null; this.greenAt = null; this.goAt = null; this.goes = 0; }
    /** The helper's message: a new camera instant is one sample. */
    fromHelper(m, now) {
        const l = m && m.light; if (!l || !l.data || typeof l.at !== 'number' || l.at === this.frameAt) return;
        this.frameAt = l.at; this.sample(now, l.data);
    }
    sample(now, d) {
        this.seen++;
        // (1.4.21, the user: can left / right turn arrows be read?) what the camera sends besides the colour, kept to find out:
        // the last light's raw fields and every arrow / direction pair a light came with (and how often), so an arrow lit for a
        // moment at a junction is not missed (a G20 in Korea sent arrow 0 only)
        if (d && d.id !== 63) { this.raw = { id: d.id, arrow: d.arrow, dir: d.dir, color: d.color, status: d.status };
            const k = d.arrow + '/' + d.dir; if (this.values[k] !== undefined || Object.keys(this.values).length < 16) this.values[k] = (this.values[k] || 0) + 1; }
        // (1.4.23, the user's drives 2026-12-01: arrow 1 with red + the green left arrow, and with green + the left arrow; 0
        // with the plain green) the left-turn arrow: arrow 1 from a light; taken once it has come SETTLE_MS, held HOLD_MS
        // (the junction's other lights come in between)
        if (d && d.id !== 63 && d.arrow === LEFT_ARROW) { if (now - this.leftAt > HOLD_MS) this.leftFrom = now; this.leftAt = now; }
        const c = colourOf(d); if (!c) return;
        if (c === this.shown) { this.shownAt = now; this.cand = null; return; }
        if (this.cand !== c) { this.cand = c; this.candAt = now; return; }
        if (now - this.candAt >= SETTLE_MS) { this.shown = c; this.shownAt = now; this.cand = null; }
    }
    /** Whether the left-turn arrow is lit now. */
    left(now) { return now - this.leftAt <= HOLD_MS && this.leftAt - this.leftFrom >= SETTLE_MS; }
    /** The colour now ('red' | 'yellow' | 'green') or null. */
    colour(now) { return this.shown && now - this.shownAt <= HOLD_MS ? this.shown : null; }
    /** Each frame with the car's speed (km/h, or null): the green light alert. */
    tick(now, speed) {
        const c = this.colour(now), v = typeof speed === 'number' ? speed : null;
        if (v === null || v >= MOVE_KMH) { this.redSince = null; this.greenAt = null; this.goAt = null; return; }
        if (v < STAND_KMH && c === 'red') { if (this.redSince === null) this.redSince = now; this.greenAt = null; return; }
        if (c === 'green' && this.redSince !== null && this.greenAt === null) {
            // it turned green after standing at red long enough (a moment at red is not a wait)
            if (now - this.redSince >= RED_MS) this.greenAt = now; else this.redSince = null;
        }
        if (this.greenAt !== null && this.goAt === null && v < STAND_KMH && now - this.greenAt >= GO_AFTER_MS) { this.goAt = now; this.goes++; }
        if (this.goAt !== null && now - this.goAt > GO_MS) { this.redSince = null; this.greenAt = null; this.goAt = null; }
    }
    /** {colour, go} for the HUD, or null when there is nothing to show. */
    view(now) { const c = this.colour(now), go = this.goAt !== null, left = this.left(now); return c || go || left ? { colour: c, go, left } : null; }
    status(now) { return { seen: this.seen, colour: this.colour(now), go: this.goAt !== null, goes: this.goes, left: this.left(now), raw: this.raw, values: Object.assign({}, this.values) }; }
}
module.exports = { TrafficLight, colourOf, COLOURS, LEFT_ARROW, HOLD_MS, SETTLE_MS, RED_MS, GO_AFTER_MS, GO_MS };
