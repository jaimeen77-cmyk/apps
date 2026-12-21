'use strict';
// helper 0.13.24 (app 1.5.60, the user: "leave the log with root rights"): ar.log written by the helper (ar-log.js)
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { ArLog, TARGETS } = require('../../native/redline-lead/ar-log'), PR = require('../../native/redline-lead/probe');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'arlog-')), app = path.join(root, 'oap_7'), desc = path.join(app, 'someipInterfaces'), data = fs.mkdtempSync(path.join(os.tmpdir(), 'arlog-data-'));
fs.mkdirSync(app); fs.mkdirSync(desc);
const field = (id, g) => ({ notifier: { id, groups: [g] }, getter: { id: 1 } });
fs.writeFileSync(path.join(desc, 'de_bmw_chassis_SteeringAngle.json'), JSON.stringify({ serviceId: 0x7532, version: { major: 1 }, fields: { ActualSteeringAngleDriver: field(0x8001, 1) } }));
fs.writeFileSync(path.join(desc, 'de_bmw_infotainment_vehicle_CDS2.json'), JSON.stringify({ serviceId: 0x6f4b, version: { major: 2 }, fields: { statusYawVelocityVehicle: field(0x8030, 3) } }));
// the subscriptions: SteeringAngle and CDS2 from the descriptions, Positioning from KNOWN on instance 128, the road missing here
const a = new ArLog(root), specs = a.start();
assert(specs.indexOf('0x7532:1:1:1:0x8001:f') >= 0 && specs.indexOf('0x6f4b:1:2:3:0x8030:f') >= 0 && specs.indexOf('0xfb0c:128:4:1:0x8001:f') >= 0, specs.join(' '));
assert(a.missing.some((m) => /currentRoad/.test(m)));
assert(TARGETS.length === 4 && PR.specs(root, {}).list.every((s) => s.field !== 'ActualSteeringAngleDriver'), 'the probe\'s own targets unchanged');
// asked by the app; lines of redline-someip; one line a second
assert.strictEqual(a.ask({ man: 'LEFT', dist: '80 m', steer: -12.3, yaw: 4.1, arrow: { side: -1, turn: 90, pre: 2.9, free: 0 }, dir: 'x' }, data, 1000), true);
assert.strictEqual(a.ask({ man: 'LEFT', dist: '70 m' }, data, 2000), false);
a.line('ok'); a.line('ev 0x7532 0x8001 0a0bfc00'); a.line('ev 0xfb0c 0x8001 ' + Buffer.from('\u0000\u0000테헤란로\u0000', 'utf8').toString('hex'), 2000);
assert(a.write(2000)); assert(a.write(3000));
const lines = fs.readFileSync(path.join(data, 'ar.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
assert.strictEqual(lines.length, 2); assert(lines[0].subscribed && !lines[1].subscribed);
assert.strictEqual(lines[0].app.dist, '70 m'); assert.strictEqual(lines[0].app.dir, undefined);
assert.strictEqual(lines[0].car.ActualSteeringAngleDriver.hex, '0a0bfc00');
assert(/테헤란로/.test(lines[0].car.currentLocation.text), 'the road name found in the location: ' + JSON.stringify(lines[0].car.currentLocation));
assert.strictEqual(lines[1].car.currentLocation, undefined, 'the location only when it changes');
// never through a link; stopped 5 s after the app stops asking
fs.unlinkSync(path.join(data, 'ar.log')); fs.symlinkSync('/tmp/nowhere-ar', path.join(data, 'ar.log'));
assert.strictEqual(a.write(4000), false); assert(!fs.existsSync('/tmp/nowhere-ar'));
assert(a.wanted(6900)); assert(!a.wanted(7100));
// the QR page lists it; the app's folder only
const S = require('../../native/redline-lead/share');
assert(S.FILES.indexOf('ar.log') >= 0 && S.ALLOWED.test('/var/opt/public/oap/oap_3/data/ar.log'));
// (1.5.90, the user: the distance lags) the app's distance source and ages go into each line as they come
{ const b = new ArLog(root), d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'arlog-d2-')); b.start();
  b.ask({ man: 'LEFT', dist: '300 m', src: 'CAR_PLAY', distMs: 1800, dartMs: null, dartBy: null, routeMs: 400, hudMs: null }, d2, 1000); assert(b.write(1000));
  const l = JSON.parse(fs.readFileSync(path.join(d2, 'ar.log'), 'utf8').trim());
  assert.deepStrictEqual([l.app.src, l.app.distMs, l.app.routeMs, l.app.dartMs], ['CAR_PLAY', 1800, 400, null], JSON.stringify(l.app));
  const w = fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8');
  assert(/src: nv\.visible && nv\.provider \|\| null, distMs: ms\(arDistAt\), dartMs: ms\(maneuvers\.dartAt\), dartBy: navigationReadState\.conclusiveDart \|\| null, routeMs: ms\(routeEvents\.at\), hudMs: ms\(hudGuidance\.at\)/.test(w), 'the worker sends them');
  assert(/if\(k!==arDistKey\)\{arDistKey=k;arDistAt=k\?at:null;\}/.test(w), 'the distance change timed every tick'); }
