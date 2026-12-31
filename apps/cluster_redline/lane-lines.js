'use strict';
// Lane lines on the HUD (1.3.77): the lines either side of the car as the front camera sees them, read through Cluster
// Redline's root helper (native/redline-lead 0.2.0: LaneBoundaries 0xD024, which this app's uid is refused). A small
// picture: the two lines in perspective and the car between them; a line the car comes within 15 cm of turns amber, one
// it is over turns red (not while the turn signal is on towards it: a lane change). Solid, dashed, double; white or
// yellow as the camera reports. Drawn just above the headway badge, at its size (HUD lamps → Lane lines).
const { LeadHelper } = require('./lead-helper');
// NEAR_M 0.15 (1.3.78): with 0.3 a car 30 cm off a 3 m lane's centre was already amber (the user's capture)
// NEAR_LOW_M (1.3.95): the default step; NEAR_M is 'normal'
const HOLD_MS = 3000, NEAR_LOW_M = 0.05, NEAR_HOLD_MS = 700, NEAR_RELEASE_M = 0.1, NEAR_KMH = 30;
const HALF_CAR = 0.95, NEAR_M = 0.15, STALE_MS = 1200, W = 112, H = 84;
const TYPES = { 1: 'dashed', 2: 'solid', 3: 'dotted', 4: 'edge', 5: 'double', 6: 'double', 7: 'double', 8: 'double', 9: 'edge' };
/** The lines of the car's own lane: {left, right, width} (each {y, type, color, margin} or null) from the helper's list. */
function egoLines(data) {
    if (!data || !Array.isArray(data.lines)) return null;
    let left = null, right = null;
    data.lines.forEach((l) => {
        if (typeof l.y !== 'number') return;
        const y = typeof l.x === 'number' && typeof l.angle === 'number' && Math.abs(l.angle) < 30 ? l.y - l.x * Math.tan(l.angle * Math.PI / 180) : l.y;
        if (y > 0 && (!left || y < left.y0)) left = Object.assign({}, l, { y0: y });
        if (y < 0 && (!right || y > right.y0)) right = Object.assign({}, l, { y0: y });
    });
    // y is sent at the line's point x metres ahead (6-12 m); at the car: back along the line's heading (angle, degrees,
    // + the line running to the left ahead; checked on the user's captures: turned right, both lines about +4 degrees)
    const at0 = (l) => (typeof l.x === 'number' && typeof l.angle === 'number' && Math.abs(l.angle) < 30 ? l.y - l.x * Math.tan(l.angle * Math.PI / 180) : l.y);
    const side = (l, sign) => (l ? { y: Math.round(at0(l) * 100) / 100, slope: typeof l.angle === 'number' && Math.abs(l.angle) < 30 ? Math.round(Math.tan(l.angle * Math.PI / 180) * 1000) / 1000 : 0, type: TYPES[l.type] || 'solid', color: l.color === 2 ? 'yellow' : 'white', margin: Math.round((sign * at0(l) - HALF_CAR) * 100) / 100 } : null);
    return { left: side(left, 1), right: side(right, -1), width: typeof data.width === 'number' ? data.width : null };
}
/** A side's state: 'over' (the car on the line), 'near' (within 15 cm), 'ok'; 'change' with the turn signal towards it. */
function levelOf(s, signal) {
    if (!s) return null;
    const l = s.margin < 0 ? 'over' : s.margin < NEAR_M ? 'near' : 'ok';
    return l !== 'ok' && signal ? 'change' : l;
}
class LaneLines {
    constructor(clock, connect) {
        this.clock = clock || Date.now; this.last = null; this.at = null; this.rx = 0;
        this.helper = new LeadHelper((m, now) => { if (m.lane) { this.rx = m.lane.rx || 0; if (m.lane.data && typeof m.lane.at === 'number' && m.at - m.lane.at < STALE_MS) { this.last = m.lane.data; this.at = now; } } }, this.clock, connect);
    }
    sync(on) { this.helper.sync(on, this.clock()); if (!on) { this.last = null; this.at = null; this.held = {}; this.good = null; } }
    /** What the HUD shows now, or null: {left, right, width, levels: {left, right}}; indicator: 'left' / 'right' / 'off';
     *  o: {speed (km/h or null), sensitivity: 'off' | '1' | '5' | '10' (cm; 1.4.41, the user) | 'low' (5) | 'normal' (15)} (1.3.95). */
    read(now, indicator, o) {
        // (1.3.95) lines lost (no list, or none seen: 38 % of the user's town driving) for up to 3 s: the last ones kept on the
        // HUD as they were, without warnings (an old place warns nothing); only then the picture goes
        const hold = () => {
            // after the 3 s: the same lines (or a usual 3.3 m lane) faded, the cars still shown (1.3.95, the user's choice)
            const base = this.good ? this.good.e : { left: { y: 1.65, type: 'dashed', color: 'white', margin: 0.7 }, right: { y: -1.65, type: 'dashed', color: 'white', margin: 0.7 }, width: 3.3 };
            if (!this.good && this.helper.status().state !== 'connected') { this.shown = null; return null; }
            const k = JSON.parse(JSON.stringify(base)); k.levels = { left: k.left ? 'ok' : null, right: k.right ? 'ok' : null }; k.held = true; k.faded = !this.good || now - this.good.at > HOLD_MS; this.shown = k; return k; };
        if (!this.last || this.at === null || now - this.at > STALE_MS) return hold();
        const e = egoLines(this.last); if (!e || (!e.left && !e.right)) return hold();
        // (1.3.95) each line's place smoothed (a third of the way to the new one a frame; a jump over 0.8 m is taken at
        // once: another line), so it does not wobble
        this.smooth = this.smooth || {};
        ['left', 'right'].forEach((k) => { const s = e[k]; if (!s) { this.smooth[k] = null; return; } const p = this.smooth[k];
            const y = p === null || p === undefined || Math.abs(s.y - p) > 0.8 ? s.y : p + (s.y - p) / 3; this.smooth[k] = y;
            const sign = k === 'left' ? 1 : -1; s.y = Math.round(y * 100) / 100; s.margin = Math.round((sign * y - HALF_CAR) * 100) / 100; });
        const sig = { left: indicator === 'left' || indicator === 'hazard' || indicator === 'both', right: indicator === 'right' || indicator === 'hazard' || indicator === 'both' };
        this.shown = Object.assign(e, { levels: { left: this.levelHeld('left', e.left, sig.left, now, o), right: this.levelHeld('right', e.right, sig.right, now, o) } });
        this.good = { e: JSON.parse(JSON.stringify(Object.assign({}, e, { levels: undefined }))), at: now };
        return this.shown;
    }
    // (1.3.95) amber only when it lasts: within the step (5 cm low, 15 cm normal) for 0.7 s, off again 10 cm further out;
    // none under 30 km/h or with the sensitivity off. Over the line (red) and a lane change (blue) at once, as before.
    levelHeld(side, s, signal, now, o) {
        if (!s) return null;
        this.held = this.held || {}; const h = this.held[side] || (this.held[side] = { since: null, on: false });
        // (1.4.41, the user) 1, 5 or 10 cm from the line; the older 'low' / 'normal' kept for settings saved before
        o = o || {}; const STEPS = { '1': 0.01, '5': 0.05, '10': 0.10, low: NEAR_LOW_M, normal: NEAR_M }, sens = o.sensitivity === 'off' ? 'off' : STEPS[o.sensitivity] !== undefined ? o.sensitivity : '5', step = sens === 'off' ? NEAR_LOW_M : STEPS[sens];
        const slow = typeof o.speed === 'number' && o.speed < NEAR_KMH;
        if (s.margin < 0) { h.since = null; h.on = false; return signal ? 'change' : 'over'; }
        if (sens === 'off' || slow) { h.since = null; h.on = false; return 'ok'; }
        if (s.margin < step) { if (h.since === null) h.since = now; if (now - h.since >= NEAR_HOLD_MS) h.on = true; }
        else if (s.margin >= step + NEAR_RELEASE_M) { h.since = null; h.on = false; }
        else if (!h.on) h.since = null;
        return h.on ? (signal ? 'change' : 'near') : 'ok';
    }
    status(now) { const r = this.shown || null; return { helper: this.helper.status().state, rx: this.rx, lines: this.last && this.last.lines ? this.last.lines.length : 0, now: r, visibility: this.last ? this.last.visibility : null }; }
}
const COLORS = { white: [232, 238, 246, 255], yellow: [255, 206, 58, 255], near: [255, 158, 40, 255], over: [255, 52, 44, 255], change: [56, 214, 255, 255] };
// The picture (1.3.79, as the user's reference): a dark road in perspective with a faint grid near the car, the lines
// glowing in their colour, the car seen from behind in the middle. A warning colours both lines (amber near, red over)
// and tints the half of the lane on its side; red also glows under the car; with the turn signal (a lane change) only
// that side's line turns cyan. A point d metres ahead of the car and y metres to its left: x = cx - F y / (d + D),
// y = HZ + F EYE / (d + D). The lines are 15 cm (a double line two of 12 cm), dashes 3 m on and 5 m off.
// the lane in the picture: 2.2 m, our car (drawn at 0.66 of its 1.9 m) about half of it, as the user's reference
const LANE_HOLD_MS = 500;   // (1.5.109) the lane picture redrawn for places at most twice a second
const PIC_LANE = 2.2, LANE_STEP = 0.05, SLOPE_STEP = 0.005, STEADY = true;   // (1.5.91, the user: the CPU too high) held again as 1.5.75 did (1.5.88: not held)
const F = 454, D = 20, EYE = 4.07, HZ = -26, NEAR_D = -3.2, FAR_D = 38, MARK = 0.1, CAR_D = -1.6;
// (1.4.46) W_WIDE: the picture with the lanes beside ours (the user); CX its middle, set by draw()
const W_WIDE = 200;
// (1.6.63) BEND: the far end's shift (px, + right) of a road that bends (lane-bend.js); 0 in the Basic look
let CX = W / 2, BEND = 0;
function project(d, y) { const q = d + D; const u = BEND ? Math.max(0, (d - CAR_D) / (FAR_D - CAR_D)) : 0; return [CX - F * y / q + (u ? BEND * Math.pow(u, 1.3) : 0), HZ + F * EYE / q]; }
const px2m = (px, d) => px * (d + D) / F;
// (1.3.107) a road user ahead drawn to the scale of our own car, a little smaller (85 %, the user: right behind us it still
// looked a little big): right behind us (gap 0) a car is just narrower than ours, and
// it gets smaller with the distance (1.3.87-1.3.106 drew it at 0.95 of its size against our car's 0.66, so a car close
// ahead looked bigger than ours)
const OWN_K = 0.66 * 0.85, GAP0_D = CAR_D + 4.7;   // our car: 0.66 of its real width (below)
const vehW = (m, d) => m * F / (CAR_D + D) * OWN_K * (GAP0_D + D) / (d + D);
// (1.5.25, the user's picture) Car colour white: flat white cars seen from behind in place of the car art (a car, our own,
// a truck or bus; people and two-wheelers keep theirs), no grid on the road, the road a little lighter and the car beside
// us ringed in its colour. hud-art's paint / size for the rest.
const WHITE_CARS = { 'veh/car': 1, 'veh/own': 1, 'veh/truck': 1, 'veh/bus': 1 };
const TONE = { own: [244, 246, 249], other: [244, 246, 249] };
function whiteCar(cv, x, y, w, h, tone) {
    const t = tone || TONE.own, sh = (k) => t.map((c) => Math.round(c * k)).concat([255]);
    const P = (u, v) => [x + u * w, y + v * h], BODY = t.concat([255]), GLASS = [24, 27, 32, 255], TRIM = sh(0.93);
    cv.roundRect(x + 0.04 * w, y + 0.9 * h, 0.92 * w, 0.1 * h, 0.05 * h, [0, 0, 0, 140]);
    cv.roundRect(x - 0.03 * w, y + 0.4 * h, 0.1 * w, 0.07 * h, 0.03 * h, TRIM); cv.roundRect(x + 0.93 * w, y + 0.4 * h, 0.1 * w, 0.07 * h, 0.03 * h, TRIM);
    cv.convex([P(0.17, 0.46), P(0.83, 0.46), P(0.74, 0.06), P(0.26, 0.06)], BODY); cv.roundRect(x + 0.25 * w, y + 0.04 * h, 0.5 * w, 0.08 * h, 0.04 * h, BODY);
    cv.convex([P(0.24, 0.42), P(0.76, 0.42), P(0.69, 0.13), P(0.31, 0.13)], GLASS);
    cv.roundRect(x + 0.04 * w, y + 0.42 * h, 0.92 * w, 0.48 * h, 0.12 * h, BODY);
    [0.09, 0.69].forEach((u) => { cv.roundRect(x + u * w, y + 0.55 * h, 0.22 * w, 0.085 * h, 0.04 * h, [60, 64, 72, 255]); cv.roundRect(x + (u + 0.02) * w, y + 0.565 * h, 0.18 * w, 0.055 * h, 0.027 * h, [206, 210, 218, 255]); });
    cv.roundRect(x + 0.41 * w, y + 0.7 * h, 0.18 * w, 0.075 * h, 0.015 * h, [178, 184, 194, 255]);
}
const WHITE_ART = { size: (n) => WHITE_CARS[n] ? { w: 150, h: 100 } : require('./hud-art').size(n),
    paint: (cv, n, x, y, w, h, o) => { if (!WHITE_CARS[n]) return require('./hud-art').paint(cv, n, x, y, w, h, o); whiteCar(cv, x, y, w, h, n === 'veh/own' ? TONE.own : TONE.other); return true; } };
