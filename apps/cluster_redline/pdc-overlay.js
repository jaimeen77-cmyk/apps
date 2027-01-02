'use strict';
// The parking radar on the HUD (1.4.45, pdc-draw.js): an overlay layer of its own, as the weather badge's, placed and sized by
// HUD features (display-config pdcRect, the HUD's middle by default). A new picture only when what it shows
// changes (pdc-draw.js key); hidden while off or not parking (pdc-radar.js).
const D = require('./display-config');
class PdcOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // value: pdc-radar.js view() or null; preview: the Position / size sample
    tick(value, cfg, preview) {
        const draw = require('./pdc-draw'), v0 = preview ? draw.SAMPLE : value, v = v0 && cfg.hudPdcGlow === 'on' ? Object.assign({}, v0, { glow: true }) : v0;   // (1.5.25) Nearest glow
        if (!v || (cfg.hudPdc !== 'on' && !preview) || cfg.hudPdcHidden) { this.hide(); return false; }
        const g = D.pdcRect(cfg), r = {x:g.x,y:g.y,w:g.iw||g.w,h:g.ih||g.h}; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 14, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        const key = draw.key(v) + '|' + r.w + 'x' + r.h;
        if (l.key !== key) { const im = draw.drawSized(v, r.w, r.h, l); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = key; }
        if(l.x!==g.x||l.y!==g.y||l.dw!==g.w||l.dh!==g.h){this.client.set(l.ref,{x:g.x,y:g.y,w:g.w,h:g.h});l.x=g.x;l.y=g.y;l.dw=g.w;l.dh=g.h;}
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    // (1.7.28) whether the radar can be on the HUD: not hidden by itself, its picture not refused by the renderer. The rest of the HUD
    // makes room only then.
    usable(cfg) { return !cfg.hudPdcHidden && !(this.layer && this.client.refused && this.client.refused(this.layer.ref)); }
    refusal() { return this.layer && this.client.refusal ? this.client.refusal(this.layer.ref) : null; }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; l.body = l.marks = null; l.marksK = l.bodyK = null; } }   // (1.8.14) what pdc-draw.js kept (about 1 MB) only while it shows
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { PdcOverlay };
