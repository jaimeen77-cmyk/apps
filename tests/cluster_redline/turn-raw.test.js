'use strict';
// 1.4.22 (the user: the HUD turn signals show on no other body): the turn signal screen says what the car's light module
// gives (not in the software, a subscription error and its text, offered or not, the value as received), and the warning
// recording (QR log) writes the turn signal's value with each frame.
// Usage: node turn-raw.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{RoadLog}=require(root+'/road-log'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});
const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
const lines=s=>page.turnStatus.call(Object.assign(Object.create(page),{liveState:{turnSignal:s}})).join(' | ');
assert(/de\.bmw\.body\.Light/.test(lines({state:'not_installed'})),'not in the software: said so');
assert(/instance 1 not found/.test(lines({state:'error',error:'instance 1 not found'})),'a subscription error: its text');
assert(/(not offered by the car|차가 제공 안 함)/.test(lines({state:'subscribed',available:false,received:0})),'not offered');
assert(/(offered by the car|차가 제공함)/.test(lines({state:'subscribed',available:true,received:0})),'offered, nothing yet');
const got=lines({state:'subscribed',available:true,received:7,indicator:'right',raw:'{"controlIndicateDirection":2,"activeFunctionIndicateDirection":10}'});
assert(/7/.test(got)&&/control:2,active:10/.test(got),'received: the value, names shortened: '+got);
assert(/weird:9/.test(lines({state:'subscribed',received:1,indicator:'off',raw:'{"weird":9}'})),'another name: as it came');
assert(lines({state:'subscribed',received:1,indicator:'off',raw:'{"x":"'+'y'.repeat(200)+'"}'}).length<200,'a long value cut');
// the warning recording: the turn signal with each frame
{const files={};const fs={statSync:f=>{if(!(f in files))throw new Error('none');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},renameSync(){},unlinkSync(){}};
 const log=new RoadLog({fs,dir:'/d',clock:()=>0});log.frame({light:{at:1000,data:{id:3,arrow:0,dir:0,color:2,status:1}}},0,{turn:['left',3,'{"controlIndicateDirection":1}']});log.miss();
 const ls=files['/d/road-alerts.log'].trim().split('\n').map(l=>JSON.parse(l));assert(/tn: \[turn signal read/.test(ls[0].keys));assert.deepStrictEqual(ls[1].tn,['left',3,'{"controlIndicateDirection":1}']);}
assert(/turn: turnSignal\.raw \?/.test(require('fs').readFileSync(root+'/worker.js','utf8')),'the worker passes it');
console.log('PASS: the turn signal screen: not in the software, the error text, offered or not, the value as received; the warning recording writes it');
