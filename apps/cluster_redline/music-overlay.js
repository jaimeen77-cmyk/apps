'use strict';
// (1.5.53, the user) The music line on the HUD (music-draw.js drawLine): the song now (the helper's probe.js music) with
// its cover, an overlay layer of its own as the weather badge's, placed and sized by HUD features (display-config
// musicRect, at the bottom by default). A new picture only when what it shows changes; hidden while off or no song.
const D = require('./display-config');
// (1.5.93, the user) hudMusic 'change': a new song (its title or artist) shows for SHOW_MS, then fades out over FADE_MS
// (only the layer's opacity changes, in steps of a tenth) and hides; the next song shows it again. 'on': always.
const SHOW_MS = 3000, FADE_MS = 500;
class MusicOverlay {
    constructor(client) { this.client = client; this.layer = null; this.song = null; this.songAt = null; this.told = {}; this.played = {}; }
    /** (1.7.18, a cafe user: the radio on, a song of the USB came up now and then) The helper names the last song also when
     *  none plays. A source seen playing that is paused now (worker.js MUSIC_PAUSE_MS, not the short stop between songs) is
     *  not shown. One never seen playing is shown as before: some cars say 'not playing' with the music on (1.5.79). */
    stopped(v) { if (v.playing) this.played[v.inst] = true; return !!(v.paused && !v.playing && this.played[v.inst]); }
    /** 'change' mode: the layer's opacity now (1 shown, 0 gone) for the song v at now (ms). No song for a moment (the ACC
     *  display, an alert or a message over the line) forgets nothing: only another song of its source is a new one. */
    fade(v, now) {
        if (v) {
            const song = JSON.stringify([v.title || '', v.artist || '']), key = v.inst + '|' + song;
            if (key !== this.song) { this.song = key; this.songAt = this.told[v.inst] === song ? null : now; this.told[v.inst] = song; }
        }
        if (!v || this.songAt === null || typeof now !== 'number') return 0;
        const t = now - this.songAt; if (t < SHOW_MS) return 1; if (t >= SHOW_MS + FADE_MS) return 0;
        return Math.round((1 - (t - SHOW_MS) / FADE_MS) * 10) / 10;
    }
    // value: the song now ({title, artist, playing, cover}) or null; preview: a sample for Position / size, or null;
    // now: ms (mono), for the 'change' mode
    tick(value, cfg, preview, now) {
        if (value && this.stopped(value)) value = null;
        const draw = require('./music-draw'), v = preview || value;
        const opacity = preview || cfg.hudMusic !== 'change' ? 1 : this.fade(value && (value.title || value.artist) ? value : null, now);
        if (!v || !(v.title || v.artist) || cfg.hudMusicHidden || opacity <= 0) { this.hide(); return false; }
        const g = D.musicRect(cfg), r = { w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false, opacity: 1 }; }
        const ev = require('./evening').current(), key = draw.key(v) + '|' + r.w + 'x' + r.h + '|' + ev.key;   // (1.6.29) Evening mode's colour
        if (l.key !== key) { const im = draw.drawLine(v, r.w, r.h), px = Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength); this.client.pixels(l.ref, null, ev.add ? require('./evening').tint(px, ev.add) : px); l.key = key; }
        if (l.x !== g.x || l.y !== g.y || l.dw !== g.w || l.dh !== g.h) { this.client.set(l.ref, { x: g.x, y: g.y, w: g.w, h: g.h }); l.x = g.x; l.y = g.y; l.dw = g.w; l.dh = g.h; }
        if (l.opacity !== opacity) { this.client.set(l.ref, { opacity }); l.opacity = opacity; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { MusicOverlay, SHOW_MS, FADE_MS };
