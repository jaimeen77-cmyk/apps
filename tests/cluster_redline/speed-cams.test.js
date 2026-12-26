'use strict';
// 1.3.99: speed cameras from the public list (speed-cams-data.js, tools/speed-cams/build.py) with the helper's position:
// a camera ahead within 25 m to the side, getting nearer, let go once passed; none behind or off to the side; a section's
// average speed after its start camera; the worker merges them into the one vehicle alert badge, the car navigation's own
// camera event first; "Navigation only" leaves the list out.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const SC=require('../../apps/cluster_redline/speed-cams'),data=require('../../apps/cluster_redline/speed-cams-data');
const t=SC.load();assert(t.n>20000&&t.n===data.count,'the list loads: '+t.n);assert(/^20\d\d-\d\d-\d\d$/.test(data.date));
for(let i=0;i<t.n;i+=997)assert(t.lat[i]>33&&t.lat[i]<39&&t.lon[i]>124&&t.lon[i]<132&&t.limit[i]>0,'in Korea, with a limit');
const mk=rows=>{const b=Buffer.alloc(rows.length*12);rows.forEach((r,k)=>{b.writeInt32LE(Math.round(r[0]*1e6),k*12);b.writeInt32LE(Math.round(r[1]*1e6),k*12+4);b[k*12+8]=r[2];b[k*12+9]=r[3];b.writeUInt16LE(r[4]||0,k*12+10);});return {b64:b.toString('base64'),date:'test'};};
const lat0=37.5,lon0=127,dl=m=>m/110540,dx=m=>m/(111320*Math.cos(lat0*Math.PI/180));
{// north at 72 km/h (20 m/s): a camera 250 m ahead, one behind, one 60 m to the side; a children's zone one; a section
 const sc=new SC.SpeedCams(mk([[lat0+dl(250),lon0,60,0],[lat0-dl(250),lon0,50,0],[lat0+dl(150),lon0+dx(60),40,0],[lat0+dl(700),lon0+dx(8),30,SC.F.CHILD],[lat0+dl(1000),lon0,100,SC.F.START,200]]));
 const seen=[];let v=null;
 for(let s=0;s<90;s++){const at=s*1000;sc.position({lat:lat0+dl(s*20),lon:lon0,at},at);v=sc.tick(at,72);seen.push(v&&v.camera);}
 assert.strictEqual(seen[0],null,'no heading yet: nothing');
 assert(seen[5]&&seen[5].limit===60&&Math.abs(seen[5].m-150)<=25&&seen[5].over,'the camera ahead, nearer, over 60');
 assert(seen.slice(0,14).every(c=>!c||c.limit!==50),'the one behind never');assert(seen.every(c=>!c||c.limit!==40),'the one 60 m to the side never');
 assert(!seen[15]||seen[15].limit===30,'passed: let go; the next, 400 m on, may show');
 assert(seen[30]&&seen[30].limit===30&&seen[30].zone==='child','a children\'s zone camera');
 assert(seen[46]&&seen[46].section&&!seen[46].inside,'the section start ahead');
 assert(seen[60]&&seen[60].inside&&seen[60].avg===72&&seen[60].remain<2000&&!seen[60].over,'in the section: the average, what is left');}
{// (1.6.69, the user) 500 m ahead at any speed
 for(const kmh of [30,50,90]){const at=y=>{const sc=new SC.SpeedCams(mk([[lat0+dl(y),lon0,60,0]]));sc.position({lat:lat0,lon:lon0,at:0},0);sc.position({lat:lat0+dl(20),lon:lon0,at:1},1000);return sc.tick(1000,kmh);};
 const c=at(515).camera;assert(c.m>480&&c.m<=500&&c.from===500);assert.strictEqual(c.over,kmh>60,'red by the speed now');assert.strictEqual(at(530),null,kmh+' km/h: 510 m is too far');}}
{// (1.6.52) from 1 km at 80 km/h and more, only cameras of 70 and more; a nearer one takes over; a gentle bend; let go slower
 const go=(rows,v,n,bend)=>{const sc=new SC.SpeedCams(mk(rows)),o=[];for(let s=0;s<n;s++){const at=s*1000,y=s*v/3.6;sc.position({lat:lat0+dl(y),lon:lon0+dx(bend?bend(y):0),at},at);const r=sc.tick(at,typeof v==='number'?v:0);o.push(r&&r.camera);}return o;};
 const first=(o,l)=>o.find(c=>c&&c.limit===l);
 let o=go([[lat0+dl(1500),lon0,100,0]],100,60);assert(first(o,100).m>960&&first(o,100).m<=1000&&first(o,100).from===1000,'from 1 km');
 const i=o.findIndex(Boolean),j=o.length-1-o.slice().reverse().findIndex(Boolean);assert(o.slice(i,j+1).every(Boolean),'no flicker');for(let k=i+1;k<=j;k++)assert(o[k].m<=o[k-1].m);
 assert(first(go([[lat0+dl(1500),lon0,60,0]],100,60),60).m<=500,'a 60 camera from 500 m');assert(first(go([[lat0+dl(1500),lon0,80,0]],70,80),80).m<=500,'slower: 500 m');
 assert(!first(go([[lat0+dl(1500),lon0+dx(90),80,0]],100,50),80),'90 m to the side: another road');
 // the road bending 60 m to the side over the last kilometre
 const b=y=>y<500?0:60*(y-500)*(y-500)/1e6;o=go([[lat0+dl(1500),lon0+dx(60),100,0]],100,60,b);assert(first(o,100)&&first(o,100).m>900,'a gentle bend');{const a=o.findIndex(Boolean),z=o.length-1-o.slice().reverse().findIndex(Boolean);assert(o.slice(a,z+1).every(Boolean),'kept through the bend');}
 o=go([[lat0+dl(1300),lon0,100,0],[lat0+dl(1000),lon0,50,0]],100,60);const n=o.findIndex(c=>c&&c.limit===50);assert(n>0&&o[n-1]&&o[n-1].limit===100&&o[n].m>400,'the nearer one takes over');assert(o.slice(n+18).some(c=>c&&c.limit===100),'then the far one again');
 // east-west: the list's cells are narrower
 const sc=new SC.SpeedCams(mk([[lat0,lon0+dx(1080),100,0]]));sc.position({lat:lat0,lon:lon0,at:0},0);sc.position({lat:lat0,lon:lon0+dx(100),at:1},1000);const e=sc.tick(1000,100);assert(e&&e.camera.m>960,'eastwards too');
 if(process.argv[2]){const A=require(path.join(path.resolve(process.argv[2]),'source/javascript/alert-draw'));assert.strictEqual(A.pick({camera:{m:750,limit:100,from:1000},speed:95}).bar,0.25);assert.strictEqual(A.pick({camera:{m:250,limit:60},speed:50}).bar,0.5);}}
{// (1.6.53) a length no section has (metres read as km): taken as unknown, no section that stays on; a real one still works
 for(let i=0;i<t.n;i++)assert(t.len[i]<=30000);assert([...t.flags].filter((f,i)=>f&SC.F.START&&t.len[i]>0).length>350,'the real lengths kept');
 for(const [km,inside] of [[655.35,false],[28,true]]){const sc=new SC.SpeedCams(mk([[lat0+dl(300),lon0,100,SC.F.START,km*100]]));let v=null,before=false;for(let s=0;s<40;s++){const at=s*1000;sc.position({lat:lat0+dl(s*25),lon:lon0,at},at);v=sc.tick(at,90);before=before||!!(v&&!v.camera.inside);}assert(before,'the camera itself shows');assert.strictEqual(!!(v&&v.camera.inside),inside,km+' km');}}
{// (1.6.54) the list: the junction cameras that check the signal and the speed in, parking cameras out; every length a real one
 assert(t.n>30000,'the signal and speed cameras: '+t.n);const sig=[...t.flags].filter(f=>f&SC.F.SIGNAL).length;assert(sig>17000&&[...t.flags].filter(f=>f&SC.F.SIGNAL&&!(f&3)).length>9000,'outside the zones too: '+sig);
 const at=(la,lo)=>{let k=0;for(let i=0;i<t.n;i++)if(Math.abs(t.lat[i]-la)<0.0001&&Math.abs(t.lon[i]-lo)<0.0001)k++;return k;};assert(at(37.2401041,127.0257842)>0,'a known one');
 assert([...t.flags].filter((f,i)=>f&SC.F.START&&!t.len[i]).length<=110,'the lengths written in metres are back');
 const sc=new SC.SpeedCams(mk([[lat0+dl(250),lon0,60,SC.F.SIGNAL]]));let v=null;for(let s=0;s<4;s++){sc.position({lat:lat0+dl(s*15),lon:lon0,at:s},s*1000);v=sc.tick(s*1000,54);}assert.strictEqual(v.camera.signal,true);}
{// (1.6.58) checks both ways by its place words (진안↔무주, 화명초교 양방향): no way, so never left out
 [[35.7965322,127.4352618],[35.241414,129.017438],[36.1773813,127.7770705]].forEach(([a,o])=>{let n=0;for(let i=0;i<t.n;i++)if(Math.abs(t.lat[i]-a)<2e-5&&Math.abs(t.lon[i]-o)<2e-5){n++;assert.strictEqual(t.way[i],0,'both ways '+a);}assert(n>0,'there '+a);});}
{// (1.6.55, the user) the way a camera faces: the other way's left out; likely ones and, when quiet, unknown ones only while speeding
 const n=t.n,c=[0,0,0];t.way.forEach(w=>{assert(w<=240);c[!w?0:w<=120?1:2]++;});assert(c[1]>13000&&c[2]>10800&&c[0]<7000,'the ways: '+c);
 const row=(w,limit,f)=>{const b=Buffer.alloc(13);b.writeInt32LE(Math.round((lat0+dl(400))*1e6),0);b.writeInt32LE(Math.round(lon0*1e6),4);b[8]=limit||60;b[9]=f||0;b.writeUInt16LE(f?500:0,10);b[12]=w;return {b64:b.toString('base64'),record:13,date:'test'};};
 const go=(w,speed,o)=>{o=o||{};const sc=new SC.SpeedCams(row(w,o.limit,o.f));sc.quiet=!!o.quiet;const out=[];for(let s=0;s<34;s++){sc.position({lat:lat0+dl(s*15),lon:lon0,at:s},s*1000);const v=sc.tick(s*1000,typeof speed==='function'?speed(s):speed);out.push(!!v);}return out;},some=(...a)=>go(...a).some(Boolean);
 const N=1,SO=1+60,E=1+30,L=120;   // the car goes north: cameras for cars going north, south, east
 assert(some(N,50)&&some(N+L,50)&&some(0,50),'mine and the unknown ones show');assert(!some(SO,50)&&!some(SO,90),'certainly the other way: never');assert(!some(SO+L,50)&&some(SO+L,70),'likely the other way: only over the limit');
 assert(some(E,50),'across is not the other way');assert(some(1+38,50)&&!some(1+42,50),'from 120 degrees on');
 assert(!some(0,50,{quiet:true})&&some(0,70,{quiet:true})&&some(N,50,{quiet:true})&&some(N+L,50,{quiet:true}),'quiet: the unknown ones only over the limit');
 assert(some(0,50,{quiet:true,f:SC.F.START})&&some(SO+L,50,{f:SC.F.START})&&!some(SO,50,{f:SC.F.START}),'a section start: left out only when certain');
 const fl=go(SO+L,s=>s%2?58:63);let turns=0;fl.forEach((v,i)=>{if(i&&v!==fl[i-1])turns++;});assert(fl.some(Boolean)&&turns<=2,'around the limit it does not flicker: '+turns);
 assert.strictEqual(new SC.SpeedCams(mk([[lat0,lon0,60,0]])).table().way[0],0,'an older list without ways');}
{// (1.6.56) sections marked only by their words, and placed ones, are in; leaving the road ends the average
 const st=[...t.flags].map((f,i)=>f&SC.F.START?i:-1).filter(i=>i>=0),near=(la,lo)=>st.find(i=>Math.abs(t.lat[i]-la)<0.002&&Math.abs(t.lon[i]-lo)<0.002);
 assert(st.length>540,'section starts: '+st.length);const p=near(36.355167,128.234205);assert(p!==undefined&&t.len[p]===20400&&t.way[p]>0&&t.way[p]<=120,'a placed one, with its length and way');
 const L=5000,rows=[[lat0+dl(300),lon0,100,SC.F.START,500],[lat0+dl(5300),lon0,100,SC.F.END,0]];
 const drive=(rows,at)=>{const sc=new SC.SpeedCams(mk(rows));let inside=[];for(let s=0;s<=230;s++){const m=s*25,[y,x]=at(m);sc.position({lat:lat0+dl(y),lon:lon0+x/(111320*Math.cos(lat0*Math.PI/180)),at:s},s*1000);const v=sc.tick(s*1000,90);inside.push(!!(v&&v.camera.inside));}return inside;};
 const on=drive(rows,m=>[m,0]),off=drive(rows,m=>m<2000?[m,0]:[2000,m-2000]),bare=drive(rows.slice(0,1),m=>m<2000?[m,0]:[2000,m-2000]);const last=a=>a.lastIndexOf(true)*25;
 assert(last(on)>5150&&last(on)<5450,'on the road: until the end camera '+last(on));assert(last(off)>2100&&last(off)<4000,'off the road: ends soon '+last(off));assert(last(bare)>5000,'no end in the list: by the length as before '+last(bare));
 const bend=drive([rows[0],[lat0+dl(4400),lon0+1500/(111320*Math.cos(lat0*Math.PI/180)),100,SC.F.END,0]],m=>m<3000?[m,0]:[3000+(m-3000)*0.7,(m-3000)*0.714]);assert(last(bend)>4500,'a bending road is not leaving it '+last(bend));}
{// a stale position: nothing
 const sc=new SC.SpeedCams(mk([[lat0+dl(100),lon0,60,0]]));sc.position({lat:lat0,lon:lon0,at:0},0);sc.position({lat:lat0+dl(20),lon:lon0,at:1},1000);
 assert(sc.tick(1000,30));assert.strictEqual(sc.tick(6000,30),null,'4 s without a position: let go');}
