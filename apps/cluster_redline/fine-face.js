'use strict';
// (1.7.81) The default design on the HUD and the cluster (Jam top alert line, Jam round alert) in the look of the Figma drawings "새 디자인 시안",
// with the brushes of rl-hud-fine.js: the rev bar in slanted pieces lit from above with a white line at its end, the alert as
// a thin glowing line or a ring around the gear, the gear's figure with its letter small beside it, readouts with a glowing bar.
// hud-draw.js says where everything goes (its 800 x 240 picture), aux-draw.js which values; draw.js
// does the same for the cluster.
const LIT = require('./lit'), { glowing, shade, spot } = require('./rl-hud-fine'), colors = require('./rpm-colors');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)), hx = LIT.hex, mix = LIT.mix, WHITE = [255, 255, 255], BLACK = [0, 0, 0], RAD = Math.PI / 180;
const RED = '#ff4438', SCALE = '#c6d3e0', LABEL = '#b4c3d3', UNIT = '#93a4b6', LETTER = '#b9a4ff', TRACK = '#1f2a36';
const LEFT = '#2fa4ff', RIGHT = '#9b7bff';   // the two sides' readouts
/** A figure with a light gradient; on a surface without one (measuring) as plain text. */
function lit(c, v, x, y, size, look, o) { if (c.lit) c.lit(v, x, y, size, look, o); else c.text(v, x, y, size, look === 'red' ? RED : '#f4f7fb', o); }

/* ---------- the rev bar: l: hud-draw.js's places, span: how long it is, max: the rpm at its end ---------- */
/** Where x, y is on it: { e: rpm, t: 0 top .. 1 bottom, d: how far outside }. */
function onBar(l, span, max, x, y) { const h = l.barBottom - l.barTop, t = (y - l.barTop) / h, u = x - l.left - l.slant * (1 - clamp(t, 0, 1)); return { e: clamp(u / span, 0, 1) * max, u, t, d: Math.hypot(Math.max(-u, u - span, 0), Math.max(l.barTop - y, y - l.barBottom, 0)) }; }
const barBox = (l) => [l.left - 12, l.barTop - 9, l.right + 12, l.barBottom + 9];
/** How far from the gap between two pieces of 500 rpm. */
const gap = (u, span, max) => { const p = span * 500 / max, k = ((u % p) + p) % p; return Math.min(k, p - k); };
function track(c, l, span, cfg, ev) {
    const s = LIT.surface(c); if (!s) return;
    LIT.dab(s, barBox(l), (x, y) => { const q = onBar(l, span, cfg.maxRpm, x, y); if (q.d > 1) return null; const g = gap(q.u, span, cfg.maxRpm), red = !ev && q.e >= cfg.redlineRpm, v = clamp(Math.min(q.u, span - q.u, (y - l.barTop), (l.barBottom - y), q.u > 2 && q.u < span - 2 ? g - 1.1 : 9) + 0.5, 0, 1); return v > 0 ? [mix(hx(red ? '#7a2226' : '#2b3643'), hx(red ? '#2f0f12' : '#131a21'), clamp(q.t, 0, 1)), v] : null; });
}
/** Lit up to rpm, in col or in the revs' own colours (rpm-colors.js); a glow around it, a white line at its end. */
function fill(c, l, span, cfg, rpm, col) {
    const s = LIT.surface(c), max = cfg.maxRpm; if (!s || !(rpm > 0)) return; const b = barBox(l);
    LIT.fill(s, LIT.pixels(s, 'own' + [l.barTop, max, col || ''].join(), b, (x, y) => {
        const q = onBar(l, span, max, x, y), k = hx(col || colors.colorAt(Math.floor(q.e / 50) * 50, cfg)); if (q.d > 9) return null;
        const g = 1 - q.d / 9, halo = 0.34 * g * g, v = q.d > 0 ? clamp(0.5 - q.d, 0, 1) : clamp((q.u > 2 && q.u < span - 2 ? gap(q.u, span, max) - 1.1 : 9) + 0.5, 0, 1); return { e: q.e, cov: Math.max(halo, v), lit: v > halo ? shade(k, q.t) : k, off: BLACK, a: 0 };
    }), rpm, max / span * 1.2);
    const u = rpm / max * span, x = l.left + u + l.slant / 2, y = (l.barTop + l.barBottom) / 2, end = col || colors.colorAt(rpm, cfg), h = l.barBottom - l.barTop, m = l.slant / h;
    LIT.glow(s, x, y, 30, h / 2 + 9, end, 0.5, b);
    LIT.dab(s, [x - 10, l.barTop - 4, x + 10, l.barBottom + 4], (X, Y) => { const v = clamp(1.7 - Math.abs(X - x + (Y - y) * m), 0, 1); return v > 0 ? [WHITE, v] : null; });
}
function scale(c, l, span, cfg, size) {
    for (let rpm = 0; rpm <= cfg.maxRpm; rpm += 1000) { const x = l.left + span * rpm / cfg.maxRpm, red = rpm >= cfg.redlineRpm; c.line(x, l.barBottom + 6, x, l.barBottom + 11, 1.2, red ? RED : '#8597a9'); c.text(String(rpm / 1000), x, l.tickBaseline, size, red ? '#ff6156' : SCALE, { align: 'center', font: 'num', literal: true }); }
}

