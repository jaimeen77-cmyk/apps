'use strict';
// Cut-in and pedestrian / cyclist warnings on the HUD lane picture (1.3.100), from the front camera's objects and lane
// lines the lead-car helper sends (redline-lead 0.3.0+: cam.objects [{id, type, x m ahead, y m left}], lane.data.lines
// [{y, angle (degrees)}]). The rules come from the user's 32 recorded scenes (1.3.89 scene clips, 2026-11-27, city
// driving), worked out in another session: on those they warn once, at the one real cut-in (35 m ahead, about 1 s before
// that car reached the middle of our lane), and never at cars crossing at junctions, cars overtaking us, or the sideways
// drift a bend or our own lane change gives cars far ahead. Cases it should warn at but does not could not be checked
// (there was only that one).
//
// Cut-in (a vehicle: type 2-5): we at 15 km/h or more (1.3.102; 20 before); it 3-35 m ahead; it drove beside us in the next lane (2.0-4.5 m to
// the side, its own speed over 3 m/s, moving sideways less than a quarter of that) for at least 0.6 s (remembered 1.5 s
// after it leaves that band), now coming in at 0.3-2.5 m/s, |y| - inward x 1.5 s under 1.2 m, |y| under 3.2 m, not
// pulling away (relative speed ahead at most +1 m/s). A bend: y less x tan(lane angle), the angle the median of the last
// 0.4 s of both nearest lines' mean (only when they agree within 2 degrees; 0 after 0.8 s without). Our own lane change
// (any line within 0.6 m of the car): nothing for 2 s.
// Pedestrian / cyclist (type 0 / 1): we at 5 km/h or more; it 0-30 m ahead; reached within 2.5 s (x / our speed), where
// it would be then (or is now) within 1.3 m of the car's axis.
// One object warns again only after 3 s. A warning stays up to 2 s (1.7.2, the user; 2.5 before), following the object while it is seen.
const VEH = [2, 3, 4, 5], VRU = [0, 1];
// (1.3.102, the user: it hardly ever warns) eased to the values the other session found gave the same result on the
// 32 scenes: from 15 km/h, beside us 0.6 s, coming in at 0.3 m/s and more
// (1.3.106, from the user's 37 recorded warnings, 2026-11-28: 24 cut-ins and 13 pedestrians, most of them wrong) a cut-in
// must also have moved in 0.5 m from where it drove beside us and be within 2.4 m of our axis; a car that was in our lane
// in the 3 s before it was beside us is our own lead weaving (or our own lane change), not a cut-in; the sideways speeds are
// taken against the lane lines' own (our own drift in the lane); one pulling away at up to 1.5 m/s still counts. A
// pedestrian / cyclist must be seen 0.8 s (5 frames), within 3 m to the side now, moving sideways at 4 m/s at most (a
// cyclist 8): faster is the camera's noise. On those 37 (and the 32 earlier scenes): 24 cut-ins become about 11 (nearly all
// real; the 2026-11-27 one still warned), 13 pedestrians become 3 (a person crossing 16 m ahead, a cyclist in our lane).
// (1.4.27, from the user's 10 recorded warnings of 2026-12-01: 4 cut-ins, 6 pedestrians, the cut-ins not real) a cut-in only
// while the camera sees a lane line (in the last LINES_MS: without one our own lane change or turn cannot be told from a
// car coming in), and not while the other cars move sideways the same way (egoN of them, their median sideways speed
// at least egoVy: we are changing lanes or turning); a pedestrian / cyclist's time to reach it from the speed we close on
// it (one walking or riding ahead of us along the road is not in our path), and within 2.2 m to the side now (3.0 before:
// people on the road's edge warned)
const P = { cutV: 15, cutX: 35, cutGx: 3, cutLat: 0.3, cutTt: 1.5, sideMs: 600, away: 1.5, moved: 0.5, ayMax: 2.4, inLaneMs: 3000, vruV: 5, vruX: 30, vruTtc: 2.5, vruN: 5, vruMs: 800, pedVy: 4, cycVy: 8, vruAy: 2.2, linesMs: 2000, egoN: 2, egoVy: 0.3, steep: 5, jump: 0.8, changeMs: 2000, outVy: 0.5 };
// (1.4.27) our own lane change or turn from the lines too: a line near us steep (5 degrees and more), or the nearest line
// on a side moved 0.8 m within a second (crossed, or another taken): no cut-in for 2 s. A pedestrian / cyclist in our
// path but leaving it (sideways outward at 0.5 m/s and more, not back in it by the time we reach it) is not warned
const HIST_MS = 1500, SIDE_KEEP_MS = 1500, ONLINE_MS = 2000, AGAIN_MS = 3000, SHOW_MS = 2000, STALE_MS = 1000;
// a time kept in a map, or -Infinity (0 is a time: not 'none')
const at = (m, k) => (m.has(k) ? m.get(k) : -Infinity);
const median = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
class RoadAlerts {
    constructor(params) { this.p = Object.assign({}, P, params || {}); this.reset(); }
    reset() { this.lineAt = -Infinity; this.changeAt = -Infinity; this.near = []; this.hist = new Map(); this.side = new Map(); this.angs = []; this.online = -Infinity; this.last = new Map(); this.shown = null; this.frameAt = null; this.fired = 0; this.lanes = []; this.inLane = new Map(); }
    /** One camera frame: t (ms), speed (km/h), objects [{id, type, x, y}], lines [{y, angle}]. The new warning or null. */
    frame(t, speed, objects, lines) {
        const p = this.p, v = (speed || 0) / 3.6, ls = Array.isArray(lines) ? lines : [];
        if (ls.some((l) => typeof l.y === 'number' && Math.abs(l.y) < 0.6)) this.online = t;
        const lft = ls.filter((l) => l.y > 0 && l.y < 3), rgt = ls.filter((l) => l.y < 0 && l.y > -3);
        if (lft.length || rgt.length) this.lineAt = t;
        if (ls.some((l) => typeof l.y === 'number' && Math.abs(l.y) < 3 && typeof l.angle === 'number' && Math.abs(l.angle) >= p.steep)) this.changeAt = t;
        const nl = lft.length ? lft.reduce((a, b) => (b.y < a.y ? b : a)).y : null, nr = rgt.length ? rgt.reduce((a, b) => (b.y > a.y ? b : a)).y : null;
        this.near.push([t, nl, nr]); while (this.near.length && t - this.near[0][0] > 1000) this.near.shift();
        [1, 2].forEach((k) => { const ys = this.near.map((n) => n[k]).filter((y) => y !== null); if (ys.length >= 2 && Math.max(...ys) - Math.min(...ys) >= p.jump) this.changeAt = t; });
        // (a line beyond 3 m now nearest on its side: the near one was crossed) as nl / nr go from one line to the next
        const far = ls.filter((l) => typeof l.y === 'number' && Math.abs(l.y) >= 3 && Math.abs(l.y) < 6);
        if (!lft.length && far.some((l) => l.y > 0) && this.near.some((n) => n[1] !== null)) this.changeAt = t;
        if (!rgt.length && far.some((l) => l.y < 0) && this.near.some((n) => n[2] !== null)) this.changeAt = t;
        if (lft.length && rgt.length) {
            const a1 = lft.reduce((a, b) => (b.y < a.y ? b : a)).angle, a2 = rgt.reduce((a, b) => (b.y > a.y ? b : a)).angle;
            if (typeof a1 === 'number' && typeof a2 === 'number' && Math.abs(a1 - a2) < 2 && Math.abs(a1 + a2) / 2 < 8) this.angs.push([t, (a1 + a2) / 2]);
        }
        while (this.angs.length && t - this.angs[0][0] > 400) this.angs.shift();
        const tn = this.angs.length && t - this.angs[this.angs.length - 1][0] < 800 ? Math.tan(median(this.angs.map((a) => a[1])) * Math.PI / 180) : 0;
        // (1.3.106) our own drift in the lane: the lane lines' sideways speed over the last second
        if (lft.length && rgt.length) this.lanes.push([t, (lft.reduce((a, b) => (b.y < a.y ? b : a)).y + rgt.reduce((a, b) => (b.y > a.y ? b : a)).y) / 2]);
        else if (lft.length) this.lanes.push([t, lft.reduce((a, b) => (b.y < a.y ? b : a)).y - 1.65]);
        else if (rgt.length) this.lanes.push([t, rgt.reduce((a, b) => (b.y > a.y ? b : a)).y + 1.65]);
        while (this.lanes.length && t - this.lanes[0][0] > 1000) this.lanes.shift();
        const ln = this.lanes, lrate = ln.length >= 4 && ln[ln.length - 1][0] - ln[0][0] >= 600 && Math.abs(ln[ln.length - 1][1] - ln[0][1]) < 1.2 ? (ln[ln.length - 1][1] - ln[0][1]) / ((ln[ln.length - 1][0] - ln[0][0]) / 1000) : 0;
        const st = new Map(), seen = new Set();
        (objects || []).forEach((o) => {
            if (!o || typeof o.x !== 'number' || typeof o.y !== 'number') return;
            const y = o.y - o.x * tn; seen.add(o.id);
            if (Math.abs(y) < 1.2 && !this.side.has(o.id)) this.inLane.set(o.id, t);
            let h = this.hist.get(o.id); if (!h) this.hist.set(o.id, h = []);
            h.push([t, o.x, y, o.type]); while (h.length && t - h[0][0] > HIST_MS) h.shift();
            if (h.length >= 5 && t - h[0][0] >= 800) { const dt = (h[h.length - 1][0] - h[0][0]) / 1000; st.set(o.id, { vx: (h[h.length - 1][1] - h[0][1]) / dt, vy: (h[h.length - 1][2] - h[0][2]) / dt - lrate, type: o.type, x: o.x, y, y0: h[0][2], n: h.length, span: t - h[0][0] }); }
        });
        for (const id of Array.from(this.hist.keys())) if (!seen.has(id) && t - this.hist.get(id)[this.hist.get(id).length - 1][0] > HIST_MS) { this.hist.delete(id); if (t - at(this.inLane, id) > 10000) this.inLane.delete(id); }
        st.forEach((s, id) => {
            const par = Math.abs(s.y) >= 2.0 && Math.abs(s.y) <= 4.5 && v + s.vx > 3 && Math.abs(s.vy) < 0.25 * (v + s.vx);
            if (par) { const w = this.side.get(id) || [t, t, Math.abs(s.y)]; w[1] = t; w[2] = Math.abs(s.y); this.side.set(id, w); } else if (this.side.has(id) && t - this.side.get(id)[1] > SIDE_KEEP_MS) this.side.delete(id);
        });
        let hit = null;
        // (1.4.27) the other vehicles' sideways speeds (tracked 0.8 s): their median, when enough of them, is our own sideways
        // motion (a lane change, a turn); a car coming in while they all move the same way is our doing
        const vehs = []; st.forEach((s, id) => { if (VEH.indexOf(s.type) >= 0) vehs.push([id, s.vy]); });
        const egoOf = (id) => { const o = vehs.filter((e) => e[0] !== id).map((e) => e[1]); return o.length >= p.egoN ? median(o) : 0; };
        st.forEach((s, id) => {
            const gx = v + s.vx, ay = Math.abs(s.y), ay0 = Math.abs(s.y0), inward = s.y > 0 ? -s.vy : s.vy, w = this.side.get(id);
            const ego = egoOf(id), egoIn = s.y > 0 ? -ego : ego;
            let kind = null;
            if (VEH.indexOf(s.type) >= 0 && t - this.online > ONLINE_MS && v * 3.6 >= p.cutV && s.x >= 3 && s.x <= p.cutX && gx > p.cutGx && Math.abs(s.vy) < 0.3 * gx
                && w && w[1] - w[0] >= p.sideMs && ay < ay0 && inward >= p.cutLat && inward <= 2.5 && ay - inward * p.cutTt < 1.2 && ay < 3.2 && s.vx <= p.away
                && w[2] - ay >= p.moved && ay <= p.ayMax && !(at(this.inLane, id) > w[0] - p.inLaneMs)
                && t - this.lineAt <= p.linesMs && !(Math.abs(ego) >= p.egoVy && egoIn > 0) && t - this.changeAt > p.changeMs) kind = 'cutin';
            if (VRU.indexOf(s.type) >= 0 && v * 3.6 >= p.vruV && s.x > 0 && s.x <= p.vruX) {
                // (1.4.27) from the speed we close on it (its own speed along the road counted), not ours alone
                const ttc = s.x / Math.max(-s.vx, 0.5), ypred = s.y + s.vy * ttc;
                const outward = s.y > 0 ? s.vy : -s.vy;
                if (ttc <= p.vruTtc && (Math.abs(ypred) < 1.3 || ay < 1.3 && !(outward >= p.outVy)) && s.n >= p.vruN && s.span >= p.vruMs && Math.abs(s.vy) <= (s.type === 0 ? p.pedVy : p.cycVy) && ay < p.vruAy) kind = 'vru';
            }
            if (kind && this.kinds && !this.kinds[kind]) kind = null;   // (1.6.119) switched off by itself
            if (kind && t - at(this.last, kind + id) > AGAIN_MS && (!hit || s.x < hit.x)) hit = { kind, id, type: s.type, x: s.x, y: s.y, vy: s.vy };
        });
        if (hit) { this.last.set(hit.kind + hit.id, t); this.shown = Object.assign({ at: t }, hit); this.fired++; }
        // the shown warning follows its object while seen, for up to SHOW_MS
        if (this.shown) {
            const s = st.get(this.shown.id);
            if (t - this.shown.at > SHOW_MS || (!s && !seen.has(this.shown.id))) this.shown = null;
            else if (s) { this.shown.x = s.x; this.shown.y = s.y; }
        }
        return hit;
    }
    /** (1.6.119) Which warnings are on: {cutin, vru}; one switched off goes at once. */
    choose(kinds) { this.kinds = kinds; if (this.shown && !kinds[this.shown.kind]) this.shown = null; }
    /** From the helper's message: a new camera instant is one frame. */
    fromHelper(m, speed) {
        const c = m && m.cam; if (!c || !Array.isArray(c.objects) || typeof c.at !== 'number' || c.at === this.frameAt) return;
        this.frameAt = c.at; const lines = m.lane && m.lane.data && Array.isArray(m.lane.data.lines) ? m.lane.data.lines : [];
        return this.frame(c.at, speed, c.objects, lines);
    }
    /** For the lane picture: {type, x, y, dir, level, label, kind} or null. */
    view(now) {
        // (1.6.119) no camera frame for 1 s (the helper gone): not left standing in the danger alerts' place
        if (this.frameAt !== this.viewFrame) { this.viewFrame = this.frameAt; this.viewAt = now; } else if (this.frameAt !== null && now - this.viewAt > STALE_MS) this.shown = null;
        const s = this.shown; if (!s) return null;
        const cut = s.kind === 'cutin', level = !cut || Math.abs(s.y) < 1.6 ? 'red' : 'amber';
        const label = cut ? 'Cut-in' : s.type === 0 ? 'Pedestrian' : 'Cyclist';
        return { kind: s.kind, type: s.type, x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, dir: s.y > 0 ? -1 : 1, level, label };
    }
    status() { return { fired: this.fired, tracked: this.hist.size, shown: this.shown ? this.shown.kind : null }; }
}
module.exports = { RoadAlerts, P };
