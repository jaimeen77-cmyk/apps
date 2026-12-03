'use strict';
// redline-lead 0.11.3 (the user: the car's PDC shows side alarms, but PDCFunctions is not offered): the parking
// interfaces of the car's whole catalog found (by name, or a member's), subscribed read only on their instances, and every
// value that comes kept for probe.txt with the different ones seen.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const {Explore,find,walk,members}=require('../../native/redline-lead/explore');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'explore-'));
// a catalog of nested descriptions, as the head unit's is not known: found wherever they sit
const cat={version:3,interfaces:[
 {name:'de.bmw.dass.parking.SideProtectionInfo',serviceId:0x3550,version:{major:2,minor:0},instances:{'1':1,'2':1},fields:{sideDistanceLeft:{event:{id:0x8001,groups:[3]}},sideDistanceRight:{notifier:{eventId:0x8002}}},events:{}},
 {name:'de.bmw.infotainment.climate.Climate',serviceId:0xb511,version:{major:1},fields:{temp:{event:{id:0x8001,groups:[1]}}}},
 {name:'de.bmw.chassis.Misc',serviceId:0x1234,version:{major:1},fields:{},events:{obstacleWarning:{id:0x8005,groups:[2]}}}],
 more:{deep:{'de.bmw.dass.XView3D':{serviceId:0x3003,version:{major:1},fields:{ObstacleIdentification:{event:{id:0x800a,groups:[4]}}}}}}};
const catFile=path.join(tmp,'someip-interfaces.json');fs.writeFileSync(catFile,JSON.stringify(cat));
const app=path.join(tmp,'oap','oap_12206','someipInterfaces');fs.mkdirSync(app,{recursive:true});
fs.writeFileSync(path.join(app,'de_bmw_dass_ParkDistanceInformation.json'),JSON.stringify({name:'ParkDistanceInformation',serviceId:13618,version:{major:1},instances:{'1':1},fields:{RearDistanceNotificationPDC2:{event:{id:32772,groups:[2]}}}}));
assert.strictEqual(walk(cat,[],'').length,4);
const r=find(catFile,path.join(tmp,'oap'));
assert.deepStrictEqual(r.list.map(x=>x.name),['de.bmw.chassis.Misc','de.bmw.dass.ParkDistanceInformation','de.bmw.dass.XView3D','de.bmw.dass.parking.SideProtectionInfo'],'by name (park, XView) or a member (obstacle); not the climate');
assert.deepStrictEqual(members(cat.interfaces[0]),[{kind:'field',name:'sideDistanceLeft',id:0x8001,group:3},{kind:'field',name:'sideDistanceRight',id:0x8002,group:2}]);
const e=new Explore(catFile,path.join(tmp,'oap')),specs=e.start();
assert(specs.includes('0x3550:1:2:3:0x8001:f')&&specs.includes('0x3550:2:2:3:0x8001:f'),'each instance described: '+specs);assert(specs.includes('0x1234:1:1:2:0x8005'),'an event without :f');assert(specs.includes('0x3003:1:1:4:0x800a:f'));
e.line('ok');e.line('av 0x3550 1 1');['0a0b','0a0b','0c0d'].forEach(h=>e.line('ev 0x3550 0x8001 '+h));
const t=e.text();assert(/SideProtectionInfo  0x3550  v2  instances 1,2  offered \{"1":true\}/.test(t)&&/0x3550 0x8001 SideProtectionInfo\.sideDistanceLeft: 3 last 0c0d/.test(t)&&/2x 0a0b/.test(t)&&/1x 0c0d/.test(t),t);
// no catalog, no app descriptions: nothing, said so
const none=new Explore(path.join(tmp,'nope.json'),path.join(tmp,'nothing'));assert.deepStrictEqual(none.start(),[]);assert(/no catalog, 0 interfaces, 0 matching/.test(none.text()));
// (0.11.5) the user's catalog: 40 parking interfaces sorted before FASuS, whose side protection came after the first 16
{const big={list:[]};for(let i=0;i<40;i++)big.list.push({name:'de.bmw.dass.parking.Aaa'+String(i).padStart(2,'0'),serviceId:0x3100+i,version:{major:1},fields:{x:{event:{id:0x8001,groups:[1]}}}});
 const fasus={name:'de.bmw.infotainment.fasus.FASuS',serviceId:0xb50e,version:{major:1},instances:{'1':1},fields:{statusDistanceSideProtectionLeft:{event:{id:0x8022,groups:[1]}},statusDistanceSideProtectionRight:{event:{id:0x8023,groups:[1]}},statusPDCDistanceRear2:{event:{id:0x8027,groups:[1]}},parkingSystemActivation3:{}}};
 for(let i=0;i<25;i++)fasus.fields['other'+i]={event:{id:0x8100+i,groups:[1]}};big.list.push(fasus);
 big.list.push({name:'de.bmw.infotainment.telematic.usso.USSO',serviceId:0xfa03,version:{major:1},fields:{loggedIn:{event:{id:0x8004,groups:[4]}}}});
 const f2=path.join(tmp,'big.json');fs.writeFileSync(f2,JSON.stringify(big));const x=new Explore(f2,path.join(tmp,'none')),sp=x.start();
 assert.deepStrictEqual(sp.slice(0,3),['0xb50e:1:1:1:0x8022:f','0xb50e:1:1:1:0x8023:f','0xb50e:1:1:1:0x8027:f'],'the side members first: '+sp.slice(0,4));
 assert(!sp.some(v=>/^0xb50e:1:1:1:0x81/.test(v)),'not the large interface\'s other members');assert(!x.found.list.some(f=>/USSO/.test(f.name)),'not USSO (uss dropped)');
 assert(x.subscribed.includes('de.bmw.infotainment.fasus.FASuS'));assert(/\(not subscribed\) de\.bmw\.dass\.parking\.Aaa/.test(x.text()),'the ones past 32 said so');}
