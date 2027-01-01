'use strict';
// 1.6.99 (the user: "taken over from the phone in BC mode it comes as it was made, the features' settings too, and is kept and shown
// like that; the other BC pages have the features where they were"): a BC page's own features, laid over the settings only
// while the HUD shows that page; set up in the car; back to the common ones; kept through Sport and Comfort.
// Usage: node bc-features.test.js <built stage>
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const PS = R('phone-screens'), D = R('display-config'), P = R('policy'), BC = R('bc-follow'), BF = R('bc-features'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas');
const spec = JSON.parse(fs.readFileSync(path.join(root, 'kit/app-spec.json'), 'utf8')), schema = spec.settings;
const dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; }, KEYS = PS.keys(schema, P.DEFAULTS), FEAT = BF.keys(schema, P.DEFAULTS);
const screen = (o, small) => ({ id: 'a', name: '야간', small: !!small, savedAt: 1798174800000, values: Object.assign(PS.valuesOf(KEYS, () => undefined, dof), o) });
// what is a page's own: every switch and place of HUD arrangement, never the layout's or what fits the car
['hudHeadway', 'hudHeadwayOffsetX', 'hudWeather', 'hudTurnSignals', 'hudLaneLines', 'hudDoorAlert', 'hudTpms', 'linkTel', 'navColor'].forEach((k) => assert(FEAT.includes(k), k));
['hudDesign', 'hudAuxConfig', 'hudAlertStyle', 'hudOffsetX', 'hudRpmGaugeOffsetX', 'hudRlLayouts', 'musicLook', 'hudAccOffsetX', 'hudAccScale', 'hudMsg', 'hudModeSetup', 'clusterDesign'].forEach((k) => assert(!FEAT.includes(k), k));
{ const phone = screen({ hudWeather: 'off', hudHeadwayOffsetX: 44 }).values, own = BF.pack(phone, FEAT, dof, true); assert(JSON.stringify(own).length < 300, 'only what differs'); const back = BF.unpack(own, FEAT, dof); FEAT.forEach((k) => assert.deepStrictEqual(back[k], phone[k], k)); assert.strictEqual(BF.unpack({ v: { hudHeadwayOffsetX: 'x', engineProfile: 'm' } }, FEAT, dof).hudHeadwayOffsetX, dof('hudHeadwayOffsetX')); }

const M = require('./screens-menu');
// the settings page, BC mode and the background app's settings, wired as main.js and worker.js do
function car(o, phone) {
    const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach((k) => { if (v[k] === undefined) v[k] = D.defaults[k]; });
    Object.assign(v, { bcHmi: 'ID7', bcIndex: 2, hudModeSetup: JSON.stringify({ sport: { out: 'redline' }, comfort: { out: 'bc' }, eco: { out: 'stock' }, other: { out: 'comfort' } }) }, o);
    const L = [], settings = { schema, get: (k) => v[k], set: (k, x) => { v[k] = x; L.forEach((f) => f(k, x)); }, onChange: (f) => L.push(f) }, p = new SettingsPage(settings, () => {}, spec.version);
    const f = new BC.BcFollow({ settings, signals: { loadConfig: () => ({ fields: { IndicatorSteeringColumn: {} } }), watch: () => Promise.resolve({ shutdown() {} }) }, apply: (values, d) => { const r = Object.assign({}, values); delete r[d + 'Design']; p.setValues(Object.assign(values[d + 'Design'] ? p.designSwitch(values[d + 'Design'], d) : {}, r)); } });
    p.bcFollow = f; f.beforeLeave = (d) => { const e = p.bcEdit; if (!e || e.display !== d) return false; if (p.open === 'layout') { p.setPreview(false); p.placeDisplay = null; } p.bcSave(); return true; }; f.editing = (d) => (p.bcEdit && p.bcEdit.display === d ? p.bcEdit.snap || {} : null);
    const live = { phoneScreens: { on: true, list: phone ? [phone] : [] } }, pf = new BF.PageFeatures({ schema: () => schema, defaults: P.DEFAULTS, settings: P.settings }); let mode = 'COMFORT', texts = [];
    const drive = (m) => { mode = m; BC.setNow({ cluster: false, hud: m === 'COMFORT' }); };
    const draw = () => { const cv = new Canvas(1600, 520), t = cv.text; texts = []; cv.text = function (s, ...a) { texts.push(String(s)); return t.call(this, s, ...a); }; p.draw(cv, '', live); return p.layoutActions || []; };
    const tap = (id) => { const b = draw().find((x) => x.id === id); assert(b, 'button ' + id); b.act(); };
    const hud = () => { const raw = {}; Object.keys(P.DEFAULTS).forEach((k) => { raw[k] = v[k]; }); return pf.use(raw, P.settings(raw), mode).base; };
    drive('SPORT'); drive('COMFORT'); p.selectTab(1); return { v, p, f, pf, drive, draw, tap, hud, said: () => { draw(); return texts.join('|'); }, page: (n) => JSON.parse(v.bcHudPages).ID7[n], end: () => { f.stop(); BC.setNow({ cluster: false, hud: false }); } };
}
const common = { hudWeather: 'always', hudHeadway: 'simple', hudHeadwayOffsetX: 7, hudLaneLines: 'on', hudDoorAlert: 'on', hudTpms: 'on' };
const made = { hudDesign: 'rl-calm', hudRpmGaugeOffsetX: 22, hudWeather: 'off', hudHeadway: 'detail', hudHeadwayOffsetX: -40, hudHeadwayScale: 130, hudLaneLines: 'off', hudDoorAlert: 'off', linkTel: 'off' };
const sees = (c) => [c.hudWeather, c.hudHeadway, c.hudHeadwayOffsetX, c.hudHeadwayScale, c.hudLaneLines, c.hudDoorAlert, c.linkTel, c.hudTpms], MADE = ['off', 'detail', -40, 130, 'off', 'off', 'off', dof('hudTpms')], COMMON = ['always', 'simple', 7, 100, 'on', 'on', 'on', 'on'];

