'use strict';
// The look of seven layouts on the HUD and the cluster (1.7.84, the user, from the Figma drawings "새 디자인 시안"): Standard, 80s digital dash, Dial,
// Mode ribbon, Hexagon, Classic dial and Compass; fine-face.js has the two of the default design. Bands with a light edge and a
// soft glow as far as they are lit, a white end, figures with a light gradient. The drawings' letters were too small for the HUD: a readout's name is 45 and its value 79 where the
// room allows it, as in rl-hud-new.js, and nothing is under 36.
// Units: the image's 400 px are 1088. While an element is measured there are no pixels: it says its box (reserve).
const { language } = require('./strings'), { HOUR, HOUR_DARK } = require('./hour-chime'), { thermo } = require('./rl-thermo'), LIT = require('./lit');
const { words, TEMP, rpmText, revs } = require('./rl-hud-new');
const S = 400 / 1088, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), isNum = (x) => typeof x === 'number' && isFinite(x), RAD = Math.PI / 180;
const ko = () => language() === 'ko', want = (f, p) => !f.only || f.only === p, wantRead = (f, i) => want(f, 'read') || f.only === 'read' + 'ABCD'[i];
const C = { label: '#b4c3d3', unit: '#93a4b6', scale: '#c6d3e0', text: '#f4f7fb', red: '#ff6156', off0: '#2b3643', off1: '#131a21', red0: '#7a2226', red1: '#2f0f12', track: '#1f2a36' };
const LABEL = 45, VALUE = 79, SMALL = 38, UNIT = 36, WHITE = [255, 255, 255], BLACK = [0, 0, 0];
const box = (cv, x0, y0, x1, y1) => { if (cv.reserve) cv.reserve(x0, y0, x1 - x0, y1 - y0); };
const pt = (cx, cy, r, a) => [cx + r * Math.sin(a * RAD), cy - r * Math.cos(a * RAD)];
const hx = LIT.hex, mix = LIT.mix, grad = LIT.stops, col2 = (a, b, t) => mix(hx(a), hx(b), clamp(t, 0, 1));

/* ---------- a band that glows as far as it is lit ---------- */
/** at(x, y): null or { e: how far along, d: how far outside the band (negative: inside), lit, off, end (past its lit end by this much) }. */
function glowing(s, key, b, halo, strength, at) {
    return LIT.pixels(s, key, b, (x, y) => {
        const p = at(x, y); if (!p) return null; const cov = clamp(0.5 - p.d * s.k, 0, 1); if (cov > 0.5 || cov > 0 && p.d < 0) return { e: p.e, cov, lit: p.lit, off: p.off };
        const g = 1 - p.d / halo; return g > 0 && p.glow !== null ? { e: p.e, cov: Math.max(cov, strength * g * g), lit: p.glow || p.lit, off: p.off, a: cov > 0 ? 1 : 0 } : null;
    });
}
/** A colour lit from above: t 0 (its top edge) .. 1. */
const shade = (c, t) => (t < 0.3 ? mix(c, WHITE, 0.55 - t * 1.5) : t < 0.55 ? mix(c, WHITE, 0.1) : mix(c, BLACK, (t - 0.55) * 0.75));
/** The gauge's colour at v rpm: the layout's own, yellow and red towards the change point, the power's on electricity. */
function tone(f, v, own) { return f.ev ? hx(f.ev.col) : f.cue.shift || f.cue.limiter ? hx('#ff4438') : v >= f.redline || v >= f.cue.red ? hx('#ff4438') : v >= f.cue.yellow ? hx('#ffc433') : Array.isArray(own) ? own : hx(own); }
const toneKey = (f) => [f.max, f.redline, f.cue.yellow, f.cue.red, !!(f.cue.shift || f.cue.limiter), f.ev ? f.ev.col : ''].join();
const dark = (f) => (f.cue.shift || f.cue.limiter) && !f.blink;
const inRed = (f, v) => !f.ev && v >= f.redline;
const numCol = (f, v) => (v >= f.redline ? C.red : C.scale);
/** The white end of a band, with its light: a spot (r) inside the box clip. */
function spot(s, x, y, r, c, clip) { LIT.glow(s, x, y, r * 7, r * 7, c, 0.75, clip); LIT.dab(s, [x - r, y - r, x + r, y + r], (X, Y) => { const v = clamp((r - Math.hypot(X - x, Y - y)) * s.k + 0.5, 0, 1); return v > 0 ? [WHITE, v] : null; }); }

/* ---------- letters ---------- */
Object.assign(LIT.FIGURES, { fineAmber: grad([[0, '#ffffff'], [1, '#ffb050']]), fineYellow: grad([[0, '#ffffff'], [1, '#e6ff2e']]), fineGold: grad([[0, '#fffdf6'], [1, '#e8c98a']]) });
const nixie = (f) => typeof f.nixie === 'number' && !f.measure;
/** The gear: a number with a light gradient, red on the limiter. look: the layout's own (a nixie figure when that is on). */
function gear(cv, f, h, x, y, size, look, room) { const hot = f.cue.limiter && f.blink; words(cv, h.gearText(f.d), x, y, size, C.text, 'center', room || 0, hot ? 'red' : nixie(f) ? 'gear' : look || 'gear', h.gearFont(f.opts)); }
const valueCol = (it) => (it.tone === 'hour' ? HOUR : it.tone === 'hot' ? '#ff5a3a' : it.tone === 'cold' ? '#5ab0ff' : null);
const rpmLook = (f, look) => ((f.cue.shift || f.cue.limiter) && f.blink ? 'red' : look || 'white');
function rpmFig(cv, f, x, y, size, align, room, look) { words(cv, rpmText(f.d), x, y, size, f.ev ? f.ev.col : C.text, align, room, f.ev ? null : rpmLook(f, look)); }
const isGauge = (it) => !!(it && it.gauge && it.frac !== null && it.frac !== undefined);

