'use strict';
// Traffic lights ahead from the public list (1.4.1): 공공데이터포털 전국신호등표준데이터, vehicle lights, built into
// traffic-lights-data.js by tools/traffic-lights/build.py (heads at one junction as one place), read with the car's
// position from the lead-car helper (as the speed cameras, speed-cams.js). For the HUD traffic light when the front
// camera sees none yet: a grey light with the distance ("Traffic light 180 m").
//
// The list has no direction a light faces: a place is taken when it lies ahead along the way the car is going, within
// SIDE_M to the side, NEAR_M at most; it is let go once passed (PASSED_M behind it) or off to the side. The list covers
// the areas whose authorities gave it (1.4.17: the whole list through the Open API, 78 653 rows, 22 344 places; Seoul and Jeju have few or none in it): where it has nothing, nothing
// shows. Nothing is written; positions are not kept.
const { local } = require('./speed-cams');
const SIDE_M = 20, LET_GO_SIDE_M = 35, PASSED_M = 15, NEAR_M = 300, HEAD_MIN_M = 10, FIX_STALE_MS = 4000, CELL = 0.01;
let table = null;
function load(data) {
    if (table && !data) return table;
    const d = data || require('./traffic-lights-data'), b = Buffer.from(d.b64, 'base64'), n = Math.floor(b.length / 8);
    const t = { n, date: d.date || null, lat: new Float64Array(n), lon: new Float64Array(n), cells: new Map() };
    for (let i = 0; i < n; i++) {
        t.lat[i] = b.readInt32LE(i * 8) / 1e6; t.lon[i] = b.readInt32LE(i * 8 + 4) / 1e6;
        const k = Math.floor(t.lat[i] / CELL) + '|' + Math.floor(t.lon[i] / CELL); let c = t.cells.get(k); if (!c) t.cells.set(k, c = []); c.push(i);
    }
    if (!data) table = t;
    return t;
}
const rad = Math.PI / 180;
class TrafficLights {
    constructor(data) { this.data = data || null; this.t = null; this.reset(); }
    reset() { this.fix = null; this.anchor = null; this.heading = null; this.near = null; this.lastAt = null; }
    table() { if (!this.t) this.t = load(this.data); return this.t; }
    /** A position from the helper: {lat, lon, at}. */
    position(p, now) {
        if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number' || p.valid === false) return;
        if (this.fix && this.fix.at === p.at) return;
        this.fix = { lat: p.lat, lon: p.lon, at: p.at, t: now };
        if (!this.anchor) { this.anchor = this.fix; return; }
        const [x, y] = local(this.anchor.lat, this.anchor.lon, p.lat, p.lon);
        if (Math.hypot(x, y) >= HEAD_MIN_M) { this.heading = (Math.atan2(x, y) / rad + 360) % 360; this.anchor = this.fix; }
    }
    /** The nearest light ahead: {m} or null. speed: km/h. */
    tick(now, speed) {
        const v = typeof speed === 'number' && speed >= 0 ? speed / 3.6 : 0;
        if (!this.fix || now - this.fix.t > FIX_STALE_MS || this.heading === null) { this.near = null; return null; }
        const ahead = v * Math.max(0, now - this.fix.t) / 1000, h = this.heading * rad, ux = Math.sin(h), uy = Math.cos(h);
        const t = this.table(), lat0 = this.fix.lat, lon0 = this.fix.lon;
        const along = (i) => { const [x, y] = local(lat0, lon0, t.lat[i], t.lon[i]); return [x * ux + y * uy - ahead, Math.abs(x * uy - y * ux)]; };
        if (this.near) { const [a, s] = along(this.near.i); if (a < -PASSED_M || s > LET_GO_SIDE_M || a > NEAR_M + 100) this.near = null; else this.near.m = Math.max(0, a); }
        if (!this.near) {
            const ci = Math.floor(lat0 / CELL), cj = Math.floor(lon0 / CELL); let best = null;
            for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
                const c = t.cells.get((ci + di) + '|' + (cj + dj)); if (!c) continue;
                for (const i of c) { const [a, s] = along(i); if (a > 0 && a <= NEAR_M && s <= SIDE_M && (!best || a < best.m)) best = { i, m: a }; }
            }
            this.near = best;
        }
        return this.near ? { m: Math.round(this.near.m) } : null;
    }
    status() { const t = this.t; return { places: t ? t.n : null, date: t ? t.date : null, heading: this.heading === null ? null : Math.round(this.heading), near: this.near ? Math.round(this.near.m) : null }; }
}
module.exports = { TrafficLights, load, NEAR_M, SIDE_M };
