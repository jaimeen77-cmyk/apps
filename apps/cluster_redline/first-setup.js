'use strict';
// (1.6.111, the user) The first setup helper (settings-ui.js drawHelper): four questions (the engine, what the HUD shows, when, how
// many alerts), a picture of the HUD they give, then Apply. A new install had the HUD on the stock display in every drive mode.
// values(): the settings the answers stand for; sketch(): the HUD they give, drawn small with lines and shapes (the settings
// screen has no whole-screen painter and the car's own canvas takes no pixel pictures). Nothing here writes a setting.
const D = require('./display-config'), RL = require('./redline-hud'), AB = require('./arrange-boxes'), SP = require('./spread'), { placement } = require('./layout');
const STEPS = ['engine', 'look', 'when', 'alerts'], LOOKS = ['rl-standard', 'rl-calm', 'stock'], WHENS = ['all', 'sport'], TIERS = ['base', 'drive', 'full'];
// key, its part on the HUD, the value for on, the least tier it is on in, its short name
const FEATURES = [
    ['hudCarAlerts', 'CarAlert', 'all', 0, 'Cameras'], ['hudTrafficLight', 'Light', 'on', 0, 'Traffic light'], ['hudDoorAlert', 'Door', 'on', 0, 'Doors'], ['hudTpms', 'Danger', 'on', 0, 'Tyres'],
    ['hudHeadway', 'Headway', 'simple', 1, 'Headway'], ['hudTurnBlindSpot', 'Blind', 'on', 1, 'Blind spot'], ['hudIce', 'Danger', 'on', 1, 'Icy road'],
    ['hudWeather', 'Weather', 'always', 2, 'Weather'], ['hudTurnSignals', 'Turn', 'on', 2, 'Turn signals'], ['hudLaneLines', 'LaneLines', 'on', 2, 'Lanes'], ['hudRest', 'Danger', 'on', 2, 'Rest']];
const named = (tier, on) => FEATURES.filter((f) => (f[3] <= TIERS.indexOf(tier)) === on).map((f) => f[4]);
/** The question after one: (1.7.14, the user: "stock display means stock") the stock look has no "when" and no alerts. */
function next(step, a) { const i = STEPS.indexOf(step) + 1; return STEPS[i] === 'when' && a.look === 'stock' ? 'view' : STEPS[i] || 'view'; }
function before(step, a) { if (step === 'view') return a.look === 'stock' ? 'look' : 'alerts'; const i = STEPS.indexOf(step) - 1; return STEPS[i] || 'intro'; }
/** The answers nearest to what is set now. */
function nearest(cfg) {
    const all = D.modeSetup(cfg, 'hud'), rpm = all.sport.out === 'redline';
    return { engine: cfg.engineProfile, look: rpm && cfg.hudDesign === 'rl-calm' ? 'rl-calm' : 'rl-standard', when: rpm && all.comfort.out === 'stock' ? 'sport' : 'all', alerts: 'drive' };
}
/** The settings of the answers. cfg: the settings now; design: those of changing over to a layout (settings-ui designSwitch);
 *  config(values): the settings with these over them. A feature already on keeps how it is set (Detailed, When it changes). */
