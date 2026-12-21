'use strict';
// The AR turn check (1.5.60, docs/NAV-AR-TURN-PLAN.ko.md 3-1): before the AR navigation layout is drawn, what the car
// gives for it at a real junction, shown on NAV tab -> Navigation display -> AR turn check (the last KEEP turns; the
// worker writes no log). Nothing is drawn on the HUD. For each turn guided inside NEAR_M:
//   - the maneuver as decoded (LEFT, SLIGHT_RIGHT, UTURN_LEFT ...) and the distances it came with: from where, down to
//     where, how many changes and how often (is the 200 m -> 0 approach smooth enough to move the arrow's bend?);
//   - the yaw rate (CDS2 statusYawVelocityVehicle, °/s, as Live Data reads it) summed over the turn: how far the car
//     turned, and its sign for a left turn; how much of it was done when the guidance moved on;
//   - the GPS heading change over the same time (compass-heading.js, 12 m steps), to compare.
// No position, road name or destination is kept: only the maneuver name, metres, degrees and times.
const NEAR_M = 200, CLOSE_M = 30, AFTER_MS = 12000, BEFORE_MS = 5000, KEEP = 6, MAX_DT = 0.5, HIST_MS = 60000, YAW_TTL = 1000;
const TURN = /LEFT|RIGHT/;
/** "300 m", "1.2 km", "0.3 mi" as metres; null without a number. */
function metres(text) {
    const m = /^\s*([\d.,]+)\s*([a-zA-Z]*)/.exec(String(text || '')); if (!m) return null;
    const n = parseFloat(m[1].replace(',', '.')), u = m[2] || 'm';
    if (!isFinite(n)) return null;
    return /^km$/i.test(u) ? n * 1000 : /^mi$/i.test(u) ? n * 1609.344 : /^ft$/i.test(u) ? n * 0.3048 : /^yd$/i.test(u) ? n * 0.9144 : n;
}
/** b - a in degrees, wrapped to -180..180. */
function turned(a, b) { let d = (b - a) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }
const r1 = (v) => v === null || v === undefined ? null : Math.round(v * 10) / 10;
class ArTurnCheck {
    constructor() { this.reset(); }
    reset() { this.cum = 0; this.yaw = null; this.yawAt = null; this.lastAt = null; this.hist = []; this.cur = null; this.pending = []; this.records = []; this.heading = null; this.speed = null; this.gaps = 0; }
    /** The summed yaw and the heading at time t (the last history entry at or before t). */
    at(t) { let h = null; for (let i = 0; i < this.hist.length && this.hist[i].t <= t; i++) h = this.hist[i]; return h || this.hist[0] || { t, cum: this.cum, heading: this.heading }; }
    /** One worker tick. nav: controller.navigation; yaw: °/s or null (with the time it was read); heading: deg or null. Returns finished log lines. */
    tick(now, nav, yaw, heading, speed) {
        if (typeof yaw === 'number' && isFinite(yaw)) { this.yaw = yaw; this.yawAt = now; }
        const yawFresh = this.yawAt !== null && now - this.yawAt <= YAW_TTL;
        if (this.lastAt !== null && now > this.lastAt) {
            if (yawFresh) this.cum += this.yaw * Math.min(MAX_DT, (now - this.lastAt) / 1000); else if (this.yawAt !== null) this.gaps++;
        }
        this.lastAt = now; this.heading = typeof heading === 'number' && isFinite(heading) ? heading : null; this.speed = typeof speed === 'number' ? speed : null;
        this.hist.push({ t: now, cum: this.cum, heading: this.heading, yaw: yawFresh ? this.yaw : null });
        while (this.hist.length > 2 && now - this.hist[0].t > HIST_MS) this.hist.shift();
        const lines = [];
        // the maneuver now: a new one when the direction changes or the distance jumps back up
        const man = nav && nav.visible && nav.maneuver ? String(nav.maneuver) : null, text = man ? String(nav.distanceText || '') : '', m = man ? metres(text) : null;
        const c = this.cur;
        if (c && (man !== c.maneuver || m !== null && c.lastM !== null && m > c.lastM + 50)) { this.close(c, now); this.cur = null; }
        if (man && !this.cur) this.cur = { maneuver: man, firstAt: now, firstM: m, lastM: m, minM: m, text, changes: 0, nearAt: null, nearM: null, closeAt: null, nearCum: null };
        const k = this.cur;
        if (k && m !== null) {
            if (text !== k.text) { k.text = text; if (k.nearAt !== null) k.changes++; }
            k.lastM = m; if (k.minM === null || m < k.minM) k.minM = m;
            if (m <= NEAR_M && k.nearAt === null) { k.nearAt = now; k.nearM = m; k.nearCum = this.cum; }
            if (m <= CLOSE_M && k.closeAt === null) k.closeAt = now;
        }
        // a closed turn is measured AFTER_MS later: the car finishes turning after the guidance has moved on
        this.pending = this.pending.filter((p) => { if (now - p.endAt < AFTER_MS) return true; lines.push(this.finish(p, now)); return false; });
        return lines;
    }
    close(c, now) { if (c.nearAt !== null && TURN.test(c.maneuver)) this.pending.push(Object.assign({ endAt: now, endCum: this.cum }, c)); }
    finish(p, now) {
        const from = p.closeAt !== null ? p.closeAt : Math.max(p.nearAt, p.endAt - BEFORE_MS), a = this.at(from), z = this.at(now);
        let peak = 0; this.hist.forEach((h) => { if (h.t >= from && h.yaw !== null && Math.abs(h.yaw) > Math.abs(peak)) peak = h.yaw; });
        const near = p.endAt - p.nearAt;
        const rec = {
            maneuver: p.maneuver, fromM: r1(p.nearM), lastM: r1(p.lastM), changes: p.changes,
            every: p.changes ? r1(near / 1000 / p.changes) : null, nearS: r1(near / 1000),
            yaw: r1(z.cum - a.cum), yawAtEnd: r1(p.endCum - a.cum), peak: r1(peak),
            gps: a.heading !== null && z.heading !== null ? Math.round(turned(a.heading, z.heading)) : null,
        };
        this.records.unshift(rec); if (this.records.length > KEEP) this.records.length = KEEP;
        return 'ar-turn: ' + rec.maneuver + ' from ' + rec.fromM + ' m to ' + rec.lastM + ' m, ' + rec.changes + ' changes in ' + rec.nearS + ' s'
            + ' | yaw ' + rec.yaw + ' deg (' + rec.yawAtEnd + ' when the guidance moved on, peak ' + rec.peak + ' deg/s) | gps ' + (rec.gps === null ? '-' : rec.gps + ' deg');
    }
    /** For the check screen: the value now and the finished turns, newest first. */
    status(now) {
        const k = this.cur, fresh = this.yawAt !== null && now - this.yawAt <= YAW_TTL;
        return {
            maneuver: k ? k.maneuver : null, m: k ? r1(k.lastM) : null, near: !!(k && k.nearAt !== null),
            turnedNow: k && k.nearAt !== null ? r1(this.cum - k.nearCum) : null,
            yaw: fresh ? r1(this.yaw) : null, yawSeen: this.yawAt !== null, heading: this.heading === null ? null : Math.round(this.heading),
            speed: this.speed === null ? null : Math.round(this.speed), waiting: this.pending.length, gaps: this.gaps, records: this.records.slice(),
        };
    }
}
module.exports = { ArTurnCheck, metres, turned, NEAR_M, CLOSE_M, AFTER_MS };
