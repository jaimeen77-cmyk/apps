'use strict';
// 1.6.60 (the user: greeted now by the family name alone, now by the whole name): the profile's name and firstName are both
// waited for, the fuller one is greeted with and kept, whichever comes first.
const assert=require('assert');
const {DriverProfiles,IFACE,fuller,PAIR_MS}=require('../../apps/cluster_redline/driver-profiles');
const real=global.setTimeout,flush=()=>new Promise(r=>setImmediate(r));
(async()=>{
 assert.strictEqual(fuller('홍','홍길동'),'홍길동');assert.strictEqual(fuller('홍길동','홍'),'홍길동');assert.strictEqual(fuller('Hong Gildong','Gildong'),'Hong Gildong');
 assert.strictEqual(fuller('홍','길동'),'홍','neither holds the other: name');assert.strictEqual(fuller(null,'홍'),'홍');assert.strictEqual(fuller(null,null),null);
 // timers by hand: fire(ms) runs the ones set for that long
 let timers=[];global.setTimeout=(f,ms)=>{const t={f,ms,unref(){}};timers.push(t);return t;};const clear=global.clearTimeout;global.clearTimeout=t=>{timers=timers.filter(x=>x!==t);};
 const fire=ms=>{const l=timers.filter(t=>t.ms===ms);timers=timers.filter(t=>t.ms!==ms);l.forEach(t=>t.f());};
 try{
  const start=async(files)=>{timers=[];let feed,h;const said=[];
   const fs={readFileSync:f=>{if(!(f in files))throw new Error('x');return files[f];},writeFileSync:(f,d)=>{files[f]=d;}};
   const signals={hasNative:()=>true,watch:(i,inst,hs)=>{if(i===IFACE)feed=hs.currentUserAccountReference;else h=hs;return Promise.resolve({available:true,shutdown(){}});}};
   const p=new DriverProfiles({settings:{get:k=>k==='driverProfiles'?'on':'x',set(){},onChange(){}},signals,fs,file:'/p',keys:()=>[],greet:n=>said.push(n)});
   await flush();feed('A');await flush();return {p,said,h,kept:()=>JSON.parse(files['/p']).names.A};};
  // either field may hold the whole name, either may come first
  for(const [full,short] of [['name','firstName'],['firstName','name']])for(const order of [[full,short],[short,full]]){
   const files={};let r=await start(files);
   for(const k of order)r.h[k](k===full?'홍길동':'홍');
   assert.deepStrictEqual(r.said,['홍길동'],order+': the whole name');assert.strictEqual(r.kept(),'홍길동');r.p.stop();
   r=await start(files);assert.deepStrictEqual(r.said,['홍길동'],'the next start: at once');
   for(const k of order)r.h[k](k===full?'홍길동':'홍');r.h[short]('홍');assert.strictEqual(r.kept(),'홍길동','not replaced by a later answer');r.p.stop();
   r=await start(files);r.h[short]('홍');fire(PAIR_MS);assert.strictEqual(r.kept(),'홍길동','only the short one came: the kept one stays');assert.strictEqual(r.p.status().name,'홍길동');r.p.stop();}
  // the family name kept by an older version: not greeted with before it is read again
  {const files={'/p':JSON.stringify({profiles:{A:{}},order:['A'],names:{A:'홍'}})},r=await start(files);assert.deepStrictEqual(r.said,[]);
   r.h.firstName('홍');assert.deepStrictEqual(r.said,[]);r.h.name('홍길동');assert.deepStrictEqual(r.said,['홍길동']);r.p.stop();}
  // only one ever comes, or the other is empty: greeted with it after the wait; nothing comes: a plain hello
  {const r=await start({});r.h.name('홍');assert.deepStrictEqual(r.said,[]);fire(PAIR_MS);assert.deepStrictEqual(r.said,['홍']);r.p.stop();}
  {const files={};let r=await start(files);r.h.firstName('');r.h.name('홍');fire(PAIR_MS);assert.deepStrictEqual(r.said,['홍']);r.p.stop();r=await start(files);assert.deepStrictEqual(r.said,['홍'],'an empty field: at once the next time');r.p.stop();}
  {const r=await start({});fire(15000);assert.deepStrictEqual(r.said,[null]);r.p.stop();}
  // the name changed in the profile: taken over
  {const files={};let r=await start(files);r.h.name('홍길동');r.h.firstName('홍');r.p.stop();r=await start(files);r.h.name('김철수');r.h.firstName('김');assert.strictEqual(r.kept(),'김철수');r.p.stop();}
 }finally{global.setTimeout=real;global.clearTimeout=clear;}
 console.log('PASS: the driver\'s name: both profile fields waited for, the fuller one greeted with and kept, an older kept name read again first');
})().catch(e=>{console.error(e);process.exitCode=1;});