function values(a, cfg, design, config) {
    const v = { engineProfile: a.engine }, rpm = a.look !== 'stock', tier = TIERS.indexOf(a.alerts);
    if (rpm) { Object.assign(v, design(a.look)); v.hudRpmGaugeHidden = false; }
    // (1.7.9, the user) only where the common screen shows is set; what a mode has of its own, a favourite or BC mode chosen for it stay
    const all = D.modeSetupCopy(cfg, 'hud'); D.MODE_GROUPS.forEach((g) => { all[g].out = !rpm || a.when === 'sport' && g !== 'sport' ? 'stock' : /^(bc|fav[1-5]|comfort)$/.test(all[g].out) ? all[g].out : 'redline'; });
    v.hudModeSetup = D.modeSetupText(all);
    if (!rpm) return v;   // (1.7.14) the car's own HUD alone: the layout and the features stay as they are set, unseen
    FEATURES.forEach(([k, part, on, least]) => {
        if (least > tier) { v[k] = 'off'; return; }
        v[k] = cfg[k] && cfg[k] !== 'off' ? cfg[k] : on;
        const p = AB.FEATURE_PARTS.find((x) => x.key === part);
        ['', 'Left', 'Right'].forEach((s) => { if (cfg[p.prefix + s + 'Hidden']) v[p.prefix + s + 'Hidden'] = false; });
    });
    return Object.assign(v, SP.all(config(v)));   // the suggested arrangement: apart from each other and from the car's own speed
}
// ---- the picture
const T = { literal: true }, TB = { literal: true, font: 'bold' }, CB = { literal: true, font: 'bold', align: 'center' };
function light(c, r) {
    const s = r.w / 118, lh = 44 * s; c.roundRect(r.x, r.y, r.w, lh, 10 * s, [40, 44, 52, 255]); c.roundRect(r.x + 2 * s, r.y + 2 * s, r.w - 4 * s, lh - 4 * s, 8 * s, [10, 12, 15, 255]);
    [[255, 46, 46], [43, 35, 0], [9, 48, 24]].forEach((k, i) => c.circle(r.x + (20 + i * 39) * s, r.y + lh / 2, 14 * s, k.concat([255])));
}
function headway(c, r) {
    const s = r.w / 112, B = '#3ec8f5'; c.roundRect(r.x + 7 * s, r.y + 9 * s, 20 * s, 12 * s, 4 * s, B); c.roundRect(r.x + 2 * s, r.y + 17 * s, 30 * s, 12 * s, 3 * s, B); c.fillRect(r.x + 4 * s, r.y + 28 * s, 6 * s, 5 * s, B); c.fillRect(r.x + 24 * s, r.y + 28 * s, 6 * s, 5 * s, B);
    c.roundRect(r.x + 10 * s, r.y + 11 * s, 14 * s, 6 * s, 2 * s, [10, 12, 15, 255]);
    c.text('1.8s', r.x + 38 * s, r.y + 31 * s, 30 * s, B, TB); c.fillRect(r.x + 4 * s, r.y + 43 * s, 104 * s, s, [90, 100, 112, 255]); c.text('36 m', r.x + 6 * s, r.y + 57 * s, 14 * s, '#eef2f6', TB);
}
function weather(c, r) {
    const tr = require('./strings').tr, s = Math.min(r.w / 150, r.h / 40), y = r.y + (r.h - 40 * s) / 2, G = [150, 162, 176, 255], B = [86, 170, 255, 255];
    c.roundRect(r.x, y, 150 * s, 40 * s, 10 * s, [90, 98, 110, 255]); c.roundRect(r.x + 1.6 * s, y + 1.6 * s, 146.8 * s, 36.8 * s, 9 * s, [24, 27, 32, 255]);
    [[22, 15, 6], [16, 18, 4], [28, 18, 4]].forEach(([x, yy, k]) => c.circle(r.x + x * s, y + yy * s, k * s, G)); [16, 22, 28].forEach((x) => c.line(r.x + (x + 1) * s, y + 26 * s, r.x + (x - 1) * s, y + 32 * s, 1.8 * s, B));
    c.text(tr('Rain'), r.x + 82 * s, y + 28 * s, 20 * s, '#56aaff', CB); c.text('6°C', r.x + 126 * s, y + 28 * s, 17 * s, '#ecf2f8', { literal: true, align: 'center' });
}
function lanes(c, r) {
    const X = (u) => r.x + r.w * u, Y = (u) => r.y + r.h * u, W = '#f4f7fb'; c.quad([[X(0.42), Y(0.06)], [X(0.58), Y(0.06)], [X(0.9), Y(1)], [X(0.1), Y(1)]], [26, 31, 39, 255]);
    [[0.42, 0.1], [0.58, 0.9]].forEach(([a, b]) => { for (let i = 0; i < 4; i++) { const p = 0.06 + i * 0.25, q = p + 0.13, at = (t) => a + (b - a) * (t - 0.06) / 0.94; c.line(X(at(p)), Y(p), X(at(q)), Y(q), 1 + i * 0.8, W); } });
    const car = (y, w, col) => { const h = w * 0.62; c.roundRect(X(0.5) - w * 0.36, Y(y), w * 0.72, h * 0.6, w * 0.1, col); c.roundRect(X(0.5) - w / 2, Y(y) + h * 0.35, w, h * 0.65, w * 0.1, col); [-1, 1].forEach((k) => c.fillRect(X(0.5) + k * w * 0.36 - w * 0.09, Y(y) + h * 0.5, w * 0.18, h * 0.16, '#ff3b3b')); };
    car(0.12, r.w * 0.13, '#8b95a3'); car(0.62, r.w * 0.27, '#5f6b7b');
}
function sign(c, r) { const x = r.x + r.w / 2, y = r.y + r.h / 2, k = Math.min(r.w, r.h) / 2; c.circle(x, y, k * 0.92, '#e02030'); c.circle(x, y, k * 0.7, '#ffffff'); c.text('80', x, y + k * 0.33, k * 0.9, '#101010', CB); }
/** The HUD with these settings on c, whose units are the HUD's own (800 x 480), only its HUD_VIEW to be seen. What shows only
 *  for a moment (cameras, doors, dangers) is left out. rpm: with the layout. */
