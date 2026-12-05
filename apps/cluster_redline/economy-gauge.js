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
const SAMPLE = { pedal: 38, recup: false };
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
module.exports = { ecoOf, pedalOf, recupOf, SAMPLE, PEDAL_STALE_MS };
