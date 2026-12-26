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
const f = (e, key) => e.features().find((x) => x.key === key), row = (e, key, name) => { const r = O.rows(e, f(e, key)).find((x) => x.name === name); assert(r, key + ': ' + name); return r; }, on = (r) => (r.type === 'switch' ? r.on : r.list.filter((x) => x.on).map((x) => x.id));
const car = (o) => { const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, o); const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (x) => { Object.assign(v, x); }, onChange() {} }, () => {}, '1');
    return { v, p, take(values, target) { const s = PS.checkList([{ id: 'a', name: 'n', small: false, savedAt: 1, values: copy(values) }], KEYS, dof, CH)[0]; p.draw(new (R('kit/canvas').Canvas)(1600, 520), '', { phoneScreens: { on: true, list: [s] } }); Object.assign(v, p.phoneChanges(s, target || { kind: 'hud' })); return P.settings(v); } }; };

// every row of every feature, switched on: pressed it shows so, is kept through a save, is what the car then has, and undone it is as before
{
    const e = new Engine(null, false); e.features().forEach((x) => { if (!x.on) e.toggle(x.id, true); }); ['hudIceCold'].forEach((k) => e.put({ [k]: 'on' })); let n = 0;
    e.features().forEach((x) => O.rows(e, x).forEach((r) => {
        const press = (id) => { const was = JSON.stringify(e.values()); row(e, x.key, r.name).set(id); const now = row(e, x.key, r.name), m = x.key + ', ' + r.name + ', ' + id;
            if (r.type === 'switch') assert.strictEqual(now.on, id, m); else if (!r.many) assert.deepStrictEqual(on(now), [id], m);
            const v = e.values(), again = new Engine(Engine.check(copy(v)), false); assert.deepStrictEqual(again.values(), v, m + ': kept'); const c = car({ hudTpmsLow: 28, hudLaneSensitivity: '1' }).take(v);
            Object.keys(v).forEach((k) => { if (!PS.isPlace(k) && !/Hidden$/.test(k) && !PS.TEXTS.includes(k)) assert.deepStrictEqual(c[k], v[k], m + ': the car has ' + k); }); if (JSON.stringify(v) !== was) { e.undo(); assert.strictEqual(JSON.stringify(e.values()), was, m + ': one step back'); } n++; };
        if (r.type === 'switch') [false, true].forEach((y) => { row(e, x.key, r.name).set(!y); press(y); row(e, x.key, r.name).set(true); }); else r.list.forEach((o) => press(o.id));
    }));
    assert(n > 90, 'pressed ' + n); assert.deepStrictEqual(e.features().filter((x) => O.rows(e, x).length).map((x) => x.key), ['Danger', 'LaneLines', 'Headway', 'Light', 'CarAlert', 'Msg', 'Weather', 'Turn', 'Blind', 'Direction', 'Text', 'Music', 'Warm', 'Pdc']);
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
    const e = new Engine(null, false); row(e, 'CarAlert', '어린이 보호구역').set(false); assert.strictEqual(e.v.hudCarAlerts, 'speed+camera'); assert.strictEqual(O.summary(e, f(e, 'CarAlert')), '과속 · 단속 카메라'); row(e, 'CarAlert', '과속').set(false); e.toggle(f(e, 'CarAlert').id, false); e.toggle(f(e, 'CarAlert').id, true); assert.strictEqual(e.v.hudCarAlerts, 'camera', 'comes back as chosen');
}
console.log('PASS: every feature\'s settings from the phone app'); process.exit(0);
