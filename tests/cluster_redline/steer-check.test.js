'use strict';
// helper 0.14.15 / app 1.6.13 (the user: the steering wheel's yellow / red light on the HUD?): a value check: while the probe
// log is on the explore subscribes only the driving assistant's interfaces and keeps each change in order (busy bytes
// masked) for probe.txt, to match the yellow and red light to their bytes.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const repo = path.join(__dirname, '../..'), { Explore } = require(repo + '/native/redline-lead/explore');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'steer-'));
try {
  const big = {}; for (let i = 0; i < 30; i++) big['statusOther' + i] = { notifier: { id: 0x8100 + i, eventgroups: [1] } };
  Object.assign(big, { displayDriverAssistenceSystemLongitudinalGuidance: { notifier: { id: 0x8002, eventgroups: [2] } }, displayDrivingAssistentSystemsMode: { notifier: { id: 0x8044, eventgroups: [1] } }, statusFAS: { notifier: { id: 0x8043, eventgroups: [1] } } });
  const cat = { interfaces: [
    { name: 'de.bmw.dass.HMIControlAD', serviceId: 0x3169, version: { major: 1 }, instances: { '1': 1 }, fields: { statusHmi: { notifier: { id: 0x8001, eventgroups: [1] } } }, events: { warningAD: { eventId: 0x8005, eventgroups: [2] } } },
    { name: 'de.bmw.infotainment.fasus.FASuS', serviceId: 0xb50e, version: { major: 1 }, instances: { '1': 1 }, fields: big },
    { name: 'de.bmw.dass.AssistedDrivingViewFunctionInput', serviceId: 0x3505, version: { major: 1 }, events: { assistedDrivingViewFunctionInputIbVip: { eventId: 0x8001, eventgroups: [1] } } },
    { name: 'de.bmw.body.Light', serviceId: 0x5532, version: { major: 1 }, instances: { '1': 1 }, fields: { Indicators: { event: { id: 0x8001, groups: [1] } } } }] };
  fs.writeFileSync(path.join(tmp, 'cat.json'), JSON.stringify(cat));
  const e = new Explore(path.join(tmp, 'cat.json'), path.join(tmp, 'none')); e.mode = 'steer'; const sp = e.start();
  ['0x3169:1:1:1:0x8001:f', '0x3169:1:1:2:0x8005', '0xb50e:1:1:2:0x8002:f', '0xb50e:1:1:1:0x8044:f', '0xb50e:1:1:1:0x8043:f', '0x3505:1:1:1:0x8001'].forEach((s) => assert(sp.includes(s), s + ' in ' + sp.join(' ')));
  assert(!sp.some((s) => /^0x5532/.test(s)), 'not the lights'); assert(!sp.some((s) => /0x81(0|1)/.test(s.split(':')[4])), 'a large interface: only its matching members');
  // a counter in byte 0, the warning in byte 2: none, yellow, red, none
  let t = 1000; const send = (w, n) => { for (let i = 0; i < n; i++) { e.line('ev 0x3169 0x8005 ' + (t % 256).toString(16).padStart(2, '0') + '00' + w, t); t += 100; } };
  send('00', 8); send('01', 4); send('02', 4); send('00', 4);
  const txt = e.text(), sec = txt.slice(txt.indexOf('## steering wheel'), txt.indexOf('## redline-someip'));
  assert(/driving assistant and night interfaces in the car's catalog/.test(txt));
  const rows = sec.split('\n').filter((l) => /HMIControlAD\.warningAD /.test(l));
  assert(rows.some((l) => / \.\.0001$/.test(l)) && rows.some((l) => / \.\.0002$/.test(l)), 'yellow and red stand out:\n' + sec); assert(rows.length <= 12, 'not each counter step');
  // the normal explore leaves them out (its own matches only)
  const n = new Explore(path.join(tmp, 'cat.json'), path.join(tmp, 'none')); assert(!n.start().some((s) => /^0x3169|^0x3505/.test(s)));
  // the helper takes 'steer'; the app asks for it with the probe log and keeps the probe on for it
  const lead = fs.readFileSync(repo + '/native/redline-lead/redline-lead.js', 'utf8'), w = fs.readFileSync(repo + '/apps/cluster_redline/worker.js', 'utf8');
  assert(/c\.explore === 'steer'/.test(lead) && /explore\.mode = exploreWanted === 'steer' \? 'steer' : null;/.test(lead));
  assert(/config\.probeLog === 'on' \? \['steer'\] : \[\]/.test(w) && /cmd\.explore = probeLogOn \? 'steer' : false;/.test(w));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('PASS: steering wheel warning check (helper 0.14.15): the driving assistant only, its changes in order, busy bytes masked');