/** A readout's bar from x0, w wide, its middle at y: lit to its value with a glowing end; a temperature is a thermometer. */
function bar(cv, it, x0, y, w, c) {
    const tc = it.tone === 'hot' ? '#ff4a36' : c, H = 11, f = clamp(it.frac, 0, 1);
    if (TEMP.includes(it.id)) { thermo(cv, x0, y, w, 11, f, tc, { glass: C.scale, ticks: false }); return; }
    const b = [x0 - 13, y - 20, x0 + w + 13, y + 20], s = LIT.surface(cv); if (!s) { box(cv, b[0], b[1], b[2], b[3]); return; }
    const C0 = hx(tc), k = H / 2, from = mix(C0, BLACK, 0.4), to = mix(C0, WHITE, 0.35);
    LIT.fill(s, glowing(s, 'bar' + [x0, y, w, tc].join(), b, 13, 0.32, (x, yy) => { const q = clamp(x, x0 + k, x0 + w - k), u = clamp((x - x0) / w, 0, 1); return { e: x, d: Math.hypot(x - q, yy - y) - k, lit: mix(from, to, u), off: hx('#26323f') }; }), f > 0 ? x0 + w * f : -1e9, 2 / s.kx);
    if (f > 0) spot(s, x0 + clamp(w * f, k, w - k), y, 5.5, tc, b);
}
/** A readout: its name at the left and its unit at the right, the value under them in the middle, its bar. x: the middle; w: its room. */
function readout(cv, f, i, x, y, w, c, o) {
    const it = f.readouts[i]; if (!it || !wantRead(f, i)) return; const O = o || {}, x0 = x - w / 2, vc = valueCol(it), vs = O.value || VALUE;
    const unit = it.unit && !/[°%:]/.test(it.value) ? it.unit : '', F = { font: 'bold', literal: true }, tw = (t, z) => (cv.textWidth ? cv.textWidth(t, z, F) : t.length * z * 0.55);
    const both = unit && tw(it.label, LABEL) + tw(unit, UNIT) + 10 <= w;
    if (both) { words(cv, it.label, x0, y, LABEL, O.label || C.label, 'left'); words(cv, unit, x0 + w, y, UNIT, O.unit || C.unit, 'right'); } else words(cv, it.label, x, y, LABEL, O.label || C.label, 'center', w);
    words(cv, it.value, x, y + vs * 0.885, vs, vc || C.text, 'center', w, vc ? null : O.look || 'white');
    if (isGauge(it)) bar(cv, it, x0, y + vs * 0.885 + 23, w, c);
}
/** Where there are more than two: the name and the value on one line, a thin bar under them. */
function line(cv, f, i, x0, y, w, c, o) {
    const it = f.readouts[i]; if (!it || !wantRead(f, i)) return; const O = o || {}, vc = valueCol(it), tw = (t, z) => (cv.textWidth ? cv.textWidth(String(t), z, { font: 'bold', literal: true }) : String(t).length * z * 0.55), vs = O.value || 66;
    words(cv, it.value, x0 + w, y, vs, vc || C.text, 'right', w * 0.62, vc ? null : O.look || 'white');
    words(cv, it.label, x0, y, 42, O.label || C.label, 'left', w - Math.min(w * 0.62, tw('88.8', vs)) - 8);
    if (isGauge(it)) bar(cv, it, x0, y + 20, w, c);
}
/** The shift lights' state: { lit of six, flash, on }. */
function lamps(f) { const c = f.cue, r = isNum(f.d.rpm) ? f.d.rpm : 0, flash = c.shift || c.limiter; return { flash, on: f.blink !== false, lit: Math.ceil(clamp((r - c.from) / Math.max(1, c.at - c.from), 0, 1) * 5) }; }

/* ---------- Standard ---------- */
function drawStandard(cv, f, h) {
    const own = '#2fe08a', x0 = 196, x1 = 1046, y0 = 48, y1 = 134, sl = 28, n = 28, p = (x1 - x0) / n;
    if (want(f, 'alert')) {
        const s = LIT.surface(cv), q = lamps(f), b = [x0 - 4, 4, x1 + sl + 4, 44]; if (!s) box(cv, b[0], b[1], b[2], b[3]);
        else for (let i = 0; i < 12; i++) {
            const k = Math.min(i, 11 - i), x = x0 + sl + 10 + i * (x1 - x0 - 20) / 11, base = q.flash ? '#ff4438' : ['#2fe08a', '#2fe08a', '#ffc433', '#ffc433', '#ff4438', '#ff4438'][k], on = q.flash ? q.on : k < q.lit;
            if (on) LIT.glow(s, x, 23, 30, 21, base, 0.75, b); const c = hx(base); LIT.ball(s, x, 23, 12, on ? [[0, mix(c, WHITE, 0.75)], [0.5, mix(c, WHITE, 0.3)], [1, c]] : [[0, mix(c, BLACK, 0.66)], [1, mix(c, BLACK, 0.82)]]);
        }
    }
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv), b = [x0 - 20, y0 - 18, x1 + sl + 18, y1 + 18]; if (!s) box(cv, b[0], b[1], b[2], 178);
        else {
            LIT.fill(s, glowing(s, 'std' + toneKey(f), b, 18, 0.34, (x, y) => {
                const t = clamp((y - y0) / (y1 - y0), 0, 1), u = x - x0 - sl * (1 - t), i = clamp(Math.floor(u / p), 0, n - 1), v = i / n * f.max, r = inRed(f, v), o = col2(r ? C.red0 : C.off0, r ? C.red1 : C.off1, t), c = tone(f, v, col2('#12b46e', '#a5ffcb', i / (n * 0.72)));
                const dy = Math.max(y0 - y, y - y1), side = Math.max(-u, u - (x1 - x0)); if (Math.max(dy, side) > 0) return { e: i, d: Math.hypot(Math.max(dy, 0), Math.max(side, 0)), lit: c, off: o };
                const g = Math.min(u - i * p, (i + 1) * p - 6 - u); return { e: i, d: -Math.min(g, -dy), lit: shade(c, t), off: o, glow: null };
            }), dark(f) ? -1 : revs(f) > 50 ? revs(f) / f.max * n : -1, 0);
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) words(cv, String(k), x0 + (x1 - x0) * k * 1000 / f.max, 173, SMALL, numCol(f, k * 1000), 'center');
    }
    if (want(f, 'gear')) gear(cv, f, h, 82, 188, 212, null, 158);
    if (want(f, 'mode') && f.mode) words(cv, f.mode, 146, 52, 48, own);
    if (want(f, 'rpm')) { rpmFig(cv, f, 284, 304, 108, 'right', 268); if (!f.ev) words(cv, 'rpm', 294, 304, UNIT, C.label); }
    const m = f.readouts.length; f.readouts.forEach((it, i) => (m < 3 ? readout(cv, f, i, m < 2 ? 720 : 560 + i * 330, 220, 262, own) : readout(cv, f, i, 386 + (1074 - 386) / m * (i + 0.5), 220, 688 / m - 22, own, { value: m > 3 ? 66 : 74 })));
}