console.log('ar-log: ok');
// (0.13.26, the user's ar.log) the dong in Positioning.currentLocation: [u32 BE length][EF BB BF + UTF-8] strings
{
    const L = require('../../native/redline-lead/redline-lead'), str = (t) => { const u = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(t, 'utf8')]), n = Buffer.alloc(4); n.writeUInt32BE(u.length); return Buffer.concat([n, u]); };
    const b = Buffer.concat([Buffer.alloc(9)].concat(['서울특별시', '성동구', '대한민국', '금호동2가', 'KOR', '서울특별시'].map(str)));
    const p = L.placeOf(b); require('assert').strictEqual(p && p.dong, '금호동2가', JSON.stringify(p));
    require('assert').strictEqual(L.placeOf(Buffer.alloc(30)), null, 'no strings: none');
}
// (0.13.27, app 1.5.63: the app's own SteeringAngle read had no value) the wheel to the app; ar.log only when asked
{
    const assert = require('assert'), { ArLog } = require('../../native/redline-lead/ar-log'), A = require('../../apps/cluster_redline/ar-nav');
    const l = new ArLog('/nonexistent'); l.list = [{ field: 'ActualSteeringAngleDriver', sid: 0x7532, event: 0x8001 }];
    l.ask({ log: false }, null, 1000); l.line('ev 0x7532 0x8001 2a9bffff2f0000', 1100);
    assert.deepStrictEqual(l.status().wheel, { hex: '2a9bffff2f0000', at: 1100 }); assert.strictEqual(l.status().log, false);
    l.dir = '/nonexistent'; assert.strictEqual(l.write(1200), false, 'no ar.log while the app only wants the wheel');
    // the user's ar.log: 92 80 at rest = 6.4°, 9b 2a = +306°, b8 7f = -3.2°
    assert.strictEqual(A.wheelOf('01c69280ffff2f'), 6.4); assert.strictEqual(A.wheelOf('cfceb87fffff2f'), -3.2); assert(Math.abs(A.wheelOf('00002a9bffff2f') - 305.6) < 0.1);
    assert.strictEqual(A.wheelOf('0000ffffffff2f'), null); assert.strictEqual(A.wheelOf(null), null);
}
// (1.5.64, the user: AR navigation shows no auxiliary values) chosen: no auxiliary values asked
// (1.5.112, the user) now its auxiliary values follow, text or none (no gauges)
{
    const assert = require('assert'), src = require('fs').readFileSync(require('path').join(__dirname, '../../apps/cluster_redline/settings-ui.js'), 'utf8');
    assert(!/if\(st==='arnav'\)/.test(src) && /if\(this\.arAux\(\)&&index===0\)index=1;/.test(src), 'AR navigation chosen: on to its auxiliary values, no gauges');
    // (helper 0.13.28) the wheel in its own small line, read by the app
    const { LeadHelper } = require('../../apps/cluster_redline/lead-helper'), E = require('events'), sock = new E(), got = [];
    const h = new LeadHelper((m) => got.push(m.t), () => 0, () => sock); h.sync(true, 0); sock.emit('connect');
    sock.emit('data', '{"t":"wheel","hex":"00002a9bffff2f","at":5}\n{"t":"lead","v":"0.13.28"}\n');
    assert.deepStrictEqual(h.wheel, { hex: '00002a9bffff2f', at: 5 }, 'the wheel line kept'); assert(h.last && h.last.v === '0.13.28', 'the full message still read');
    // (helper 0.13.29) the QR log's and ar.log's status once a second: the messages between (keep: 1) keep the last ones
    sock.emit('data', '{"t":"lead","probe":{"on":true},"ar":{"on":true,"lines":3}}\n{"t":"lead","keep":1}\n');
    assert.deepStrictEqual([h.last.probe, h.last.ar], [{ on: true }, { on: true, lines: 3 }], 'kept between');
    sock.emit('data', '{"t":"lead"}\n'); assert.strictEqual(h.last.ar, undefined, 'a full message without them: off');
    const hsrc = require('fs').readFileSync(require('path').join(__dirname, '../../native/redline-lead/redline-lead.js'), 'utf8');
    assert(/probe: slow \|\| probeDirty \? \(probe\.on \? probe\.status\(!slow\) : undefined\) : undefined/.test(hsrc) && /keep: slow \? undefined : 1/.test(hsrc) , '(helper 0.14.6) the probe and the rest once a second');
    // (1.5.88) a keep: 1 message with fresh probe values: those taken, ar.log's status kept
    sock.emit('data', '{"t":"lead","probe":{"on":true},"ar":{"on":true,"lines":3}}\n{"t":"lead","keep":1,"probe":{"on":true,"values":{"pedal":1}}}\n');
    assert.deepStrictEqual([h.last.probe, h.last.ar], [{ on: true, values: { pedal: 1 } }, { on: true, lines: 3 }], 'the new probe, the kept ar');
    // (1.5.67) the app's own small log: written, read back, kept small
    { const AL = require('../../apps/cluster_redline/app-log'), os = require('os'), fs = require('fs'), d = fs.mkdtempSync(require('path').join(os.tmpdir(), 'rl-ev-'));
      AL.note(d, 'event loop blocked 1800 ms (rss 210 MB)'); const r = AL.read(d, 'cluster_redline');
      assert(r.ends.some((l) => /event loop blocked 1800 ms/.test(l)) && r.issues.length === 1, JSON.stringify(r));
      for (let i = 0; i < 400; i++) AL.note(d, 'x'.repeat(250)); assert(fs.statSync(require('path').join(d, 'redline-events.log')).size < 80 * 1024, 'rotated'); }
}
