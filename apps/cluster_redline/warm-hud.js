'use strict';
// Engine warm-up on the HUD (1.6.6, the user: a feature that adds no load): while the engine oil is under the warm
// temperature set (hudWarmOil, 70 / 80 / 90 °C, 80 as appsKOR's Warm-Up), a small badge (the oil temperature, a bar
// to the warm temperature and the rpm advised) and, with an rpm chosen (hudWarmRpm), the rev bar's red zone and the
// shift lights from that rpm (warmView). Off by default. The oil temperature is the one the readouts already read
// (aux-info.js, a slow source); the picture is drawn again only when a whole degree changes.
// Once warm it stays warm for the drive: a dip under the temperature does not bring it back; the engine off for
// RESET_MS starts a new drive.
// (1.7.2, the user) hudWarmShow '10s': the badge for SHOW_MS a drive, from when it first shows; the red zone stays until warm.
const D = require('./display-config');
const DW = 230, DH = 74, RESET_MS = 60000, SHOW_MS = 10000, BLUE = [61, 139, 255];
const hex = (c) => '#' + c.map((n) => ('0' + n.toString(16)).slice(-2)).join('');
class WarmUp {
    constructor() { this.warm = false; this.offSince = null; this.firstAt = null; }
    /** The badge shows now. */
    seen(now) { if (this.firstAt === null) this.firstAt = now; }
    /** { oil, target, rpm } while warming up, else null; done: true with it once the badge has had its 10 s. oil: °C or null; engineOn: the engine runs now. */
    tick(cfg, oil, engineOn, now) {
        if (!engineOn) { if (this.offSince === null) this.offSince = now; else if (now - this.offSince >= RESET_MS) { this.warm = false; this.firstAt = null; } return null; }
        this.offSince = null;
        if (cfg.hudWarm !== 'on' || typeof oil !== 'number' || !isFinite(oil)) return null;
        const target = cfg.hudWarmOil || 80;
        if (oil >= target) this.warm = true;
        if (this.warm) return null; const v = { oil: Math.round(oil), target, rpm: cfg.hudWarmRpm || 0 };
        if (cfg.hudWarmShow === '10s' && this.firstAt !== null && now - this.firstAt >= SHOW_MS) v.done = true;
        return v;
    }
}
// the settings with the red zone and the shift point at the rpm advised (no higher than they are), the same object
// while nothing changes (the screens' caches follow the config object)
let memo = null;
function warmView(cfg, w) {
    const rpm = w && w.rpm > 0 ? w.rpm : 0;
    if (!rpm || rpm >= cfg.redlineRpm && rpm >= cfg.shiftRpm) return cfg;
    if (memo && memo.cfg === cfg && memo.rpm === rpm) return memo.out;
    const out = Object.assign({}, cfg, { shiftCap: rpm, shiftRpm: Math.min(cfg.shiftRpm, rpm), redlineRpm: Math.min(cfg.redlineRpm, rpm) });
    memo = { cfg, rpm, out };
    return out;
}
// the Position / size preview
const SAMPLE = { oil: 42, target: 80, rpm: 3500, preview: true };
function key(v) { return v ? JSON.stringify([v.oil, v.target, v.rpm, require('./strings').language()]) + require('./badge-box').key() : ''; }
/** The badge at w x h: a thermometer, "Warming up", the oil temperature, a bar to the warm temperature, the rpm. */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), tr = require('./strings').tr;
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = (h - DH * s) / 2, bw = DW * s, bh = DH * s;
    if (require('./badge-box').on()) { cv.roundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, [11, 18, 32, 230]);
    cv.strokeRoundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, 2 * s, BLUE.concat([255])); }
    // the thermometer
    cv.roundRect(x + 16 * s, y + 12 * s, 12 * s, 36 * s, 6 * s, BLUE.concat([255]));
    cv.circle(x + 22 * s, y + 52 * s, 10 * s, BLUE.concat([255]));
    cv.text(tr('Warming up'), x + 44 * s, y + 30 * s, 22 * s, '#8fc2ff', { literal: true, font: 'bold' });
    cv.text(v.oil + '°', x + bw - 14 * s, y + 30 * s, 26 * s, '#ffffff', { literal: true, font: 'bold', align: 'right' });
    const bx = x + 44 * s, bwid = bw - 58 * s, by = y + 42 * s, f = Math.max(0, Math.min(1, (v.oil - 20) / Math.max(1, v.target - 20)));
    cv.roundRect(bx, by, bwid, 8 * s, 4 * s, [29, 42, 61, 255]);
    if (f > 0) cv.roundRect(bx, by, Math.max(8 * s, bwid * f), 8 * s, 4 * s, BLUE.concat([255]));
    cv.text(v.rpm > 0 ? '~' + v.rpm + ' rpm ' + tr('advised') : tr('warm at') + ' ' + v.target + '°', bx, y + 68 * s, 16 * s, '#a8b6c8', { literal: true });
    return cv;
}
class WarmOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // value: WarmUp.tick() or null; preview: the Position / size sample
    tick(value, cfg, preview) {
        const v = preview ? SAMPLE : value;
        if (!v || v.done || (cfg.hudWarm !== 'on' && !preview) || cfg.hudWarmHidden) { this.hide(); return false; }
        const g = D.warmRect(cfg), r = { x: g.x, y: g.y, w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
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
module.exports = { WarmUp, WarmOverlay, warmView, drawSized, key, SAMPLE, DW, DH, RESET_MS, SHOW_MS };
