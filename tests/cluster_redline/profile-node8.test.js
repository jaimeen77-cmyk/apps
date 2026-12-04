'use strict';
// 1.5.30 (probe-11: "'HeapProfiler.getSamplingProfile' wasn't found" on the car's Node 8): the heap profile comes from
// stopSampling there, and sampling starts again at once.
// Usage: node profile-node8.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const pw=require(root+'/profile-watch'),calls=[];
class Session{connect(){}post(m,p,cb){calls.push(m);if(m==='HeapProfiler.getSamplingProfile')return cb(new Error("'HeapProfiler.getSamplingProfile' wasn't found"));
 if(m==='HeapProfiler.stopSampling')return cb(null,{profile:{head:{callFrame:{functionName:'draw',url:'/a/javascript/car-meter.js',lineNumber:89},selfSize:4096,children:[]}}});if(cb)cb(null,{});}}
const t=1e9;pw.tick(t,{Session});pw.tick(t+pw.HEAP_FIRST_MS,{Session});
// 1.5.31: the heap sampler only when asked
assert.strictEqual(calls.filter(c=>/^HeapProfiler/.test(c)).length,0,'not asked: no heap sampling');assert.strictEqual(pw.take(),null);
pw.tick(t+1,{Session},{heap:true});pw.tick(t+1+pw.HEAP_FIRST_MS,{Session},{heap:true});
const r=pw.take();assert(r&&r.heap,'a heap profile: '+JSON.stringify(r));assert.deepStrictEqual(r.heap.top[0],['car-meter.js:90 draw',4096]);
assert(calls.indexOf('HeapProfiler.stopSampling')>calls.indexOf('HeapProfiler.getSamplingProfile'),'stopSampling after the missing call');
assert.strictEqual(calls.filter(c=>c==='HeapProfiler.startSampling').length,2,'sampling started again');
console.log('PASS: the heap profile on Node 8 (stopSampling, then sampling again)');
