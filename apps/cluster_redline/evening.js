'use strict';
// (1.6.29, the user) Evening mode: Basic settings -> Evening mode: Off (default) / B / RB / GB. From 40 min before
// sunset the bright parts of the HUD and the cluster get some blue (B), red and blue (RB) or green and blue (GB) added,
// in proportion to their own brightness (black stays black, so see-through on the HUD), half as much at sunset and in
// full at night. Red (the red zone, red warnings) is left as it is.
//   day      until 40 min before sunset            nothing added
//   sunset   40 min before sunset to 30 min after   half
//   night    30 min after sunset to sunrise         in full
// Each change goes over 10 minutes. The sun's times come from the date and the car's position when the helper already
// gives it (nothing is read for this), else Seoul's (a few minutes apart across Korea). Worked out once a minute; the
// pixels are changed only as they are sent (controller.js: the changed parts; music-overlay / greeting-overlay: their
// picture), and a new level sends each picture once again.
const MODES = { b: [0, 0, 0.6], rb: [0.5, 0, 0.6], gb: [0, 0.5, 0.6] };
const SEOUL = { lat: 37.5665, lon: 126.978 };
const MIN = 60000, DAY = 86400000, BEFORE = 40 * MIN, AFTER = 30 * MIN, RAMP = 10 * MIN;
const rad = Math.PI / 180;
/** Sunrise and sunset (ms) of the solar day that holds `ms` at that longitude, or null (no sunrise / sunset). */
function sunTimes(ms, lat, lon) {
    const J = ms / DAY + 2440587.5, n = Math.round(J - 2451545.0 - 0.0009 + lon / 360);
    const Js = n + 0.0009 - lon / 360, M = (357.5291 + 0.98560028 * Js) % 360;
    const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
    const L = (M + C + 180 + 102.9372) % 360;
    const transit = 2451545.0 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
    const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
    const cosw = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
    if (!(cosw > -1 && cosw < 1)) return null;
    const w = Math.acos(cosw) / rad / 360, ofJ = (j) => (j - 2440587.5) * DAY;
    return { rise: ofJ(transit - w), set: ofJ(transit + w) };
}
/** 0 (day) .. 0.5 (sunset) .. 1 (night) at `ms`. */
function levelAt(ms, lat, lon) {
    const steps = [];
    for (let k = -1; k <= 1; k++) {
        const t = sunTimes(ms + k * DAY, lat, lon); if (!t) continue;
        steps.push([t.set - BEFORE, 0, 0.5], [t.set + AFTER, 0.5, 1], [t.rise, 1, 0]);
    }
    let last = null;
    steps.forEach((s) => { if (s[0] <= ms && (!last || s[0] > last[0])) last = s; });
    if (!last) return 0;
    const f = Math.min(1, (ms - last[0]) / RAMP);
    return last[1] + (last[2] - last[1]) * f;
}
let state = { key: '', add: null }, place = null, minute = null, modeNow = 'off';
/** The car's position when one comes (degrees; in or near Korea only). */
function position(lat, lon) { if (typeof lat === 'number' && typeof lon === 'number' && lat > 30 && lat < 45 && lon > 120 && lon < 135) place = { lat, lon }; }
/** Once a tick: the mode and the time; the level is worked out again only when the minute or the mode changes. */
function update(now, mode) {
    const m = MODES[mode] ? mode : 'off', min = Math.floor(now / MIN);
    if (m === modeNow && min === minute) return state;
    modeNow = m; minute = min;
    if (m === 'off') { state = { key: '', add: null }; return state; }
    const p = place || SEOUL, level = Math.round(levelAt(now, p.lat, p.lon) * 20) / 20;
    state = level > 0 ? { key: m + ':' + level, add: MODES[m].map((v) => v * level), level } : { key: '', add: null, level: 0 };
    return state;
}
function current() { return state; }
function reset() { state = { key: '', add: null }; place = null; minute = null; modeNow = 'off'; }
/**
 * A copy of RGBA pixels with `add` ([r, g, b], 0..1 of the pixel's own brightness) added; red pixels and black as they
 * are. Returns the same buffer when there is nothing to add.
 */
function tint(src, add) {
    if (!add || !(add[0] || add[1] || add[2])) return src;
    const ar = Math.round(add[0] * 256), ag = Math.round(add[1] * 256), ab = Math.round(add[2] * 256);
    const out = Buffer.allocUnsafe(src.length);
    for (let i = 0; i < src.length; i += 4) {
        const r = src[i], g = src[i + 1], b = src[i + 2];
        out[i + 3] = src[i + 3];
        const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
        let keep = mx === 0;
        if (!keep && r === mx) { const mn = g < b ? g : b, d = r - mn; if (d * 10 > mx * 4) { const h = (g - b) * 60 / d; keep = h < 15 && h > -20; } }
        if (keep) { out[i] = r; out[i + 1] = g; out[i + 2] = b; continue; }
        const nr = r + ((ar * mx) >> 8), ng = g + ((ag * mx) >> 8), nb = b + ((ab * mx) >> 8);
        out[i] = nr > 255 ? 255 : nr; out[i + 1] = ng > 255 ? 255 : ng; out[i + 2] = nb > 255 ? 255 : nb;
    }
    return out;
}
module.exports = { MODES, SEOUL, sunTimes, levelAt, position, update, current, reset, tint };
