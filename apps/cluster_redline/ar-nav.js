'use strict';
// The AR navigation HUD layout's arrow (1.5.60, the user; docs/NAV-AR-TURN-PLAN.ko.md, mockup img/nav-ar-turn/ar-layout-200m.gif):
// arrowheads one after another flowing along the path (the user's photo), in a light perspective.
//   - No guidance, or the next turn farther than NEAR_M: a straight arrow.
//   - A left / right turn inside NEAR_M (100 m; 1.5.60 the user: not 200): the turn, its bend coming closer as the distance falls (only the straight part
//     before the bend shortens; the part after it keeps its length).
//   - At the junction the guidance moves on: the arrow straightens by what the car has turned (the yaw rate summed,
//     else the GPS heading change, else in TURN_GUESS_MS), then a straight arrow for DONE_MS; a next turn inside NEAR_M
//     then shows at once, coming closer.
//   - (the user) No guidance at all: the arrow follows the steering wheel (left positive, as Live Data reads it): bent
//     towards where the wheel points, STEER_DEAD ° of play (1.5.61: about 6 ° at rest on the user's car), STEER_DEG ° of the wheel for each degree of the bend.
// The car sends no junction angle: a turn's angle comes from its kind (slight 45, turn 90, hard 135, U-turn 180).
const NEAR_M = 100, PRE_FULL = 3.6, ARRIVE_M = 40, START_M = 30, DONE_MS = 1000, TURN_MAX_MS = 20000, TURN_GUESS_MS = 3000, YAW_TTL = 1000, MAX_DT = 0.5;
const STEER_DEAD = 10, STEER_DEG = 3, STEER_MAX = 90;
const W = 480, H = 200;
const ANGLES = { SLIGHT: 45, HARD: 135, UTURN: 180 };
/** The turn a maneuver asks for: {side: -1 left / 1 right, deg} or null (straight, a lane change, arrival...). */
function angleOf(m) {
    const s = String(m || ''), side = /LEFT$/.test(s) ? -1 : /RIGHT$/.test(s) ? 1 : 0;
    if (!side || /^(LANE|ARRIVAL)_/.test(s)) return null;
    if (/^KEEP_/.test(s)) return { side, deg: 30 };
    const kind = /^(SLIGHT|HARD|UTURN)_/.exec(s);
    return { side, deg: kind ? ANGLES[kind[1]] : 90 };
}
function metres(text) {
    const m = /^\s*([\d.,]+)\s*([a-zA-Z]*)/.exec(String(text || '')); if (!m) return null;
    const n = parseFloat(m[1].replace(',', '.')), u = m[2] || 'm';
    if (!isFinite(n)) return null;
    return /^km$/i.test(u) ? n * 1000 : /^mi$/i.test(u) ? n * 1609.344 : /^ft$/i.test(u) ? n * 0.3048 : /^yd$/i.test(u) ? n * 0.9144 : n;
}
function turned(a, b) { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }
const STRAIGHT = { side: 0, turn: 0, pre: 0 };
class ArNav {
    constructor() { this.reset(); }
    reset() { this.cum = 0; this.yaw = null; this.yawAt = null; this.lastAt = null; this.heading = null; this.near = null; this.turning = null; this.doneAt = null; }
    /** How far the car has turned since a start {cum, heading, at} (degrees, whatever the side). */
    done(s, now) {
        if (this.yawAt !== null && now - this.yawAt <= YAW_TTL && s.cum !== null) return Math.abs(this.cum - s.cum);
        if (this.heading !== null && s.heading !== null) return Math.abs(turned(s.heading, this.heading));
        return null;
    }
    start(now) { return { cum: this.yawAt !== null && now - this.yawAt <= YAW_TTL ? this.cum : null, heading: this.heading, at: now }; }
    /** One worker tick: nav (controller.navigation), yaw (°/s or null), heading (° or null), steer (the wheel, °, or null).
     *  Returns the arrow: {side, turn, pre} (free: 1 when it follows the wheel). */
    tick(now, nav, yaw, heading, steer) {
        if (typeof yaw === 'number' && isFinite(yaw)) { this.yaw = yaw; this.yawAt = now; }
        if (this.lastAt !== null && now > this.lastAt && this.yawAt !== null && now - this.yawAt <= YAW_TTL) this.cum += this.yaw * Math.min(MAX_DT, (now - this.lastAt) / 1000);
        this.lastAt = now; this.heading = typeof heading === 'number' && isFinite(heading) ? heading : null;
        const man = nav && nav.visible && nav.maneuver ? String(nav.maneuver) : null, m = man ? metres(nav.distanceText) : null, a = angleOf(man);
        // the guidance moved on (another maneuver, the distance back up, or none) right at the turn: the car turns now
        const n = this.near;
        if (n && (man !== n.man || m === null || m > n.m + 50)) {
            if (n.m <= ARRIVE_M && !this.turning) { this.turning = { side: n.side, deg: n.deg, from: n.from || this.start(now), at: now }; this.doneAt = null; }
            this.near = null;
        }
        if (this.turning) {
            const t = this.turning, d = this.done(t.from, now), got = d !== null ? d : t.deg * (now - t.at) / TURN_GUESS_MS;
            t.left = Math.max(0, t.deg - got);
            if (t.left <= 4 || now - t.at > TURN_MAX_MS) { this.turning = null; this.doneAt = now; }
        }
        if (a && m !== null && m <= NEAR_M && !this.turning) {
            if (!this.near || this.near.man !== man) this.near = { man, side: a.side, deg: a.deg, m, from: null };
            this.near.m = m; if (m <= START_M && !this.near.from) this.near.from = this.start(now);
        } else if (!this.turning && this.near && (!a || m === null || m > NEAR_M)) this.near = null;
        const q = (v) => Math.round(v / 5) * 5;
        if (this.turning) return { side: this.turning.side, turn: q(this.turning.left), pre: 0 };
        if (this.doneAt !== null && now - this.doneAt < DONE_MS) return STRAIGHT;
        this.doneAt = null;
        if (this.near) {
            // turning already before the guidance moves on: straighten as the car turns
            const k = this.near, d = k.from ? this.done(k.from, now) : null, left = Math.max(0, k.deg - (d !== null && d > 10 ? d : 0));
            return { side: k.side, turn: q(left), pre: Math.round(Math.min(1, k.m / NEAR_M) * PRE_FULL * 10) / 10 };
        }
        if (!man && typeof steer === 'number' && isFinite(steer) && Math.abs(steer) > STEER_DEAD) {
            const turn = q(Math.min(STEER_MAX, (Math.abs(steer) - STEER_DEAD) / STEER_DEG));
            if (turn > 0) return { side: steer > 0 ? -1 : 1, turn, pre: 0, free: 1 };
        }
        return STRAIGHT;
    }
}
// ---- the picture: along the path navar.py draws (docs/img/nav-ar-turn), on the app's canvas ----
const SEG = 0.1, R = 1.6, ARM = 1.7;   // (a U-turn's arm shorter: it comes back towards the driver)
/** The path's points [{x, z, th}] and its drawn end index. */
function path(pre, turn, side) {
    const ang = turn * Math.PI / 180, arm = turn > 100 ? ARM * 0.45 : ARM, end = Math.max(4.0, pre + R * ang + arm), pts = [{ x: 0, z: 0, th: 0 }];
    for (let s = 0; s < end + 0.5; s += SEG) {
        const p = pts[pts.length - 1]; let th = p.th;
        if (s >= pre && Math.abs(th) < ang) th = Math.max(-ang, Math.min(ang, th + (SEG / R) * (side > 0 ? 1 : -1)));
        pts.push({ x: p.x + Math.sin(th) * SEG, z: p.z + Math.cos(th) * SEG, th });
    }
    return { pts, end: Math.round(end / SEG) };
}
// (the user's photo, the S-Class AR look) not one ribbon but swept-back arrowheads one after another along the path,
// pale cyan with a blue rim and glow, flowing on towards the turn: five of them (COUNT), moved a PHASES-th of their gap at each phase.
const PHASES = 8, PHASE_MS = 100, COUNT = 5, PALE = [205, 245, 255], RIM = [40, 170, 255];
// (the user) the closer the turn, the deeper the colour: pale at NEAR_M, deep at the junction and while turning; a
// straight arrow keeps the pale one. (the user) In the navigation's own colour (navColor: the stock arrow's), blue by default.
const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
const rgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** The four colours for a navigation colour (#rrggbb): {pale, rim, deep, deepRim}; the default (no colour) as before. */
function colours(hex) {
    const c = rgb(hex); if (!c) return { pale: PALE, rim: RIM, deep: [60, 175, 255], deepRim: [0, 80, 220] };
    return { pale: mix(c, [255, 255, 255], 0.72), rim: c, deep: mix(c, [255, 255, 255], 0.15), deepRim: mix(c, [0, 0, 0], 0.5) };
}
/** 0 (pale) .. 1 (deep) for an arrow {side, turn, pre}. */
function depth(v) { return v.side && v.turn && !v.free ? Math.max(0, Math.min(1, 1 - (v.pre || 0) / PRE_FULL)) : 0; }
// one arrowhead, standing up to the driver as in the photo (not laid flat on the road): along the path u, across it v;
// the tip at u 0.55, the wing tips at u -0.5, the notch at -0.05
const DART = [[0.55, 0], [-0.5, -0.6], [-0.05, 0], [-0.5, 0.6]];
/** The arrow ({side, turn, pre}) at w x h, phase 0..PHASES-1 for the flow, on canvas cv (cleared by the caller). */
function paint(cv, v, w, h, phase) {
    const side = v.side || 0, turn = side ? v.turn || 0 : 0, unit = h / 5.4, x0 = w / 2 - side * w * 0.14 * Math.min(90, turn) / 90, y0 = h * 0.93;
    const proj = (X, Z) => { const f = 1 / (1 + Z * 0.07); return [x0 + X * unit * 1.9 * f, y0 - Z * unit * 0.82 * f]; };
    const { pts, end } = path(v.pre || 0, turn, side), last = end * SEG, at = (s) => pts[Math.max(0, Math.min(pts.length - 1, Math.round(s / SEG)))];
    // (the user) five arrowheads, evenly along the path, flowing on: one fades out at the end while the next fades in
    const gap = (last - 0.35) / COUNT;
    const d = depth(v), C = colours(v.color), pale = mix(C.pale, C.deep, d), rim = mix(C.rim, C.deepRim, d);
    for (let k = 0; k < COUNT; k++) {
        const s = 0.35 + (k + (phase || 0) / PHASES) * gap;
        const p = at(s), q = at(s + 0.1), P = proj(p.x, p.z), Q = proj(q.x, q.z), N = proj(at(s + gap).x, at(s + gap).z);
        let dx = Q[0] - P[0], dy = Q[1] - P[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const f = 1 / (1 + p.z * 0.07), len = Math.min(Math.hypot(N[0] - P[0], N[1] - P[1]) * 1.1, unit * 1.6 * f), wide = unit * 1.05 * f;
        const u = (s - 0.35) / gap, fade = Math.min(1, u * 1.4, (COUNT - u) * 1.4); if (fade <= 0) continue;   // (u: 0..COUNT along the five places)
        const dart = (k, du) => DART.map(([u, n]) => { u = u * k + (du || 0); n *= k; return [P[0] + dx * u * len - dy * n * wide, P[1] + dy * u * len + dx * n * wide]; });
        cv.fill(dart(1.32), rim.concat([Math.round(45 * fade)]));
        cv.fill(dart(1.12), rim.concat([Math.round(255 * fade)]));
        cv.fill(dart(0.96, 0.04), pale.concat([Math.round(255 * fade)]));
    }
    return cv;
}
const phaseAt = (now) => Math.floor(now / PHASE_MS) % PHASES;
/** A painter for the render cache: {W, H, draw(v) -> Canvas}. */
function painter(w, h) {
    const { Canvas } = require('./kit/canvas');
    // (1.5.61, the user's probe-3: ar-nav.js made 60-110 MB of canvases every 30 s, a new 480 x 200 one at each step of
    // the flow) into(): drawn on the render cache's own cleared picture, nothing allocated
    return { W: w, H: h, into: (cv, v) => paint(cv, v, w, h, v.phase || 0), draw: (v) => { const cv = new Canvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); cv.clear([0, 0, 0, 0]); return paint(cv, v, w, h, v.phase || 0); } };
}
/** Where the arrow goes on the HUD (800 x 480): under the layout, in the middle, as in the mockup. */
function rect() { return { x: 160, y: 226, w: W, h: H }; }
/** (hud-compose / render-state) the arrow while the AR navigation layout shows: {v, r, key} or null. */
function view(state) {
    const c = state.config; if (state.renderRpm === false || c.hudDesign !== 'rl-arnav' || c.hudRpmGaugeHidden || !require('./redline-hud').active(c)) return null;
    const a = (state.aux || {}).arNav || STRAIGHT_VIEW, r = rect(c), v = { side: a.side, turn: a.turn, pre: a.pre, free: a.free ? 1 : 0, phase: a.phase || 0, color: require('./display-config').NAV_COLORS[c.navColor] || null };
    return { v, r, key: [v.side, v.turn, v.pre, v.free, v.phase, v.color, r.x, r.y, r.w, r.h] };
}
const SAMPLE = { side: -1, turn: 90, pre: 1.8, phase: 2 }, STRAIGHT_VIEW = { side: 0, turn: 0, pre: 0, phase: 0 };
module.exports = { view, STRAIGHT_VIEW, ArNav, angleOf, metres, path, paint, painter, rect, phaseAt, depth, colours, SAMPLE, NEAR_M, PRE_FULL, DONE_MS, W, H };