function sketch(c, cfg, rpm) {
    // (1.7.14) the stock look: the car's own HUD alone
    const at = (k) => { if (!rpm) return []; const p = AB.FEATURE_PARTS.find((x) => x.key === k); return [].concat(AB.partOn(cfg, p) ? AB.rectOf(cfg, p.kind, k) || [] : []); }, one = (k, f) => at(k).forEach((r) => f(c, r));
    if (rpm) {
        const sample = { config: cfg, rpm: 3500, gear: 'D4', shift: false, flash: false, mode: 'COMFORT', torqueNm: 250, powerPS: 125, aux: { boost: 0.85, oil: 96, coolant: 92, gearbox: 81, outside: 6, clock: '10:08', batteryCharge: 78, hvCharge: 72, phoneCharge: 62, dpfSoot: 18.4, dpfKm: 312, batteryVoltage: 14.2, economy: 11.2, avgSpeed: 62 } }, face = placement(cfg, 'hud', require('./hud-draw'));
        if (RL.active(cfg, 'hud')) RL.scene(sample, RL.rect(cfg, face, 'hud'), 'hud', face).forEach((n) => n.painter.into(c.at(n.r.x, n.r.y), sample));
    }
    const NAV = require('./nav-draw'), nav = { visible: true, maneuver: 'RIGHT', color: cfg.navColor, textColor: cfg.navTextColor, distanceText: '300 m', arrowStyle: 'drawn' };
    one('Direction', (_, r) => NAV.draw(nav, c.at(r.x, r.y, r.w / 240)));
    one('Light', light); one('Headway', headway); one('Weather', weather); one('LaneLines', lanes);
    ['Left', 'Right'].forEach((s) => { const side = s.toLowerCase(); one('Turn' + s, (_, r) => require('./turn-draw').paint(c.at(r.x, r.y), r.w, r.h, side, cfg.hudTurnStyle, cfg.hudTurnColor)); one('Blind' + s, (_, r) => { const B = require('./blind-spot-overlay'); B.paint(c.at(r.x, r.y), r.w, r.h, side, B.AMBER, cfg.hudTurnBlindColor === 'white'); }); });
    const v = SP.stockSpeed(); sign(c, SP.stockSign()); c.text('62', v.x + v.w * 0.5, v.y + v.h * 0.88, v.h * 0.88, '#ffffff', CB); c.text('km/h', v.x + v.w * 0.73, v.y + v.h * 0.88, v.h * 0.25, '#ffffff', T);
}
/** What the picture is made of, for its key: another place, size or colour is another picture. */
function places(cfg) { return Object.keys(cfg).filter((k) => /^(hud|nav)/.test(k) && !/ModeSetup$|RlLayouts$/.test(k)).map((k) => cfg[k]); }
/** The layout preview's marker (without its time) for what is on and stays on the HUD: a part of the navigation first (its sample route). */
function marker(cfg, rpm) {
    if (!rpm) return '';
    const nav = ['Direction', 'Text', 'Lanes'], on = nav.concat(['Light', 'Headway', 'Weather', 'Turn', 'Blind', 'LaneLines']).filter((k) => AB.partOn(cfg, AB.FEATURE_PARTS.find((x) => x.key === k))).map((k) => (k === 'Blind' && cfg.hudTurnSignals !== 'on' ? 'BlindAlone' : k)).concat(rpm ? ['RpmGauge'] : []);
    return on.length ? (nav.indexOf(on[0]) >= 0 ? 'nav:' : 'hud:') + on.join('+') : '';
}
module.exports = { places, marker, STEPS, LOOKS, WHENS, TIERS, FEATURES, named, next, before, nearest, values, sketch };
