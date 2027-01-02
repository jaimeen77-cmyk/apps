'use strict';
// Danger alerts on the HUD (1.6.8, the user): the tyre pressure (tpms-hud.js), the ice warning (ice-hud.js), the rest and
// the low battery (here) share one place, Basic → Alerts → Danger alerts → Position / size. More than one at once: they
// take turns every TURN_MS, dots in the corner saying which; the picture is drawn again only when what shows changes.
// - Rest (hudRest, off by default): the time since the engine started, a stop of REST_GAP_MS or more starting it again;
//   at hudRestHours (2 h) a badge for SHOW_MS, again every REPEAT_MS while driving on ('30m') or only once ('once').
// - Low battery (hudBattery, off by default): the car's battery charge (Live Data's, the readouts' Battery charge) read
//   once within CHECK_MS of the engine starting; under hudBatteryLow (60 %) a badge for SHOW_MS.
// - The particulate filter (hudDpf, off by default, 1.7.16): a diesel car only, dpf.js.
// (1.7.11, the user: "put the HUD's alerts together, to take less of the screen") the engine warm-up (warm-hud.js) is one of them
// too, in turn. Two in one badge, from three on in turn. A cut-in / pedestrian still shows alone, at once; the others wait, their 10 s kept for them (hold). The vehicle
// alerts and the door-open warning keep places of their own (the user); beside(): next to the vehicle alert, not under it.
const D = require('./display-config'), { ended } = require('./drive-start');
const DW = 270, DH = 96, TURN_MS = 2000, SHOW_MS = 10000, REST_GAP_MS = 15 * 60000, REPEAT_MS = 30 * 60000, CHECK_MS = 60000, START_GAP_MS = 300000;
const SAMPLE_ROAD = { kind: 'vru', type: 0, x: 12, y: -1.4, level: 'red', label: 'Pedestrian' };
const TEAL = '#3fd0c0', RED = '#ff6b4a', ORANGE = '#ff9a1f', GREEN = '#4fd17a';
class RestAlert {
    constructor() { this.startAt = null; this.offSince = null; this.firedFor = null; this.nextAt = null; this.showUntil = null; }
    /** { kind: 'rest', mins } while shown, else null. */
    tick(cfg, engineOn, now) {
        if (!engineOn) { if (this.offSince === null) this.offSince = now; return null; }
        if (this.startAt === null || this.offSince !== null && now - this.offSince >= REST_GAP_MS) { this.startAt = now; this.firedFor = null; this.nextAt = null; this.showUntil = null; }
        this.offSince = null;
        if (cfg.hudRest !== 'on') return null;
        // the first at the hours set (again if they are changed), then every REPEAT_MS unless 'once'
        const due = this.startAt + (cfg.hudRestHours || 2) * 3600000;
        if (this.firedFor !== due) { if (now >= due) { this.firedFor = due; this.showUntil = now + SHOW_MS; this.nextAt = now + REPEAT_MS; } }
        else if (cfg.hudRestRepeat !== 'once' && now >= this.nextAt) { this.showUntil = now + SHOW_MS; this.nextAt = now + REPEAT_MS; }
        if (this.showUntil !== null && now < this.showUntil) return { kind: 'rest', mins: Math.floor((now - this.startAt) / 60000) };
        return null;
    }
    /** The driving time so far (ms) or null. */
    driven(now) { return this.startAt === null ? null : now - this.startAt; }
}
class BatteryAlert {
    constructor() { this.onAt = null; this.offSince = null; this.done = false; this.showUntil = null; this.value = null; this.pct = null; }
    /** { kind: 'battery', pct, limit } while shown, else null. charge: % or null. */
    tick(cfg, charge, engineOn, now, off) {
        if (typeof charge === 'number' && isFinite(charge)) this.value = charge;
        if (!engineOn) { if (this.offSince === null) this.offSince = now; return null; }
        if (this.onAt === null || this.offSince !== null && ended(off, this.offSince, now, START_GAP_MS)) { this.onAt = now; this.done = false; this.showUntil = null; }
        this.offSince = null;
        if (cfg.hudBattery !== 'on') return null;
        if (!this.done && now - this.onAt <= CHECK_MS && typeof charge === 'number' && isFinite(charge) && charge > 0) {
            this.done = true; this.pct = Math.round(charge);
            if (charge < (cfg.hudBatteryLow || 60)) this.showUntil = now + SHOW_MS;
        }
        if (this.showUntil !== null && now < this.showUntil) return { kind: 'battery', pct: this.pct, limit: cfg.hudBatteryLow || 60 };
        return null;
    }
}
// the Position / size preview
const SAMPLE_REST = { kind: 'rest', mins: 120 }, SAMPLE_BATTERY = { kind: 'battery', pct: 58, limit: 60 }, SAMPLE_DPF = { kind: 'dpf', done: false, soot: 14.2 };
function badge(cv, x, y, s, col, fill) { if (!require('./badge-box').on('danger')) return; cv.roundRect(x + s, y + s, DW * s - 2 * s, DH * s - 2 * s, 10 * s, fill); cv.strokeRoundRect(x + s, y + s, DW * s - 2 * s, DH * s - 2 * s, 10 * s, 2 * s, col); }
function frame(w, h) { const { Canvas } = require('./kit/canvas'), cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]); const s = Math.min(w / DW, h / DH); return { cv, s, x: (w - DW * s) / 2, y: (h - DH * s) / 2 }; }
const hm = (mins) => Math.floor(mins / 60) + ':' + ('0' + (mins % 60)).slice(-2);
/** The rest badge: a cup, "Take a break", the driving time. */
function drawRest(v, w, h) {
    const { cv, s, x, y } = frame(w, h), S = require('./strings'), tr = S.tr, ko = S.language() === 'ko', cx = x + 44 * s, cy = y + 50 * s;
    badge(cv, x, y, s, TEAL, [6, 24, 22, 235]);
    cv.roundRect(cx - 22 * s, cy - 12 * s, 34 * s, 30 * s, 6 * s, TEAL); cv.roundRect(cx - 17 * s, cy - 7 * s, 24 * s, 20 * s, 4 * s, [6, 24, 22, 255]);
    cv.strokeRoundRect(cx + 10 * s, cy - 6 * s, 12 * s, 16 * s, 6 * s, 4 * s, TEAL); cv.fillRect(cx - 28 * s, cy + 20 * s, 46 * s, 4 * s, TEAL);
    [-12, -3, 6].forEach((dx) => cv.line(cx + dx * s, cy - 28 * s, cx + (dx + 3) * s, cy - 18 * s, 3 * s, TEAL));
    cv.text(tr('Take a break'), x + 86 * s, y + 32 * s, 24 * s, TEAL, { literal: true, font: 'bold' });
    cv.text(ko ? hm(v.mins) + ' 연속 운전' : hm(v.mins) + ' driving', x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr('Sleepy? Stop at a rest area'), x + 86 * s, y + 86 * s, 16 * s, '#9fd8d0', { literal: true });
    return cv;
}
/** The low battery badge: a battery, its charge and the limit. */
function drawBattery(v, w, h) {
    const { cv, s, x, y } = frame(w, h), S = require('./strings'), tr = S.tr, cx = x + 44 * s, cy = y + 48 * s;
    badge(cv, x, y, s, RED, [28, 10, 6, 235]);
    cv.strokeRoundRect(cx - 26 * s, cy - 16 * s, 50 * s, 34 * s, 5 * s, 3 * s, RED); cv.fillRect(cx + 25 * s, cy - 7 * s, 6 * s, 16 * s, RED); cv.fillRect(cx - 21 * s, cy - 11 * s, 14 * s, 24 * s, RED);
    cv.text(tr('Battery low'), x + 86 * s, y + 32 * s, 24 * s, RED, { literal: true, font: 'bold' });
    cv.text(tr('Charge') + ' ' + v.pct + '%', x + 86 * s, y + 62 * s, 22 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr('under') + ' ' + v.limit + '% · ' + tr('at the start'), x + 86 * s, y + 86 * s, 16 * s, '#e0b0a4', { literal: true });
    return cv;
}
/** (1.7.16, a diesel driver) The particulate filter: regenerating, and 10 s when it is done (dpf.js). */
function filterArt(cv, x, y, s, col) {
    cv.strokeRoundRect(x - 19 * s, y - 13 * s, 38 * s, 26 * s, 5 * s, 3 * s, col); cv.fillRect(x - 28 * s, y - 3 * s, 9 * s, 6 * s, col); cv.fillRect(x + 19 * s, y - 3 * s, 9 * s, 6 * s, col);
    [[-9, -5], [0, -5], [9, -5], [-9, 5], [0, 5], [9, 5]].forEach((p) => cv.circle(x + p[0] * s, y + p[1] * s, 2.6 * s, col));
}
const grams = (g) => (typeof g === 'number' && isFinite(g) ? g.toFixed(1) + ' g' : '--');
function drawDpf(v, w, h) {
    const { cv, s, x, y } = frame(w, h), tr = require('./strings').tr, col = v.done ? GREEN : ORANGE, tx = x + 86 * s, lit = { literal: true, font: 'bold' }, room = 176 * s;
    const line = (t, by, size, c, o) => { const wide = cv.textWidth(t, size, o); cv.text(t, tx, by, wide > room ? size * room / wide : size, c, o); };
    badge(cv, x, y, s, col, v.done ? [6, 26, 14, 235] : [34, 20, 4, 235]); filterArt(cv, x + 44 * s, y + 50 * s, 1.1 * s, col);
    line(tr(v.done ? 'DPF regenerated' : 'DPF regenerating'), y + 32 * s, 24 * s, col, lit); line(tr('Soot') + ' ' + grams(v.soot), y + 62 * s, 22 * s, '#ffffff', lit);
    line(tr(v.done ? 'You can switch it off' : 'Keep the engine on'), y + 86 * s, 17 * s, v.done ? '#b8ecc8' : '#ffd6a0', { literal: true });
    return cv;
}
/** (1.6.119) The cut-in and pedestrian / cyclist badge: the road user as on the lane picture, how far, from which side. */
const sideOf = (v) => (v.kind !== 'cutin' && Math.abs(v.y) < 0.8 ? 'Straight ahead' : v.y > 0 ? 'From the left' : 'From the right');
function drawRoad(v, w, h) {
    const { cv, s, x, y } = frame(w, h), tr = require('./strings').tr, art = require('./hud-art'), red = v.level === 'red', col = red ? '#ff343a' : '#ff9a1f';
    badge(cv, x, y, s, col, red ? [40, 6, 8, 235] : [34, 20, 4, 235]);
    const name = 'veh/' + ({ 0: 'pedestrian', 1: 'bicycle', 2: 'motorbike', 4: 'truck' }[v.type] || 'car'), sz = art.size(name), k = Math.min(54 / sz.w, 76 / sz.h) * s;
    art.paint(cv, name, x + 44 * s - sz.w * k / 2, y + 48 * s - sz.h * k / 2, sz.w * k, sz.h * k);
    cv.text(tr(v.label), x + 86 * s, y + 32 * s, 24 * s, col, { literal: true, font: 'bold' });
    cv.text(Math.round(v.x) + ' m', x + 86 * s, y + 63 * s, 28 * s, '#ffffff', { literal: true, font: 'bold' });
    cv.text(tr(sideOf(v)), x + 86 * s, y + 86 * s, 17 * s, red ? '#ffb0b2' : '#ffd6a0', { literal: true });
    return cv;
}
/** One line of a pair: what it says, its value, their colour and its picture. */
function lineOf(it) {
    const S = require('./strings'), tr = S.tr, v = it.v;
    if (it.kind === 'tpms') { const P = require('./tpms-hud'); return [(S.language() === 'ko' ? '공기압 ' : 'Tyre ') + tr(P.NAMES[v.tyre]), P.shown(v.bar, v.unit) + ' ' + P.unitName(v.unit), '#ffb020', (cv, x, y, s) => P.car(cv, x - 16 * s, y - 20 * s, 0.267 * s, v.low)]; }
    if (it.kind === 'ice') { const I = require('./ice-hud'), ice = v.ice !== null; return [tr(ice ? 'Ice warning' : 'Cold tyres'), (ice ? v.ice : v.cold) + '°C', ice ? I.BLUE : I.AMBER, (cv, x, y, s) => (ice ? I.flake(cv, x, y, 17 * s, I.BLUE, 3 * s) : I.tyre(cv, x, y, 17 * s))]; }
    if (it.kind === 'warm') return [tr('Engine warm-up'), tr('Oil') + ' ' + v.oil + '°', '#8fc2ff', (cv, x, y, s) => { cv.roundRect(x - 5 * s, y - 17 * s, 10 * s, 26 * s, 5 * s, '#3c82ff'); cv.circle(x, y + 9 * s, 8 * s, '#3c82ff'); }];
    if (it.kind === 'rest') return [tr('Take a break'), hm(v.mins), TEAL, (cv, x, y, s) => { cv.roundRect(x - 15 * s, y - 9 * s, 22 * s, 20 * s, 4 * s, TEAL); cv.strokeRoundRect(x + 5 * s, y - 5 * s, 9 * s, 11 * s, 4 * s, 3 * s, TEAL); cv.fillRect(x - 17 * s, y + 13 * s, 28 * s, 3 * s, TEAL); }];
    if (it.kind === 'dpf') { const col = v.done ? GREEN : ORANGE; return [tr(v.done ? 'DPF regenerated' : 'DPF regenerating'), grams(v.soot), col, (cv, x, y, s) => filterArt(cv, x, y, 0.62 * s, col)]; }
    return [tr('Battery low'), v.pct + '%', RED, (cv, x, y, s) => { cv.strokeRoundRect(x - 17 * s, y - 10 * s, 31 * s, 21 * s, 4 * s, 2.5 * s, RED); cv.fillRect(x + 15 * s, y - 4 * s, 4 * s, 9 * s, RED); cv.fillRect(x - 13 * s, y - 6 * s, 9 * s, 13 * s, RED); }];
}
/** (1.7.11) Two of them in one badge, a line each, as the ice and the cold tyres were. */
function drawPair(two, w, h) {
    const { cv, s, x, y } = frame(w, h), lit = { literal: true, font: 'bold' }, l = two.map(lineOf);
    badge(cv, x, y, s, l[0][2], [10, 14, 20, 235]); cv.line(x + 56 * s, y + 48 * s, x + 258 * s, y + 48 * s, s, '#33404e');
    l.forEach(([name, value, col, art], i) => {
        const cy = y + (i ? 69 : 27) * s, right = Object.assign({ align: 'right' }, lit), room = 194 * s - cv.textWidth(value, 22 * s, lit); let size = 23 * s;
        const wide = cv.textWidth(name, size, lit); if (wide > room) size = Math.max(14 * s, size * room / wide);
        art(cv, x + 30 * s, cy, s); cv.text(name, x + 58 * s, cy + 8 * s, size, col, lit); cv.text(value, x + 260 * s, cy + 8 * s, 22 * s, '#ffffff', right);
    });
    return cv;
}
/** One item drawn: { kind: 'pair' | 'road' | 'tpms' | 'ice' | 'warm' | 'rest' | 'battery' | 'dpf', v }. */
function drawItem(it, w, h) {
    if (it.kind === 'pair') return drawPair(it.v, w, h);
    if (it.kind === 'warm') return require('./warm-hud').drawSized(it.v, w, h);
    if (it.kind === 'tpms') return require('./tpms-hud').drawSized(it.v, w, h);
    if (it.kind === 'ice') return require('./ice-hud').drawSized(it.v, w, h);
    if (it.kind === 'road') return drawRoad(it.v, w, h);
    if (it.kind === 'rest') return drawRest(it.v, w, h);
    if (it.kind === 'dpf') return drawDpf(it.v, w, h);
    return drawBattery(it.v, w, h);
}
function itemKey(it) {
    if (it.kind === 'pair') return 'pair' + it.v.map(itemKey).join('+');
    if (it.kind === 'warm') return 'warm' + require('./warm-hud').key(it.v);
    if (it.kind === 'tpms') return require('./tpms-hud').key(it.v);
    if (it.kind === 'ice') return require('./ice-hud').key(it.v);
    if (it.kind === 'road') return JSON.stringify(['road', it.v.label, it.v.type, it.v.level, Math.round(it.v.x), sideOf(it.v), require('./strings').language()]) + require('./badge-box').key('danger');
    if (it.kind === 'dpf') return JSON.stringify(['dpf', !!it.v.done, grams(it.v.soot), require('./strings').language()]) + require('./badge-box').key('danger');
    return JSON.stringify([it.kind, it.v.mins, it.v.pct, it.v.limit, require('./strings').language()]) + require('./badge-box').key('danger');
}
/** Which of n shows at now. */
const turnOf = (n, now) => n > 1 ? Math.floor(now / TURN_MS) % n : 0;
/** What takes turns, in the menu's order; (1.7.11, the user) two at a time in two lines, one alone as its own badge: the ice and
 *  the cold tyres are two of them. */
