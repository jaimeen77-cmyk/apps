'use strict';
// The HUD compass (1.4.18): an overlay layer of its own, as the traffic light (light-overlay.js), placed and sized by
// HUD features (display-config compassRect). A new picture only when what it shows changes; hidden while off.
const D = require('./display-config');
class CompassOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // value: {h} or null; preview: the Position / size sample
    tick(value, cfg, preview) {
        const draw = require('./compass-draw'), v = preview ? draw.SAMPLE : value;
        if (!v || (cfg.hudCompass !== 'on' && !preview) || cfg.hudCompassHidden) { this.hide(); return false; }
        const g = D.compassRect(cfg), r = { x: g.x, y: g.y, w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        const key = draw.key(v) + '|' + require('./strings').language() + '|' + r.w + 'x' + r.h;
        if (l.key !== key) { const im = draw.drawSized(v, r.w, r.h); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = key; }
        if (l.x !== g.x || l.y !== g.y || l.dw !== g.w || l.dh !== g.h) { this.client.set(l.ref, { x: g.x, y: g.y, w: g.w, h: g.h }); l.x = g.x; l.y = g.y; l.dw = g.w; l.dh = g.h; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    // (released when off, so it does not keep one of the HUD's few layers)
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { CompassOverlay };
