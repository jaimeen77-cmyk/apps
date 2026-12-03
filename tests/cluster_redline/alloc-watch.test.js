'use strict';
// 1.5.15 / redline-lead 0.13.10 (probe-3/4: restarted at 220-240 MB rss, ~100 MB of it the process's own C memory):
// the app counts the canvases it makes and by whom (main.js installs it first, before the drawing modules take the
// kit's Canvas), sends them every 30 s, and probe.txt shows them; the JS heap's new space stops growing at 8 MB.
// Usage: node alloc-watch.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),fs=require('fs'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const aw=require(root+'/alloc-watch'),K=require(root+'/kit/canvas'),Base=K.Canvas;
assert.strictEqual(aw.install(),true);assert.notStrictEqual(K.Canvas,Base,'the kit\'s Canvas is the counting one');
const lane=require(root+'/lane-draw');
aw.count();
for(let i=0;i<64;i++){const c=new K.Canvas(10,10);assert(c instanceof Base);assert.strictEqual(c.d.length,400);}
let r=aw.count();assert.strictEqual(r.made,64);assert.strictEqual(r.bytes,64*400);assert.strictEqual(r.top.length,1);
assert(/^alloc-watch\.test\.js:\d+$/.test(r.top[0][0]),'the maker by file and line: '+r.top[0][0]);assert.strictEqual(r.top[0][1],64*400,'one in '+aw.SAMPLE+' looked up, counted for all');
assert.strictEqual(aw.count().made,0,'counted again from nothing');
// a drawing module that took the Canvas after install is counted
const v={left:{x:[0.1,0.2],conf:1},right:{x:[0.8,0.9],conf:1}};
for(let i=0;i<32;i++){try{lane.drawSized?lane.drawSized(v,200,100):lane.draw(v,200,100);}catch(e){}}
r=aw.count();assert(r.made>=32,'lane-draw counted: '+r.made);assert(r.top.some(x=>/^lane-draw\.js:/.test(x[0])),JSON.stringify(r.top));
// main.js installs it before anything else
const main=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');assert(main.indexOf("require('./alloc-watch')")<main.indexOf("require('./settings-ui')"),'installed first');
// the new space: capped once it reaches 8 MB
const flags=[];let size=4*1048576;const V={getHeapSpaceStatistics:()=>[{space_name:'new_space',space_size:size}],setFlagsFromString:f=>flags.push(f)};
assert.strictEqual(aw.capNewSpace(V),size);assert.strictEqual(flags.length,0);assert.strictEqual(aw.cap(),null);
size=8*1048576;aw.capNewSpace(V);aw.capNewSpace(V);assert.deepStrictEqual(flags,['--semi_space_growth_factor=1']);assert.strictEqual(aw.cap().at,size);
// probe.txt
const {MemoryLog}=require('../../native/redline-lead/memory');const m=new MemoryLog(()=>null),t=1e12;
m.app({pid:5,rss:1,heap:1,ext:1,alloc:{bytes:30*1048576,made:900,top:[['lane-draw.js:70',12*1048576]],installed:true,cap:{at:8*1048576}}},t);
const txt=m.text(t+1000);assert(/canvases the app made .*new space capped at 8\.0/.test(txt),txt);assert(/  \d\d:\d\d:\d\d  30\.0 \/ 900  lane-draw\.js:70 12\.0/.test(txt),txt);
console.log('alloc-watch ok');
