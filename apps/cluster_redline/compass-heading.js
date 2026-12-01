'use strict';
// The Compass layout's heading (1.4.20, the user): the GPS track, from the car's map-matched position that the helper
// (redline-lead) already sends for the speed cameras and the traffic lights. A heading is taken from two positions at
// least HEAD_MIN_M apart (as speed-cams.js), so it is unknown until the car has moved that far; standing, the last one
// is kept and shown dimmed (stale) after STALE_MS. A heading older than FORGET_MS (parked, a new drive) is dropped.
const HEAD_MIN_M = 12, STALE_MS = 10000, FORGET_MS = 30 * 60000, LAT_M = 110540, rad = Math.PI / 180;
function local(lat0, lon0, lat, lon) { return [(lon - lon0) * Math.cos(lat0 * rad) * 111320, (lat - lat0) * LAT_M]; }
class CompassHeading {
    constructor() { this.reset(); }
    reset() { this.anchor = null; this.fixAt = null; this.deg = null; this.at = null; this.fixes = 0; this.invalid = 0; this.none = 0; this.step = null; }
    /** A position from the helper: {lat, lon, at, valid}; now: the app's monotonic time. */
    position(p, now) {
        // (1.4.24) counted for the QR log (the user: '--' while driving): none, invalid, taken; the last step in metres
        if (!p) { this.none++; return; }
        if (this.fixAt !== null && p.at === this.fixAt) return;
        this.fixAt = p.at;
        if (typeof p.lat !== 'number' || typeof p.lon !== 'number' || p.valid === false) { this.invalid++; return; }
        this.fixes++;
        if (!this.anchor) { this.anchor = { lat: p.lat, lon: p.lon }; return; }
        const [x, y] = local(this.anchor.lat, this.anchor.lon, p.lat, p.lon);
        this.step = Math.round(Math.hypot(x, y));
        if (Math.hypot(x, y) >= HEAD_MIN_M) { this.deg = (Math.atan2(x, y) / rad + 360) % 360; this.at = now; this.anchor = { lat: p.lat, lon: p.lon }; }
    }
    /** (1.4.24) what came, for the QR log: no position, only counts and flags. */
    status() { return { fixes: this.fixes, invalid: this.invalid, none: this.none, step: this.step, deg: this.deg === null ? null : Math.round(this.deg) }; }
    /** {deg, stale} or null (not known yet, or forgotten). */
    read(now) {
        if (this.deg === null || now - this.at > FORGET_MS) return null;
        return { deg: this.deg, stale: now - this.at > STALE_MS };
    }
}
module.exports = { CompassHeading, HEAD_MIN_M, STALE_MS, FORGET_MS };
