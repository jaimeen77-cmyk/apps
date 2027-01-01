'use strict';
// 1.7.90 / phone app 1.61 (the user: some like the earlier drawings better): the layout picker's "Earlier look" button draws the
// designs of 1.7.57 and later as they were before, on the HUD and the cluster apart, for a drive mode's and a BC page's own screen apart.
const assert = require('assert'), path = require('path'), root = path.join(path.resolve(process.argv[2]), 'source/javascript'), same = assert.deepStrictEqual;
const R = (f) => require(path.join(root, f)), RL = R('redline-hud'), D = R('display-config'), P = R('policy'), HUD = R('hud-compose'), CL = R('draw'), LIT = R('lit'), DRAW = R('rl-hud-draw'), { Canvas } = R('kit/canvas'), { SettingsPage } = R('settings-ui'), BC = R('bc-follow'), PS = R('phone-screens'), schema = R('kit/app-spec.json').settings;
const M = require('./screens-menu'), RealDate = Date, T = 1798174800000; global.Date = class extends RealDate { constructor(...x) { super(...(x.length ? x : [T])); } static now() { return T; } };
const AUX = (mode, items) => JSON.stringify({ mode, items: items || ['boost', 'torque', 'oil', 'outside'] }), key = { hud: 'hudRlOldHidden', cluster: 'clusterRlOldHidden' };
const state = (cfg, o) => Object.assign({ renderRpm: true, now: T, config: cfg, rpm: 4600, gear: 'M3', shift: false, flash: false, mode: 'SPORT', torqueNm: 360, powerPS: 230, aux: { speedNow: 62, boost: 0.8, oil: 96, coolant: 92, outside: 18, gLat: 0.3, gLong: -0.25, gforce: 0.39, clock: '15:36', tyreTemp: { FL: 8, FR: 41, RL: 83 }, tyrePressure: { FL: 2.3, FR: 2.4, RL: 2.4 }, heading: { deg: 300 }, eco: { pedal: 82, kml: 13.8, avg: 11.6 } } }, o);
const cfgOf = (d, n, on, o) => P.settings(Object.assign({ hudAuxConfig: AUX('values'), clusterAuxConfig: AUX('values'), [d + 'Design']: n.startsWith('own') ? 'own' : 'rl-' + n, [d + 'AlertStyle']: n === 'own-circle' ? 'circle' : 'bar', [key[d]]: !on }, o));
const shot = (d, st) => Buffer.from((d === 'hud' ? HUD : CL).draw(st).d), cache = (d) => (d === 'hud' ? HUD : CL).createCache();

// off at first; each display its own
{ const c = P.settings({}); assert(!D.oldOn(c, 'hud') && !D.oldOn(c, 'cluster')); const h = P.settings({ hudRlOldHidden: false }); assert(D.oldOn(h, 'hud') && !D.oldOn(h, 'cluster')); }

// the designs that were drawn anew: another picture with it on, drawn without the newer look's pixels (lit.js); the others: the same one
const ANEW = { hud: ['own-bar', 'own-circle', 'standard', 'digital', 'arc', 'ramp', 'dial', 'logger', 'needle', 'rings', 'ribbon', 'hexagon', 'classic', 'compass', 'tyres', 'sporthud', 'gg', 'eco', 'fuel'], cluster: ['own-bar', 'own-circle', 'standard', 'digital', 'arc', 'ramp', 'dial', 'logger', 'needle', 'rings', 'ribbon', 'hexagon', 'sportdial', 'classic', 'tyres', 'compass'] };
for (const d of ['hud', 'cluster']) for (const n of ['own-bar', 'own-circle'].concat(RL.stylesFor(d))) {
    if (n === 'none') continue; const off = shot(d, state(cfgOf(d, n, false))); LIT.release(); const on = shot(d, state(cfgOf(d, n, true)));
    if (ANEW[d].includes(n)) { assert(!on.equals(off), d + ' ' + n + ': drawn as before'); same(LIT.size(), 0, d + ' ' + n + ': flat'); } else assert(on.equals(off), d + ' ' + n + ': unchanged');
}

// the display's cache over a drive gives what a new one gives, with the button pressed on the way
for (const d of ['hud', 'cluster']) for (const n of ANEW[d]) for (const mode of ['values', 'gauges']) {
    const kept = cache(d); [[900, {}], [3900, {}], [5200, {}], [6900, { shift: true, flash: true }], [6900, { shift: true }], [6900, { shift: true }, false], [2500, { gear: 'D10', mode: 'COMFORT' }], [2500, { gear: 'P', mode: 'ECO PRO' }]].forEach(([rpm, o, was]) => {
        const st = state(cfgOf(d, n, was !== false, { [d + 'AuxConfig']: AUX(mode, mode === 'gauges' ? ['boost', 'oil'] : null) }), Object.assign({ rpm }, o)), a = shot(d, Object.assign({}, st, { renderCache: kept })); assert(a.equals(shot(d, Object.assign({}, st, { renderCache: cache(d) }))), [d, n, mode, rpm, JSON.stringify(o)].join(' '));
    });
}

