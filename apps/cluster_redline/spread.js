'use strict';
// (1.6.100, the user: "fix it" - with many features on their first places lie on each other, and the suggested arrangement moved
// only four of them) every HUD feature that is on and stays on the HUD, apart from each other, from the layout and from the
// navigation. all(cfg): the suggested arrangement (small-hud.js) as it was where that is enough, else a place for each, as large as
// they all fit. one(cfg, key): a place for one just switched on. Both return the settings to store. What shows only for a moment
// (vehicle alerts, messages, the door, the parking radar, dangers) is left where it is: it goes over the others or hides them.
const D = require('./display-config'), S = require('./small-hud'), AB = require('./arrange-boxes');
const STEP = 8, GAP = 4, LEAST = 60;
// most: the largest size given (null: as the suggested arrangement), pair: both sides, as far from the middle; canvas: drawn in the 800 px picture
const PARTS = [
    { key: 'Headway', kind: 'headway', name: 'headway' }, { key: 'Light', kind: 'light', name: 'light' }, { key: 'Weather', kind: 'weather', name: 'weather' },
    { key: 'Turn', kind: 'turn', most: 100, pair: true }, { key: 'Blind', kind: 'turn', most: 100, pair: true }, { key: 'LaneLines', kind: 'lanes', most: 100 },
    { key: 'Dest', kind: 'nav', most: 70, canvas: true }, { key: 'Music', kind: 'music', most: 100 },
].map((o) => { const p = AB.FEATURE_PARTS.find((x) => x.key === o.key && x.kind === o.kind); return Object.assign({ prefix: p.prefix, scale: p.scale, part: p }, o); });
const list = (r) => [].concat(r || []);
const hit = (a, b) => a.x < b.x + b.w + GAP && b.x < a.x + a.w + GAP && a.y < b.y + b.h + GAP && b.y < a.y + a.h + GAP;
const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const isOn = (cfg, o) => AB.partOn(cfg, o.part) && !(o.pair && cfg[o.prefix + 'LeftHidden'] && cfg[o.prefix + 'RightHidden']);
/** Where it is: a rectangle, or those of the sides that are on. */
function rects(cfg, o) { if (!o.pair) return list(AB.rectOf(cfg, o.kind, o.key)); return ['Left', 'Right'].filter((s) => !cfg[o.prefix + s + 'Hidden']).map((s) => list(AB.rectOf(cfg, o.kind, o.key + s))[0]); }
/** Its settings for a size, at the first place. */
function first(o, size) { const v = { [o.scale]: size }; ['ScaleX', 'ScaleY'].forEach((k) => { v[o.prefix + k] = 100; }); [''].concat(o.pair ? ['Left', 'Right'] : []).forEach((s) => { v[o.prefix + s + 'OffsetX'] = v[o.prefix + s + 'OffsetY'] = 0; }); return v; }
/** About where the car shows its own speed (with room for three digits, its km/h and the line over it) and its limit sign: photos of
 *  the HUD grid (small-hud.js; the usual HUD 2026-12-26, left of the middle, not under it as guessed before 1.6.107). */