/* ---------- 80s digital dash ---------- */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', P: 'abefg', R: 'eg', N: 'ceg', D: 'bcdeg', '-': 'g', ' ': '' };
/** One slanted 7-segment figure, its unlit parts faintly there. */
function seg(s, ch, x, y, w, h, t, c, clip) {
    const g = t * 0.14, k = t / 2, m = h / 2, on = SEG[ch] || '', P = { a: [0, k, 1], g: [0, m, 1], d: [0, h - k, 1], f: [k, k, 0, m], b: [w - k, k, 0, m], e: [k, m, 0, h - k], c: [w - k, m, 0, h - k] }, lit = hx(c), halo = t * 0.85;
    const b = [x - halo, y - halo, x + w + h * 0.1 + halo, y + h + halo]; if (clip) { b[0] = Math.max(b[0], clip[0]); b[1] = Math.max(b[1], clip[1]); b[2] = Math.min(b[2], clip[2]); b[3] = Math.min(b[3], clip[3]); }
    LIT.figure(s, ['seg', ch, w, h, t, c, x - b[0], y - b[1]].join(), b, (z) => LIT.dab(z, b, (X, Y) => {
        const v = Y - y, u = X - x - (h - v) * 0.1; let best = 1e9, near = 1e9;
        for (const n in P) { const q = P[n], al = q[2] ? u : v, ac = q[2] ? v - q[1] : u - q[0], lo = (q[2] ? k : q[1]) + g, hi = (q[2] ? w - k : q[3]) - g, d = Math.max(Math.abs(ac) + Math.max(lo + k - al, al - hi + k, 0) - k, lo - al, al - hi); if (on.includes(n)) { if (d < best) best = d; } else if (d < near) near = d; }
        const cov = clamp(0.5 - best * s.k, 0, 1); if (cov > 0.02) return [mix(mix(lit, WHITE, 0.72), mix(lit, WHITE, 0.18), v / h), cov];
        const off = clamp(0.5 - near * s.k, 0, 1); if (off > 0) return [[22, 42, 38], off]; const q = 1 - best / halo; return q > 0 ? [lit, 0.3 * q * q] : null;
    }));
}
function drawDigital(cv, f, h) {
    const own = '#25f0c0', pink = '#ff5cd4', x0 = 226, x1 = 1070, y0 = 34, y1 = 128, n = 34, p = (x1 - x0) / n, soft = '#8fe0d0';
    if (want(f, 'alert')) {
        const s = LIT.surface(cv), q = lamps(f), b = [x0 - 2, 4, x1 + 2, 30]; if (!s) box(cv, b[0], b[1], b[2], b[3]);
        else for (let i = 0; i < 12; i++) {
            const k = Math.min(i, 11 - i), w = (x1 - x0) / 12, a = x0 + i * w, c = q.flash ? '#ff4438' : [own, own, '#ffc433', '#ffc433', '#ff4438', '#ff4438'][k], on = q.flash ? q.on : k < q.lit;
            if (on) LIT.glow(s, a + w / 2 - 3, 15, w / 2 + 6, 17, c, 0.6, b); LIT.dab(s, [a, 9, a + w, 21], (X, Y) => { const v = LIT.boxIn(s, X, Y, a, 9, a + w - 7, 21); return v > 0 ? [on ? mix(hx(c), WHITE, 0.3) : mix(hx(c), BLACK, 0.74), v] : null; });
        }
    }
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv), b = [x0 - 12, y0 - 10, x1 + 12, y1 + 12]; if (!s) box(cv, 8, y0 - 10, 1080, 334);
        else {
            // the floor's grid
            LIT.still(s, 'grid', h.scaled, (c, z) => LIT.dab(z, [8, 303, 1080, 334], (x, y) => { const t = (y - 303) / 31, z0 = 0.4 + t * 0.7, k = Math.abs((((x - 544) / z0 / 92) % 1 + 1.5) % 1 - 0.5) * 92 * z0 / Math.hypot(1, (x - 544) / z0 * 0.7 / 32), l = Math.min.apply(null, [305, 313, 327].map((q) => Math.abs(y - q))), e = 1 - Math.pow(Math.abs(x - 544) / 544, 3); return [hx(pink), Math.max(clamp(2.6 - k, 0, 1) * (0.2 + 0.45 * t), clamp(2.2 - l, 0, 1) * (0.3 + 0.35 * t)) * e]; }));
            LIT.fill(s, glowing(s, 'dig' + toneKey(f), b, 12, 0.3, (x, y) => {
                const u = x - x0, i = clamp(Math.floor(u / p), 0, n - 1), v = (i + 0.5) / n * f.max, top = y1 - (y1 - y0) * (0.5 + 0.5 * Math.min(1, i / (n * 0.47))), r = inRed(f, v), base = r ? hx('#ff4438') : !f.ev && v >= f.redline - 1000 ? hx('#ffc433') : hx(own), c = tone(f, v, col2('#2a92ff', own, i / (n * 0.42)));
                const dy = Math.max(top - y, y - y1), side = Math.max(-u, u - (x1 - x0)), t = (y - top) / (y1 - top); if (Math.max(dy, side) > 0) return { e: i, d: Math.hypot(Math.max(dy, 0), Math.max(side, 0)), lit: c, off: BLACK };
                const g = Math.min(u - i * p, (i + 1) * p - 7 - u), rung = ((y1 - y) % ((y1 - y0) / 5)) < 3.5 && y1 - y > 4; return { e: i, d: -Math.min(g, -dy), lit: rung ? mix(c, BLACK, 0.55) : mix(c, WHITE, 0.55 * (1 - t)), off: mix(base, BLACK, 0.76), glow: null };
            }), dark(f) ? -1 : revs(f) > 50 ? revs(f) / f.max * n : -1, 0);
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) words(cv, String(k), x0 + (x1 - x0) * k * 1000 / f.max + (k ? k * 1000 === f.max ? -10 : 0 : 10), 166, SMALL, k * 1000 >= f.redline ? C.red : soft, 'center');
    }
    const hot = f.cue.limiter && f.blink, tube = nixie(f);
    if (want(f, 'gear')) {
        const s = LIT.surface(cv), t = h.gearText(f.d).slice(0, 1); if (!s) box(cv, 8, 24, 172, 262);
        else if (tube && !hot) words(cv, t, 84, 240, 260, C.text, 'center', 0, 'gear'); else seg(s, t, 18, 40, 124, 206, 27, hot ? '#ff4438' : own, [8, 24, 172, 262]);
    }
    if (want(f, 'mode') && f.mode) words(cv, f.mode, 172, 62, 48, pink);
    if (want(f, 'rpm')) {
        const t = isNum(f.d.rpm) && f.d.rpm < 9995 ? String(Math.max(0, Math.round(f.d.rpm / 10) * 10)).padStart(4, ' ') : '----', s = LIT.surface(cv); box(cv, 216, 180, 612, 306);
        if (f.ev) words(cv, f.ev.word, 390, 300, 104, f.ev.col, 'center', 380); else if (s && tube) words(cv, t.trim(), 540, 300, 124, C.text, 'right', 320, 'white');
        else if (s) for (let i = 0; i < 4; i++) seg(s, t[i], 226 + i * 80, 190, 56, 106, 13, (f.cue.shift || f.cue.limiter) && f.blink ? '#ff4438' : own);
        if (!f.ev) words(cv, 'rpm', 556, 295, UNIT, soft);
    }
    const m = f.readouts.length, c = (i) => (i % 2 ? pink : own); f.readouts.forEach((it, i) => (m < 3 ? readout(cv, f, i, m < 2 ? 880 : 746 + i * 220, 208, 200, c(i), { value: 72 }) : line(cv, f, i, 638 + (i % 2) * 222, 222 + (i >> 1) * 68, 204, c(i), { value: 58 })));
}

