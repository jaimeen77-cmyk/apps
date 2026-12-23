'use strict';
// The drive's summary for the goodbye (1.6.9, the user: Goodbye → Trip summary): the driving time since the engine
// started, the distance (the car's speed, asked for while the summary is on (1.6.59, data-demand.js), times the time between ticks), the average and the top speed.
// The engine off RESTART_MS or more (as the greeting's new drive) starts a new drive; auto start-stop at the lights does
// not. Only a few numbers kept.
const RESTART_MS = 600000, MAX_STEP_MS = 2000;
class TripMeter {
    constructor() { this.startAt = null; this.lastOnAt = null; this.offSince = null; this.km = 0; this.top = 0; this.at = null; this.seen = false; }
    tick(engineOn, speedKmh, now) {
        if (engineOn) {
            if (this.startAt === null || this.offSince !== null && now - this.offSince >= RESTART_MS) { this.startAt = now; this.km = 0; this.top = 0; this.at = null; this.seen = false; }
            this.offSince = null; this.lastOnAt = now;
        } else if (this.offSince === null && this.startAt !== null) this.offSince = now;
        const v = typeof speedKmh === 'number' && isFinite(speedKmh) && speedKmh >= 0 && speedKmh < 400 ? speedKmh : null;
        if (this.startAt !== null && v !== null) {
            this.seen = true;
            if (this.at !== null) { const dt = Math.min(MAX_STEP_MS, now - this.at); if (dt > 0) this.km += v * dt / 3600000; }
            if (v > this.top) this.top = v;
        }
        this.at = v === null ? null : now;
    }
    /** { mins, km, avg, top } of the drive so far (to the engine's last running moment), or null before any; km, avg and top
     *  null when the car's speed never came in this drive (1.6.59: shown as -, not as 0). */
    summary() {
        if (this.startAt === null || this.lastOnAt === null) return null;
        const ms = Math.max(0, this.lastOnAt - this.startAt), km = Math.round(this.km * 10) / 10;
        if (!this.seen) return { mins: Math.floor(ms / 60000), km: null, avg: null, top: null };
        return { mins: Math.floor(ms / 60000), km, avg: ms >= 60000 ? Math.round(this.km / (ms / 3600000)) : 0, top: Math.round(this.top) };
    }
}
module.exports = { TripMeter, RESTART_MS, MAX_STEP_MS };
