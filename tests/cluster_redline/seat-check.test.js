'use strict';
// redline-lead 0.14.13 / app 1.5.110 (the user: a small Seats app without Comfort, found as root): the seat check lists the
// seat, door and ignition interfaces of the car's whole catalog with all their members and methods, subscribes their
// fields and events read only and keeps their changes in order for seats.txt. No method is called.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const repo=path.join(__dirname,'../..');
const S=require(path.join(repo,'native/redline-lead/seat-check'));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'seats-'));
const cat={interfaces:[
 {name:'de.bmw.body.SeatAdjustment',serviceId:0x5560,version:{major:1},instances:{'1':1},
  fields:{statusSeatPositionDR:{notifier:{eventId:0x8001,groups:[1]}},statusMemoryButtonDR:{event:{id:0x8002,groups:[1]}}},
  methods:{requestMemoryRecallDR:{id:0x0003,in:[{name:'memorySlot'},{name:'seat'}]},requestSeatMoveDR:{methodId:0x0004,inputs:{axis:{},direction:{}}}}},
 {name:'de.bmw.body.DoorsWindowsRoofMirrors',serviceId:0x5530,version:{major:1},fields:{CentralLockingAndDoorLock:{event:{id:0x8010,groups:[2]}}}},
 {name:'de.bmw.powertrain.VehicleCondition',serviceId:0x7001,version:{major:2},fields:{statusTerminal:{event:{id:0x8020,groups:[3]}},speed:{event:{id:0x8021,groups:[3]}}}},
 {name:'de.bmw.infotainment.climate.Climate',serviceId:0xb511,version:{major:1},fields:{statusSeatHeatingDR:{event:{id:0x8001,groups:[1]}}},methods:{requestSeatClimateSeatHeating:{id:0x29}}},
 {name:'de.bmw.dass.BeltContactSeatOccupancy',serviceId:0x3530,version:{major:1},fields:{StatusBeltContactSeatOccupying:{event:{id:0x8001,groups:[1]}}}},
 {name:'de.bmw.body.SeatMemoryControl',serviceId:0x5561,version:{major:1},methods:{storeMemory:{id:0x0001},recallMemory:{id:0x0002,arguments:['slot']}}}]};
