'use strict';
// (1.7.85) The cluster's Sport dial in the look of the picture the user chose (sport-dial-new.svg): a steel bezel around a
// face in the drive mode's colour (Sport red, Comfort blue, Eco sky blue), lit as far as the revs go, its rim running into
// yellow at the needle; the revs and the gear together in the hub, the drive mode on a plate across the bezel, the readouts
// large in the middle of the glowing panels at the sides. Units and helpers as in rl-hud-fine.js.
const LIT = require('./lit'), { words, TEMP, rpmText } = require('./rl-hud-new'), { thermo } = require('./rl-thermo'), { language } = require('./strings'), { HOUR } = require('./hour-chime');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)), isNum = (x) => typeof x === 'number' && isFinite(x), RAD = Math.PI / 180;
const want = (f, p) => !f.only || f.only === p, box = (cv, b) => { if (cv.reserve) cv.reserve(b[0], b[1], b[2] - b[0], b[3] - b[1]); };
const hx = LIT.hex, mix = LIT.mix, grad = LIT.stops, WHITE = [255, 255, 255], BLACK = [0, 0, 0], YELLOW = '#ffd21f', YEL = hx(YELLOW), HOT = '#ff4438';
const CX = 544, CY = 240, R = 214, FACE = 194, HUB = 112, A0 = -128, A1 = 128, RIM = 184.5, LABEL = '#c6d2df', DIM = '#93a4b6', TEXT = '#f4f7fb';
/** The drive mode's colours: the face, its neon edge. */
function theme(drive) { const m = String(drive || ''); return /ECO/.test(m) ? { id: 'eco', main: hx('#22a8e6'), neon: hx('#4cc8ff'), hot: hx('#9ae6ff') } : /SPORT/.test(m) || !m ? { id: 'sport', main: hx('#ff2a1e'), neon: hx('#ff3a2c'), hot: hx('#ff6a4a') } : { id: 'comfort', main: hx('#2468ff'), neon: hx('#4a86ff'), hot: hx('#7fb0ff') }; }
const pt = (r, a) => [CX + r * Math.sin(a * RAD), CY - r * Math.cos(a * RAD)], angle = (v, max) => A0 + (A1 - A0) * clamp(v, 0, max) / max;
const STEEL = grad([[0, '#ffffff'], [0.2, '#8e98a4'], [0.42, '#eef2f6'], [0.6, '#4a525c'], [0.8, '#c2c9d1'], [1, '#353b43']]), GROOVE = grad([[0, '#2a2f36'], [1, '#aab2bb']]), HUBRING = grad([[0, '#dfe5eb'], [0.5, '#59626d'], [1, '#aeb7c1']]), HUBFACE = grad([[0, '#262b33'], [0.6, '#0d0f13'], [1, '#050608']]);
LIT.FIGURES.sport = grad([[0, '#ffffff'], [0.5, '#eef3f9'], [1, '#a2b2c4']]);

