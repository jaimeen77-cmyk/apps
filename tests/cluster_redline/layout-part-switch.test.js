'use strict';
// 1.7.80 / phone app 1.59 (the user: "on and off for the layouts' parts too, all of them", "in the app as well"; the HUD's Calm clock without
// our speed and its rpm bar until they are switched on): every part of every layout on the HUD and the cluster is switched off and on again.
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const R = (f) => require(path.join(root, f)), RL = R('redline-hud'), D = R('display-config'), P = R('policy'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), { demand } = R('data-demand'), schema = R('kit/app-spec.json').settings;
const M = require('./screens-menu'), same = (a, b, w) => assert.deepStrictEqual(a, b, w), AUX = JSON.stringify({ mode: 'values', items: ['boost', 'torque', 'oil', 'coolant'] });
const RealDate = Date, T = 1798174800000; global.Date = class extends RealDate { constructor(...x) { super(...(x.length ? x : [T])); } static now() { return T; } };   // the clocks of two pictures the same
function make(o) {
    const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, o); const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (c) => Object.assign(v, c), onChange() {} }, () => {}, 'test');
    const scr = () => { const cv = new Canvas(1600, 520); p.draw(cv, '', {}); return cv.targets; }, find = (id) => scr().find((t) => t.id === id); return { v, p, find, press: () => { const t = find('toggle-Hidden'); assert(t, 'the switch'); t.act(); } };
}
const state = (cfg) => ({ config: cfg, rpm: 6200, gear: 'S4', shift: false, flash: true, mode: 'SPORT', torqueNm: 250, powerPS: 160, heading: 40, aux: { speedNow: 62, boost: 0.8, oil: 96, coolant: 92, gearbox: 81, outside: 18, torque: 250, power: 160, gLat: 0.3, gLong: -0.25, gforce: 0.39, compass: { deg: 40 }, economy: 9, music: R('music-draw').sample() } });
const pixels = (cfg, d) => Buffer.from(RL.placed(state(cfg), { x: 0, y: 0, w: 800, h: 352 }, d).length + ':' + RL.placed(state(cfg), { x: 0, y: 0, w: 800, h: 352 }, d).map((e) => e.key).join());
const whole = (cfg, d) => { const cv = new Canvas(400, RL.heightOf(RL.style(cfg, d))); cv.clear([0, 0, 0, 0]); RL.paint(cv, state(cfg), 1, 0, 0, T, d); return Buffer.from(cv.d); };

// every part of every layout: off, the display is without it; on, as it was
let n = 0;
for (const d of ['hud', 'cluster']) for (const st of ['own'].concat(RL.stylesFor(d))) {
    const design = st === 'own' ? 'own' : 'rl-' + st, o = make({ [d + 'Design']: design, [d + 'AuxConfig']: AUX, hudRlCalmSpeedHidden: false, hudRlCalmGaugeHidden: false }), { p, v } = o; if (p.config()[d + 'Design'] !== design) continue; p.tab = d === 'hud' ? 1 : 2; p.openLayout();
    const parts = p.layoutParts(); parts.forEach((x, i) => {
        if (p.isMark(x) || x.kind) return; p.selectLayoutPart(i, true); same(!!o.find('toggle-Hidden'), !x.uniform, d + ' ' + st + ' ' + x.key + ': its switch, the whole layout none'); if (x.uniform) return;
        const was = p.config(), shown = st === 'own' ? null : [pixels(was, d), whole(was, d)], drawn = st !== 'own' && RL.placed(state(was), { x: 0, y: 0, w: 800, h: 352 }, d).some((e) => e.key === x.key); o.press(); const off = p.config(); assert(!p.arrangeOn(off, x, null), d + ' ' + st + ' ' + x.key + ' off');
        if (shown && drawn) { assert(!RL.placed(state(off), { x: 0, y: 0, w: 800, h: 352 }, d).some((e) => e.key === x.key), x.key); assert(!pixels(off, d).equals(shown[0]) && !whole(off, d).equals(shown[1]), d + ' ' + st + ' ' + x.key + ': not drawn'); n++; }
        p.selectLayoutPart(i, true); o.press(); const on = p.config(); assert(p.arrangeOn(on, x, null)); if (shown) assert(pixels(on, d).equals(shown[0]) && whole(on, d).equals(shown[1]), d + ' ' + st + ' ' + x.key + ': as it was'); same(D.faceVisible(on, d), true);
    });
    // all of them off: nothing of the layout, and any one comes back alone
    if (design === 'rl-arnav' || st === 'own') continue; parts.forEach((x, i) => { if (x.uniform || p.isMark(x) || !p.arrangeOn(p.config(), x, null)) return; p.selectLayoutPart(i, true); o.press(); }); same(RL.placed(state(p.config()), { x: 0, y: 0, w: 800, h: 352 }, d).filter((e) => e.key !== 'RlMark').length, 0, st); same(D.faceVisible(p.config(), d), false, d + ' ' + st); o.find('toggle-dim');
    const back = parts.findIndex((x) => x.key === 'RlReadB'); if (back > 0) { p.selectLayoutPart(back, true); o.press(); same(RL.members(p.config(), d).concat(RL.elements(p.config(), d)).filter((e) => /^RlRead[A-D]$/.test(e.key) && !D.partHidden(p.config(), d, e.key)).map((e) => e.key).filter((k, i, l) => l.indexOf(k) === i), ['RlReadB'], d + ' ' + st + ': one readout alone'); }
}
assert(n > 100, 'drawn and switched: ' + n);