// (0.11.7) another user's car: the light module offered but its indicator fields silent; the turn signal looked for in the
// light module (by name) and in any member named as a turn signal, those first, a large interface only its matching members
{const big={list:[]};for(let i=0;i<40;i++)big.list.push({name:'de.bmw.dass.parking.Aaa'+String(i).padStart(2,'0'),serviceId:0x3100+i,version:{major:1},fields:{x:{event:{id:0x8001,groups:[1]}}}});
 const light={name:'de.bmw.body.Light',serviceId:0xb05a,version:{major:2},fields:{StatusFunctionsIndicators:{event:{id:0x8010,groups:[1]}},StatusFunctionsIndicators3:{event:{id:0x8030,groups:[3]}},statusHazardWarning:{event:{id:0x8031,groups:[3]}}}};
 for(let i=0;i<25;i++)light.fields['lamp'+i]={event:{id:0x8100+i,groups:[1]}};big.list.push(light);
 big.list.push({name:'de.bmw.infotainment.vehicle.Vehicle9',serviceId:0xb599,version:{major:1},fields:{statusTurnSignalLever:{event:{id:0x8007,groups:[2]}},speed:{event:{id:0x8001,groups:[1]}}}});
 const f3=path.join(tmp,'turn.json');fs.writeFileSync(f3,JSON.stringify(big));const x=new Explore(f3,path.join(tmp,'none')),sp=x.start();
 assert.deepStrictEqual(sp.slice(0,4),['0xb05a:1:2:1:0x8010:f','0xb05a:1:2:3:0x8030:f','0xb05a:1:2:3:0x8031:f','0xb599:1:1:2:0x8007:f'],'the turn signal candidates first: '+sp.slice(0,5));
 assert(!sp.some(v=>/^0xb05a:1:2:1:0x81/.test(v)),'not the light module\'s other lamps');assert(x.subscribed.includes('de.bmw.body.Light')&&x.subscribed.includes('de.bmw.infotainment.vehicle.Vehicle9'));
 x.line('ev 0xb05a 0x8030 0102');x.line('ev 0xb05a 0x8030 0201');assert(/0xb05a 0x8030 Light\.StatusFunctionsIndicators3: 2 last 0201/.test(x.text()),'its values in probe.txt');}
fs.rmSync(tmp,{recursive:true,force:true});
console.log('PASS: redline-lead 0.11.3 explore: the parking interfaces of the catalog found (by name or member, nested), subscribed on their instances read only, their values with the different ones in probe.txt');
