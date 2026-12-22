'use strict';
// (1.6.44, the user: the cluster shows the route while driving, and the traffic light and the car ahead while standing)
// The cluster layout "Route & standstill" (rl-guide). Four places that move and size on their own (Position / size),
// whatever the page: the picture, the big text, the car ahead and the bottom line. The pages:
//   guide  driving with guidance: the arrow, the distance with its bar, the road
//   log    driving without: the last three upshifts, the highest engine speed before each, and this drive's highest
//   stop   standing: the traffic light the camera sees (else the gear), how long we stand, the gap
//   go     the light turned green or the car ahead pulled away, and we still stand: green, with an edge round the display
// GuideFace (the worker) says which page with what in it, in the steps shown, so a page is drawn again only when what
// it shows changes. draw() paints one place in the layouts' 1088 x 480 design space (rl-hud-x.js).
const { language } = require('./strings'), { metres } = require('./ar-nav');
const isNum = (x) => typeof x === 'number' && isFinite(x), clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const PAGES = ['guide', 'log', 'stop', 'go'];
const STAND_KMH = 1, STAND_MS = 800, MOVE_KMH = 3, NEAR_M = 100, FAR_M = 1000, PEAK_MS = 1500, ROWS = 3;

class GuideFace {
    constructor() { this.log = []; this.best = 0; this.peaks = []; this.gear = null; this.reset(); }
    /** The layout off: the standstill and the turn forgotten, the shifts of this drive kept. */
    reset() { this.speed = null; this.underAt = null; this.since = null; this.turn = null; this.peaks = []; this.gear = null; }
    /** An upshift: the highest engine speed in the 1.5 s before it. */
    shifts(now, gear, rpm) {
        const m = /^[DSM]?(\d+)$/.exec(String(gear || '')), g = m ? Number(m[1]) : null;
        if (isNum(rpm)) this.peaks.push([now, rpm]);
        while (this.peaks.length && now - this.peaks[0][0] > PEAK_MS) this.peaks.shift();
        if (g !== null && this.gear !== null && g > this.gear && this.peaks.length) {
            const top = Math.round(this.peaks.reduce((a, p) => Math.max(a, p[1]), 0) / 10) * 10;
            if (top >= 500) { this.log.unshift({ from: this.gear, to: g, rpm: top }); this.log.length = Math.min(this.log.length, ROWS); this.best = Math.max(this.best, top); }
            this.peaks = isNum(rpm) ? [[now, rpm]] : [];
        }
        this.gear = g;
    }
    /** Whether we stand: under 1 km/h for 0.8 s until 3 km/h; a speed that stops coming at rest is still a stand. */
    standing(now, speed) {
        if (isNum(speed)) this.speed = speed; else speed = this.speed !== null && this.speed < STAND_KMH ? 0 : null;
        if (speed === null || speed >= MOVE_KMH) { this.underAt = null; this.since = null; return false; }
        if (speed < STAND_KMH) { if (this.underAt === null) this.underAt = now; if (this.since === null && now - this.underAt >= STAND_MS) this.since = this.underAt; }
        else if (this.since === null) this.underAt = null;
        return this.since !== null;
    }
    /** The guidance's turn, or null: how much of the way to it is left (of the farthest seen for this turn, 1 km at most). */
    navOf(n) {
        if (!n || !n.maneuverVisible || !n.maneuver) { this.turn = null; return null; }
        const text = String(n.distanceText || ''), m = metres(text), id = [n.maneuver, n.branchType, n.exitNumber, n.description].join('|');
        if (!this.turn || this.turn.id !== id || m !== null && this.turn.last !== null && m > this.turn.last + 50) this.turn = { id, top: 0, last: null };
        if (m !== null) { this.turn.top = Math.max(this.turn.top, Math.min(m, FAR_M), NEAR_M); this.turn.last = m; }
        const u = /^\s*([\d.,]+)\s*(\S*)\s*$/.exec(text);
        return { maneuver: n.maneuver, kind: n.kind || null, branchType: n.branchType || null, exitNumber: n.exitNumber || null, num: u ? u[1] : text, unit: u ? u[2] : '',
            road: String(n.description || ''), frac: m === null ? null : Math.round(clamp(m / this.turn.top, 0, 1) * 40) / 40, near: m !== null && m <= NEAR_M };
    }
    /** One frame: { speed, gear, rpm, nav, light: {colour, go}, lead: {gap, headway, level}, going, depart } -> what to show. */
    tick(now, i) {
        this.shifts(now, i.gear, i.rpm);
        const stand = this.standing(now, i.speed), nav = this.navOf(i.nav), l = i.lead && isNum(i.lead.gap) ? i.lead : null, parked = /^P/.test(String(i.gear || ''));
        const gap = l ? Math.max(0, Math.round(l.gap)) + ' m' : null;
        if (!stand) {
            const lead = l ? { text: isNum(l.headway) ? l.headway.toFixed(1) + 's' : gap, level: l.level === 'red' || l.level === 'amber' ? l.level : 'ok' } : null;
            return nav ? { page: 'guide', nav, lead } : { page: 'log', rows: this.log.slice(), best: this.best, lead };
        }
        const s = Math.max(0, Math.floor((now - this.since) / 1000)), time = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), colour = i.light && i.light.colour || null;
        // (the car ahead creeping on at a red or yellow light is no reason to say go)
        const why = parked ? null : i.light && i.light.go ? 'light' : i.going && colour !== 'red' && colour !== 'yellow' ? 'lead' : null;
        if (why) return { page: 'go', why, light: why === 'light' ? 'green' : colour, time, lead: gap ? { text: gap, level: 'go' } : null };
        return { page: 'stop', time, light: colour, lead: gap ? { text: gap, level: 'ok' } : null, wait: parked ? null : colour ? 'light' : gap && i.depart !== false ? 'lead' : null };
    }
}
/** What a page shows while it is placed in the settings, and in the settings' own pictures. */
function sample(page) {
    const ko = language() === 'ko';
    if (page === 'log') return { page, rows: [{ from: 3, to: 4, rpm: 6620 }, { from: 2, to: 3, rpm: 5700 }, { from: 1, to: 2, rpm: 4300 }], best: 6780, lead: { text: '1.8s', level: 'ok' } };
    if (page === 'stop') return { page, time: '0:42', light: 'red', lead: { text: '4 m', level: 'ok' }, wait: 'light' };
    if (page === 'go') return { page, why: 'light', light: 'green', time: '0:42', lead: { text: '7 m', level: 'go' } };
    return { page: 'guide', nav: { maneuver: 'RIGHT', kind: 'intersection', branchType: null, exitNumber: null, num: '300', unit: 'm', road: ko ? '테헤란로' : 'Main Street', frac: 0.6, near: false }, lead: { text: '1.8s', level: 'ok' } };
}
// Which part of the view each place shows (its repaint key); the bottom line adds the revs itself.
function partOf(v, id) {
    if (id === 'pic') return v.page === 'guide' ? [v.page, v.nav.maneuver, v.nav.kind, v.nav.branchType, v.nav.exitNumber, v.nav.arrowStyle, v.nav.color, v.nav.textColor, v.nav.heat || 0] : v.page === 'log' ? [v.page, v.rows.map((r) => r.from + '>' + r.to)] : ['light', v.light];
    if (id === 'big') return v.page === 'guide' ? [v.page, v.nav.num, v.nav.unit, v.nav.road, v.nav.frac, v.nav.near] : v.page === 'log' ? [v.page, v.rows.map((r) => r.rpm), v.best] : v.page === 'go' ? [v.page, v.why] : [v.page, v.time];
    if (id === 'ahead') return [v.lead];
    return v.page === 'stop' ? [v.page, v.wait, !!v.light] : v.page === 'go' ? [v.page, v.time] : ['drive'];
}
const moving = (v) => v.page === 'guide' || v.page === 'log';

