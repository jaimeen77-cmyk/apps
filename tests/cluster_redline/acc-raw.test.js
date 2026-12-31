'use strict';
// 1.4.18 (a user: HUD pictures gone with HUD · give way to ACC on, the ACC off): the bytes the ACC is read from are shown
// beside ACC on / off, on HUD · give way to ACC and on the Cluster tab, so another car's values can be found.
// Usage: node acc-raw.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});
const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
const texts=(live)=>{const out=[],cv=new Canvas(1600,520),t=cv.text.bind(cv);cv.text=(s,...a)=>{out.push(String(s));return t(s,...a);};page.draw(cv,'',live);return out.join(' | ');};
const live=(acc)=>({acc,outputs:{cluster:{requested:true,targetState:'shown'}}});
page.selectTab(1);assert(!page.keys().includes('hudYieldAcc'));page.carGo('cgHud','carAcc');page.activate();assert.strictEqual(page.open,'layout');   // (1.7.81) said where the area is placed
{const cv=new Canvas(1600,520);page.draw(cv,'',null);const c=cv.targets.find(t=>/ACC/.test(t.label));if(!page.layoutSelected.has('Acc'))(c.act||c.run)();}
let t=texts(live({asked:true,helper:'connected',on:true,raw:'13 00 20'}));
assert(/(ACC on|ACC 켜짐) \(13 00 20\)/.test(t),'HUD · give way to ACC: on, with its bytes: '+t);
t=texts(live({asked:true,helper:'connected',on:false,raw:'00 00 00'}));assert(/(ACC off|ACC 꺼짐) \(00 00 00\)/.test(t),'off, with its bytes');
t=texts(live({asked:true,helper:'connected',on:false,raw:null}));assert(/ACC 신호 없음: 아직 받은 값 없음|No ACC signal: nothing received yet/.test(t)&&!/ACC off|ACC 꺼짐/.test(t),'(1.7.62) nothing received is not off: '+t);
t=texts(live({asked:true,helper:'connected',on:false,raw:null,offered:true}));assert(/아직 받은 값 없음|nothing received yet/.test(t),'offered, nothing came');
t=texts(live({asked:true,helper:'connected',on:false,raw:null,offered:false}));assert(/차가 제공하지 않음|does not offer it/.test(t),'not offered: '+t);
t=texts(live({asked:false,helper:'off',on:false}));assert(/ACC not read|ACC 안 읽음/.test(t),'not asked');
t=texts(null);assert(/waiting for the background app|백그라운드/.test(t)||/ACC/.test(t),'no state yet');
// the Cluster tab's line
assert(/(ACC on|ACC 켜짐) \(13 00 20\)/.test(page.clusterStatus.call(Object.assign(Object.create(page),{liveState:live({asked:true,helper:'connected',on:true,raw:'13 00 20'})}))),'Cluster now: with its bytes');
// the worker writes them as the helper decodes them (bytes 3-4 displayXCC, 5 the active function)
const src=require('fs').readFileSync(root+'/worker.js','utf8');assert(/raw: xcc && act/.test(src),'the worker passes the bytes on');
console.log('PASS: ACC on / off with the bytes read (HUD · give way to ACC, Cluster now), nothing when none read');
