'use strict';
// The worker end to end: with Vehicle alerts on, the vehicle speed and the camera sign recognition are subscribed
// (availability never reported, as on the 2026-11-14 drive) and speeding / children signs reach the HUD overlay.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const {settings}=require('../../apps/cluster_redline/policy');
const source=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
const SPEED='de.bmw.infotainment.vehicle.Vehicle2',TSR='de.bmw.dass.TrafficSignRecognition',CAM='de.bmw.environmentalmodel.SignRecognitionFrontCamera';
async function run(mode,more,stub){
 let time=0,timer=null;const feeds={},shown=[];const config=settings({hudCarAlerts:mode,hudCutin:'off',hudVru:'off',...more});
 class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,panel:1920x720,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){}set(){}drop(){}close(){}}
 const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};
 const box={module:{exports:{}},require:name=>{
   if(name==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){}};
   if(name==='path')return path;if(name==='./cluster_render_client')return {ClusterRender:FakeClient};if(name==='./draw')return painter;
   if(name==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true});
   if(name==='./turn-overlay')return {TurnOverlay:class{tick(){}hide(){}close(){}status(){return {};}}};
   if(name==='./alert-overlay')return {AlertOverlay:class{tick(cfg,v,under){shown.push(v);if(stub)stub.under=under;return {shown:!!v};}close(){}status(){return {};}}};
   if(stub&&stub[name])return Object.assign({},require('../../apps/cluster_redline/'+name.slice(2)),stub[name]);
   return require('../../apps/cluster_redline/'+name.slice(2));
  },process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
 vm.runInNewContext(source,box,{filename:'worker.js'});
 const worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(){},info(){}},
  signals:{hasNative:()=>true,loadConfig:iface=>{if(iface===SPEED)return {fields:{statusCarSpeed2:{getter:{id:7},notifier:{id:32775}}}};if(iface===TSR)return {events:{TrafficSignRecognition:{}}};if(iface===CAM)return {events:{TrafficSignRecognitionFrontCamera:{}}};throw new Error('absent');},
   watch:(iface,instance,handlers)=>{feeds[iface]=handlers;return Promise.resolve({available:false,shutdown(){}});}}});
 const tick=async at=>{time=at;const fn=timer;timer=null;fn();for(let i=0;i<5;i++)await Promise.resolve();};
 await tick(500);
 return {worker,feeds,tick,shown};
}
const sign=(type,value)=>({type,value,position:{left:false,right:true,overhead:false},firstSupplementalType:'SIGNAL_UNFILLED',secondSupplementalType:'SIGNAL_UNFILLED',additionalInfo:'NO_ADDITIONAL_RESTRICTION',location:{locationInvalidFlags:0}});
const cam=signs=>({eventDataQualifier:'EVENT_DATA_AVAILABLE',extendedQualifier:'NORMAL_OPERATION_MODE',trafficSignRecognition:{numberSigns:signs.length,speedLimitUnit:'KM_H'},trafficSign:signs,trafficSignRecognitionQuality:signs.map(()=>({qualityType:100,qualityValue:47}))});
(async()=>{
 {const t=await run('all');
  await t.tick(550);assert(t.feeds[SPEED]&&t.feeds[TSR]&&t.feeds[CAM],'speed and sign recognition subscribed: '+Object.keys(t.feeds).join());
  t.feeds[TSR].TrafficSignRecognition({presentWithdrawalLimitSpeed:1,presentClassLimitSpeed:6,unitOfMeasurementSpeedLimit:0});
  t.feeds[CAM].TrafficSignRecognitionFrontCamera(cam([sign('SPEED_LIMIT',30)]));
  for(let at=600;at<=2600;at+=100){t.feeds[SPEED].statusCarSpeed2({speedVehicleCentreOfGravity:37*64});await t.tick(at);}
  const last=t.shown[t.shown.length-1];
  assert(last&&last.speeding&&last.speeding.limit===30,'speeding 37 in a 30 reaches the overlay: '+JSON.stringify(last));
  // (1.8.7) the school zone's badge is red for the same 30: that one only
  t.feeds[CAM].TrafficSignRecognitionFrontCamera(cam([sign('SPEED_LIMIT',30),sign('DS_CHILDREN',0)]));for(let at=2700;at<=3500;at+=100)await t.tick(at);
  assert(t.shown.some(v=>v&&v.school&&v.school.sign),'children sign reaches the overlay');
  t.worker.stop();}
 {const t=await run('off');assert(!t.feeds[SPEED]&&!t.feeds[CAM],'off: not subscribed');t.worker.stop();}
 {const t=await run('camera');assert(!t.feeds[CAM],'camera only: signs not subscribed');t.worker.stop();}
 // (1.8.7, the user) a cut-in, the lane lines on and a speeding badge on the danger alerts' place: always in that place, not on
 // the lane picture, the badge under it covered; after it the badge is seen again and the lane picture stays
 for(const sides of ['off','on']){const D=require('../../apps/cluster_redline/display-config'),LL=require('../../apps/cluster_redline/lane-lines'),DH=require('../../apps/cluster_redline/danger-hud');
  let road=null;const line={left:{y:1.7,type:'dashed',color:'white'},right:{y:-1.7,type:'solid',color:'white'},levels:{left:'ok',right:'ok'}},st={};
  const fakeHelper={last:null,status:()=>({state:'connected'})};
  st['./road-alerts']={RoadAlerts:class{constructor(){this.frameAt=null;}choose(){}fromHelper(){return null;}reset(){}view(){return road;}status(){return {};}}};
  st['./lane-lines']={LaneLines:class{constructor(){this.helper=fakeHelper;}sync(){}read(){return JSON.parse(JSON.stringify(line));}status(){return {};}},LaneOverlay:class{tick(v){st.lane=v;return !!v;}hide(){}close(){}}};
  st['./danger-hud']={DangerOverlay:class{tick(l,c,pv,now,at){st.list=Array.from(l,x=>x.kind);st.at=at;return l.length>0;}hide(){}close(){}}};
  const t=await run('all',{hudCutin:'on',hudVru:'on',hudLaneLines:'on',hudLaneSides:sides},st),c=settings({hudLaneLines:'on',hudLaneSides:sides}),place=D.dangerRect(c);
  const go=async(from,to,sp)=>{for(let at=from;at<=to;at+=100){t.feeds[SPEED].statusCarSpeed2({speedVehicleCentreOfGravity:sp*64});await t.tick(at);}};
  await t.tick(550);road={kind:'cutin',type:3,x:14,y:1.9,dir:-1,level:'amber',label:'Cut-in'};
  await go(600,900,37);assert.deepStrictEqual(st.list,['road'],'with the lane lines on');assert.deepStrictEqual({...st.at},{...place});assert(st.lane&&!st.lane.alert,'not on the lane picture');assert(!t.shown[t.shown.length-1]);
  road=null;t.feeds[TSR].TrafficSignRecognition({presentWithdrawalLimitSpeed:1,presentClassLimitSpeed:6,unitOfMeasurementSpeedLimit:0});t.feeds[CAM].TrafficSignRecognitionFrontCamera(cam([sign('SPEED_LIMIT',30)]));
  await go(1000,3000,37);assert(t.shown[t.shown.length-1],'speeding');assert(!st.under);assert.deepStrictEqual(st.list,[]);assert(D.overlaps(place,D.navRect(c,'CarAlert')));assert(DH.beside(place,D.navRect(c,'CarAlert')).x!==place.x,'the others step aside');
  road={kind:'vru',type:0,x:9,y:1,dir:-1,level:'red',label:'Pedestrian'};await go(3100,3400,37);assert.deepStrictEqual(st.list,['road']);assert.deepStrictEqual({...st.at},{...place},'not beside it');assert.strictEqual(st.under,true,'the badge under it covered');
  road=null;await go(3500,3700,37);assert.strictEqual(st.under,false,'and seen again');assert.deepStrictEqual(st.list,[]);t.worker.stop();}
 // (1.8.7, the user) the other alerts alike: a low battery on a speeding badge shows over it for 2 s, then the badge again; a speeding
 // badge that comes on the low battery covers that all the time it shows
 {const D=require('../../apps/cluster_redline/display-config'),DH=require('../../apps/cluster_redline/danger-hud');let bat=null;const st={};
  st['./danger-hud']={DangerOverlay:class{tick(l,c,pv,now,at){st.list=Array.from(l,x=>x.kind);st.at=at;return l.length>0;}hide(){}close(){}},BatteryAlert:class{tick(){return bat;}},hold(){st.held=true;}};
  const t=await run('all',{hudBattery:'on'},st),c=settings({}),place=D.dangerRect(c);let sp=20;
  const go=async(from,to)=>{for(let at=from;at<=to;at+=100){t.feeds[SPEED].statusCarSpeed2({speedVehicleCentreOfGravity:sp*64});await t.tick(at);}},is=(list,at,under,say)=>{assert.deepStrictEqual(st.list,list,say);if(at)assert.deepStrictEqual({...st.at},{...at},say);assert.strictEqual(!!st.under,under,say);};
  await t.tick(550);t.feeds[TSR].TrafficSignRecognition({presentWithdrawalLimitSpeed:1,presentClassLimitSpeed:6,unitOfMeasurementSpeedLimit:0});t.feeds[CAM].TrafficSignRecognitionFrontCamera(cam([sign('SPEED_LIMIT',30)]));
  sp=40;await go(600,5000);assert(t.shown[t.shown.length-1]);bat={kind:'battery',pct:50,limit:60};
  await go(5100,6900);is(['battery'],place,true,'new: over the badge');await go(7000,7300);is([],null,false,'then the badge again');
  sp=20;await go(7400,14000);assert(!t.shown[t.shown.length-1]);is(['battery'],place,false,'alone');
  sp=40;let first=null;for(let at=14100;at<20000&&first===null;at+=100){await go(at,at);if(t.shown[t.shown.length-1])first=at;}
  await go(first+100,first+1900);is([],null,false,'a new speeding badge covers the battery');assert(!st.held,'its time runs on');await go(first+2000,first+6000);is([],null,false,'all the time it shows');t.worker.stop();}
 // and a phone's message on the place: covered for 2 s, then there again
 {const D=require('../../apps/cluster_redline/display-config'),PM=require('../../apps/cluster_redline/phone-message');let bat=null,msg=null;const st={};
  st['./danger-hud']={DangerOverlay:class{tick(l,c,pv,now,at){st.list=Array.from(l,x=>x.kind);return l.length>0;}hide(){}close(){}},BatteryAlert:class{tick(){return bat;}}};
  st['./phone-message']={MessageBox:class extends PM.MessageBox{view(at,first){return first?null:msg;}},MessageOverlay:class{tick(v){return st.msg=!!v;}hide(){}close(){}},coverOf:()=>D.dangerRect(settings({}))};
  const t=await run('off',{hudBattery:'on',hudMsg:'on',...Object.fromEntries(['all','sport','comfort','eco','adaptive','other'].map(k=>[k+'HudOutput','redline']))},st),go=async(from,to)=>{for(let at=from;at<=to;at+=100)await t.tick(at);};
  msg={kind:'line',app:'x'};await go(600,5000);assert(st.msg);bat={kind:'battery',pct:50,limit:60};await go(5100,5300);
  for(let at=5400;at<=6900;at+=100){await t.tick(at);assert.deepStrictEqual([st.list,st.msg],[['battery'],false],'over the message at '+at);}
  await go(7000,7400);assert.deepStrictEqual([st.list,st.msg],[[],true],'the message again');for(let at=7500;at<=12000;at+=100){await t.tick(at);assert(st.msg,'and it stays');}t.worker.stop();}
 console.log('PASS: worker vehicle alerts: speed and sign recognition subscribed while on, speeding and children signs reach the HUD overlay without an availability report');
})().catch(e=>{console.error(e);process.exitCode=1;});
