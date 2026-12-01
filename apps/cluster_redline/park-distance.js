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
module.exports = { ParkDistance, IFACE, FIELDS, ACTIVE_IFACE, ACTIVE_FIELD, SIDE_FIELDS };
