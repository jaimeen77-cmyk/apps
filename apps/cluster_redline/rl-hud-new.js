'use strict';
// Eight layouts drawn anew (1.7.60, the user, from drawings shown first): Data logger, Analog needle, G-force + RPM rings, Sport
// HUD, Tyres & trip, G-G trail, Pedal gauge and Fuel economy gauge. Their letters were far too small on the HUD: a readout's name
// (45) and value (79) are now as large as the M shift lights' there, nothing is under 38. Lit from above (lit.js), as Ramp is.
// Drawn in a 1100 x 375 space laid in the middle of the layouts' 1088 x 480 one (rl-hud-x.js), so frames, elements, Position /
// size and the render cache are as for the others. While an element is measured there are no pixels: it says its box (reserve).
const { language } = require('./strings'), { HOUR } = require('./hour-chime'), { thermo } = require('./rl-thermo'), LIT = require('./lit');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)), isNum = (x) => typeof x === 'number' && isFinite(x), RAD = Math.PI / 180;
const LABEL = 45, VALUE = 79, SMALL = 38, GEAR = 180, DX = -6, DY = 52;
const C = { label: '#b4bfcc', text: '#f4f7fb', scale: '#d3dbe5', red: '#ff5a50', orange: '#ff7a2a', yellow: '#ffd522', line: '#eef3f8' };
const ko = () => language() === 'ko', want = (f, p) => !f.only || f.only === p, wantRead = (f, i) => want(f, 'read') || f.only === 'read' + 'ABCD'[i];
const rpmText = (d) => (d.word ? d.word : isNum(d.rpm) ? String(Math.round(d.rpm / 10) * 10) : '----');
const mode = (f) => { const m = String(f.drive || ''), k = ko(); return /SPORT|BOOST/.test(m) ? [k ? '스포츠' : 'SPORT', '#ff4a36'] : /ECO/.test(m) ? [k ? '에코' : 'ECO', '#2bd46a'] : m ? [k ? '컴포트' : 'COMFORT', '#4d95ff'] : ['', C.text]; };
const cue = (f) => { const c = f.cue, r = isNum(f.d.rpm) ? f.d.rpm : 0; return { p: clamp((r - c.from) / Math.max(1, c.at - c.from), 0, 1), flash: c.shift || c.limiter, on: f.blink !== false }; };
const box = (cv, x0, y0, x1, y1) => { if (cv.reserve) cv.reserve(x0, y0, x1 - x0, y1 - y0); };
const pt = (cx, cy, r, a) => [cx + r * Math.sin(a * RAD), cy - r * Math.cos(a * RAD)];

/** A text no wider than room (down to 0.55 of its size). look: a gradient's name (lit.js FIGURES), else col. */
function words(cv, v, x, y, size, col, align, room, look, font) {
    const o = { align: align || 'left', font: font || 'bold', literal: true }; let s = size;
    if (room && cv.textWidth) { const w = cv.textWidth(String(v), s, o); if (w > room) s = Math.max(size * 0.55, s * room / w); }
    if (!look) cv.text(v, x, y, s, col, o); else if (cv.lit) cv.lit(v, x, y, s, look, o); else LIT.text(cv, v, x, y, s, look, o);
}
const gear = (cv, f, h, x, y, size) => words(cv, h.gearText(f.d), x, y, size || GEAR, C.text, 'center', 0, 'gear', h.gearFont(f.opts));
const TEMP = ['oil', 'outside', 'coolant', 'gearbox'];
/** A readout: its name, its value 69 under it, and in gauge mode a bar under that. bar: { w, n (blocks), tone(k, n), slant }. */
function readout(cv, f, i, x, y, align, room, bar) {
    const it = f.readouts[i]; if (!it || !wantRead(f, i)) return;
    words(cv, it.label, x, y, LABEL, C.label, align, room);
    const col = it.tone === 'hour' ? HOUR : it.tone === 'hot' ? '#ff5a3a' : it.tone === 'cold' ? '#5ab0ff' : null;
    words(cv, it.value, x, y + 69, VALUE, col || C.text, align, room, col ? null : 'white');
    if (!bar || !it.gauge || it.frac === null || it.frac === undefined) return;
    const w = bar.w, x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y0 = y + 81, H = 13, n = bar.n || 14, p = w / n, lit = Math.round(clamp(it.frac, 0, 1) * n);
    if (TEMP.includes(it.id)) { thermo(cv, x0, y0 + H / 2, w, 11, it.frac, it.tone === 'hot' ? '#ff4a36' : bar.temp || '#2fd27a', { glass: C.scale }); return; }
    const s = LIT.surface(cv); if (!s) { box(cv, x0, y0, x0 + w, y0 + H); return; }
    const name = (k) => bar.tone ? bar.tone(k, n) : 'silver', sl = bar.slant || 0;
    LIT.fill(s, LIT.pixels(s, 'mini' + [i, x0, y0, w, n, sl, bar.id].join(), [x0, y0, x0 + w + sl, y0 + H], (X, Y) => {
        const u = X - x0 - sl * (y0 + H - Y) / H, k = Math.floor(u / p); if (k < 0 || k >= n) return null; const c = LIT.at(LIT.tone(name(k)), clamp((Y - y0) / H, 0, 1));
        return { e: k, cov: LIT.boxIn(s, u - k * p, Y, 0, y0, p - 3, y0 + H), lit: c, off: LIT.mix(c, [0, 0, 0], 0.4), a: 0.32 };
    }), lit, 0);
}
/** The colour's name at v rpm: the layout's own, yellow and red towards the change point, red in the red zone; the power's on electricity. */
const toneAt = (f, v, low) => (f.ev ? f.ev.col : v >= f.redline || v >= f.cue.red ? 'red' : v >= f.cue.yellow ? 'amber' : low);
const offAt = (f, v) => (!f.ev && v >= f.redline ? 'redOff' : !f.ev && v >= f.cue.yellow ? 'amberOff' : 'track');
const cueKey = (f) => [f.max, f.redline, f.cue.yellow, f.cue.red, f.ev ? f.ev.col : ''].join();
/** The lit part gone between the flashes at the shift point. */
const dark = (f) => f.cue.shift && !f.blink;
const revs = (f) => (isNum(f.d.rpm) ? clamp(f.d.rpm, 0, f.max) : 0);
/** Straight marks a..b px out from a dial's centre at angle a. */
const tick = (cv, cx, cy, r0, r1, a, w, c) => { const p = pt(cx, cy, r0, a), q = pt(cx, cy, r1, a), nx = Math.cos(a * RAD) * w / 2, ny = Math.sin(a * RAD) * w / 2; cv.quad([[p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny], [p[0] + nx, p[1] + ny]], c); };
/** A thin ring. */
const hoop = (s, cx, cy, r, w, c, a) => { const col = LIT.hex(c), R = r + w; LIT.dab(s, [cx - R, cy - R, cx + R, cy + R], (x, y) => { const v = clamp((w / 2 - Math.abs(Math.hypot(x - cx, y - cy) - r)) * s.k + 0.5, 0, 1); return v > 0 ? [col, v * (a || 1)] : null; }); };
/** The G meter's glass: clear in the middle, lighter at its rim. */
const glass = (s, cx, cy, R) => { const col = LIT.hex('#8fb0d6'); LIT.dab(s, [cx - R, cy - R, cx + R, cy + R], (x, y) => { const d = Math.hypot(x - cx, y - cy), v = clamp((R - d) * s.k + 0.5, 0, 1); return v > 0 ? [col, v * (0.03 + 0.2 * Math.pow(d / R, 4))] : null; }); };

