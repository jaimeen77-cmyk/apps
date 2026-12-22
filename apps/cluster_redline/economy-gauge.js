'use strict';
// (1.5.44, the user: the BMW fuel economy gauge as a HUD layout) The Pedal gauge's values from the lead-car helper's probe
// (root; the car gives the app neither). The user's car sends no km/L (economy.log, 2026-12-05: ResetLogic, bcDataAll and
// ConsumptionHistory2 all zeros), so the gauge shows the accelerator pedal and lights its charging segment while the car
// recuperates.
//  - AngleAcceleratorPedal (de.bmw.powertrain.AcceleratorPedal, 8 bytes): CRC, alive, then actualValueAngleAcceleratorPedal
//    (12 bits) with its qualifier (4 bits) little-endian; 0 at rest, 0x75f (47 %) the most seen: 0.025 % a step. The
//    first value after the start is ffff.. (invalid). Sent many times a second, so a value older than PEDAL_STALE_MS is none.
//  - statusPowerRelativRecuperation (Efficiencytainment, 1 byte, 4 bits used, 15 unfilled): 0a with the foot off, 00 on the
//    accelerator. Sent on a change only, so its last value holds while the helper reads.
const PEDAL_STALE_MS = 3000, STEP = 0.025;
const SAMPLE = { pedal: 38, recup: false, kml: 18.3, avg: 10.8 };
// (1.5.46, Fuel economy gauge; the user's economy.log 2026-12-05 with helper 0.13.17)
//  - statusInjectionVolume (CDS2, 3 bytes, about once a second as root only): injectionVolumeFuelEngine UInt16 big-endian, a
//    counter of injected fuel that wraps at 65536 (about 320 a second idling, 2,400 at 35 % pedal), then the oil temperature.
//    Taken as µl as the Live Data app does: l/h = counts a second x 0.0036. km/L = km/h / (l/h).
//  - statusBordcomputerAverage (KombiIF, 10 bytes): speedAverage1BC1, consumptionAverage1BC1, speedAverage2BC2,
//    consumptionAverage2BC2 (UInt16 each), the speed unit, the consumption unit (4 km/L, 1 l/100 km): 35 = 3.5 km/L, as the
//    user's cluster showed.
// (1.5.88, the user: the gauge lagged) the rate over the last 1.2 s (was 2.5 s): the counter comes once a second, so
// mostly its last two readings
const UL_TO_LPH = 0.0036, FLOW_STALE_MS = 3000, FLOW_SPAN_MS = 1200, STAND_KMH = 3, CUT_LPH = 0.3, KML_MAX = 99.9;
/** The injection counter from the helper's bytes, or null. */
function counterOf(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]{4}/i.test(hex)) return null;
    const v = parseInt(hex.slice(0, 4), 16); return v === 0xffff ? null : v;
}
/** The trip average in km/L from the cluster's bytes, or null. */
function averageOf(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]{20}/i.test(hex)) return null;
    const raw = parseInt(hex.slice(4, 8), 16), unit = parseInt(hex.slice(18, 20), 16);
    if (raw <= 0 || raw >= 4095) return null; const n = raw * 0.1;
    return unit === 4 ? n : unit === 1 ? 100 / n : unit === 2 ? n * 0.3540061899 : unit === 3 ? n * 0.425143707 : null;
}
/** The live km/L from the injection counter and the speed: feed it the helper's probe each frame. */
class Fuel {
    constructor() { this.samples = []; this.lastN = null; }
    /** {kml, cut, stand} now (the helper's clock) at speed (km/h, or null), or null without a fresh rate. */
    read(probe, now, speed, running) {
        const v = probe && probe.values && probe.values.statusInjectionVolume;
        if (v && v.n !== this.lastN && typeof v.at === 'number') {
            this.lastN = v.n; const c = counterOf(v.hex);
            if (c !== null) { const last = this.samples[this.samples.length - 1]; if (!last || v.at > last.at) this.samples.push({ at: v.at, c }); }
        }
        while (this.samples.length > 2 && this.samples[1].at <= now - FLOW_SPAN_MS) this.samples.shift();
        const s = this.samples, a = s[0], b = s[s.length - 1];
        if (!b || now - b.at > FLOW_STALE_MS || s.length < 2 || b.at - a.at < 900) return null;
        let n = 0; for (let i = 1; i < s.length; i++) n += (s[i].c - s[i - 1].c + 65536) % 65536;
        const lph = n / ((b.at - a.at) / 1000) * UL_TO_LPH;
        // (1.5.48, the user: a full gauge when the engine is off, by the key or by auto start-stop) no fuel used: as the fuel cut
        if (running === false) return { kml: KML_MAX, cut: true, stand: false, lph };
        if (typeof speed !== 'number' || !isFinite(speed) || speed < STAND_KMH) return { kml: null, cut: false, stand: true, lph };
        if (lph < CUT_LPH) return { kml: KML_MAX, cut: true, stand: false, lph };
        return { kml: Math.min(KML_MAX, speed / lph), cut: false, stand: false, lph };
    }
}
/** The Fuel economy gauge's values: the Pedal gauge's (ecoOf) with the live km/L and the trip average, or null. */
function fuelOf(probe, now, speed, fuel, running) {
    if (!probe) return null;
    const e = ecoOf(probe, now), f = fuel ? fuel.read(probe, now, speed, running) : null, av = probe && probe.values && probe.values.statusBordcomputerAverage;
    const avg = av ? averageOf(av.hex) : null;
    if (!e && !f && avg === null) return null;
    return Object.assign({ pedal: null, recup: false }, e || {}, { kml: f ? f.kml : null, cut: !!(f && f.cut) || running === false, stand: !!(f && f.stand) && running !== false, avg });
}
/** The pedal in % (0-100, one decimal) from the helper's bytes, or null. */
function pedalOf(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]{8,}$/i.test(hex)) return null;
    const w = parseInt(hex.slice(6, 8) + hex.slice(4, 6), 16), v = w & 0xfff;
    if (v === 0xfff || (w >> 12) === 0xf) return null;
    return Math.min(100, Math.round(v * STEP * 10) / 10);
}
/** Whether the car recuperates now, from statusPowerRelativRecuperation's byte, or null. */
function recupOf(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]{2}/i.test(hex)) return null;
    const v = parseInt(hex.slice(0, 2), 16) & 0x0f; return v === 0x0f ? null : v > 0;
}
/** {pedal, recup} for the layout from the helper's probe ({values: {field: {hex, at}}}) at now (ms, the helper's clock), or null. */
function ecoOf(probe, now) {
    const v = probe && probe.values; if (!v) return null;
    const p = v.AngleAcceleratorPedal, r = v.statusPowerRelativRecuperation;
    const pedal = p && typeof p.at === 'number' && now - p.at <= PEDAL_STALE_MS ? pedalOf(p.hex) : null, recup = r ? recupOf(r.hex) : null;
    if (pedal === null && recup === null) return null;
    return { pedal, recup: !!recup };
}
// (1.5.98, the user; probe-9) the live km/L shown at most this often (worker.js holds it between)
const KML_EVERY_MS = 500;
// (1.6.53, the user: not smooth) The car sends the injected fuel once a second, so the bar jumped once or twice a second. It
// now glides to each new value: at most 10 steps a second, each a share of the way left (300 ms), and rests (no repaint)
// once it is there. The number keeps its pace. Standing: empty; no value: none, and the next one shows at once.
const BAR_STEP_MS = 90, BAR_TAU_MS = 300, BAR_GRAIN = 0.5, BAR_MAX = 60;
class BarGlide {
    constructor() { this.pos = null; this.at = 0; }
    /** Where the bar is now (0-60, in steps of 0.5), from an eco value ({kml, cut, stand}) or null. */
    step(e, now) {
        const to = !e ? null : e.stand ? 0 : e.cut ? BAR_MAX : typeof e.kml === 'number' ? Math.max(0, Math.min(BAR_MAX, e.kml)) : null;
        if (to === null || this.pos === null || e.stand) { this.pos = to; this.at = now; }
        else if (this.pos === to) this.at = now;
        else if (now - this.at >= BAR_STEP_MS || now < this.at) {
            const dt = Math.max(0, Math.min(1000, now - this.at)); this.at = now;
            this.pos += (to - this.pos) * (1 - Math.exp(-dt / BAR_TAU_MS)); if (Math.abs(to - this.pos) < BAR_GRAIN) this.pos = to;
        }
        return this.pos === null ? null : Math.round(this.pos / BAR_GRAIN) * BAR_GRAIN;
    }
}
module.exports = { KML_EVERY_MS, BarGlide, ecoOf, pedalOf, recupOf, SAMPLE, PEDAL_STALE_MS, Fuel, fuelOf, counterOf, averageOf, UL_TO_LPH };
