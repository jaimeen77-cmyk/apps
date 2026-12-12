'use strict';
// seats-helper 0.1.0 (the user: the Seats app's own root helper, not HUD Redline's, not Comfort): the seat check lists
// the seat, door and ignition interfaces with all their methods, subscribes their fields and events read only, keeps
// the changes in order in seats.txt, and serves it on its page only while the app asks.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), http = require('http');
const repo = path.join(__dirname, '../..'), H = path.join(repo, 'native/seats-helper');
const S = require(path.join(H, 'seat-check'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-helper-'));
const cat = { interfaces: [
    { name: 'de.bmw.body.SeatAdjustment', serviceId: 0x5560, version: { major: 1 }, instances: { '1': 1 },
        fields: { statusSeatPositionDR: { notifier: { eventId: 0x8001, groups: [1] } }, statusMemoryButtonDR: { event: { id: 0x8002, groups: [1] } } },
        methods: { requestMemoryRecallDR: { id: 0x0003, in: [{ name: 'memorySlot' }, { name: 'seat' }] }, requestSeatMoveDR: { methodId: 0x0004, inputs: { axis: {}, direction: {} } } } },
    { name: 'de.bmw.body.DoorsWindowsRoofMirrors', serviceId: 0x5530, version: { major: 1 }, fields: { CentralLockingAndDoorLock: { event: { id: 0x8010, groups: [2] } } } },
    { name: 'de.bmw.powertrain.VehicleCondition', serviceId: 0x7001, version: { major: 2 }, fields: { statusTerminal: { event: { id: 0x8020, groups: [3] } }, speed: { event: { id: 0x8021, groups: [3] } } } },
    { name: 'de.bmw.infotainment.climate.Climate', serviceId: 0xb511, version: { major: 1 }, fields: { statusSeatHeatingDR: { event: { id: 0x8001, groups: [1] } } }, methods: { requestSeatClimateSeatHeating: { id: 0x29 } } },
    { name: 'de.bmw.dass.BeltContactSeatOccupancy', serviceId: 0x3530, version: { major: 1 }, fields: { StatusBeltContactSeatOccupying: { event: { id: 0x8001, groups: [1] } } } },
    { name: 'de.bmw.body.SeatMemoryControl', serviceId: 0x5561, version: { major: 1 }, methods: { storeMemory: { id: 0x0001 }, recallMemory: { id: 0x0002, arguments: ['slot'] } } }] };
const catFile = path.join(tmp, 'someip-interfaces.json'); fs.writeFileSync(catFile, JSON.stringify(cat));
// an app's description (the head unit keeps them per app): found too
const appDir = path.join(tmp, 'oap', 'oap_12212', 'someipInterfaces'); fs.mkdirSync(path.join(tmp, 'oap')); fs.mkdirSync(path.join(tmp, 'oap', 'oap_12212')); fs.mkdirSync(appDir);
fs.writeFileSync(path.join(appDir, 'de_bmw_infotainment_misc_SeatFunction.json'), JSON.stringify({ name: 'de.bmw.infotainment.misc.SeatFunction', serviceId: 0xb547, version: { major: 1 }, fields: { statusSeatAdjustmentDR: { event: { id: 0x8003, groups: [1] } } } }));
// the kinds
assert.strictEqual(S.kindOf('SeatAdjustment'), 'seat'); assert.strictEqual(S.kindOf('Sitzverstellung'), 'seat');
assert.strictEqual(S.kindOf('statusSeatHeatingDR'), null, 'not the seat heating'); assert.strictEqual(S.kindOf('BeltContactSeatOccupancy'), null, 'not the belt');
assert.strictEqual(S.kindOf('CentralLockingAndDoorLock'), 'door'); assert.strictEqual(S.kindOf('statusTerminal'), 'power');
const oap = path.join(tmp, 'oap'), r = S.find(catFile, oap);
assert.deepStrictEqual(r.list.map((x) => x.name + ':' + x.kind), ['de.bmw.body.SeatAdjustment:seat', 'de.bmw.body.SeatMemoryControl:seat', 'de.bmw.infotainment.misc.SeatFunction:seat',
    'de.bmw.body.DoorsWindowsRoofMirrors:door', 'de.bmw.powertrain.VehicleCondition:power'], 'seats first, then doors and power; not the climate or the belt: ' + r.list.map((x) => x.name));
assert.deepStrictEqual(S.methodsOf(cat.interfaces[0]), [{ name: 'requestMemoryRecallDR', id: 3, args: ['memorySlot', 'seat'] }, { name: 'requestSeatMoveDR', id: 4, args: ['axis', 'direction'] }]);
const c = new S.SeatCheck(catFile, oap), specs = c.start();
assert.deepStrictEqual(specs, ['0x5560:1:1:1:0x8001:f', '0x5560:1:1:1:0x8002:f', '0xb547:1:1:1:0x8003:f', '0x5530:1:1:2:0x8010:f', '0x7001:1:2:3:0x8020:f'],
    'members subscribed; an interface found by a member: that member only (not speed): ' + specs);
c.line('ok', 1000); c.line('av 0x5560 1 1', 1000);
for (let i = 0; i < 8; i++) c.line('ev 0x5560 0x8002 ' + ('0' + i).slice(-2) + '00', 2000 + i * 100);   // a counter byte
c.line('ev 0x5560 0x8002 0901', 3000); c.line('ev 0x5530 0x8010 01', 3500);
const t = c.text(4000);
assert(/methods: requestMemoryRecallDR 0x0003\(memorySlot, seat\), requestSeatMoveDR 0x0004\(axis, direction\)/.test(t), 'the methods, ids, arguments: ' + t);
assert(/\(not subscribed\) \[seat\] de\.bmw\.body\.SeatMemoryControl  0x5561  v1/.test(t) && /methods: storeMemory 0x0001, recallMemory 0x0002\(slot\)/.test(t), 'a methods-only interface listed');
assert(/\[seat\] de\.bmw\.body\.SeatAdjustment  0x5560  v1  instances 1  offered \{"1":true\}/.test(t));
assert(/SeatAdjustment\.statusMemoryButtonDR \.\.01/.test(t), 'the busy byte masked'); assert(/DoorsWindowsRoofMirrors\.CentralLockingAndDoorLock 01/.test(t));
assert(!/Climate|BeltContact/.test(t), 'no climate, no belt');
assert.deepStrictEqual(c.status(), { on: true, child: 'registered', found: 5, methods: 4, specs: 5, values: 2, changes: c.changes.length });
c.stop(); assert.strictEqual(c.on, false); assert.strictEqual(c.text(), c.last, 'the last text kept'); assert(/statusMemoryButtonDR/.test(c.text()));
{ const n = new S.SeatCheck(path.join(tmp, 'nope.json'), path.join(tmp, 'none')); assert.deepStrictEqual(n.start(), []); assert(/NO catalog, 0 interfaces, 0 matching/.test(n.text())); }
// the helper: the socket, the check while asked, the page, nothing sent to the car
(async () => {
    const bin = path.join(tmp, 'fake-someip'), sent = path.join(tmp, 'stdin.txt'), argsFile = path.join(tmp, 'args.txt');
    fs.writeFileSync(bin, '#!/usr/bin/env node\nconst fs=require("fs");fs.writeFileSync(' + JSON.stringify(argsFile) + ',process.argv.slice(2).join(" "));console.log("ok");setTimeout(()=>console.log("ev 0x5530 0x8010 01"),100);process.stdin.on("data",d=>fs.appendFileSync(' + JSON.stringify(sent) + ',d));process.stdin.on("end",()=>process.exit(0));setInterval(()=>{},1000);\n', { mode: 0o755 });
    Object.assign(process.env, { SEATS_SOMEIP: bin, SEATS_CATALOG: catFile, SEATS_OAP_ROOT: oap, SEATS_HELPER_DIR: path.join(tmp, 'run'), SEATS_PORT: '28890', PATH: tmp + ':' + process.env.PATH });
    fs.writeFileSync(path.join(tmp, 'nft'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });   // no firewall here
    const helper = require(path.join(H, 'seats-helper'));
    assert.strictEqual(helper.VERSION, JSON.parse(fs.readFileSync(path.join(H, 'component.json'), 'utf8')).version);
    const server = helper.serveSocket(); await new Promise((r) => setTimeout(r, 100));
    const s = net.createConnection(path.join(tmp, 'run', 'seats.sock')); let got = [], buf = '';
    s.setEncoding('utf8'); s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { got.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } });
    await new Promise((r) => s.on('connect', r)); await new Promise((r) => setTimeout(r, 100));
    assert.strictEqual(got[0].t, 'seats'); assert.strictEqual(got[0].check.on, false, 'nothing runs until asked'); assert.strictEqual(got[0].page.listening, false);
    s.write(JSON.stringify({ t: 'cmd', check: true }) + '\n'); await new Promise((r) => setTimeout(r, 1400));
    const m = got[got.length - 1]; assert(m.check.on && m.check.found === 5 && m.check.specs === 5 && m.page.listening, JSON.stringify(m));
    assert.strictEqual(fs.readFileSync(argsFile, 'utf8'), specs.join(' '), 'the reader got the specs');
    const page = await new Promise((resolve, reject) => http.get('http://127.0.0.1:28890/seats.txt', (res) => { let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => resolve({ code: res.statusCode, b })); }).on('error', reject));
    assert.strictEqual(page.code, 200); assert(/CentralLockingAndDoorLock 01/.test(page.b) && /requestMemoryRecallDR/.test(page.b), page.b);
    const post = await new Promise((resolve) => { const q = http.request({ host: '127.0.0.1', port: 28890, path: '/seats.txt', method: 'POST' }, (res) => resolve(res.statusCode)); q.end(); });
    assert.strictEqual(post, 405, 'GET only');
    // not asked for 5 s: the check ends, the page closes, seats.txt kept
    await new Promise((r) => setTimeout(r, 6500));
    const e = got[got.length - 1]; assert(!e.check.on && !e.page.listening && e.saved, JSON.stringify(e)); assert(/CentralLockingAndDoorLock 01/.test(helper.seatsText()));
    // asked to stop at once
    s.write(JSON.stringify({ t: 'cmd', check: true }) + '\n'); await new Promise((r) => setTimeout(r, 300)); assert(helper.check.on);
    s.write(JSON.stringify({ t: 'cmd', check: false }) + '\n'); await new Promise((r) => setTimeout(r, 300)); assert(!helper.check.on && !helper.page.server);
    // the app gone: nothing left running
    s.destroy(); await new Promise((r) => setTimeout(r, 300)); assert.strictEqual(helper.clients.size, 0);
    // nothing was written to the car: the reader's input is empty (it only subscribes)
    await new Promise((r) => setTimeout(r, 1500)); assert.strictEqual(fs.existsSync(sent) ? fs.readFileSync(sent, 'utf8') : '', '', 'nothing sent to the reader');
    // the component installs what it runs
    const comp = JSON.parse(fs.readFileSync(path.join(H, 'component.json'), 'utf8'));
    ['seats-helper.js', 'seat-check.js', 'seats-someip'].forEach((f) => assert(comp.files.some((x) => x.path === f) && fs.existsSync(path.join(H, f)), f));
    assert(!/redline-lead|\.\.\/redline/.test(fs.readFileSync(path.join(H, 'seats-helper.js'), 'utf8').split('\n').filter((l) => /require\(/.test(l)).join('\n')), 'no HUD Redline module used');
    server.close(); fs.rmSync(tmp, { recursive: true, force: true });
    console.log('PASS: seats-helper 0.1.0: seat check (methods listed, read only, changes in order), its page only while asked, nothing sent to the car');
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
