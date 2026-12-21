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
size=aw.CAP;aw.capNewSpace(V);aw.capNewSpace(V);assert.deepStrictEqual(flags,['--semi_space_growth_factor=1']);assert.strictEqual(aw.cap().at,size);
// probe.txt
const {MemoryLog}=require('../../native/redline-lead/memory');const m=new MemoryLog(()=>null),t=1e12;
m.app({pid:5,rss:1,heap:1,ext:1,alloc:{bytes:30*1048576,made:900,top:[['lane-draw.js:70',12*1048576]],installed:true,cap:{at:8*1048576}}},t);
const txt=m.text(t+1000);assert(/canvases the app made .*new space capped at 8\.0/.test(txt),txt);assert(/  \d\d:\d\d:\d\d  30\.0 \/ 900  lane-draw\.js:70 12\.0/.test(txt),txt);
// 1.5.16 (probe-5/6: ~100 MB of the kit's software frames in 30 s after `covered by the HMI`; the cluster/HUD outputs'
// surfaces made anew at each show): a collection after software frames at most every GC_MS, with V8's gc taken by the
// app (not global.gc); no status refresh while covered, every 3 s in software; an output hidden keeps its surface.
{const f=[];let calls=0;const V8={setFlagsFromString:x=>f.push(x)},VM={runInNewContext:c=>{assert.strictEqual(c,'gc');return ()=>{calls++;};}};
 assert.strictEqual(aw.relieve(1e9,V8,VM),true);assert.deepStrictEqual(f,['--expose_gc']);assert.strictEqual(calls,1);
 assert.strictEqual(aw.relieve(1e9+aw.GC_MS-1,V8,VM),false,'not again so soon');assert.strictEqual(aw.relieve(1e9+aw.GC_MS,V8,VM),true);assert.strictEqual(calls,2);
 assert.strictEqual(typeof global.gc,'undefined','the kit\'s global.gc left alone');assert.strictEqual(aw.count().gcs,2);}
{const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');
 assert(/const gap = cov \? Infinity : softFrames\(\) \? 3000 : 500;/.test(src),'status refresh: none while covered, 3 s in software');
 assert(/if \(softFrames\(\)\) allocWatch\.relieve\(Date\.now\(\)\);/.test(src),'collected after a software frame');
 assert(/hasFocus\('MAIN'\)/.test(src)&&/isVisible\('SETTINGS'\)/.test(src),'covered: an HMI popup or the HMI settings screen');}
{const CL=require(root+'/draw'),{settings}=require(root+'/policy'),c=CL.createCache(),cfg=settings({clusterDesign:'rl-standard'});
 const st=()=>({config:cfg,rpm:2500,gear:'3',speed:50,aux:{oil:90,outside:20},mode:'SPORT',renderRpm:true,renderCache:c});
 CL.draw(st());CL.draw(st());const surface=c.surface;aw.count();
 for(let i=0;i<5;i++){c.reset();CL.draw(st());}
 assert.strictEqual(c.surface,surface,'the same surface after a hide');const r=aw.count();assert.strictEqual(r.top.filter(x=>/^retained-scene\.js:31/.test(x[0])).length,0,'no new surface: '+JSON.stringify(r.top));
 assert(r.bytes<surface.d.length,'shown again from the pool: '+r.bytes+' bytes made');}