// the Calm clock on the HUD: our speed and the rpm bar off until switched on, no other layout's; the speed is asked for with it
{
    const o = make({ hudDesign: 'rl-calm', hudAuxConfig: AUX }), keys = () => RL.placed(state(o.p.config()), { x: 0, y: 0, w: 800, h: 352 }, 'hud').map((e) => e.key); same(keys().filter((k) => /Speed|Gauge/.test(k)), []); assert(keys().includes('RlClock'));
    same(RL.placed(state(P.settings({ hudDesign: 'rl-gg' })), { x: 0, y: 0, w: 800, h: 352 }, 'hud').some((e) => e.key === 'RlSpeed'), RL.elements(P.settings({ hudDesign: 'rl-gg' }), 'hud').some((e) => e.key === 'RlSpeed')); assert(RL.placed(state(P.settings({ hudDesign: 'rl-standard' })), { x: 0, y: 0, w: 800, h: 352 }, 'hud').some((e) => e.key === 'RlGauge'));
    if (RL.stylesFor('cluster').includes('calm')) assert(RL.placed(state(P.settings({ clusterDesign: 'rl-calm' })), { x: 0, y: 0, w: 800, h: 352 }, 'cluster').some((e) => e.key === 'RlSpeed'), 'the cluster as before');
    const F = 'de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2', quiet = Object.assign({}, o.v, { hudHeadway: 'off', hudCarAlerts: 'off', hudLaneLines: 'off' }), asks = (x) => demand(P.settings(Object.assign({}, quiet, x)), 'COMFORT').fields.has(F);
    if (!asks({})) assert(asks({ hudRlCalmSpeedHidden: false }), 'asked for'); assert(asks({ hudRlCalmSpeedHidden: false }));
}

// a drive mode's screen and a BC page saved before 1.7.80: off, whatever the common screen has; their own once switched on
{
    const SC = (layout) => ({ hudRlCalmSpeedHidden: false, hudModeSetup: JSON.stringify({ sport: { out: 'redline', screen: { design: 'rl-calm', layout } }, comfort: { out: 'redline' } }) }), at = (o) => P.screenSettings(P.settings(o), 'hud', 'SPORT');
    same(D.partHidden(at(SC({})), 'hud', 'RlSpeed'), true); same(D.partHidden(at(SC({ hudRlCalmSpeedHidden: false })), 'hud', 'RlSpeed'), false); same(D.partHidden(at(SC({ hudRlCalmSpeedHidden: false })), 'hud', 'RlGauge'), true);
    const o = make({ hudDesign: 'rl-calm', hudRlCalmSpeedHidden: false }); M.open(o.p, 'hud', 'mode-sport'); o.v.hudDesign = 'rl-calm'; o.v.hudRlCalmSpeedHidden = true; o.p.decoStep('place'); const i = o.p.layoutParts().findIndex((x) => x.key === 'RlGauge'); o.p.selectLayoutPart(i, true); o.press(); same(o.v.hudRlCalmGaugeHidden, false, 'switched on from the mode\'s own screen');
}

// the phone app: the same switches, for every layout; what it makes is read by the car
{
    const { Engine } = require('../../native/hud-message/web/engine'), S = require('../../native/hud-message/web/share'), e = new Engine(null, false); let m = 0;
    e.designs().forEach((x) => {
        const a = new Engine(null, false); a.setDesign(x.id); if (x.id === 'none') { same(a.faceParts(), []); return; } assert(a.faceParts().length, x.id);
        a.faceParts().forEach((c) => { const on = c.on, now = () => a.faceParts().find((y) => y.id === c.id); assert(a.canSwitch(c)); a.toggle(c.id, !on); same(now().on, !on, x.id + ' ' + c.key); const car = S.decode(S.encode(a.values(), false)).values; same(D.partHidden(P.settings(Object.assign({}, a.values(), car)), 'hud', c.key), on, x.id + ' ' + c.key + ': in the car too'); a.toggle(c.id, on); same(now().on, on, x.id + ' ' + c.key + ' back'); m++; });
    });
    assert(m > 80, String(m)); e.setDesign('calm'); same(e.faceParts().filter((c) => !c.on).map((c) => c.key), ['RlSpeed', 'RlGauge']); assert(!e.canSwitch(e.whole()) && !e.canSwitch(e.markPart()));
}
console.log('PASS: every part of every layout switched off and on, on the HUD, the cluster, in a mode\'s screen and in the phone app; the Calm clock without speed and rpm bar until switched on (' + n + ' drawn)');