/* ---------- Data logger ---------- */
const RD_LOG = { w: 150, n: 14, tone: (k) => (k < 10 ? 'green' : k < 12 ? 'amber' : 'red'), id: 'log' };
function drawLogger(cv, f, h) {
    const x0 = 110, w = 880, y0 = 6, y1 = 68, n = 40, p = w / n, d = f.d;
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv); if (!s) box(cv, x0, y0, x0 + w, y1);
        else {
            const G = LIT.pixels(s, 'log' + cueKey(f), [x0, y0, x0 + w, y1], (x, y) => {
                const i = clamp(Math.floor((x - x0) / p), 0, n - 1), v = i / n * f.max, t = clamp((y - y0) / (y1 - y0), 0, 1), b = x0 + i * p, cov = clamp(LIT.roundIn(x, y, b + 2, y0, b + p - 2, y1, 3) * s.k + 0.5, 0, 1);
                return cov > 0 ? { e: i, cov, lit: LIT.at(LIT.tone(toneAt(f, v, 'green')), t), off: LIT.at(LIT.tone(offAt(f, v + f.max / n / 2)), t) } : null;
            });
            const end = dark(f) ? -1 : revs(f) / f.max * n; LIT.fill(s, G, end, 0);
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) words(cv, String(k), x0 + w * k * 1000 / f.max + (k ? k * 1000 === f.max ? -4 : 0 : 4), 110, SMALL, k * 1000 >= f.redline ? C.red : C.scale, 'center');
    }
    const gx = 110, gy = 134, gw = 216, gh = 232;
    if (want(f, 'gear')) {
        const s = LIT.surface(cv); if (!s) box(cv, gx, gy, gx + gw, gy + gh);
        else LIT.still(s, 'logbox', h.scaled, (c, z) => {
            const L = LIT.stops([[0, '#ffb27a'], [0.4, '#ff7a2a'], [1, '#a8420c']]), O = LIT.hex(C.orange);
            LIT.dab(z, [gx, gy, gx + gw, gy + gh], (x, y) => { const q = LIT.roundIn(x, y, gx, gy, gx + gw, gy + gh, 14), t = (y - gy) / gh, all = clamp(q * z.k + 0.5, 0, 1); if (!all) return null; const line = clamp((4 - q) * z.k + 0.5, 0, 1), a = line + (1 - line) * (t < 0.5 ? 0.3 - 0.48 * t : 0.08 - 0.08 * (t - 0.5)); return [line > 0.5 ? LIT.at(L, t) : O, all * Math.max(0.02, a)]; });
        });
        words(cv, ko() ? '기어' : 'GEAR', gx + 16, gy + 44, SMALL, C.orange, 'left', 130); gear(cv, f, h, gx + gw / 2, gy + 206);
    }
    if (want(f, 'mode') && f.mode) words(cv, f.mode, gx + gw - 16, gy + 46, LABEL, C.orange, 'right');
    if (want(f, 'rpm')) {
        if (!f.ev) words(cv, ko() ? '회전수' : 'RPM', 990, 186, LABEL, C.label, 'right', 240);
        words(cv, rpmText(d), 990, f.ev ? 270 : 290, 124, f.ev ? f.ev.col : C.yellow, 'right', 250, f.ev ? null : f.cue.shift ? 'red' : 'yellow');
    }
    [[362, 170], [560, 170], [362, 292], [560, 292]].forEach((q, i) => readout(cv, f, i, q[0], q[1], 'left', i % 2 ? 164 : 180, RD_LOG));
}

