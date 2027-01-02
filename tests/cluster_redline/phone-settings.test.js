'use strict';
// 1.7.0, phone app 1.21 (the user, from a mock-up: "all the settings done in the phone app"): each feature's settings in the
// Decorate tab (options.js), taken over by the car; limits not chosen on the phone stay the car's; what was switched off comes
// back as chosen; a screen of an older phone app does not switch the cut-in and pedestrian alerts on; any vehicle alerts together.
// Usage: node phone-settings.test.js <built stage>
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const { Engine } = require('../../native/hud-message/web/engine'), O = require('../../native/hud-message/web/options'), Share = require('../../native/hud-message/web/share');
const PS = R('phone-screens'), P = R('policy'), D = R('display-config'), BF = R('bc-features'), { SettingsPage } = R('settings-ui'), { SWITCH } = R('arrange-boxes'), schema = R('kit/app-spec.json').settings;
const dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; }, KEYS = PS.keys(schema, P.DEFAULTS), CH = PS.choicesOf(schema), copy = (v) => JSON.parse(JSON.stringify(v));
const f = (e, key) => e.items().concat(e.features()).find((x) => x.key === key), row = (e, key, name, of) => { const r = O.rows(e, f(e, key)).find((x) => x.name === name && (!of || x.of === of)); assert(r, key + ': ' + name); return r; }, on = (r) => (r.type === 'switch' ? r.on : r.list.filter((x) => x.on).map((x) => x.id));
const car = (o) => { const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, o); const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (x) => { Object.assign(v, x); }, onChange() {} }, () => {}, '1');
    return { v, p, take(values, target) { const s = PS.checkList([{ id: 'a', name: 'n', small: false, savedAt: 1, values: copy(values) }], KEYS, dof, CH)[0]; p.draw(new (R('kit/canvas').Canvas)(1600, 520), '', { phoneScreens: { on: true, list: [s] } }); Object.assign(v, p.phoneChanges(s, target || { kind: 'hud' })); return P.settings(v); } }; };

