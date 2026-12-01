'use strict';
// 1.4.20 (the user): the Compass layout (HUD and cluster). The heading is the GPS track from the helper's position
// (compass-heading.js): unknown until the car has moved 12 m, the last one dimmed while it stands; the tape and the box
// follow it; the worker asks the helper for the position only while the layout is up.
// Usage: node compass.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {CompassHeading,STALE_MS}=require(root+'/compass-heading'),RL=require(root+'/redline-hud'),{settings}=require(root+'/policy');
// the heading from two positions 12 m or more apart
{const c=new CompassHeading(),dLat=m=>m/110540,lat=37.5,lon=127;
 c.position({lat,lon,at:1},0);assert.strictEqual(c.read(0),null,'one position: unknown');
 c.position({lat:lat+dLat(5),lon,at:2},1000);assert.strictEqual(c.read(1000),null,'5 m: still unknown');
 c.position({lat:lat+dLat(20),lon,at:3},2000);assert(Math.abs(c.read(2000).deg-0)<1,'north: '+JSON.stringify(c.read(2000)));
 const dLon=m=>m/(111320*Math.cos(lat*Math.PI/180));c.position({lat:lat+dLat(20),lon:lon-dLon(30),at:4},3000);assert(Math.abs(c.read(3000).deg-270)<1,'then west');
 assert.strictEqual(c.read(3000).stale,false);assert.strictEqual(c.read(3000+STALE_MS+1).stale,true,'standing: the last one, dimmed');
 c.position({lat:0,lon:0,at:4},4000);assert(Math.abs(c.read(4000).deg-270)<1,'the same position message again: ignored');
 c.position({lat:1,lon:1,valid:false,at:5},5000);assert(Math.abs(c.read(5000).deg-270)<1,'an invalid one: ignored');
 // (1.4.24) counted for the QR log: taken, invalid, none, the last step (no position kept in it)
 c.position(null,6000);const st=c.status();assert.deepStrictEqual([st.fixes,st.invalid,st.none,st.deg],[4,1,1,270]);assert(st.step>=29&&st.step<=31,'the last step: '+st.step);assert(!('lat' in st)&&!('lon' in st));}
