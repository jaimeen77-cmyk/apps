'use strict';
// The car's own weather recognition (1.4.28, the user: weather on the HUD from what the head unit has): the field
// RecognitionWeather of de.bmw.environmentalmodel.environmentalconditions.Weather (0xd028), found in the car's service
// list (QR log collection → services.txt, 2026-12-01). What it carries is not known yet, so for now it is only read and
// shown as received (QR log collection, and each frame of the warning recording): every value seen, with how often, to
// tell dry from rain, snow or fog once the user has driven in them.
const RAW_MAX = 200, KEEP = 8;
class WeatherRecognition {
    constructor() { this.received = 0; this.raw = null; this.at = null; this.values = {}; }
    sample(value, now) {
        this.received++; this.at = now;
        let s; try { s = JSON.stringify(value); } catch (e) { s = String(value); }
        if (typeof s !== 'string') s = String(s);
        if (s.length > RAW_MAX) s = s.slice(0, RAW_MAX) + '…';
        this.raw = s;
        if (this.values[s] !== undefined || Object.keys(this.values).length < KEEP) this.values[s] = (this.values[s] || 0) + 1;
    }
    status() { return { received: this.received, raw: this.raw, values: Object.assign({}, this.values) }; }
}
module.exports = { WeatherRecognition, IFACE: 'de.bmw.environmentalmodel.environmentalconditions.Weather', FIELD: 'RecognitionWeather' };
