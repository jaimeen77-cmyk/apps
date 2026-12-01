'use strict';
// The Compass layout's heading (1.4.20, the user): the GPS track, from the car's map-matched position that the helper
// (redline-lead) already sends for the speed cameras and the traffic lights. A heading is taken from two positions at
// least HEAD_MIN_M apart (as speed-cams.js), so it is unknown until the car has moved that far; standing, the last one
// is kept and shown dimmed (stale) after STALE_MS. A heading older than FORGET_MS (parked, a new drive) is dropped.
const HEAD_MIN_M = 12, STALE_MS = 10000, FORGET_MS = 30 * 60000, LAT_M = 110540, rad = Math.PI / 180;
function local(lat0, lon0, lat, lon) { return [(lon - lon0) * Math.cos(lat0 * rad) * 111320, (lat - lat0) * LAT_M]; }
class CompassHeading {
    constructor() { this.reset(); }
    reset() { this.anchor = null; this.fixAt = null; this.deg = null; this.at = null; }
    /** A position from the helper: {lat, lon, at, valid}; now: the app's monotonic time. */
    position(p, now) {
        if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number' || p.valid === false) return;
        if (this.fixAt !== null && p.at === this.fixAt) return;
        this.fixAt = p.at;
        if (!this.anchor) { this.anchor = { lat: p.lat, lon: p.lon }; return; }
        const [x, y] = local(this.anchor.lat, this.anchor.lon, p.lat, p.lon);
        if (Math.hypot(x, y) >= HEAD_MIN_M) { this.deg = (Math.atan2(x, y) / rad + 360) % 360; this.at = now; this.anchor = { lat: p.lat, lon: p.lon }; }
    }
    /** {deg, stale} or null (not known yet, or forgotten). */
    read(now) {
        if (this.deg === null || now - this.at > FORGET_MS) return null;
        return { deg: this.deg, stale: now - this.at > STALE_MS };
    }
}
module.exports = { CompassHeading, HEAD_MIN_M, STALE_MS, FORGET_MS };