/* ---------- Analog needle ---------- */
function drawNeedle(cv, f, h) {
    const cx = 550, cy = 352, R = 338, r = 296, A = (v) => -90 + 180 * clamp(v, 0, f.max) / f.max;
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv); if (!s) box(cv, cx - R - 4, cy - R - 4, cx + R + 4, cy + 11);
        else {
            const a = A(revs(f)), red = f.ev ? 999 : A(f.redline), low = f.ev ? f.ev.col : 'orange';
            LIT.fill(s, LIT.pixels(s, 'needle' + [f.max, f.redline, low].join(), [cx - R, cy - R, cx + R, cy + 2], (x, y) => { const v = LIT.bandAt(s, x, y, cx, cy, r, R, -90, 90); return v && { e: v[1], cov: v[0], lit: LIT.at(LIT.tone(v[1] >= red ? 'red' : low), v[2]), off: LIT.at(LIT.tone(v[1] >= red ? 'red' : 'track'), v[2]) }; }), a, 0.4, [0.16, -90]);
            LIT.still(s, 'needle' + [f.max, f.redline, !!f.ev].join(), h.scaled, (c, z) => {
                LIT.dab(z, [cx - R - 6, cy - R - 6, cx + R + 6, cy + 3], (x, y) => { const v = LIT.bandAt(z, x, y, cx, cy, R - 1, R + 4, -90.4, 90.4); return v ? [[223, 230, 238], v[0]] : null; });
                for (let v = 0; v <= f.max; v += 500) tick(c, cx, cy, v % 1000 ? R - 20 : r - 8, R + 2, A(v), v % 1000 ? 3 : 6, !f.ev && v >= f.redline ? '#ffd9d4' : '#f1f5f9');
                LIT.dab(z, [cx - 138, cy - 138, cx + 138, cy + 2], (x, y) => { const v = LIT.bandAt(z, x, y, cx, cy, 126, 137, -90, 90); if (v) return [LIT.at(LIT.tone(low), v[2]), v[0]]; const q = Math.hypot(x - cx, y - cy); return q < 126.5 && y < cy ? [LIT.hex(LIT.at(LIT.tone(low), 0.6)), 0.02 + 0.16 * Math.pow(q / 126, 5)] : null; });
            });
            // the needle: its outer part alone, so the gear in the hub stays free
            const u = [Math.sin(a * RAD), -Math.cos(a * RAD)], tip = pt(cx, cy, R - 22, a), hot = f.cue.shift && f.blink, T = LIT.tone(hot ? 'red' : low);
            LIT.glow(s, tip[0], tip[1], 62, 62, hot ? '#ff4a36' : LIT.at(T, 0.4), 0.5, [cx - R - 4, cy - R - 4, cx + R + 4, cy + 4]);
            const e0 = pt(cx, cy, 137, a), e1 = pt(cx, cy, R - 2, a);
            LIT.dab(s, [Math.min(e0[0], e1[0]) - 12, Math.min(e0[1], e1[1]) - 12, Math.max(e0[0], e1[0]) + 12, Math.max(e0[1], e1[1]) + 12], (x, y) => { const l = (x - cx) * u[0] + (y - cy) * u[1], q = -(x - cx) * u[1] + (y - cy) * u[0], half = 10 - 7 * (l - 137) / (R - 139); if (l < 135 || l > R) return null; const v = clamp((half - Math.abs(q)) * s.k + 0.5, 0, 1) * clamp((R - 2 - l) * s.k + 0.5, 0, 1) * clamp((l - 137) * s.k + 0.5, 0, 1); return v > 0 ? [LIT.at(T, clamp(0.12 + 0.7 * (q / half + 1) / 2, 0, 1)), v] : null; });
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) { const e = k === 0 ? -1 : k * 1000 === f.max ? 1 : 0, l = pt(cx, cy, r - 42, A(k * 1000)); words(cv, String(k), l[0] + e * 4, l[1] + (e ? -2 : 17), 48, k * 1000 >= f.redline ? C.red : C.text, 'center'); }
    }
    if (want(f, 'gear')) gear(cv, f, h, cx - 4, cy - 8, 150);
    if (want(f, 'mode') && f.mode) words(cv, f.mode, cx + 46, cy - 66, LABEL, C.orange);
    [[168, 288, 'right', 158], [932, 288, 'left', 158], [262, 56, 'right', 200], [838, 56, 'left', 200]].forEach((q, i) => readout(cv, f, i, q[0], q[1], q[2], q[3]));
}

