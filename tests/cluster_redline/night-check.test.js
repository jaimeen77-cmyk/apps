'use strict';
// helper 0.14.16 / app 1.6.17 (the user: the HUD colour by night?): a value check: with the steering wheel check (probe log
// on) the low beam, the light switch, the light sensor's brightness and the map's day / night are subscribed, only those
// members, and each change is kept in order for probe.txt.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const repo = path.join(__dirname, '../..'), { Explore } = require(repo + '/native/redline-lead/explore');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'night-'));
try {
  const f = (id) => ({ notifier: { id, eventgroups: [1] } });
  const cat = { interfaces: [
    { name: 'de.bmw.body.Light', serviceId: 0x5532, version: { major: 1 }, instances: { '1': 1 }, fields: { Indicators: f(0x8001), LampExterior: f(0x8002), LowBeam: f(0x8003), statusOperationLightExterior: f(0x8009) } },
    { name: 'de.bmw.body.LightSensor', serviceId: 0x5533, version: { major: 1 }, instances: { '1': 1 }, fields: { FogUpWindowFront: f(0x8001), StatusBrightnessEnvironment: f(0x8002), statusBrightnessPrefield: f(0x8003) } },
    { name: 'de.bmw.infotainment.navigation.map.MapSettings', serviceId: 0xa100, version: { major: 2 }, instances: { '1': 1 }, fields: { dayNightMode: f(0x8004), routeFocusOn: f(0x8005) } },
    { name: 'de.bmw.dass.HMIControlAD', serviceId: 0x3169, version: { major: 1 }, instances: { '1': 1 }, fields: { statusHmi: f(0x8001) } }] };
  fs.writeFileSync(path.join(tmp, 'cat.json'), JSON.stringify(cat));
  const e = new Explore(path.join(tmp, 'cat.json'), path.join(tmp, 'none')); e.mode = 'steer'; const sp = e.start();
  ['0x5532:1:1:1:0x8003:f', '0x5532:1:1:1:0x8009:f', '0x5533:1:1:1:0x8002:f', '0x5533:1:1:1:0x8003:f', '0xa100:1:2:1:0x8004:f', '0x3169:1:1:1:0x8001:f'].forEach((s) => assert(sp.includes(s), s + ' in ' + sp.join(' ')));
  ['0x5532:1:1:1:0x8001:f', '0x5532:1:1:1:0x8002:f', '0x5533:1:1:1:0x8001:f', '0xa100:1:2:1:0x8005:f'].forEach((s) => assert(!sp.includes(s), 'only the night members: ' + s));
  assert(sp.indexOf('0x5532:1:1:1:0x8003:f') < sp.indexOf('0x3169:1:1:1:0x8001:f'), 'the night ones first');
  let t = 1000; const send = (k, v, n) => { for (let i = 0; i < n; i++) { e.line('ev ' + k + ' ' + v, t); t += 100; } };
  send('0x5532 0x8003', '0100014200ff0f', 3); send('0x5532 0x8003', '0101014200ff0f', 3); send('0xa100 0x8004', '01', 2); send('0x3169 0x8001', '05', 2);
  const txt = e.text(), sec = txt.slice(txt.indexOf('## headlight / night'), txt.indexOf('## redline-someip'));
  assert(/Light\.LowBeam 0100014200ff0f/.test(sec) && /Light\.LowBeam 0101014200ff0f/.test(sec) && /MapSettings\.dayNightMode 01/.test(sec), sec);
  assert(!/HMIControlAD/.test(sec), 'the steering ones in their own list');
  assert(/HMIControlAD\.statusHmi 05/.test(txt.slice(txt.indexOf('## steering wheel'), txt.indexOf('## headlight'))));
  // the normal explore: not the night members of the map
  const n = new Explore(path.join(tmp, 'cat.json'), path.join(tmp, 'none')); assert(!n.start().some((s) => /^0xa100/.test(s)));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log('PASS: headlight / night check (helper 0.14.16): low beam, light switch, brightness, map day / night, in order');
