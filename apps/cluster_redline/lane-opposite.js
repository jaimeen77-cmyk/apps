'use strict';
// 1.6.63 (the user: "왼쪽 차선이 구분이 되면, 화면에서 안보이게"): the lane beside ours that is the opposite carriageway is
// not drawn, and an oncoming car never looks like one driving along with us. Which way a road user goes: our speed plus
// how fast its distance changes, over up to 0.7 s of the front camera's list (checked on the user's recordings of
// 2026-12-01, tests/cluster_redline/lane-opposite.test.js). Not drawn until known (~0.25 s); one seen oncoming stays so.
// A side is the opposite carriageway (hidden) while its line is yellow (1 s), or once an oncoming car was seen in the
// lane there. It comes back at once when a car drives our way in it, after our own lane change, or after 60 s of driving
// without another sign, so it does not flicker in and out.
const WINDOW_MS = 700, SPAN_MS = 230, MIN_N = 3, ONCOMING = -2.5, SAME = 3, GAP_MS = 600, JUMP_M = 8;
const KINDS = [2, 3, 4, 5, 6], SEEN_MS = 250, AHEAD_M = 25, LANE_Y = [1.8, 4.3], OUTER_Y = 2.5, OUTER_M = 0.4, SAME_Y = 2.4, CROSS = 1.2;
const YELLOW_MS = 1000, WHITE_MS = 3000, HOLD_MS = 60000, SAME_MS = 20000, MOVING_KMH = 10, LINE_JUMP = 1.5;
/** The far line of the lane beside ours on a side (m from us), or null: a car past it is in the lane beyond. */
function outerOf(lines, sign) {
    let y = null; (lines || []).forEach((l) => { const a = l && typeof l.y === 'number' ? l.y * sign : 0; if (a >= OUTER_Y && (y === null || a < y)) y = a; });
    return y;
}
/** A road user's own speed along the road (m/s, + our way) from its [{t, x, v}], or null while too short. */
function speedOf(h) {
    const n = h.length; if (n < MIN_N || h[n - 1].t - h[0].t < SPAN_MS) return null;
    let mt = 0, mx = 0, mv = 0; h.forEach((q) => { mt += q.t / n; mx += q.x / n; mv += q.v / n; });
    let a = 0, b = 0; h.forEach((q) => { a += (q.t - mt) * (q.x - mx); b += (q.t - mt) * (q.t - mt); });
    return (b ? 1000 * a / b : 0) + mv;
}
class LaneOpposite {
    constructor() { this.reset(); }
    reset() { this.tracks = new Map(); this.camAt = null; this.at = null; this.side = { left: this.fresh(), right: this.fresh() }; }
    fresh() { return { by: null, held: 0, sameAt: null, yellowAt: null, whiteAt: null, y: null }; }
    /** One camera list (its own clock camAt, ms), our speed (km/h; null: not known) and the camera's lines ([{y}], m). */
    frame(camAt, objects, kmh, now, lines) {
        if (typeof camAt !== 'number' || camAt === this.camAt) return; this.camAt = camAt;
        const v = typeof kmh === 'number' ? kmh / 3.6 : null, seen = new Set(), outer = { left: outerOf(lines, 1), right: outerOf(lines, -1) };
        (objects || []).forEach((o) => {
            if (!o || KINDS.indexOf(o.type) < 0 || typeof o.x !== 'number' || typeof o.y !== 'number') return; seen.add(o.id);
            let k = this.tracks.get(o.id), last = k && k.h[k.h.length - 1];
            if (!k || camAt - last.t > GAP_MS || camAt < last.t || Math.abs(o.x - last.x) > JUMP_M) { k = { h: [], dir: null, on: 0, same: 0 }; this.tracks.set(o.id, k); }
            // our speed not known: no way to tell, so as before (drawn), unless it was already seen oncoming
            if (v === null) { k.h = [{ t: camAt, x: o.x, y: o.y, v: 0 }]; if (k.dir === null) k.dir = 'ok'; return; }
            k.h.push({ t: camAt, x: o.x, y: o.y, v }); while (camAt - k.h[0].t > WINDOW_MS) k.h.shift();
            const s = speedOf(k.h); if (s === null) return;
            k.dir = s < ONCOMING || k.dir === 'oncoming' && s <= 0 ? 'oncoming' : 'ok';
            // a sign for its side: long enough in the lane beside ours (not past that lane's far line, not crossing our way)
            const a = Math.abs(o.y), sd = o.y > 0 ? 'left' : 'right', far = outer[sd], h0 = k.h[0];
            const crossing = Math.abs(o.y - h0.y) * 1000 / (camAt - h0.t) > CROSS;
            const inLane = !crossing && o.x > 0 && o.x < AHEAD_M && a >= LANE_Y[0] && a <= Math.min(LANE_Y[1], far === null ? Infinity : far - OUTER_M);
            const mark = (key, yes) => { if (!yes) { k[key] = 0; return false; } if (!k[key]) k[key] = camAt; return camAt - k[key] >= SEEN_MS; };
            const S = this.side[sd];   // (SAME_Y: the car ahead of us on a bend is no sign)
            if (mark('on', inLane && k.dir === 'oncoming') && !(S.sameAt !== null && now - S.sameAt < SAME_MS)) { if (S.by !== 'yellow') S.by = 'oncoming'; S.held = 0; }
            if (mark('same', inLane && a >= SAME_Y && k.dir === 'ok' && s > SAME)) { S.sameAt = now; if (S.by === 'oncoming') S.by = null; }
        });
        this.tracks.forEach((k, id) => { if (!seen.has(id) && camAt - k.h[k.h.length - 1].t > GAP_MS) this.tracks.delete(id); });
    }
    /** Our lane's lines now (lane-lines.js read): their colour, and a jump of their place (our own lane change). */
    lines(l, kmh, now) {
        const dt = this.at === null || now < this.at ? 0 : Math.min(1000, now - this.at); this.at = now;
        const moving = typeof kmh === 'number' && kmh >= MOVING_KMH, live = l && !l.held;
        const jumped = live && ['left', 'right'].some((sd) => l[sd] && this.side[sd].y !== null && Math.abs(l[sd].y - this.side[sd].y) > LINE_JUMP);
        if (jumped) this.side = { left: this.fresh(), right: this.fresh() };
        ['left', 'right'].forEach((sd) => { const S = this.side[sd], n = live ? l[sd] : null;
            if (n) { S.y = n.y;
                if (n.color === 'yellow') { S.whiteAt = null; if (S.yellowAt === null) S.yellowAt = now; if (now - S.yellowAt >= YELLOW_MS) { S.by = 'yellow'; S.held = 0; } }
                else { S.yellowAt = null; if (S.whiteAt === null) S.whiteAt = now; if (S.by === 'yellow' && now - S.whiteAt >= WHITE_MS) S.by = null; } }
            if (S.by && moving) { S.held += dt; if (S.held >= HOLD_MS) S.by = null; } });
    }
    /** Which sides are not drawn: {left, right}. */
    cut() { return { left: !!this.side.left.by, right: !!this.side.right.by }; }
    /** Whether a road user of the camera's list is drawn beside us: it drives our way (or stands), on a side that shows. */
    shows(o) { const k = this.tracks.get(o.id); return !!k && k.dir === 'ok' && !this.side[o.y > 0 ? 'left' : 'right'].by; }
}
module.exports = { LaneOpposite, speedOf, HOLD_MS, SAME_MS, YELLOW_MS, WHITE_MS };