// every row of every feature, switched on: pressed it shows so, is kept through a save, is what the car then has, and undone it is as before
{
    const e = new Engine(null, false); e.features().forEach((x) => { if (!x.on) e.toggle(x.id, true); }); ['hudIceCold'].forEach((k) => e.put({ [k]: 'on' })); let n = 0;
    e.items().forEach((x) => O.rows(e, x).forEach((r) => {
        const press = (id) => { const was = JSON.stringify(e.values()); row(e, x.key, r.name, r.of).set(id); const now = row(e, x.key, r.name, r.of), m = x.key + ', ' + r.name + ', ' + id;
            if (r.type === 'switch') assert.strictEqual(now.on, id, m); else if (!r.many) assert.deepStrictEqual(on(now), [id], m);
            const v = e.values(), again = new Engine(Engine.check(copy(v)), false); assert.deepStrictEqual(again.values(), v, m + ': kept'); const c = car({ hudTpmsLow: 28, hudLaneSensitivity: '1' }).take(v);
            Object.keys(v).forEach((k) => { if (!PS.isPlace(k) && !/Hidden$/.test(k) && !PS.TEXTS.includes(k)) assert.deepStrictEqual(c[k], v[k], m + ': the car has ' + k); }); if (JSON.stringify(v) !== was) { e.undo(); assert.strictEqual(JSON.stringify(e.values()), was, m + ': one step back'); } n++; };
        if (r.type === 'switch') [false, true].forEach((y) => { row(e, x.key, r.name).set(!y); press(y); row(e, x.key, r.name).set(true); }); else r.list.forEach((o) => press(o.id));
    }));
    assert(n > 90, 'pressed ' + n); assert.deepStrictEqual(e.items().map((x) => x.key), ['Direction', 'Text', 'Lanes', 'Dest', 'Light', 'ZoomMap', 'Danger', 'CarAlert', 'Door', 'Turn', 'Blind', 'Headway', 'LaneLines', 'Acc', 'Pdc', 'Launch', 'Weather', 'Hour', 'Music', 'Kakao', 'Sms', 'Tel'], 'the order of the car\'s HUD arrangement (1.28, the user)');
}
// (1.7.58, phone app 1.50) on the hour: the car's own unless chosen here; the switch turns both off, and on only the clock
{
    const e = new Engine(null, false), h = () => f(e, 'Hour'), names = () => O.rows(e, h()).map((r) => r.name); assert(h().on); assert.deepStrictEqual(names(), ['소리 알람', '시계 알림']); assert.strictEqual(O.summary(e, h()), '시계 색');
    assert(!PS.HOUR.some((k) => k in e.values()), 'nothing chosen, nothing kept'); const own = { hourClock: 'off', soundHour: 'on', soundHourId: 29 }, c0 = car(own).take(e.values()); assert.deepStrictEqual([c0.hourClock, c0.soundHour, c0.soundHourId], ['off', 'on', 29], 'the car keeps its own');
    row(e, 'Hour', '소리 알람').set(true); assert.deepStrictEqual(names(), ['소리 알람', '시계 알림'], 'the number in the car alone'); const c = car({ soundHourId: 42 }).take(e.values()); assert.deepStrictEqual([c.soundHour, c.soundHourId], ['on', 42]); assert(!KEYS.includes('soundHourId')); assert.strictEqual(O.summary(e, h()), '소리 · 시계 색');
    e.flip(h(), false); assert(!h().on); const q = car({}).take(e.values()); assert.deepStrictEqual([q.hourClock, q.soundHour], ['off', 'off']); e.flip(h(), true); assert(h().on && !e.hourNow().sound);
}
// (1.7.16, phone app 1.32) the diesel's particulate filter: offered only once a diesel car has been connected
{
    const e = new Engine(null, false), has = () => O.rows(e, f(e, 'Danger')).some((r) => r.name === 'DPF 재생'), read = () => e.aux().list.some((x) => x.id === 'dpfSoot'); assert(!has() && !read());
    Engine.diesel(true); assert(has() && read()); row(e, 'Danger', 'DPF 재생').set(true); row(e, 'Danger', '표시 시간', 'hudDpf').set('10s'); const c = car({}).take(e.values()); assert.deepStrictEqual([c.hudDpf, c.hudDpfShow], ['on', '10s']); assert.strictEqual(O.summary(e, f(e, 'Danger')), '3개 켜짐');
    e.put({ hudAuxConfig: JSON.stringify({ mode: 'values', items: ['oil', 'dpfSoot'] }) }); const kept = e.values(); Engine.diesel(false); assert(!has() && !read()); assert.strictEqual(O.summary(e, f(e, 'Danger')), '2개 켜짐'); assert.deepStrictEqual(e.aux().items, ['oil']); assert.deepStrictEqual(Engine.check(copy(kept)), kept, 'a screen made for a diesel is kept as it is');
}
// the danger alerts: switched one by one; the switch off and on again, also after a save and in the car: only those chosen
{
    const e = new Engine(null, false); assert(f(e, 'Danger').on, 'the two that are on by default'); assert.strictEqual(O.summary(e, f(e, 'Danger')), '2개 켜짐'); row(e, 'Danger', '타이어 공기압').set(true); row(e, 'Danger', '보행자·자전거').set(false);
    const has = (g) => SWITCH.Danger.filter((k) => g(k) !== 'off' && g(k) !== undefined), two = ['hudTpms', 'hudCutin']; assert.deepStrictEqual(has((k) => e.v[k]), two); e.toggle(f(e, 'Danger').id, false); assert.deepStrictEqual(has((k) => e.v[k]), []); assert(/골라 둔 2개/.test(O.summary(e, f(e, 'Danger'))));
    const saved = e.values(), b = new Engine(Engine.check(copy(saved)), false); b.toggle(f(b, 'Danger').id, true); assert.deepStrictEqual(has((k) => b.v[k]), two, 'after a save');
    const c = car({ hudRest: 'on' }); c.take(saved); assert.deepStrictEqual(has((k) => c.v[k]), []); c.p.open = 'layout'; c.p.layoutKind = 'features'; c.p.layoutSelected = new Set(['Danger']); c.p.arrangeSwitch(); assert.deepStrictEqual(has((k) => c.v[k]), two, 'switched on again in the car');
    // taken for a BC page: off there, the same two remembered
    const q = car({ hudRest: 'on' }), page = JSON.parse((q.take(saved, { kind: 'bc', hmi: 'ID7', page: 'trip' }), q.v.bcHudPages)).ID7.trip; assert.strictEqual(page.features.was, PS.wasOf(saved.arrangeWas)); assert.strictEqual(page.features.left, 'limits');
    // one alone switched on while all are off; the last one off is the feature off, and comes back
    row(e, 'Danger', '배터리 낮음').set(true); assert.deepStrictEqual(has((k) => e.v[k]), ['hudBattery']); row(e, 'Danger', '배터리 낮음').set(false); assert(!f(e, 'Danger').on); e.toggle(f(e, 'Danger').id, true); assert.deepStrictEqual(has((k) => e.v[k]), ['hudBattery']);
    assert.strictEqual(PS.wasOf('{"Danger":{"hudTpms":"on","engineProfile":"m","hudIce":5},"X":{},"Msg":7}'), '{"Danger":{"hudTpms":"on"}}'); assert.strictEqual(PS.wasOf('nonsense'), null);
}
// (1.22) the engine warm-up among them, with its own switch and place: their switch is for both, and brings back only what was on
{
    const e = new Engine(null, false), items = () => O.rows(e, f(e, 'Danger')).filter((r) => r.item && r.on).map((r) => r.item), W = '엔진 예열'; row(e, 'Danger', W).set(true); assert.deepStrictEqual(items(), ['hudCutin', 'hudVru', 'hudWarm']); assert.strictEqual(O.summary(e, f(e, 'Danger')), '3개 켜짐');
    row(e, 'Danger', '보이는 동안', 'hudWarm').set('10s'); assert.strictEqual(e.v.hudWarmShow, '10s'); assert.strictEqual(car({}).take(e.values()).hudWarmShow, '10s');
    const was = JSON.stringify(e.values()); e.toggleGroup('Danger', false); assert(!e.groupOn('Danger')); assert(/골라 둔 3개/.test(O.summary(e, f(e, 'Danger')))); const kept = new Engine(Engine.check(copy(e.values())), false); kept.toggleGroup('Danger', true); assert.deepStrictEqual([kept.v.hudCutin, kept.v.hudVru, kept.v.hudWarm, kept.v.hudTpms], ['on', 'on', 'on', 'off'], 'after a save');
    e.undo(); assert.strictEqual(JSON.stringify(e.values()), was, 'one step back'); row(e, 'Danger', W).set(false); e.toggleGroup('Danger', false); e.toggleGroup('Danger', true); assert.deepStrictEqual(items(), ['hudCutin', 'hudVru'], 'switched off before: stays off');
    row(e, 'Danger', W).set(true); row(e, 'Danger', '끼어들기').set(false); row(e, 'Danger', '보행자·자전거').set(false); assert(e.groupOn('Danger')); assert.strictEqual(O.summary(e, f(e, 'Danger')), '1개 켜짐'); e.toggleGroup('Danger', false); e.toggleGroup('Danger', true); assert.deepStrictEqual(items(), ['hudWarm'], 'it alone');
    row(e, 'Danger', W).set(false); assert(!e.groupOn('Danger')); e.toggleGroup('Danger', true); assert.deepStrictEqual(items(), ['hudWarm'], 'the last one off comes back');
    assert.strictEqual(new Engine(null, false).groupOn('Danger'), true); assert(!f(e, 'Warm'), 'no feature of its own (1.28)');
}
// (1.28, the user: "in the order of this screenshot") the guidance's parts and the traffic light by themselves, under a heading, as in the car
{
    assert.deepStrictEqual(Engine.HEADS, { Direction: '길안내', Danger: '위험 알림', Turn: '주행 보조', Launch: '그 외' });
    const e = new Engine(null, false), G = ['Direction', 'Text', 'Lanes', 'Dest', 'Light'], items = (x) => G.filter((k) => f(x || e, k).on), set = (k, on) => e.flip(f(e, k), on), kept = () => { const c = car({}).take(e.values()), b = new Engine(Engine.check(copy(e.values())), false); assert.deepStrictEqual(items(b), items()); return c; };
    assert.deepStrictEqual(items(), ['Direction', 'Text', 'Lanes']); set('Light', true); set('Lanes', false); assert.deepStrictEqual(items(), ['Direction', 'Text', 'Light']); kept();
    row(e, 'Direction', '화살표 색').set('green'); row(e, 'Text', '글자 색').set('orange'); row(e, 'Direction', '거리 칸').set(false); assert.deepStrictEqual([e.v.navColor, e.v.navTextColor, e.v.navSteps], ['green', 'orange', 'off']);
    // all off: the guidance is off in the car; one switched on comes alone
    ['Direction', 'Text', 'Light'].forEach((k) => set(k, false)); assert.deepStrictEqual(items(), []); let c = kept(); assert(c.hudNavigationEnabled === false || c.hudNavHidden && c.hudTextHidden); assert.strictEqual(c.hudTrafficLight, 'off');
    set('Light', true); assert.deepStrictEqual(items(), ['Light']); set('Text', true); assert.deepStrictEqual(items(), ['Text', 'Light']); kept(); const was = JSON.stringify(e.values()); set('Text', false); e.undo(); assert.strictEqual(JSON.stringify(e.values()), was, 'one step back');
}
// (1.28, the user: "no detail setting missing") the turn after next and the rerouting notice: the car's until chosen, then the screen's
{
    const e = new Engine(null, false); assert(O.leaves(e, f(e, 'Direction'))); assert.strictEqual(car({ navThen: 'off' }).take(e.values()).navThen, 'off', 'left as in the car'); e.car = { navThen: 'off' }; assert.deepStrictEqual(row(e, 'Direction', '다다음 안내').list.map((x) => [x.on, x.car]), [[false, false], [false, true]]);
    row(e, 'Direction', '다다음 안내').set('off'); row(e, 'Direction', '경로 재탐색 알림').set('off'); assert(!O.leaves(e, f(e, 'Direction'))); const c = car({}).take(e.values()); assert.deepStrictEqual([c.navThen, c.navReroute], ['off', 'off']);
}
// a limit not chosen on the phone: shown as the car's, not saved, and the car keeps its own; also on a BC page
{
    const e = new Engine(null, false); PS.LIMITS.forEach((k) => assert(!(k in e.values()), k)); row(e, 'Danger', '타이어 공기압').set(true); assert(O.leaves(e, f(e, 'Danger'))); assert.deepStrictEqual(on(row(e, 'Danger', '이 값 미만일 때')), []);
    e.car = { hudTpmsUnit: 'bar', hudTpmsLow: 2.2, hudIceTemp: 4 }; const r = row(e, 'Danger', '이 값 미만일 때'); assert.deepStrictEqual(r.list.filter((x) => x.car).map((x) => x.id), [2.2]); assert.deepStrictEqual(on(r), []);
    const c = car({ hudTpmsUnit: 'bar', hudTpmsLow: 2.4, hudLaneSensitivity: '10' }), g = c.take(e.values()); assert.deepStrictEqual([g.hudTpmsUnit, g.hudTpmsLow, g.hudLaneSensitivity, g.hudTpms], ['bar', 2.4, '10', 'on']);
    r.set(2); assert.deepStrictEqual([e.values().hudTpmsUnit, e.values().hudTpmsLow], ['bar', 2]); row(e, 'Danger', '단위').set('psi'); assert.deepStrictEqual([e.values().hudTpmsUnit, e.values().hudTpmsLow], ['psi', 30], '2 bar is 29 psi'); assert.strictEqual(c.take(e.values()).hudTpmsLow, 30);
    const list = BF.keys(schema, P.DEFAULTS), own = (v) => BF.pack(v, list, dof, true, list.filter((k) => v[k] === undefined)), un = (o) => BF.unpack(o, list, dof);
    assert(!('hudWarmOil' in un(own(e.values())))); assert.strictEqual(un(own(e.values())).hudTpmsLow, 30);
    // a page kept by a version before: nothing it did not know at its default
    const old = { v: { hudWeather: 'always' } }; ['hudCutin', 'hudVru', 'hudRestHours'].forEach((k) => assert(!(k in un(old)), k)); assert.strictEqual(un(old).hudWeather, 'always'); assert.strictEqual(un(old).hudHeadway, 'off'); assert.strictEqual(un({ v: { hudVru: 'off' } }).hudVru, 'off');
}
// a screen of an older phone app: every danger alert off there is off in the car too; with one on, those two stay as the car has them
{
    const old = (o) => { const v = Object.assign(new Engine(null, false).values(), o); delete v.hudCutin; delete v.hudVru; return v; };
    let c = car({}).take(old({})); assert.deepStrictEqual([c.hudCutin, c.hudVru], ['off', 'off']); c = car({ hudVru: 'off' }).take(old({ hudIce: 'on' })); assert.deepStrictEqual([c.hudCutin, c.hudVru], ['on', 'off']);
    const code = (a, d) => Share.LINK + Buffer.from(require('zlib').deflateSync(JSON.stringify({ a, s: 0, d: Object.assign({ hudDesign: 'rl-calm' }, d) }))).toString('base64url'), got = (a, d) => Share.decode(code(a, d)).values.hudCutin;
    assert.deepStrictEqual([got('1.6.116'), got('1.6.116', { hudRest: 'on' }), got('1.7.0')], ['off', 'on', 'on']);
    // shared: never the limits, nor what was switched off
    const e = new Engine(null, false); e.put({ hudTpmsUnit: 'psi', hudTpmsLow: 30, hudRestHours: 3 }); e.toggle(f(e, 'Danger').id, false); const g = Share.decode(Share.encode(e.values(), false)); PS.LIMITS.concat('arrangeWas').forEach((k) => assert(!(k in g.values), k)); assert.strictEqual(g.left, 0);
}
// the vehicle alerts: any of the three together, read and shown so
{
    const { demand } = R('data-demand'), { TrafficSigns } = R('traffic-signs'), { VehicleAlerts, SAMPLE } = R('vehicle-alerts');
    assert.strictEqual(P.settings({ hudCarAlerts: 'school+camera' }).hudCarAlerts, 'school+camera'); assert.strictEqual(P.settings({ hudCarAlerts: 'camera+school' }).hudCarAlerts, 'all');
    const has = (m) => { const l = [...demand(P.settings({ appEnabled: true, hudCarAlerts: m, navDisplayMode: 'stock', hudCutin: 'off', hudVru: 'off' }), null).fields].join(); return [/TrafficSignRecognition/.test(l), /GuidanceEventList/.test(l)]; };
    assert.deepStrictEqual([has('speed+school'), has('speed+camera'), has('camera'), has('off')], [[true, false], [true, true], [false, true], [false, false]]);
    const v = new VehicleAlerts(() => 0, () => {}); v.last = SAMPLE; v.at = 0; assert.deepStrictEqual(['speed+camera', 'school+camera', 'all', 'school'].map((m) => { const r = v.read(1, m); return ['speeding', 'school', 'camera'].filter((k) => r[k]).join(); }), ['speeding,camera', 'school,camera', 'speeding,school,camera', 'school']);
    const t = new TrafficSigns(), asked = []; t.read = (now, m) => { asked.push(m); return {}; }; ['speed+school', 'speed+camera', 'school+camera', 'camera', 'all'].forEach((m) => t.alerts(1, m, true)); assert.deepStrictEqual(asked, ['both', 'speed', 'children', 'both']);
    { const e = new Engine(null, false), look = () => row(e, 'CarAlert', '모양'), pic = () => (e.select(f(e, 'CarAlert').id), e.draw()).layers.filter((l) => l.id.indexOf('CarAlert') === 0).map((l) => Buffer.from(l.rgba).toString('base64')).join(); assert.deepStrictEqual(look().list.map((x) => [x.name, x.on]), [['기본', true], ['간소화', false]]); const was = pic(); look().set('simple'); assert.strictEqual(e.values().hudCarAlertLook, 'simple'); assert.notStrictEqual(pic(), was); look().set('new'); assert.strictEqual(pic(), was); }
    const e = new Engine(null, false); row(e, 'CarAlert', '어린이 보호구역').set(false); assert.strictEqual(e.v.hudCarAlerts, 'speed+camera'); assert.strictEqual(O.summary(e, f(e, 'CarAlert')), '과속 · 단속 카메라'); row(e, 'CarAlert', '과속').set(false); e.toggle(f(e, 'CarAlert').id, false); e.toggle(f(e, 'CarAlert').id, true); assert.strictEqual(e.v.hudCarAlerts, 'camera', 'comes back as chosen');
}
// (1.23, the user) set once, the features' settings are in every screen and in a new one; each keeps its design, places and sizes
{
    const a = new Engine(null, false); a.setDesign('calm'); a.toggle(f(a, 'Music').id, true); a.toggle(f(a, 'Weather').id, false); a.put({ hudTpms: 'on', hudTpmsUnit: 'psi', hudTpmsLow: 30, hudDoorClear: 'on', navColor: 'white' });
    const b = new Engine(null, false); b.setDesign('arc'); b.put({ hudHeadwayOffsetX: 33, hudHeadwayScale: 120, hudRestHours: 3 }); const was = b.values(), c = Engine.common(a.values()), got = Engine.withCommon(was, c, false);
    assert.deepStrictEqual(Engine.common(got), c, 'the same features'); assert(!('hudRestHours' in got), 'a limit left to the car'); assert.strictEqual(got.hudTpmsLow, 30); assert.strictEqual(JSON.parse(got.arrangeWas).Weather.hudWeather, 'always', 'comes back as it was');
    const own = Object.keys(was).filter((k) => !(k in c) && !PS.LIMITS.includes(k) && was[k] !== got[k]); assert(own.every((k) => /^hudMusic/.test(k)), 'only the place of what came on: ' + own); assert.strictEqual(got.hudDesign, was.hudDesign); assert.deepStrictEqual([got.hudHeadwayOffsetX, got.hudHeadwayScale], [33, 120]);
    assert.deepStrictEqual(Engine.withCommon(got, c, false), got, 'again: nothing more'); assert.deepStrictEqual(Engine.check(copy(got)), got); const n = Engine.withCommon(null, c, true); assert.deepStrictEqual(Engine.common(n), c, 'a new one, on the small HUD'); assert.strictEqual(n.hudDesign, new Engine(null, true).values().hudDesign); D.setSmallHud(false);
    ['hudDesign', 'hudAuxConfig', 'hudRlLayouts', 'hudHeadwayOffsetX', 'hudAccScale'].forEach((k) => assert(!(k in Engine.common(was)), k)); assert.deepStrictEqual(Engine.withCommon(was, null, false), was);
}
// (1.29, the user) KakaoTalk, texts and calls: one button where parts are moved, their switches apart
{
    const e = new Engine(null, false), msg = () => e.movable().filter((x) => /^(Kakao|Sms|Tel)$/.test(x.key)); ['Kakao', 'Sms', 'Tel'].forEach((k) => e.toggle(f(e, k).id, true));
    assert.strictEqual(msg().length, 1); assert.strictEqual(e.nameOf(msg()[0]), '카톡·문자·전화'); e.select(f(e, 'Tel').id); assert.strictEqual(msg()[0].key, 'Tel', 'the one chosen stays chosen'); assert.strictEqual(e.movable().length, e.features().filter((x) => x.on).length - 2);
    e.toggle(f(e, 'Sms').id, false); assert.strictEqual(e.nameOf(msg()[0]), '카톡·전화'); assert.strictEqual(e.items().filter((x) => /^(Kakao|Sms|Tel)$/.test(x.key)).length, 3);
    const was = JSON.stringify(e.values()); e.turnOff(msg()[0]); assert.strictEqual(msg().length, 0); assert(['Kakao', 'Sms', 'Tel'].every((k) => !f(e, k).on)); e.undo(); assert.strictEqual(JSON.stringify(e.values()), was, 'one step back'); assert.strictEqual(e.nameOf(f(e, 'Light')), f(e, 'Light').name);
}
// (1.29, the user) border and background: under the danger alerts and the vehicle alerts, each for itself; the picture shows it
{
    const e = new Engine(null, false), row = (k) => O.rows(e, f(e, k)).find((r) => r.name === '테두리와 배경' + (k === 'Danger' ? ' (알림 전체)' : '')); e.toggle(f(e, 'Danger').id, true); const pic = (id) => (e.select(f(e, id).id), e.draw()).layers.filter((l) => l.id.indexOf(id) === 0).map((l) => Buffer.from(l.rgba).toString('base64')).join(), d = pic('Danger'), c = pic('CarAlert'); assert(d && c); assert(row('Danger').on && row('CarAlert').on);
    row('Danger').set(false); assert.strictEqual(e.values().hudDangerBox, 'off'); assert(!row('Danger').on && row('CarAlert').on); assert.notStrictEqual(pic('Danger'), d); assert.strictEqual(pic('CarAlert'), c); row('CarAlert').set(false); assert.notStrictEqual(pic('CarAlert'), c); row('Danger').set(true); assert.strictEqual(pic('Danger'), d); assert(Engine.check(e.values())); assert.strictEqual(Engine.common(e.values()).hudCarAlertBox, 'off', 'taken along by a new screen');
}
// (1.29, the user) the music layout: lyrics on or off and the look, seen in the picture, kept, and in the car
{
    const e = new Engine(null, false); assert.strictEqual(e.music(), null); e.setDesign('music'); const face = () => Buffer.from(e.draw().face.d).toString('base64'), seen = new Set([face()]); assert.strictEqual(e.music().words, false); e.setWords(true); assert.strictEqual(e.values().musicLook, 'cover');
    e.music().looks.forEach((x) => { e.put({ musicLook: x.id }); seen.add(face()); assert.strictEqual(car().take(e.values()).musicLook, x.id); }); assert.strictEqual(seen.size, 5, 'every look its own picture'); e.put({ musicNone: 'name', musicTint: 'off' }); const v = e.values(), c = car().take(v); assert.deepStrictEqual([c.musicNone, c.musicTint], ['name', 'off']); assert.deepStrictEqual(new Engine(Engine.check(copy(v)), false).values(), v);
    e.setWords(false); assert.strictEqual(e.music().look, 'cover' === e.values().musicLook ? '' : 'title'); e.setWords(true); assert.strictEqual(e.music().look, 'only', 'as it was'); e.undo(); assert.strictEqual(e.music().words, false);
}
// (1.29, the user) the width and the height alone, as in the car, where the part can be stretched
{
    const e = new Engine(null, false); e.select('f:Headway'); assert(e.axes()); const was = e.size().v; e.setAxis('w'); assert.deepStrictEqual([e.axis(), e.size().v, e.size().hi], ['w', 100, 130]); e.setSize(120); assert.strictEqual(e.size().v, 120); assert.strictEqual(e.values().hudHeadwayScaleX, 120);
    e.settle(); e.setAxis('h'); assert.deepStrictEqual([e.size().v, e.size().lo], [100, 95]); e.setAxis('both'); assert.strictEqual(e.size().v, was); assert(e.undo()); assert.strictEqual(e.config().hudHeadwayScaleX, 100); e.toggle(f(e, 'Kakao').id, true); e.select(f(e, 'Kakao').id); assert(!e.axes()); e.setAxis('w'); assert.strictEqual(e.axis(), 'both');
}
// (1.29, the user) several chosen: one distance for all, held at the edge, one step back; a whole and its part never both
[null, 'classic', 'arc'].forEach((design) => [false, true].forEach((small) => {
    const e = new Engine(null, small), d = e.designs().map((x) => x.id); if (design) e.setDesign(d[design === 'arc' ? d.length - 1 : 3]); const l = ['f:Direction', 'f:Lanes'].concat(e.layoutParts().filter((c) => c.on).slice(1, 3).map((c) => c.id)); e.several(true); l.forEach((id) => assert(e.pick(id).ok, id)); if (e.many.length < 3) assert.fail('chosen: ' + e.many);
    const at = () => e.chosen().map((c) => e.rects(c)[0]), a = at(), start = JSON.stringify(e.values()), same = (b, why) => { const m = b.map((r, i) => [r.x - a[i].x, r.y - a[i].y]); m.forEach((x) => assert(Math.abs(x[0] - m[0][0]) <= 1.6 && Math.abs(x[1] - m[0][1]) <= 1.6, why + ' ' + e.design() + ' ' + small + ' ' + JSON.stringify(m))); return m[0]; };
    for (let i = 0; i < 12; i++) e.nudge(0, 1); for (let i = 0; i < 12; i++) e.nudge(-1, 0); same(at(), 'arrows'); e.undo(); assert.strictEqual(JSON.stringify(e.values()), start, 'arrows: one step back');
    const s = e.dragStart(); e.drag(s, -900, -900); e.settle(); const m = same(at(), 'edge'); at().forEach((r) => assert(r.x >= D.HUD_VIEW.x - 2 || m[0] === 0, 'inside')); assert.strictEqual(e.nudge(-1, 0), false); e.undo(); assert.strictEqual(JSON.stringify(e.values()), start);
    e.many = []; e.pick('f:Lanes'); e.several(false); assert.strictEqual(e.sel, 'f:Lanes'); assert.strictEqual(e.many, null);
}));
{ const e = new Engine(null, false); e.toggle(f(e, 'Turn').id, true); const s = e.sides(f(e, 'Turn'))[0]; e.several(true); e.many = []; e.pick('f:Turn'); assert.deepStrictEqual(e.pick(s.id).out, [f(e, 'Turn').name]); assert.deepStrictEqual(e.many, [s.id]); assert.strictEqual(e.pick('f:Pdc').ok, f(e, 'Pdc').on); }
console.log('PASS: every feature\'s settings from the phone app'); process.exit(0);