const COL = { text: '#f4f7fb', dim: '#8d97a4', soft: '#c1cddd', off: '#2b323d', body: '#171c24', blue: '#3cc4f4', green: '#3ddc6a', amber: '#ff9a1f', red: '#ff2a3a' };
const LEVEL = { ok: COL.blue, amber: COL.amber, red: COL.red, go: COL.green };
// The places in the 1088 x 480 design space.
const BOX = { pic: { x: 60, y: 60, w: 280, h: 280 }, big: { x: 372, y: 60, w: 480, h: 280 }, ahead: { x: 868, y: 60, w: 160, h: 280 }, bottom: { x: 60, y: 372, w: 968, h: 84 } };
function pill(cv, x, y, w, h, col) { if (w <= 0) return; if (w < h) w = h; cv.fillRect(x + h / 2, y, w - h, h, col); cv.circle(x + h / 2, y + h / 2, h / 2, col); cv.circle(x + w - h / 2, y + h / 2, h / 2, col); }
function fit(cv, t, size, w, o, min) { while (size > min && cv.textWidth(t, size, o) > w) size -= 2; return size; }
const NUM = { font: 'num', literal: true }, BOLD = { font: 'bold', literal: true }, at = (o, align) => Object.assign({ align }, o);
const rpmCol = (v, redline) => v >= redline ? COL.red : v >= redline * 0.85 ? COL.amber : COL.blue;