/* ---------- what stays: the panels' edges, the bezel, the face, its marks ---------- */
const PANEL = [[330, 62], [152, 62], [120, 94], [120, 386], [152, 418], [330, 418]];   // the left one; the right is its mirror image
function away(x, y, p) { let best = 1e9; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], vx = b[0] - a[0], vy = b[1] - a[1], t = clamp(((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy), 0, 1), d = Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t); if (d < best) best = d; } return best; }
function panel(z, th, right) {
    const X = (x) => (right ? 2 * CX - x : x), b = right ? [2 * CX - 334, 42, 2 * CX - 100, 438] : [100, 42, 334, 438];
    LIT.dab(z, b, (px, y) => {
        const x = X(px), d = x > 173 && y > 83 && y < 397 ? 99 : away(x, y, PANEL), run = clamp((330 - x) / 116, 0, 1), inside = y > 62 && y < 418 && x - 120 > Math.max(0, 32 - Math.min(y - 62, 418 - y));
        const edge = clamp((1.4 - d) * z.k + 0.5, 0, 1) * run; if (edge > 0.6) return [th.neon, edge];
        const g = d < 20 ? 0.42 * Math.pow(1 - d / 20, 2) * run : 0, a = Math.max(edge, g + (inside ? 0.15 * clamp((330 - x) / 210, 0, 1) : 0));
        const q = clamp((1.5 - Math.abs(x - 134)) * z.k + 0.5, 0, 1) * clamp(1 - Math.abs(y - 240) / 90, 0, 1); return q > a ? [YEL, q] : a > 0.01 ? [th.neon, a] : null;
    });
}
function dial(z, f, th) {
    const deep = mix(th.main, BLACK, 0.9), mid = mix(th.main, BLACK, 0.66), rim = mix(th.main, BLACK, 0.32), OUT = R + 20;
    LIT.dab(z, [CX - OUT, CY - OUT, CX + OUT, CY + OUT], (x, y) => {
        const X = x - CX, Y = y - CY, q = Math.hypot(X, Y); if (q >= OUT) return null;
        if (q > R) { const v = clamp((R - q) * z.k + 0.5, 0, 1), g = 1 - (q - R) / 20; return v > 0.5 ? [LIT.at(STEEL, clamp((X + Y) / (2.2 * R) + 0.5, 0, 1)), v] : [th.main, 0.3 * g * g]; }
        const t = clamp((X + Y) / (2.2 * R) + 0.5, 0, 1); let c;
        if (q > 201) c = LIT.at(STEEL, t); else if (q > 197) c = LIT.at(GROOVE, t); else if (q > FACE) c = [10, 11, 13];
        else if (q > HUB) {
            const k = (q - HUB) / (FACE - HUB); c = k < 0.45 ? mix(deep, mid, k / 0.45) : mix(mid, rim, (k - 0.45) / 0.55);
            const a = Math.atan2(X, -Y) / RAD, e = Math.abs(((a / 3) % 1 + 1.5) % 1 - 0.5) * 3 * RAD * q; c = mix(c, BLACK, 0.26 * clamp(1 - e, 0, 1));
            if (q > RIM && a >= A0 && a <= A1) c = a >= angle(f.redline, f.max) ? [138, 106, 16] : mix(th.main, BLACK, 0.78);
            if (q < HUB + 12) c = mix(c, BLACK, 0.6 * (1 - (q - HUB) / 12));
        } else if (q > HUB - 3.5) c = LIT.at(HUBRING, clamp((X + Y) / (2.2 * HUB) + 0.5, 0, 1));
        else { c = LIT.at(HUBFACE, clamp(Math.hypot(X, Y + 60) / 190, 0, 1)); if (Math.abs(q - 105) < 1.2 && Y < -52) c = mix(c, WHITE, 0.32); const l = Math.abs(Y - 29); if (l < 1.3 && Math.abs(X) < 62) c = mix(c, th.neon, 1 - Math.abs(X) / 62); }
        return [c, clamp((R - q) * z.k + 0.5, 0, 1)];
    });
}
function marks(z, f) { for (let v = 0; v <= f.max + 1; v += 250) { const big = v % 1000 === 0, half = v % 500 === 0, a = angle(v, f.max), r0 = big ? 160 : half ? 169 : 174, w = big ? 2.4 : half ? 1.3 : 0.9, sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), m = pt((r0 + 181) / 2, a), c = v >= f.redline ? YEL : WHITE; LIT.dab(z, [m[0] - 15, m[1] - 15, m[0] + 15, m[1] + 15], (x, y) => { const X = x - CX, Y = y - CY, l = X * sn - Y * cs; return [c, (big ? 1 : 0.78) * clamp((w - Math.abs(X * cs + Y * sn)) * z.k + 0.5, 0, 1) * clamp(Math.min(l - r0, 181 - l) * z.k + 0.5, 0, 1)]; }); } }
function figures(cv, f) { const n = Math.floor(f.max / 1000); for (let k = 0; k <= n; k++) { const p = pt(138, angle(k * 1000, f.max)); words(cv, String(k), p[0], p[1] + 14, n > 7 ? 36 : 40, k * 1000 >= f.redline ? YELLOW : '#ffffff', 'center'); } }
const PARTS = [[100, 42, 334, 438], [CX - R - 20, CY - R - 20, CX + R + 20, CY + R + 20], [2 * CX - 334, 42, 2 * CX - 100, 438]];

