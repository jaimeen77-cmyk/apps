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
//     towards where the wheel points, STEER_DEAD ° of play (1.5.62, the user: from about the 45 ° of turning into a road), then the darts bend one at a time (45 °, then 90 °).
// The car sends no junction angle: a turn's angle comes from its kind (slight 45, turn 90, hard 135, U-turn 180).
const NEAR_M = 100, PRE_FULL = 4, PRE_U = 3, PRE_U_MIN = 1, ARRIVE_M = 40, START_M = 40, JUMP_M = 20, DONE_MS = 1000, TURN_MAX_MS = 8000, TURN_GUESS_MS = 3000, YAW_TTL = 1000, MAX_DT = 0.5;
const STEER_DEAD = 45, STEER_MID = 150, STEER_FULL = 300, STEER_U = 420, U_TURNED = 100;
// (1.5.63, the user: "after a left turn a diagonal arrow for a long while"; "a turn 30 m after a turn showed straight")
// a turn is done when the car has turned 70 % of it, or turned 40 % with the wheel back (under 60 °), or after 8 s;
// the next guided turn ends it at once when it is 60 m away or the car has turned half of this one
const DONE_PART = 0.7, BACK_PART = 0.4, WHEEL_BACK = 60, NEXT_M = 60;
// its size at 100 %: (1.5.62, the user: 1.5.60's 480 x 200 too big) 300 x 200, then (1.6.105, the user: empty room on every
// side) BOX, the part of it that some arrow draws on: the widest is a turn just before the car, a little past 90 ° (45-255),
// the tallest the straight arrow (45-181). tests/cluster_redline/ar-nav-layout.test.js holds every arrow inside
const BOX = { x: 44, y: 44, w: 212, h: 142 }, FULL_H = 200, W = BOX.w, H = BOX.h;
const ANGLES = { SLIGHT: 45, HARD: 135, UTURN: 180 };
/** The turn a maneuver asks for: {side: -1 left / 1 right, deg} or null (straight, a lane change, arrival...). */
function angleOf(m) {
    const s = String(m || ''), side = /LEFT$/.test(s) ? -1 : /RIGHT$/.test(s) ? 1 : 0;
    if (!side || /^(LANE|ARRIVAL)_/.test(s)) return null;
    if (/^KEEP_/.test(s)) return { side, deg: 45 };   // (1.5.62, the user: a merge feels like one, 45 °)
    const kind = /^(SLIGHT|HARD|UTURN)_/.exec(s);
    return { side, deg: kind ? ANGLES[kind[1]] : 90 };
}
/** (1.5.63, the helper's root SteeringAngle, the user's ar.log) the wheel angle in a 7-byte ActualSteeringAngleDriver
 *  payload: crc, alive, the angle low byte first (0x8000 straight, 0.04395 ° a step, left positive), or null. */