/* ---------- G-force + RPM rings ---------- */
function drawRings(cv, f, h) {
    const g = [250, 150], R = 142, c = [850, 186], r1 = 176, r0 = 138, A = (v) => -135 + 270 * clamp(v, 0, f.max) / f.max, G = f.g || {};
    if (want(f, 'gmeter')) {
        const s = LIT.surface(cv); if (!s) box(cv, g[0] - R - 3, g[1] - R - 3, g[0] + R + 3, g[1] + R + 3);
        else {
            LIT.still(s, 'ringsg', h.scaled, (q, z) => { glass(z, g[0], g[1], R); q.fillRect(g[0] - R, g[1] - 1.2, 2 * R, 2.4, '#4c5766'); q.fillRect(g[0] - 1.2, g[1] - R, 2.4, 2 * R, '#4c5766'); hoop(z, g[0], g[1], R / 2, 2.5, '#5d6978'); hoop(z, g[0], g[1], R, 4, '#8d9bad'); });
            const lat = isNum(G.lat) ? clamp(G.lat, -1.2, 1.2) : 0, lon = isNum(G.long) ? clamp(G.long, -1.2, 1.2) : 0, k = Math.min(1, 1.2 / Math.max(1e-6, Math.hypot(lat, lon))) * (R - 22) / 1.2, b = [g[0] + lat * k, g[1] - lon * k], l = Math.hypot(b[0] - g[0], b[1] - g[1]);
            if (l > 4) { const y = LIT.hex(C.yellow), ux = (b[0] - g[0]) / l, uy = (b[1] - g[1]) / l; LIT.dab(s, [Math.min(g[0], b[0]) - 5, Math.min(g[1], b[1]) - 5, Math.max(g[0], b[0]) + 5, Math.max(g[1], b[1]) + 5], (x, yy) => { const t = (x - g[0]) * ux + (yy - g[1]) * uy, q = Math.abs((x - g[0]) * uy - (yy - g[1]) * ux); return t > 0 && t < l ? [y, clamp((3.5 - q) * s.k + 0.5, 0, 1) * 0.9 * t / l] : null; }); }
            LIT.glow(s, b[0], b[1], 44, 44, C.yellow, 0.5, [g[0] - R, g[1] - R, g[0] + R, g[1] + R]); LIT.ball(s, b[0], b[1], 19);
        }
        words(cv, isNum(G.total) ? G.total.toFixed(2) + ' G' : '-- G', g[0], 360, VALUE, C.yellow, 'center', 280, 'yellow');
    }
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv); if (!s) box(cv, c[0] - r1 - 4, c[1] - r1 - 4, c[0] + r1 + 4, c[1] + r1 * Math.SQRT1_2 + 4);
        else {
            const r = revs(f), t = f.cue.shift ? 'red' : toneAt(f, r, 'orange'), a = dark(f) ? -999 : A(r), red = f.ev ? 999 : A(f.redline);
            LIT.fill(s, LIT.pixels(s, 'rings' + [f.max, f.redline, t, !!f.ev].join(), [c[0] - r1, c[1] - r1, c[0] + r1, c[1] + r1 * 0.75], (x, y) => { const v = LIT.bandAt(s, x, y, c[0], c[1], r0, r1, -135, 135); return v && { e: v[1], cov: v[0], lit: LIT.at(LIT.tone(t), v[2]), off: LIT.at(LIT.tone(v[1] >= red ? 'redOff' : 'track'), v[2]) }; }), r > 0 ? a : -999, 0.45);
            for (let v = 1000; v < f.max; v += 1000) tick(cv, c[0], c[1], r1 - 12, r1, A(v), 4, v < r && a > -999 ? [70, 24, 4, 190] : '#cfd8e2');
            if (r > 0 && a > -999) { const e = pt(c[0], c[1], 157, a); LIT.glow(s, e[0], e[1], 54, 54, LIT.at(LIT.tone(t), 0.35), 0.45, [c[0] - r1 - 4, c[1] - r1 - 4, c[0] + r1 + 4, c[1] + r1 * 0.75]); tick(cv, c[0], c[1], r0 - 3, r1 + 3, a - 0.4, 5, '#fff3e6'); }
        }
    }
    if (want(f, 'gear')) gear(cv, f, h, c[0] - 6, c[1] + 62);
    if (want(f, 'mode') && f.mode) words(cv, f.mode, c[0] + 52, c[1] - 34, LABEL, C.orange);
    if (want(f, 'rpm')) words(cv, rpmText(f.d), c[0], 360, 62, evOr(f, '#dfe6ee'), 'center', 200);
    // one under the other for one or two, two by two for more, between the circles
    const n = f.readouts.length;
    f.readouts.forEach((it, i) => (n > 2 ? readout(cv, f, i, i % 2 ? 603 : 463, i < 2 ? 98 : 240, 'center', 124) : readout(cv, f, i, 531, n > 1 ? 98 + i * 142 : 168, 'center', 240)));
}
const evOr = (f, c) => (f.ev ? f.ev.col : c);