/* ---------- what follows the revs ---------- */
/** The face lit up to the needle; the marks stay clear of it. */
function light(s, f, th, end) {
    LIT.fill(s, LIT.pixels(s, ['sd', th.id, f.max].join(), [CX - FACE, CY - FACE, CX + FACE, CY + FACE], (x, y) => {
        const X = x - CX, Y = y - CY, q = Math.hypot(X, Y); if (q < 146 || q > RIM) return null; const a = Math.atan2(X, -Y) / RAD; if (a < A0 || a > A1) return null;
        const k = (q - 146) / (RIM - 146), near = Math.abs(((a - A0) / (A1 - A0) * f.max / 250 + 0.5) % 1 - 0.5) * 250 / f.max * (A1 - A0) * RAD * q, n = Math.round((a - A0) / (A1 - A0) * f.max / 250) * 250, big = n % 1000 === 0, from = big ? 160 : n % 500 === 0 ? 169 : 174;
        const free = q > from - 1 && q < 182 ? clamp((near - (big ? 2.4 : 1.2)) * s.k + 0.5, 0, 1) : 1, v = 0.8 * k * Math.sqrt(k) * free; return v > 0.01 ? { e: a, cov: v, lit: mix(th.main, th.hot, k), off: BLACK, a: 0 } : null;
    }), end, 1);
}
/** The rim, lit: the mode's colour running into yellow (light blue: into white); all of it in red at the change point. */
function rim(s, f, th, end, flash) {
    const to = th.id === 'sport' ? YEL : hx('#e8f6ff');
    LIT.fill(s, LIT.pixels(s, ['sdrim', flash ? 'flash' : th.id].join(), [CX - 206, CY - 206, CX + 206, CY + 206], (x, y) => {
        const X = x - CX, Y = y - CY, q = Math.hypot(X, Y); if (q < RIM - 1 || q > 205) return null; const a = Math.atan2(X, -Y) / RAD; if (a < A0 || a > A1) return null;
        const t = (a - A0) / (A1 - A0), c = flash ? hx('#ff3a24') : t < 0.5 ? mix(th.main, th.hot, t * 2) : mix(th.hot, to, clamp((t - 0.5) * 2.4, 0, 1)), v = clamp(Math.min(q - RIM, FACE - q) * s.k + 0.5, 0, 1);
        if (v > 0.5) return { e: a, cov: v, lit: Math.abs(q - 191.5) < 1 ? mix(c, WHITE, 0.55) : c, off: BLACK, a: 0 }; const g = 1 - (q - FACE) / 11; return q > FACE && g > 0 ? { e: a, cov: 0.55 * g * g, lit: c, off: BLACK, a: 0 } : null;
    }), end, 1);
}
function needle(s, a, hot) {
    const sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), L0 = 100, L1 = 187, p = pt(L0, a), q = pt(L1, a), m = 15, c0 = hot ? hx('#ffb3a6') : hx('#fff3a8'), c1 = hot ? hx('#e0281a') : hx('#e0a800'), g = hot ? hx(HOT) : YEL;
    LIT.dab(s, [Math.min(p[0], q[0]) - m, Math.min(p[1], q[1]) - m, Math.max(p[0], q[0]) + m, Math.max(p[1], q[1]) + m], (x, y) => {
        const X = x - CX, Y = y - CY, l = X * sn - Y * cs, d = X * cs + Y * sn; if (l < L0 - 1 || l > L1 + 1) return null;
        const w = 7 - 5.4 * (l - L0) / (L1 - L0), v = clamp((w - Math.abs(d)) * s.k + 0.5, 0, 1) * clamp(Math.min(l - L0, L1 - l) * s.k + 0.5, 0, 1); if (v > 0.5) return [d < 0 ? c0 : c1, v];
        const k = 1 - (Math.abs(d) - w) / 10; return k > 0 ? [g, Math.max(v, 0.45 * k * k)] : null;
    });
}