// hold (1.5.11): an object the caller keeps, the canvas reused while its size is the same (the overlay redraws at the
// camera's rate: a new canvas each time grew the app's memory)
const FLOOR = { key: '', d: null };   // (1.5.35) the static floor's pixels
/** v.faint (the Position / size preview; {alert, depart}): what comes only at times laid faintly on the picture: a cut-in or a
 *  pedestrian with its words, 'Moving off' (under those words here, as they share the corner), our car's turn signal and,
 *  with the side lanes, a car beside us on the left too. */
function draw(v, w, h, hold) {
    const cv = drawLane(v, w, h, hold), x = v.faint; if (!x) return cv;
    const bare = Object.assign({}, v, { lead: null, alert: null, turn: null }), one = drawLane(bare, w, h), F0 = require('./faint'), over = (o, area) => F0.lay(cv, one, drawLane(Object.assign({}, bare, o), w, h), area);
    if (x.alert) over({ alert: x.alert });
    if (x.depart) over({ lead: { gap: v.lead.gap, level: 'ok', closing: null, type: v.lead.type, go: true } }, { x1: 0.42, y1: 0.24, dy: !x.alert ? 0 : v.look === '8bit' ? 0.42 : 0.34 });
    over({ turn: { indicator: 'both', lit: true } });
    if (v.wide) over({ blind: { left: 1, right: 1 } }, { x1: 0.5 });
    return cv;
}
function drawLane(v, w, h, hold) {
    if (v.look === '8bit') return require('./lane-8bit').draw(v, w, h, hold);   // (1.6.63)
    const { ScaledCanvas } = require('./kit/canvas');
    // (1.6.63, the user) the Basic+ look: the bend, a frame round the car ahead, the road up to a near one, turn arrows
    const plus = v.look === 'plus', cut = v.wide && v.cut || {};   // cut: a side that is the opposite carriageway, not drawn
    const PW = v.wide ? W_WIDE : W; CX = PW / 2; BEND = plus && v.bend || 0;
    const k = Math.min((w || PW) / PW, (h || H) / H), old = hold && hold.cv;
    const cv = old && old.w === PW && old.h === H && old.k === k ? old : new ScaledCanvas(PW, H, k); if (hold) hold.cv = cv; cv.clear([0, 0, 0, 0]);
    // (1.4.46, the user) the grid as far ahead as the road goes: its cross lines spaced out with the distance
    const white = v.cars === 'white', ART = white ? WHITE_ART : require('./hud-art'), ROAD = white ? [32, 35, 42, 235] : [20, 24, 30, 230];
    const GRID_D = []; if (!white) for (let d = -3, st = 2; d < FAR_D - 2; d += st, st = Math.min(7, st * 1.25)) GRID_D.push(d);
    // (1.3.97, the user's request) one lane of a fixed width with our car fitted in it: the lines never move or widen with
    // what the camera measures; a warning colours only the half of the lane on its side (and that side's line), and a
    // line the camera does not see is drawn where it would be (virtual), so the picture always looks the same
    const yAt = (s) => s.y;
    let fade = 1;
    const strip = (fy0, fy1, d0, d1, c) => {
        if (fade < 1 && c && c.length === 4) c = [c[0], c[1], c[2], Math.round(c[3] * fade)];
        const n = Math.max(2, Math.ceil((d1 - d0) / 2)), a = [], b = [];
        for (let i = 0; i < n; i++) { const d = d0 + (d1 - d0) * i / n; a.push(project(d, fy0(d))); b.unshift(project(d, fy1(d))); }
        a.push(project(d1, fy0(d1))); b.unshift(project(d1, fy1(d1)));
        cv.fill(a.concat(b), c);
    };
    const virt = (s, y) => Object.assign({ type: 'dashed', color: 'white' }, s ? { type: s.type, color: s.color } : { virtual: true }, { y });
    const L = virt(v.left, PIC_LANE / 2), R = virt(v.right, -PIC_LANE / 2);
    const fl = () => PIC_LANE / 2, fr = () => -PIC_LANE / 2;
    const lv0 = v.levels || {}, lv = { left: v.left ? lv0.left : null, right: v.right ? lv0.right : null };
    const worst = ['over', 'near'].find((x) => lv.left === x || lv.right === x) || null;
    // the road: dark, a little beyond the lines, lighter near the car; the grid
    // (1.4.46, the user) the lanes beside ours (v.wide): the same floor and grid as ours
    const OUT = PIC_LANE * 1.5;
    // (1.5.35) the floor, its grid and sublines never change for a size and a look: drawn once, then copied (they were
    // ~80 % of this picture's CPU every frame); the same pixels
    const SKEY = PW + '|' + k + '|' + white + '|' + !!v.wide + '|' + BEND + '|' + !!cut.left + !!cut.right, px0 = cv.canvas.d;
    if (FLOOR.key === SKEY && FLOOR.d.length === px0.length) px0.set(FLOOR.d);
    else {
    if (v.wide) [1, -1].filter((sd) => !cut[sd > 0 ? 'left' : 'right']).forEach((sd) => { const a = () => sd * (OUT + 0.45), b = () => sd * PIC_LANE / 2, o0 = sd > 0 ? a : b, o1 = sd > 0 ? b : a;
        strip(o0, o1, NEAR_D, FAR_D, ROAD); strip(o0, o1, NEAR_D, 8, [36, 41, 49, 120]);
        GRID_D.forEach((d) => strip(o0, o1, d, d + px2m(0.5, d) * 0.6, [120, 140, 160, 34]));
        const e0 = () => sd * OUT, e1 = () => sd * PIC_LANE / 2;
        if (!white) for (let k = 1; k < 5; k++) { const t = k / 5; strip((d) => e0(d) + (e1(d) - e0(d)) * t + px2m(0.25, d), (d) => e0(d) + (e1(d) - e0(d)) * t - px2m(0.25, d), NEAR_D, FAR_D, [120, 140, 160, 26]); } });
    strip((d) => fl(d) + 0.45, (d) => fr(d) - 0.45, NEAR_D, FAR_D, ROAD);
    strip((d) => fl(d) + 0.45, (d) => fr(d) - 0.45, NEAR_D, 8, [36, 41, 49, 120]);
    GRID_D.forEach((d) => strip((x) => fl(x) + 0.5, (x) => fr(x) - 0.5, d, d + px2m(0.5, d) * 0.6, [120, 140, 160, 34]));
    if (!white) for (let k = 1; k < 5; k++) { const t = k / 5; strip((d) => fl(d) + (fr(d) - fl(d)) * t + px2m(0.25, d), (d) => fl(d) + (fr(d) - fl(d)) * t - px2m(0.25, d), NEAR_D, FAR_D, [120, 140, 160, 26]); }
    FLOOR.key = SKEY; FLOOR.d = FLOOR.d && FLOOR.d.length === px0.length ? (FLOOR.d.set(px0), FLOOR.d) : px0.slice();
    }
    // the warned half of the lane: from the middle to the line, in the warning's colour
    const tint = (side, lvl) => { if (!lvl || lvl === 'ok') return; const c = COLORS[lvl], a = lvl === 'over' ? 92 : lvl === 'near' ? 78 : 46, mid = (d) => (fl(d) + fr(d)) / 2;
        strip(side > 0 ? fl : mid, side > 0 ? mid : fr, NEAR_D, FAR_D, [c[0], c[1], c[2], a]); };
    if (v.surface === 'green') {
        // (1.3.85) the lane lit like the user's reference: brighter towards the car (bottom), dim far ahead (top); a warned
        // half in its colour instead (amber, red, cyan)
        const SURF = { ok: [[200, 255, 80], [30, 140, 60]], near: [[255, 200, 70], [180, 80, 10]], over: [[255, 90, 70], [150, 20, 20]], change: [[120, 235, 255], [20, 100, 200]] };
        // painted row by row on the pixels (no bands, no seams): each screen row is one distance ahead
        const c = cv.canvas, k = cv.k, px = c && c.d, mid = (d) => (fl(d) + fr(d)) / 2;
        const sides = [[fl, mid, SURF[lv.left && lv.left !== 'ok' ? lv.left : 'ok']], [mid, fr, SURF[lv.right && lv.right !== 'ok' ? lv.right : 'ok']]];
        if (v.wide && !cut.left) sides.push([() => OUT + 0.45, fl, SURF.ok]); if (v.wide && !cut.right) sides.push([fr, () => -OUT - 0.45, SURF.ok]);   // (1.4.46) the lanes beside ours lit too
        const yNear = project(NEAR_D, 0)[1], yFar = project(FAR_D, 0)[1];
        if (px) for (let py = Math.max(0, Math.floor(yFar * k)); py < Math.min(c.h, Math.ceil(yNear * k)); py++) {
            const y = (py + 0.5) / k, d = F * EYE / (y - HZ) - D; if (d < NEAR_D || d > FAR_D) continue;
            const t = (d - NEAR_D) / (FAR_D - NEAR_D), tt = Math.pow(t, 0.6), alpha = (210 - 150 * tt) / 255 * fade;
            sides.forEach(([e0, e1, pal]) => {
                const col = [0, 1, 2].map((i) => pal[0][i] + (pal[1][i] - pal[0][i]) * tt);
                let xa = project(d, e0(d))[0] * k, xb = project(d, e1(d))[0] * k; if (xa > xb) { const q = xa; xa = xb; xb = q; }
                for (let x = Math.max(0, Math.floor(xa)); x < Math.min(c.w, Math.ceil(xb)); x++) {
                    const cover = Math.min(x + 1, xb) - Math.max(x, xa), a = alpha * Math.max(0, Math.min(1, cover)); if (a <= 0) continue;
                    const i = (py * c.w + x) * 4, da = px[i + 3] / 255, oa = a + da * (1 - a);
                    for (let ch = 0; ch < 3; ch++) px[i + ch] = Math.round((col[ch] * a + px[i + ch] * da * (1 - a)) / oa);
                    px[i + 3] = Math.round(oa * 255);
                }
            });
        }
    } else { tint(1, lv.left); tint(-1, lv.right); }
    if (plus && v.lead && typeof v.lead.gap === 'number' && !v.lead.go && (v.lead.level === 'red' || v.lead.level === 'amber')) { const red = v.lead.level === 'red', c = red ? [255, 52, 58, 190] : [255, 154, 31, 140], e = Math.min(FAR_D - 2, CAR_D + 4.7 + v.lead.gap);
        for (let d = e - 0.4; d > CAR_D + 2.5; d -= 2.6) strip(() => PIC_LANE / 2 - 0.16, () => -PIC_LANE / 2 + 0.16, Math.max(CAR_D + 2.5, d - 1.7), d, c); }
    // (1.3.97) no red glow under the car any more: only the warned half of the lane is coloured
    // the lines: a soft glow under each painted line
    const mark = (s, lvl) => {
        if (!s) return;
        const c = lvl === 'over' || lvl === 'near' ? COLORS[lvl] : lvl === 'change' ? COLORS.change : COLORS[s.color] || COLORS.white;
        const edges = s.type === 'double' ? [[-0.14, -0.05], [0.05, 0.14]] : s.type === 'edge' ? [[-0.07, 0.07]] : [[-MARK / 2, MARK / 2]];
        const pieces = s.type === 'dashed' || s.type === 'dotted' ? (() => { const out = [], on = s.type === 'dotted' ? 0.8 : 3, per = s.type === 'dotted' ? 2.4 : 8; for (let d = NEAR_D - 1; d < FAR_D; d += per) out.push([Math.max(NEAR_D, d), Math.min(FAR_D, d + on)]); return out; })() : [[NEAR_D, FAR_D]];
        [[1.6, 34], [0.8, 70], [0, 255]].forEach(([pad, a]) => edges.forEach(([e0, e1]) => pieces.forEach(([d0, d1]) => {
            if (d1 <= d0) return;
            strip((d) => yAt(s, d) + e1 + px2m(pad, d) + px2m(0.35, d), (d) => yAt(s, d) + e0 - px2m(pad, d) - px2m(0.35, d), d0, d1, [c[0], c[1], c[2], a === 255 ? c[3] : a]);
        })));
    };
    mark(L, lv.left); mark(R, lv.right);
    if (v.wide) { const dim = (y) => ({ type: 'dashed', color: 'white', y }); fade = 0.55; if (!cut.left) mark(dim(OUT)); if (!cut.right) mark(dim(-OUT)); fade = 1; }
    // the car in the middle, over the lines (a line it is on goes under it)
    fade = 1;   // the cars at full strength
    // (1.3.100) a cut-in or a pedestrian / cyclist (road-alerts.js): that road user at its place (its side scaled to the
    // picture's lane), lit in the warning's colour, an arrow towards our lane; what and how far in the top corner away from it
    if (v.alert) {
        const A0 = v.alert, art1 = ART, d = Math.min(FAR_D - 2, CAR_D + 4.7 + A0.x), [ax, ay] = project(d, Math.max(-PIC_LANE * 0.9, Math.min(PIC_LANE * 0.9, A0.y * PIC_LANE / 3.3)));
        const T = { 0: ['pedestrian', 0.55], 1: ['bicycle', 0.6], 2: ['motorbike', 0.8], 4: ['truck', 2.5] }[A0.type] || ['car', 1.85];
        const nm = 'veh/' + T[0], sz = art1.size(nm), aw = vehW(T[1], d) * (A0.type <= 1 ? 1.3 : 1), ah = aw * sz.h / sz.w, gc = A0.level === 'red' ? [255, 52, 58] : [255, 154, 31];
        [[1.3, 28], [1.12, 46], [1.0, 70]].forEach(([k0, a0]) => cv.roundRect(ax - aw * k0 / 2, ay - ah * 0.3 - (k0 - 1) * aw * 0.3, aw * k0, ah * 0.4 + (k0 - 1) * aw * 0.6, aw * 0.25 * k0, gc.concat([a0])));
        art1.paint(cv, nm, ax - aw / 2, ay - ah, aw, ah);
        const col = A0.level === 'red' ? '#ff343a' : '#ff9a1f';
        if (A0.dir) { const sx = ax + (A0.dir > 0 ? -1 : 1) * (aw / 2 + 3), tx = sx + (A0.dir > 0 ? 1 : -1) * 0; cv.triangle(A0.dir > 0 ? [[sx + 4, ay - ah / 2], [sx - 2, ay - ah / 2 - 4], [sx - 2, ay - ah / 2 + 4]] : [[sx - 4, ay - ah / 2], [sx + 2, ay - ah / 2 - 4], [sx + 2, ay - ah / 2 + 4]], col); }
        const lx0 = A0.y < 0 ? 0.5 : PW - 0.5, al = A0.y < 0 ? 'left' : 'right'; const label = require('./strings').tr(A0.label === 'Cut-in' ? 'Cut-in (short)' : A0.label); cv.text(label, lx0, 13, 15, col, { font: 'bold', align: al, literal: true }); cv.text(Math.round(A0.x) + ' m', lx0, 27, 15, col, { font: 'bold', align: al, literal: true });   // (1.4.17, the user) much larger, the two close together at the edge
    }
    // (1.3.87) the car ahead in our lane at its distance (its rear: our front + the gap; camera metres from the windscreen)
    if (v.lead && typeof v.lead.gap === 'number') {
        const L0 = v.lead, art0 = ART, d = Math.min(FAR_D - 2, CAR_D + 4.7 + L0.gap), [lx, ly] = project(d, 0);
        // the road user seen from behind by its class (camera: 2 motorbike, 3 car, 4 truck / bus / van ...), its real width
        const T = { 0: ['pedestrian', 0.55], 1: ['bicycle', 0.6], 2: ['motorbike', 0.8], 4: ['truck', 2.5] }[L0.type] || ['car', 1.85];
        const name = 'veh/' + T[0], sz0 = art0.size(name), base = vehW(T[1], d), fit = Math.min(1, (ly - 2) / (base * sz0.h / sz0.w)), lw = base * fit, lh = lw * sz0.h / sz0.w;   // a tall one kept inside the picture
        // its colour step as a glow on the road under it (green pulling away)
        const gc = L0.go ? [61, 220, 106] : L0.level === 'red' ? [255, 52, 58] : L0.level === 'amber' ? [255, 154, 31] : [62, 200, 245];
        [[1.5, 30], [1.25, 45], [1.05, 70]].forEach(([k0, a0]) => cv.roundRect(lx - lw * k0 / 2, ly - lh * 0.25 - (k0 - 1) * lw * 0.3, lw * k0, lh * 0.35 + (k0 - 1) * lw * 0.6, lw * 0.25 * k0, gc.concat([a0])));
        art0.paint(cv, name, lx - lw / 2, ly - lh, lw, lh);
        if (plus) { const p = 2.5, n = Math.max(3, lw * 0.3), th = L0.level === 'red' && !L0.go ? 1.8 : 1.2, c = gc.concat([255]), x0 = lx - lw / 2 - p, x1 = lx + lw / 2 + p, y0 = Math.max(0, ly - lh - p), y1 = ly + p;
            [[x0, 1], [x1, -1]].forEach(([x, a]) => [[y0, 1], [y1, -1]].forEach(([y, b]) => { cv.fillRect(a > 0 ? x : x - n, b > 0 ? y : y - th, n, th, c); cv.fillRect(a > 0 ? x : x - th, b > 0 ? y : y - n, th, n, c); })); }
        // the numbers in the picture's empty top right corner (the road is narrow there), small
        const col = L0.go ? '#3ddc6a' : L0.level === 'red' ? '#ff343a' : L0.level === 'amber' ? '#ff9a1f' : '#3ec8f5';
        const lf = BEND > 4 && !L0.go, nx = lf ? 0.5 : PW - 0.5, na = lf ? 'left' : 'right';   // (1.6.63) on a right bend at the top left, clear of the road
        if (!v.alert) cv.text(Math.round(L0.gap) + ' m', nx, 14, 17, '#e6edf5', { font: 'bold', align: na, literal: true });
        if (L0.closing && !v.alert) cv.text((L0.closing > 0 ? '+' : '') + Math.round(L0.closing) + ' km/h', nx, 28, 13, col, { font: 'bold', align: na, literal: true });
        if (L0.go) { cv.triangle([[lx - 4, ly - lh - 1], [lx + 4, ly - lh - 1], [lx, ly - lh - 6]], '#3ddc6a'); cv.text(require('./strings').tr('Moving off'), 0.5, 14, 17, '#3ddc6a', { font: 'bold', literal: true }); }
    }
    // (1.4.46, the user) the road users in the lanes beside ours, as the front camera sees them (no distance: only the car
    // ahead in ours has one); a car in the blind spot beside us at 90 % of our car, its shadow amber (a car there) or red
    // (the warning), as the blind spot signs
    if (v.wide) {
        const art2 = ART, cw0 = 1.9 * F / (CAR_D + D) * 0.66;
        const put = (d, y, type, glow, beside) => { const T = { 2: ['motorbike', 0.8], 4: ['truck', 2.5] }[type] || ['car', 1.85], nm = 'veh/' + T[0], sz = art2.size(nm), [px, py] = project(d, y), aw = beside ? cw0 * 0.9 : vehW(T[1], d), ah = aw * sz.h / sz.w;
            if (glow && white) [[1.75, 50], [1.5, 0], [1.38, 110], [1.2, 0]].forEach(([k0, a0]) => { const rx = aw * k0 / 2, ry = rx * 0.42, cy0 = py - ah * 0.08; for (let t = -ry; t <= ry; t += 0.25) { const hw = rx * Math.sqrt(Math.max(0, 1 - t * t / (ry * ry))); cv.fillRect(px - hw, cy0 + t, hw * 2, 0.25, a0 ? glow.concat([a0]) : ROAD); } });   // (1.5.25) rings, as the user's picture
            else if (glow) [[1.7, 40], [1.45, 70], [1.25, 110], [1.08, 170]].forEach(([k0, a0]) => cv.roundRect(px - aw * k0 / 2, py - ah * 0.3 - (k0 - 1) * aw * 0.3, aw * k0, ah * 0.4 + (k0 - 1) * aw * 0.6, aw * 0.25 * k0, glow.concat([a0])));
            art2.paint(cv, nm, px - aw / 2, py - ah + (beside ? 2 : 0), aw, ah); };
        (v.others || []).filter((o) => o && typeof o.x === 'number' && typeof o.y === 'number').sort((a, b) => b.x - a.x).forEach((o) => put(Math.min(FAR_D - 2, CAR_D + 4.7 + o.x), o.y > 0 ? PIC_LANE : -PIC_LANE, o.type, null, false));
        ['left', 'right'].forEach((sd) => { const b = v.blind && v.blind[sd]; if (b) put(CAR_D, sd === 'left' ? PIC_LANE : -PIC_LANE, 3, b === 2 ? [255, 52, 58] : [255, 154, 31], true); });
    }
    // (1.3.80) the car cut from the user's reference picture (hud-art.js), its shadow included
    const [, by] = project(CAR_D, 0), cw = 1.9 * F / (CAR_D + D) * 0.66, art = ART, OWN = art.size('veh/own') ? 'veh/own' : 'car', sz = art.size(OWN), ch = cw * sz.h / sz.w;   // (1.3.87) our car: the user's own, seen from behind
    art.paint(cv, OWN, CX - cw / 2, by - ch + 2, cw, ch);
    // (1.4.20, the user) our car's turn signal: its rear lamp on that side lit amber, in the car's own flash (turn-signal.js
    // lit), both with the hazards; a glow round it and out past the car's side so it reads at the HUD's small size
    const t = v.turn, x0 = CX - cw / 2, ly = by - ch + 2 + ch * 0.62;
    if (t && t.lit && t.indicator !== 'off') ['left', 'right'].filter((sd) => t.indicator === sd || t.indicator === 'both').forEach((sd) => {
        const k = sd === 'left' ? -1 : 1, lx = x0 + cw * (sd === 'left' ? 0.19 : 0.81), lw = cw * (white ? 0.36 : 0.2), lh = ch * (white ? 0.24 : 0.1);
        // (1.5.29, the user: too small on the white car) a large amber lamp with a strong glow out past the car's side (no arrow)
        if (white) {
            [[2.6, 3.0, 70], [1.9, 2.2, 140], [1.35, 1.5, 220]].forEach(([kw, kh, a0]) => cv.roundRect(lx + k * lw * (kw - 1) * 0.3 - lw * kw / 2, ly - lh * kh / 2, lw * kw, lh * kh, lh * kh / 2, [255, 154, 31, a0]));
        } else [[3.2, 2.6, 40], [2.2, 1.9, 70], [1.5, 1.4, 120]].forEach(([kw, kh, a0]) => cv.roundRect(lx + k * lw * (kw - 1) * 0.3 - lw * kw / 2, ly - lh * kh / 2, lw * kw, lh * kh, lh * kh / 2, [255, 154, 31, a0]));
        cv.roundRect(lx - lw / 2, ly - lh / 2, lw, lh, lh / 2, [255, 176, 40, 255]);
        cv.roundRect(lx - lw * 0.3, ly - lh * 0.25, lw * 0.6, lh * 0.5, lh / 4, [255, 236, 170, 255]);
    });
    if (plus && v.arrows !== false && t && t.lit && t.indicator !== 'off') { const y = by - ch * 0.42;
        [['left', -1], ['right', 1]].filter(([sd]) => t.indicator === sd || t.indicator === 'both').forEach(([, s]) => { for (let i = 0; i < 3; i++) { const x = CX + s * (cw / 2 + 4 + i * 6.5); cv.polyline([[x, y - 6], [x + s * 4, y], [x, y + 6]], 2.4, [255, 170, 40, 255]); } }); }
    return cv.canvas;
}
class LaneOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    // turn: the turn signal now ({ indicator, lit }, turn-signal.js read), shown on our car (the preview's too)
    // now: the frame's time (ms); without it Date.now()
    tick(value, cfg, preview, turn, now) {
        // (1.6.63, the user) the look: Basic, Basic+ or 8-bit (its colours are its own)
        const look = cfg.hudLaneLook === 'plus' || cfg.hudLaneLook === '8bit' ? cfg.hudLaneLook : 'basic', own = look === '8bit';
        const surface = !own && cfg.hudLaneSurface === 'green' ? 'green' : 'dark';
        let v = preview ? { left: { y: 1.7, type: 'dashed', color: 'white', margin: 0.75 }, right: { y: -1.05, type: 'solid', color: 'white', margin: 0.1 }, levels: { left: 'ok', right: 'near' }, lead: { gap: 22, level: 'ok', closing: -3, type: 3 } } : value;
        // (1.4.46) the preview with the lanes beside ours when they are on: a car ahead on the left, one beside us on the right
        if (preview && v && cfg.hudLaneLines === 'on' && cfg.hudLaneSides === 'on') v = Object.assign({}, v, { wide: true, others: [{ x: 14, y: 3.4, type: 3 }], blind: { left: 0, right: 1 } });
        if (preview && v && require('./faint').on()) v = Object.assign({}, v, { faint: { depart: cfg.hudHeadwayDepart !== 'off', alert: cfg.hudCutin !== 'off' ? { type: 3, x: 12, y: -1.2, level: 'amber', label: 'Cut-in' } : cfg.hudVru !== 'off' ? { type: 0, x: 12, y: -1.2, level: 'amber', label: 'Pedestrian' } : null } });
        if (!v || (cfg.hudLaneLines !== 'on' && !preview) || (cfg.hudLaneLinesHidden && !preview)) { this.hide(); return false; }   // (1.5.95) its own Hide selected
        const g = require('./display-config').laneRect(cfg), r = {x:g.x,y:g.y,w:g.iw||g.w,h:g.ih||g.h}; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        // (1.5.75, the user: lane lines, the car ahead and music on, 30 % CPU) the camera's lines come 10-20 times a second
        // to the centimetre and their angle to a thousandth: each new one drew the whole picture again and sent all its
        // pixels. A side now moves on only when it has moved by more than a pixel at the car (5 cm; its angle 0.005)
        // (1.5.88, the user: the CPU's real causes fixed in 1.5.84-1.5.87) no longer held: every camera value drawn as it comes
        // (1.6.102, the user) the car ahead's closing speed not shown: off in the picture before it is held, so a change does not redraw it
        if (cfg.hudLaneClosing === 'off' && v.lead) v = Object.assign({}, v, { lead: Object.assign({}, v.lead, { closing: null }) });
        if (!preview && STEADY) v = this.steady(v);
        const tn = turn && turn.indicator && turn.indicator !== 'off' ? { indicator: turn.indicator, lit: !!turn.lit } : null;
        v = Object.assign({}, v, { surface, turn: tn, cars: !own && cfg.hudLaneCars === 'white' ? 'white' : 'grey', look, arrows: cfg.hudLaneArrows !== 'off', bend: look === 'basic' ? 0 : v.bend || 0 });
        const ct = v.wide && v.cut ? [!!v.cut.left, !!v.cut.right] : null;
        const ld = v.lead && typeof v.lead.gap === 'number' ? [Math.round(v.lead.gap * 2) / 2, v.lead.level, Math.round(v.lead.closing || 0), v.lead.type, !!v.lead.go] : null;
        const al = v.alert ? [v.alert.type, Math.round(v.alert.x), Math.round(v.alert.y * 5) / 5, v.alert.level, v.alert.dir, v.alert.label] : null;
        const sd = v.wide ? [(v.others || []).map((o) => [Math.round(o.x), o.y > 0 ? 1 : -1, o.type]), v.blind ? [v.blind.left, v.blind.right] : null] : null;   // (1.4.46) the side lanes, to the metre
        // (1.5.107, the user: probe-4, the lane picture 4 % of a core while driving) the key holds only what draw() uses: a
        // line's kind and colour (it is drawn at a fixed place), not its centimetres, angle and the lane's width, which
        // redrew and sent the same picture each time the camera moved a line by 5 cm
        const side = (s) => (s ? [s.type, s.color] : null);
        const key = JSON.stringify([side(v.left), side(v.right), v.levels, surface, ld, !!v.faded, al, tn && tn.lit ? tn.indicator : '', sd, v.cars, look, v.arrows, v.bend, ct, v.faint || null]);
        // (1.5.109, the user: probe-5, the lane picture still 4-7.5 % of a core: the car ahead's gap and the cars beside
        // redrew it 4-5 times a second) at most twice a second for places alone: the car ahead's gap and closing speed,
        // the cars beside and a road alert's place wait up to 0.5 s and the newest is drawn then. What it warns of (a
        // line's kind, the lane warnings, a car ahead or beside appearing or leaving, its level, the blind spot, a road
        // alert, the turn signal) is drawn at once
        const t = typeof now === 'number' && isFinite(now) ? now : Date.now();
        const urgent = JSON.stringify([side(v.left), side(v.right), v.levels, surface, ld && [ld[1], ld[3], ld[4]], !!v.faded, al && [al[0], al[3], al[4], al[5]], tn && tn.lit ? tn.indicator : '', sd && [sd[0].length, sd[1]], v.cars, look, v.arrows, ct]);
        const due = preview || l.urgent !== urgent || !(t >= l.drawnAt && t - l.drawnAt < LANE_HOLD_MS);
        if (l.key !== key && due) { l.urgent = urgent; l.drawnAt = t; const im = draw(v, r.w, r.h, l), px = l.px && l.px.length === r.w * r.h * 4 ? l.px.fill(0) : (l.px = Buffer.alloc(r.w * r.h * 4));   // (1.5.11) reused
            for (let y = 0; y < Math.min(r.h, im.h); y++) Buffer.from(im.d.buffer, im.d.byteOffset + y * im.w * 4, Math.min(r.w, im.w) * 4).copy(px, y * r.w * 4);
            this.client.pixels(l.ref, null, px); l.key = key; }
        if(l.x!==g.x||l.y!==g.y||l.dw!==g.w||l.dh!==g.h){this.client.set(l.ref,{x:g.x,y:g.y,w:g.w,h:g.h});l.x=g.x;l.y=g.y;l.dw=g.w;l.dh=g.h;}
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    steady(v) {
        const held = this.held || (this.held = {}), out = Object.assign({}, v);
        ['left', 'right'].forEach((k) => { const n = v[k], h = held[k];
            if (!n) { held[k] = null; return; }
            if (h && h.type === n.type && h.color === n.color && Math.abs(n.y - h.y) < LANE_STEP && Math.abs((n.slope || 0) - (h.slope || 0)) < SLOPE_STEP) { out[k] = Object.assign({}, n, { y: h.y, slope: h.slope, margin: h.margin }); return; }
            held[k] = { y: n.y, slope: n.slope, margin: n.margin, type: n.type, color: n.color }; });
        // the car ahead: its gap to half a metre near (a metre from 20 m, under a pixel there), its closing speed by 2 km/h
        const L = v.lead; if (L && typeof L.gap === 'number') { const hl = held.lead, st = L.gap < 20 ? 0.5 : 1;
            const gap = hl && Math.abs(L.gap - hl.gap) < st ? hl.gap : L.gap, cl = typeof L.closing === 'number' ? (hl && typeof hl.closing === 'number' && Math.abs(L.closing - hl.closing) < 2 ? hl.closing : L.closing) : L.closing;
            held.lead = { gap, closing: cl }; out.lead = Object.assign({}, L, { gap, closing: cl }); } else held.lead = null;
        if (typeof v.width === 'number') { if (typeof held.width !== 'number' || Math.abs(v.width - held.width) >= 0.1) held.width = v.width; out.width = held.width; }
        return out;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { LANE_HOLD_MS, TONE, W, H, W_WIDE, vehW, OWN_K, LaneLines, LaneOverlay, egoLines, levelOf, draw, HALF_CAR, NEAR_M, NEAR_LOW_M, NEAR_HOLD_MS, NEAR_KMH };