// the worker: the list's camera in the badge, the navigation's own first, "Navigation only" leaves it out
(async()=>{
 const {settings}=require('../../apps/cluster_redline/policy'),source=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
 const i0=t.way.indexOf(0),cLat=t.lat[i0],cLon=t.lon[i0];
 async function run(cams,navCam,more){
  let time=0,timer=null;const shown=[],sent=[],pos={at:0,lat:cLat-dl(330),lon:cLon};
  class FakeHelper{constructor(){this.state='off';this.last=null;}sync(on){this.state=on?'connected':'off';this.last=on?{position:{map:Object.assign({valid:true},pos)}}:null;}send(c){sent.push(c);return true;}status(){return {state:this.state};}read(){return null;}frontGap(){return null;}}
  class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,panel:1920x720,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){}set(){}drop(){}close(){}}
  const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};
  const config=Object.assign(settings({allHudOutput:'stock',allClusterOutput:'stock',hudCarCams:cams,hudTrafficLight:'off',...more}),more&&more.phoneCapture?{phoneCapture:'on'}:{});   // (1.4.1) the traffic light list asks for the position too
  const box={module:{exports:{}},require:name=>{
   // (1.6.95) the capture is always off in the settings: the switch put back here, for the code kept
   if(name==='./policy'&&more&&more.phoneCapture){const p=require('../../apps/cluster_redline/policy');return Object.assign({},p,{settings:c=>Object.assign({},p.settings(c),{phoneCapture:c&&c.phoneCapture||'off'})});}
    if(name==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){},mkdirSync(){}};
    if(name==='path')return path;if(name==='./cluster_render_client')return {ClusterRender:FakeClient};if(name==='./draw')return painter;
    if(name==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true});
    if(name==='./lead-helper')return {LeadHelper:FakeHelper};
    if(name==='./alert-overlay')return {AlertOverlay:class{tick(cfg,v){shown.push(v);return {};}hide(){}close(){}status(){return {};}}};
    if(name==='./vehicle-alerts'){const real=require('../../apps/cluster_redline/vehicle-alerts');return Object.assign({},real,{VehicleAlerts:class{attach(){}stop(){}tick(){}read(){return navCam?{camera:navCam}:null;}status(){return {};}}});}
    return require('../../apps/cluster_redline/'+name.slice(2));
   },process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
  vm.runInNewContext(source,box,{filename:'worker.js'});
  const feeds={},worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(){},info(){}},
   signals:{hasNative:()=>true,loadConfig:()=>{throw new Error('absent');},watch:(iface,instance,handlers)=>{feeds[iface]=Object.assign(feeds[iface]||{},handlers);return Promise.resolve({available:true,shutdown(){}});}}});
  const V2='de.bmw.infotainment.vehicle.Vehicle2';
  for(let at=500;at<=6000;at+=100){time=at;if(at%1000===0){pos.at=at;pos.lat=cLat-dl(330)+dl((at-1000)/1000*15);}
   if(feeds[V2]&&feeds[V2].statusCarSpeed2)feeds[V2].statusCarSpeed2({speedVehicleCentreOfGravity:54*64});
   const fn=timer;timer=null;if(fn)fn();for(let k=0;k<5;k++)await Promise.resolve();}
  worker.stop();return {shown:shown.filter(Boolean),sent};
 }
 {const r=await run('db',null);assert(r.sent.some(c=>c.position===true),'the helper is asked for the position');
  const last=r.shown[r.shown.length-1];assert(last&&last.camera&&last.camera.limit===t.limit[i0]&&'speed' in last,'the list\'s camera in the badge, with the speed: '+JSON.stringify(last));}
 // (1.6.52, the user) none of the helper's own features need to be on: the car ahead, the lanes, the warnings, the compass
 {const r=await run('db',null,{hudHeadway:'off',hudLaneLines:'off',hudCutin:'off',hudVru:'off',hudWeather:'off',hudPdc:'off',hudMusic:'off'});assert(r.sent.some(c=>c.position===true)&&r.shown.some(v=>v.camera&&v.camera.limit===t.limit[i0]),'the camera with every helper feature off');}
 {const nav={m:420,text:'420 m',section:false,inside:false,limit:77};const r=await run('db',nav);assert(r.shown.length&&r.shown.every(v=>v.camera===nav||v.camera&&v.camera.limit===77),'the navigation\'s own camera first');}
 {const r=await run('nav',null);assert(!r.sent.some(c=>c.position),'Navigation only: no position asked');assert(!r.shown.some(v=>v.camera),'and no list camera');}
 // (1.6.61) the navigation capture under "Navigation only": the list's camera goes into the log, not onto the HUD
 for(const more of [{phoneCapture:'on'},{phoneCapture:'on',hudCarAlerts:'off',appEnabled:true}]){const r=await run('nav',null,more),ev=[].concat(...r.sent.map(c=>c.navCapture&&c.navCapture.ev||[]));
  assert(r.sent.some(c=>c.position===true)&&r.sent.every(c=>c.navCapture&&c.dir==='/data'),'the capture asked for, with the position');
  assert(ev.some(e=>e.k==='list cam'&&e.v&&e.v.limit===t.limit[i0])&&ev.some(e=>e.k==='guide'&&e.v.by==='none'),JSON.stringify(ev));assert(!r.shown.some(v=>v.camera),'not shown');}
 console.log('PASS: speed cameras: the public list loads ('+t.n+', '+data.date+'), ahead / passed / behind / to the side, zone, section average, range by speed, stale position; the worker\'s one badge, the navigation first, Navigation only');
})().catch(e=>{console.error(e);process.exitCode=1;});