/* ---------- Sport HUD ---------- */
const RD_SPORT = { w: 150, n: 14, slant: 5, tone: (k, n) => (k >= n - 2 ? 'amber' : 'silver'), id: 'sport' };
function drawSportHud(cv, f, h) {
    const cx = 550, x0 = 80, x1 = 1006, y0 = 42, y1 = 78, sl = 14, n = 42, X = (v) => x0 + (x1 - x0) * v / f.max, q = cue(f), p = (x1 - x0) / n;
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv); if (!s) box(cv, x0 - 4, y0, x1 + sl, 95);
        else {
            const all = f.cue.shift && f.blink;
            LIT.fill(s, LIT.pixels(s, 'sport' + (all ? 'red' : '') + cueKey(f), [x0, y0, x1 + sl, y1], (x, y) => {
                const u = x - x0 - sl * (y1 - y) / (y1 - y0), i = Math.floor(u / p); if (i < 0 || i >= n) return null; const v = (i + 0.5) / n * f.max, t = clamp((y - y0) / (y1 - y0), 0, 1);
                return { e: i, cov: LIT.boxIn(s, u - i * p, y, 2, y0, p - 2, y1), lit: LIT.at(LIT.tone(all ? 'red' : toneAt(f, v, 'silver')), t), off: LIT.at(LIT.tone(offAt(f, v)), t) };
            }), dark(f) ? -1 : revs(f) > 50 ? revs(f) / f.max * n : -1, 0);
            LIT.still(s, 'sport' + [f.max, !!f.ev].join(), h.scaled, (c, z) => { const L = [223, 230, 238]; LIT.dab(z, [x0 - 4, 83, x1 + sl, 87], (x, y) => [L, LIT.boxIn(z, x, y, x0 - 4, 83.5, x1 + sl, 86.5) * (0.3 + 0.7 * (1 - Math.abs(x - 550) / 480))]); if (!f.ev) for (let v = 0; v <= f.max; v += 1000) c.fillRect(X(v) - 1.5, 85, 3, 10, L); });
        }
        if (!f.ev) { for (let v = 0; v <= f.max; v += 1000) words(cv, String(v / 1000), X(v), 134, 46, v >= f.redline ? C.red : '#e6ecf2', 'center'); words(cv, '×1000', 1020, 30, SMALL, C.label, 'right'); }
    }
    if (want(f, 'alert')) {
        const s = LIT.surface(cv), lit = q.flash ? 7 : Math.floor(q.p * 7 + 1e-6); if (!s) box(cv, cx - 158, -4, cx + 158, 36);
        else for (let i = 0; i < 7; i++) { const x = cx + (i - 3) * 46, on = i < lit && (!q.flash || q.on), t = q.flash || i > 3 ? 'red' : 'amber'; if (on) LIT.glow(s, x, 16, 20, 20, LIT.at(LIT.tone(t), 0.3), 0.5, [cx - 158, -4, cx + 158, 36]); LIT.ball(s, x, 16, 13, LIT.tone(on ? t : t + 'Off')); }
    }
    if (want(f, 'gear')) {
        const s = LIT.surface(cv); if (!s) box(cv, cx - 262, 174, cx + 262, 264);
        else LIT.still(s, 'wings', h.scaled, (c) => [1, -1].forEach((k) => { const x = (v) => cx + k * v, seg = [[262, 262], [234, 262], [205, 262], [176, 262], [136, 176], [111, 176], [86, 176]], tone = LIT.stops([[0, '#5a2c12'], [0.5, '#a99a90'], [1, '#dfe6ee']]); for (let i = 1; i < seg.length; i++) c.line(x(seg[i - 1][0]), seg[i - 1][1], x(seg[i][0]), seg[i][1], 4, LIT.at(tone, i / 6).map(Math.round)); }));
        gear(cv, f, h, cx, 254, 158);
    }
    if (want(f, 'rpm')) { words(cv, rpmText(f.d), cx, 344, 104, evOr(f, C.text), 'center', 0, f.ev ? null : f.cue.shift && f.blink ? 'red' : 'white'); if (!f.ev) words(cv, 'rpm', cx + 118, 344, 50, C.label); }
    if (want(f, 'mode')) { const m = mode(f); if (m[0]) words(cv, m[0], cx - 124, 344, LABEL, m[1], 'right', 150); }
    [[80, 184, 'left'], [1020, 184, 'right'], [80, 304, 'left'], [1020, 304, 'right']].forEach((r, i) => readout(cv, f, i, r[0], r[1], r[2], 190, RD_SPORT));
}

