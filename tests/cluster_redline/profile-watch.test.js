'use strict';
// 1.5.28 / redline-lead 0.13.13 (the user: look into every suspect): the JS heap by the line that allocated what is still
// alive (V8's sampling heap profiler), the CPU by function (V8's sampling CPU profiler, 20 s, 3 min after the first report
// and every 30 min), what the app keeps on purpose (scenes, menu picture layers); all in probe.txt.
// Usage: node profile-watch.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const pw=require(root+'/profile-watch');
// summing
{const h=pw.heapTop({head:{callFrame:{functionName:'(root)',url:''},selfSize:0,children:[
  {callFrame:{functionName:'draw',url:'/x/javascript/lane-draw.js',lineNumber:69},selfSize:1000,children:[{callFrame:{functionName:'Uint8Array',url:''},selfSize:5000,children:[]}]},
  {callFrame:{functionName:'(GC)',url:''},selfSize:300,children:[]}]}});
 assert.strictEqual(h.total,6300);assert.deepStrictEqual(h.top[0],['lane-draw.js:70 draw',6000],'a builtin counts for the line above it');assert.deepStrictEqual(h.top[1],['(GC)',300]);}
{const c=pw.cpuTop({startTime:0,endTime:20e6,nodes:[{id:1,callFrame:{functionName:'(root)'},hitCount:0},{id:2,callFrame:{functionName:'(idle)'},hitCount:50},
  {id:3,callFrame:{functionName:'paint',url:'/a/rl-hud-draw.js',lineNumber:9},hitCount:30},{id:4,callFrame:{functionName:'(garbage collector)'},hitCount:20}]});
 assert.strictEqual(c.ms,20000);assert.strictEqual(c.busy,50);assert.deepStrictEqual(c.top,[['rl-hud-draw.js:10 paint',30],['(garbage collector)',20]]);}
// the heap profiler for real (this Node's inspector): the first profile HEAP_FIRST_MS after the first report
const keep=[];let t=1e9;pw.tick(t,undefined,{heap:true});
setTimeout(()=>{for(let i=0;i<300;i++)keep.push(new Array(2000).fill(i));pw.tick(t+pw.HEAP_FIRST_MS-1000,undefined,{heap:true});
 setTimeout(()=>{assert.strictEqual(pw.take(),null,'not yet');pw.tick(t+pw.HEAP_FIRST_MS,undefined,{heap:true});
  setTimeout(()=>{const r=pw.take();assert(r&&r.heap,'a heap profile: '+JSON.stringify(r));assert(r.heap.total>1e6,'sampled: '+r.heap.total);
   assert(r.heap.top.some(x=>/^profile-watch\.test\.js:\d+/.test(x[0])),'the line that made it: '+JSON.stringify(r.heap.top.slice(0,4)));
   assert.strictEqual(pw.take(),null,'sent once');
   // probe.txt
   const {MemoryLog}=require('../../native/redline-lead/memory');const m=new MemoryLog(()=>null);m.cgroups=false;m.kernel=false;
   m.app({pid:3,rss:1,heap:1,ext:1,alloc:{bytes:0,made:0,top:[],kept:{scenes:2,sceneBytes:9*1048576,poolBytes:3*1048576,layers:40,layerBytes:2*1048576}},prof:{heap:{at:1e12,since:1e12-6e5,total:30*1048576,top:[['lane-draw.js:70 draw',12*1048576]]},cpu:{at:1e12,ms:20000,busy:55,top:[['rl-hud-draw.js:10 paint',30],['(garbage collector)',12.5]]}}},1e12);
   const out=m.text(1e12+1000);
   assert(/kept on purpose: 2 output scenes 9\.0 MB \(\+ pool 3\.0\) · 40 menu picture layers 2\.0 MB/.test(out),out);
   assert(/the JS heap by the line that made it .*30\.0 MB in all\):\n +12\.0  lane-draw\.js:70 draw/.test(out),out);
   assert(/the app's CPU by function \(20 s at .*busy 55% of that time\):\n +30%  rl-hud-draw\.js:10 paint\n +12\.5%  \(garbage collector\)/.test(out),out);
   // what the app keeps
   const aw=require(root+'/alloc-watch');aw.install();const G=require(root+'/kit/gauges');const RS=require(root+'/retained-scene');new RS.RetainedScene();
   try{G.layer('t|1',100,50,()=>{},1);}catch(e){}const k=aw.kept();assert(k.layers>=1&&k.layerBytes>=20000,JSON.stringify(k));assert(k.scenes>=1);
   console.log('PASS: the heap by the line that made it, the CPU by function, what is kept; in probe.txt');process.exit(0);},500);},300);},100);