// each part inside its own box
const K = 2, odd = [{ rpm: 0, gear: 'P', mode: 'COMFORT' }, { rpm: 4650 }, { rpm: 6980, shift: true, flash: true, gear: 'M7' }];
for (const d of ['hud', 'cluster']) for (const n of ANEW[d].filter((x) => !x.startsWith('own'))) for (const mode of ['values', 'gauges']) for (const o of odd) {
    const v = state(cfgOf(d, n, true, { [d + 'AuxConfig']: AUX(mode, mode === 'gauges' ? ['boost', 'oil'] : null) }), o);
    RL.elements(v.config, d).forEach((e) => {
        const b = RL.bounds(v, e.id, d); if (!b || e.id === 'mark') return; const f = RL.frame(v, 0, d); same(f.old, true); f.only = e.id; const cv = new Canvas(440 * K, 200 * K); cv.clear([0, 0, 0, 0]); DRAW.drawLayer(DRAW.scaled(cv, K, 20 * K, 20 * K), f);
        let out = 0; for (let y = 0; y < cv.h; y++) for (let x = 0; x < cv.w; x++) if (cv.d[(y * cv.w + x) * 4 + 3] > 40) { const X = x / K - 20, Y = y / K - 20; if (X < b.x - 1 || X > b.x + b.w + 1 || Y < b.y - 1 || Y > b.y + b.h + 1) out++; }
        assert(out <= 2, [d, n, mode, e.id, JSON.stringify(o)].join(' ') + ': ' + out + ' pixels outside its box');
    });
}

// the picker: a button on both displays that says on or off and stays on the list, the controller's last stop
function make(o) {
    const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; }); Object.assign(v, o); const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (c) => Object.assign(v, c), onChange() {} }, () => {}, 'test');
    const shown = () => { const cv = new Canvas(1600, 520); p.draw(cv, '', {}); return cv; }; return { v, p, shown, tap: (id) => { const t = shown().targets.find((x) => x.id === id); assert(t, id); t.act(); } };
}
for (const d of ['hud', 'cluster']) for (const design of ['own', 'rl-needle', 'rl-music'].concat(d === 'hud' ? ['rl-none'] : ['rl-lanes'])) {
    const o = make({ [d + 'Design']: design }), { p, v } = o; p.tab = d === 'hud' ? 1 : 2; p.open = 'rlDesign'; p.choice = 0; const a = Buffer.from(o.shown().d), t = o.shown().targets, b = t.find((x) => x.id === 'rl-old');
    t.forEach((x) => { if (x !== b && !(x.x + x.w <= b.x || b.x + b.w <= x.x || x.y + x.h <= b.y || b.y + b.h <= x.y)) assert.fail(d + ' ' + design + ': over ' + x.id); });
    o.tap('rl-old'); same([v.hudRlOldHidden, v.clusterRlOldHidden], d === 'hud' ? [false, true] : [true, false]); same([p.open, v[d + 'Design']], ['rlDesign', design]); assert(!Buffer.from(o.shown().d).equals(a), 'the list in the earlier drawings'); p.choice = 0; p.move(-1); p.press(); same(v[key[d]], true, 'the last stop: off again'); p.choice = 0; assert(Buffer.from(o.shown().d).equals(a), 'the list as it was');
}

// a drive mode's own screen: its own; one saved before the button was there: off, whatever the common screen has
for (const d of ['hud', 'cluster']) {
    const at = (common, layout) => D.oldOn(P.screenSettings(P.settings({ [key[d]]: !common, [d + 'ModeSetup']: JSON.stringify({ sport: { out: 'redline', screen: { design: 'rl-needle', layout } }, comfort: { out: 'redline' } }) }), d, 'SPORT'), d);
    same([at(true, {}), at(false, { [key[d]]: false }), at(true, { [key[d]]: true }), at(false, {})], [false, true, false, false], d);
}
same(D.SWITCHES.hud.includes('hudRlOldHidden') && D.SWITCHES.cluster.includes('clusterRlOldHidden') && D.layoutKey('hudRlOldHidden') && D.layoutKey('clusterRlOldHidden'), true);
same(BC.keptOf({ get: (k) => (k === 'bcCommon' ? JSON.stringify({ hud: { hudDesign: 'own' } }) : undefined), schema }).hud.hudRlOldHidden, true, 'a common screen kept before: off');
same(PS.screenOf({ hudDesign: 'rl-needle', hudRlOldHidden: false }).layout.hudRlOldHidden, false, 'from the phone');
void M; global.Date = RealDate; console.log('PASS: the earlier look: off at first, every design drawn anew as it was before, its parts and cache, the button, modes and BC pages apart');
