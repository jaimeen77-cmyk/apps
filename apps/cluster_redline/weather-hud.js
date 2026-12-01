'use strict';
// The HUD weather badge's logic (1.4.32): what the car's weather recognition says, settled, and when to show it.
// The helper's bytes (park-distance.js weatherOf: rangeOfSightCamera, statusWeatherCamera, intensity) or the app's own
// value when the car gives it ({statusWeatherCamera, statusWeatherIntensityCamera}). A weather counts once it has held
// SETTLE_MS (a moment's glare at a tunnel's end not taken); a value older than STALE_MS is none.
// hudWeather: 'always' the badge while a weather is known; 'change' only for ALERT_MS when it turns to rain, snow, fog
// or glare (at the start too, when it already is); 'off'. A turn to one of those is drawn as the alert in both.
const SETTLE_MS = 3000, STALE_MS = 15000, ALERT_MS = 8000, NAMES = { 0: 'rain', 1: 'snow', 2: 'fog', 3: 'glare', 4: 'clear' };
const KINDS = ['clear', 'rain', 'snow', 'fog', 'glare'];
/** {kind, intensity} from the app's value (an object as the car's catalog names it, or its number), or null. */
function fromApp(v) {
    if (!v || typeof v !== 'object') return null;
    const k = v.statusWeatherCamera, n = typeof k === 'number' ? NAMES[k] : typeof k === 'string' ? k.toLowerCase() : null;
    return KINDS.includes(n) ? { kind: n, intensity: typeof v.statusWeatherIntensityCamera === 'number' ? v.statusWeatherIntensityCamera : null } : { kind: null, intensity: null };
}
class WeatherHud {
    constructor() { this.reset(); }
    reset() { this.kind = null; this.intensity = null; this.at = null; this.pending = null; this.pendingAt = null; this.alertUntil = null; this.seen = 0; }
    /** A reading ({kind: 'clear'|..|null for unknown, intensity}) at now. */
    sample(r, now) {
        if (!r) return; this.seen++; this.at = now;
        const k = KINDS.includes(r.kind) ? r.kind : null;
        if (k === this.kind) { this.pending = null; this.intensity = r.intensity; return; }
        if (this.pending !== k) { this.pending = k; this.pendingAt = now; }
        if (now - this.pendingAt >= SETTLE_MS) {
            const before = this.kind; this.kind = k; this.intensity = r.intensity; this.pending = null;
            if (k && k !== 'clear' && before !== k) this.alertUntil = now + ALERT_MS;
        }
    }
    /** What the badge shows now ({kind, intensity, temp, alert}) or null. */
    view(now, mode, temp) {
        if (mode === 'off' || this.at === null || now - this.at > STALE_MS || !this.kind) return null;
        const alert = this.alertUntil !== null && now < this.alertUntil;
        if (mode === 'change' && !alert) return null;
        return { kind: this.kind, intensity: this.intensity, temp: typeof temp === 'number' && isFinite(temp) ? temp : null, alert };
    }
    status(now) { return { kind: this.kind, intensity: this.intensity, pending: this.pending, age: this.at === null ? null : now - this.at, alert: this.alertUntil !== null && now < this.alertUntil }; }
}
module.exports = { WeatherHud, fromApp, SETTLE_MS, STALE_MS, ALERT_MS };
