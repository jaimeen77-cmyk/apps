'use strict';
// 1.8.12 (the user: the CPU, without losing anything): what is kept instead of worked out again is always the same answer.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const dir=path.join(path.resolve(process.argv[2]),'source/javascript')+'/',I=require(dir+'kit/i18n'),R=require(dir+'redline-hud'),D=require(dir+'display-config'),S=require(dir+'strings'),{settings}=require(dir+'policy');
// a layout's parts: where each one is, found by the settings alone, is what the whole frame gives, whatever was asked before
{let n=0;const LANGS=['ko','en'];const items=[['boost','torque'],['oil','coolant','clock','gear'],['dpfSoot','outside']],was=S.language();
 for(const lang of LANGS)for(const diesel of [false,true])for(const d of ['hud','cluster'])for(const st of R.STYLES){I.setHmiLanguage(lang);D.setDiesel(diesel);
  for(const mode of ['gauges','values','off'])for(const list of items)for(const old of [true,false])for(const max of [6000,7500]){
   const cfg=settings({[d+'Design']:'rl-'+st,[d+'AuxConfig']:JSON.stringify({mode,items:list}),[d+'RlOldHidden']:old,maxRpm:max,redlineRpm:max-700});
   for(const rpm of [900,max-100]){const state={config:cfg,rpm,gear:rpm>5000?'S3':'D1',mode:rpm>5000?'SPORT':'COMFORT',aux:rpm>5000?{oil:140,boost:1.2,speedNow:120,dpfSoot:3}:{},now:rpm};
    R.elements(cfg,d).forEach(e=>{assert.deepStrictEqual(R.bounds(state,e.id,d),R.boundsOf(state,e.id,d),[lang,diesel,d,st,mode,list,old,max,e.id].join(' '));n++;});}}}
 I.setHmiLanguage(was);D.setDiesel(false);assert(n>5000,'all layouts compared: '+n);}
// a QR code: made once for an address, a new one for another address, the same dots as before
{const qr=require(dir+'kit/qr'),encode=qr.encode;let made=0;qr.encode=(...a)=>{made++;return encode(...a);};
 const ui=require(dir+'settings-ui'),draw=url=>{const dots=[];ui.SettingsPage.prototype.drawQr.call({},{fillRect:(...a)=>dots.push(a.join())},url,300,10,220);return dots.join('|');};
 const plain=url=>{const c=encode(Buffer.from(url),{ecl:'M'}),m=Math.floor(220/(c.size+8)),side=m*(c.size+8),x0=Math.round(300-side/2),o=[[x0,10,side,side,'#ffffff'].join()];for(let y=0;y<c.size;y++)for(let x=0;x<c.size;x++)if(c.get(x,y))o.push([x0+(x+4)*m,10+(y+4)*m,m,m,'#000000'].join());return o.join('|');};
 const a='http://192.168.1.2:8080/gif',b='http://192.168.1.3:8080/gif';
 for(let i=0;i<5;i++)assert.strictEqual(draw(a),plain(a));assert.strictEqual(made,1,'made once');
 assert.strictEqual(draw(b),plain(b));assert.strictEqual(made,2,'another address: its own code');
 for(let i=0;i<9;i++){const u=a+i;assert.strictEqual(draw(u),plain(u));}assert.strictEqual(draw(a),plain(a),'right after many others too');qr.encode=encode;}
// the worker's status: put together only when it is read, and then of the last half second
(async()=>{
 const source=fs.readFileSync(dir+'worker.js','utf8');let time=0,timer=null,reads=0,broken=false;
 class FakeHelper{constructor(){this.state='off';this.last=null;}sync(){}send(){return true;}status(){reads++;if(broken)throw new Error('broken');return {state:this.state};}read(){return null;}frontGap(){return null;}}
 class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){}set(){}drop(){}close(){}}
 const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})},config=settings({allClusterOutput:'redline'});
 const box={module:{exports:{}},require:name=>{
   if(name==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){},mkdirSync(){}};
   if(name==='path')return path;if(name==='./cluster_render_client')return {ClusterRender:FakeClient};if(name==='./draw')return painter;
   if(name==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true});if(name==='./lead-helper')return {LeadHelper:FakeHelper};
   return require(dir+name.slice(2));
  },process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
 vm.runInNewContext(source,box,{filename:'worker.js'});const feeds={};
 const worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(){},info(){}},
  signals:{hasNative:()=>true,loadConfig:()=>{throw new Error('absent');},watch:(iface,i,h)=>{feeds[iface]=Object.assign(feeds[iface]||{},h);return Promise.resolve({available:true,shutdown(){}});}}});
 const CDS='de.bmw.infotainment.vehicle.CDS',run=async(from,to,rpm)=>{for(time=from;time<=to;time+=50){if(feeds[CDS]&&feeds[CDS].statusEngineSpeed2)feeds[CDS].statusEngineSpeed2({actualValueRPMEngineCrankshaft:rpm*4});const fn=timer;timer=null;if(fn)fn();for(let i=0;i<5;i++)await Promise.resolve();}};
 await run(500,3000,2000);reads=0;await run(3050,9000,2000);assert.strictEqual(reads,0,'nobody reads it: not put together');
 const a=worker.status();assert(reads>0);assert.strictEqual(a.rpm,2000);const n=reads;assert.strictEqual(worker.status(),a,'read again in the same half second: the same one');assert.strictEqual(reads,n);
 await run(9050,10500,3000);const b=worker.status();assert.notStrictEqual(b,a);assert.strictEqual(b.rpm,3000,'the newest values');assert(isFinite(Date.parse(b.at)));
 broken=true;await run(10550,11500,3000);assert.strictEqual(worker.status(),b,'one that fails: the last one stays, the settings screen goes on');
 broken=false;await run(11550,12500,3500);assert.strictEqual(worker.status().rpm,3500);
 worker.stop();assert.strictEqual(worker.status().reason,'stopped');
 console.log('cpu repeats: ok');
})().catch(e=>{console.error(e);process.exit(1);});
