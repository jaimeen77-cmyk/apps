'use strict';
// 1.6.100 (the user: "find such problems", "fix it"): with many features on their first places lie on each other and the suggested
// arrangement moved only four of them. Now it places every one that stays on; one switched on for the first time takes a free place.
// Usage: node spread.test.js <built stage>
const assert = require('assert'), path = require('path'), R = (f) => require(path.join(path.resolve(process.argv[2]), 'source/javascript', f));
const D = R('display-config'), SP = R('spread'), S = R('small-hud'), RL = R('redline-hud'), { settings } = R('policy'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), spec = R('kit/app-spec.json');
const ON = [['hudHeadway', 'simple'], ['hudTrafficLight', 'on'], ['hudWeather', 'always'], ['hudTurnSignals', 'on'], ['hudTurnBlindSpot', 'on'], ['hudLaneLines', 'on'], ['hudDestHidden', false], ['hudMusic', 'on']];
const mode = (o) => JSON.stringify({ sport: { out: o }, comfort: { out: o }, eco: { out: o }, other: { out: 'comfort' } }), OFF = { hudHeadway: 'off', hudTrafficLight: 'off', hudWeather: 'off', hudAnimation: 'on' };
let n = 0, was = 0;
[false, true].forEach((small) => {
    D.setSmallHud(small); const V = D.HUD_VIEW;
    ['redline', 'stock'].forEach((out) => (out === 'stock' ? ['own'] : ['own'].concat(RL.stylesFor('hud', { hudAnimation: 'on' }).map((s) => 'rl-' + s))).forEach((design, d) => {
        for (let m = 1; m < 256; m++) {
            if (m !== 255 && m % 23 !== d * 5 % 23) continue; const raw = Object.assign({ hudDesign: design, hudModeSetup: mode(out) }, OFF); ON.forEach(([k, v], i) => { if (m >> i & 1) raw[k] = v; });
            const c = settings(raw), v = SP.all(c), a = settings(Object.assign({}, raw, v)), what = JSON.stringify([small, out, design, m]); n++; if (SP.overlapping(c).length) was++;
            Object.keys(v).forEach((k) => assert.strictEqual(a[k], v[k], what + k));   // kept as given
            assert.deepStrictEqual(SP.overlapping(a), [], what);
            SP.PARTS.forEach((o) => { if (a[o.scale] !== c[o.scale]) assert(a[o.scale] >= 60, what + o.key + a[o.scale]); }); assert(V.w);
        }
    }));
});
assert(n > 400 && was > n * 0.8, n + ' ' + was);
// few on: the arrangement as it was, moved off the car's own speed where it lay on it (1.6.107)
D.setSmallHud(false); { const c = settings(Object.assign({}, OFF, { hudDesign: 'rl-standard', hudHeadway: 'simple', hudWeather: 'always', hudModeSetup: mode('redline') })), on = (v) => SP.onStock(settings(Object.assign({}, c, v))); assert(on(S.arrange(c))); const v = SP.all(c); assert(!on(v)); assert(!SP.PARTS.slice(0, 3).some((o) => [].concat(o.name === 'weather' ? D.weatherRect(settings(Object.assign({}, c, v))) : o.name === 'headway' ? D.headwayRect(settings(Object.assign({}, c, v))) : []).some((r) => D.overlaps(r, D.ACC_AREA))), 'nor on its cruise control'); assert(v.hudHeadwayScale >= 100 && v.hudWeatherScale >= 100, 'not smaller for it'); const w = settings(Object.assign({}, OFF, { hudWeather: 'always', hudModeSetup: mode('stock') })); assert.deepStrictEqual(SP.all(w), S.arrange(w)); }
// the car's own speed and limit sign, measured on the user's photo of the grid: left of the middle, not on each other nor on its cruise control's lane
{ const a = SP.stockSpeed(), b = SP.stockSign(); assert(a.x + a.w < 400 && b.x + b.w < a.x && a.y >= D.ACC_AREA.y + D.ACC_AREA.h && D.ACC_AREA.x + D.ACC_AREA.w < 400); }
// both sides as far from the middle; one side switched off gives its room away and keeps its place with the other
{ const raw = Object.assign({}, OFF, { hudDesign: 'rl-standard', hudModeSetup: mode('redline') }); ON.forEach(([k, v]) => { raw[k] = v; }); const a = settings(Object.assign({}, raw, SP.all(settings(raw)))); [D.turnRect, D.blindRect].forEach((f) => { const l = f(a, 'left'), r = f(a, 'right'); assert.strictEqual(l.y, r.y); assert(Math.abs((400 - l.x - l.w) - (r.x - 400)) <= 2); }); }
// the settings screen: a feature switched on for the first time, one moved before, one only switched off and on again; the arrangement and Undo
const page = (o) => { const v = {}; spec.settings.forEach((x) => { v[x.key] = x.default; }); Object.assign(v, { hudAnimation: 'on', hudModeSetup: mode('redline'), hudDesign: 'rl-standard' }, OFF, o); const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, () => {}, 'test'); p.selectTab(0); p.open = 'place'; p.placeDisplay = 'hud'; p.openPlace(null); return { v, p }; };
const press = (x, key) => { const c = x.p.arrangeChips(x.p.config()).feat.find((q) => q.p.key === key); x.p.layoutKind = c.kind; x.p.layoutSelected = new Set([key]); x.p.layoutPart = c.i; x.p.arrangeSwitch(); };
{
    let x = page({ hudTrafficLight: 'on' }); assert(!SP.overlapping(x.p.config()).length); press(x, 'Music'); assert.strictEqual(x.v.hudMusic, 'on'); assert.deepStrictEqual(SP.overlapping(x.p.config()), [], 'music beside the light'); assert(x.v.hudMusicOffsetY || x.v.hudMusicOffsetX);
    const at = [x.v.hudMusicOffsetX, x.v.hudMusicOffsetY]; press(x, 'Music'); assert.strictEqual(x.v.hudMusic, 'off'); press(x, 'Music'); assert.deepStrictEqual([x.v.hudMusicOffsetX, x.v.hudMusicOffsetY], at);
    x = page({ hudTrafficLight: 'on', hudMusicOffsetX: 3 }); press(x, 'Music'); assert.strictEqual(x.v.hudMusicOffsetX, 3, 'moved by hand: stays');
    x = page({ hudTrafficLight: 'on', hudMusic: 'on' }); press(x, 'Music'); press(x, 'Music'); assert.strictEqual(x.v.hudMusicOffsetX || 0, 0, 'only off and on again: where it was');
    x = page({}); ON.forEach(([k, v]) => { x.v[k] = v; }); x.p.open = 'place'; x.p.layoutKind = null; const before = JSON.stringify(D.defaults && ON.map(([k]) => x.v[k])), r = JSON.stringify(SP.PARTS.map((o) => D.turnRect(x.p.config(), 'left'))); x.p.arrangeParts(); assert.deepStrictEqual(x.p.arrangeOverlaps(x.p.config()), []); x.p.arrangeParts(); assert.strictEqual(JSON.stringify(ON.map(([k]) => x.v[k])), before); assert.strictEqual(JSON.stringify(SP.PARTS.map((o) => D.turnRect(x.p.config(), 'left'))), r, 'undone');
}
D.setSmallHud(false); console.log('PASS: every feature that stays on apart from each other, on both HUDs and every design; one switched on takes a free place');