function itemsOf(tpms, ice, rest, battery, warm, dpf) {
    const one = (k) => ice && Object.assign({}, ice, { [k === 'ice' ? 'cold' : 'ice']: null });
    const l = [['tpms', tpms], ['ice', ice && ice.ice !== null && one('ice')], ['ice', ice && ice.cold !== null && one('cold')], ['warm', warm], ['rest', rest], ['battery', battery], ['dpf', dpf]].filter((x) => x[1]).map((x) => ({ kind: x[0], v: x[1] })), out = [];
    for (let i = 0; i < l.length; i += 2) out.push(i + 1 < l.length ? { kind: 'pair', v: [l[i], l[i + 1]] } : l[i]); return out;
}
/** kind is in the list, alone or in a pair. */
const has = (list, kind) => list.some((x) => x.kind === kind || x.kind === 'pair' && x.v.some((y) => y.kind === kind));
/** What the place shows: { list, wait: the others wait }. now: { road, tpms, ice, warm, rest, battery, dpf }, each null when not; over: the
 *  stock cruise control, the parking radar or a message is there; covered: a vehicle alert is, with no room beside it. The parts
 *  hidden one by one before 1.6.84 stay so. */
function choose(cfg, now, over, covered) {
    const own = !cfg.hudDangerHidden, warm = now.warm && !now.warm.done && !cfg.hudWarmHidden ? now.warm : null;
    if (over) return { list: [], wait: false };
    if (now.road && own) return { list: [{ kind: 'road', v: now.road }], wait: true };
    if (covered) return { list: [], wait: true };
    return { list: own ? itemsOf(now.tpms, now.ice, now.rest, now.battery, warm, now.dpf) : itemsOf(null, null, null, null, warm), wait: false };
}
/** While they wait: the time an alert of 10 s has begun moves on by ms. pairs: [[what it says now, its alert], ...]. */
function hold(ms, pairs) { pairs.forEach(([v, a]) => { if (!v) return; if (typeof a.firstAt === 'number') a.firstAt += ms; if (typeof a.showUntil === 'number') a.showUntil += ms; }); }
/** r moved the least it takes to be clear of other, sideways rather than down over the speed, inside the HUD the driver sees;
 *  null where there is no room. */