// 1.5.17 (probe-8/9: closed at 135 and 186 MB as the head unit's free memory fell; buffers 25 MB at rest; the heap 69 MB
// reserved for 41 used): the scenes' pools 12 MB and emptied when the head unit runs short; a collection then, and every
// minute while the app's screen is not open; the new space looked at every 0.2 s.
{const RS=require(root+'/retained-scene');assert.strictEqual(RS.POOL_BYTES,12*1048576);const a=new RS.RetainedScene();
 a.give(new Base(500,500));assert.strictEqual(a.poolBytes,1e6);a.give(new Base(1600,1000));assert.strictEqual(a.poolBytes,1e6,'over half the pool: not kept');
 assert.strictEqual(RS.trimAll(),0,'1.5.36: the newest 4 MB stay');assert.strictEqual(a.poolBytes,1e6);assert(RS.trimAll(0)>=1e6);assert.strictEqual(a.poolBytes,0);assert.strictEqual(a.pool.length,0);}
{let calls=0,trimmed=0,mb=1400;const V8={setFlagsFromString(){}},VM={runInNewContext:()=>()=>{calls++;}},read=()=>'MemTotal: 1 kB\nMemAvailable: '+Math.round(mb*1024)+' kB\n',trim=()=>{trimmed++;};
 assert.strictEqual(aw.availableMb(read),1400);let t=2e9;
 assert.strictEqual(aw.pressure(t,trim,read,V8,VM),false);t+=2000;mb=1200;assert.strictEqual(aw.pressure(t,trim,read,V8,VM),false,'1.5.75: 200 MB less, 1200 MB free: not yet');
 t+=2000;mb=1140;assert.strictEqual(aw.pressure(t,trim,read,V8,VM),true,'260 MB less within 10 s');assert.strictEqual(trimmed,1);
 t+=2000;mb=700;assert.strictEqual(aw.pressure(t,trim,read,V8,VM),false,'not again within '+aw.TRIM_MS+' ms');
 t+=aw.TRIM_MS;assert.strictEqual(aw.pressure(t,trim,read,V8,VM),true,'below '+aw.LOW_MB+' MB');assert.strictEqual(trimmed,2);
 t+=aw.TRIM_MS*3;mb=1400;aw.pressure(t,trim,read,V8,VM);t+=3000;assert.strictEqual(aw.pressure(t,trim,read,V8,VM),false,'plenty again');
 t+=10000;assert.strictEqual(aw.idle(t,true,V8,VM),true,'1.5.30: the screen open too');assert.strictEqual(aw.idle(t+1,false,V8,VM),false,'not again so soon');
 assert.strictEqual(aw.idle(t+aw.IDLE_MS-1,false,V8,VM),false);assert.strictEqual(aw.idle(t+aw.IDLE_MS,false,V8,VM),true);
 assert.strictEqual(aw.availableMb(()=>'nothing'),null);const n=aw.count();assert(n.trims>=2);assert(n.gcs>=4,'a collection at each trim and idle: '+n.gcs);}
{const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');
 assert(/allocWatch\.cap\(\)\) clearInterval\(capTimer\); \}, 200\)/.test(src),'the new space looked at every 0.2 s');
 assert(/allocWatch\.pressure\(now, trim\)/.test(src)&&/trimAll\(\)/.test(src)&&/allocWatch\.idle\(now, open, undefined, undefined, rss, trim\)/.test(src),'pressure and idle every 2 s');}
