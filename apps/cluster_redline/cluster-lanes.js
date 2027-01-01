'use strict';
// The cluster layout "Lane lines" (rl-lanes): the HUD's lane picture (lane-lines.js: Basic, Basic+, 8-bit) filling the
// cluster's centre, our speed and the gear at its top left. The user: the lanes beside ours on the cluster too, chosen as
// a layout, the road never bent there. ClusterLanes (the worker) holds what is shown as the HUD's picture is held: drawn
// again at most twice a second for places alone, at once for a warning, a car appearing or the turn signal.
const LL = require('./lane-lines');
const LOOKS = ['basic', 'plus', '8bit'];
// The places in the layouts' 1088 x 480 design space (rl-hud-x.js); the picture keeps its own 200 x 84 shape.
const BOX = { pic: { x: 64, y: 50, w: 960, h: 403 }, speed: { x: 76, y: 48, w: 250, h: 88 }, gear: { x: 76, y: 142, w: 120, h: 44 } };
class ClusterLanes {
    constructor() { this.held = {}; this.view = null; this.urgent = null; this.at = null; }
    /** value: the lines with lead, alert and, with the side lanes, others / blind / cut; null: nothing to show. */
    tick(now, value, turn) {
        if (!value) { this.view = null; this.urgent = null; this.held = {}; return null; }
        const v = Object.assign({}, LL.LaneOverlay.prototype.steady.call(this, value), { bend: 0, turn: turn && turn.lit && turn.indicator && turn.indicator !== 'off' ? { indicator: turn.indicator, lit: true } : null });
        const k = LL.keysOf(v), wait = this.view && this.urgent === k.urgent && now >= this.at && now - this.at < LL.LANE_HOLD_MS;
        if (!wait && (!this.view || this.view.id !== k.key)) { this.view = Object.assign(v, { id: k.key }); this.urgent = k.urgent; this.at = now; }
        return this.view;
    }
}
/** What the settings' pictures and Position / size show. */
function sample(wide) {
    const l = { type: 'dashed', color: 'white' };
    return Object.assign({ sample: true, id: 'sample', left: l, right: { type: 'solid', color: 'white' }, levels: { left: 'ok', right: 'ok' }, lead: { gap: 28, level: 'ok', type: 3, closing: -4 }, bend: 0, turn: null },
        wide ? { wide: true, others: [{ x: 16, y: 3.4, type: 3 }, { x: 30, y: -3.4, type: 4 }], blind: { left: 0, right: 1 } } : null);
}
/** The picture of a frame: the lanes now (aux.lanes) or the sample, in the look and the colours set. */
function of(state) {
    const c = state.config || {}, look = LOOKS.includes(c.clusterLaneLook) ? c.clusterLaneLook : 'plus', own = look === '8bit', wide = require('./display-config').sidesOn(c);
    const v0 = (state.aux || {}).lanes || sample(wide), v = Object.assign({}, v0, { look, surface: !own && c.hudLaneSurface === 'green' ? 'green' : 'dark', cars: !own && c.hudLaneCars === 'white' ? 'white' : 'grey', arrows: c.hudLaneArrows !== 'off' });
    if (c.hudLaneClosing === 'off' && v.lead) v.lead = Object.assign({}, v.lead, { closing: null });
    v.id = [v0.id, look, v.surface, v.cars, v.arrows, c.hudLaneClosing === 'off', wide].join('|'); return v;
}
/** The gear with its letter (D4, M3), else P / R / N / D. */
function gear(f, h) { const g = h.gearText(f.d); return /^\d/.test(g) ? (f.mode || f.d.stage || '') + g : g; }
const HOLD = {}, BOLD = { font: 'bold', literal: true };
// (1.7.97, the user: the one layout without them) the extra values, 1 to 4: 1 and 3 under the gear, 2 and 4 under the distance, in the
// corners the road leaves free. In gauge mode (two at most) a bar under each.
const READ_W = 120, READS = ['readA', 'readB', 'readC', 'readD'], TEMP = ['oil', 'outside', 'coolant', 'gearbox'];
const readAt = (i) => ({ x: i % 2 ? 1018 : 84, y: 234 + (i >> 1) * 70, align: i % 2 ? 'right' : 'left' });
function readout(cv, f, i) {
    const it = (f.readouts || [])[i], at = readAt(i), x0 = at.align === 'right' ? at.x - READ_W : at.x;
    if (f.measure) { cv.reserve(x0, at.y - 22, READ_W, it && it.gauge ? 80 : 64); return; }
    if (!it) return;
    const fit = (t, size) => { const w = cv.textWidth(t, size, BOLD); return w > READ_W ? size * READ_W / w : size; }, o = Object.assign({ align: at.align }, BOLD);
    const col = it.tone === 'hour' ? require('./hour-chime').HOUR : it.tone === 'hot' ? '#ff5a3a' : it.tone === 'cold' ? '#5ab0ff' : '#f4f7fb';
    cv.text(it.label, at.x, at.y, fit(it.label, 26), '#8fa3bb', o); cv.text(it.value, at.x, at.y + 40, fit(it.value, 46), col, o);
    if (!it.gauge || it.frac === null || it.frac === undefined) return;
    if (TEMP.includes(it.id)) { require('./rl-thermo').thermo(cv, x0, at.y + 51, READ_W, 7, it.frac, it.tone === 'hot' ? '#ff4a36' : '#2fd27a', { glass: '#d3dbe5' }); return; }
    cv.fillRect(x0, at.y + 47, READ_W, 8, '#2a3442'); if (it.frac > 0) cv.fillRect(x0, at.y + 47, Math.max(1, Math.round(READ_W * it.frac)), 8, '#35c4f5');
}
/** One place (f.only) or all of them; measuring (f.measure): its fixed room. */
function draw(cv, f, h) {
    ['pic', 'speed', 'gear'].forEach((id) => {
        if (f.only && f.only !== id) return;
        const b = BOX[id]; if (f.measure) { cv.reserve(b.x, b.y, b.w, b.h); return; }
        if (id === 'pic') {
            // drawn at the size it has on the display, not scaled up from the HUD's
            if (cv.raw) cv.raw((c, kx, ky, ox, oy) => { if (!c.d) return; const w = Math.max(2, Math.round(b.w * kx)), hh = Math.max(2, Math.round(b.h * ky)), im = LL.draw(f.lanes, w, hh, HOLD);
                c.drawImage(im.d, im.w, im.h, Math.round(ox + b.x * kx + (w - im.w) / 2), Math.round(oy + b.y * ky + hh - im.h), im.w, im.h); });
        } else if (id === 'speed') {
            const v = f.speed !== null ? f.speed : f.lanes.sample ? 72 : null; if (v === null) return;
            const t = String(v); cv.text(t, 84, 128, 88, '#f4f7fb', BOLD); cv.text('km/h', 94 + cv.textWidth(t, 88, BOLD), 128, 26, '#8fa3bb', { literal: true });
        } else cv.text(gear(f, h), 84, 178, 40, '#ff9a1f', BOLD);
    });
    READS.forEach((id, i) => { if (!f.only || f.only === id) readout(cv, f, i); });
}
module.exports = { ClusterLanes, LOOKS, BOX, sample, of, gear, draw };