function beside(r, other) {
    if (!other || !D.overlaps(r, other)) return r; const V = D.HUD_VIEW, G = 4;
    const to = [{ x: r.x, y: other.y + other.h + G }, { x: r.x, y: other.y - r.h - G }, { x: other.x + other.w + G, y: r.y }, { x: other.x - r.w - G, y: r.y }].filter((p) => p.x >= Math.min(V.x, r.x) && p.y >= Math.min(V.y, r.y) && p.x + r.w <= Math.max(V.x + V.w, r.x + r.w) && p.y + r.h <= Math.max(V.y + V.h, r.y + r.h));
    const far = (p) => Math.abs(p.x - r.x) + 3 * Math.abs(p.y - r.y); return to.length ? Object.assign({}, r, to.reduce((a, p) => (far(p) < far(a) ? p : a))) : null;
}
/** (1.8.7, the user: "the camera on top, the danger alerts under it") which alert has the place. A vehicle alert (speeding, school
 *  zone, camera) keeps it all the time it shows; a danger alert that comes after it covers it for COVER_MS, then the vehicle
 *  alert again. Among the danger alerts the last to come covers the others for COVER_MS, then they show in turn. The covered ones' time runs
 *  on, so one whose time is over does not come back. Overlap and border (Hides them / Not hidden) says whether an alert covers:
 *  the danger alerts hudDangerHides, the vehicle alerts hudCarAlertClear; Not hidden: beside each other and in turn, as before. Those
 *  that come together show together. A cut-in / pedestrian is always in its place. One back within AGAIN_MS is not new. */
