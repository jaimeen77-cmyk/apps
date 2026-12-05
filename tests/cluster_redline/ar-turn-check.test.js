'use strict';
// 1.5.60 (the user, docs/NAV-AR-TURN-PLAN.ko.md): the AR turn check before the AR navigation layout. At each turn guided
// inside 200 m: the distances, the yaw rate summed over the turn, and the GPS heading change, on the NAV screen and
// in the app log; the yaw rate read only while the check is on; the check never kept over an app start.
const assert = require('assert'), path = require('path');
const A = require('../../apps/cluster_redline/ar-turn-check');
// metres and the heading difference
assert.strictEqual(A.metres('150 m'), 150); assert.strictEqual(A.metres('1.2 km'), 1200); assert.strictEqual(A.metres('0,3 km'), 300); assert.strictEqual(A.metres(''), null);
assert.strictEqual(A.turned(10, 280), -90); assert.strictEqual(A.turned(350, 80), 90); assert.strictEqual(A.turned(90, 90), 0);
// a left turn: guided from 400 m, the guidance moves on at 10 m, the car turns 90° (yaw +18°/s for 5 s), heading 0 -> 270
{
    const c = new A.ArTurnCheck(), lines = []; let t = 0, m = 400, heading = 0, yaw = 0;
    const step = (man) => { lines.push.apply(lines, c.tick(t, man ? { visible: true, maneuver: man, distanceText: Math.round(m) + ' m' } : { visible: false }, yaw, heading, 30)); t += 100; };
    while (m > 10) { step('LEFT'); m -= 1; }                       // 39 s at 10 m/s
    assert.strictEqual(c.status(t).maneuver, 'LEFT'); assert(c.status(t).near);
    yaw = 18; for (let i = 0; i < 10; i++) step('LEFT');           // 1 s of the turn before the guidance moves on
    m = 900; for (let i = 0; i < 40; i++) { heading = Math.max(270, 360 - (i + 10) * 1.8) % 360; step('STRAIGHT_ON'); }
    yaw = 0; heading = 270; for (let i = 0; i < 120; i++) step('STRAIGHT_ON');
    assert.strictEqual(lines.length, 1, 'one turn written: ' + lines.join(' / '));
    const r = c.status(t).records[0];
    assert.strictEqual(r.maneuver, 'LEFT'); assert.strictEqual(r.fromM, 200); assert.strictEqual(r.lastM, 10);
    assert(Math.abs(r.yaw - 90) <= 2, 'yaw summed: ' + r.yaw); assert(Math.abs(r.yawAtEnd - 18) <= 2, 'at the switch: ' + r.yawAtEnd);
    assert.strictEqual(r.peak, 18); assert.strictEqual(r.gps, -90); assert(r.changes >= 180 && r.every > 0, 'the distance changes counted');
    assert(/^ar-turn: LEFT from 200 m to 10 m/.test(lines[0]) && /yaw 9\d/.test(lines[0]) && /gps -90 deg/.test(lines[0]), lines[0]);
}
// a straight guidance or a turn never inside 200 m: nothing written; no yaw: none summed, shown as not received
{
    const c = new A.ArTurnCheck(); let t = 0;
    for (let m = 300; m > 0; m -= 5) { c.tick(t, { visible: true, maneuver: 'STRAIGHT_ON', distanceText: m + ' m' }, null, null, null); t += 100; }
    for (let i = 0; i < 200; i++) { c.tick(t, { visible: true, maneuver: 'RIGHT', distanceText: '2 km' }, null, null, null); t += 100; }
    for (let i = 0; i < 200; i++) { c.tick(t, { visible: false }, null, null, null); t += 100; }
    const s = c.status(t); assert.strictEqual(s.records.length, 0); assert.strictEqual(s.yaw, null); assert.strictEqual(s.yawSeen, false);
}
// the yaw rate: a CDS2 source as Live Data reads it, asked only while the check is on; the setting off at each start
{
    const X = require('../../apps/cluster_redline/aux-info'), src = X.SOURCES.find((s) => s.members.yaw);
    assert(src && src.field === 'statusYawVelocityVehicle' && src.optionalField && src.pollMs === 200);
    const aux = new X.AuxInfo(); aux.sample(src, { yawVelocityVehicle: Math.round((163.84 + 20) / 0.005) }, 0); assert(Math.abs(aux.read(100).yaw - 20) < 0.01); assert.strictEqual(aux.read(2000).yaw, null);
    const { settings } = require('../../apps/cluster_redline/policy'), { demand } = require('../../apps/cluster_redline/data-demand');
    assert.strictEqual(settings({}).arTurnCheck, 'off'); assert.strictEqual(settings({ arTurnCheck: 'on' }).arTurnCheck, 'on');
    assert(!demand(settings({}), null).aux.has('yaw'), 'not read while off');
    const on = demand(settings({ arTurnCheck: 'on' }), null); assert(on.aux.has('yaw') && on.fields.has('de.bmw.infotainment.vehicle.CDS2.statusYawVelocityVehicle'));
    assert(on.fields.has('de.bmw.infotainment.navigation.guiding.Guidance.conclusiveDart'), 'the guidance asked too');
    const fs = require('fs'), main = fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/main.js'), 'utf8');
    assert(/get\('arTurnCheck'\) === 'on'\) ctx\.settings\.set\('arTurnCheck', 'off'\)/.test(main), 'off at each start');
}
// the screen, from the built package: NAV -> Navigation display -> AR turn check
if (process.argv[2]) {
    const dir = path.join(path.resolve(process.argv[2]), 'source/javascript'), { SettingsPage } = require(dir + '/settings-ui'), { Canvas } = require(dir + '/kit/canvas'), sp = require(dir + '/kit/app-spec.json');
    const v = {}; sp.settings.forEach((s) => v[s.key] = s.default); const page = new SettingsPage({ schema: sp.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; } }, null, 't');
    page.selectTab(3); page.open = 'navMode'; const texts = [], t0 = Canvas.prototype.text; Canvas.prototype.text = function (s) { texts.push(String(s)); return t0.apply(this, arguments); };
    try {
        page.draw(new Canvas(1600, 520), null, {}); const b = page.layoutActions.find((x) => x.id === 'arturn'); assert(b, 'the AR turn check button'); b.act(); assert.strictEqual(page.open, 'arTurn');
        page.draw(new Canvas(1600, 520), null, {}); page.layoutActions.find((x) => x.id === 'arturn-on').act(); assert.strictEqual(v.arTurnCheck, 'on');
        texts.length = 0;
        page.draw(new Canvas(1600, 520), null, { arTurn: { on: true, maneuver: 'LEFT', m: 120, near: true, turnedNow: 3.5, yaw: 1.2, yawSeen: true, heading: 87, speed: 30, waiting: 0, gaps: 0,
            records: [{ maneuver: 'RIGHT', fromM: 200, lastM: 12, changes: 15, every: 1.1, nearS: 17, yaw: -88.5, yawAtEnd: -20, peak: -19.5, gps: 86 }] } });
        assert(texts.some((x) => /LEFT · 120 m/.test(x) && /1\.2°\/s/.test(x)), 'the value now: ' + texts.join(' | '));
        assert(texts.some((x) => /^RIGHT · 200→12 m/.test(x) && /-88\.5°/.test(x) && /GPS 86°/.test(x)), 'the turn written');
        page.back(); assert.strictEqual(page.open, 'navMode');
    } finally { Canvas.prototype.text = t0; }
}
console.log('ar-turn-check: ok');
