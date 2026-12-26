'use strict';
// Danger alerts on the HUD (1.6.8, the user): the tyre pressure (tpms-hud.js), the ice warning (ice-hud.js), the rest and
// the low battery (here) share one place, Basic → Alerts → Danger alerts → Position / size. More than one at once: they
// take turns every TURN_MS, dots in the corner saying which; the picture is drawn again only when what shows changes.
// - Rest (hudRest, off by default): the time since the engine started, a stop of REST_GAP_MS or more starting it again;
//   at hudRestHours (2 h) a badge for SHOW_MS, again every REPEAT_MS while driving on ('30m') or only once ('once').
// - Low battery (hudBattery, off by default): the car's battery charge (Live Data's, the readouts' Battery charge) read
//   once within CHECK_MS of the engine starting; under hudBatteryLow (60 %) a badge for SHOW_MS.
const D = require('./display-config');
const DW = 270, DH = 96, TURN_MS = 2000, SHOW_MS = 10000, REST_GAP_MS = 15 * 60000, REPEAT_MS = 30 * 60000, CHECK_MS = 60000, START_GAP_MS = 60000;
const SAMPLE_ROAD = { kind: 'vru', type: 0, x: 12, y: -1.4, level: 'red', label: 'Pedestrian' };
const TEAL = '#3fd0c0', RED = '#ff6b4a';
class RestAlert {
    constructor() { this.startAt = null; this.offSince = null; this.firedFor = null; this.nextAt = null; this.showUntil = null; }
    /** { kind: 'rest', mins } while shown, else null. */
    tick(cfg, engineOn, now) {
        if (!engineOn) { if (this.offSince === null) this.offSince = now; return null; }
        if (this.startAt === null || this.offSince !== null && now - this.offSince >= REST_GAP_MS) { this.startAt = now; this.firedFor = null; this.nextAt = null; this.showUntil = null; }
        this.offSince = null;
        if (cfg.hudRest !== 'on') return null;
        // the first at the hours set (again if they are changed), then every REPEAT_MS unless 'once'
        const due = this.startAt + (cfg.hudRestHours || 2) * 3600000;
        if (this.firedFor !== due) { if (now >= due) { this.firedFor = due; this.showUntil = now + SHOW_MS; this.nextAt = now + REPEAT_MS; } }
        else if (cfg.hudRestRepeat !== 'once' && now >= this.nextAt) { this.showUntil = now + SHOW_MS; this.nextAt = now + REPEAT_MS; }
        if (this.showUntil !== null && now < this.showUntil) return { kind: 'rest', mins: Math.floor((now - this.startAt) / 60000) };
        return null;
    }
    /** The driving time so far (ms) or null. */
    driven(now) { return this.startAt === null ? null : now - this.startAt; }
}
class BatteryAlert {
    constructor() { this.onAt = null; this.offSince = null; this.done = false; this.showUntil = null; this.value = null; this.pct = null; }
    /** { kind: 'battery', pct, limit } while shown, else null. charge: % or null. */
    tick(cfg, charge, engineOn, now) {
        if (typeof charge === 'number' && isFinite(charge)) this.value = charge;
        if (!engineOn) { if (this.offSince === null) this.offSince = now; return null; }
        if (this.onAt === null || this.offSince !== null && now - this.offSince >= START_GAP_MS) { this.onAt = now; this.done = false; this.showUntil = null; }
        this.offSince = null;
        if (cfg.hudBattery !== 'on') return null;
        if (!this.done && now - this.onAt <= CHECK_MS && typeof charge === 'number' && isFinite(charge) && charge > 0) {
            this.done = true; this.pct = Math.round(charge);
            if (charge < (cfg.hudBatteryLow || 60)) this.showUntil = now + SHOW_MS;
        }
        if (this.showUntil !== null && now < this.showUntil) return { kind: 'battery', pct: this.pct, limit: cfg.hudBatteryLow || 60 };
        return null;
    }
}
// the Position / size preview
const SAMPLE_REST = { kind: 'rest', mins: 120 }, SAMPLE_BATTERY = { kind: 'battery', pct: 58, limit: 60 };
function badge(cv, x, y, s, col, fill) { if (!require('./badge-box').on()) return; cv.roundRect(x + s, y + s, DW * s - 2 * s, DH * s - 2 * s, 10 * s, fill); cv.strokeRoundRect(x + s, y + s, DW * s - 2 * s, DH * s - 2 * s, 10 * s, 2 * s, col); }
function frame(w, h) { const { Canvas } = require('./kit/canvas'), cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]); const s = Math.min(w / DW, h / DH); return { cv, s, x: (w - DW * s) / 2, y: (h - DH * s) / 2 }; }
const hm = (mins) => Math.floor(mins / 60) + ':' + ('0' + (mins % 60)).slice(-2);
/** The rest badge: a cup, "Take a break", the driving time. */
function drawRest(v, w, h) {
    const { cv, s, x, y } = frame(w, h), S = require('./strings'), tr = S.tr, ko = S.language() === 'ko', cx = x + 44 * s, cy = y + 50 * s;
    badge(cv, x, y, s, TEAL, [6, 24, 22, 235]);
    cv.roundRect(cx - 22 * s, cy - 12 * s, 34 * s, 30 * s, 6 * s, TEAL); cv.roundRect(cx - 17 * s, cy - 7 * s, 24 * s, 20 * s, 4 * s, [6, 24, 22, 255]);
    cv.strokeRoundRect(cx + 10 * s, cy - 6 * s, 12 * s, 16 * s, 6 * s, 4 * s, TEAL); cv.fillRect(cx - 28 * s, cy + 20 * s, 46 * s, 4 * s, TEAL);
    [-12, -3, 6].forEach((dx) => cv.line(cx + dx * s, cy - 28 * s, cx + (dx + 3) * s, cy - 18 * s, 3 * s, TEAL));
    cv.text(tr('Take a break'), x + 86 * s, y + 32 * s, 24 * s, TEAL, { literal: true, font: 'bold' });
    cv.text(ko ? hm(v.mins) + ' 연속 운전' : hm(v.mins) + ' driving', x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr('Sleepy? Stop at a rest area'), x + 86 * s, y + 86 * s, 16 * s, '#9fd8d0', { literal: true });
    return cv;
}
/** The low battery badge: a battery, its charge and the limit. */
function drawBattery(v, w, h) {
    const { cv, s, x, y } = frame(w, h), S = require('./strings'), tr = S.tr, cx = x + 44 * s, cy = y + 48 * s;
    badge(cv, x, y, s, RED, [28, 10, 6, 235]);
    cv.strokeRoundRect(cx - 26 * s, cy - 16 * s, 50 * s, 34 * s, 5 * s, 3 * s, RED); cv.fillRect(cx + 25 * s, cy - 7 * s, 6 * s, 16 * s, RED); cv.fillRect(cx - 21 * s, cy - 11 * s, 14 * s, 24 * s, RED);
    cv.text(tr('Battery low'), x + 86 * s, y + 32 * s, 24 * s, RED, { literal: true, font: 'bold' });
    cv.text(tr('Charge') + ' ' + v.pct + '%', x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr('under') + ' ' + v.limit + '% · ' + tr('at the start'), x + 86 * s, y + 86 * s, 16 * s, '#e0b0a4', { literal: true });
    return cv;
}
/** (1.6.119) The cut-in and pedestrian / cyclist badge: the road user as on the lane picture, how far, from which side. */
const sideOf = (v) => (v.kind !== 'cutin' && Math.abs(v.y) < 0.8 ? 'Straight ahead' : v.y > 0 ? 'From the left' : 'From the right');
function drawRoad(v, w, h) {
    const { cv, s, x, y } = frame(w, h), tr = require('./strings').tr, art = require('./hud-art'), red = v.level === 'red', col = red ? '#ff343a' : '#ff9a1f';
    badge(cv, x, y, s, col, red ? [40, 6, 8, 235] : [34, 20, 4, 235]);
    const name = 'veh/' + ({ 0: 'pedestrian', 1: 'bicycle', 2: 'motorbike', 4: 'truck' }[v.type] || 'car'), sz = art.size(name), k = Math.min(54 / sz.w, 76 / sz.h) * s;
    art.paint(cv, name, x + 44 * s - sz.w * k / 2, y + 48 * s - sz.h * k / 2, sz.w * k, sz.h * k);
    cv.text(tr(v.label), x + 86 * s, y + 32 * s, 24 * s, col, { literal: true, font: 'bold' });
    cv.text(Math.round(v.x) + ' m', x + 86 * s, y + 63 * s, 28 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr(sideOf(v)), x + 86 * s, y + 86 * s, 17 * s, red ? '#ffb0b2' : '#ffd6a0', { literal: true });
    return cv;
}
/** One item drawn: { kind: 'tpms' | 'ice' | 'rest' | 'battery', v }. */
function drawItem(it, w, h) {
    if (it.kind === 'tpms') return require('./tpms-hud').drawSized(it.v, w, h);
    if (it.kind === 'ice') return require('./ice-hud').drawSized(it.v, w, h);
    if (it.kind === 'road') return drawRoad(it.v, w, h);
    if (it.kind === 'rest') return drawRest(it.v, w, h);
    return drawBattery(it.v, w, h);
}
function itemKey(it) {
    if (it.kind === 'tpms') return require('./tpms-hud').key(it.v);
    if (it.kind === 'ice') return require('./ice-hud').key(it.v);
    if (it.kind === 'road') return JSON.stringify(['road', it.v.label, it.v.type, it.v.level, Math.round(it.v.x), sideOf(it.v), require('./strings').language()]) + require('./badge-box').key();
    return JSON.stringify([it.kind, it.v.mins, it.v.pct, it.v.limit, require('./strings').language()]) + require('./badge-box').key();
}
/** Which of n shows at now. */
const turnOf = (n, now) => n > 1 ? Math.floor(now / TURN_MS) % n : 0;
/** The items to show: in the menu's order. */
function itemsOf(tpms, ice, rest, battery) { return [['tpms', tpms], ['ice', ice], ['rest', rest], ['battery', battery]].filter((x) => x[1]).map((x) => ({ kind: x[0], v: x[1] })); }
const anyOn = (cfg) => cfg.hudTpms === 'on' || cfg.hudIce === 'on' || cfg.hudIceCold === 'on' || cfg.hudRest === 'on' || cfg.hudBattery === 'on' || cfg.hudCutin === 'on' || cfg.hudVru === 'on';
const PREVIEW = [{ kind: 'road', v: SAMPLE_ROAD }, { kind: 'tpms', v: null }, { kind: 'ice', v: null }, { kind: 'rest', v: SAMPLE_REST }, { kind: 'battery', v: SAMPLE_BATTERY }];
class DangerOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    /** items: itemsOf(...); preview: the Position / size sample (all in turn). True while shown. */
    tick(items, cfg, preview, now) {
        let list = items || [];
        if (preview) list = PREVIEW.map((p) => p.kind === 'tpms' ? { kind: 'tpms', v: Object.assign({}, require('./tpms-hud').SAMPLE, { unit: cfg.hudTpmsUnit || 'psi', limit: cfg.hudTpmsLow || 34 }) } : p.kind === 'ice' ? { kind: 'ice', v: require('./ice-hud').SAMPLE } : p);
        if (!list.length || cfg.hudDangerHidden) { this.hide(); return false; }
        const g = D.dangerRect(cfg), r = { w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        const i = turnOf(list.length, now), it = list[i], k = itemKey(it) + '|' + i + '/' + list.length + '|' + r.w + 'x' + r.h;
        if (l.key !== k) {
            const im = drawItem(it, r.w, r.h);
            if (list.length > 1) { const s = Math.min(r.w / DW, r.h / DH), x = (r.w - DW * s) / 2, y = (r.h - DH * s) / 2; for (let n = 0; n < list.length; n++) im.circle(x + (258 - (list.length - 1 - n) * 12) * s, y + 14 * s, 3.5 * s, n === i ? '#ffffff' : '#55606c'); }
            this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = k;
        }
        if (l.x !== g.x || l.y !== g.y || l.dw !== g.w || l.dh !== g.h) { this.client.set(l.ref, { x: g.x, y: g.y, w: g.w, h: g.h }); l.x = g.x; l.y = g.y; l.dw = g.w; l.dh = g.h; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { RestAlert, BatteryAlert, DangerOverlay, drawRest, drawBattery, drawRoad, SAMPLE_ROAD, drawItem, itemsOf, turnOf, anyOn, SAMPLE_REST, SAMPLE_BATTERY, TURN_MS, SHOW_MS, REST_GAP_MS, REPEAT_MS, CHECK_MS, START_GAP_MS };