function drawPic(cv, f, h, X) {
    const v = f.guide, b = BOX.pic, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    if (v.page === 'guide') {
        // the HUD's own Direction picture (nav-draw.js): the same arrow, junction and highway pictures, style and colour
        const n = v.nav, s = 2.4, x = cx - 52 * s, y = b.y + 6;
        if (!X.turnPicture(cv, n, x, y, s)) X.turnPicture(cv, Object.assign({}, n, { maneuver: 'STRAIGHT_ON', branchType: null }), x, y, s);
    } else if (v.page === 'log') {
        for (let i = 0; i < ROWS; i++) { const r = v.rows[i]; cv.text(r ? r.from + ' > ' + r.to : '- > -', b.x + b.w - 14, 122 + i * 76, 54, r ? i ? COL.dim : COL.text : COL.off, at(BOLD, 'right')); }
    } else if (v.light) {
        const r = 35, w = b.w - 16, x = cx - w / 2, H = 104; pill(cv, x, cy - H / 2, w, H, COL.body);
        [['red', COL.red], ['yellow', COL.amber], ['green', COL.green]].forEach(([k, c], i) => cv.circle(cx + (i - 1) * 82, cy, r, v.light === k ? c : COL.off));
    } else cv.text(h.gearText(f.d), cx, cy + 58, 160, COL.dim, at(BOLD, 'center'));
}
function drawBig(cv, f) {
    const v = f.guide, b = BOX.big, ko = language() === 'ko', cx = b.x + b.w / 2;
    if (v.page === 'guide') {
        const n = v.nav, c = n.near ? COL.green : COL.text, uw = n.unit ? cv.textWidth(n.unit, 56, BOLD) + 16 : 0, size = fit(cv, n.num, 170, b.w - uw - 8, NUM, 50);
        cv.text(n.num, b.x + 4, 196, size, c, NUM); if (n.unit) cv.text(n.unit, b.x + 4 + cv.textWidth(n.num, size, NUM) + 16, 196, 56, COL.dim, BOLD);
        if (n.frac !== null) { pill(cv, b.x + 4, 228, b.w - 8, 22, COL.off); pill(cv, b.x + 4, 228, (b.w - 8) * n.frac, 22, COL.green); }
        const hw = /^HIGHWAY_(IN|OUT)/.exec(n.branchType || ''), pre = hw ? (hw[1] === 'OUT' ? (ko ? '고속도로 진출' : 'Highway exit') : (ko ? '고속도로 진입' : 'Highway entry')) : '';
        let line = pre && n.road ? pre + ' · ' + n.road : pre || n.road; const s = line ? fit(cv, line, 48, b.w - 8, BOLD, 34) : 0;
        while (line.length > 2 && cv.textWidth(line, s, BOLD) > b.w - 8) line = line.slice(0, -1);
        if (line) cv.text(line, b.x + 4, 316, s, COL.soft, BOLD);
    } else if (v.page === 'log') {
        for (let i = 0; i < ROWS; i++) { const r = v.rows[i], y = 122 + i * 76, w = b.w - 160; pill(cv, b.x + 4, y - 32, w, 22, COL.off);
            if (r) { pill(cv, b.x + 4, y - 32, w * clamp(r.rpm / f.max, 0, 1), 22, rpmCol(r.rpm, f.redline)); cv.text(String(r.rpm), b.x + b.w - 4, y, 54, i ? COL.dim : rpmCol(r.rpm, f.redline), at(NUM, 'right')); } }
        const t = v.best ? (ko ? '이번 주행 최고 ' : 'Highest this drive ') + v.best : ko ? '변속하면 기록됩니다' : 'Upshifts are listed here';
        cv.text(t, b.x + 4, 332, fit(cv, t, 34, b.w - 8, BOLD, 20), COL.dim, BOLD);
    } else {
        const go = v.page === 'go', t = go ? (ko ? '출발' : 'GO') : v.time, o = go ? BOLD : NUM;
        cv.text(t, cx, 216, fit(cv, t, go ? 140 : 180, b.w - 8, o, 60), go ? COL.green : COL.text, at(o, 'center'));
        const s = go ? v.why === 'light' ? (ko ? '초록불' : 'Green light') : (ko ? '앞차 출발' : 'Car ahead left') : ko ? '정차' : 'Standing';
        cv.text(s, cx, 304, 46, go ? COL.text : COL.dim, at(BOLD, 'center'));
    }
}
function drawAhead(cv, f, art) {
    const v = f.guide.lead, b = BOX.ahead, cx = b.x + b.w / 2; if (!v) return;
    const col = LEVEL[v.level] || LEVEL.ok, name = v.level === 'red' ? 'red' : v.level === 'amber' ? 'amber' : 'ok', sz = art.size(name), w = 132, hh = w * sz.h / sz.w;
    if (cv.art) cv.art(name, cx - w / 2, 190 - hh, w, hh, v.level === 'go' ? { tint: COL.green } : undefined);
    cv.text(v.text, cx, 262, fit(cv, v.text, 64, b.w - 4, NUM, 30), col, at(NUM, 'center'));
}
/** The revs of the bottom line in the steps drawn: the bar to 1/240, the number to 50. */
function revs(f) { const r = isNum(f.d.rpm) ? clamp(f.d.rpm, 0, f.max) : 0; return { bar: Math.round(r / f.max * 240) / 240, num: Math.round(r / 50) * 50, red: r >= f.redline || !!(f.cue.shift || f.cue.limiter), off: (f.cue.shift || f.cue.limiter) && f.blink === false }; }
function drawBottom(cv, f, h) {
    const v = f.guide, b = BOX.bottom, ko = language() === 'ko', gear = h.gearText(f.d);
    if (moving(v)) {
        const r = revs(f), x = b.x + 96, w = b.w - 96; cv.text(gear, b.x + 34, 444, 72, COL.text, at(BOLD, 'center'));
        pill(cv, x, 392, w, 14, COL.off); if (r.bar > 0 && !r.off) pill(cv, x, 392, w * r.bar, 14, r.red ? COL.red : COL.blue);
        cv.fillRect(x + w * f.redline / f.max - 2, 385, 4, 28, COL.red); cv.text(String(r.num), x, 448, 32, COL.dim, NUM); return;
    }
    if (v.page === 'go') { cv.text((ko ? '정차 ' : 'Stood ') + v.time, b.x + 4, 432, 42, COL.soft, BOLD); return; }
    if (v.light) cv.text((ko ? '기어 ' : 'Gear ') + gear, b.x + 4, 432, 42, COL.soft, BOLD);   // (without a light the picture's place has the gear)
    const t = v.wait === 'light' ? (ko ? '신호가 바뀌거나 앞차가 출발하면 알림' : 'Tells when the light or the car ahead goes') : v.wait === 'lead' ? (ko ? '앞차가 출발하면 알림' : 'Tells when the car ahead goes') : '';
    if (t) cv.text(t, b.x + b.w - 4, 430, fit(cv, t, 34, b.w - 260, BOLD, 20), COL.dim, at(BOLD, 'right'));
}
/** One place (f.only) or all of them; measuring (f.measure): its fixed room, so moving and sizing do not depend on the page. */
function draw(cv, f, h, X) {
    ['pic', 'big', 'ahead', 'bottom'].forEach((id) => {
        if (f.only && f.only !== id) return;
        if (f.measure) { const b = BOX[id]; cv.reserve(b.x, b.y, b.w, b.h); return; }
        if (id === 'pic') drawPic(cv, f, h, X); else if (id === 'big') drawBig(cv, f); else if (id === 'ahead') drawAhead(cv, f, require('./hud-art')); else drawBottom(cv, f, h);
    });
}
/** The green edge of the 'go' page: four thin strips round the display (a whole picture would cost 2 MB). */
const EDGE = 10;
function edges(w, h) { return [{ x: 0, y: 0, w, h: EDGE }, { x: 0, y: h - EDGE, w, h: EDGE }, { x: 0, y: EDGE, w: EDGE, h: h - 2 * EDGE }, { x: w - EDGE, y: EDGE, w: EDGE, h: h - 2 * EDGE }]; }
module.exports = { GuideFace, sample, partOf, moving, revs, draw, edges, PAGES, BOX, COL, STAND_MS, PEAK_MS };
