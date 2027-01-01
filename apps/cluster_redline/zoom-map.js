'use strict';
// (1.7.46, the user) The turn zoom map: before a turn of the phone's navigation (Android Auto, CarPlay) the map it sends to the
// cluster, cut out round the car and enlarged, in a box on the HUD. The map comes from Maps on cluster (robertn_waze_cluster,
// waze-on-cluster 0.21.0+), which this app does not change:
//  - hosted: cluster-render's `host` draws a part of its map under this app's layer on the HUD (no picture passes through
//    here); the map is then not on the cluster;
//  - hidden (1.7.89): the stock cluster alone is set to show: hosted and shown nowhere, as long as this app draws something on the HUD;
//  - copied: while the map is to stay on the cluster too, its pictures (cluster_map_pictures.js) are cut out here, a few a second.
// Every navigation app draws its map its own way, so where the car stands in it is set by the user for each (calibration): the
// car goes to the mark, in the middle of the box at first (the user), higher or lower for an app that needs it, and the zoom keeps it there.
const D = require('./display-config');
const MAP_W = 1088, MAP_H = 480, SPOT = { x: 0.5, y: 0.5 }, BORDER = 3;
const BASE = { mini: 0.464, small: 0.58, big: 0.696 }; // HUD pixels a map pixel at 100 %: the same part of the map in each size
const NEAR_TO = 100, NEAR_MORE = 0.2, NEAR_STEP = 0.05;   // 20 % more by 100 m, in steps of 5 %: each one makes the hosted map again
const KEEP_M = 40, GAP_MS = 2500, COPY_MS = 125, COPY_AGAIN_MS = 4000;
const ZOOM = { lo: 60, hi: 300, step: 5 }, SHIFT = { x: 540, y: 320, step: 5 }, MARK = { lo: 20, hi: 90, step: 5 };
// The first values, for each connection (A: Android Auto, C: CarPlay), navigation app and box size. (1.7.48) Atlan, KakaoNavi and
// TMAP over Android Auto: found by the user in the car (photos, 2026-12-30; anew for 1.7.95 on 2027-01-01): the smaller the box, the larger the map. Naver over Android Auto: the box as the others' (the user;
// it was a flat band, the picture whole), the middle of its picture as far out as it goes, as its cluster shows an arrow and no map.
// Where nothing is written: a guess, the car at CAR.
const CAR = { x: 544, y: 320 }, same = (v) => ({ mini: v, small: v, big: v });
const FIRST = { A: {
    atlan: { mini: { zoom: 130 }, small: { zoom: 120 }, big: { zoom: 110 } },
    kakao: { mini: { zoom: 150 }, small: { zoom: 120 }, big: { zoom: 95 } },
    tmap: { mini: { zoom: 130 }, small: { zoom: 120 }, big: { zoom: 100, y: 20 } },
    naver: same({ zoom: 60, y: 80 })
}, C: {   // (1.7.50) CarPlay: found by the user in the car too (2026-12-30)
    atlan: { mini: { zoom: 150, y: 40 }, small: { zoom: 130, y: 40 }, big: { zoom: 100, y: 40 } },
    kakao: { mini: { zoom: 80 }, small: { zoom: 70 }, big: { zoom: 60 } },
    tmap: { mini: { zoom: 100 }, small: { zoom: 80 }, big: { zoom: 60 } },
    naver: { mini: { zoom: 130 }, small: { zoom: 100 }, big: { zoom: 80 } }
} };
const PROVIDERS = { ANDROID_AUTO: 'A', CAR_PLAY: 'C' };
const NAMES = { atlan: 'Atlan', kakao: 'KakaoNavi', tmap: 'TMAP', naver: 'Naver Map', other: 'Other app' }, LINKS = { A: 'Android Auto', C: 'CarPlay' }, SIZES = { mini: 'Small', small: 'Normal', big: 'Large' };

