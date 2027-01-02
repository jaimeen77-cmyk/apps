'use strict';
// Tyre pressure alert on the HUD (1.6.7, the user): a tyre under the pressure set (hudTpmsLow, in psi / bar / kPa as
// chosen: hudTpmsUnit, psi by default, 34 psi) brings a badge: the car from above with the low tyres in red, the
// lowest one's place and pressure and the limit. Off by default. The pressures are the TPMS values the Tyres & trip
// layout already reads (aux-info.js: in bar, whatever unit the car is set to; polled slowly); a change of the low tyres is taken once it has held
// HOLD_MS (a value at the limit going up and down a step); the picture is drawn again only when what it shows changes.
// Shown always while low, or ('10s') for SHOW_MS once a drive; the engine off RESET_MS starts a new drive.
const D = require('./display-config');
const { ended } = require('./drive-start');
const DW = 270, DH = 96, HOLD_MS = 5000, SHOW_MS = 10000, RESET_MS = 300000, AMBER = [255, 176, 32], RED = [255, 59, 59], GREY = [91, 100, 112];
const CORNERS = ['FL', 'FR', 'RL', 'RR'], NAMES = { FL: 'Front left', FR: 'Front right', RL: 'Rear left', RR: 'Rear right' };
const BAR = { psi: 14.5038, bar: 1, kpa: 100 };
const hex = (c) => '#' + c.map((n) => ('0' + n.toString(16)).slice(-2)).join('');
/** A pressure in bar shown in the unit: psi and kPa whole, bar to 0.1. */
function shown(bar, unit) { const v = bar * (BAR[unit] || BAR.psi); return unit === 'bar' ? v.toFixed(1) : String(Math.round(v)); }
const unitName = (u) => u === 'bar' ? 'bar' : u === 'kpa' ? 'kPa' : 'psi';
/** The limit in bar. */
const limitBar = (cfg) => (cfg.hudTpmsLow || 34) / (BAR[cfg.hudTpmsUnit] || BAR.psi);
class TpmsAlert {
    constructor() { this.low = []; this.cand = null; this.candAt = 0; this.offSince = null; this.firstAt = null; this.last = null; }
    /** { low: ['FL', ...], tyre, bar, unit, limit } while a tyre is low (and shown), else null. pressures: { FL: bar, ... } or null. */
    tick(cfg, pressures, engineOn, now, off) {
        if (!engineOn) { if (this.offSince === null) this.offSince = now; if (ended(off, this.offSince, now, RESET_MS)) { this.firstAt = null; } return null; }
        this.offSince = null;
        if (cfg.hudTpms !== 'on' || !pressures) return null;
        const lim = limitBar(cfg), p = {};
        CORNERS.forEach((c) => { const v = pressures[c]; if (typeof v === 'number' && isFinite(v) && v > 0.5) p[c] = v; });
        const now_low = CORNERS.filter((c) => p[c] !== undefined && p[c] < lim - 1e-6), key = now_low.join(',');
        if (key !== this.low.join(',')) { if (this.cand !== key) { this.cand = key; this.candAt = now; } else if (now - this.candAt >= HOLD_MS) { this.low = now_low; this.cand = null; } }
        else this.cand = null;
        if (!this.low.length) return null;
        // a change not yet held: what was shown stays as it was
        if (this.cand !== null && this.last) return cfg.hudTpmsShow === '10s' && now - this.firstAt >= SHOW_MS ? null : this.last;
        if (this.firstAt === null) this.firstAt = now;
        if (cfg.hudTpmsShow === '10s' && now - this.firstAt >= SHOW_MS) return null;
        const low = this.low.filter((c) => p[c] !== undefined);
        if (!low.length) return null;
        const tyre = low.reduce((a, c) => p[c] < p[a] ? c : a, low[0]);
        return (this.last = { low, tyre, bar: Math.round(p[tyre] * 100) / 100, unit: cfg.hudTpmsUnit || 'psi', limit: cfg.hudTpmsLow || 34 });
    }
}
// the Position / size preview
const SAMPLE = { low: ['FL'], tyre: 'FL', bar: 2.1, unit: 'psi', limit: 34, preview: true };
function key(v) { return v ? JSON.stringify([v.low, v.tyre, shown(v.bar, v.unit), v.unit, v.limit, require('./strings').language()]) + require('./badge-box').key('danger') : ''; }
/** The car from above at k of 120 x 150, its low tyres red; its wheels by the body's sides at the axles. */
function car(cv, cx, cy, k, low) {
    cv.blit(require('./door-alert').drawSized([], Math.round(120 * k), Math.round(150 * k)), Math.round(cx), Math.round(cy));
    const WHEEL = { FL: [28, 40], FR: [92, 40], RL: [28, 108], RR: [92, 108] };
    CORNERS.forEach((c) => { const [wx, wy] = WHEEL[c]; cv.roundRect(cx + (wx - 4) * k, cy + (wy - 12) * k, 8 * k, 24 * k, 2 * k, (low.includes(c) ? RED : GREY).concat([255])); });
}
/** The badge at w x h: the car from above (door-alert.js's), its low tyres red; "Pressure low", the tyre, the limit. */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), tr = require('./strings').tr;
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = (h - DH * s) / 2, bw = DW * s, bh = DH * s;
    if (require('./badge-box').on('danger')) { cv.roundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, [24, 16, 6, 235]);
    cv.strokeRoundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, 2 * s, AMBER.concat([255])); }
    car(cv, x + 12 * s, y + 11 * s, 0.5 * s, v.low);
    cv.text(tr('Pressure low'), x + 86 * s, y + 32 * s, 24 * s, hex(AMBER), { literal: true, font: 'bold' });
    cv.text(tr(NAMES[v.tyre]) + ' ' + shown(v.bar, v.unit) + ' ' + unitName(v.unit), x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr('under') + ' ' + v.limit + ' ' + unitName(v.unit), x + 86 * s, y + 86 * s, 16 * s, '#c9b48a', { literal: true });
    return cv;
}
class TpmsOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // value: TpmsAlert.tick() or null; preview: the Position / size sample
    tick(value, cfg, preview) {
        const v = preview ? Object.assign({}, SAMPLE, { unit: cfg.hudTpmsUnit || 'psi', limit: cfg.hudTpmsLow || 34 }) : value;
        if (!v || (cfg.hudTpms !== 'on' && !preview) || cfg.hudTpmsHidden) { this.hide(); return false; }
        const g = D.tpmsRect(cfg), r = { x: g.x, y: g.y, w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        const k = key(v) + '|' + r.w + 'x' + r.h;
        if (l.key !== k) { const im = drawSized(v, r.w, r.h); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = k; }
        if (l.x !== g.x || l.y !== g.y || l.dw !== g.w || l.dh !== g.h) { this.client.set(l.ref, { x: g.x, y: g.y, w: g.w, h: g.h }); l.x = g.x; l.y = g.y; l.dw = g.w; l.dh = g.h; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { TpmsAlert, TpmsOverlay, drawSized, car, key, shown, unitName, limitBar, SAMPLE, BAR, NAMES, HOLD_MS, SHOW_MS, RESET_MS };