/* ---------- Dial ---------- */
const DIAL = { cx: 236, cy: 190, r: 176, w: 24 };
function drawDial(cv, f, h) {
    const { cx, cy, r, w } = DIAL, A = (v) => -128 + 256 * clamp(v, 0, f.max) / f.max, am = '#ffb347', now = revs(f), on = now > 50 && !dark(f);
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv), b = [cx - r - 20, 7, cx + r + 20, cy + 152]; if (!s) box(cv, b[0], b[1], b[2], b[3]);
        else {
            LIT.fill(s, glowing(s, 'dial' + toneKey(f), b, 20, 0.3, (x, y) => {
                const dx = x - cx, dy = y - cy, q = Math.hypot(dx, dy); if (q < r - w - 22) return null; const a = Math.atan2(dx, -dy) / RAD, v = (a + 128) / 256 * f.max, past = (Math.abs(a) - 128) * RAD * q, t = (r - q) / w, u = v / f.max / 0.6;
                const c = tone(f, v, u < 0.57 ? col2('#d7ff5a', '#ffd23c', u / 0.57) : col2('#ffd23c', '#ff7a2a', (u - 0.57) / 0.43)), d = Math.max(Math.abs(q - r + w / 2) - w / 2, past);
                return past > 20 ? null : { e: a, d, lit: d < 0 && t < 0.26 && t > 0.1 ? mix(c, WHITE, 0.6) : mix(c, BLACK, 0.12 * t), glow: c, off: inRed(f, v) ? hx('#54191d') : hx(C.track) };
            }), on ? A(now) : -999, 0.6);
            LIT.still(s, 'dialt' + [f.max, f.redline, !!f.ev].join(), h.scaled, (c, z) => { for (let v = 0; v <= f.max; v += 250) { const big = v % 1000 === 0, a = A(v); LIT.dab(z, [cx - r, cy - r, cx + r, cy + r], (x, y) => { const X = x - cx, Y = y - cy, sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), l = X * sn - Y * cs, q = Math.abs(X * cs + Y * sn), e = r - w - 7; if (l < e - 20 || l > e + 2) return null; return [hx(inRed(f, v) ? '#ff4438' : big ? '#dbe7f3' : '#70808f'), clamp(((big ? 2.4 : 1.4) - q) * z.k + 0.5, 0, 1) * clamp(Math.min(l - e + (big ? 17 : 9), e - l) * z.k + 0.5, 0, 1)]; }); } });
            if (on) { const a = A(now), e = pt(cx, cy, r - w / 2, a), c = LIT.at([[0, tone(f, now, '#ff8a3a')]], 0); LIT.glow(s, e[0], e[1], 60, 60, c, 0.6, b); needle(s, cx, cy, r - w - 22, r + 9, a, 3); }
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) { const l = pt(cx, cy, r - w - 46, A(k * 1000)); words(cv, String(k), l[0], l[1] + 14, SMALL, numCol(f, k * 1000), 'center'); }
        rpmFig(cv, f, cx, cy + 124, 62, 'center', 190);
    }
    if (want(f, 'gear')) gear(cv, f, h, cx - 4, cy + 50, 158, 'fineAmber', 110);
    if (want(f, 'mode') && f.mode) words(cv, f.mode, cx + 46, cy - 30, 42, am);
    const m = f.readouts.length, c = (i) => (i % 2 ? '#ff8a3a' : am); f.readouts.forEach((it, i) => (m < 3 ? readout(cv, f, i, 640, m < 2 ? 130 : 48 + i * 164, 300, c(i)) : readout(cv, f, i, 590 + (i % 2) * 264, 48 + (i >> 1) * 164, 226, c(i))));
}
/** A bright line across a dial's band. */
function needle(s, cx, cy, r0, r1, a, half) { const u = [Math.sin(a * RAD), -Math.cos(a * RAD)], p = pt(cx, cy, r0, a), q = pt(cx, cy, r1, a), m = half + 1; LIT.dab(s, [Math.min(p[0], q[0]) - m, Math.min(p[1], q[1]) - m, Math.max(p[0], q[0]) + m, Math.max(p[1], q[1]) + m], (x, y) => { const X = x - cx, Y = y - cy, l = X * u[0] + Y * u[1], d = Math.abs(X * u[1] - Y * u[0]); return [[255, 246, 232], clamp((half - d) * s.k + 0.5, 0, 1) * clamp(Math.min(l - r0, r1 - l) * s.k + 0.5, 0, 1)]; }); }

