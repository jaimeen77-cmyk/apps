'use strict';
// helper 0.14.26 / app 1.6.40 (the user: a seat belt alert on the HUD): a value check: with the probe log on (the steering
// wheel check's explore) every seat belt and seat occupancy member is subscribed first, only those of a big interface,
// and each change kept in order in probe.txt's own list.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const repo = path.join(__dirname, '../..'), { Explore, BELT } = require(repo + '/native/redline-lead/explore');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'belt-'));
try {
  const f = (id) => ({ notifier: { id, eventgroups: [1] } });
  const cat = { interfaces: [
    { name: 'de.bmw.infotainment.vehicle.CDS2', serviceId: 0xb514, version: { major: 1 }, instances: { '1': 1 }, fields: { statusBeltContacts2: f(0x8001), statusChildSafetyLock: f(0x8002), statusInjectionVolume: f(0x8003) } },
    { name: 'de.bmw.dass.BeltContactSeatOccupancy', serviceId: 0x3530, version: { major: 1 }, instances: { '1': 1 }, fields: { StatusActivationSeatbeltReminder: f(0x8001), StatusBeltContactSeatOccupying: f(0x8002) } },
    { name: 'de.bmw.body.Light', serviceId: 0x5532, version: { major: 1 }, instances: { '1': 1 }, fields: { LowBeam: f(0x8003) } },
    { name: 'de.bmw.dass.HMIControlAD', serviceId: 0x3169, version: { major: 1 }, instances: { '1': 1 }, fields: { statusHmi: f(0x8001) } }] };
  fs.writeFileSync(path.join(tmp, 'cat.json'), JSON.stringify(cat));
  assert(BELT.test('statusBeltContacts2') && BELT.test('StatusBeltContactSeatOccupying') && BELT.test('statusSeatOccupancy') && !BELT.test('statusChildSafetyLock'));
  const e = new Explore(path.join(tmp, 'cat.json'), path.join(tmp, 'none')); e.mode = 'steer'; const sp = e.start();
  ['0xb514:1:1:1:0x8001:f', '0x3530:1:1:1:0x8001:f', '0x3530:1:1:1:0x8002:f', '0x5532:1:1:1:0x8003:f', '0x3169:1:1:1:0x8001:f'].forEach((s) => assert(sp.includes(s), s + ' in ' + sp.join(' ')));
  ['0xb514:1:1:1:0x8002:f', '0xb514:1:1:1:0x8003:f'].forEach((s) => assert(!sp.includes(s), 'only the belt members of CDS2: ' + s));
  assert(sp.indexOf('0x3530:1:1:1:0x8002:f') < sp.indexOf('0x5532:1:1:1:0x8003:f'), 'the belt ones first');
  let t = 1000; const send = (k, v, n) => { for (let i = 0; i < n; i++) { e.line('ev ' + k + ' ' + v, t); t += 100; } };
  send('0xb514 0x8001', '0001', 2); send('0xb514 0x8001', '0101', 2); send('0x3530 0x8002', 'f0e0f0f0a8', 2); send('0x5532 0x8003', '0100014200ff0f', 2);
  const txt = e.text(), sec = txt.slice(txt.indexOf('## seat belt'), txt.indexOf('## redline-someip'));
  assert(/CDS2\.statusBeltContacts2 0001/.test(sec) && /CDS2\.statusBeltContacts2 0101/.test(sec) && /BeltContactSeatOccupancy\.StatusBeltContactSeatOccupying f0e0f0f0a8/.test(sec), sec);
  assert(!/LowBeam/.test(sec), 'the night ones in their own list');
  assert(/Light\.LowBeam/.test(txt.slice(txt.indexOf('## headlight'), txt.indexOf('## seat belt'))));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('PASS: seat belt / occupancy check (helper 0.14.26): belt members first, only those of CDS2, their changes in order');
