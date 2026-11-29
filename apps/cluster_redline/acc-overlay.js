'use strict';
// The stock ACC's area on the HUD while it is being placed (1.4.8; HUD position / size → HUD features → Stock ACC area,
// or the menu's preview): a dashed outline with "ACC", to line it up with the car's own ACC picture. Nothing while
// driving: the area only decides which HUD parts give way while the ACC shows (display-config accRect).
const D = require('./display-config');
function drawArea(w, h) {
    const { Canvas } = require('./kit/canvas'), cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const c = [80, 200, 255, 230], dash = (x0, y0, x1, y1) => { const n = Math.hypot(x1 - x0, y1 - y0) / 6; for (let i = 0; i < n; i += 2) { const a = i / n, b = Math.min(1, (i + 1) / n); cv.polyline([[x0 + (x1 - x0) * a, y0 + (y1 - y0) * a], [x0 + (x1 - x0) * b, y0 + (y1 - y0) * b]], 2, c); } };
    dash(1, 1, w - 1, 1); dash(w - 1, 1, w - 1, h - 1); dash(w - 1, h - 1, 1, h - 1); dash(1, h - 1, 1, 1);
    cv.text('ACC', w / 2, Math.min(h - 6, 24), 18, '#50c8ff', { align: 'center', literal: true, font: 'bold' });
    return cv;
}
class AccOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    tick(cfg, on) {
        if (!on) { this.hide(); return false; }
        const g = D.accRect(cfg), r = {x:g.x,y:g.y,w:g.iw||g.w,h:g.ih||g.h}; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 25, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, drawn: false, visible: false }; }
        if (!l.drawn) { const im = drawArea(r.w, r.h); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.drawn = true; }
        if(l.x!==g.x||l.y!==g.y||l.dw!==g.w||l.dh!==g.h){this.client.set(l.ref,{x:g.x,y:g.y,w:g.w,h:g.h});l.x=g.x;l.y=g.y;l.dw=g.w;l.dh=g.h;}
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { AccOverlay, drawArea };