// 1.5.18 / helper 0.13.11 (the user: is it the CPU?): the longest stop of the event loop, sent with each report
aw.takeLag();aw.noteLag(120);aw.noteLag(3400);aw.noteLag(800);assert.strictEqual(aw.takeLag(),3400);assert.strictEqual(aw.takeLag(),0,'from nothing again');
assert(/allocWatch\.noteLag\(late\)/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8')));
assert(/cmd\.mem\.lag = require\('\.\/alloc-watch'\)\.takeLag\(\)/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')));
{const files={'/proc/7/stat':'7 (node app) S 1 '+'0 '.repeat(9)+'1000 200 0 0','/proc/stat':'cpu  1000 0 1000 8000 0 0 0 0\ncpu0 1 0 0 0\ncpu1 1 0 0 0\n'};
 const {MemoryLog}=require('../../native/redline-lead/memory');const m=new MemoryLog(()=>null,f=>{if(!(f in files))throw new Error('no '+f);return files[f];});m.cgroups=false;m.kernel=false;let t=3e12;
 m.app({pid:7,rss:1,heap:1,ext:1,lag:50},t);
 files['/proc/7/stat']='7 (node app) S 1 '+'0 '.repeat(9)+'1600 300 0 0';files['/proc/stat']='cpu  1500 0 1500 9000 0 0 0 0\ncpu0 1 0 0 0\ncpu1 1 0 0 0\n';
 m.app({pid:7,rss:1,heap:1,ext:1,lag:2500},t+5000);m.app({pid:7,rss:1,heap:1,ext:1,lag:10},t+10000);
 const s=m.samples[m.samples.length-1];assert.strictEqual(s.cpu,70,'700 ticks of 1000 a core: '+s.cpu);assert.strictEqual(s.sys,50);assert.strictEqual(s.lag,2500,'the longest stop since the last sample');
 const txt=m.text(t+11000);assert(/cpu app 70% head unit 50% · stopped 2\.5 s/.test(txt),txt);assert(/highest: .*cpu app 70% at .*longest stop 2\.5 s/.test(txt),txt);
 m.app({pid:8,rss:1,heap:1,ext:1},t+12000);assert(/pid 7 -> 8; its last report .* · cpu app 70% head unit 50% · stopped 2\.5 s/.test(m.text(t+13000)),'the restart with the CPU before it');}
// helper 0.13.13 / 1.5.28 (the user: where do the ~100 MB go?): the app's memory map by kind
{const {MemoryLog}=require('../../native/redline-lead/memory');const m=new MemoryLog(()=>null);m.cgroups=false;m.kernel=false;const MB=1048576;
 const area=(a,b,perms,path,rss)=>a.toString(16)+'-'+b.toString(16)+' '+perms+' 00000000 00:00 0 '+(path?'      '+path:'')+'\nSize: '+((b-a)/1024)+' kB\nRss: '+(rss/1024)+' kB\nVmFlags: rd wr\n';
 const txt=area(0x1000,0x1000+40*MB,'r-xp','/usr/bin/node',30*MB)+area(0x9000000,0x9000000+8*MB,'r-xp','/lib/libc.so.6',2*MB)+area(0x20000000,0x20000000+64*MB,'rw-p','[heap]',50*MB)+area(0x40000000,0x40000000+30*MB,'rw-p','',20*MB)+area(0x50000000,0x50000000+10*MB,'rw-p','',9*MB)+area(0x60000000,0x60000000+MB,'rw-p','[stack]',MB/4);
 m.app({pid:9,rss:1,heap:1,ext:1,spaces:[['new',1,8*MB],['old',1,12*MB]],node:'v8'},1e12);m.smaps=Object.assign({at:1e12,pid:9},m.constructor.smapsSummary?m.constructor.smapsSummary(txt):require('../../native/redline-lead/memory').smapsSummary(txt));
 const out=m.text(1e12+1000);
 assert(/memory map .*total 111\.3 · C heap \(\[heap\]\) 50\.0\/64\.0 · node program 30\.0\/40\.0 · anonymous 29\.0\/40\.0 · libraries 2\.0\/8\.0 · stacks 0\.3\/1\.0/.test(out),out);
 assert(/anonymous 29\.0 in 2 areas; of it the JS heap reserves up to 20\.0, so big C blocks, buffers and threads at least 9\.0; the biggest: 20\.0\/30\.0 · 9\.0\/10\.0/.test(out),out);}
// 1.5.33 (a little more memory for less CPU): the minute's collection only over 180 MB; the new space up to 32 MB
{let n=0;const V8={setFlagsFromString(){}},VM={runInNewContext:()=>()=>{n++;}};let t=5e9;
 assert.strictEqual(aw.idle(t,false,V8,VM,150*1048576),false,'150 MB: none');assert.strictEqual(aw.idle(t+1,false,V8,VM,190*1048576),true,'190 MB: collected');assert.strictEqual(aw.CAP,16*1048576,'1.5.73: 16 MB again');
 /* (1.5.73) over the line (1.5.92: 200 MB): at once (not once a minute), the pools let go too; (1.5.92) every 20 s at most */
 let tr=0;const tm=()=>{tr++;};t+=1e6;assert.strictEqual(aw.idle(t,true,V8,VM,205*1048576,tm),true,'205 MB: collected');assert.strictEqual(tr,1);
 assert.strictEqual(aw.idle(t+1000,true,V8,VM,205*1048576,tm),false,'not within 3 s');assert.strictEqual(aw.idle(t+aw.HIGH_MIN_MS,true,V8,VM,205*1048576,tm),false,'1.5.75: no lower after it: waits');assert.strictEqual(tr,1);
 assert.strictEqual(aw.idle(t+aw.HIGH_BACK_MS,true,V8,VM,205*1048576,tm),true,'again after 60 s');assert.strictEqual(tr,2);
 assert.strictEqual(aw.idle(t+aw.HIGH_BACK_MS+aw.GC_MS,true,V8,VM,184*1048576,tm),false,'184 MB with the screen open: the minute rule');
 t+=1e6;aw.idle(t,true,V8,VM,225*1048576,tm);assert.strictEqual(aw.idle(t+aw.GC_MS,true,V8,VM,210*1048576,tm),false,'(1.5.92) not within 20 s');assert.strictEqual(aw.idle(t+aw.HIGH_MIN_MS,true,V8,VM,210*1048576,tm),true,'15 MB lower: again after 20 s');
 assert.strictEqual(aw.HIGH_RSS,200*1048576);assert.strictEqual(aw.HIGH_BACK_MS,60000);assert.strictEqual(aw.HIGH_MIN_MS,20000);}
assert(/allocWatch\.idle\(now, open, undefined, undefined, rss, trim\)/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8')),'main.js gives the trim');
console.log('alloc-watch ok');
