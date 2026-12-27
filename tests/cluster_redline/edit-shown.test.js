'use strict';
// (1.7.21, the user's report: "the whole layout is taken and made smaller, and is large again once it is not selected any more")
// While a screen is being set up the HUD shows what is set, with a part selected and with none, whatever the drive mode now has of
// its own: differences from the common screen, a screen kept whole, a favourite, a BC page. Read as the background app reads it.
// Usage: node edit-shown.test.js <built cluster_redline stage>
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), spec = R('kit/app-spec.json'), D = R('display-config'), { settings, screenSettings, DEFAULTS } = R('policy'), MF = R('mode-fav'), BF = R('bc-features'), presence = R('preview-presence'), M = require('./screens-menu');
// worker.js's own lines, read from it, so that the test cannot drift from the app
const worker = fs.readFileSync(path.join(root, 'worker.js'), 'utf8'), line = (re) => { const m = re.exec(worker); assert(m, 'worker.js: ' + re); return m[1]; };
const KEYS = new Function('DEFAULTS', 'return ' + line(/const SETTING_KEYS = (.*?);let lastRaw/))(DEFAULTS), MARK = line(/(\{ const d = editedDisplay\(.*?same = false; \}) if \(smallSeen/), USE = line(/if \(baseConfig\) \{ (const ed = .*?, controller\.policy\.mode\);) if \(c !== config\)/);
function make(v0) {
    const v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { hudDesign: 'rl-standard', appEnabled: true, sportHudOutput: 'redline', allHudOutput: 'redline' }, v0);
    const get = (k) => v[k], p = new SettingsPage({ schema: spec.settings, get, set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, 't');
    const o = { settings, schema: () => spec.settings, defaults: DEFAULTS, get }, editing = new MF.Editing(o), pageFeatures = new BF.PageFeatures(o), modeFav = new MF.ModeFav(o); let lastRaw = null, baseConfig = null;
    // the HUD's settings now
    const hud = (mode) => {
        const raw = {}; let same = !!lastRaw; KEYS.forEach((k) => { raw[k] = v[k]; if (same && lastRaw[k] !== v[k]) same = false; });
        same = new Function('raw', 'same', 'lastRaw', 'editedDisplay', 'ctx', MARK + ' return same;')(raw, same, lastRaw, MF.editedDisplay, { settings: { get } });
        if (!same) { lastRaw = raw; baseConfig = settings(raw); }
        const run = new Function('editing', 'pageFeatures', 'modeFav', 'lastRaw', 'baseConfig', 'controller', USE + ' return c;'), c = run(editing, pageFeatures, modeFav, lastRaw, baseConfig, { policy: { mode } });
        assert.strictEqual(run(editing, pageFeatures, modeFav, lastRaw, baseConfig, { policy: { mode } }), c, 'nothing changed: the same settings, no work each frame');
        const out = D.modeEntry(c, 'hud', mode).out; return D.layoutPreview(c) || out === 'bc' ? c : out === 'stock' ? null : screenSettings(c, 'hud', mode);
    };
    const tap = (id) => { const l = p.draw(new Canvas(1600, 520), '', {}).targets, t = l.find((x) => x.id === id); assert(t, 'no ' + id); (t.act || t.run)(); };
    return { v, p, hud, tap, size: (mode) => { const c = hud(mode); return c && c.hudRpmGaugeWidthScale; } };
}
const at = (g, e) => JSON.stringify(Object.assign({ sport: { out: 'redline' }, comfort: { out: 'redline' }, eco: { out: 'redline' }, other: { out: 'comfort' } }, { [g]: e }));
const whole = { design: 'rl-standard', layout: { hudRpmGaugeWidthScale: 120, hudRpmGaugeHeightScale: 120 } }, over = { at: 'rl-standard', v: { hudRpmGaugeWidthScale: 120, hudRpmGaugeHeightScale: 120 } };
const fav = JSON.stringify({ version: 1, savedAt: 1, values: { hudDesign: 'rl-standard', sportHudOutput: 'redline', allHudOutput: 'redline', hudRpmGaugeWidthScale: 120, hudRpmGaugeHeightScale: 120 } });
const HAS = { 'the common screen': [null, 100], 'its differences': [{ out: 'redline', over }, 120], 'a whole screen': [{ out: 'redline', screen: whole }, 120], 'a screen with its features': [{ out: 'redline', screen: Object.assign({ features: { v: {}, set: 2, left: [] } }, whole) }, 120], 'a favourite': [{ out: 'fav1' }, 120] };
let n = 0;
for (const what in HAS) for (const target of ['mode-common', 'mode-comfort', 'mode-sport', 'page-trip']) {
    const [e, own] = HAS[what]; if (target === 'mode-comfort' && what === 'a favourite') continue;   // a mode set to a favourite has no screen to set up
    const o = make({ favorite1: fav, hudModeSetup: e ? at('comfort', e) : '' }), name = what + ', ' + target; assert.strictEqual(o.size('COMFORT'), own, name + ': as driven');
    M.open(o.p, 'hud', target); M.step(o.p, 'place', 'hud'); const start = o.v.hudRpmGaugeWidthScale;
    assert.strictEqual(o.size('COMFORT'), start, name + ': the screen being set up shows from the start'); o.tap('partL0'); for (let i = 0; i < 4; i++) o.tap('size-minus0');
    assert.strictEqual(o.size('COMFORT'), start - 20, name + ': selected'); o.tap('partL0'); assert.strictEqual(o.p.layoutSelected.size, 0); assert.strictEqual(o.size('COMFORT'), start - 20, name + ': not selected any more, the same size');
    // the settings screen covered or left: the mode's own screen again
    presence.touch(Date.now() - 60000); assert.strictEqual(what === 'a favourite' ? o.size('COMFORT') : own, own, name); presence.reset();
    o.tap('done'); assert.strictEqual(o.size('COMFORT'), target === 'mode-comfort' ? start - 20 : target === 'mode-common' && !e ? 80 : own, name + ': done, each mode has its own'); n++;
}
// (the user, a moment later: "moved and made smaller it changes in the arrange screen, the real place does not") Basic settings, HUD position /
// size, HUD arrangement: it sets up the screen the HUD shows now, moved and sized for good
for (const what in HAS) {
    const [e, own] = HAS[what], o = make({ favorite1: fav, hudModeSetup: e ? at('comfort', e) : '' }), live = { outputs: { hud: { mode: 'COMFORT' } } }, texts = [];
    const cv = () => { const c = new Canvas(1600, 520), t = c.text.bind(c); texts.length = 0; c.text = (x, ...a) => { texts.push(String(x)); return t(x, ...a); }; return c; }, tap = (id) => { const l = o.p.draw(cv(), '', live).targets, t = l.find((x) => x.id === id); assert(t, 'no ' + id); (t.act || t.run)(); };
    o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.p.draw(cv(), '', live); const mine = !!e && what !== 'a favourite';
    assert.strictEqual(texts.some((t) => /지금 HUD에 나오는 화면|the screen on the HUD now/.test(t)), mine, what); assert.strictEqual(texts.some((t) => /즐겨찾기 1번|favorite 1/.test(t)), what === 'a favourite', what);
    tap('place-layout'); assert.strictEqual(o.p.open, 'layout'); assert.strictEqual(o.size('COMFORT'), own, what); tap('partL0'); for (let i = 0; i < 4; i++) tap('size-minus0'); tap('left'); tap('left'); tap('partL0'); tap('done');
    const c = o.hud('COMFORT'); assert.deepStrictEqual([c.hudRpmGaugeWidthScale, c.hudRpmGaugeOffsetX], what === 'a favourite' ? [120, 0] : [own - 20, -20], what + ': on the HUD as set, after Done too');
    if (mine) { assert.deepStrictEqual([o.size('SPORT'), o.hud('SPORT').hudRpmGaugeOffsetX], [100, 0], 'the other modes as they were'); assert.strictEqual(o.p.open, 'deco', 'in that mode\'s menu'); }
}
// the stock display stays the car's own while nothing is selected (1.7.14)
{ const o = make({ hudModeSetup: at('comfort', { out: 'stock' }) }); M.open(o.p, 'hud', 'mode-common'); M.step(o.p, 'place', 'hud'); assert.strictEqual(o.hud('COMFORT'), null); o.tap('partL0'); assert(o.hud('COMFORT')); o.tap('partL0'); assert.strictEqual(o.hud('COMFORT'), null); }
console.log('PASS: a screen being set up is what the HUD shows, selected or not: ' + n + ' cases (the mode\'s differences, whole screens, favourites, BC pages); the mode\'s own once done; the stock display stays');
