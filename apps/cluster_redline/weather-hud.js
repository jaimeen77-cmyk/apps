'use strict';
// The HUD weather badge's logic (1.4.32): what the car's weather recognition says, settled, and when to show it.
// The helper's bytes (park-distance.js weatherOf: rangeOfSightCamera, statusWeatherCamera, intensity) or the app's own
// value when the car gives it ({statusWeatherCamera, statusWeatherIntensityCamera}). A weather counts once it has held
// SETTLE_MS (a moment's glare at a tunnel's end not taken); a value older than STALE_MS is none.
// hudWeather: 'always' the badge while a weather is known; 'change' only for ALERT_MS when it turns to rain, snow, fog
// or glare (at the start too, when it already is); 'off'. A turn to one of those is drawn as the alert in both.
const SETTLE_MS = 3000, STALE_MS = 15000, ALERT_MS = 8000, NAMES = { 0: 'rain', 1: 'snow', 2: 'fog', 3: 'glare', 4: 'clear' };
const KINDS = ['clear', 'rain', 'snow', 'fog', 'glare'];
// (1.5.42, helper 0.13.15) rain from the wipers: on the user's car the camera's weather recognition stayed "clear" (ff 04 00)
// in the rain, while the wiper module (Wiper.wiper, read by the helper as root) goes from 0e (rest) to 0d for each wipe,
// about 1.2 s, every 8 to 12 s on auto in a light rain (probe.txt, 2026-12-05). A wipe counts when WIPE_GAP_MS have
// passed since the last one counted (a wiper held on, fast or continuous, counts again every WIPE_GAP_MS); WIPES of them
// within WIPE_WINDOW_MS is rain (the washer's few wipes in a row and its drip wipe are fewer); none for WIPE_CLEAR_MS ends it.
const WIPER_REST = '0e', WIPE_GAP_MS = 5000, WIPES = 3, WIPE_WINDOW_MS = 60000, WIPE_CLEAR_MS = 120000;
/** {kind, intensity} from the app's value (an object as the car's catalog names it, or its number), or null. */
function fromApp(v) {
    if (!v || typeof v !== 'object') return null;
    const k = v.statusWeatherCamera, n = typeof k === 'number' ? NAMES[k] : typeof k === 'string' ? k.toLowerCase() : null;
    return KINDS.includes(n) ? { kind: n, intensity: typeof v.statusWeatherIntensityCamera === 'number' ? v.statusWeatherIntensityCamera : null } : { kind: null, intensity: null };
}
class WeatherHud {
    constructor() { this.reset(); }
    reset() { this.kind = null; this.intensity = null; this.at = null; this.pending = null; this.pendingAt = null; this.alertUntil = null; this.seen = 0; this.wipeTimes = []; this.wipeAt = null; this.wipeCount = undefined; this.wiperHex = null; this.wiperRain = false; this.wipesSeen = 0; this.phoneKind = null; }
    /** (1.5.42) The helper's wiper value now: its bytes (hex) and its count of wipes so far (helper 0.13.15). */
    wiper(hex, count, now) {
        if (typeof hex !== 'string' || !hex) return;
        const n = typeof count === 'number' ? count : 0, more = this.wipeCount !== undefined && n > this.wipeCount; this.wipeCount = n; this.wiperHex = hex;
        if ((hex !== WIPER_REST || more) && (this.wipeAt === null || now - this.wipeAt >= WIPE_GAP_MS)) { this.wipeAt = now; this.wipeTimes.push(now); this.wipesSeen++; }
        this.wipeTimes = this.wipeTimes.filter((t) => now - t <= WIPE_WINDOW_MS);
        this.rainCheck(now);
    }
    rainCheck(now) {
        if (!this.wiperRain && this.wipeTimes.length >= WIPES) { this.wiperRain = true; if (this.kind !== 'rain') this.alertUntil = now + ALERT_MS; }
        else if (this.wiperRain && (this.wipeAt === null || now - this.wipeAt > WIPE_CLEAR_MS)) this.wiperRain = false;
        return this.wiperRain;
    }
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
    /** The phone's weather turned to rain, snow or fog: the alert look, as with the camera's. */
    fromPhone(kind, now) { if (kind !== this.phoneKind) { if (kind === 'rain' && !this.wiperRain || kind === 'snow' || kind === 'fog') this.alertUntil = now + ALERT_MS; this.phoneKind = kind; } }
    /** What the badge shows now ({kind, intensity, temp, alert}) or null. */
    // phone (1.6.83, the user: "where the phone app is installed the weather comes from the phone"): its {kind, temp}, in the
    // camera's place while it is fresh; rain the wipers see still counts where it says dry
    view(now, mode, temp, phone) {
        if (mode === 'off') return null; if (phone && phone.kind) this.fromPhone(phone.kind, now); else this.phoneKind = null;
        let kind = this.at === null || now - this.at > STALE_MS ? null : this.kind, intensity = kind ? this.intensity : null;
        // (1.5.42) the wipers say rain where the camera says clear or nothing; snow, fog and glare from the camera stay
        if (phone && phone.kind) { kind = phone.kind; intensity = null; if (typeof temp !== 'number') temp = phone.temp; }
        if (this.rainCheck(now) && (!kind || kind === 'clear' || kind === 'cloudy')) { kind = 'rain'; intensity = null; }
        if (!kind) return null;
        const alert = this.alertUntil !== null && now < this.alertUntil;
        if (mode === 'change' && !alert) return null;
        const v = { kind, intensity, temp: typeof temp === 'number' && isFinite(temp) ? temp : null, alert };
        if (kind === 'rain' && this.wiperRain) v.wiper = true;
        return v;
    }
    status(now) { return { kind: this.kind, intensity: this.intensity, pending: this.pending, age: this.at === null ? null : now - this.at, alert: this.alertUntil !== null && now < this.alertUntil, wiper: { hex: this.wiperHex, count: this.wipeCount === undefined ? null : this.wipeCount, wipes: this.wipesSeen, recent: this.wipeTimes.filter((t) => now - t <= WIPE_WINDOW_MS).length, lastAge: this.wipeAt === null ? null : now - this.wipeAt, rain: this.wiperRain } }; }
}
module.exports = { WeatherHud, fromApp, SETTLE_MS, STALE_MS, ALERT_MS, WIPER_REST, WIPE_GAP_MS, WIPES, WIPE_WINDOW_MS, WIPE_CLEAR_MS };
