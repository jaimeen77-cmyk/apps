'use strict';
// 1.7.10, phone app 1.27 (the user: "KakaoTalk, texts and calls among the features, working like the others, not only in a
// favourite"): each is a feature by itself in the car's arrangement and in the phone app, kept as every other one: the common
// screen, what a drive mode has different, a BC page, a favourite, a screen taken from the phone. One place for the three.
// Usage: node phone-kinds.test.js <built stage>
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const AB = R('arrange-boxes'), D = R('display-config'), P = R('policy'), PS = R('phone-screens'), { PageFeatures } = R('bc-features'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), { tr } = R('strings'), schema = R('kit/app-spec.json').settings, M = require('./screens-menu');
const { Engine } = require('../../native/hud-message/web/engine'), O = require('../../native/hud-message/web/options');
const L = ['linkKakao', 'linkSms', 'linkTel'], of = (c) => L.map((k) => c[k]).join(), part = (k) => AB.FEATURE_PARTS.find((p) => p.key === k), dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; };
function make(o) {
    const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { hudDesign: 'rl-standard', hudMsg: 'on', bcHmi: 'ID7' }, o); const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (x) => Object.assign(v, x), onChange() {} }, () => {}, 't');
    const scr = () => { const c = new Canvas(1600, 520), said = [], t = c.text; c.text = function (s) { said.push(String(s)); return t.apply(this, arguments); }; p.draw(c, '', {}); return { t: c.targets, said }; }, tap = (id) => { const t = scr().t.find((x) => x.id === id); assert(t, 'no ' + id); t.act(); };
    const pick = (k) => { if (!p.layoutSelected.has(k)) tap(p.arrangeChips(p.config()).feat.find((c) => c.p.key === k).id); }, flip = (...ks) => { p.layoutSelected = new Set(); ks.forEach(pick); tap('toggle-Hidden'); };
    // what the background app has in a drive mode
    const inMode = (m) => new PageFeatures({ schema: () => schema, defaults: P.DEFAULTS, settings: P.settings }).use(Object.assign({}, v, { layoutPreview: '' }), P.settings(Object.assign({}, v, { layoutPreview: '' })), m).base;
    return { v, p, scr, tap, pick, flip, inMode };
}
// on the common screen: one alone, two at once; no other one is touched; each says what it is
{
    const c = make(); M.step(c.p, 'place', 'hud', 'mode-common'); c.flip('Kakao'); assert.deepStrictEqual(L.map((k) => P.settings(c.v)[k]), ['off', 'on', 'on']);
    c.flip('Kakao'); assert.strictEqual(of(P.settings(c.v)), 'on,on,on'); c.flip('Sms', 'Tel'); assert.strictEqual(of(P.settings(c.v)), 'on,off,off'); c.flip('Tel'); assert.strictEqual(of(P.settings(c.v)), 'on,off,on');
    c.p.layoutSelected = new Set(); c.p.layoutNote = null; c.pick('Tel'); assert(/^hud:Msg@/.test(c.v.layoutPreview), 'the message shows where it is: ' + c.v.layoutPreview); assert(c.scr().said.includes(tr('KakaoTalk, texts and calls share one place: they move together.')));
    c.pick('Kakao'); assert(/^hud:Msg@/.test(c.v.layoutPreview), 'once in the marker'); const y = P.settings(c.v).hudMsgOffsetY; c.p.adjust(1, 1); assert.strictEqual(P.settings(c.v).hudMsgOffsetY, y + 10, 'two selected: moved once');
}
// Phone link off: none of them is on; one switched on comes alone, two come together
{
    const off = P.settings({ hudMsg: 'off' }); assert(['Kakao', 'Sms', 'Tel'].every((k) => !AB.featureOn(off, part(k)))); const r = AB.switched(off, part('Sms'), true, {}); assert.deepStrictEqual([r.values.hudMsg, of(r.values)], ['on', 'off,on,off']);
    const c = make({ hudMsg: 'off' }); M.step(c.p, 'place', 'hud', 'mode-common'); c.flip('Kakao', 'Tel'); assert.strictEqual(c.v.hudMsg, 'on'); assert.strictEqual(of(P.settings(c.v)), 'on,off,on');
}
// a drive mode: only that one there, named and marked; the common screen and the other modes stay, and (1.7.26) are not followed later
{
    const c = make(); M.step(c.p, 'place', 'hud', 'mode-sport'); c.flip('Kakao'); assert.deepStrictEqual(['Kakao', 'Sms', 'Tel'].map((k) => !!c.p.decoDots()(part(k))), [true, false, false]); c.tap('done');
    assert(D.modeSetup(P.settings(c.v), 'hud').sport.screen.features); assert.deepStrictEqual(c.p.decoDiff({ d: 'hud', kind: 'mode', group: 'sport' }).names, ['KakaoTalk']);
    assert.strictEqual(of(c.inMode('SPORT')), 'off,on,on'); assert.strictEqual(of(c.inMode('COMFORT')), 'on,on,on'); c.v.linkSms = 'off'; assert.strictEqual(of(c.inMode('SPORT')), 'off,on,on'); assert.strictEqual(of(c.inMode('COMFORT')), 'on,off,on');
    // moved there: a dot on each, they share the place
    const m = make(); M.step(m.p, 'place', 'hud', 'mode-sport'); m.pick('Sms'); m.p.adjust(1, 1); assert(['Kakao', 'Sms', 'Tel'].every((k) => m.p.decoDots()(part(k))));
}
// a BC page keeps them, a favourite too, and says so beside the HUD's features
{
    const c = make(); M.step(c.p, 'place', 'hud', 'page-trip'); c.flip('Tel'); c.tap('done'); assert.strictEqual(JSON.parse(c.v.bcHudPages).ID7.trip.features.v.linkTel, 'off'); assert.strictEqual(of(P.settings(c.v)), 'on,on,on');
    c.v.linkSms = 'off'; c.p.registerFavorite(1); const f = JSON.parse(c.v.favorite1).values; assert.strictEqual(of(f), 'on,off,on');
}
// the outlines: one box with the names of those on
{
    const l = (o) => AB.boxes(P.settings(Object.assign({ hudDesign: 'rl-standard', hudMsg: 'on' }, o)), { part: 'Weather', display: 'hud', mode: 'boxon' }).map((b) => b.name).filter((n) => n.includes(tr('Call')) || n.includes(tr('KakaoTalk')));
    assert.deepStrictEqual(l({}), [[tr('KakaoTalk'), tr('Text'), tr('Call')].join(' · ')]); assert.deepStrictEqual(l({ linkKakao: 'off', linkSms: 'off' }), [tr('Call')]); assert.deepStrictEqual(l({ hudMsg: 'off' }), []);
    const s = AB.boxes(P.settings({ hudDesign: 'rl-standard', hudMsg: 'on' }), { part: 'Msg', display: 'hud', mode: 'boxon' }); assert.strictEqual(s.filter((b) => b.sel).length, 1); assert(s.some((b) => b.name === tr('Gear')), 'the layout stays outlined');
}
// the phone app: three rows with a switch each, one place; the car takes them over, also from a phone app before
{
    const e = new Engine(null, false), f = (k) => e.items().find((x) => x.key === k); assert.deepStrictEqual(['Kakao', 'Sms', 'Tel'].map((k) => [f(k).name, f(k).on, O.rows(e, f(k)).length]), [['카톡', true, 0], ['문자', true, 0], ['전화', true, 0]]); assert(/카톡이 올 때/.test(O.when(e, f('Kakao'))));
    e.toggle(f('Kakao').id, false); assert.deepStrictEqual([f('Kakao').on, f('Sms').on, f('Tel').on, O.summary(e, f('Kakao'))], [false, true, true, '꺼짐']); const v = JSON.parse(JSON.stringify(e.values())); assert.strictEqual(of(v), 'off,on,on');
    e.select(f('Tel').id); assert(e.draw().layers.some((l) => /^Msg/.test(l.id)), 'the message is drawn'); const y = e.spot().y; assert(e.nudge(0, 1)); e.select(f('Sms').id); assert.strictEqual(e.spot().y, y + 1);
    const c = make(), take = (values, target) => { const s = PS.checkList([{ id: 'a', name: 'n', small: false, savedAt: 1, values }], PS.keys(schema, P.DEFAULTS), dof, PS.choicesOf(schema))[0]; Object.assign(c.v, c.p.phoneChanges(s, target)); };
    take(v, { kind: 'mode', group: 'sport' }); assert.strictEqual(of(c.inMode('SPORT')), 'off,on,on'); assert.strictEqual(of(c.inMode('COMFORT')), 'on,on,on');
    take(Object.assign({}, v, { linkTel: 'off', arrangeWas: '{"Msg":{"linkTel":"on"}}' }), { kind: 'hud' }); assert.strictEqual(of(P.settings(c.v)), 'off,on,off');
}
console.log('PASS: KakaoTalk, texts and calls, each a feature'); process.exit(0);