/* ---------- Mode ribbon ---------- */
const RIB = [[46, 318], [380, 330], [548, 108], [1050, 36]], RW = 17, ribAt = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * RIB[0][k] + 3 * u * u * t * RIB[1][k] + 3 * u * t * t * RIB[2][k] + t * t * t * RIB[3][k]); };
let ribPts = null;
/** The ribbon's nearest place to x, y: [how far along 0..1, across it (down positive)]. */
function onRib(x, y) {
    if (!ribPts) { ribPts = []; for (let i = 0; i <= 48; i++) ribPts.push(ribAt(i / 48)); }
    let best = 1e9, e = 0, side = 0, end = 0;
    for (let i = 0; i < 48; i++) { const a = ribPts[i], b = ribPts[i + 1]; if (b[0] < x - 75 || a[0] > x + 75) continue; const dx = b[0] - a[0], dy = b[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); if (d < best) { best = d; e = (i + u) / 48; side = (x - a[0]) * dy - (y - a[1]) * dx < 0 ? 1 : -1; end = i === 0 && u === 0 || i === 47 && u === 1; } }
    return best < 1e9 ? [e, best * side, end] : null;
}
const DRIVE = (m0) => { const m = String(m0 || ''), k = ko(); return /SPORT|BOOST/.test(m) || !m ? { c: ['#8a2bff', '#ff2f7a', '#ff7a1a', '#ffc04a'], main: '#ff7a1a', name: m ? (k ? '스포츠' : 'SPORT') : '' } : /ECO/.test(m) ? { c: ['#0a8f7a', '#17c98a', '#4de86a', '#c8ff7a'], main: '#3ddc74', name: k ? '에코' : 'ECO' } : { c: ['#3a3dff', '#2f7dff', '#22b4ff', '#9fe8ff'], main: '#3d9bff', name: k ? '컴포트' : 'COMFORT' }; };
function drawRibbon(cv, f, h) {
    const D = DRIVE(f.drive), now = revs(f), on = now > 50 && !dark(f);
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv), b = [10, 0, 1092, 375]; if (!s) box(cv, 14, 6, 1086, 373);
        else {
            const own = grad([[0, D.c[0]], [0.24, D.c[1]], [0.46, D.c[2]], [0.68, D.c[3]], [1, D.c[3]]]);
            LIT.fill(s, glowing(s, 'rib' + D.main + toneKey(f), b, 24, 0.34, (x, y) => { const q = onRib(x, y); if (!q || Math.abs(q[1]) > 42) return null; const v = q[0] * f.max, c = tone(f, v, LIT.at(own, q[0])), t = (q[1] + RW) / (2 * RW); return { e: q[0], d: Math.abs(q[1]) - RW, lit: t > 0.16 && t < 0.3 && !q[2] ? mix(c, WHITE, 0.6) : mix(c, BLACK, clamp(t - 0.6, 0, 1) * 0.5), glow: c, off: inRed(f, v) ? hx('#5e1d22') : hx('#26303c') }; }), on ? now / f.max : -1, 0.004);
            if (on) { const e = ribAt(clamp(now / f.max, 0.012, 0.988)); spot(s, e[0], e[1], 10, tone(f, now, D.c[3]), b); }
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) { const t = clamp(k * 1000 / f.max, 0.012, 0.975), p = ribAt(t), q = ribAt(t + 0.004), l = Math.hypot(q[0] - p[0], q[1] - p[1]), o = k ? 42 : 36; words(cv, String(k), p[0] - (q[1] - p[1]) / l * o, p[1] + (q[0] - p[0]) / l * o + 14, SMALL, numCol(f, k * 1000), 'center'); }
    }
    if (want(f, 'gear')) { gear(cv, f, h, 104, 196, 236, null, 150); if (f.mode) words(cv, f.mode, 172, 64, 48, D.main); }
    if (want(f, 'mode') && (D.name || f.measure)) {
        const s = LIT.surface(cv), x = 236, y = 28, w = ko() ? 176 : 196, hh = 60; if (!s) box(cv, x, y, x + w, y + hh);
        else LIT.dab(s, [x, y, x + w, y + hh], (X, Y) => { const d = LIT.roundIn(X, Y, x, y, x + w, y + hh, hh / 2), v = clamp(d * s.k + 0.5, 0, 1); return v > 0 ? [hx(D.main), v * (d < 3 ? 1 : 0.17)] : null; });
        words(cv, D.name, x + w / 2, y + 45, 42, '#ffffff', 'center', w - 34);
    }
    const m = f.readouts.length; f.readouts.forEach((it, i) => (m < 3 ? readout(cv, f, i, m < 2 ? 890 : 766 + i * 218, 240, 206, D.main) : line(cv, f, i, 606 + (i % 2) * 246, 262 + (i >> 1) * 84, 226, D.main)));
}