function wheelOf(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]{8,}$/i.test(hex)) return null;
    const r = parseInt(hex.slice(4, 6), 16) | (parseInt(hex.slice(6, 8), 16) << 8);
    if (r === 0xffff) return null;
    const d = (r - 32768) * 0.04395; return Math.abs(d) <= 900 ? Math.round(d * 10) / 10 : null;
}
function metres(text) {
    const m = /^\s*([\d.,]+)\s*([a-zA-Z]*)/.exec(String(text || '')); if (!m) return null;
    const n = parseFloat(m[1].replace(',', '.')), u = m[2] || 'm';
    if (!isFinite(n)) return null;
    return /^km$/i.test(u) ? n * 1000 : /^mi$/i.test(u) ? n * 1609.344 : /^ft$/i.test(u) ? n * 0.3048 : /^yd$/i.test(u) ? n * 0.9144 : n;
}
function turned(a, b) { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }
const STRAIGHT = { side: 0, turn: 0, pre: 0 };
// (1.5.62, the user's sketches) how many of the five arrowheads are past the corner as the turn comes closer: a turn
// (90 °, 45 °) 1 at 100 m, 2 at 80 m, 3 at 50 m, 4 at 30 m; a U-turn across the top then down, all past it at 30 m.
// pre: the arrowhead units before the corner.
// (1.5.62, the user: "the 34 m U-turn shows only three") a U-turn keeps one dart going up: the whole U (up, across, down) shows
function preOf(m, deg) { const u = deg >= 160, v = u ? PRE_U_MIN + (m - 30) / 35 : (m - 10) / 22.5; return Math.round(Math.max(u ? PRE_U_MIN : 0, Math.min(u ? PRE_U : PRE_FULL, v)) * 10) / 10; }
class ArNav {
    constructor() { this.reset(); }
    reset() { this.wheelFrom = null; this.cum = 0; this.yaw = null; this.yawAt = null; this.lastAt = null; this.heading = null; this.near = null; this.turning = null; this.doneAt = null; }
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
        const wheel = typeof steer === 'number' && isFinite(steer) ? steer : null;
        const man = nav && nav.visible && nav.maneuver ? String(nav.maneuver) : null, m = man ? metres(nav.distanceText) : null, a = angleOf(man);
        // the guidance moved on (another maneuver, the distance back up, or none) right at the turn: the car turns now
        const n = this.near;
        // (1.5.63, the user's ar.log: RIGHT 10 m then RIGHT 60 m is the next turn) a jump back up of 20 m is a new one
        if (n && (man !== n.man || m === null || m > n.m + JUMP_M)) {
            if (n.m <= ARRIVE_M && !this.turning) { this.turning = { side: n.side, deg: n.deg, from: n.from || this.start(now), at: now }; this.doneAt = null; }
            this.near = null;
        }
        // the next guided turn inside 100 m (also while turning: two turns close together)
        if (a && m !== null && m <= NEAR_M) {
            if (!this.near || this.near.man !== man) this.near = { man, side: a.side, deg: a.deg, m, from: null };
            this.near.m = m; if (m <= START_M && !this.near.from) this.near.from = this.start(now);
        } else if (this.near && (!a || m === null || m > NEAR_M)) this.near = null;
        if (this.turning) {
            const t = this.turning, d = this.done(t.from, now), got = d !== null ? d : t.deg * (now - t.at) / TURN_GUESS_MS;
            t.left = Math.max(0, t.deg - got);
            const back = wheel !== null && Math.abs(wheel) < WHEEL_BACK && got >= t.deg * BACK_PART && now - t.at > 500;
            const next = this.near && (this.near.m <= NEXT_M || got >= t.deg * 0.5);
            if (got >= t.deg * DONE_PART || back || next || now - t.at > TURN_MAX_MS) { this.turning = null; this.doneAt = next ? null : now; }
        }
        const q = (v) => Math.round(v / 5) * 5;
        if (this.turning) return { side: this.turning.side, turn: q(this.turning.left), pre: 0 };
        if (this.near) {
            this.doneAt = null;
            // turning already before the guidance moves on: straighten as the car turns
            // (1.5.63, the user's ar.log: the guidance stuck at 10 m while the car had turned) turned 70 %, or 40 % with the
            // wheel back: straight
            const k = this.near, d = k.from ? this.done(k.from, now) : null, over = d !== null && (d >= k.deg * DONE_PART || d >= k.deg * BACK_PART && wheel !== null && Math.abs(wheel) < WHEEL_BACK && k.m <= ARRIVE_M);
            const left = over ? 0 : Math.max(0, k.deg - (d !== null && d > 10 ? d : 0));
            return { side: k.side, turn: q(left), pre: preOf(k.m, k.deg) };
        }
        if (this.doneAt !== null && now - this.doneAt < DONE_MS) return STRAIGHT;
        this.doneAt = null;
        // (1.5.63, the user: "guidance off, a 90° turn showed nothing") the wheel is followed whenever no guided turn is
        // near, with guidance on too
        if (wheel !== null && Math.abs(wheel) > STEER_DEAD) {
            if (this.wheelFrom === null) this.wheelFrom = this.start(now);
            const a2 = Math.abs(wheel), side = wheel > 0 ? -1 : 1, d = this.done(this.wheelFrom, now);
            // (the user: "the U-turn shape without guidance") near full lock (420 °) and, with the yaw rate or the heading,
            // 100 ° turned already: the U (a tight 90 ° corner at full lock stays a turn)
            if (a2 >= STEER_U && (d === null || d >= U_TURNED)) return { side, turn: 180, pre: PRE_U_MIN, free: 1 };
            // (1.5.62, the user: "one dart at a time from 45°, the 90° too") wheel 45-150°: 1 to 4 darts bent 45°, then
            // 150-300°: 1 to 4 darts bent 90° (the corner up top, as a guided turn)
            const two = a2 >= STEER_MID, t = Math.min(1, two ? (a2 - STEER_MID) / (STEER_FULL - STEER_MID) : (a2 - STEER_DEAD) / (STEER_MID - STEER_DEAD));
            return { side, turn: two ? 90 : 45, pre: Math.round((PRE_FULL - 3.1 * t) * 10) / 10, free: 1 };
        }
        this.wheelFrom = null;
        return STRAIGHT;
    }
}
// ---- the picture (1.5.62, the user's sketches): five arrowheads one unit apart on a path with a sharp corner ----
// straight up for pre units, then the arm at the turn's angle (90 ° across, 45 ° slanting in); a U-turn goes up, across
// for U_ACROSS and back down. Each arrowhead points along its part of the path.
const U_UP = 2, U_ACROSS = 1.5, ARM = 9, U_COUNT = 6;   // (1.5.62, the user: "the U-turn's shape?") a U-turn: the whole U always, 2 up, 1.5 across, down; six darts
/** The path's parts [[heading ° (0 up, + right), length]]. */
function path(pre, turn, side) {
    const parts = [[0, turn >= 160 && side ? U_UP : pre]];   // a U-turn: its closeness in the colour only
    if (!side || !turn) parts[0][1] = pre + ARM;
    else if (turn >= 160) { parts.push([side * 90, U_ACROSS]); parts.push([side * 180, ARM]); }
    else parts.push([side * turn, ARM]);
    return parts;
}
/** The point s along the path: {x, y (up), h (heading)}. */
function along(parts, s) {
    let x = 0, y = 0;
    for (let i = 0; i < parts.length; i++) {
        const h = parts[i][0], l = parts[i][1], r = h * Math.PI / 180;
        if (s <= l || i === parts.length - 1) return { x: x + Math.sin(r) * s, y: y + Math.cos(r) * s, h };
        x += Math.sin(r) * l; y += Math.cos(r) * l; s -= l;
    }
    return { x, y, h: 0 };
}
// (the user) not one ribbon but swept-back arrowheads one after another, flowing on towards the turn: five (COUNT),
// moved a PHASES-th of a unit at each phase; the far one fades out as the next fades in.
const PHASES = 8, PHASE_MS = 300, COUNT = 5;   // (1.5.66, the user) 0.2 s: half the redraws; (1.5.67) 0.3 s; (1.5.88, the user) 0.1 s again: the CPU's causes fixed in 1.5.84-1.5.87; (1.5.91, the user: the CPU too high) 0.3 s again
// one arrowhead: along the path u, across it v; the tip at u 0.55, the wing tips at u -0.5, the notch at -0.05
const DART = [[0.55, 0], [-0.5, -0.6], [-0.05, 0], [-0.5, 0.6]];
const mix = (a, b, k) => a.map((x, i) => Math.round(x + (b[i] - x) * k));
const rgb = (hex) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
// the colour more saturated: its lesser channels pushed down from its strongest (white stays white)
const saturate = (c, k) => { const M = Math.max.apply(null, c); return c.map((x) => Math.max(0, Math.round(M - (M - x) * (1 + k)))); };
/** The colours for a navigation colour (#rrggbb, blue by default): {pale, rim, deep, deepRim}. (1.5.62, the user: "too
 *  pale, it looks white") no white mixed in: the navigation colour itself far away (and following the wheel), more
 *  saturated near the turn, each with a darker rim. */
