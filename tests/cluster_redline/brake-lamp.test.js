'use strict';
// redline-lead 0.13.1 (value check, the user: is the car braking while ACC drives?): the exterior lamps and the stability
// control's StabilizationManagement subscribed with the explore; their changes kept in order, busy bytes masked.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const {Explore,BUSY}=require('../../native/redline-lead/explore');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'brake-'));
const cat={interfaces:[{name:'de.bmw.body.Light',serviceId:0x5532,version:{major:1},instances:{'1':1},fields:{Indicators:{event:{id:0x8001,groups:[1]}},LampExterior:{event:{id:0x8002,groups:[2]}},LampExterior2:{event:{id:0x8004,groups:[4]}}}},
 {name:'de.bmw.chassis.VehicleStabilizationManagement',serviceId:0x7534,version:{major:1},instances:{'1':1},fields:{StabilizationManagement:{event:{id:0x8002,groups:[2]}},StandStillFunction:{event:{id:0x8003,groups:[3]}}}}]};
fs.writeFileSync(path.join(tmp,'cat.json'),JSON.stringify(cat));
const e=new Explore(path.join(tmp,'cat.json'),path.join(tmp,'none'));const sp=e.start();
for(const s of ['0x5532:1:1:2:0x8002:f','0x5532:1:1:4:0x8004:f','0x7534:1:1:2:0x8002:f'])assert(sp.includes(s),s+' in '+sp.join(' '));
assert.strictEqual(sp.length,new Set(sp).size,'each once');
// a counter in byte 0 (changes every time), the brake lamp in byte 2 (00 / 10)
let t=1000;const send=(brake,n)=>{for(let i=0;i<n;i++){e.line('ev 0x5532 0x8002 '+(t%256).toString(16).padStart(2,'0')+'f9'+(brake?'10':'00')+'13',t);t+=100;}};
send(false,10);send(true,5);send(false,5);send(true,5);send(false,5);
e.line('ev 0x7534 0x8002 0001',t);e.line('ev 0x7534 0x8002 0101',t+50);
const txt=e.text(),sec=txt.slice(txt.indexOf('## brake'),txt.indexOf('## redline-someip (parking)'));
const lamp=sec.split('\n').filter(l=>/Light\.LampExterior /.test(l));
assert(lamp.some(l=>/ \.\.f91013$/.test(l))&&lamp.some(l=>/ \.\.f90013$/.test(l)),'masked counter, the brake byte stands out:\n'+sec);
assert(lamp.length<=12,'not every counter step ('+lamp.length+')');
assert(/VehicleStabilizationManagement\.StabilizationManagement 0101/.test(sec),'the stability control too');
assert(/bytes 0x5532 0x8002: \.\. f9 00\/10 13/.test(sec),'the byte summary:\n'+sec);
console.log('PASS: redline-lead 0.13.1 brake value check: exterior lamps and StabilizationManagement subscribed once, their changes in order with busy bytes masked, a byte summary');