/* ---------- Tyres & trip ---------- */
const PSI = 14.5038, tyreCol = (t) => (!isNum(t) ? '#7f8d9f' : t < 20 ? '#3aa0ff' : t < 45 ? '#2fd27a' : t < 75 ? '#ffcf33' : '#ff4a3a');
const TYRE = 55, ROOM = 155;   // the temperature and the pressure: 0.7 of the values' size (1.7.69, the user)
const RD_TYRES = { w: 150, n: 14, tone: () => 'orange', temp: '#ff9a1a', id: 'tyres' };
function drawTyres(cv, f, h) {
    const cx = 550, top = 4, K = 0.695, ty = f.tyres || {}, s = want(f, 'car') ? LIT.surface(cv) : null;
    if (want(f, 'car')) {
        if (!s) box(cv, cx - 100, top - 2, cx + 100, top + 330);
        const W = [['FL', -1, 0], ['FR', 1, 0], ['RL', -1, 1], ['RR', 1, 1]];
        W.forEach(([w, sx, r]) => {
            const t = ty.temp && ty.temp[w], b = ty.bar && ty.bar[w], col = tyreCol(t), x = cx + sx * 93 * K, y = top + (r ? 372 : 96) * K, hw = 13.5 * K, hh = 36 * K;
            if (s) {
                LIT.glow(s, x + sx * 6, y, 37, 37, col, 0.5, [cx - 100, top, cx + 100, top + 330]); const T = LIT.tone(col);
                LIT.dab(s, [x - hw, y - hh, x + hw, y + hh], (X, Y) => { const v = clamp(LIT.roundIn(X, Y, x - hw, y - hh, x + hw, y + hh, 5) * s.k + 0.5, 0, 1); if (!v) return null; const e = Math.abs(X - x) / hw, m = ((Y - y + hh) % 6.6) / 6.6; return [LIT.mix(LIT.at(T, 0.3 + 0.7 * e * e), [11, 15, 20], m < 0.25 ? 0.5 : 0), v]; });
            }
            // (1.5.48 / 1.5.49, the user) the temperature and the pressure as large as each other, their left edges in line
            const a = isNum(t) ? Math.round(t) + '°C' : '--°C', p = isNum(b) ? Math.round(b * PSI) + ' psi' : '-- psi', o = { font: 'bold' }, wide = sx < 0 && cv.textWidth ? Math.max(cv.textWidth(a, TYRE, o), cv.textWidth(p, TYRE, o)) : 0;
            const lx = cx + sx * 100 - Math.min(ROOM, wide), ly = 66 + r * 192; words(cv, a, lx, ly, TYRE, col, 'left', ROOM); words(cv, p, lx, ly + 50, TYRE, '#dbe3ec', 'left', ROOM);
        });
        if (s) LIT.still(s, 'car', h.scaled, (c, z) => LIT.picture(z, require('./car-top'), cx - 80, top - 2, 160, 331));
    }
    if (want(f, 'gear')) gear(cv, f, h, cx, 226, 104);
    if (want(f, 'mode')) { const m = mode(f); if (m[0]) words(cv, m[0], cx, 371, LABEL, /SPORT/.test(String(f.drive)) ? C.orange : m[1], 'center', 190); }
    [[249, 62, 'right'], [851, 62, 'left'], [249, 252, 'right'], [851, 252, 'left']].forEach((r, i) => {
        // a thin line between the tyres' figures and the readouts, with the upper one of each side
        if (i < 2 && f.readouts[i] && wantRead(f, i)) { const x = i ? 823 : 277, z = LIT.surface(cv), y1 = f.readouts[i + 2] ? 356 : 170; if (!z) box(cv, x - 1.5, 20, x + 1.5, y1); else LIT.dab(z, [x - 2, 20, x + 2, y1], (X, Y) => [[93, 105, 120], LIT.boxIn(z, X, Y, x - 1.3, 20, x + 1.3, y1) * (1 - Math.abs((Y - 20) / (y1 - 20) * 2 - 1))]); }
        readout(cv, f, i, r[0], r[1], r[2], 180, RD_TYRES);
    });
}

/* ---------- G-G trail ---------- */
function drawGg(cv, f, h) {
    const c = [550, 196], R = 146, g = f.gg || { trail: [], peaks: { left: 0, right: 0, brake: 0 } }, k = ko(), q = cue(f), lat = isNum(f.g.lat) ? f.g.lat : 0, lon = isNum(f.g.long) ? f.g.long : 0;
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv); if (!s) box(cv, c[0] - 184, c[1] - 184, c[0] + 184, c[1] + 134);
        else LIT.fill(s, LIT.pixels(s, 'gg' + (q.flash && q.on ? 'red' : '') + cueKey(f), [c[0] - 183, c[1] - 183, c[0] + 183, c[1] + 134], (x, y) => {
            const a = Math.atan2(x - c[0], c[1] - y) / RAD, i = Math.floor((a + 135) / 5); if (i < 0 || i > 53) return null; const v = LIT.bandAt(s, x, y, c[0], c[1], 162, 182, -135 + i * 5, -135 + i * 5 + 3.9), at = (i + 0.5) / 54 * f.max;
            return v && { e: i, cov: v[0], lit: LIT.at(LIT.tone(q.flash && q.on ? 'red' : toneAt(f, at, 'orange')), v[2]), off: LIT.at(LIT.tone(offAt(f, at)), v[2]) };
        }), revs(f) / f.max * 54, 0);
    }
    if (want(f, 'gmeter')) {
        const s = LIT.surface(cv); if (!s) box(cv, c[0] - R - 19, c[1] - R - 19, c[0] + R + 19, c[1] + R + 19);   // (the ball may stand on the rim)
        else {
            LIT.still(s, 'gg', h.scaled, (v, z) => { glass(z, c[0], c[1], R); v.fillRect(c[0] - R, c[1] - 1.2, 2 * R, 2.4, '#525e6d'); v.fillRect(c[0] - 1.2, c[1] - R, 2.4, 2 * R, '#525e6d'); hoop(z, c[0], c[1], R / 2, 2.5, '#667384'); hoop(z, c[0], c[1], R, 3.5, '#9aa8b9'); });
            const P = (p) => { const q = R / Math.max(1.2, Math.hypot(p[0], p[1])); return [c[0] + p[0] * q, c[1] - p[1] * q]; }, t = g.trail, n = t.length;
            for (let i = 1; i < n; i++) { const a = P(t[i - 1]), b = P(t[i]), u = i / n, o = LIT.mix(LIT.hex(C.orange), LIT.hex('#ffb83a'), u).map(Math.round); cv.line(a[0], a[1], b[0], b[1], 3 + 10 * u, o.concat(Math.round(255 * (0.12 + 0.88 * u)))); }
            const b = P([lat, lon]); LIT.glow(s, b[0], b[1], 42, 42, C.yellow, 0.5, [c[0] - R, c[1] - R, c[0] + R, c[1] + R]); LIT.ball(s, b[0], b[1], 18);
        }
        words(cv, '0.6', c[0] - R / 2 - 8, c[1] - 10, SMALL, C.scale, 'right'); words(cv, '1.2 G', c[0] + R * 0.72 + 52, c[1] + R + 30, SMALL, C.scale);
        [[k ? '최고 좌' : 'Max L', g.peaks.left], [k ? '최고 우' : 'Max R', g.peaks.right], [k ? '최고 제동' : 'Max brake', g.peaks.brake]].forEach(([l, v], i) => { words(cv, l, 232, 236 + i * 58, LABEL, C.label, 'right', 210); words(cv, v.toFixed(2), 338, 236 + i * 58, 52, C.text, 'right'); });
    }
    if (want(f, 'gnow')) { words(cv, (isNum(f.g.total) ? f.g.total : Math.hypot(lat, lon)).toFixed(2), 904, 146, 168, C.yellow, 'center', 300, 'yellow'); words(cv, k ? 'G 지금' : 'G now', 904, 214, 48, C.label, 'center'); }
    // the gear makes room for the speed; both places are its own, so neither is cut off
    if (want(f, 'gear')) { if (f.measure) gear(cv, f, h, 130, 160); gear(cv, f, h, isNum(f.speed) && !f.measure ? 130 : 210, 160); }
    if (want(f, 'speed')) { box(cv, 190, 60, 360, 180); if (isNum(f.speed)) { words(cv, String(f.speed), 274, 112, VALUE, C.text, 'center', 0, 'white'); words(cv, 'km/h', 274, 160, LABEL, C.label, 'center'); } }
    if (want(f, 'rpm')) { const w = rpmText(f.d); words(cv, w, 876, 314, VALUE, evOr(f, C.text), 'center', 0, f.ev ? null : 'white'); if (!f.ev) words(cv, 'rpm', 966, 314, LABEL, C.label); }
}