/* ---------- Hexagon ---------- */
const HEX = { cx: 544, cy: 214, r: 184, w: 22 }, YEL = '#e6ff2e', corner = (cx, cy, r, n) => Array.from({ length: n || 6 }, (q, i) => pt(cx, cy, r, i * 60));
/** How far inside a hexagon standing on its point (negative: outside). */
const hexIn = (x, y, cx, cy, r) => { const X = Math.abs(x - cx), Y = Math.abs(y - cy), a = r * 0.8660254; return Math.min(a - X, a - (X * 0.5 + Y * 0.8660254)); };
function drawHexagon(cv, f, h) {
    const { cx, cy, r, w } = HEX, P = [240, 300, 360, 420, 480].map((a) => pt(cx, cy, r, a)), at = (t) => { const s = clamp(t, 0, 1) * 4, i = Math.min(3, Math.floor(s)), u = s - i; return [0, 1].map((k) => P[i][k] + (P[i + 1][k] - P[i][k]) * u); }, now = revs(f), on = now > 50 && !dark(f);
    if (want(f, 'gauge')) {
        const s = LIT.surface(cv), b = [cx - 184, 0, cx + 184, 330]; if (!s) box(cv, b[0], b[1], b[2], b[3]);
        else {
            const own = grad([[0, '#6dff3a'], [0.42, YEL], [0.7, '#fff6a0'], [1, '#fff6a0']]);
            LIT.fill(s, glowing(s, 'hex' + toneKey(f), b, 20, 0.34, (x, y) => {
                let best = 1e9, e = 0; for (let i = 0; i < 4; i++) { const a = P[i], q = P[i + 1], dx = q[0] - a[0], dy = q[1] - a[1], u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(x - a[0] - u * dx, y - a[1] - u * dy); if (d < best) { best = d; e = (i + u) / 4; } }
                if (best > w / 2 + 20) return null; const v = e * f.max, c = tone(f, v, LIT.at(own, e)); return { e, d: best - w / 2, lit: mix(c, WHITE, clamp(0.7 - best / 5, 0, 0.6)), glow: c, off: inRed(f, v) ? hx('#5e1d22') : hx('#232e3a') };
            }), on ? now / f.max : -1, 0.008);
            if (on) { const e = at(now / f.max); spot(s, e[0], e[1], 9, tone(f, now, YEL), b); }
        }
        if (!f.ev) for (let k = 0; k * 1000 <= f.max; k++) { const p = at(k * 1000 / f.max), q = 0.765; words(cv, String(k), cx + (p[0] - cx) * q, cy + (p[1] - cy) * q + 14, SMALL, numCol(f, k * 1000), 'center'); }
    }
    if (want(f, 'alert')) {
        const s = LIT.surface(cv), c = f.cue, p = clamp(((isNum(f.d.rpm) ? f.d.rpm : 0) - c.from) / Math.max(1, c.at - c.from), 0, 1), fl = c.shift || c.limiter, k = fl ? (f.blink ? '#ff4438' : null) : p >= 0.66 ? '#ff4438' : p >= 0.33 ? '#ffc433' : p > 0 ? '#2fe08a' : null;
        [-1, 1].forEach((d) => { const x = cx + d * 146, b = [x - 30, 0, x + 30, 60]; if (!s) { box(cv, b[0], b[1], b[2], b[3]); return; } if (k) LIT.glow(s, x, 30, 29, 29, k, 0.7, b); LIT.dab(s, [x - 16, 12, x + 16, 48], (X, Y) => { const v = clamp(hexIn(X, Y, x, 30, 15) * s.k + 0.5, 0, 1); return v > 0 ? [k ? mix(hx(k), WHITE, 0.25) : [38, 48, 60], v] : null; }); });
    }
    if (want(f, 'gear')) {
        const s = LIT.surface(cv), g = cy - 12; if (!s) box(cv, cx - 76, g - 88, cx + 76, g + 88);
        else LIT.still(s, 'hexg', null, (c, z) => LIT.dab(z, [cx - 76, g - 88, cx + 76, g + 88], (x, y) => { const d = hexIn(x, y, cx, g, 86), v = clamp(d * z.k + 0.5, 0, 1); return v > 0 ? [hx(YEL), v * (d < 3 ? 1 : 0.2 - 0.14 * clamp((y - g + 86) / 172, 0, 1))] : null; }));
        gear(cv, f, h, cx, g + 50, 140, null, 108);
    }
    if (want(f, 'mode') && f.mode) words(cv, f.mode, cx + 52, cy - 26, 30, YEL, 'center');
    if (want(f, 'rpm')) rpmFig(cv, f, cx, cy + 150, 80, 'center', 220, 'fineYellow');
    // the readouts: no frames; one or two have their gauge standing against the hexagon's upright side, the words outside of it
    f.readouts.forEach((it, i) => {
        if (!wantRead(f, i)) return; const d = i % 2 ? 1 : -1, g = isGauge(it), c = it.tone === 'hot' ? '#ff4a36' : YEL, vc = valueCol(it), s = LIT.surface(cv);
        if (f.readouts.length > 2) { readout(cv, f, i, cx + d * 320, i < 2 ? 76 : 250, 216, c); return; }
        const x = cx + d * (g ? 340 : 310);
        words(cv, it.label, x, 158, LABEL, C.label, 'center', 200); words(cv, it.value, x, 234, 86, vc || C.text, 'center', 206, vc ? null : 'white'); if (it.unit && !/[°%:]/.test(it.value)) words(cv, it.unit, x, 276, UNIT, C.unit, 'center', 180);
        if (g) upright(cv, s, it, cx + d * (TEMP.includes(it.id) ? 206 : 195), cy - 90, cy + 90, d, c);
    });
}
/** A gauge standing up beside the hexagon: cells slanted as its edges are, lit from below; a temperature is a thermometer. */
function upright(cv, s, it, x, y0, y1, d, c) {
    if (TEMP.includes(it.id)) { thermo(cv, x, y1 + 8, y1 - y0 + 14, 15, it.frac, c, { vertical: true, glass: C.scale }); return; }
    const n = 11, W = 15, sl = -0.577 * d, P = (y1 - y0) / n, lit = Math.round(clamp(it.frac, 0, 1) * n), b = [x - W - 12, y0 - 20, x + W + 12, y1 + 20]; if (!s) { box(cv, b[0], b[1], b[2], b[3]); return; }
    for (let i = 0; i < n; i++) {
        const y = y1 - (i + 0.5) * P, on = i < lit, e = i / (n - 1), own = i > n - 3 ? hx('#ff4a36') : mix(hx('#6dff3a'), hx(c), clamp(e * 1.6, 0, 1)), q = on ? own : i > n - 3 ? hx('#5e1d22') : hx('#232e3a');
        if (on) LIT.glow(s, x, y, W + 12, 17, own, 0.3, b);
        LIT.dab(s, [x - W, y - P, x + W, y + P], (X, Y) => { const v = clamp((P / 2 - 2 - Math.abs(Y - y - (X - x) * sl)) * s.k + 0.5, 0, 1) * clamp((W - 0.5 - Math.abs(X - x)) * s.k + 0.5, 0, 1); return v > 0 ? [on ? mix(q, WHITE, 0.12) : q, v] : null; });
    }
}

