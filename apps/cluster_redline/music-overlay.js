'use strict';
// (1.5.53, the user) The music line on the HUD (music-draw.js drawLine): the song now (the helper's probe.js music) with
// its cover, an overlay layer of its own as the weather badge's, placed and sized by HUD features (display-config
// musicRect, at the bottom by default). A new picture only when what it shows changes; hidden while off or no song.
const D = require('./display-config');
class MusicOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // value: the song now ({title, artist, playing, cover}) or null; preview: a sample for Position / size, or null
    tick(value, cfg, preview) {
        const draw = require('./music-draw'), v = preview || value;
        if (!v || !(v.title || v.artist) || cfg.hudMusicHidden) { this.hide(); return false; }
        const g = D.musicRect(cfg), r = { w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        const key = draw.key(v) + '|' + r.w + 'x' + r.h;
        if (l.key !== key) { const im = draw.drawLine(v, r.w, r.h); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = key; }
        if (l.x !== g.x || l.y !== g.y || l.dw !== g.w || l.dh !== g.h) { this.client.set(l.ref, { x: g.x, y: g.y, w: g.w, h: g.h }); l.x = g.x; l.y = g.y; l.dw = g.w; l.dh = g.h; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { MusicOverlay };
