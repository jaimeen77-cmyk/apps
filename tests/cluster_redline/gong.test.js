'use strict';
// 1.4.37 (the user: a sound with the welcome greeting): the car's gong player (IGPCommand) tested from Settings per
// driver → Sound test: its sample sets listed on start, one gong played on request, only standing still, its number in
// requestGong's id-like member (the others first / zero), what was sent and what came back shown.
// Usage: node gong.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Gong,IFACE,params}=require(root+'/gong'),{SettingsPage}=require(root+'/settings-ui'),{settings}=require(root+'/policy'),spec=require(root+'/kit/app-spec.json');
assert.strictEqual(IFACE,'de.bmw.infotainment.gp.gongplayer.IGPCommand');
{const app=JSON.parse(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/app.json'),'utf8')),s=app.signals[IFACE];assert(s&&s._optional&&s._methods.join()==='getAllSampleSets,requestGong,stopGong','declared, optional, its methods');}
const def={methodId:3,in:{t:'Struct',e:[{n:'gongId',t:'UInt8'},{n:'priority',t:'Enum',e:{HIGH:2,LOW:5}},{n:'repeat',t:'Boolean'},{n:'sampleSet',t:'Enum',e:{A:0,B:7}}]}};
assert.deepStrictEqual(params(def,7),{gongId:7,priority:2,repeat:false,sampleSet:7});assert.deepStrictEqual(params(def,3).sampleSet,0,'a number the enum does not have: its first');assert.deepStrictEqual(params(null,3),{});
// (1.4.38) the user's car's shape: {id: 3, schema: {t: 'Struct', e: [...]}}, a text member with the first sample set's name
assert.deepStrictEqual(params({id:3,schema:{t:'Struct',e:[{n:'location',t:'Enum',e:{FRONT:1,ALL:0}},{n:'sampleSet',t:'String'},{n:'gongId',t:'UInt16'}]}},4,'SET1'),{location:0,sampleSet:'SET1',gongId:4});
(async()=>{
 const calls=[];const sig={loadConfig:i=>{if(i!==IFACE)throw new Error('none');return {methods:{getAllSampleSets:{methodId:16},requestGong:def,stopGong:{methodId:4}}};},
  proxy:async()=>({shutdown(){}}),onAvailable:async(p,fn)=>fn(true),on:async()=>{},call:async(p,m,a)=>{calls.push([m,a]);if(m==='getAllSampleSets')return {listSampleNames:[{sample:'SET1',name:'Chime'}]};return {accepted:true};}};
 const g=new Gong(sig,null,()=>1000);await g.start();
 assert.strictEqual(g.status().state,'ready');assert.deepStrictEqual(g.status().methods,['getAllSampleSets','requestGong','stopGong']);assert(/Chime/.test(g.status().sets),'listed on start');
 assert.strictEqual(await g.play(7,30),false);assert(/standing still/.test(g.status().result),'not while moving');assert(!calls.some(c=>c[0]==='requestGong'));
 assert.strictEqual(await g.play(7,0),true);assert.deepStrictEqual(calls.find(c=>c[0]==='requestGong')[1],{gongId:7,priority:2,repeat:false,sampleSet:7});assert(/^ok .*accepted/.test(g.status().result));assert(/gongId":7/.test(g.status().sent));
 // (1.4.38) parked with the speed not read: played (1.4.37 refused it on the user's car)
 assert.strictEqual(await g.play(5,null),true,'no speed known: played');
 // refused by the car: the error shown
 const bad=new Gong(Object.assign({},sig,{call:async(p,m)=>{if(m==='requestGong')throw new Error('access denied');return {};}}),null);await bad.start();await bad.play(1,0);assert(/^error access denied/.test(bad.status().result));
 const none=new Gong({loadConfig:()=>{throw new Error('no');}},null);await none.start();assert.strictEqual(none.status().state,'not_installed');
 // the settings: the number kept 0-255, the presses as times
 assert.strictEqual(settings({gongTestId:300}).gongTestId,255);assert.strictEqual(settings({gongTestId:-2}).gongTestId,0);assert.strictEqual(settings({}).gongTestAt,0);
 // the screen: Settings per driver → Sound test → - / + / Play / List again, back to Settings per driver
 const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 const {Canvas}=require(root+'/kit/canvas');const tap=id=>{const cv=new Canvas(1600,520);page.draw(cv,'',{gong:g.status()});const t=cv.targets.find(x=>x.id===id);assert(t,id);(t.run||t.act)();};
 page.open='driver';tap('driver-gong');assert.strictEqual(page.open,'gong');tap('gong-plus');tap('gong-plus');assert.strictEqual(values.gongTestId,2);tap('gong-minus');assert.strictEqual(values.gongTestId,1);
 tap('gong-play');assert(values.gongTestAt>0);tap('gong-list');assert(values.gongListAt>0);
 {const cv=new Canvas(1600,520),texts=[];const t0=cv.text;cv.text=function(v){texts.push(String(v));return t0.apply(this,arguments);};page.draw(cv,'',{gong:g.status()});assert(texts.some(t=>/Chime/.test(t))&&texts.some(t=>/gongId/.test(t)),'the sets and what was sent shown');}
 page.back();assert.strictEqual(page.open,'driver','back to Settings per driver');
 // the worker: started, the presses each once, the speed passed, its state for the screen, stopped
 const src=fs.readFileSync(root+'/worker.js','utf8');assert(/gong\.start\(\)/.test(src)&&/gong\.play\(config\.gongTestId, speedKmh\)/.test(src)&&/gong\.list\(\)/.test(src)&&/gong: gong\.status\(\)/.test(src)&&/gong\.stop\(\)/.test(src));
 console.log('PASS: the sound test: the car\'s gong player listed, one gong played only standing still (its number in the id-like member), errors shown, its screen and settings');
})().catch(e=>{console.error(e);process.exit(1);});