/* ---------- Classic dial ---------- */
const CL = { cx: 544, cy: 187, R: 185 }, INK = '#2c2218', GOLD = '#e6cf9f';
/** The box around a hand of length L, its tail and half its width (more: to the right and below, its shadow). */
function handBox(cx, cy, sn, cs, L, tail, half, more) { const xs = [cx + sn * L, cx - sn * tail], ys = [cy - cs * L, cy + cs * tail]; return [Math.min(...xs) - half, Math.min(...ys) - half, Math.max(...xs) + half + more, Math.max(...ys) + half + more]; }
function drawClassic(cv, f, h) {
    const { cx, cy, R } = CL, now = isNum(f.d.rpm) ? f.d.rpm : 0;
    if (want(f, 'gauge') && f.sel !== 'live') {
        const s = LIT.surface(cv); if (!s) box(cv, cx - R, cy - R, cx + R, cy + R);
        else {
            LIT.still(s, 'clock', h.scaled, (c, z) => {
                const SIL = grad([[0, '#ffffff'], [0.25, '#b8c0c9'], [0.5, '#f3f5f7'], [0.75, '#5e666f'], [1, '#c9d0d7']]), GO = grad([[0, '#7a5520'], [0.5, '#ffe2a0'], [1, '#7a5520']]), FACE = grad([[0, '#fffaf0'], [0.55, '#f3e6c9'], [1, '#c9b083']]), BR = hx('#a98a52');
                LIT.dab(z, [cx - R, cy - R, cx + R, cy + R], (x, y) => {
                    const X = x - cx, Y = y - cy, q = Math.hypot(X, Y), v = clamp((R - q) * z.k + 0.5, 0, 1); if (!v) return null; const t = clamp((X + Y) / (2 * R) + 0.5, 0, 1); if (q > R - 13) return [LIT.at(SIL, t), v]; if (q > R - 19) return [LIT.at(GO, t), v];
                    let k = LIT.at(FACE, clamp(Math.hypot(X + 30, Y + 45) / 220, 0, 1)); const a = Math.atan2(X, -Y) / RAD;
                    if (q > 22 && q < 96) { const e = Math.abs(((a / 6) % 1 + 1.5) % 1 - 0.5) * 6 * RAD * q; k = mix(k, BR, clamp(0.9 - e, 0, 1) * 0.4); } k = mix(k, BR, clamp(1.3 - Math.min(Math.abs(q - 58), Math.abs(q - 97)), 0, 1) * 0.45); return [k, v];
                });
                for (let i = 0; i < 60; i++) { const big = i % 5 === 0, r1 = R - 25, r0 = R - (big ? 43 : 34), a = i * 6, sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), m = pt(cx, cy, (r0 + r1) / 2, a); LIT.dab(z, [m[0] - 12, m[1] - 12, m[0] + 12, m[1] + 12], (x, y) => { const X = x - cx, Y = y - cy, l = X * sn - Y * cs; return [hx(big ? INK : '#7a6a50'), clamp(((big ? 3 : 1.3) - Math.abs(X * cs + Y * sn)) * z.k + 0.5, 0, 1) * clamp(Math.min(l - r0, r1 - l) * z.k + 0.5, 0, 1)]; }); }
            });
        }
        for (let k = 1; k <= 12; k++) { const p = pt(cx, cy, R - 66, k * 30); words(cv, String(k), p[0], p[1] + 16, 46, k === 12 ? '#c4252a' : INK, 'center'); }
    }
    if (want(f, 'alert') && now > 50 && now >= f.cue.from) {
        // the rpm alert: a lamp on the face under the hub, amber while it counts in, red (flashing) at the change point
        const fl = f.cue.shift || f.cue.limiter, s = LIT.surface(cv), c = fl ? '#ff3b2c' : '#ffa01e', b = [cx - 40, cy + 30, cx + 40, cy + 98]; if (!s) box(cv, b[0], b[1], b[2], b[3]);
        else { const on = !fl || f.blink; if (on) LIT.glow(s, cx, cy + 64, 34, 34, c, 0.9, b); LIT.ball(s, cx, cy + 64, 14, on ? grad([[0, '#fff3d8'], [0.45, c], [1, c]]) : grad([[0, '#6d5636'], [1, '#3a2c18']])); }
    }
    if (want(f, 'gauge') && f.sel !== 'face') {
        const s = LIT.surface(cv), t = f.clock || { h: 10, m: 10, s: 0 }; if (!s) box(cv, cx - R, cy - R, cx + R, cy + R);
        else {
            // a hand: two long faces, one in the light; its soft shadow
            const hand = (a, L, half, tail, c0, c1) => { const sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), b = handBox(cx, cy, sn, cs, L, tail, half + 2, 8), w = (l) => (l < L * 0.24 ? half * clamp((l + tail) / (tail + L * 0.24), 0, 1) : half * (1 - 0.86 * (l - L * 0.24) / (L * 0.76)));
                LIT.dab(s, b, (x, y) => { const X = x - cx, Y = y - cy, l = X * sn - Y * cs, q = X * cs + Y * sn; let v = l > -tail && l < L ? clamp((w(l) - Math.abs(q)) * s.k + 0.5, 0, 1) : 0; if (v > 0.5) return [q > 0 ? c0 : c1, v]; const X2 = X - 4, Y2 = Y - 6, l2 = X2 * sn - Y2 * cs, sh = l2 > -tail && l2 < L ? clamp((w(l2) - Math.abs(X2 * cs + Y2 * sn)) * s.k + 0.5, 0, 1) * 0.28 : 0; return v > sh ? [q > 0 ? c0 : c1, v] : sh ? [[58, 44, 20], sh] : null; }); };
            const dk = t.hour ? hx(HOUR_DARK) : [31, 26, 20], lt = t.hour ? mix(hx(HOUR_DARK), WHITE, 0.25) : [91, 74, 52]; hand((t.h + t.m / 60) * 30, R * 0.53, 13, 22, dk, lt); hand((t.m + t.s / 60) * 6, R - 42, 11, 26, dk, lt);
            const a = t.s * 6, sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), L = R - 34, w = pt(cx, cy, 42, a + 180), red = [216, 38, 43];
            LIT.dab(s, handBox(cx, cy, sn, cs, L, 54, 10, 0), (x, y) => { const X = x - cx, Y = y - cy, l = X * sn - Y * cs, v = Math.max(l > -44 && l < L ? clamp((2.4 - Math.abs(X * cs + Y * sn)) * s.k + 0.5, 0, 1) : 0, clamp((9 - Math.hypot(x - w[0], y - w[1])) * s.k + 0.5, 0, 1)); return v > 0 ? [red, v] : null; });
            LIT.ball(s, cx, cy, 15, grad([[0, '#ffffff'], [0.5, '#c3cbd3'], [1, '#59616a']]));
        }
    }
    const m = f.readouts.length, O = { label: GOLD, unit: '#cbb283', look: 'fineGold' };
    f.readouts.forEach((it, i) => {
        if (!wantRead(f, i)) return; const d = i % 2 ? 1 : -1, g = isGauge(it), c = '#ff6a3c';
        if (m > 2) { readout(cv, f, i, cx + d * 318, i < 2 ? 62 : 236, 216, c, O); return; }
        // one or two: a golden tube beside the dial, as a thermometer, the words outside of it
        const x = cx + d * (g ? 352 : 318), tx = cx + d * 218, y0 = 34, y1 = 340, s = LIT.surface(cv), vc = valueCol(it);
        words(cv, it.label, x, 138, LABEL, O.label, 'center', 200); words(cv, it.value, x, 214, 86, vc || C.text, 'center', 206, vc ? null : O.look); if (it.unit && !/[°%:]/.test(it.value)) words(cv, it.unit, x, 256, UNIT, O.unit, 'center', 180);
        if (!g) return; if (!s) { box(cv, tx - 17, y0, tx + 17, y1); return; }
        LIT.still(s, 'tube' + d, null, (q, z) => LIT.dab(z, [tx - 17, y0, tx + 17, y1], (X, Y) => { const e = LIT.roundIn(X, Y, tx - 15, y0, tx + 15, y1, 15), v = clamp(e * z.k + 0.5, 0, 1); return v > 0 ? [e > 4.5 ? [27, 21, 13] : LIT.at(grad([[0, '#8a6a34'], [0.5, '#ffe6b0'], [1, '#8a6a34']]), (X - tx + 15) / 30), v] : null; }));
        const yy = y1 - 14 - (y1 - y0 - 28) * clamp(it.frac, 0, 1); LIT.dab(s, [tx - 11, yy - 10, tx + 11, y1 - 6], (X, Y) => { const q = Math.hypot(X - tx, Y - clamp(Y, yy, y1 - 14)), v = clamp((6 - q) * s.k + 0.5, 0, 1); return v > 0.3 ? [col2('#ff9a66', '#c0281e', (Y - yy) / Math.max(1, y1 - yy)), v] : q < 11 ? [[255, 90, 58], 0.35 * (1 - q / 11)] : null; });
    });
}