// the warning recording writes the compass's source, no position
{const {RoadLog}=require(root+'/road-log'),files={};const fs={statSync:f=>{if(!(f in files))throw new Error('none');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},renameSync(){},unlinkSync(){}};
 const log=new RoadLog({fs,dir:'/d',clock:()=>0}),cmp=['connected','registered',true,12,0,40,1,2,0,12,0,null,null];log.frame({light:{at:1000,data:{id:63,arrow:15,dir:15,color:15,status:15}}},30,{cmp});log.miss();
 const ls=files['/d/road-alerts.log'].trim().split('\n').map(l=>JSON.parse(l));assert(/cmp: \[helper, position service/.test(ls[0].keys));assert.deepStrictEqual(ls[1].cmp,cmp);}
assert(/cmp: compassLive/.test(require('fs').readFileSync(root+'/worker.js','utf8')),'the worker passes it');
// the picture follows the heading (and the key with it); unknown draws '--'
const AUX=JSON.stringify({mode:'values',items:['boost','outside']});
for(const d of ['hud','cluster']){const cfg=settings({[d+'Design']:'rl-compass',[d+'AuxConfig']:AUX});
 assert.deepStrictEqual(RL.elements(cfg,d).map(e=>e.key),['RlCompass','RlHeading','RlReadA','RlReadB','RlMark']);
 const st=h=>({config:cfg,rpm:2000,gear:'D3',aux:{boost:1,outside:18,heading:h},mode:'SPORT',renderRpm:true});
 const pic=h=>Buffer.from(RL.drawSized(st(h),400,176).d);
 // (drawSized draws the HUD's design: the picture checked there, the cluster by its keys)
 if(d==='hud'){assert(!pic({deg:245}).equals(pic({deg:10})),d+': the tape turns with the heading');assert(!pic({deg:245}).equals(pic(null)),d+': unknown differs');
  assert(!pic({deg:245}).equals(pic({deg:245,stale:true})),d+': standing: dimmed');}
 assert.notStrictEqual(RL.key(st({deg:245}),d),RL.key(st({deg:250}),d),d+': a new heading repaints');assert.strictEqual(RL.key(st({deg:245.2}),d),RL.key(st({deg:244.8}),d),'by the whole degree');
 const k=RL.keys(st({deg:245}),d),k2=RL.keys(st({deg:200}),d);assert.notStrictEqual(k('compass'),k2('compass'));assert.strictEqual(k('readA'),k2('readA'),'the readouts not repainted for it');}
assert.strictEqual(require(root+'/rl-hud-x').dirName(245),require(root+'/strings').language()==='ko'?'남서':'SW');
// the worker: the helper asked for the position while the Compass layout is up, its heading handed to the layout
(async()=>{
 const source=fs.readFileSync(path.join(root,'worker.js'),'utf8');let time=0,timer=null;const sent=[];const helper={state:'connected',last:null};
 class FakeHelper{constructor(){this.state='off';this.last=null;}sync(on){this.state=on?helper.state:'off';this.last=on?helper.last:null;}send(c){sent.push(c);return true;}status(){return {state:this.state};}read(){return null;}frontGap(){return null;}}
 class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,panel:1920x720,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){return true;}set(){}drop(){}close(){}}
 const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};
 const raw={hudDesign:'own',allHudOutput:'redline',hudTrafficLight:'off',hudCarAlerts:'off'};   // (the traffic light list and the speed cameras ask for it too)
 const box={module:{exports:{}},require:name=>{
   if(name==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){},mkdirSync(){},existsSync:()=>false,readdirSync:()=>[],statSync(){throw new Error('no');}};
   if(name==='path')return path;if(name==='./cluster_render_client')return {ClusterRender:FakeClient};if(name==='./draw')return painter;
   if(name==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true});if(name==='./lead-helper')return {LeadHelper:FakeHelper};
   return require(path.join(root,name.slice(2)));},
  process:{env:{},hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},setInterval:()=>({unref(){}}),clearInterval(){},console,Date};
 vm.runInNewContext(source,box,{filename:'worker.js'});
 const worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>raw[k]},log:{warn(){},info(){},debug(){}},
  signals:{hasNative:()=>true,loadConfig:()=>{throw new Error('absent');},watch:()=>Promise.resolve({available:true,shutdown(){}})}});
 const tick=async at=>{time=at;const fn=timer;timer=null;if(fn)fn();for(let i=0;i<5;i++)await Promise.resolve();};
 for(let at=500;at<=2500;at+=50)await tick(at);
 assert(!sent.some(c=>c.position),'another layout: no position asked for the compass');
 raw.hudDesign='rl-compass';for(let at=2550;at<=4000;at+=50)await tick(at);
 assert(sent.some(c=>c.position),'the Compass layout: the helper asked for the position');
 // (1.4.25) what the HUD output was drawn with (its aux at the frame), not the worker's after it: 1.4.20-1.4.24 set the
 // heading after the drawing, the next frame's readouts dropped it, and the HUD showed '--' while this test passed
 // (the outputs share the readouts object with the worker: what it held when the frame was drawn is copied at the call)
 let atDraw=null;const tick0=worker.controller.tick.bind(worker.controller);worker.controller.tick=(t,c)=>{const h=worker.controller.aux&&worker.controller.aux.heading;atDraw=h?JSON.parse(JSON.stringify(h)):null;return tick0(t,c);};
 const drawnWith=()=>atDraw;
 assert.strictEqual(drawnWith()||null,null,'no position yet: no heading');
 const fix=(lat,at)=>({position:{map:{lat,lon:127,at,valid:true}}});
 helper.last=fix(37.5,1);for(let at=4050;at<=4500;at+=50)await tick(at);helper.last=fix(37.5+30/110540,2);for(let at=4550;at<=5000;at+=50)await tick(at);
 const h=drawnWith();assert(h&&Math.abs(h.deg)<1&&!h.stale,'driving north, drawn with it: '+JSON.stringify(h));
 raw.hudDesign='own';for(let at=5050;at<=6000;at+=50)await tick(at);assert.strictEqual(drawnWith()||null,null,'layout gone: no heading');
 worker.stop();
 console.log('PASS: Compass: the GPS track from 12 m (unknown before, dimmed standing), the tape and box following it (repainted per degree, readouts apart), HUD and cluster; the worker asks for the position only with the layout up and hands the heading over');
})().catch(e=>{console.error(e);process.exitCode=1;});
