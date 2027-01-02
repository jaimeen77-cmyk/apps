'use strict';
// Engine warm-up on the HUD (1.6.6, the user: a feature that adds no load): while the engine oil is under the warm
// temperature set (hudWarmOil, 70 / 80 / 90 °C, 80 as appsKOR's Warm-Up), a small badge (the oil temperature, a bar
// to the warm temperature and the rpm advised) and, with an rpm chosen (hudWarmRpm), the rev bar's red zone and the
// shift lights from that rpm (warmView). Off by default. The oil temperature is the one the readouts already read
// (aux-info.js, a slow source); the picture is drawn again only when a whole degree changes.
// Once warm it stays warm for the drive: a dip under the temperature does not bring it back; the engine off for
// RESET_MS starts a new drive.
// (1.7.2, the user) hudWarmShow '10s': the badge for SHOW_MS a drive, from when it first shows; the red zone stays until warm.
// (1.7.11, the user) the badge is one of the danger alerts (danger-hud.js): in their place, size and look, in turn with them.
const { ended } = require('./drive-start');
const DW = 270, DH = 96, RESET_MS = 300000, SHOW_MS = 10000, BLUE = [61, 139, 255];
const hex = (c) => '#' + c.map((n) => ('0' + n.toString(16)).slice(-2)).join('');
class WarmUp {
    constructor() { this.warm = false; this.offSince = null; this.firstAt = null; }
    /** The badge shows now. */
    seen(now) { if (this.firstAt === null) this.firstAt = now; }
    /** { oil, target, rpm } while warming up, else null; done: true with it once the badge has had its 10 s. oil: °C or null; engineOn: the engine runs now. */
    tick(cfg, oil, engineOn, now, off) {
        if (!engineOn) { if (this.offSince === null) this.offSince = now; if (ended(off, this.offSince, now, RESET_MS)) { this.warm = false; this.firstAt = null; } return null; }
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
function key(v) { return v ? JSON.stringify([v.oil, v.target, v.rpm, require('./strings').language()]) + require('./badge-box').key('danger') : ''; }
/** The badge at w x h: a thermometer, "Warming up", the oil temperature with a bar to the warm temperature, the rpm. */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), tr = require('./strings').tr, lit = { literal: true, font: 'bold' };
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = (h - DH * s) / 2, blue = BLUE.concat([255]);
    if (require('./badge-box').on('danger')) { cv.roundRect(x + s, y + s, DW * s - 2 * s, DH * s - 2 * s, 10 * s, [11, 18, 32, 235]); cv.strokeRoundRect(x + s, y + s, DW * s - 2 * s, DH * s - 2 * s, 10 * s, 2 * s, blue); }
    cv.roundRect(x + 36 * s, y + 16 * s, 16 * s, 46 * s, 8 * s, blue); cv.circle(x + 44 * s, y + 66 * s, 14 * s, blue);
    const X = x + 86 * s, oil = tr('Oil') + ' ' + v.oil + '°', bx = X + cv.textWidth(oil, 22 * s, lit) + 12 * s, bw = x + 256 * s - bx, f = Math.max(0, Math.min(1, (v.oil - 20) / Math.max(1, v.target - 20)));
    cv.text(tr('Engine warming up'), X, y + 32 * s, 22 * s, '#8fc2ff', lit); cv.text(oil, X, y + 62 * s, 22 * s, '#ffffff', lit);
    cv.roundRect(bx, y + 51 * s, bw, 8 * s, 4 * s, [29, 42, 61, 255]); if (f > 0) cv.roundRect(bx, y + 51 * s, Math.max(8 * s, bw * f), 8 * s, 4 * s, blue);
    cv.text(v.rpm > 0 ? '~' + v.rpm + ' rpm ' + tr('advised') : tr('warm at') + ' ' + v.target + '°', X, y + 86 * s, 16 * s, '#a8b6c8', { literal: true });
    return cv;
}
module.exports = { WarmUp, warmView, drawSized, key, SAMPLE, DW, DH, RESET_MS, SHOW_MS };