const stockSpeed = () => (D.isSmallHud() ? S.back({ x: 148, y: 153, w: 60, h: 33 }) : { x: 222, y: 328, w: 124, h: 52 });
const stockSign = () => (D.isSmallHud() ? S.back({ x: 37, y: 82, w: 46, h: 49 }) : { x: 153, y: 325, w: 55, h: 55 });
/** Whether a feature that stays on lies on it. */
const onStock = (cfg) => PARTS.some((o) => isOn(cfg, o) && rects(cfg, o).some((r) => D.overlaps(r, stockSpeed())));
/** The default design's part, from where it is drawn (on the phone too: native/hud-message/web/engine.js). */
function ownRects(cfg, key) {
    const HUD = require('./hud-draw'), at = require('./layout').placement(cfg, 'hud', HUD), top = Math.min(at.th - at.h, at.y + 30), shift = key === 'Gear' ? [-20, 40] : [0, 20];
    const b = key && require('./settings-ui').SettingsPage.prototype.partBase.call({ display: () => 'hud' }, cfg, { key }); if (!b) return [];
    const kx = at.w / HUD.W, ky = at.h / HUD.H, n = (k, v) => cfg['hud' + key + k] || v, w = b.w * n('WidthScale', 100) / 100, h = b.h * n('HeightScale', 100) / 100, cx = b.x + b.w / 2 + n('OffsetX', 0) + shift[0], cy = b.y + b.h / 2 + n('OffsetY', 0) + shift[1];
    return [{ x: Math.round(at.x + (cx - w / 2) * kx), y: Math.round(top + (cy - h / 2) * ky), w: Math.round(w * kx), h: Math.round(h * ky) }];
}
function faceRects(cfg) {
    if (cfg.hudRpmGaugeHidden || require('./redline-hud').active(cfg, 'hud')) return AB.faceRects(cfg).map((e) => e.r);
    return D.partsFor('hud', cfg).filter((p) => !D.partHidden(cfg, 'hud', p.key)).reduce((l, p) => l.concat(ownRects(cfg, p.key)), []);
}
/** Its settings as they are at first. */
function home(o) { const v = first(o, 100); Object.keys(v).forEach((k) => { if (D.defaults[k] !== undefined) v[k] = D.defaults[k]; }); return v; }
/** What stays where it is: the layout's parts and the navigation; with room to spare also what the car itself shows. */
function fixed(cfg, strict) {
    const out = [], rpm = S.rpmOnHud(cfg);
    if (rpm) { out.push(...faceRects(cfg)); if (cfg.hudDesign === 'rl-arnav' && !cfg.hudRpmGaugeHidden) { const P = D.arPlaceRect(cfg), A = D.arNavRect(cfg); if (!cfg.hudArPlaceHidden) out.push(P); if (strict && !cfg.hudArNavHidden) out.push(A); } }
    if (S.navOnHud(cfg)) [['Direction', 'hudNav'], ['Text', 'hudText'], ['Lanes', 'hudLanes']].forEach(([k, pre]) => { if (!cfg[pre + 'Hidden']) out.push(D.navRect(cfg, k)); });
    if (strict && rpm) out.push(stockSpeed(), stockSign());
    if (strict && !rpm) out.push(D.ACC_AREA, { x: D.HUD_VIEW.x, y: S.STOCK_Y, w: D.HUD_VIEW.w, h: 480 });
    return out;
}
/** The free place nearest to where it is wanted: { v, rs }, null without one. any: the one covering least instead. */
function place(cfg, o, size, taken, want, any) {
    const v = first(o, size), c = Object.assign({}, cfg, v), r0 = D.unclamped(() => (o.pair ? ['Left', 'Right'].map((s) => list(AB.rectOf(c, o.kind, o.key + s))[0]) : rects(c, o))), V = D.HUD_VIEW, L = D.isSmallHud() ? S.SMALL_LEFT : V.x, R = Math.min(V.x + V.w, o.canvas ? 800 : 1e4), B = V.y + V.h;
    const shown = o.pair ? ['Left', 'Right'].map((s) => !cfg[o.prefix + s + 'Hidden']) : [true], a = r0[0], w = a.w, h = a.h, mid = 400; let best = null, score = Infinity;
    const xs = [], ys = []; for (let y = V.y; y <= B - h; y += STEP) ys.push(y); if (!ys.length) return null; if (ys[ys.length - 1] !== B - h) ys.push(B - h);
    if (o.pair) for (let d = 6; mid - d - w >= L && mid + d + w <= R; d += STEP) xs.push(mid - d - w); else { for (let x = L; x <= R - w; x += STEP) xs.push(x); if (xs.length && xs[xs.length - 1] !== R - w) xs.push(R - w); }
    ys.forEach((y) => xs.forEach((x) => {
        const far = want.row ? (want.row > 0 ? B - h - y : y - V.y) * 9 + (o.pair ? -x : x) : Math.hypot(x + w / 2 - want.x, y + h / 2 - want.y); if (!any && far >= score) return;
        const rs = [{ x, y, w, h }].concat(o.pair ? [{ x: 2 * mid - x - w, y, w, h }] : []), use = rs.filter((r, i) => shown[i]);
        const n = any ? far / 100 + use.reduce((s, r) => s + taken.reduce((t, q) => t + over(r, q), 0), 0) : use.some((r) => taken.some((q) => hit(r, q))) ? Infinity : far;
        if (n < score) { score = n; best = { x, y, rs: use }; }
    }));
    if (!best) return null;
    const dx = Math.round(best.x - a.x), dy = Math.round(best.y - a.y); v[o.prefix + 'OffsetY'] = dy; if (o.pair) { v[o.prefix + 'LeftOffsetX'] = dx; v[o.prefix + 'RightOffsetX'] = -dx; } else v[o.prefix + 'OffsetX'] = dx;
    return { v, rs: best.rs };
}
/** The features that lie on each other, on the layout or on the navigation: their labels. */
function overlapping(cfg, still) {
    const on = PARTS.filter((o) => isOn(cfg, o)), at = on.map((o) => rects(cfg, o)); still = still || fixed(cfg, false);
    return on.filter((o, i) => at[i].some((r) => still.some((q) => D.overlaps(r, q)) || at.some((l, j) => j !== i && l.some((q) => D.overlaps(r, q))))).map((o) => o.part.label);
}
const middle = (rs) => ({ x: rs[0].x + rs[0].w / 2, y: rs[0].y + rs[0].h / 2 });
function all(cfg) {
    const base = S.arrange(cfg), c0 = Object.assign({}, cfg, base), loose = fixed(cfg, false), clear = fixed(cfg, true), apart = !overlapping(c0, loose).length, acc = D.accRect(cfg), onAcc = PARTS.some((o) => isOn(cfg, o) && rects(c0, o).some((r) => D.overlaps(r, acc))); if (apart && !onStock(c0) && !onAcc) return base;
    const on = PARTS.filter((o) => isOn(cfg, o)), most = D.isSmallHud() ? S.MOST.small : S.MOST.usual, wants = new Map(on.map((o) => [o, middle(rects(o.name ? c0 : Object.assign({}, cfg, home(o)), o))]));
    const area = (o) => rects(Object.assign({}, cfg, first(o, 100)), o).reduce((n, r) => n + r.w * r.h, 0), sizeOf = (o, z) => Math.min(z, o.most || most), orders = [on, on.slice().sort((a, b) => area(b) - area(a)), on.filter((o) => o.pair).concat(on.filter((o) => !o.pair).sort((a, b) => area(b) - area(a)))];
    // clear of what the car shows too: with the RPM screen, whose row under it may cover the car's own speed, only while not much smaller for it;
    // of its cruise control as well (what lies there is hidden while that shows) only while as large as at first
    // (quick: a size at which they are larger together than all the free room is not tried)
    const V = D.HUD_VIEW, L = D.isSmallHud() ? S.SMALL_LEFT : V.x, room = (still) => { let n = 0; for (let y = V.y + 4; y < V.y + V.h; y += 8) for (let x = L + 4; x < V.x + V.w; x += 8) if (!still.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) n += 64; return n; }, free = clear.concat(acc);
    const need = (z) => on.reduce((n, o) => n + rects(Object.assign({}, cfg, first(o, sizeOf(o, z))), o).reduce((t, r) => t + (r.w + GAP) * (r.h + GAP), 0), 0);
    const tries = [[free, 100], [clear, S.rpmOnHud(cfg) ? 80 : LEAST]].concat(apart ? [] : [[loose, LEAST]]);
    for (const [still, least] of tries) { const most2 = room(still) * 1.08; for (let z = most; z >= least; z -= 10) if (need(z) <= most2) for (const row of [0, 1, -1]) for (const order of orders) {   // near its first place, else close together from the bottom or the top
        const taken = still.slice(), out = Object.assign({}, base); let ok = true;
        for (const o of order) { const p = place(cfg, o, sizeOf(o, z), taken, row ? { row } : wants.get(o)); if (!p) { ok = false; break; } Object.assign(out, p.v); taken.push(...p.rs); }
        if (ok) return out;
    } }
    if (apart) return base;   // the car's own speed covered, for want of room
    // no room for all of them: as many as go, the rest where they cover least
    const taken = loose.slice(), out = Object.assign({}, base), rest = [];
    on.forEach((o) => { const p = place(cfg, o, sizeOf(o, LEAST), taken, wants.get(o)); if (p) { Object.assign(out, p.v); taken.push(...p.rs); } else rest.push(o); });
    rest.forEach((o) => { const p = place(cfg, o, sizeOf(o, LEAST), taken, wants.get(o), true); if (p) { Object.assign(out, p.v); taken.push(...p.rs); } });
    return out;
}
/** A place for a feature just switched on (cfg: with it on) that was never moved and lies on something: its settings, else null. */
function one(cfg, key) {
    const o = PARTS.find((x) => x.key === key.replace(/(Left|Right)$/, '')); if (!o || !isOn(cfg, o)) return null;
    const zero = first(o, 100); if (Object.keys(zero).some((k) => /Offset/.test(k) && (cfg[k] || 0) !== (D.defaults[k] || 0))) return null;
    const mine = rects(cfg, o), others = PARTS.filter((x) => x !== o && isOn(cfg, x)).reduce((l, x) => l.concat(rects(cfg, x)), []), taken = fixed(cfg, false).concat(others); if (!mine.some((r) => taken.some((q) => D.overlaps(r, q)))) return null;
    const now = cfg[o.scale] || 100; for (let z = now; z >= Math.min(now, LEAST); z -= 10) { const p = place(cfg, o, z, taken, middle(mine)); if (p) return p.v; } return null;
}
module.exports = { stockSign, all, one, overlapping, onStock, stockSpeed, ownRects, PARTS };