// taken over for the page shown: the HUD shows it as made; the settings, every other page and Sport have the common features
{
    const c = car(common, screen(made)); assert.deepStrictEqual(sees(c.hud()), COMMON); M.open(c.p, 'hud', 'page-trip'); c.tap('deco-phone'); assert(/기능까지/.test(c.said())); c.tap('phone-0');
    assert.strictEqual(c.hud().hudDesign, 'rl-calm'); assert.strictEqual(c.hud().hudRpmGaugeOffsetX, 22); assert.deepStrictEqual(sees(c.hud()), MADE, 'as made on the phone'); assert.strictEqual(c.pf.on, true);
    assert.deepStrictEqual(sees(P.settings(c.v)), COMMON, 'nothing written over the common ones');
    c.f.press(); assert.strictEqual(c.f.current(), 'torque'); assert.deepStrictEqual(sees(c.hud()), COMMON, 'the next page'); assert.strictEqual(c.pf.on, false); for (let i = 0; i < 5; i++) c.f.press(); assert.deepStrictEqual(sees(c.hud()), MADE, 'round again');
    c.drive('SPORT'); assert.deepStrictEqual(sees(c.hud()), COMMON, 'Sport'); assert.notStrictEqual(c.hud().hudDesign, 'rl-calm'); assert(c.page('trip').features, 'kept as BC mode ends'); c.drive('COMFORT'); assert.deepStrictEqual(sees(c.hud()), MADE); assert.strictEqual(c.hud().hudDesign, 'rl-calm');
    // the same config while nothing changes
    { const raw = {}; Object.keys(P.DEFAULTS).forEach((k) => { raw[k] = c.v[k]; }); const base = P.settings(raw); assert.strictEqual(c.pf.use(raw, base, 'COMFORT').base, c.pf.use(raw, base, 'COMFORT').base); assert.strictEqual(c.pf.use(raw, base, null).base, c.pf.use(raw, base, 'COMFORT').base, 'the mode not heard for a moment'); }
    // a common feature changed meanwhile: this page not, the others yes; said on HUD arrangement
    c.v.hudWeather = 'rain'; assert.strictEqual(c.hud().hudWeather, 'off'); c.v.hudWeather = 'always'; assert(/기능을 따로 씁니다/.test(R('strings').tr(c.p.bcNote('hud')))); c.f.press(); assert(!/따로/.test(R('strings').tr(c.p.bcNote('hud')))); c.f.here('trip');
    // Undo
    c.tap('phone-undo'); assert.strictEqual(c.v.bcHudPages || '', ''); assert.deepStrictEqual(sees(c.hud()), COMMON); c.tap('phone-0'); c.p.phoneClose(); assert.strictEqual(c.p.open, 'deco');
    // set up in the car: that page's features in its last step, on / off and moved; the common ones back afterwards
    assert(/받은 화면 "야간"/.test(c.said())); M.step(c.p, 'place'); assert.deepStrictEqual(sees(P.settings(c.v)), MADE); assert.deepStrictEqual(sees(c.hud()), MADE);
    const chip = (name) => { const b = c.draw().find((x) => x.label === name); assert(b, name); b.act(); }, T = (s) => R('strings').tr(s); assert(!/공통 설정이라/.test(c.said()));
    chip(T('Weather')); c.tap('toggle-Hidden'); assert.notStrictEqual(c.v.hudWeather, 'off'); { const x = c.v.hudWeatherOffsetX; c.tap('right'); assert(c.v.hudWeatherOffsetX > x); }
    // (1.7.88, the user) the stock ACC area's place and size are the car's: not moved or sized from a page or a drive mode, nor kept in it
    const pickAcc = () => { c.p.layoutKind = 'features'; const i = R('arrange-boxes').FEATURE_PARTS.findIndex((q) => q.kind === 'acc'); c.p.layoutPart = i; c.p.layoutSelected = new Set([R('arrange-boxes').FEATURE_PARTS[i].key]); };
    const accIs = () => [c.v.hudAccOffsetX, c.v.hudAccOffsetY, c.v.hudAccScale], accNow = accIs(); pickAcc(); c.tap('right'); assert.deepStrictEqual(accIs(), accNow, 'not moved on a BC page'); assert(!c.draw().some((x) => x.id === 'size-plus0'), 'no size'); pickAcc();
    const moved = c.v.hudWeatherOffsetX; c.p.bcDone(); assert.deepStrictEqual(sees(P.settings(c.v)), COMMON, 'the common ones back'); assert.strictEqual(c.v.hudWeatherOffsetX, dof('hudWeatherOffsetX')); assert.strictEqual(c.v.bcEditBefore, '');
    assert.deepStrictEqual(accIs(), accNow, 'kept for every screen'); assert(!/hudAcc/.test(c.v.bcHudPages), 'not in the page');
    for (const page of ['page-trip', 'mode-sport']) {
        const was = [c.v.bcHudPages, c.v.hudModeSetup]; M.step(c.p, 'place', 'hud', page); pickAcc(); c.tap('right'); c.tap('down'); c.p.bcDone();
        assert.deepStrictEqual(accIs(), accNow, page); assert.deepStrictEqual([c.v.bcHudPages, c.v.hudModeSetup], was, page + ': its own setup as it was');
    }
    assert.notStrictEqual(c.hud().hudWeather, 'off'); assert.strictEqual(c.hud().hudWeatherOffsetX, moved); assert.strictEqual(c.hud().hudHeadwayOffsetX, -40); assert.strictEqual(c.hud().hudDesign, 'rl-calm');
    // cancelled; and Sport in the middle of it
    const text = c.v.bcHudPages; M.step(c.p, 'place', 'hud', 'page-trip'); c.v.hudHeadway = 'off'; c.p.bcCancel(); assert.strictEqual(c.v.bcHudPages, text); assert.deepStrictEqual(sees(P.settings(c.v)), COMMON);
    M.step(c.p, 'place'); c.v.hudHeadway = 'off'; c.drive('SPORT'); assert.deepStrictEqual(sees(P.settings(c.v)), COMMON, 'Sport in the middle'); c.drive('COMFORT'); assert.strictEqual(c.hud().hudHeadway, 'off');
    // stopped in the middle: the common ones at the next start
    M.step(c.p, 'place', 'hud', 'page-trip'); assert.strictEqual(c.v.hudWeatherOffsetX, moved); BC.recover({ schema, get: (k) => c.v[k], set: (k, x) => { c.v[k] = x; } }); assert.deepStrictEqual(sees(P.settings(c.v)), COMMON); assert.strictEqual(c.v.hudWeatherOffsetX, dof('hudWeatherOffsetX')); c.p.bcEdit = null;
    // (1.7.4) another page's setup starts with the common ones and keeps them
    M.step(c.p, 'place', 'hud', 'page-gmeter'); assert.deepStrictEqual(sees(P.settings(c.v)), COMMON); c.p.bcDone(); assert(!c.page('gmeter'), 'nothing changed: nothing kept'); M.step(c.p, 'place'); c.v.hudOffsetX = 5; c.p.bcDone(); assert.deepStrictEqual(sees(P.settings(BF.unpack(c.page('gmeter').features, FEAT, dof))), COMMON);
    c.end();
}
// a page not shown now, taken over: the HUD stays, the page has it when BC comes there
{ const c = car(common, screen(made)); M.open(c.p, 'hud', 'page-media'); c.tap('deco-phone'); c.tap('phone-0'); assert.deepStrictEqual(sees(c.hud()), COMMON); c.f.here('media'); assert.deepStrictEqual(sees(c.hud()), MADE); c.end(); }
// made for the other HUD size: what is on, with the common places and sizes
{ const c = car(common, screen(made, true)); M.open(c.p, 'hud', 'page-trip'); c.tap('deco-phone'); c.tap('phone-0'); const h = c.hud(); assert.deepStrictEqual([h.hudWeather, h.hudHeadway, h.hudHeadwayOffsetX, h.hudHeadwayScale], ['off', 'detail', 7, 100]); c.end(); }
// (1.7.88, the user) a BC page follows the common screen, also as it changes later, until something is changed on it
{
    const c = car(Object.assign({ hudDesign: 'rl-arc', bcIndex: 0 }, common)), shows = () => [c.hud().hudDesign, ...sees(c.hud())], T = (s) => R('strings').tr(s);
    const round = () => { for (let i = 0; i < 6; i++) c.f.press(); }, state = (p) => c.p.pageState({ d: 'hud', kind: 'bc', hmi: 'ID7', page: p })[0], homeCommon = (f) => { M.step(c.p, 'place', 'hud', 'mode-common'); f(); c.p.bcDone(); c.p.decoLeave(); };
    round(); assert.notStrictEqual(c.hud().hudDesign, 'rl-arc', 'page 1, No change: what was there before'); assert.strictEqual(state('none'), T('No change'));
    M.open(c.p, 'hud', 'page-none'); c.tap('kind-common'); assert.deepStrictEqual(shows(), ['rl-arc', ...COMMON], 'at once'); assert.strictEqual(state('none'), T('Same as common')); assert(c.said().includes(T('The same as the common screen'))); assert(!c.draw().some((b) => /deco-feat/.test(b.id)), 'no copying'); c.p.decoLeave();
    c.f.press(); assert.strictEqual(c.hud().hudDesign, 'rl-needle', 'page 2 as it was'); for (let i = 0; i < 5; i++) c.f.press(); assert.deepStrictEqual(shows(), ['rl-arc', ...COMMON], 'round again');
    // the common screen changed while the page shows, and while another one does
    homeCommon(() => { c.v.hudOffsetX = 10; c.v.hudWeather = 'off'; }); assert.strictEqual(c.hud().hudOffsetX, 10); assert.strictEqual(c.hud().hudWeather, 'off'); c.f.press(); const two = c.hud().hudOffsetX;
    homeCommon(() => { c.v.hudOffsetX = 20; c.v.hudWeather = 'always'; }); assert.strictEqual(c.hud().hudOffsetX, two, 'page 2 stays'); for (let i = 0; i < 5; i++) c.f.press(); assert.strictEqual(c.hud().hudOffsetX, 20);
    // out of BC mode and back
    c.drive('SPORT'); assert.strictEqual(c.hud().hudDesign, 'rl-arc'); assert.strictEqual(c.page('none').kind, 'common', 'still following'); c.drive('COMFORT'); assert.deepStrictEqual(shows(), ['rl-arc', ...COMMON]);
    // opened and nothing changed: it follows; one thing changed: its own from then on
    M.step(c.p, 'place', 'hud', 'page-none'); c.p.bcDone(); assert.strictEqual(c.page('none').kind, 'common'); M.step(c.p, 'place'); assert.deepStrictEqual(sees(P.settings(c.v)), COMMON); c.v.hudWeather = 'off'; c.p.bcCancel(); assert.strictEqual(c.page('none').kind, 'common', 'Back');
    M.step(c.p, 'place'); c.v.hudWeather = 'off'; c.p.bcDone(); assert.strictEqual(c.page('none').kind, 'redline'); assert.strictEqual(state('none'), T('Own screen')); assert.strictEqual(c.v.hudWeather, 'always', 'the common one stays'); assert.strictEqual(c.hud().hudWeather, 'off');
    c.p.decoLeave(); homeCommon(() => { c.v.hudHeadway = 'detail'; c.v.hudOffsetX = 30; }); assert.strictEqual(c.hud().hudHeadway, 'simple', 'no longer following'); assert.strictEqual(c.hud().hudOffsetX, 20);
    // followed again, and its own screen kept beside
    M.open(c.p, 'hud', 'page-none'); c.tap('kind-common'); assert.deepStrictEqual([c.hud().hudWeather, c.hud().hudHeadway, c.hud().hudOffsetX], ['always', 'detail', 30]); c.tap('kind-redline'); assert.deepStrictEqual([c.hud().hudWeather, c.hud().hudHeadway, c.hud().hudOffsetX], ['off', 'simple', 20]); c.p.decoLeave();
    // the dots of what differs from the common screen, and what they mean: not on a page that follows
    M.open(c.p, 'hud', 'page-none'); assert(c.said().includes(T('Different from all modes common'))); c.tap('kind-common'); assert(!c.said().includes(T('Different from all modes common'))); c.tap('kind-redline'); c.p.decoLeave();
    // a page never set up: followed and back, the app's first screen again
    M.open(c.p, 'hud', 'page-trip'); const first = c.p.pageState(c.p.deco)[0]; c.tap('kind-common'); assert.strictEqual(state('trip'), T('Same as common')); c.tap('kind-redline'); assert.strictEqual(state('trip'), first); assert.strictEqual(first, T('First screen')); c.p.decoLeave();
    // a page with nothing on it made its own: the common screen as it is now, with its features
    M.open(c.p, 'hud', 'page-none'); c.p.pageSet(c.p.deco, () => null); c.tap('kind-redline'); assert(c.page('none').design && c.page('none').features); c.v.hudHeadway = 'off'; c.f.here('none'); assert.strictEqual(c.hud().hudDesign, 'rl-arc'); assert.strictEqual(c.hud().hudHeadway, 'detail');
    c.end();
}
// a screen from the phone taken over on a page that follows: back to before, it follows again
{ const c = car(common, screen(made)); M.open(c.p, 'hud', 'page-trip'); c.tap('kind-common'); assert(!c.draw().some((b) => b.id === 'deco-before')); c.tap('deco-phone'); c.tap('phone-0'); c.p.phoneClose(); assert.deepStrictEqual(sees(c.hud()), MADE); c.tap('deco-before'); c.tap('deco-before'); assert.strictEqual(c.page('trip').kind, 'common'); assert.deepStrictEqual(sees(c.hud()), COMMON); c.end(); }
// No change: the common features
{ const c = car(common, screen(made)); M.open(c.p, 'hud', 'page-trip'); c.tap('deco-phone'); c.tap('phone-0'); c.p.phoneClose(); c.tap('kind-keep'); assert.deepStrictEqual(sees(c.hud()), COMMON); c.end(); }
// every page of both head units with one: a setup file still carries them
{ const c = car(common, screen(made)), all = { ID7: {}, ID8: {} }, e = JSON.parse(c.p.phoneChanges(screen(made), { kind: 'bc', hmi: 'ID7', page: 'trip' }).bcHudPages).ID7.trip; ['ID7', 'ID8'].forEach((h) => BC.PAGES[h].forEach((q) => { all[h][q[0]] = e; })); const text = JSON.stringify(all), ST = R('setup-transfer'), list = ST.keys(schema, P.DEFAULTS); console.log('all pages: ' + text.length + ' characters');
  const f = ST.parse(JSON.stringify(ST.pack(list, (k) => (k === 'bcHudPages' ? text : undefined), dof, '1', 0)), list, dof); assert.strictEqual(f.values.bcHudPages, text); c.end(); }