/* ---------- the change-up alert (shift-alert.js alertState) ---------- */
const WAY = LIT.stops([[0, '#2f7dff'], [0.55, '#9b6bff'], [1, '#ff4fa0']]);
/** As a thin line over the bar: it grows from the left; yellow, then red and flashing. */
function alertLine(c, l, span, a) {
    const s = LIT.surface(c); if (!s) return; const x0 = l.left + l.slant, x1 = x0 + span, y = l.alertTop + 6, T = l.alertHalf || 2.9, b = [l.left - 2, l.alertTop - 2, x1 + 2, l.alertTop + 14], end = a.dark || !a.lit ? -1e9 : x0 + span * a.lit / 12, own = a.stage === 'green' ? null : hx(a.color);
    LIT.dab(s, b, (X, Y) => {
        const p = Math.hypot(X - clamp(X, x0 + 2, x1 - 2), Y - y), cov = clamp(T - p, 0, 1), on = X < end, k = own || LIT.at(WAY, (X - x0) / span);
        if (!on) return cov > 0 ? [hx(a.dark ? '#5e1d22' : TRACK), cov] : null; if (cov > 0.4) return [Y < y - 0.4 ? mix(k, WHITE, 0.5) : k, 1]; const g = 1 - p / 8; return g > 0 ? [k, Math.max(cov, 0.45 * g * g)] : null;
    });
}
/** As a ring around the gear: how far the revs are, in their colours; the alert's colour all around it at the change point. */
function alertRing(c, r, cfg, rpm, a, col) {
    const s = LIT.surface(c); if (!s) return; const { cx, cy, r: R } = r, W = 6, H = 8, b = [cx - R - H, cy - R - H, cx + R + H, cy + R + H], full = a.stage === 'red' && a.visible, own = col ? hx(col) : a.visible && a.stage !== 'green' ? hx(a.color) : null;
    const end = a.dark || !(rpm > 0) ? -999 : -140 + 280 * (full && a.lit >= 12 ? 1 : clamp(rpm / cfg.maxRpm, 0, 1));
    const off = hx(a.dark ? '#5e1d22' : TRACK), tint = own ? own.join() : '';
    LIT.fill(s, LIT.pixels(s, 'ring' + [cx, cy, R, cfg.maxRpm, cfg.redlineRpm, tint, !!a.dark].join(), b, (x, y) => {
        const X = x - cx, Y = y - cy, q = Math.hypot(X, Y); if (q < R - W - H || q > R + H) return null; const an = Math.atan2(X, -Y) / RAD, past = Math.max(0, Math.abs(an) - 140) * RAD * q, d = Math.hypot(Math.max(Math.abs(q - R + W / 2) - W / 2, 0), past), cov = clamp(d > 0 ? 0.5 - d : 1, 0, 1);
        const k = own || hx(colors.colorAt(clamp((an + 140) / 280, 0, 1) * cfg.maxRpm, cfg)), g = Math.max(0, 1 - d / H), v = Math.max(cov, 0.36 * g * g); return { e: an, cov: v, lit: cov > 0.4 && q > R - 2.2 ? mix(k, WHITE, 0.45) : k, off, a: v > 0 ? cov / v : 0 };
    }), end, 0.8);
    if (full && !a.dark) LIT.dab(s, [cx - R, cy - R, cx + R, cy + R], (x, y) => { const q = Math.hypot(x - cx, y - cy); return q < R - W ? [own, 0.1 + 0.3 * Math.pow(q / R, 3)] : null; });   // the whole lamp, as the round alert was
    if (end > -139 && !full) { const tip = [cx + (R - W / 2) * Math.sin(end * RAD), cy - (R - W / 2) * Math.cos(end * RAD)]; spot(s, tip[0], tip[1], 2.6, own || colors.colorAt(rpm, cfg), b); }
}

/* ---------- a readout's bar ---------- */
/** x0..x0 + w, its middle at y, lit to f with a glowing end; three small marks under it. */
function bar(c, x0, y, w, f, col, on, thick) {
    const s = LIT.surface(c); if (!s) return; const b = [x0 - 9, y - 11, x0 + w + 9, y + 11], C = hx(col), K = thick || 2.6, from = mix(C, BLACK, 0.4), to = mix(C, WHITE, 0.35), end = on && f > 0 ? x0 + w * f : -1e9;
    LIT.fill(s, glowing(s, 'obar' + [x0, y, w, K, col].join(), b, 8, 0.34, (x, yy) => { const q = clamp(x, x0 + K, x0 + w - K); return { e: x, d: Math.hypot(x - q, yy - y) - K, lit: mix(from, to, clamp((x - x0) / w, 0, 1)), off: hx('#26323f') }; }), end, 1.2);
    if (end > 0) spot(s, x0 + clamp(w * f, K, w - K), y, K - 0.2, col, b);
}
module.exports = { lit, track, fill, scale, alertLine, alertRing, bar, LABEL, UNIT, LETTER, LEFT, RIGHT, RED };
