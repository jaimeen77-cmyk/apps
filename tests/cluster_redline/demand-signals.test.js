'use strict';
const assert=require('assert'),{DemandSignals}=require('../../apps/cluster_redline/demand-signals');
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve();},deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
// 1.7.99: a subscription that never brings a value (not available, or failed) is opened anew by itself, one that does is left alone
async function revives(){
 const run=async(make,opts,secs)=>{const made=[],seen=[];const source={loadConfig:()=>({fields:{mode:{getter:{}}}}),watch(i,n,handlers){const s=make(made.length,handlers);made.push(s);return s.error?Promise.resolve(s):Promise.resolve(s);}};
  const m=new DemandSignals(source);await m.signals.watch('car','1',{mode:v=>seen.push(v)},{},Object.assign({pollMs:1000},opts));const f=new Set(['car.mode']);
  for(let t=0;t<=secs;t++){m.reconcile(f,t*1000);await flush();}return {made,seen,m,f};};
 const sub=(available,value)=>({available,error:null,shutdowns:0,proxy:{getValue:()=>value===undefined?Promise.reject(new Error('no')):Promise.resolve(value)},shutdown(){this.shutdowns++;}});
 let r=await run((n)=>sub(n>0,4),{revive:['mode']},30);assert.strictEqual(r.made.length,2,'not available at first: opened once more');assert.strictEqual(r.made[0].shutdowns,1);assert(r.seen.length>5,'then the values come');
 r=await run((n)=>n?sub(true,4):Object.assign(sub(false),{error:'failed'}),{revive:['mode']},30);assert.strictEqual(r.made.length,2,'failed at first');assert(r.seen.length>5);
 r=await run(()=>sub(true,4),{revive:['mode']},120);assert.strictEqual(r.made.length,1,'values come: left alone');
 r=await run(()=>sub(true),{revive:['mode']},1800);assert(r.made.length>=5&&r.made.length<=13,'no value at all: now and then ('+r.made.length+')');assert(r.made.slice(0,-1).every(s=>s.shutdowns===1),'one at a time');
 r=await run(()=>sub(false),{},300);assert.strictEqual(r.made.length,1,'the others as before');
 r=await run(()=>sub(true,4),{revive:['other']},300);assert.strictEqual(r.made.length,1,'only for the fields named');
 let on=false;r=await run(()=>({available:true,error:null,shutdown(){},proxy:{getValue:()=>on?Promise.resolve(1):Promise.reject(new Error('no'))}}),{revive:['mode']},600);const n=r.made.length;on=true;
 for(let t=601;t<700;t++){r.m.reconcile(r.f,t*1000);await flush();}assert(r.made.length<=n+1&&r.seen.length>50,'the car back on');
}
(async()=>{
 const native=[],gets=[],seen=[],pending=[];
 const source={loadConfig:()=>({fields:{rpm:{getter:{}},gear:{getter:{}}}}),watch(iface,instance,handlers,log,opts){
  assert.strictEqual(opts.pollMs,undefined,'SDK intervals must not outlive a hidden worker');
  const sub={available:true,proxy:{getValue(f){const d=deferred();gets.push({f,d});return d.promise;}},shutdowns:0,shutdown(){this.shutdowns++;}};
  native.push({handlers,sub});const d=deferred();pending.push(d);return d.promise;
 }};
 const m=new DemandSignals(source),facade=await m.signals.watch('car','1',{rpm:v=>seen.push(['rpm',v]),gear:v=>seen.push(['gear',v])},{},{pollMs:1000});
 m.reconcile(new Set(),0);await flush();assert.strictEqual(native.length,0,'all hidden never opens a subscription');
 m.reconcile(new Set(['car.rpm']),0);assert.deepStrictEqual(Object.keys(native[0].handlers),['rpm']);
 m.reconcile(new Set(['car.gear']),1);m.reconcile(new Set(['car.rpm','car.gear']),2);assert.strictEqual(native.length,1,'one initialization at a time');
 pending[0].resolve(native[0].sub);await flush();assert.strictEqual(native[0].sub.shutdowns,1);assert.strictEqual(native.length,2);assert.deepStrictEqual(Object.keys(native[1].handlers),['rpm','gear']);
 pending[1].resolve(native[1].sub);await flush();m.reconcile(new Set(['car.rpm','car.gear']),1002);await flush();assert.strictEqual(gets.length,2);
 native[1].handlers.rpm(5000);gets[0].d.resolve(1000);gets[1].d.resolve('D');await flush();assert.deepStrictEqual(seen,[['rpm',5000],['gear','D']],'old getter cannot replace a newer notification');
 m.reconcile(new Set(),1100);assert.strictEqual(native[1].sub.shutdowns,1);native[1].handlers.rpm(9000);assert.strictEqual(seen.length,2);
 m.reconcile(new Set(),4000);await flush();assert.strictEqual(gets.length,2,'hidden fields neither poll nor receive values');
 m.reconcile(new Set(['car.gear']),5000);m.stop();pending[2].resolve(native[2].sub);await flush();assert.strictEqual(native[2].sub.shutdowns,1);assert(!facade.available);assert.strictEqual(native.length,3);
 await revives();
 console.log('PASS: zero hidden subscriptions/reads, exact active field masks, serialized/coalesced initialization, late-data rejection, owned polling and complete shutdown');
})().catch(e=>{console.error(e);process.exitCode=1;});