const num = (v, lo, hi, d) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
const navOf = (cfg, link) => (link === 'C' ? cfg.zoomMapNavC : cfg.zoomMapNavA) || 'atlan';
let calText = null, calAll = {};
function all(cfg) {
    const t = cfg.zoomMapCal || '{}';
    if (t !== calText) { calText = t; try { calAll = JSON.parse(t) || {}; } catch (e) { calAll = {}; } if (typeof calAll !== 'object' || Array.isArray(calAll)) calAll = {}; }
    return calAll;
}
const sizeOf = (cfg) => (SIZES[cfg.hudZoomMapSize] ? cfg.hudZoomMapSize : 'small');
/** (1.7.94, the user) the settings while calibrating: the calibration is the car's, so the box has the size chosen on its page, whatever the
 *  drive mode, a favourite or a BC page has; choosing it there changes no screen's own size. */
const calCfg = (cfg) => (SIZES[cfg.zoomMapCalSize] && cfg.zoomMapCalSize !== cfg.hudZoomMapSize ? Object.assign({}, cfg, { hudZoomMapSize: cfg.zoomMapCalSize }) : cfg);
/** The calibration of a connection's navigation app in the box size chosen: { zoom (%), x, y (map pixels the map is moved right / down), mark (% of the box's height where the car belongs), whole }. */
function calOf(cfg, link) {
    const nav = navOf(cfg, link), size = sizeOf(cfg), found = (FIRST[link] || {})[nav], first = (found || {})[size] || {}, o = all(cfg);
    // 1.7.46 and 1.7.47 kept one for all sizes (link.nav): it holds until set again, but not over values found in the car since
    const own = o[link + '.' + nav + '.' + size] || (found ? null : o[link + '.' + nav]), v = own && typeof own === 'object' ? own : {}, old = own && !o[link + '.' + nav + '.' + size];
    return { nav, link, zoom: num(v.z, ZOOM.lo, ZOOM.hi, first.zoom || 100), x: num(v.x, -SHIFT.x, SHIFT.x, first.x || 0), y: num(v.y, -SHIFT.y, SHIFT.y, first.y || 0), mark: num(v.m, MARK.lo, MARK.hi, first.mark || SPOT.y * 100),
        whole: v.w === true && !(old && nav === 'naver'), own: !!own };
}
/** The text to store with a connection's navigation app changed: change null puts it back to the first values. */
function calText2(cfg, link, change) {
    const o = Object.assign({}, all(cfg)), nav = link + '.' + navOf(cfg, link), key = nav + '.' + sizeOf(cfg), c = calOf(cfg, link);
    if (!change) { delete o[key]; delete o[nav]; } else { const n = Object.assign({}, c, change); o[key] = { z: n.zoom, x: n.x, y: n.y, m: n.mark, w: n.whole }; }
    return JSON.stringify(o);
}
/** How much larger the map is at d metres from the turn: 1 to 1.2, in steps. */
function nearFactor(d, from) {
    if (d === null || d >= from) return 1;
    const t = Math.min(1, (from - d) / (from - NEAR_TO));
    return 1 + Math.round(t * NEAR_MORE / NEAR_STEP) * NEAR_STEP;
}
const even = (v) => Math.floor(v / 2) * 2;
/** The size of the map's part in the box. */
function partOf(cfg, cal, factor) {
    const box = D.zoomMapRect(cfg), k = Math.max((BASE[cfg.hudZoomMapSize] || BASE.small) * cal.zoom / 100 * factor, box.w / MAP_W, box.h / MAP_H);
    return { w: Math.max(64, Math.min(MAP_W, even(box.w / k))), h: Math.max(64, Math.min(MAP_H, even(box.h / k))) };
}
/** (1.7.94, the user: "the calibration does not work") how far the map can be moved before its end is at the box's: { x: [lo, hi], y: [lo, hi] }.
 *  Zoomed far out nearly the whole height is in the box (KakaoNavi and TMAP over CarPlay, Large): 14 presses changed the number and nothing else. */
