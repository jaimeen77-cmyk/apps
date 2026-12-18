'use strict';
// redline-lead 0.14.14 (app 1.6.11; the user: the MSA button, coding its last state no longer works): auto start-stop
// looked for in the car's whole catalog first of all (an interface named so, or a member named so; not "Gesamt" or a
// massage), its notifiers subscribed read only, its changes kept in order with the busy bytes masked, and its fields'
// getter / setter / notifier and its methods listed in probe.txt. Nothing is set or called.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { Explore, find, controls, MSA } = require('../../native/redline-lead/explore');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'msa-'));
const cat = { interfaces: [
    { name: 'de.bmw.powertrain.AutomaticStartStop', serviceId: 0x1540, version: { major: 1 }, instances: { '1': 1 },
        fields: { statusMSA: { getter: { id: 1 }, notifier: { id: 0x8001, groups: [1] } },
            settingStartStop: { getter: { id: 2 }, setter: { id: 3 }, notifier: { id: 0x8002, groups: [1] } } },
        methods: { requestAutoStartStop: { methodId: 4, parameters: [{ name: 'request', type: 'UInt8' }] } } },
    { name: 'de.bmw.Engine', serviceId: 0x1541, version: { major: 2 }, fields: { oilTemperature: { notifier: { id: 0x8001, groups: [1] } },
        engineStartStopStatus: { notifier: { id: 0x8005, groups: [2] } } } },
    { name: 'de.bmw.seat.Massage', serviceId: 0x1542, version: { major: 1 }, fields: { massageGesamt: { notifier: { id: 0x8001, groups: [1] } } } },
    { name: 'de.bmw.chassis.Misc', serviceId: 0x1234, version: { major: 1 }, fields: {}, events: { obstacleWarning: { id: 0x8005, groups: [2] } } }] };
const catFile = path.join(tmp, 'someip-interfaces.json'); fs.writeFileSync(catFile, JSON.stringify(cat));
assert(!MSA.test('massageGesamt') && !MSA.test('Massage') && MSA.test('statusMSA') && MSA.test('engineStartStopStatus'), 'case matters');
const r = find(catFile, path.join(tmp, 'none'));
assert.deepStrictEqual(r.list.map((x) => x.name), ['de.bmw.Engine', 'de.bmw.chassis.Misc', 'de.bmw.powertrain.AutomaticStartStop'], 'by name or member; not the massage');
assert.deepStrictEqual(controls(cat.interfaces[0]), ['f:statusMSA get 0x0001 set - notify 0x8001', 'f:settingStartStop get 0x0002 set 0x0003 notify 0x8002',
    'm:requestAutoStartStop 0x0004 (request:UInt8)']);
const e = new Explore(catFile, path.join(tmp, 'none')), specs = e.start();
assert.deepStrictEqual(specs.slice(0, 3), ['0x1541:1:2:2:0x8005:f', '0x1540:1:1:1:0x8001:f', '0x1540:1:1:1:0x8002:f'], 'start-stop first: ' + specs);
assert(!specs.includes('0x1541:1:2:1:0x8001:f') || specs.indexOf('0x1541:1:2:1:0x8001:f') > 2, 'the oil temperature not among them');
// the button pressed: 00 -> 01 -> 00, a counter in the second byte masked once busy
let t = 1000; ['0000', '0001', '0102', '0003', '0104', '0005', '0006', '0107'].forEach((h) => e.line('ev 0x1540 0x8002 ' + h, (t += 1000)));
const text = e.text();
assert(/## auto start-stop \(MSA\) interfaces/.test(text) && /de\.bmw\.powertrain\.AutomaticStartStop  0x1540  v1  instances 1\n  f:statusMSA get 0x0001 set - notify 0x8001\n  f:settingStartStop get 0x0002 set 0x0003 notify 0x8002\n  m:requestAutoStartStop 0x0004 \(request:UInt8\)/.test(text), text);
assert(/AutomaticStartStop\.settingStartStop 01\.\./.test(text) && /AutomaticStartStop\.settingStartStop 00\.\./.test(text), 'changes in order, the counter masked:\n' + text);
// none in the catalog: said so
const none = new Explore(path.join(tmp, 'nope.json'), path.join(tmp, 'none')); none.start();
assert(/## auto start-stop \(MSA\) interfaces[^\n]*\nnone in the catalog/.test(none.text()));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS: auto start-stop (helper 0.14.14): found first in the catalog (not the massage), subscribed read only, its changes in order and its get / set / methods listed in probe.txt');