function colours(hex) {
    const c = rgb(hex) || [55, 198, 255], d = saturate(c, 0.6);
    return { pale: c, rim: mix(c, [0, 0, 0], 0.35), deep: d, deepRim: mix(d, [0, 0, 0], 0.5) };
}
/** 0 (light) .. 1 (deep) for an arrow {side, turn, pre}: the closer the turn, the deeper; straight or following the wheel: light. */
function depth(v) { const u = v.turn >= 160, lo = u ? PRE_U_MIN : 0, hi = u ? PRE_U : PRE_FULL; return v.side && v.turn && !v.free ? Math.max(0, Math.min(1, 1 - ((v.pre || 0) - lo) / (hi - lo))) : 0; }
/** The arrow ({side, turn, pre, free, color}) at w x h, phase 0..PHASES-1, on canvas cv (cleared by the caller). */
/** The highest the darts reach on a path (in darts, the flow included). */
function topOf(parts, n) { let m = 0; for (let s = 0; s <= n; s += 0.25) m = Math.max(m, along(parts, s).y); return m; }
function paint(cv, v, w, h, phase) {
    // (1.5.64) the dong name is its own part (placeView): the arrow has the whole picture
    const side = v.side || 0, t0 = side ? v.turn || 0 : 0, turn = t0 > 140 && t0 < 160 ? 140 : t0, big = h / BOX.h, top = -BOX.y * big, ah = FULL_H * big;
    // (1.6.105) a U-turn straightening passes 155-145 ° for a moment: drawn as 140 °, else its last dart leaves the box
    const parts = path(v.pre || 0, turn, side), unit = ah / 6.2, x0 = w / 2 - side * unit * (turn >= 160 ? 1.3 : turn > 60 ? 1.5 : turn > 20 ? 1 : 0), y0 = top + ah * 0.93;
    // (1.5.62, the user: "the arrow aligned up"; "the 45° one went past the line") every guided arrow's top on one line,
    // the straight arrow's: the corner of a turn stays up there, closer only fewer darts below it and more past it
    const n = side && turn >= 160 ? U_COUNT : COUNT, lift = COUNT - topOf(parts, n);
    const d = depth(v), C = colours(v.color), pale = mix(C.pale, C.deep, d), rim = mix(C.rim, C.deepRim, d);
    for (let k = 0; k < n; k++) {
        const s = 0.5 + k + (phase || 0) / PHASES, u = s - 0.5, fade = Math.min(1, (u + 0.001) * 1.6, (n - u) * 1.6); if (fade <= 0) continue;
        const p = along(parts, s), py = p.y + lift, f = 1 / (1 + py * 0.05), X = x0 + p.x * unit * f, Y = y0 - py * unit * 0.95 * f, r = p.h * Math.PI / 180;
        const dx = Math.sin(r), dy = -Math.cos(r), len = unit * 0.62 * f, wide = unit * 0.62 * f;
        const dart = (kk, du) => DART.map(([a, n]) => { a = a * kk + (du || 0); n *= kk; return [X + dx * a * len - dy * n * wide, Y + dy * a * len + dx * n * wide]; });
        cv.fill(dart(1.32), rim.concat([Math.round(45 * fade)]));
        cv.fill(dart(1.12), rim.concat([Math.round(255 * fade)]));
        cv.fill(dart(0.96, 0.04), pale.concat([Math.round(255 * fade)]));
    }
    return cv;
}
const phaseAt = (now) => Math.floor(now / PHASE_MS) % PHASES;
// (1.5.65, the user) the streaks stand still while the car stands (under 1 km/h): no redraw then; unknown speed: they move
const phaseWhile = (now, kmh, last) => typeof kmh === 'number' && kmh < 1 ? (last || 0) : phaseAt(now);
/** A painter for the render cache: {W, H, draw(v) -> Canvas}. */
function painter(w, h) {
    const { Canvas } = require('./kit/canvas');
    // (1.5.61, the user's probe-3: ar-nav.js made 60-110 MB of canvases every 30 s, a new 480 x 200 one at each step of
    // the flow) into(): drawn on the render cache's own cleared picture, nothing allocated
    return { W: w, H: h, into: (cv, v) => paint(cv, v, w, h, v.phase || 0), draw: (v) => { const cv = new Canvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); cv.clear([0, 0, 0, 0]); return paint(cv, v, w, h, v.phase || 0); } };
}
/** Where the arrow goes on the HUD (800 x 480): its own place and size (HUD position / size: AR navigation). */
function rect(c) { return require('./display-config').arNavRect(c || {}); }
/** (hud-compose / render-state) the arrow while the AR navigation layout shows: {v, r, key} or null. */
function view(state) {
    const c = state.config; if (state.renderRpm === false || c.hudDesign !== 'rl-arnav' || c.hudRpmGaugeHidden || !require('./redline-hud').active(c)) return null;
    const a = (state.aux || {}).arNav || STRAIGHT_VIEW, r = rect(c), nav = state.navigation, guided = !!(nav && nav.visible && nav.maneuver);
    const v = { side: a.side, turn: a.turn, pre: a.pre, free: a.free ? 1 : 0, phase: a.phase || 0, color: require('./display-config').NAV_COLORS[c.navColor] || null };
    return { v, r, key: [v.side, v.turn, v.pre, v.free, v.phase, v.color, r.iw || r.w, r.ih || r.h, r.x, r.y, r.w, r.h] };
}
/** (1.5.62, the user) the dong name while there is no guidance (the helper's currentLocation); (1.5.64, the user) its own
 *  place and size (HUD position / size: AR dong name): {v: {place}, r, key} or null. */