/* ---------- Pedal gauge, Fuel economy gauge ---------- */
const BAR = { x0: 250, x1: 1040, xz: 886, y0: 66, y1: 130, b: 5 }, FUEL_MAX = 60;
/** The frame, the charging part and the scale; end: 0..max or null; marks: the scale's figures; hot: the part that is orange. */
function ecoBar(cv, f, h, end, max, marks, rec, hot) {
    const B = BAR, X = (v) => B.x0 + B.b + (B.xz - B.x0 - B.b) * v / max, s = LIT.surface(cv);
    if (!s) box(cv, B.x0 - 3, B.y0 - 3, B.x1 + 3, B.y1 + 58);
    else {
        LIT.fill(s, LIT.pixels(s, 'eco' + [max, !!hot].join(), [B.x0, B.y0, B.xz, B.y1], (x, y) => {
            const cov = clamp((LIT.roundIn(x, y, B.x0, B.y0, B.x1, B.y1, 12) - 2) * s.k + 0.5, 0, 1); if (!cov || x > B.xz) return null; const t = clamp((y - B.y0) / (B.y1 - B.y0), 0, 1), v = (x - B.x0 - B.b) / (B.xz - B.x0 - B.b) * max, o = LIT.at(LIT.tone('track'), t);
            return { e: v, cov, lit: LIT.at(LIT.tone(hot && v > hot ? '#ffaa3c' : 'silver'), t), off: hot && v > hot ? LIT.mix(o, [255, 170, 60], 0.12 + 0.35 * (v - hot) / (max - hot)) : o };
        }), end === null ? -1e9 : end > 0 ? end : -1e9, 1 / ((B.xz - B.x0) / max * s.kx));
        LIT.still(s, 'eco' + [max, marks.join('.'), !!rec].join(), h.scaled, (c, z) => {
            const zone = LIT.tone(rec ? 'cyan' : 'cyanOff'); LIT.dab(z, [B.xz, B.y0, B.x1, B.y1], (x, y) => { const v = clamp((LIT.roundIn(x, y, B.x0, B.y0, B.x1, B.y1, 12) - 2) * z.k + 0.5, 0, 1); return v > 0 ? [LIT.at(zone, clamp((y - B.y0) / (B.y1 - B.y0), 0, 1)), v] : null; });
            const L = LIT.hex(C.line); LIT.dab(z, [B.x0 - 3, B.y0 - 3, B.x1 + 3, B.y1 + 3], (x, y) => { const v = clamp((2.5 - Math.abs(LIT.roundIn(x, y, B.x0, B.y0, B.x1, B.y1, 12))) * z.k + 0.5, 0, 1); return v > 0 ? [L, v] : null; });
            c.fillRect(B.xz - 2.5, B.y0, 5, B.y1 - B.y0, C.line); battery(c, 958, B.y1 + 10, 1.25, rec ? '#18dcff' : C.label);
        });
        marks.forEach((v) => { if (v) cv.fillRect(X(v) - 2.5, B.y0 + 3, 5, (B.y1 - B.y0) * 0.52, end !== null && v < end ? '#59636f' : C.line); });
        if (end > 0) { const x = X(end); LIT.glow(s, x, (B.y0 + B.y1) / 2, 46, 34, '#ffffff', 0.35, [B.x0, B.y0, B.x1, B.y1]); cv.fillRect(x - 5, B.y0 + 3, 7, B.y1 - B.y0 - 6, '#ffffff'); }
    }
    marks.forEach((v) => words(cv, String(v), X(v) + (v ? 0 : 8), B.y1 + 45, 50, C.line, 'center'));
    return X;
}
function battery(cv, x, y, k, c) { const r = (a, b, w, hh) => cv.fillRect(x + a * k, y + b * k, w * k, hh * k, c); r(0, 6, 52, 4.4); r(0, 36, 52, 4.4); r(0, 6, 4.4, 34); r(47.6, 6, 4.4, 34); r(9, 1, 9, 4.4); r(34, 1, 9, 4.4); r(10, 21, 10, 4.4); r(32, 21, 10, 4.4); r(34.8, 18.2, 4.4, 10); }
function ecoReadouts(cv, f) { const n = Math.min(4, f.readouts.length), w = 584 / Math.max(1, n); for (let i = 0; i < n; i++) readout(cv, f, i, n > 2 ? 218 + w * (i + 0.5) : 300 + 210 * i, 262, 'center', n > 2 ? w - 16 : 200); }
function drawEco(cv, f, h) {
    const e = f.eco || {}, rec = !!e.recup, v = isNum(e.pedal) ? clamp(e.pedal, 0, 100) : null;
    if (want(f, 'gauge')) { ecoBar(cv, f, h, v, 100, [0, 25, 50, 75], rec, 75); if (!LIT.surface(cv)) box(cv, 800, 240, 1040, 340);
        if (rec) words(cv, ko() ? '충전' : 'CHARGE', 1040, 326, 96, '#18dcff', 'right', 230); else { words(cv, v === null ? '--' : String(Math.round(v)), 982, 328, 132, C.text, 'right', 190, 'white'); words(cv, '%', 988, 328, 58, C.label); } }
    if (want(f, 'gear')) gear(cv, f, h, 140, 236);
    ecoReadouts(cv, f);
}
function drawFuel(cv, f, h) {
    const e = f.eco || {}, kml = isNum(e.bar) ? clamp(e.bar, 0, FUEL_MAX) : e.cut ? FUEL_MAX : isNum(e.kml) ? clamp(e.kml, 0, FUEL_MAX) : null;
    if (want(f, 'gauge')) {
        const X = ecoBar(cv, f, h, e.stand ? null : kml, FUEL_MAX, [0, 15, 30, 45], !!e.recup), s = LIT.surface(cv), avg = isNum(e.avg) && e.avg > 0 ? e.avg : null; if (!s) box(cv, BAR.x0, 4, BAR.x1, 368);
        // the trip average: a marker over the bar, its number beside it (on its other side near the right end)
        if (avg !== null) {
            const x = X(clamp(avg, 0, FUEL_MAX)), left = x > 640, o = '#8cf0ff', T = LIT.tone('cyan');
            if (s) LIT.dab(s, [x - 16, 22, x + 16, BAR.y1], (a, y) => { const half = y < 40 ? 15 : y < 54 ? 15 - 11 * (y - 40) / 14 : 4, v = clamp((half + 2 - Math.abs(a - x)) * s.k + 0.5, 0, 1) * clamp((Math.min(y - 23, BAR.y1 - 2 - y)) * s.k + 0.5, 0, 1); return v > 0 ? [LIT.mix([6, 34, 43], LIT.at(T, clamp((y - 24) / 104, 0, 1)), clamp((half - Math.abs(a - x)) * s.k + 0.5, 0, 1)), v] : null; });
            const name = ko() ? '평균' : 'AVG', num = avg.toFixed(1), w = (t, z) => (cv.textWidth ? cv.textWidth(t, z, { font: 'bold' }) : t.length * z * 0.5), x0 = left ? x - 26 - w(num, 54) - 12 - w(name, 48) : x + 26;
            words(cv, name, x0, 48, 48, o); words(cv, num, x0 + w(name, 48) + 12, 48, 54, o);
        }
        const num = e.stand ? '--' : e.cut ? '99.9' : isNum(e.kml) ? (e.kml >= 99.9 ? '99.9' : e.kml.toFixed(1)) : '--';
        words(cv, num, 1040, 310, 120, C.text, 'right', 230, 'white'); words(cv, 'km/L', 1040, 360, 54, C.label, 'right');
    }
    if (want(f, 'gear')) gear(cv, f, h, 140, 236);
    ecoReadouts(cv, f);
}
const DRAW = { logger: drawLogger, needle: drawNeedle, rings: drawRings, sporthud: drawSportHud, tyres: drawTyres, gg: drawGg, eco: drawEco, fuel: drawFuel }, laid = {};
Object.keys(DRAW).forEach((k) => { laid[k] = (cv, f, h) => DRAW[k](h.scaled(cv, 1, DX, DY), f, h); });
module.exports = { DRAW: laid, tyreCol, words, TEMP, rpmText, revs, mode, tick };
