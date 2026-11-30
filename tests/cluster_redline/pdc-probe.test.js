'use strict';
// redline-lead 0.10.2: pdc-probe.txt, the parking distance services listened to (read only) for a minute.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const {PdcProbe,describe,specs,PROBE_MS}=require('../../native/redline-lead/pdc-probe');
const d=fs.mkdtempSync(path.join(os.tmpdir(),'pdc-')),dir=path.join(d,'oap_12227','someipInterfaces');fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'de_bmw_dass_ParkDistanceInformation.json'),JSON.stringify({name:'ParkDistanceInformation',serviceId:0x3A10,version:{major:1,minor:0},instances:{'1':1},
 fields:{FrontDistanceNotificationPDC2:{notifier:{id:0x8001,groups:[1]},schema:{t:'UInt8'}},RearDistanceNotificationPDC2:{notifier:{id:0x8002,groups:[1]}}},events:{}}));
fs.writeFileSync(path.join(dir,'de_bmw_other_Thing.json'),JSON.stringify({name:'Thing',serviceId:1,fields:{}}));
const ifs=describe(d);assert.strictEqual(ifs.length,1,'only the parking service');assert.strictEqual(ifs[0].items.length,2);
assert.deepStrictEqual(specs(ifs),['0x3a10:1:1:1:0x8001,0x8002:f'],'one spec: both fields of group 1');
// a fake subscriber: prints availability and two notifications
const bin=path.join(d,'fake.sh');fs.writeFileSync(bin,'#!/bin/sh\necho ok\necho "av 0x3a10 1 1"\necho "ev 0x3a10 0x8001 0a14"\necho "ev 0x3a10 0x8002 ff00"\necho "ev 0x3a10 0x8001 0a10"\ncat >/dev/null\n');fs.chmodSync(bin,0o755);
let t=1000;const p=new PdcProbe(d,()=>t,bin);
const first=p.read().toString();assert(/Listening: 60 s left/.test(first),'the first fetch starts it');
setTimeout(()=>{
 t+=5000;const mid=p.read().toString();assert(/received 2/.test(mid)&&/first1 0a14/.test(mid)&&/latest 0a10/.test(mid)&&/offered: yes/.test(mid),'what came:\n'+mid);
 assert(/layout \{"t":"UInt8"\}/.test(mid),'its layout');
 t+=PROBE_MS;p.finish(p.run);const done=p.read().toString();assert(/Done/.test(done),'kept when done');
 console.log('PASS: pdc-probe: the parking services found in the car\'s descriptions, one read-only subscription, what came (count, first, latest, offered) and each layout, started by the first fetch and kept when done');
 process.exit(0);
},700);