function reach(cfg, cal) {
    const { w, h } = partOf(cfg, cal, 1), m = h * cal.mark / 100, of = (lo, hi, max) => [Math.max(-max, Math.min(max, Math.ceil(lo))), Math.max(-max, Math.min(max, Math.floor(hi)))];
    return { x: of(CAR.x - (MAP_W - w * (1 - SPOT.x)), CAR.x - w * SPOT.x, SHIFT.x), y: of(CAR.y - (MAP_H - h + m), CAR.y - m, SHIFT.y) };
}
/** A press of the calibration's move buttons: from where the map really stands, never past its end. */
function moved(cfg, cal, key, by) {
    const [lo, hi] = reach(cfg, cal)[key], fit = (v) => Math.max(lo, Math.min(hi, v)), now = fit(cal[key]), next = fit(now + by * SHIFT.step);
    return next === now ? cal[key] : next;
}
/** The ways the map cannot be moved any further: of 'up', 'down', 'left', 'right'. */
function ends(cfg, cal) {
    if (cal.whole) return [];
    const r = reach(cfg, cal); return [['up', 'y', 0], ['down', 'y', 1], ['left', 'x', 0], ['right', 'x', 1]].filter(([, k, i]) => (i ? cal[k] >= r[k][1] : cal[k] <= r[k][0])).map((e) => e[0]);
}
/** The part of the map for a box: { src, dst } (dst: the box, or the band of it a whole picture takes). small: the smaller HUD. */
function crop(cfg, cal, factor, small) {
    const box = D.zoomMapRect(cfg);
    if (cal.whole) {   // as it is, the full width in the box; at least 64 px high on the display, as the renderer asks
        const h = Math.min(box.h, Math.max(small ? 140 : 66, even(box.w * MAP_H / MAP_W))), sw = Math.min(MAP_W, even(box.w / h * MAP_H));
        return { src: { x: even((MAP_W - sw) / 2), y: 0, w: sw, h: MAP_H }, dst: { x: box.x, y: even(box.y + (box.h - h) / 2), w: box.w, h: even(h) } };
    }
    const { w, h } = partOf(cfg, cal, factor);
    const cx = CAR.x - cal.x, cy = CAR.y - cal.y;
    return { src: { x: Math.max(0, Math.min(MAP_W - w, even(cx - w * SPOT.x))), y: Math.max(0, Math.min(MAP_H - h, even(cy - h * cal.mark / 100))), w, h }, dst: box };
}
/** When the box shows: from hudZoomMapAt metres before a turn; it stays with the next turn already that near, and through a gap. */
class Turn {
    constructor() { this.reset(); }
    reset() { this.on = false; this.d = null; this.seen = -Infinity; this.factor = 1; this.id = null; }
    tick(at, nav, cfg) {
        const m = nav && nav.maneuverVisible ? require('./nav-glow').metres(nav.distanceText) : null, from = cfg.hudZoomMapAt;
        if (!nav || !nav.maneuverVisible) { if (this.on && at - this.seen > GAP_MS) this.reset(); return this.on; }
        this.seen = at; const d = m ? m.m : this.on ? this.d : null, next = d !== null && this.d !== null && d > this.d + KEEP_M;
        this.on = d !== null && d <= from + (this.on ? KEEP_M : 0); this.d = d;
        const f = this.on && cfg.hudZoomMapNear !== 'off' ? nearFactor(d, from) : 1;
        this.factor = !this.on || next || cfg.hudZoomMapNear === 'off' ? f : Math.max(this.factor, f);   // never smaller again before the same turn
        return this.on;
    }
}
// the roads of the sample (Position / size, the phone app), in box units: the car at SPOT
function sample(cv, w, h) {
    const X = (v) => v * w, Y = (v) => v * h, road = (p, t, c) => cv.stroke(p.map(([x, y]) => [X(x), Y(y)]), t * w, c), G = '#3a444f', B = '#2f8cff';
    cv.roundRect(0, 0, w, h, 0, '#10161c');
    [[[0, 0.62], [1, 0.55]], [[0.2, 0], [0.24, 1]], [[0.8, 0], [0.78, 1]]].forEach((p) => road(p, 0.035, G));
    road([[0, 0.3], [1, 0.26]], 0.09, '#56616d'); road([[SPOT.x, 1], [SPOT.x, 0]], 0.09, '#56616d');
    road([[SPOT.x, 1], [SPOT.x, 0.27], [1, 0.26]], 0.06, B);
    const x = X(SPOT.x), y = Y(SPOT.y), s = w * 0.055; cv.fillPolys([[[x, y - s * 1.3], [x + s, y + s], [x, y + s * 0.5], [x - s, y + s]]], '#ffffff');
}
/** The box's picture: its edge; the sample's roads; the mark where the car belongs (calibration). */
function frame(w, h, what, mark) {
    const { Canvas } = require('./kit/canvas'), cv = new Canvas(w, h); cv.clear([0, 0, 0, 0]);
    if (what === 'sample') { const c = new Canvas(w - 2, h - 2); sample(c, w - 2, h - 2); cv.blit(c, 1, 1); }
    cv.strokeRoundRect(0.75, 0.75, w - 1.5, h - 1.5, 1.5, 1.5, what === 'mark' ? '#ffb020' : '#7d8a98');
    if (what === 'mark') { const x = w * SPOT.x, y = 1.5 + (h - 3) * (mark || 50) / 100, c = '#ff3b4d'; [[[x - 11, y], [x - 4, y]], [[x + 4, y], [x + 11, y]], [[x, y - 11], [x, y - 4]], [[x, y + 4], [x, y + 11]]].forEach((p) => cv.stroke(p, 1.5, c)); }
    return cv;
}
/** A crop of a picture's 4:2:0 rows as a vw x vh atlas (y, then rows of u | v halves), bilinear for y. */
function scaleInto(out, rows, y0, src, vw, vh) {
    const { y: Yb, uv: C, stride: S } = rows, kx = src.w / vw, ky = src.h / vh;
    for (let j = 0; j < vh; j++) {
        const fy = Math.max(0, Math.min(src.h - 1.001, (j + 0.5) * ky - 0.5)), iy = fy | 0, wy = (fy - iy) * 256 | 0, a = (src.y - y0 + iy) * S + src.x, o = j * vw;
        for (let i = 0; i < vw; i++) {
            const fx = Math.max(0, Math.min(src.w - 1.001, (i + 0.5) * kx - 0.5)), ix = fx | 0, wx = (fx - ix) * 256 | 0, p = a + ix;
            out[o + i] = ((Yb[p] * (256 - wx) + Yb[p + 1] * wx) * (256 - wy) + (Yb[p + S] * (256 - wx) + Yb[p + S + 1] * wx) * wy) >> 16;
        }
    }
    const hw = vw >> 1, hs = S >> 1, base = vw * vh;
    for (let j = 0; j < vh >> 1; j++) {
        const q = (((src.y - y0) >> 1) + ((j + 0.5) * ky | 0)) * S + (src.x >> 1), o = base + j * vw;
        for (let i = 0; i < hw; i++) { const p = q + ((i + 0.5) * kx | 0); out[o + i] = C[p]; out[o + hw + i] = C[p + hs]; }
    }
    return out;
}
const CHECK_NEAR_MS = 5000, CHECK_MS = 30000, ANSWER_MS = 700, SETTLE_MS = 500;
class ZoomMap {
    /** o: { client (the plain one), layers (the overlays' client: faint, held back by the greeting), pictures: open(), note(text) } */
    constructor(o) {
        this.client = o.client; this.layers = o.layers || o.client; this.open = o.pictures || (() => require('./cluster_map_pictures').open()); this.note = o.note || null;
        this.turn = new Turn(); this.box = null; this.copy = null; this.feed = null; this.sent = ''; this.live = false; this.why = ''; this.exclusive = false; this.lifted = 0; this.said = ''; this.way = 'off'; this.reason = 'off'; this.known = null; this.pic = null; this.openedAt = 0; this.checkAt = 0; this.near = false; this.calm = null;
        if (typeof this.client.on === 'function') {
            this.client.on('hosting', (target, into, state, reason) => { if (target !== 'map') return; this.live = state === 'live' && !this.hiding; this.why = state === 'live' ? '' : String(reason || state).slice(0, 160); if (state === 'refused') { this.sent = ''; this.refusedAt = this.at; } });
            this.client.on('disconnected', () => { this.live = false; });
        }
    }
    /** (others-off.js) above the layer that hides the other apps', under the HUD's face. */
    lift(z) { this.lifted = z || 0; const at = (l, up) => { if (l) this.layers.set(l.ref, z ? { klass: 'overlay', z } : { klass: 'content', z: 98 + up }); }; at(this.box, 0); at(this.copy, 1); }
    /** s: { cfg, on, provider, nav, blocked, preview, cal (the calibration is open), page, hud (its target is there), hideOthers,
     *  clusterStock (the drive mode's cluster is the car's display), yielding (the cluster gives way to the map), bcYield (a BC page does), hideMap (none of these: the stock cluster without the map) } */
    tick(at, s) {
        this.at = at; const cfg = s.cal ? calCfg(s.cfg) : s.cfg, link = PROVIDERS[s.provider] || null, on = !!s.on && s.hud !== false;
        if (link) this.link = link;
        if (!on) this.turn.reset(); else this.turn.tick(at, link ? s.nav : null, cfg);
        const cal = calOf(cfg, s.cal ? cfg.zoomMapLink : link || this.link || cfg.zoomMapLink), stay = !s.hideMap && !!(s.bcYield || s.clusterStock || s.yielding);   // (1.7.76, the user) the cluster shows the map as it is set, a drive mode or a BC page: never hidden there by this
        const want = on && !s.blocked && !s.preview && (s.cal || !!link && this.turn.on && !cfg.hudZoomMapHidden), factor = s.cal ? cfg.zoomMapTestNear === 'on' ? 1 + NEAR_MORE : 1 : this.turn.factor;
        this.sense(at, s.hud !== false && (s.page || on && (!!link || s.cal)), want, want && stay || s.page && !s.cal);
        const map = this.known === true;
        this.reason = !on && !s.page ? 'off' : this.client.ready && this.client.hostLayers === false ? 'renderer' : this.feed && this.feed.state === 'missing' ? 'tool' : s.provider === 'NONE' && s.nav && s.nav.maneuverVisible ? 'car' : s.blocked ? 'covered' : !link && !s.cal ? 'phone' : this.feed && this.feed.state === 'open' && !map ? 'nomap' : want ? 'shown' : s.nav && s.nav.maneuverVisible && !s.nav.distanceText ? 'nodist' : 'wait';
        const showing = want && map; this.way = !showing ? 'off' : stay ? 'copy' : 'host';
        if (s.preview) this.drawBox(cfg, D.zoomMapRect(cfg), 'sample', 1, false);
        else if (!want) this.hideBox();
        if (want) {
            const now = crop(cfg, cal, factor, !!this.client.smallHud), c = s.cal && !stay ? this.settled(at, now) : now, ex = !!s.hideOthers && !s.cal;
            if (!map) this.hideBox();   // no map: the box stays away, the arrow is as always
            else {
                const copied = stay && this.copyTick(at, c);
                // hosted: a layer of ours has to be over the place before the map comes, so the edge is there, all but clear, first
                this.drawBox(cfg, c.dst, s.cal ? 'mark' : 'edge', stay ? copied ? 1 : 0.01 : this.live ? 1 : 0.01, ex, s.cal ? cal.mark : 0, cfg.zoomMapRate === 15 ? 15 : 0);
                if (!stay) this.host(Object.assign({ target: 'map', src_x: c.src.x, src_y: c.src.y, src_w: c.src.w, src_h: c.src.h, shown: true }, c.dst));
            }
        }
        if (!s.cal || !want) this.calm = null;
        if (this.way !== 'copy') this.dropCopy();
        // (1.7.89) no map on the cluster: hosted, shown nowhere (the place only has to be a valid one)
        if (this.way !== 'host') { if (s.hideMap && this.client.hostHide) { const c = crop(cfg, cal, 1, !!this.client.smallHud); this.host(Object.assign({ target: 'map', src_x: c.src.x, src_y: c.src.y, src_w: c.src.w, src_h: c.src.h, shown: false, hide: true }, c.dst)); } else this.unhost(); }
        this.say(cal);
        return showing;
    }
    host(o) {
        const key = JSON.stringify(o); if (key === this.sent) return;
        if (this.refusedAt !== undefined && this.refusedAt !== null && this.at - this.refusedAt < 10000) return;
        this.refusedAt = null; if (typeof this.client.host !== 'function') return;
        this.sent = key; this.hiding = !o.shown; this.client.host('hud', o); if (!o.shown) this.live = false;
    }
    unhost() { if (!this.sent) return; this.sent = ''; this.hiding = false; this.live = false; this.client.unhost('hud', 'map'); }
    /** (1.7.49, the user: the music cut out) whether there is a map to show. Maps on cluster copies every picture (up to 30 a second)
     *  for whoever is connected to its pictures, and here they are needed only to draw a copy (full): else it is asked once in a
     *  while, and let go once it says there is a map. While there is none, no picture is made: the connection stays. */
    sense(at, on, want, full) {
        if (!on) { this.feedFor(false); this.known = this.pic = null; this.near = false; return; }
        if (want && !this.near) this.checkAt = Math.min(this.checkAt, at); this.near = want;
        if (!this.feed) { if (!full && this.known === true && at < this.checkAt) return; this.feedFor(true); this.openedAt = at; if (!this.feed) return; }
        const f = this.feed; if (f.last) this.pic = f.last;
        if (f.shown) { this.known = true; if (!full && (f.last || at - this.openedAt >= ANSWER_MS)) { this.feedFor(false); this.checkAt = at + (want ? CHECK_NEAR_MS : CHECK_MS); } }
        // just connected, "none" may be what it knew before: believed a moment later
        else if (f.state === 'missing' || at - this.openedAt >= ANSWER_MS && (f.state === 'open' || this.known)) { this.known = false; this.pic = null; }
    }
    /** (1.7.49) the calibration's part of the map: every change makes the map anew, so only once the buttons rest. */
    settled(at, c) {
        const key = JSON.stringify(c), m = this.calm;
        if (!m) this.calm = { key, at: -Infinity, c }; else if (m.key !== key) { m.key = key; m.at = at; } else if (at - m.at >= SETTLE_MS) m.c = c;
        return this.calm.c;
    }
    feedFor(on) { if (on && !this.feed) this.feed = this.open(); else if (!on && this.feed) { this.feed.close(); this.feed = null; } }
    drawBox(cfg, r, what, opacity, ex, mark, rate) {
        const g = { x: r.x - BORDER, y: r.y - BORDER, w: r.w + 2 * BORDER, h: r.h + 2 * BORDER }, size = g.w + 'x' + g.h; let l = this.box;
        if (l && l.size !== size) { this.layers.drop(l.ref); l = this.box = null; }
        if (!l) {
            const ref = this.layers.image(Object.assign({ target: 'hud', klass: this.lifted ? 'overlay' : 'content', z: this.lifted || 98, iw: g.w >> 1, ih: g.h >> 1, sampling: 'bilinear', opacity, visible: false }, g)); if (!ref) return;
            l = this.box = { ref, size, at: g.x + ',' + g.y, opacity, what: null, visible: false, ex: false, rate: 0 };
        }
        if (l.what !== what + (mark || '')) { const im = frame(g.w >> 1, g.h >> 1, what, mark); this.layers.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.what = what + (mark || ''); }
        const set = {}; if (l.at !== g.x + ',' + g.y) { set.x = g.x; set.y = g.y; l.at = g.x + ',' + g.y; } if (l.opacity !== opacity) { set.opacity = opacity; l.opacity = opacity; } if (l.ex !== ex) { set.exclusive = ex; l.ex = ex; } if (l.rate !== (rate || 0)) { set.others_fps = l.rate = rate || 0; }   // (1.7.49) while the box shows, the other apps' videos, the map too, at most so often: Maps on cluster then makes no more pictures either
        if (!l.visible) { set.visible = true; l.visible = true; }
        if (Object.keys(set).length) this.layers.set(l.ref, set);
        this.exclusive = ex;   // (outputs.js) the HUD's face hides the other apps' then no more: this one does, so that the map stays under the arrow
        this.up = true;
    }
    hideBox() { const l = this.box; this.up = false; this.exclusive = false; if (l && l.visible) { this.layers.set(l.ref, { visible: false }); l.visible = false; } }
    /** The map's pictures cut out here: at most eight a second, and only a new one (a still map once in a while, so that the renderer does not take it for a stalled one). */
    copyTick(at, c) {
        const small = !!this.client.smallHud, p = this.feed && this.feed.last; if (!p || typeof this.client.video !== 'function') return false;
        const r = small ? require('./small-hud').place(c.dst) : c.dst, vw = Math.max(16, Math.floor(r.w / 4) * 4), vh = Math.max(16, even(r.h)), key = [even(r.x), even(r.y), vw, vh].join(); let l = this.copy;
        if (l && l.key !== key) { this.dropCopy(); l = null; }
        if (!l) { const ref = this.client.video({ target: 'hud', klass: this.lifted ? 'overlay' : 'content', z: this.lifted || 99, x: even(r.x), y: even(r.y), w: vw, h: vh, vw, vh, fps: 8, stall_ms: 15000, visible: false, native: true }); if (!ref) return false; l = this.copy = { ref, key, seq: -1, src: '', at: -Infinity, out: Buffer.alloc(vw * vh * 3 / 2), visible: false }; }
        const sk = JSON.stringify(c.src);
        if (at - l.at < COPY_MS || p.seq === l.seq && sk === l.src && at - l.at < COPY_AGAIN_MS) return l.visible;
        // the picture may be a part of the map, or scaled
        const part = p.part || { x: 0, y: 0, w: MAP_W, h: MAP_H }, kx = p.w / part.w, ky = p.h / part.h, sw = even(c.src.w * kx), sh = even(c.src.h * ky);
        // (1.7.94) past the edge of a picture that is a part of the map: as near as it goes, rather than standing still
        const x = Math.max(0, Math.min(even(p.w - sw), even((c.src.x - part.x) * kx))), y = Math.max(0, Math.min(even(p.h - sh), even((c.src.y - part.y) * ky))), src = { x, y, w: sw, h: sh };
        if (x < 0 || y < 0 || src.w < 16 || src.h < 16 || x + src.w > p.w || y + src.h > p.h) return l.visible;
        const rows = this.feed.rows(y, y + src.h); if (!rows) return l.visible;
        scaleInto(l.out, rows, y, src, vw, vh);
        if (!this.client.frame(l.ref, l.out)) return l.visible;
        l.seq = p.seq; l.src = sk; l.at = at; if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    dropCopy() { if (this.copy) this.client.drop(this.copy.ref); this.copy = null; }
    /** (the probe log) what each navigation app sends: its connection, the picture's size, how the map is shown, why not. */
    say(cal) {
        if (!this.note) return; const p = this.pic, line = [this.reason, this.way, cal.link + '.' + cal.nav, p ? p.w + 'x' + p.h + (p.part ? ' part ' + [p.part.x, p.part.y, p.part.w, p.part.h].join() : '') : 'no picture', this.way === 'host' && !this.live ? 'waiting: ' + this.why : ''].join(' · ');
        if (line !== this.said) { this.said = line; this.note('zoom map ' + line); }
    }
    status(at) { const p = this.pic; return { reason: this.reason, way: this.way, live: this.live, why: this.why, link: this.link || null, d: this.turn.d, factor: this.turn.factor, feed: this.known === true ? 'open' : this.feed ? this.feed.state : null, map: this.known === true, w: p ? p.w : null, h: p ? p.h : null, count: this.feed ? this.feed.count : 0, age: p ? Math.round(Date.now() - p.at) : null }; }
    close() { this.unhost(); this.dropCopy(); if (this.box) this.layers.drop(this.box.ref); this.box = null; this.up = false; this.exclusive = false; this.feedFor(false); }
}
/** The sample alone, for the phone app's picture of a screen (native/hud-message/web/engine.js). */
class Preview {
    constructor(client) { this.map = new ZoomMap({ client, pictures: () => null }); }
    tick(at, cfg, on) { if (on) this.map.drawBox(cfg, D.zoomMapRect(cfg), 'sample', 1, false); else this.map.hideBox(); }
}
module.exports = { ZoomMap, Preview, Turn, crop, calOf, calText: calText2, calCfg, sizeOf, reach, moved, ends, navOf, nearFactor, frame, sample, scaleInto, SPOT, CAR, ZOOM, SHIFT, MARK, NAMES, LINKS, SIZES, PROVIDERS, MAP_W, MAP_H };
