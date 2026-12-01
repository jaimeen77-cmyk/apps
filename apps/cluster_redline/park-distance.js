'use strict';
// The park distance control (PDC), read to see what it sends (1.4.29, the user: a parking radar on the HUD while
// reversing, the near side shown). Two ways, as the car's other driving assistant data needed:
// - the app's own subscription: RearDistanceNotificationPDC2 and FrontDistanceNotificationPDC2 of
//   de.bmw.dass.ParkDistanceInformation (0x3532), and statusFunctionActivePDC and the sides' (flank protection) left and
//   right distances of de.bmw.dass.parking.PDCFunctions (0x300e) (the user: the left and right too),
//   all in the car's service list (QR log collection → services.txt, 2026-12-01);
// - the lead-car helper (0.11.0, root), when the car keeps them from apps: the same fields, raw (hex).
// What they carry is not known yet, so nothing is drawn: QR log collection shows them and each frame of the warning
// recording carries them (pd), to read the sectors and distances from a slow reverse towards a wall.
const { WeatherRecognition: RawValue } = require('./weather-recognition');
const IFACE = 'de.bmw.dass.ParkDistanceInformation', FIELDS = ['RearDistanceNotificationPDC2', 'FrontDistanceNotificationPDC2'];
const ACTIVE_IFACE = 'de.bmw.dass.parking.PDCFunctions', ACTIVE_FIELD = 'statusFunctionActivePDC', SIDE_FIELDS = ['distanceNotificationFlankProtectionLeft', 'distanceNotificationFlankProtectionRight'];
// (1.4.31) the layouts, from the car's own descriptions (the user's probe.txt, 2026-12-01): the front and rear each 8 UInt8
// gaps to a barrier, sectors 1-4 left half then 1-4 right half (255 = none); a side 6 UInt8 (flank protection 1-6);
// the weather recognition rangeOfSightCamera (enum), statusWeatherCamera (RAIN 0, SNOW 1, FOG 2, GLARE 3, CLEAR 4,
// UNKNOWN 255) and its intensity (UInt8). What a gap's unit is (cm?) is read from the next drive.
const NONE = 255, WEATHER = { 0: 'rain', 1: 'snow', 2: 'fog', 3: 'glare', 4: 'clear' }, SIGHT = { 0: '0 m', 1: '1-50 m', 2: '50-100 m', 3: '100-150 m', 4: '150-300 m', 5: '300 m+' };
function bytes(hex) { return typeof hex === 'string' && /^([0-9a-f]{2})*$/i.test(hex) ? hex.match(/../g) ? hex.match(/../g).map((b) => parseInt(b, 16)) : [] : null; }
/** The gaps of a front / rear (8) or side (6) value: numbers, null for none (255); null when the bytes do not fit. */
// (1.4.42) 253 (nothing in range) and 254 (not measured) shown as none too, as 255
function gaps(hex, n) { const b = bytes(hex); return b && b.length >= n ? b.slice(0, n).map((v) => (v >= 253 ? null : v)) : null; }
/** The weather recognition's bytes: {weather: 'clear'|..|null, sight: '150-300 m'|..|null, intensity} or null. */
function weatherOf(hex) { const b = bytes(hex); return b && b.length >= 3 ? { weather: WEATHER[b[1]] || null, sight: SIGHT[b[0]] || null, intensity: b[2] } : null; }
const HEX_MAX = 48;   // bytes of each helper value in the warning recording
class ParkDistance {
    constructor() { this.rear = new RawValue(); this.front = new RawValue(); this.active = new RawValue(); this.left = new RawValue(); this.right = new RawValue(); this.state = 'not_installed'; this.activeState = 'not_installed'; this.sub = null; this.activeSub = null; this.error = null; }
    sample(field, value, now) { (field === FIELDS[0] ? this.rear : field === FIELDS[1] ? this.front : field === SIDE_FIELDS[0] ? this.left : field === SIDE_FIELDS[1] ? this.right : this.active).sample(value, now); }
    subState(sub, state) { return sub ? (sub.error ? 'error' : sub.proxy ? 'subscribed' : 'waiting') : state; }
    /** For the QR log screen: the app's subscription and the helper's probe ({on, child, avail, values, missing} or null). */
    status(probe) {
        const one = (v) => ({ received: v.received, raw: v.raw, values: Object.keys(v.values).length });
        return { state: this.subState(this.sub, this.state), available: this.sub ? this.sub.available : null, activeState: this.subState(this.activeSub, this.activeState),
            activeAvailable: this.activeSub ? this.activeSub.available : null, error: this.error, rear: one(this.rear), front: one(this.front), left: one(this.left), right: one(this.right), active: one(this.active),
            helper: probe ? { child: probe.child, avail: probe.avail || {}, values: probe.values || {}, missing: probe.missing || [], specs: probe.specs || [], found: probe.found || {} } : null };
    }
    /** For each frame of the warning recording: [app state, rear, front, left, right, active, helper child, helper rear, front, left, right, active, weather] or null when nothing came. */
    frame(probe) {
        const v = (probe && probe.values) || {}, h = (f) => (v[f] && typeof v[f].hex === 'string' ? v[f].hex.slice(0, HEX_MAX * 2) : null);
        const out = [this.subState(this.sub, this.state), this.rear.raw, this.front.raw, this.left.raw, this.right.raw, this.active.raw, probe ? probe.child : null,
            h(FIELDS[0]), h(FIELDS[1]), h(SIDE_FIELDS[0]), h(SIDE_FIELDS[1]), h(ACTIVE_FIELD), h('RecognitionWeather')];
        return out.some((x, i) => i > 0 && i !== 6 && x !== null) ? out : null;
    }
}
module.exports = { ParkDistance, IFACE, FIELDS, ACTIVE_IFACE, ACTIVE_FIELD, SIDE_FIELDS, gaps, weatherOf };