// (1.7.4, the user: "Sport set up with every feature off has them off; some on and Comfort set up and saved has those on; the BC
// pages the same, each as it was when saved"; 1.7.26: so is a mode, one never set up follows the common screen)
{
    const ALL = { sport: { out: 'redline' }, comfort: { out: 'redline' }, eco: { out: 'redline' }, other: { out: 'bc' } }, OFF = { hudWeather: 'off', hudHeadway: 'off', hudLaneLines: 'off', hudDoorAlert: 'off', hudTpms: 'off', linkTel: 'off', hudCarAlerts: 'off' }, SOME = { hudWeather: 'always', hudHeadway: 'simple' }, on = (h) => Object.keys(OFF).filter((k) => h[k] !== 'off').sort();
    const c = car(Object.assign({ hudModeSetup: JSON.stringify(ALL) }, OFF, SOME)), set = (o) => Object.assign(c.v, o), at = (m) => { c.drive(m); BC.setNow({ cluster: false, hud: m === 'ADAPTIVE' }); return P.screenSettings(c.hud(), 'hud', m); }, own = (g) => JSON.parse(c.v.hudModeSetup)[g].screen;
    const setup = (what, o, design) => { if (design) { M.step(c.p, 'design', 'hud', what); c.p.setValues(c.p.designSwitch(design, 'hud')); c.p.bcSave(); } M.step(c.p, 'place', 'hud', what); set(o); c.p.bcDone(); assert.strictEqual(c.p.open, 'deco'); };
    const two = ['hudHeadway', 'hudWeather'];
    setup('mode-sport', OFF, 'rl-calm'); setup('mode-comfort', { hudTpms: 'on' }); assert(own('comfort').features && own('sport').features, 'whole'); const base = c.v.hudDesign, old = c.v.hudModeSetup;
    assert.deepStrictEqual([on(at('SPORT')), at('SPORT').hudDesign], [[], 'rl-calm']); assert.deepStrictEqual([on(at('COMFORT')), at('COMFORT').hudDesign], [two.concat('hudTpms').sort(), c.v.hudDesign]);
    set({ hudDoorAlert: 'on', hudHeadway: 'off', hudDesign: 'rl-gg' }); assert.deepStrictEqual(on(at('ECO_PRO')), ['hudDoorAlert', 'hudWeather'], 'a mode without its own: the common ones'); assert.deepStrictEqual(on(at('COMFORT')), two.concat('hudTpms').sort(), 'its own stay, nothing follows'); assert.strictEqual(at('COMFORT').hudDesign, base);
    assert.deepStrictEqual([on(at('SPORT')), at('SPORT').hudDesign], [[], 'rl-calm'], 'every feature stays off');
    // BC pages, one after the other: each whole, as it was saved
    at('SPORT'); set(OFF); setup('page-none', { hudRpmGaugeOffsetX: 7 }); set({ hudTpms: 'on' }); setup('page-efficiency', { hudRpmGaugeOffsetX: 7 }); set({ hudTpms: 'off', hudLaneLines: 'on' }); at('ADAPTIVE'); c.f.here('none'); assert.deepStrictEqual(on(at('ADAPTIVE')), []); c.f.press(); assert.deepStrictEqual(on(at('ADAPTIVE')), ['hudTpms']); c.f.press(); assert.deepStrictEqual(on(at('ADAPTIVE')), ['hudLaneLines'], 'a page never saved: the common ones');
    for (let i = 0; i < 12; i++) { assert.deepStrictEqual(on(at('SPORT')), []); assert.deepStrictEqual(on(at('ADAPTIVE')), [[], ['hudTpms'], ['hudLaneLines'], ['hudLaneLines'], ['hudLaneLines'], ['hudLaneLines']][Number(c.v.bcIndex)]); c.f.press(); assert.deepStrictEqual(on(at('COMFORT')), two.concat('hudTpms').sort()); }
    assert.deepStrictEqual(on(P.settings(c.v)), ['hudLaneLines'], 'the common ones are never written over'); assert.strictEqual(c.v.hudModeSetup, old);
    // edited again: what it shows comes up, one switched on there is that mode's alone; Back changes nothing
    const weather = 'part' + R('arrange-boxes').FEATURE_PARTS.findIndex((q) => q.key === 'Weather');
    at('SPORT'); M.step(c.p, 'place', 'hud', 'mode-sport'); assert.deepStrictEqual(on(P.settings(c.v)), []); c.tap(weather); c.tap('toggle-Hidden'); c.p.back(); assert.strictEqual(c.v.hudModeSetup, old); assert.deepStrictEqual(on(P.settings(c.v)), ['hudLaneLines']);
    M.step(c.p, 'place'); c.tap(weather); c.tap('toggle-Hidden'); c.p.bcDone(); assert.deepStrictEqual(on(at('SPORT')), ['hudWeather']); assert.deepStrictEqual(on(at('COMFORT')), two.concat('hudTpms').sort());
    // the app stopped in the middle of a mode's setup
    set(OFF); M.step(c.p, 'place', 'hud', 'mode-comfort'); assert.deepStrictEqual(on(P.settings(c.v)), two.concat('hudTpms').sort()); BC.recover({ schema, get: (k) => c.v[k], set: (k, x) => { c.v[k] = x; } }); assert.deepStrictEqual(on(P.settings(c.v)), []); c.p.bcEdit = null;
    // a favorite registered in a mode: what the HUD shows there; said where the common ones are set
    c.p.liveState = { outputs: { hud: { mode: 'COMFORT', requested: true, targetState: 'shown' } }, pageFeatures: true }; assert.deepStrictEqual(on(P.settings(c.p.favNowValues())), two.concat('hudTpms').sort()); assert(/HUD 표시 설정/.test(R('strings').tr(c.p.bcNote('hud'))));
    // follow the common screen: pressed twice
    M.open(c.p, 'hud', 'mode-comfort'); c.tap('deco-follow'); assert(own('comfort')); c.tap('deco-follow'); assert(!own('comfort')); assert.deepStrictEqual(on(at('COMFORT')), []); set(SOME); assert.deepStrictEqual(on(at('COMFORT')), two); c.end();
}
// a mode's own screen saved before 1.7.4 shows the common features as before; the same settings while nothing changes, Sport and Comfort by turns too
{
    const old = { design: 'rl-calm', layout: {} }, c = car(Object.assign({}, common, { hudModeSetup: JSON.stringify({ sport: { out: 'redline', screen: old }, comfort: { out: 'redline', screen: Object.assign({ features: { v: { hudWeather: 'off' } } }, old) }, eco: { out: 'stock' }, other: { out: 'comfort' } }) }));
    c.drive('SPORT'); assert.deepStrictEqual(sees(c.hud()), COMMON); const raw = {}; Object.keys(P.DEFAULTS).forEach((k) => { raw[k] = c.v[k]; }); const base = P.settings(raw), a = c.pf.use(raw, base, 'COMFORT').base; assert.strictEqual(a.hudWeather, 'off'); assert.strictEqual(c.pf.use(raw, base, 'SPORT').base, base); assert.strictEqual(c.pf.use(raw, base, 'COMFORT').base, a); assert.strictEqual(c.pf.use(raw, base, 'ADAPTIVE').base, a, 'as Comfort'); c.end();
}
// from the phone into a drive mode: with its features, the other modes as they were
{ const c = car(Object.assign({}, common, { hudModeSetup: JSON.stringify({ sport: { out: 'redline' }, comfort: { out: 'redline' }, eco: { out: 'stock' }, other: { out: 'comfort' } }) }), screen(made)); M.open(c.p, 'hud', 'mode-sport'); c.tap('deco-phone'); assert(/기능까지/.test(c.said())); c.tap('phone-0'); c.drive('SPORT'); assert.deepStrictEqual(sees(c.hud()), MADE); c.drive('ECO_PRO'); assert.deepStrictEqual(sees(c.hud()), COMMON); c.end(); }
// 1.7.11: the turn after next and the rerouting notice are among a page's settings; a page saved before follows the common ones, not their default
{ const BF = R('bc-features'), l = ['navThen', 'navReroute', 'hudWeather'], d = (k) => P.DEFAULTS[k], old = BF.unpack({ v: { hudWeather: 'always' }, left: [] }, l, d), now = BF.unpack(BF.pack({ navThen: 'off', navReroute: 'on', hudWeather: 'always' }, l, d, true, []), l, d); assert.deepStrictEqual(old, { hudWeather: 'always' }); assert.deepStrictEqual(now, { navThen: 'off', navReroute: 'on', hudWeather: 'always' }); }
console.log('PASS: a BC page with its own features: shown as made, only there; set up in the car; every page and drive mode with the features it was saved with; back to the common ones'); process.exit(0);