const COVER_MS = 2000; const AGAIN_MS = 3000;
class Newest {
    constructor() { this.seen = new Map(); this.came = new Map(); }
    /** Which there are, by name ('car' the vehicle alert, 'msg' a phone's message, both only on the place); now as choose()'s. */
    static names(cfg, now, car, msg) {
        const own = !cfg.hudDangerHidden, l = [];
        if (own) { if (now.road) l.push('road'); if (now.tpms) l.push('tpms'); if (now.ice && now.ice.ice !== null) l.push('ice'); if (now.ice && now.ice.cold !== null) l.push('cold'); ['rest', 'battery'].forEach((k) => { if (now[k]) l.push(k); }); if (now.dpf) l.push(now.dpf.done ? 'dpfDone' : 'dpf'); }
        if (now.warm && !now.warm.done && !cfg.hudWarmHidden) l.push('warm');
        if (car) l.push('car'); if (msg) l.push('msg'); return l;
    }
    /** hit: a cut-in / pedestrian warned this moment; fresh: another vehicle alert has just come. { only: the danger alerts to show (null: all), road: a road user among them, car: the vehicle alert covers them,
     *  ours: they cover it, msg: and the message }. */
    tick(names, hit, cfg, at, fresh) {
        names.forEach((k) => { if (!this.seen.has(k) || at - this.seen.get(k) > AGAIN_MS || k === 'car' && fresh || k === 'road' && (hit || at - this.seen.get(k) > 1000)) this.came.set(k, at); this.seen.set(k, at); });
        const mine = names.filter((k) => k !== 'car' && k !== 'msg'), has = (k) => names.indexOf(k) >= 0, road = has('road'), hides = cfg.hudDangerHides !== 'off';
        const rank = (k) => (at - this.came.get(k) >= COVER_MS ? -1 : this.came.get(k)), top = mine.length ? Math.max(...mine.map(rank)) : -1;
        const only = hides && top >= 0 ? mine.filter((k) => rank(k) === top) : null, on = (only || mine).indexOf('road') >= 0;
        // the vehicle alert: on top but for a danger alert's first COVER_MS, when that came after it
        const msgAt = has('msg') ? rank('msg') : -1, mineAt = !hides && road ? this.came.get('road') : top, newer = mineAt >= 0 && (!has('car') || mineAt > this.came.get('car')), car = mine.length > 0 && has('car') && !newer && cfg.hudCarAlertClear !== 'off';
        return { only, car, road: on, ours: mine.length > 0 && !car && (on || hides && newer), msg: has('msg') && !car && (on || hides && top >= 0 && top > msgAt) };
    }
}
/** now with only the names in it (null: as it is). */
function only(now, names) {
    if (!names) return now; const is = (k) => names.indexOf(k) >= 0, keep = (k) => (is(k) ? now[k] : null), ice = now.ice && { ice: is('ice') ? now.ice.ice : null, cold: is('cold') ? now.ice.cold : null };
    return Object.assign({}, now, { road: keep('road'), tpms: keep('tpms'), ice: ice && (ice.ice !== null || ice.cold !== null) ? Object.assign({}, now.ice, ice) : null, warm: keep('warm'), rest: keep('rest'), battery: keep('battery'), dpf: is('dpf') || is('dpfDone') ? now.dpf : null });
}
const OWN = ['hudTpms', 'hudIce', 'hudIceCold', 'hudRest', 'hudBattery', 'hudCutin', 'hudVru'];
// the DPF: only on a diesel car
const ownOn = (cfg) => OWN.some((k) => cfg[k] === 'on') || cfg.hudDpf === 'on' && D.isDiesel();
const anyOn = (cfg) => ownOn(cfg) || cfg.hudWarm === 'on';
/** On and not hidden (each by itself, before 1.6.84). */
const anyShown = (cfg) => ownOn(cfg) && !cfg.hudDangerHidden || cfg.hudWarm === 'on' && !cfg.hudWarmHidden;
/** The Position / size sample: a road user, then all the others. */
const previewOf = (cfg) => [{ kind: 'road', v: SAMPLE_ROAD }].concat(itemsOf(Object.assign({}, require('./tpms-hud').SAMPLE, { unit: cfg.hudTpmsUnit || 'psi', limit: cfg.hudTpmsLow || 34 }), require('./ice-hud').SAMPLE, SAMPLE_REST, SAMPLE_BATTERY, require('./warm-hud').SAMPLE, D.isDiesel() ? SAMPLE_DPF : null));
class DangerOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    /** items: choose(...).list; preview: the Position / size sample (all in turn); at: where, if not its own place. True while shown. */
    tick(items, cfg, preview, now, at) {
        let list = items || [];
        if (preview) list = previewOf(cfg);
        if (!list.length) { this.hide(); return false; }
        const g = !preview && at || D.dangerRect(cfg), r = { w: g.iw || g.w, h: g.ih || g.h }; let l = this.layer;
        if (l && (l.w !== r.w || l.h !== r.h)) { this.client.drop(l.ref); l = this.layer = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 12, x: g.x, y: g.y, w: g.w, h: g.h, iw: r.w, ih: r.h, visible: false }); if (!ref) return false; l = this.layer = { ref, x: g.x, y: g.y, dw: g.w, dh: g.h, w: r.w, h: r.h, key: null, visible: false }; }
        const i = turnOf(list.length, now), it = list[i], k = itemKey(it) + '|' + i + '/' + list.length + '|' + r.w + 'x' + r.h;
        if (l.key !== k) {
            const im = drawItem(it, r.w, r.h);
            if (list.length > 1) { const s = Math.min(r.w / DW, r.h / DH), x = (r.w - DW * s) / 2, y = (r.h - DH * s) / 2, two = it.kind === 'pair', right = two ? 135 + (list.length - 1) * 6 : 258; for (let n = 0; n < list.length; n++) im.circle(x + (right - (list.length - 1 - n) * 12) * s, y + (two ? 89 : 14) * s, 3.5 * s, n === i ? '#ffffff' : '#55606c'); }
            this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = k;
        }
        if (l.x !== g.x || l.y !== g.y || l.dw !== g.w || l.dh !== g.h) { this.client.set(l.ref, { x: g.x, y: g.y, w: g.w, h: g.h }); l.x = g.x; l.y = g.y; l.dw = g.w; l.dh = g.h; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    hide() { const l = this.layer; if (l && l.visible) { this.client.set(l.ref, { visible: false }); l.visible = false; } }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { RestAlert, BatteryAlert, DangerOverlay, drawRest, drawBattery, drawRoad, SAMPLE_ROAD, drawItem, itemsOf, has, choose, hold, beside, Newest, only, COVER_MS, turnOf, anyOn, anyShown, SAMPLE_REST, SAMPLE_BATTERY, SAMPLE_DPF, TURN_MS, SHOW_MS, REST_GAP_MS, REPEAT_MS, CHECK_MS, START_GAP_MS };