/* ---------- the readouts ---------- */
const short = (v) => (Math.abs(v) >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
function segments(cv, it, x0, y, w) {
    if (TEMP.includes(it.id)) { thermo(cv, x0, y + 7, w, 12, clamp(it.frac, 0, 1), it.tone === 'hot' ? HOT : YELLOW, { glass: LABEL, ticks: false }); return; }
    const n = 16, p = w / n, H = 15, b = [x0 - 4, y - 5, x0 + w + 6, y + H + 5], s = LIT.surface(cv); if (!s) { box(cv, b); return; }
    LIT.fill(s, LIT.pixels(s, ['sdseg', x0, y, w].join(), b, (x, yy) => {
        const t = (yy - y) / H, u = x - x0 - 4 * (1 - clamp(t, 0, 1)), i = clamp(Math.floor(u / p), 0, n - 1), e = u - i * p, hot = i >= n - 3, c = hot ? hx('#ff4a30') : YEL, d = Math.min(e, p - 3 - e, yy - y, y + H - yy), v = clamp(d * s.k + 0.5, 0, 1);
        if (v > 0.3) return { e: i, cov: v, lit: t < 0.4 ? mix(mix(c, WHITE, 0.6), c, t / 0.4) : mix(c, BLACK, (t - 0.4) * 0.3), off: hot ? [74, 21, 18] : [43, 42, 28] }; const g = 1 + d / 5; return g > 0 ? { e: i, cov: 0.35 * g * g, lit: c, off: BLACK, a: 0 } : null;
    }), Math.round(clamp(it.frac, 0, 1) * n) - 0.5, 0);
}
function readouts(cv, f) {
    const many = f.readouts.length > 2, W = 156;
    f.readouts.forEach((it, i) => {
        if (!it || !(want(f, 'read') || f.only === 'read' + 'ABCD'[i])) return;
        const x = CX + (i % 2 ? 316 : -316), x0 = x - W / 2, bar = it.gauge && it.frac !== null && it.frac !== undefined, unit = it.unit && !/[°%:]/.test(it.value) ? it.unit : '', c = it.tone === 'hour' ? HOUR : it.tone === 'hot' ? '#ff5a3a' : it.tone === 'cold' ? '#5ab0ff' : null;
        const put = (t, y, z, room, look) => words(cv, t, x, y, z, c || TEXT, 'center', room, c ? null : look);
        if (many) {   // two above each other: the unit beside the name
            const y = (i < 2 ? 108 : 276) + (bar ? 0 : 10), tw = (t, z) => (cv.textWidth ? cv.textWidth(t, z, { font: 'bold', literal: true }) : t.length * z * 0.5), both = unit && tw(it.label, 32) + tw(unit, 25) + 8 <= W + 14;
            if (both) { words(cv, it.label, x0 - 7, y, 32, LABEL, 'left'); words(cv, unit, x0 + W + 7, y, 25, DIM, 'right'); } else words(cv, it.label, x, y, 32, LABEL, 'center', W + 14);
            put(it.value, y + 62, 70, W + 14, 'sport'); if (bar) segments(cv, it, x0, y + 80, W); return;
        }
        const y = bar ? 150 : 178; words(cv, it.label, x, y, 38, LABEL, 'center', W + 22); put(it.value, y + 82, 88, W + 22, 'sport'); if (unit) words(cv, unit, x, y + 116, 32, DIM, 'center', W);
        if (bar) { const yb = y + (unit ? 134 : 110); segments(cv, it, x0, yb, W); words(cv, short(it.lo), x0, yb + 44, 26, DIM, 'left'); words(cv, short(it.hi), x0 + W, yb + 44, 26, DIM, 'right'); }
    });
}

function draw(cv, f, h) {
    const th = theme(f.drive), rpm = isNum(f.d.rpm) ? clamp(f.d.rpm, 0, f.max) : 0, change = f.cue.shift || f.cue.limiter, off = change && !f.blink, end = change ? A1 + 1 : rpm > 50 ? angle(rpm, f.max) : -1e9;
    if (want(f, 'gauge') && f.sel !== 'live') {
        const s = LIT.surface(cv); if (!s) PARTS.forEach((b) => box(cv, b));
        else { const all = (z) => { panel(z, th, false); panel(z, th, true); dial(z, f, th); marks(z, f); }; if (f.sel === 'face') all(s); else LIT.still(s, ['sdface', th.id, f.redline, f.max].join(), null, (c, z) => all(z)); }   // (alone it is a tile that is kept itself)
        figures(cv, f);
    }
    if (want(f, 'gauge') && f.sel !== 'face') { const s = LIT.surface(cv); if (!s) box(cv, PARTS[1]); else { if (!off) light(s, f, th, end); needle(s, angle(rpm, f.max), change && f.blink); } }
    if (want(f, 'alert')) { const s = LIT.surface(cv); if (!s) box(cv, [CX - 206, CY - 206, CX + 206, CY + 206]); else if (!off) rim(s, f, th, end, change); }
    if (want(f, 'rpm')) { if (!f.ev) words(cv, 'rpm', CX, CY - 62, 28, DIM, 'center'); words(cv, rpmText(f.d), CX, CY + 14, 92, f.ev ? f.ev.col : TEXT, 'center', 186, f.ev ? null : change && f.blink ? 'red' : 'sport'); }
    if (want(f, 'gear')) { words(cv, h.gearText(f.d), CX, CY + 93, 74, TEXT, 'center', 0, f.cue.limiter && f.blink ? 'red' : 'sport', h.gearFont(f.opts)); if (f.mode) words(cv, f.mode, CX + 32, CY + 62, 32, YELLOW, 'left'); }
    if (want(f, 'mode')) {
        const m = String(f.drive || ''), ko = language() === 'ko', word = /SPORT/.test(m) ? (/PLUS/.test(m) ? (ko ? '스포츠+' : 'SPORT+') : ko ? '스포츠' : 'SPORT') : /ECO/.test(m) ? (ko ? '에코 프로' : 'ECO PRO') : m ? (ko ? '컴포트' : 'COMFORT') : '', y0 = CY + 166, y1 = CY + 208, s = LIT.surface(cv), b = [CX - 90, y0 - 8, CX + 90, y1 + 8];
        if (word) {
            if (!s) box(cv, b); else LIT.dab(s, b, (x, y) => { const t = (y - y0) / (y1 - y0), d = Math.min((78 - 12 * t - Math.abs(x - CX)) * 0.96, y - y0, y1 - y); if (d > 3) return [mix(mix(th.main, BLACK, 0.84), mix(th.main, BLACK, 0.95), t), 1]; const v = clamp(Math.min(d, 3 - d) * s.k + 0.5, 0, 1); if (d > 0) return [mix(mix(th.main, BLACK, 0.88), th.neon, v), 1]; const g = 1 + d / 8; return g > 0 ? [th.neon, Math.max(v, 0.4 * g * g)] : null; });
            words(cv, word, CX, CY + 198, 32, YELLOW, 'center', 124);
        }
    }
    readouts(cv, f);
}
module.exports = { draw, theme };
