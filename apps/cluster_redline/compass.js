'use strict';
// The HUD compass (1.4.18, the user: "a compass only, no altitude"; style B, "북동 47°"): the way the car is going, from
// the car's position the lead-car helper reads (as the traffic light list and the speed cameras): once the car has
// moved MOVE_M from where the last heading was taken, the bearing between the two is the heading. Standing still the
// last heading is kept (a car does not turn in place); with no position for LOST_MS it is not known ("--").
// Nothing is written; positions are not kept.
const { local } = require('./speed-cams');
const MOVE_M = 10, LOST_MS = 20000, rad = Math.PI / 180;
const NAMES = { ko: ['북', '북동', '동', '남동', '남', '남서', '서', '북서'], en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] };
/** heading (degrees, 0 = north) -> one of the eight points: 0 N, 1 NE, … */
function point(h) { return Math.round((((h % 360) + 360) % 360) / 45) % 8; }
class Compass {
    constructor() { this.reset(); }
    reset() { this.anchor = null; this.fixAt = null; this.lastAt = null; this.heading = null; }
    /** A position from the helper: {lat, lon, at, valid}. */
    position(p, now) {
        if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number' || p.valid === false) return;
        if (this.lastAt === p.at && p.at !== undefined) return;
        this.lastAt = p.at; this.fixAt = now;
        const fix = { lat: p.lat, lon: p.lon };
        if (!this.anchor) { this.anchor = fix; return; }
        const [x, y] = local(this.anchor.lat, this.anchor.lon, fix.lat, fix.lon);
        if (Math.hypot(x, y) >= MOVE_M) { this.heading = (Math.atan2(x, y) / rad + 360) % 360; this.anchor = fix; }
    }
    /** {h: degrees 0-359 | null} */
    view(now) {
        if (this.fixAt === null || now - this.fixAt > LOST_MS) { if (this.fixAt !== null && now - this.fixAt > LOST_MS) { this.anchor = null; this.heading = null; } return { h: null }; }
        return { h: this.heading === null ? null : Math.round(this.heading) % 360 };
    }
    status(now) { const v = this.view(now); return { heading: v.h, fixAgeMs: this.fixAt === null ? null : now - this.fixAt }; }
}
module.exports = { Compass, point, NAMES, MOVE_M, LOST_MS };