const catFile=path.join(tmp,'someip-interfaces.json');fs.writeFileSync(catFile,JSON.stringify(cat));
// the kinds: seat words, not the belt, the occupancy, the seat climate
assert.strictEqual(S.kindOf('SeatAdjustment'),'seat');assert.strictEqual(S.kindOf('statusSeatHeatingDR'),null);assert.strictEqual(S.kindOf('BeltContactSeatOccupancy'),null);
assert.strictEqual(S.kindOf('CentralLockingAndDoorLock'),'door');assert.strictEqual(S.kindOf('statusTerminal'),'power');assert.strictEqual(S.kindOf('Sitzverstellung'),'seat');
const r=S.find(catFile,path.join(tmp,'none'));
assert.deepStrictEqual(r.list.map(x=>x.name+':'+x.kind),['de.bmw.body.SeatAdjustment:seat','de.bmw.body.SeatMemoryControl:seat','de.bmw.body.DoorsWindowsRoofMirrors:door','de.bmw.powertrain.VehicleCondition:power'],'seats first, then doors and power; not the climate or the belt: '+r.list.map(x=>x.name));
assert.deepStrictEqual(S.methodsOf(cat.interfaces[0]),[{name:'requestMemoryRecallDR',id:3,args:['memorySlot','seat']},{name:'requestSeatMoveDR',id:4,args:['axis','direction']}]);
const c=new S.SeatCheck(catFile,path.join(tmp,'none')),specs=c.start(1000);
assert.deepStrictEqual(specs,['0x5560:1:1:1:0x8001:f','0x5560:1:1:1:0x8002:f','0x5530:1:1:2:0x8010:f','0x7001:1:2:3:0x8020:f'],'members subscribed; a power interface found by a member: that member only (not speed): '+specs);
c.line('ok',1000);c.line('av 0x5560 1 1',1000);
// a counter byte that changes all the time is masked, so the button press stands out
for(let i=0;i<8;i++)c.line('ev 0x5560 0x8002 '+('0'+i).slice(-2)+'00',2000+i*100);
c.line('ev 0x5560 0x8002 0901',3000);c.line('ev 0x5530 0x8010 01',3500);
const t=c.text(4000);
assert(/methods: requestMemoryRecallDR 0x0003\(memorySlot, seat\), requestSeatMoveDR 0x0004\(axis, direction\)/.test(t),'the methods with their ids and arguments: '+t);
assert(/\(not subscribed\) \[seat\] de\.bmw\.body\.SeatMemoryControl  0x5561  v1/.test(t)&&/methods: storeMemory 0x0001, recallMemory 0x0002\(slot\)/.test(t),'a methods-only interface listed too');
assert(/\[seat\] de\.bmw\.body\.SeatAdjustment  0x5560  v1  instances 1  offered \{"1":true\}/.test(t));
assert(/SeatAdjustment\.statusMemoryButtonDR \.\.01/.test(t),'the busy byte masked: '+t);assert(/DoorsWindowsRoofMirrors\.CentralLockingAndDoorLock 01/.test(t));
assert(!/Climate|BeltContact/.test(t),'no climate, no belt');
assert.deepStrictEqual(c.status(),{child:'registered',found:4,specs:4,values:2,changes:c.changes.length});
c.stop();assert.strictEqual(c.on,false);assert.strictEqual(c.text(),c.last,'the last text kept');assert(/statusMemoryButtonDR/.test(c.text()));
// no catalog: said so
{const n=new S.SeatCheck(path.join(tmp,'nope.json'),path.join(tmp,'none'));assert.deepStrictEqual(n.start(),[]);assert(/NO catalog, 0 interfaces, 0 matching/.test(n.text()));}
// the helper: started by {seats: true}, its status in the message, seats.txt kept after it stops; nothing else sent
(async()=>{
 const bin=path.join(tmp,'fake-someip'),sent=path.join(tmp,'stdin.txt');
 fs.writeFileSync(bin,'#!/usr/bin/env node\nconsole.log("ok");setTimeout(()=>console.log("ev 0x5530 0x8010 01"),100);process.stdin.on("data",d=>require("fs").appendFileSync('+JSON.stringify(sent)+',d));process.stdin.on("end",()=>process.exit(0));setInterval(()=>{},1000);\n',{mode:0o755});
 process.env.REDLINE_SOMEIP=bin;process.env.REDLINE_BUS_MS='50';process.env.REDLINE_OAP_ROOT=path.join(tmp,'none');process.env.REDLINE_CATALOG=catFile;process.env.REDLINE_LEAD_DIR=path.join(tmp,'run');
 const lead=require(path.join(repo,'native/redline-lead/redline-lead'));assert.strictEqual(lead.VERSION,'0.14.13');
 assert.strictEqual(JSON.parse(lead.message(true)).seats,undefined,'not asked: not in the message');assert.strictEqual(lead.seatsText(),null,'no seats.txt yet');
 lead.command(JSON.stringify({t:'cmd',seats:true}));await new Promise(r=>setTimeout(r,800));
 const m=JSON.parse(lead.message(true)).seats;assert(m&&m.found===4&&m.specs===4,'running: '+JSON.stringify(m));
 assert(/CentralLockingAndDoorLock 01/.test(lead.seatsText()),lead.seatsText());
 const {Share}=require(path.join(repo,'native/redline-lead/share'));
 {const sh=new Share(()=>{},{read:()=>null});sh.logs=true;sh.seatsText=lead.seatsText;const out={};sh.serve({method:'GET',url:'/seats.txt'},{writeHead:(code)=>{out.c=code;},end:(b)=>{out.b=String(b);}});
  assert.strictEqual(out.c,200);assert(/seat check/.test(out.b));const pg={};sh.serve({method:'GET',url:'/'},{writeHead:()=>{},end:(b)=>{pg.b=String(b);}});assert(/seats\.txt 받기/.test(pg.b));}
 lead.syncSeats(false);assert.strictEqual(JSON.parse(lead.message(true)).seats,undefined,'stopped');assert(/CentralLockingAndDoorLock 01/.test(lead.seatsText()),'kept after it stopped');
 const comp=JSON.parse(fs.readFileSync(path.join(repo,'native/redline-lead/component.json'),'utf8'));assert(comp.files.some(f=>f.path==='seat-check.js'),'seat-check.js installed');
 // the app asks while its QR page switch is on; the switch is off at each app start
 const src=(f)=>fs.readFileSync(path.join(repo,'apps/cluster_redline',f),'utf8');
 assert(/if \(seatOn\) cmd\.seats = true;/.test(src('worker.js')));assert(/ctx\.settings\.get\('seatCheck'\) === 'on'\) ctx\.settings\.set\('seatCheck', 'off'\)/.test(src('main.js')));
 assert.strictEqual(require(path.join(repo,'apps/cluster_redline/policy')).settings({seatCheck:'on'}).seatCheck,'on');assert.strictEqual(require(path.join(repo,'apps/cluster_redline/policy')).settings({}).seatCheck,'off');
 // nothing was written to the car: the reader's input holds only its own lifecycle, no method call
 await new Promise(r=>setTimeout(r,300));const input=fs.existsSync(sent)?fs.readFileSync(sent,'utf8'):'';assert(!/call|method|0x0003|0x0004/i.test(input),'no method call: '+input);
 lead.kids.forEach(k=>{try{k.kill('SIGKILL');}catch(e){}});
 fs.rmSync(tmp,{recursive:true,force:true});
 console.log('PASS: redline-lead 0.14.13 seat check: the seat, door and ignition interfaces with their methods listed, subscribed read only, changes in order in seats.txt; the app asks while its QR switch is on');
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