/* ---------- Compass ---------- */
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], DIRS_KO = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
/** The drive mode's colour (Comfort blue, Sport red, Eco green), the drawing's orange where it is not known. */
const driveCol = (f) => { const m = String(f.drive || ''); return !m ? '#ff7a2a' : /SPORT|BOOST/.test(m) ? '#ff4a2a' : /ECO/.test(m) ? '#2fd86a' : '#3d8bff'; };
function drawCompass(cv, f) {
    const cx = 544, top = 46, r = 980, cy = top + r, hd = f.heading || {}, deg = isNum(hd.deg) ? ((hd.deg % 360) + 360) % 360 : null, dim = deg === null || !!hd.stale, A = driveCol(f), N = ko() ? DIRS_KO : DIRS, K = 0.44;
    if (want(f, 'compass')) {
        const s = LIT.surface(cv), H0 = deg === null ? 0 : deg, half = 26, al = dim ? 0.5 : 1; if (!s) box(cv, cx - 440, 0, cx + 440, 196);
        else {
            LIT.still(s, 'tape', null, (c, z) => LIT.dab(z, [cx - 440, top - 3, cx + 440, 170], (x, y) => { const q = Math.hypot(x - cx, y - cy), v = clamp((1.8 - Math.abs(q - r)) * z.k + 0.5, 0, 1); return v > 0 ? [[224, 236, 247], v * 0.95 * (1 - Math.pow(Math.abs(x - cx) / 440, 2))] : null; }));
            for (let d = Math.ceil((H0 - 58) / 5) * 5; d <= H0 + 58; d += 5) { const a = (d - H0) * K, v = ((d % 360) + 360) % 360, big = v % 15 === 0, e = Math.max(0, 1 - Math.pow(Math.abs(a) / half, 2)) * (big ? 1 : 0.6) * al, p = pt(cx, cy, r - 16, a), sn = Math.sin(a * RAD), cs = Math.cos(a * RAD), l0 = r - (big ? 30 : 20); LIT.dab(s, [p[0] - 14, p[1] - 16, p[0] + 14, p[1] + 20], (x, y) => { const X = x - cx, Y = y - cy, l = X * sn - Y * cs; return [v === 0 ? hx('#ff5a44') : [219, 231, 243], e * clamp(((big ? 2.4 : 1.5) - Math.abs(X * cs + Y * sn)) * s.k + 0.5, 0, 1) * clamp(Math.min(l - l0, r - 5 - l) * s.k + 0.5, 0, 1)]; }); }
            LIT.glow(s, cx, top - 8, 52, 38, A, 0.55, [cx - 60, 0, cx + 60, 92]);
            LIT.dab(s, [cx - 20, 2, cx + 20, 60], (x, y) => { const X = Math.abs(x - cx), t = (y - 2) / 54, v = clamp((18 * (1 - t) - X) * 0.9 * s.k + 0.5, 0, 1) * clamp((y - 2 - 12 * (1 - X / 18)) * s.k + 0.5, 0, 1); return v > 0 ? [mix(mix(hx(A), WHITE, 0.5), hx(A), t), v] : null; });
        }
        const shown = (c, a) => hx(c).concat(Math.round(255 * clamp(a, 0, 1)));
        for (let d = Math.ceil((H0 - 54) / 15) * 15; d <= H0 + 54; d += 15) { const a = (d - H0) * K, v = ((d % 360) + 360) % 360, e = clamp(1.15 - Math.pow(Math.abs(a) / half, 2), 0.2, 1) * al; if (Math.abs(a) < 4 && !f.measure) continue; const p = pt(cx, cy, r - 62, a), m = v % 45 === 0; words(cv, m ? N[v / 45] : String(v), p[0], p[1] + 12, m ? 48 : SMALL, shown(v === 0 ? '#ff6a52' : m ? '#ffffff' : C.label, e), 'center'); }
    }
    if (want(f, 'heading')) {
        box(cv, cx - 170, 136, cx + 170, 364); const num = deg === null ? '--' : String(Math.round(deg) % 360), size = 150, w = cv.textWidth ? cv.textWidth(num, size, { font: 'bold' }) : 240;
        if (dim) words(cv, num, cx - 8, 284, size, '#8a97a5', 'center'); else words(cv, num, cx - 8, 284, size, C.text, 'center', 0, 'white');
        if (deg === null) cv.fillRect(cx - 60, 322, 120, 6, A);   // (the mode's colour without a heading too)
        else { const s = LIT.surface(cv), x = cx - 8 + w / 2 + 18, c = hx(A); if (s) LIT.dab(s, [x - 16, 176, x + 20, 212], (X, Y) => { const v = clamp((4 - Math.abs(Math.hypot(X - x, Y - 193) - 10.5)) * s.k + 0.5, 0, 1); return v > 0 ? [c, v * (dim ? 0.55 : 1)] : null; }); words(cv, N[Math.round(deg / 45) % 8], cx, 348, 56, dim ? '#8a97a5' : A, 'center'); }
    }
    const m = f.readouts.length; f.readouts.forEach((it, i) => (m < 3 ? readout(cv, f, i, i ? 904 : 184, 246, 250, A) : readout(cv, f, i, [92, 284, 804, 996][i], 250, 172, A, { value: 70 })));
}

const DRAW = { standard: drawStandard, digital: drawDigital, dial: drawDial, ribbon: drawRibbon, hexagon: drawHexagon, classic: drawClassic, compass: drawCompass, sportdial: (cv, f, h) => require('./sport-dial').draw(cv, f, h) };
/** Whether this frame's layout is drawn here. */
const mine = (f) => !f.old && Object.prototype.hasOwnProperty.call(DRAW, f.opts.style);
/** One pass, no separate background (as rl-hud-x.js). */
function draw(cv, f, layer, h) { if (layer !== 'bg') DRAW[f.opts.style](h.scaled(cv, S, 0, 0), f, h); }
module.exports = { DRAW, mine, draw, glowing, shade, spot, tone, C };