function placeView(state) {
    const c = state.config; if (c.hudArPlaceHidden || !view(state)) return null;
    const nav = state.navigation, guided = !!(nav && nav.visible && nav.maneuver), p = (state.aux || {}).place;
    if (guided && !(state.aux || {}).placeAlways || typeof p !== 'string' || !p) return null;   // (1.5.66) shown while the layout is edited
    const r = require('./display-config').arPlaceRect(c);
    return { v: { place: p }, r, key: ['place', p, r.iw || r.w, r.ih || r.h, r.x, r.y, r.w, r.h] };
}
/** The dong name's painter: white bold, as large as the part allows (drawn on the cache's cleared picture). */
function placePainter(w, h) {
    const paintText = (cv, v) => { const o = { font: 'bold', literal: true }; let size = Math.round(h * 0.8); while (size > 8 && cv.textWidth(v.place, size, o) > w * 0.98) size--; const dx = size * 0.03; [0, -dx, dx].forEach((d) => cv.text(v.place, w / 2 + d, Math.round(h * 0.8), size, '#f4f7fb', { align: 'center', font: 'bold', literal: true, pair: d ? 2 : 0 })); return cv; };   // (1.5.113, the user: the Korean darker) drawn thicker
    return { W: w, H: h, into: paintText, draw: (v) => { const { Canvas } = require('./kit/canvas'), cv = new Canvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); cv.clear([0, 0, 0, 0]); return paintText(cv, v); } };
}
const SAMPLE = { side: -1, turn: 90, pre: 1.8, phase: 2 }, STRAIGHT_VIEW = { side: 0, turn: 0, pre: 0, phase: 0 };
module.exports = { view, placeView, placePainter, STRAIGHT_VIEW, ArNav, angleOf, wheelOf, metres, preOf, path, along, paint, painter, rect, phaseAt, phaseWhile, depth, colours, SAMPLE, NEAR_M, PRE_FULL, PRE_U, PRE_U_MIN, DONE_MS, W, H };
