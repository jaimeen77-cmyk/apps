'use strict';
// Ice warning and cold tyres on the HUD (1.6.8, the user), one badge, both off by default:
// - Ice warning (hudIce): the outside temperature (the car's own, as the stock cluster's snowflake) at or under
//   hudIceTemp (3 °C); it clears at 1 °C over it (the value steps by 0.5 °C), so it does not blink at the limit.
// - Cold tyres (hudIceCold): the mean of the TPMS temperatures (the air in the tyres) under hudIceColdTemp (15 °C);
//   once they are warm it stays away for the drive (until the engine has been off RESET_MS).
// Both at once: one badge of two lines. A change is taken once it has held HOLD_MS. Shown always, or ('10s') for SHOW_MS
// once a drive. Only the values the HUD already reads (outside, tyres), the picture drawn again only when it changes.
const D = require('./display-config');
const { ended } = require('./drive-start');
const DW = 270, DH = 96, HOLD_MS = 5000, SHOW_MS = 10000, RESET_MS = 300000, CLEAR_OVER = 1;
const BLUE = '#5ab8ff', AMBER = '#ffb020', CORNERS = ['FL', 'FR', 'RL', 'RR'];
const ok = (v) => typeof v === 'number' && isFinite(v);
/** The mean tyre temperature, whole °C, or null. */
function meanTyre(t) { if (!t) return null; const v = CORNERS.map((c) => t[c]).filter((x) => ok(x) && x > -50 && x < 150); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; }
class Flag {
    constructor() { this.on = false; this.cand = null; this.at = 0; }
    // want: true / false / null (no value: kept)
    step(want, now) { if (want === null || want === this.on) { this.cand = null; return this.on; }
        if (this.cand !== want) { this.cand = want; this.at = now; } else if (now - this.at >= HOLD_MS) { this.on = want; this.cand = null; }
        return this.on; }
}
class IceAlert {
    constructor() { this.ice = new Flag(); this.cold = new Flag(); this.coldDone = false; this.offSince = null; this.firstAt = null; this.outside = null; this.tyre = null; }
    /** { ice: °C or null, cold: °C or null, iceLimit, coldLimit } while either shows, else null. */
    tick(cfg, outside, tyres, engineOn, now, off) {
        if (!engineOn) { if (this.offSince === null) this.offSince = now; if (ended(off, this.offSince, now, RESET_MS)) { this.firstAt = null; this.coldDone = false; this.cold = new Flag(); } return null; }
        this.offSince = null;
        this.outside = ok(outside) ? outside : null; this.tyre = meanTyre(tyres);
        const lim = cfg.hudIceTemp || 3, cl = cfg.hudIceColdTemp || 15;
        const iceWant = cfg.hudIce !== 'on' || this.outside === null ? (cfg.hudIce !== 'on' ? false : null) : this.ice.on ? this.outside <= lim + CLEAR_OVER - 1e-6 : this.outside <= lim + 1e-6;
        const ice = this.ice.step(iceWant, now);
        let cold = false;
        if (cfg.hudIceCold === 'on' && !this.coldDone) {
            cold = this.cold.step(this.tyre === null ? null : this.tyre < cl, now);
            // warm and held: not again this drive
            if (!cold && this.tyre !== null && this.tyre >= cl && this.cold.cand === null) this.coldDone = true;
        }
        if (!ice && !cold) return null;
        if (this.firstAt === null) this.firstAt = now;
        if (cfg.hudIceShow === '10s' && now - this.firstAt >= SHOW_MS) return null;
        return { ice: ice && this.outside !== null ? Math.round(this.outside) : ice ? lim : null, cold: cold && this.tyre !== null ? this.tyre : cold ? cl : null, iceLimit: lim, coldLimit: cl };
    }
}
// the Position / size preview
const SAMPLE = { ice: 2, cold: 8, iceLimit: 3, coldLimit: 15, preview: true };
function key(v) { return v ? JSON.stringify([v.ice, v.cold, v.coldLimit, require('./strings').language()]) + require('./badge-box').key('danger') : ''; }
function flake(c, cx, cy, r, col, w) {
    for (let a = 0; a < 180; a += 60) { const t = a * Math.PI / 180, dx = Math.cos(t) * r, dy = Math.sin(t) * r; c.line(cx - dx, cy - dy, cx + dx, cy + dy, w, col);
        [-1, 1].forEach((sd) => { const bx = cx + sd * dx * 0.6, by = cy + sd * dy * 0.6; [-0.7, 0.7].forEach((o) => { const u = t + (sd < 0 ? Math.PI : 0) + o; c.line(bx, by, bx + Math.cos(u) * r * 0.32, by + Math.sin(u) * r * 0.32, w * 0.8, col); }); }); }
}
function tyre(c, cx, cy, r) {
    c.circle(cx, cy, r, '#3a3f47'); c.circle(cx, cy, r * 0.72, '#1a1206'); c.circle(cx, cy, r * 0.42, '#8a8f98');
    for (let a = 0; a < 360; a += 30) { const t = a * Math.PI / 180; c.line(cx + Math.cos(t) * r * 0.8, cy + Math.sin(t) * r * 0.8, cx + Math.cos(t) * r, cy + Math.sin(t) * r, Math.max(1, r / 15), '#1a1206'); }
}
/** The badge at w x h: the ice warning (blue), the cold tyres (amber) or both in two lines. */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), S = require('./strings'), tr = S.tr, ko = S.language() === 'ko';
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = (h - DH * s) / 2, bw = DW * s, bh = DH * s;
    const both = v.ice !== null && v.cold !== null, ice = v.ice !== null, col = ice ? BLUE : AMBER;
    if (require('./badge-box').on('danger')) { cv.roundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, both ? [10, 14, 20, 235] : ice ? [6, 16, 28, 235] : [24, 16, 6, 235]);
    cv.strokeRoundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, 2 * s, col); }
    if (both) {
        flake(cv, x + 30 * s, y + 28 * s, 17 * s, BLUE, 3 * s); tyre(cv, x + 30 * s, y + 70 * s, 17 * s);
        cv.text(tr('Ice warning'), x + 58 * s, y + 37 * s, 23 * s, BLUE, { literal: true, font: 'bold' });
        cv.text(v.ice + '°C', x + 262 * s, y + 37 * s, 22 * s, '#ffffff', { literal: true, font: 'bold', align: 'right' });
        cv.line(x + 56 * s, y + 49 * s, x + 258 * s, y + 49 * s, s, '#33404e');
        cv.text(tr('Cold tyres'), x + 58 * s, y + 79 * s, 23 * s, AMBER, { literal: true, font: 'bold' });
        cv.text(v.cold + '°C', x + 262 * s, y + 79 * s, 22 * s, '#ffffff', { literal: true, font: 'bold', align: 'right' });
    } else if (ice) {
        flake(cv, x + 44 * s, y + 48 * s, 30 * s, BLUE, 4 * s);
        cv.text(tr('Ice warning'), x + 86 * s, y + 32 * s, 24 * s, BLUE, { literal: true, font: 'bold' });
        cv.text(tr('Outside') + ' ' + v.ice + '°C', x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
        cv.text(tr('Bridges and shade'), x + 86 * s, y + 86 * s, 16 * s, '#9fc4e4', { literal: true });
    } else {
        tyre(cv, x + 44 * s, y + 48 * s, 30 * s);
        cv.text(tr('Cold tyres'), x + 86 * s, y + 32 * s, 24 * s, AMBER, { literal: true, font: 'bold' });
        cv.text(tr('Average') + ' ' + v.cold + '°C', x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
        cv.text(ko ? v.coldLimit + '°C 될 때까지 살살' : 'Go easy until ' + v.coldLimit + '°C', x + 86 * s, y + 86 * s, 16 * s, '#c9b48a', { literal: true });
    }
    return cv;
}
class IceOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // value: IceAlert.tick() or null; preview: the Position / size sample
    tick(value, cfg, preview) {
        const v = preview ? Object.assign({}, SAMPLE, { coldLimit: cfg.hudIceColdTemp || 15 }) : value;
        if (!v || (cfg.hudIce !== 'on' && cfg.hudIceCold !== 'on' && !preview) || cfg.hudIceHidden) { this.hide(); return false; }
        const g = D.iceRect(cfg), r = { x: g.x, y: g.y, w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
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
module.exports = { IceAlert, IceOverlay, drawSized, flake, tyre, BLUE, AMBER, key, meanTyre, SAMPLE, HOLD_MS, SHOW_MS, RESET_MS, CLEAR_OVER };
