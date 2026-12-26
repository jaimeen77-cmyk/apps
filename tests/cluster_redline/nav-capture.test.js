'use strict';
// helper 0.14.23 (app 1.6.35, the user: "does Android Auto / CarPlay send the speed limit? collect all they send, only the
// navigation, phone connection and display services"): nav-capture.log (nav-capture.js): those interfaces from the car's
// catalog, every field and event (nothing private), each change written, busy ones thinned, never through a link
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { NavCapture, groupOf } = require('../../native/redline-lead/nav-capture');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'navcap-')), data = fs.mkdtempSync(path.join(os.tmpdir(), 'navcap-data-')), cat = path.join(root, 'someip-interfaces.json');
const f = (id, g) => ({ notifier: { id, groups: [g] }, getter: { id: 1 } }), e = (id, g) => ({ id, groups: [g] });
fs.writeFileSync(cat, JSON.stringify({ interfaces: {
    'de.bmw.infotainment.navigation.guidance.Guidance': { serviceId: 0xfb1a, version: { major: 7 }, instances: { 1: {} }, fields: { currentRoad: f(0x8001, 1), speedLimitWarningsEnabled: f(0x8002, 1), destinationAddress: f(0x8003, 1) } },
    'de.bmw.infotainment.navigation.projectedmodeguiding.ProjectedModeGuiding': { serviceId: 0xfb35, version: { major: 1 }, fields: { laneLevel: f(0x8001, 1), waypoints: f(0x8002, 1) }, events: { streamCommandChanged: e(0x8010, 2) } },
    'de.bmw.infotainment.sdi.aap.AndroidAutoProjectedManager': { serviceId: 0xfb73, version: { major: 1 }, fields: { projectedGuidanceActive: f(0x8001, 1), noNotifier: { getter: { id: 3 } } } },
    'de.bmw.infotainment.navigation.positioning.Positioning': { serviceId: 0xfb10, version: { major: 2 }, fields: { currentLocation: f(0x8001, 1) } },
    'de.bmw.infotainment.navigation.map.MapView': { serviceId: 0xfb20, version: { major: 1 }, fields: { zoom: f(0x8001, 1) } },
    'de.bmw.adas.TrafficSignDisplayControl': { serviceId: 0x33f5, version: { major: 1 }, fields: { displaySpeedLimitAndNoPassingRestriction: f(0x8001, 1) } },
    'de.bmw.infotainment.media.MediaPlayer': { serviceId: 0xfa00, version: { major: 1 }, fields: { title: f(0x8001, 1) } },
} }));
// the groups: the cameras first, the phone last (0.14.28), the map's drawing, the position and the media never
assert.strictEqual(groupOf('de.bmw.infotainment.a4a.carplay.CarPlayManager'), 'phone');
assert.strictEqual(groupOf('de.bmw.infotainment.navigation.guidance.GuidanceEventList'), 'guidance');
assert.strictEqual(groupOf('de.bmw.adas.TrafficSignDisplayControl'), 'display');
assert.strictEqual(groupOf('de.bmw.infotainment.navigation.adasng.CCP'), 'camera');
const c = new NavCapture(cat, path.join(root, 'none')), specs = c.start();
assert.deepStrictEqual(specs.slice().sort(), ['0xfb73:1:1:1:0x8001:f', '0xfb35:1:1:2:0x8010', '0xfb35:1:1:1:0x8001:f', '0xfb1a:1:7:1:0x8001:f', '0xfb1a:1:7:1:0x8002:f', '0x33f5:1:1:1:0x8001:f'].sort(), specs.join(' '));
assert.strictEqual(specs.length, 6, specs.join(' '));
assert(specs[0].startsWith('0xfb1a') && /^0xfb(73|35)/.test(specs[specs.length - 1]), 'the guidance first, the phone projection last: ' + specs.join(' '));
assert(!specs.some((s) => /^0xfb10|^0xfb20|^0xfa00/.test(s)), 'no position, map or media: ' + specs.join(' '));
['destinationAddress: private', 'waypoints: private', 'noNotifier: no numbers'].forEach((m) => assert(c.missing.some((x) => x.indexOf(m) >= 0), m + ' in ' + c.missing.join(' | ')));
// the app asks; the car's lines: a change written with its text, the same again not
assert.strictEqual(c.ask({ ver: '1.6.35', mark: 100, src: 'AndroidAuto' }, data, 1000), true);
assert.strictEqual(c.ask({ mark: 100, src: 'AndroidAuto' }, data, 1500), false);
c.line('ok', 2000); c.line('ev 0xfb35 0x8001 000a5465686572616e2d726f', 2100); c.line('ev 0xfb35 0x8001 000a5465686572616e2d726f', 2200); c.line('ev 0x33f5 0x8001 0050', 2300);
c.ask({ mark: 200, src: 'AndroidAuto' }, data, 2400);   // "Save a miss" pressed
assert(c.write());
const rows = fs.readFileSync(path.join(data, 'nav-capture.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
assert.strictEqual(rows[0].k, 'subscribed'); assert(rows[0].v.some((x) => /AndroidAutoProjectedManager/.test(x)), JSON.stringify(rows[0].v)); assert(rows[0].not.length >= 3);
const said = rows.slice(1).map((r) => r.src + ' ' + r.k + ' ' + JSON.stringify(r.v));
['log start "1.6.35"', 'app guidance "AndroidAuto"', 'car ProjectedModeGuiding.laneLevel "000a5465686572616e2d726f"', 'car TrafficSignDisplayControl.displaySpeedLimitAndNoPassingRestriction "0050"', 'app mark 200'].forEach((x) => assert(said.indexOf(x) >= 0, x + ' in ' + said.join(' | ')));
assert.strictEqual(said.filter((x) => /laneLevel/.test(x)).length, 1, 'a value again is not written');
assert(rows.find((r) => /laneLevel/.test(r.k)).text, 'the text found in it');
assert(rows.every((r) => typeof r.at === 'string' && typeof r.t === 'number'));
// a member changing all the time: at most every 10 s once busy
for (let i = 0; i < 40; i++) c.line('ev 0xfb73 0x8001 0' + (i % 2), 3000 + i * 100);
const before = c.queue.length; c.line('ev 0xfb73 0x8001 02', 7100); assert.strictEqual(c.queue.length, before, 'busy: not written within 10 s');
assert.strictEqual(c.status().busy, 1);
// stopped 5 s after the app last asked
assert(c.wanted(2400 + 5000) && !c.wanted(2400 + 5001));
// never through a link
fs.unlinkSync(path.join(data, 'nav-capture.log')); fs.symlinkSync('/tmp/nowhere-navcap', path.join(data, 'nav-capture.log'));
c.add({ t: 9000, src: 'app', k: 'x', v: 1 }); assert.strictEqual(c.write(), false); assert(!fs.existsSync('/tmp/nowhere-navcap'));
// 0.14.24 (the user's log: Android Auto and Guidance not offered on instance 1): each service asked on any instance; one
// offered only elsewhere subscribed there, the others kept; a service offered where it is (instance 1 too) never moved
const d = new NavCapture(cat, path.join(root, 'none')); d.start(); d.ask({ ver: '1.6.36' }, data, 1000);
assert.deepStrictEqual(d.anySpecs().sort(), ['0xfb73:65535:1:1:0x8001:f', '0xfb35:65535:1:1:0x8001:f', '0xfb1a:65535:7:1:0x8001:f', '0x33f5:65535:1:1:0x8001:f'].sort());
d.line('av 0xfb1a 1 0', 1100); d.line('av 0xfb73 1 0', 1100); d.line('av 0x33f5 1 1', 1100);
d.discover('av 0xfb1a 65535 1', 1200); assert(!d.due(9999), 'the any instance itself is not one');
d.discover('av 0x33f5 1 1', 1200); d.discover('av 0x33f5 128 1', 1200); assert(!d.due(9999), 'offered where it is: kept');
d.discover('av 0xfb1a 128 1', 1300); d.discover('av 0xfb73 128 1', 1400); d.discover('av 0xfb73 130 1', 1400);
assert(!d.due(1400 + 2999) && d.due(1400 + 3000));
const moved = d.move(4400);
assert(moved.indexOf('0xfb1a:128:7:1:0x8001:f') >= 0 && moved.indexOf('0xfb73:128:1:1:0x8001:f') >= 0 && moved.indexOf('0x33f5:1:1:1:0x8001:f') >= 0, moved.join(' '));
assert(moved.indexOf('0xfb35:1:1:1:0x8001:f') >= 0, 'never found elsewhere: kept on 1');
assert(!d.due(99999) && d.move(99999) === null, 'nothing more to move');
assert.strictEqual(d.status().moved, 2);
d.line('ev 0xfb1a 0x8001 0102', 5000);
const dk = d.queue.map((r) => r.k + ' ' + JSON.stringify(r.v));
['found 0xfb1a/128 true', 'instance "0xfb1a 1 -> 128"', 'instance "0xfb73 1 -> 128"', 'Guidance.currentRoad null'].forEach((x) => assert(dk.indexOf(x) >= 0, x + ' in ' + dk.join(' | ')));
assert(d.queue.some((r) => r.k === 'subscribed again' && r.v.some((x) => /Guidance 0xfb1a\/128/.test(x))));
assert(/anyKid = someip\(any, name \+ '-any', 'alone'\)/.test(fs.readFileSync(path.join(__dirname, '../../native/redline-lead/redline-lead.js'), 'utf8')));
// 0.14.28 (app 1.6.61): the app's own lines, with their time; a broken one left out
const g = new NavCapture(cat, path.join(root, 'none')); g.ask({ ver: '1.6.61', ev: [{ t: 990, k: 'guide', v: { by: 'none' } }, null, { v: 1 }, { t: -1e9, k: 'x'.repeat(99), v: 'y'.repeat(5000) }] }, data, 1000);
assert.deepStrictEqual(g.queue.filter((r) => r.src === 'app').map((r) => [r.t, r.k.length, r.v]), [[990, 5, { by: 'none' }], [1000, 60, 'too long']]);
// 0.14.29 (app 1.6.62): no road names or coordinates from the raw values: a member that carries the turn or the road only as
// changed with its size, any other when Korean words or a pair of coordinates are in it
const { placeIn } = require('../../native/redline-lead/nav-capture');
{ const h = d.queue.find((r) => r.k === 'Guidance.currentRoad'); assert(h.v === null && h.bytes === 2 && h.hidden && h.text === undefined, JSON.stringify(h)); }
const two = (w, x, y, n) => { const b = Buffer.alloc(5 + n * 2); b[w](x, 3); b[w](y, 3 + n); return b.toString('hex'); };
assert(placeIn(two('writeDoubleBE', 126.978, 37.5665, 8)) && placeIn(two('writeDoubleLE', 37.5665, 126.978, 8)) && placeIn(two('writeInt32BE', 126978000, 37566500, 4)) && placeIn(two('writeFloatLE', 37.56, 126.97, 4)));
assert(placeIn(two('writeInt32LE', Math.round(37.5665 * Math.pow(2, 31) / 180), Math.round(126.978 * Math.pow(2, 31) / 180), 4)));
assert(placeIn(Buffer.from('\u0000\u0001테헤란로', 'utf8').toString('hex')) && placeIn(Buffer.from('테헤란로', 'utf16le').toString('hex')) && placeIn(Buffer.from('00' + Buffer.from('테헤란로', 'utf16le').swap16().toString('hex'), 'hex').toString('hex')));
['', '00', '0050', '0102030405060708090a0b0c0d0e0f', two('writeDoubleBE', 60, 320, 8), 'ffffffffffffffffffffffffffffffff'].forEach((x) => assert(!placeIn(x), x));
{ const c2 = new NavCapture(cat, path.join(root, 'none')); c2.start(); c2.line('ev 0x33f5 0x8001 0050', 1); c2.line('ev 0x33f5 0x8001 ' + two('writeDoubleBE', 37.5665, 126.978, 8), 2);
    assert.deepStrictEqual(c2.queue.map((r) => [r.v, r.hidden || null]), [['0050', null], [null, 'a place in it']]); }
// the QR page lists it; the helper and the app wire it
const S = require('../../native/redline-lead/share');
assert(S.FILES.indexOf('nav-capture.log') >= 0);
const lead = fs.readFileSync(path.join(__dirname, '../../native/redline-lead/redline-lead.js'), 'utf8'), w = fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8');
assert(/if \(c\.navCapture && typeof c\.navCapture === 'object'\) syncCapture\(c\.navCapture, c\);/.test(lead));
assert(/cmd\.navCapture = \{ ver: /.test(w) && /config\.phoneCapture === 'on'/.test(w));
const comp = JSON.parse(fs.readFileSync(path.join(__dirname, '../../native/redline-lead/component.json'), 'utf8'));
assert(comp.files.some((x) => x.path === 'nav-capture.js'));
// the setting: off by default, kept as on
if (process.argv[2]) { const { settings } = require(path.join(path.resolve(process.argv[2]), 'source/javascript/policy'));
    assert.strictEqual(settings({}).phoneCapture, 'off'); assert.strictEqual(settings({ phoneCapture: 'on' }).phoneCapture, 'off', 'left on from before 1.6.95: off'); assert.strictEqual(settings({ navLog: 'on' }).phoneCapture, 'on', '1.6.106'); }
// 0.14.29: a full part moves on to .1, the older ones to .2 ... .4; then the oldest goes; a link among them stops the writing
{ const { PART, KEEP } = require('../../native/redline-lead/nav-capture'), r = fs.mkdtempSync(path.join(os.tmpdir(), 'nav-parts-')), at = (i) => path.join(r, 'nav-capture.log' + (i ? '.' + i : '')), w2 = new NavCapture(cat, r);
    w2.start(); w2.dir = r; const roll = (tag) => { fs.writeFileSync(at(0), tag + 'x'.repeat(PART)); w2.queue = [{ t: 1, src: 'app', k: 'k', v: tag }]; assert.strictEqual(w2.write(), true, String(w2.error)); };
    ['A', 'B', 'C', 'D', 'E', 'F'].forEach(roll); const first = (i) => fs.readFileSync(at(i), 'utf8')[0];
    assert.strictEqual(KEEP, 4); assert.deepStrictEqual([1, 2, 3, 4].map(first), ['F', 'E', 'D', 'C']); assert(!fs.existsSync(at(5)) && fs.statSync(at(0)).size < 1000);
    fs.unlinkSync(at(2)); roll('G'); assert.deepStrictEqual([1, 2, 3, 4].map(first), ['G', 'F', 'D', 'C'], 'a gap is filled, nothing lost');
    fs.unlinkSync(at(1)); fs.symlinkSync('/etc/hosts', at(1)); fs.writeFileSync(at(0), 'x'.repeat(PART + 1)); w2.queue = [{ t: 1, src: 'app', k: 'k', v: 1 }]; assert.strictEqual(w2.write(), false); assert.strictEqual(w2.error, 'not a file'); }
console.log('nav-capture: passed');
