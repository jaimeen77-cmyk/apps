'use strict';
// Vehicle alerts: decoding the car's route events, the includedTypes fallback, freshness and modes, the HUD
// overlay, the demand set (GuidanceEventList subscribed only while alerts are on) and the settings screen.
// Optional argument: a built stage (dist/cluster_redline) to also draw the icons and the NAV tab.
const assert=require('assert'),path=require('path');
const {VehicleAlerts,decode,TYPES,SAMPLE,shownDistance}=require('../../apps/cluster_redline/vehicle-alerts');
const {AlertOverlay}=require('../../apps/cluster_redline/alert-overlay');
// (1.8.7, the user) the camera, the school zone and speeding in turn, a new one first for 2 s
{const {AlertTurns}=require('../../apps/cluster_redline/vehicle-alerts'),cam={m:400,limit:80},sch={m:200,limit:50},sp={limit:60},at=(steps,end)=>{const t=new AlertTurns();let v;for(let i=0;i<=end;i+=100)v=t.tick(Object.assign({speed:45},steps.filter(x=>x[0]<=i).pop()[1]),i);return ['camera','school','speeding'].filter(k=>v[k]).join('+');};
 const A=[[0,{camera:cam}],[5000,{camera:cam,school:sch}]];for(const [t,w] of [[4900,'camera'],[5000,'school'],[6900,'school'],[7000,'camera'],[8900,'camera'],[9000,'school'],[11000,'camera']])assert.strictEqual(at(A,t),w,String(t));
 const B=A.concat([[7500,{camera:cam,school:sch,speeding:sp}],[12000,{school:sch}]]);assert.strictEqual(at(B,7500),'speeding','the newest');assert.strictEqual(at(B,9500),'camera');assert.strictEqual(at(B,11500),'school');assert.strictEqual(at(B,12000),'school');
 assert.deepStrictEqual([0,1900,2000,4000].map(t=>at([[0,{camera:cam,school:sch}]],t)),['camera','camera','school','camera'],'together: in turn');
 const one=(v,t)=>at([[0,v]],t);for(const t of [0,2500])assert.strictEqual(one({camera:Object.assign({zone:'child'},cam),school:sch},t),'camera','its own school zone');
 for(const t of [0,2500]){assert.strictEqual(one({speed:90,camera:cam,speeding:{limit:80}},t),'camera','red for it already');assert.strictEqual(one({speed:55,school:sch,speeding:{}},t),'school');}assert.strictEqual(one({speed:90,camera:cam,speeding:sp},2500),'speeding','another limit');
 const t=new AlertTurns();assert.strictEqual(t.tick(null,0),null);t.tick({speeding:sp},0);assert(t.fresh);t.tick({speeding:sp},100);assert(!t.fresh);t.tick(null,200);t.tick({speeding:sp},2000);assert(!t.fresh,'back within 3 s');t.tick({speeding:sp},9000);assert(t.fresh);}
const {demand}=require('../../apps/cluster_redline/data-demand');
const {settings}=require('../../apps/cluster_redline/policy');
const D=require('../../apps/cluster_redline/display-config');
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
const dist=(m)=>({distance:String(m),unit:'METER',rawDistance:m});
const tooFast=(limit)=>({value:{reason:{speedLimitInfo:{speedLimit:limit,speedUnit:'KM_P_H',speedingInfo:'TOO_FAST'}},suggestionType:'NONE',accepted:false}});
const ok=(events)=>({GuidanceEventListError:'NO_ERROR',viewContent:[{eventsInView:events}]});
(async()=>{
 // decode
 {const d=decode(ok([{speedCamera:{formattedDistance:dist(420),speedLimitAssistInfo:{value:{reason:{speedLimitInfo:{speedLimit:60,speedUnit:'KM_P_H',speedingInfo:'SPEED_OKAY'}}}}}},
   {schoolZone:{formattedDistance:dist(150),isInsideEvent:false,speedLimitAssistInfo:tooFast(30)}},{intersection:{formattedDistance:dist(80)}}]));
  assert(d.ok);assert.deepStrictEqual(d.kinds,{speedCamera:1,schoolZone:1,intersection:1});
  assert.deepStrictEqual(d.camera,{m:420,text:'400 m',section:false,inside:false,limit:60},'distance shown in 50 m steps');
  assert.deepStrictEqual(d.school,{m:150,text:'150 m',inside:false,limit:30});assert.deepStrictEqual(d.speeding,{limit:30},'the car\'s own TOO_FAST');}
 {const d=decode(ok([{speedSectionCamera:{formattedDistance:dist(0),isInsideEvent:true,averageSpeed:80,speedUnit:'KM_P_H'}}]));
  assert.deepStrictEqual(d.camera,{m:0,text:null,section:true,inside:true,limit:80},'inside a section: its average speed limit');}
 {const d=decode(ok([{speedCamera:{formattedDistance:dist(1800)}},{schoolZone:{formattedDistance:dist(900)}},{speedCamera:{formattedDistance:dist(300),unreliable:true}}]));
  assert.strictEqual(d.camera,null,'far camera: not yet');assert.strictEqual(d.school,null,'far school zone: not yet');}
 assert.deepStrictEqual([shownDistance(424,'424 m'),shownDistance(426,'426 m'),shownDistance(24,'24 m'),shownDistance(1260,'1.3 km'),shownDistance(null,'?')],['400 m','450 m','0 m','1.3 km','?'],'50 m steps keep re-uploads down');
 // (1.6.68) in a section the list's average and distance left stay, unless a camera with a lower limit is warned of
 {const {cameraOf}=require('../../apps/cluster_redline/vehicle-alerts'),sec={section:true,inside:true,limit:80,avg:78,remain:2100},cam={m:200,limit:80},ins={section:true,inside:true,m:0,limit:80};
  assert.strictEqual(cameraOf(ins,sec),sec);assert.strictEqual(cameraOf(cam,sec),sec);const low={m:200,limit:50};assert.strictEqual(cameraOf(low,sec),low);
  assert.strictEqual(cameraOf(cam,{m:210,limit:80}),cam);assert.strictEqual(cameraOf(null,sec),sec);assert.strictEqual(cameraOf(ins,null),ins);assert.strictEqual(cameraOf(null,null),null);}
 // (1.6.69, the user) from 500 m below 70 km/h, whatever the car's own step says; 70 km/h and more from 1 km; without a limit from the car's warning step, or 1 km
 {const cam=(m,step,limit)=>decode(ok([{speedCamera:{formattedDistance:dist(m),guidingStep:step,speedLimitAssistInfo:{value:{reason:{speedLimitInfo:{speedLimit:limit===undefined?40:limit,speedUnit:'KM_P_H',speedingInfo:'UNKNOWN'}}}}}}])).camera;
  ['GS0','GS1','GS2','GS31',undefined].forEach(s=>{assert.strictEqual(cam(501,s),null,s);assert.strictEqual(cam(500,s).m,500,s);assert.strictEqual(cam(467,s).limit,40,s+': the limit before the car warns, for the red');});assert.strictEqual(cam(501,'GS31',60),null);assert.strictEqual(cam(467,'GS2',0),null,'no limit: the car decides');assert.strictEqual(cam(900,'GS31',0).m,900);assert.strictEqual(cam(900,undefined,0).m,900);assert.strictEqual(cam(289,'GS31').m,289);assert.strictEqual(cam(25,'GS32').m,25);
  assert.strictEqual(cam(900,'GS1',80).m,900);assert.strictEqual(cam(900,'GS1',70).m,900);assert.strictEqual(cam(1001,'GS1',80),null);
  // the nearer one
  const two=decode(ok([{speedCamera:{formattedDistance:dist(200),guidingStep:'GS31'}},{speedCamera:{formattedDistance:dist(370),guidingStep:'GS0'}}]));assert.strictEqual(two.camera.m,200);assert.strictEqual(two.kinds.speedCamera,2);
  // '7.4' KM comes with 7429 (metres)
  const far=(d,raw)=>decode(ok([{speedCamera:{formattedDistance:{distance:d,unit:'KM',rawDistance:raw}}}])).camera;assert.strictEqual(far('7.4',7429),null);assert.strictEqual(far('1.0',980).m,980);}
 assert.strictEqual(decode({GuidanceEventListError:'UNKNOWN_VIEW_ID'}).ok,false);assert.strictEqual(decode(null).ok,false);
 {const d=decode(ok([{speedCamera:{formattedDistance:{distance:'0,5',unit:'KM',rawDistance:0.5}}}]));assert.strictEqual(d.camera.m,500,'km');}
 // query, includedTypes fallback, freshness, modes
 {let t=0,replies=[];const asked=[];const sub={proxy:{},available:false};
  const v=new VehicleAlerts(()=>t,(proxy,method,args)=>{asked.push(args.viewConfigs[0].viewport.includedTypes);const r=replies.shift();return r instanceof Error?Promise.reject(r):Promise.resolve(r);});
  v.attach(sub);v.tick(0,false);assert.strictEqual(asked.length,0,'off: no query');
  replies.push({GuidanceEventListError:'INVALID_VIEW_PARAMS'},ok([]),new Error('refused'),ok([{schoolZone:{formattedDistance:dist(0),isInsideEvent:true}}]));
  for(let i=0;i<4;i++){t+=1000;v.tick(t,true);await settle();}
  assert.deepStrictEqual(asked,[TYPES,[TYPES[0]],[TYPES[1]],[TYPES[2]]],'full set, then each kind alone');
  assert.deepStrictEqual(v.types,[TYPES[0],TYPES[2]],'only the accepted kinds are kept');assert.strictEqual(v.state,'ready','availability not reported: still asked');
  assert.deepStrictEqual(v.read(t,'all').school,{m:0,text:null,inside:true,limit:null});
  assert.strictEqual(v.read(t,'speed'),null,'mode speed: no school zone');assert.strictEqual(v.read(t,'off'),null);
  replies.push(ok([]));t+=1000;v.tick(t,true);await settle();assert.deepStrictEqual(asked[4],v.types);assert.strictEqual(v.read(t,'all'),null,'cleared when the car stops reporting it');
  replies.push(ok([{speedCamera:{formattedDistance:dist(200)}}]));t+=1000;v.tick(t,true);await settle();assert(v.read(t,'camera'));
  assert.strictEqual(v.read(t+4000,'camera'),null,'stale after 3 s');
  v.tick(t+5000,false);assert.strictEqual(v.state,'off');assert.strictEqual(v.read(t+5000,'all'),null);v.stop();}
 {let t=0;const v=new VehicleAlerts(()=>t,()=>Promise.resolve({GuidanceEventListError:'INVALID_VIEW_PARAMS'}));v.attach({proxy:{}});
  for(let i=0;i<5;i++){t+=1000;v.tick(t,true);await settle();}assert.strictEqual(v.state,'types_rejected');
  t+=1000;v.tick(t,true);await settle();assert.strictEqual(v.queries,5,'rejected (empty list too): not asked again for 30 s');}
 // the 2026-11-14 drive log: every named type refused, the empty list accepted
 {let t=0;const asked=[];const v=new VehicleAlerts(()=>t,(p,m,args)=>{const ty=args.viewConfigs[0].viewport.includedTypes;asked.push(ty);return Promise.resolve(ty.length?{GuidanceEventListError:'INVALID_VIEW_PARAMS'}:ok([{speedCamera:{formattedDistance:dist(300)}}]));});
  v.attach({proxy:{}});for(let i=0;i<6;i++){t+=1000;v.tick(t,true);await settle();}
  assert.deepStrictEqual(asked[4],[],'then the empty list');assert.deepStrictEqual(v.types,[]);assert.deepStrictEqual(asked[5],[],'kept');assert(v.read(t,'camera'));}
 // demand: GuidanceEventList only while alerts are on; yield follows the phone's guidance flags
 {const on=demand(settings({appEnabled:true,hudCarAlerts:'all',navDisplayMode:'stock'}),null),off=demand(settings({appEnabled:true,hudCarAlerts:'off',navDisplayMode:'stock'}),null);assert.strictEqual(settings({}).hudCarAlerts,'all','all by default (1.3.48)');
  assert(on.fields.has('de.bmw.infotainment.navigation.guiding.GuidanceEventList'));assert(!off.fields.has('de.bmw.infotainment.navigation.guiding.GuidanceEventList'));
  assert(!demand(settings({appEnabled:true,hudCarAlerts:'all',hudCarAlertHidden:true,navDisplayMode:'stock'}),null).fields.has('de.bmw.infotainment.navigation.guiding.GuidanceEventList'),'hidden: not read');
  const y=demand(settings({appEnabled:true,clusterYieldGuidance:'phone',allClusterOutput:'redline',hudNavigationEnabled:false}),null);
  assert(Array.from(y.fields).some(f=>/CarPlayManager\.projectedGuidanceActive$/.test(f)),'yield reads CarPlay guidance flags');
  assert(Array.from(y.fields).some(f=>/AndroidAutoProjectedManager\.projectedGuidanceMetadataAvailable$/.test(f)));}
 // settings
 {assert.strictEqual(settings({}).hudCarAlerts,'all');assert.strictEqual(settings({hudCarAlerts:'bogus'}).hudCarAlerts,'all');
  ['speed','school','camera','all'].forEach(m=>assert.strictEqual(settings({hudCarAlerts:m}).hudCarAlerts,m));
  const c=settings({hudCarAlertOffsetX:-20,hudCarAlertOffsetY:-20,hudCarAlertScale:100}),r=D.navRect(c,'CarAlert');
  assert.deepStrictEqual(r,{x:Math.round((800-460)/2+50-20),y:195,w:460,h:150});   // (1.4.3: measured 25 px higher; 1.4.17: 460 wide, 50 px right)
 assert(!D.NAV_PARTS.some(p=>p.key==='CarAlert'),'navigation picture unchanged');
  assert.strictEqual(settings({}).hudAlertOffsetX,0,'the shift alert part keeps its own keys');}
 // overlay (stub painter: the kit canvas is not loaded on the host)
 {const Module=require('module'),orig=Module._load;Module._load=function(req){if(req==='./alert-draw')return {key:v=>JSON.stringify(v),drawSized:(v,w,h)=>({w,h,d:new Uint8Array(w*h*4)})};return orig.apply(this,arguments);};
  const layers=new Map();let n=0,uploads=0;const client={image(o){layers.set(++n,Object.assign({},o));return n;},pixels(){uploads++;},set(r,o){Object.assign(layers.get(r),o);},drop(r){layers.delete(r);}};
  const ov=new AlertOverlay(client),cfg=settings({hudCarAlerts:'all'});
  ov.tick(cfg,null);assert.strictEqual(layers.size,0);
  ov.tick(cfg,{camera:{text:'300 m'}});const l=[...layers.values()][0];assert.strictEqual(l.target,'hud');assert.strictEqual(l.klass,'overlay');assert.strictEqual(l.visible,true);
  const r=D.navRect(cfg,'CarAlert');assert.deepStrictEqual([l.x,l.y,l.w,l.h],[r.x,r.y,r.w,r.h]);
  ov.tick(cfg,{camera:{text:'300 m'}});assert.strictEqual(uploads,1,'unchanged: no pixels');
  ov.tick(cfg,{camera:{text:'250 m'}});assert.strictEqual(uploads,2);
  ov.tick(cfg,null);assert.strictEqual(l.visible,false,'no alert: hidden');
  ov.tick(settings({hudCarAlerts:'all',hudCarAlertOffsetX:50}),{school:{inside:true}});assert.strictEqual(l.visible,true);assert.strictEqual(l.x,D.navRect(settings({hudCarAlertOffsetX:50}),'CarAlert').x,'moves with Position / size');
  ov.tick(settings({hudCarAlerts:'all',hudCarAlertHidden:true}),{school:{inside:true}});assert.strictEqual(l.visible,false,'hidden in Position / size');
  ov.tick(settings({hudCarAlerts:'all',hudCarAlertHidden:true}),Object.assign({preview:true},SAMPLE));assert.strictEqual(l.visible,true,'preview while adjusting');
  ov.close();assert.strictEqual(layers.size,0);Module._load=orig;}
 // speeding and children signs from the camera's sign recognition (shapes as in the 2026-11-14 drive log)
 {const {TrafficSigns}=require('../../apps/cluster_redline/traffic-signs');const {filterTraffic}=require('../../apps/cluster_redline/traffic-config');
  const sign=(type,value)=>({type,value,trafficSignForm:'ROUND',position:{left:false,right:true,overhead:false},firstSupplementalType:'SIGNAL_UNFILLED',secondSupplementalType:'SIGNAL_UNFILLED',additionalInfo:'NO_ADDITIONAL_RESTRICTION',variable:false,location:{locationInvalidFlags:0,x:30,y:-12,z:1.5}});
  const cam=signs=>({eventDataQualifier:'EVENT_DATA_AVAILABLE',extendedQualifier:'NORMAL_OPERATION_MODE',trafficSignRecognition:{version:98,numberSigns:signs.length,speedLimitUnit:'KM_H'},trafficSign:signs,trafficSignRecognitionQuality:signs.map(()=>({qualityType:100,qualityValue:47}))});
  const tsr=cls=>({presentWithdrawalLimitSpeed:1,presentClassLimitSpeed:cls,nextClassLimitSpeed:254,unitOfMeasurementSpeedLimit:0});
  const t=new TrafficSigns();t.sample('TrafficSignRecognition',tsr(6),0);t.sample('TrafficSignRecognitionFrontCamera',cam([sign('SPEED_LIMIT',30)]),0);
  t.sample('statusCarSpeed2',{speedVehicleCentreOfGravity:36*64},0);
  assert.strictEqual(t.alerts(500,'all',true),null,'over for less than a second: nothing yet');
  t.sample('statusCarSpeed2',{speedVehicleCentreOfGravity:36*64},1500);assert.deepStrictEqual(t.alerts(1600,'speed',true),{speeding:{limit:30},school:null},'36 in a 30 for a second: speeding');
  assert.strictEqual(t.alerts(1600,'camera',true),null,'camera mode: not from signs');
  t.sample('statusCarSpeed2',{speedVehicleCentreOfGravity:30*64},1700);assert.strictEqual(t.alerts(1800,'speed',true),null,'back at the limit');
  t.sample('TrafficSignRecognitionFrontCamera',cam([sign('DS_CHILDREN',0),sign('SPEED_LIMIT',30)]),2000);
  assert.deepStrictEqual(t.alerts(2100,'school',true),{speeding:null,school:{sign:true}},'children sign');assert.strictEqual(t.alerts(8500,'school',true),null,'6 s');
  t.sample('TrafficSignRecognitionFrontCamera',cam([sign('DS_CHILDREN',0)]),9000);assert.strictEqual(t.alerts(9100,'school',true),null,'30 s between children alerts');
  assert.strictEqual(t.alerts(9100,'all',false),null,'camera input not live: nothing');
  // (1.6.52) every limit from 10 to 130 km/h, only when the car's class and the camera's number agree
  const at=(cls,read,kmh)=>{const x=new TrafficSigns();x.sample('TrafficSignRecognition',tsr(cls),0);x.sample('TrafficSignRecognitionFrontCamera',cam([sign('SPEED_LIMIT',read)]),0);for(const n of [0,1500]){x.sample('statusCarSpeed2',{speedVehicleCentreOfGravity:kmh*64},n);x.alerts(n,'speed',true);}return x.alerts(1600,'speed',true);};
  for(let v=10;v<=130;v+=10){assert.deepStrictEqual(at(v/5,v,v+4),{speeding:{limit:v},school:null},v+' km/h');assert.strictEqual(at(v/5,v,v+3),null,v+': 3 over');}
  assert.strictEqual(at(12,80,100),null,'the two differ');assert.strictEqual(at(13,60,100),null,'an unknown class');assert.strictEqual(at(254,60,100),null,'withdrawn');assert.strictEqual(at(28,140,160),null,'no such limit');
  {const x=new TrafficSigns();x.sample('TrafficSignRecognition',tsr(13),0);x.sample('TrafficSignRecognitionFrontCamera',cam([sign('SPEED_LIMIT',60)]),0);const g=x.diagnostics(1);assert.deepStrictEqual([g.rawClass,g.lastCamera],[13,60],'the check line has both');}
  if(process.argv[2]){const {SettingsPage}=require(path.join(path.resolve(process.argv[2]),'source/javascript/settings-ui')),st=(list,cams)=>SettingsPage.prototype.alertStatus.call({liveState:{vehicleAlerts:{state:'ready',replies:1,kinds:{},list}}},{hudCarAlerts:'all',hudCarCams:cams});const no=/도우미 미설치/;assert(no.test(st({helper:false},'db'))&&!no.test(st({helper:true},'db'))&&!no.test(st({helper:false},'nav')),'says that the list needs the helper');}
  // install time: added read-only from the catalog, only with valid ids and a known instance
  const catalog={interfaces:{'de.bmw.infotainment.vehicle.Vehicle2':{fields:{statusCarSpeed2:{getter:{id:7},notifier:{id:32775}}}},'de.bmw.dass.TrafficSignRecognition':{events:{TrafficSignRecognition:{eventId:32900}}},'de.bmw.environmentalmodel.SignRecognitionFrontCamera':{events:{TrafficSignRecognitionFrontCamera:{eventId:5}}}},
   instanceIDs:{'de.bmw.infotainment.vehicle.Vehicle2':{'1':1},'de.bmw.dass.TrafficSignRecognition':{'1':1},'de.bmw.environmentalmodel.SignRecognitionFrontCamera':{'1':1}}};
  const m=filterTraffic({proxies:{}},catalog).proxies;
  assert.deepStrictEqual(m['de.bmw.infotainment.vehicle.Vehicle2'],{instances:'1',attributes:{statusCarSpeed2:'rs'}});
  assert.deepStrictEqual(m['de.bmw.dass.TrafficSignRecognition'],{instances:'1',broadcasts:['TrafficSignRecognition']});
  assert(!m['de.bmw.environmentalmodel.SignRecognitionFrontCamera'],'invalid eventId: not added');assert.deepStrictEqual(filterTraffic({proxies:{}},{}).proxies,{},'no catalog: nothing');
  // demand: signs for speeding / school / all, route events for camera / all
  const f=mode=>Array.from(demand(settings({appEnabled:true,hudCutin:'off',hudVru:'off',hudCarAlerts:mode,navDisplayMode:'stock'}),null).fields);
  assert(f('speed').some(x=>/SignRecognitionFrontCamera/.test(x))&&f('speed').some(x=>/Vehicle2\.statusCarSpeed2/.test(x))&&!f('speed').some(x=>/GuidanceEventList/.test(x)));
  assert(f('camera').some(x=>/GuidanceEventList/.test(x))&&!f('camera').some(x=>/TrafficSign/.test(x)));
  assert(f('all').some(x=>/GuidanceEventList/.test(x))&&f('all').some(x=>/TrafficSignRecognition\.TrafficSignRecognition$/.test(x)));
  assert(!f('off').some(x=>/TrafficSign|Vehicle2|GuidanceEventList/.test(x)));}
 if(process.argv[2]){
  const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),A=require(path.join(dir,'alert-draw'));
  const count=cv=>{let k=0;for(let i=3;i<cv.d.length;i+=4)if(cv.d[i])k++;return k;};
  const one=k=>count(A.draw({[k]:SAMPLE[k]}));assert(one('speeding')>500&&one('school')>500&&one('camera')>500,'each icon draws');
  // (1.6.54, the user) a camera picture at the right, a traffic light with it where the signal is checked too; the words clear of them
  {const cam=o=>({camera:Object.assign({m:280,limit:60},o),speed:54}),pick=o=>A.pick(cam(o));assert.deepStrictEqual([pick({}).icon,pick({signal:true}).icon,pick({zone:'child',signal:true}).icon,pick({section:true,inside:true,avg:98,remain:4000}).icon],['camera','both','both','camera']);
   assert(!A.pick({speeding:{limit:60},speed:70}).icon&&!A.pick({school:{sign:true}}).icon,'no camera: no picture');assert(/신호·과속/.test(pick({signal:true}).title));
   const {ScaledCanvas}=require(path.join(dir,'kit/canvas')),t0=ScaledCanvas.prototype.text;let right=0;ScaledCanvas.prototype.text=function(s,x,y,size,c,o){if(y>30&&x>60&&(!o||o.align!=='center'))right=Math.max(right,x+this.textWidth(s,size,o));return t0.apply(this,arguments);};
   try{for(const [o,edge] of [[{signal:true,m:1000,limit:120},A.BW-68],[{m:1000,limit:120},A.BW-58],[{section:true,inside:true,avg:128,remain:12000},A.BW-58]]){right=0;A.drawSized({camera:Object.assign({limit:60},o),speed:188},460,150);assert(right>100&&right<=edge,JSON.stringify(o)+' '+right+' / '+edge);}}finally{ScaledCanvas.prototype.text=t0;}}
  // (1.7.56, the user) in relief: the way left as 14 lights, at least one lit; the kept ground is not painted over; the same with and without the box
  {const B=require(path.join(dir,'badge-box')),v=(m,limit)=>({camera:{m,limit},speed:50}),lit=m=>{const c=A.draw(v(m,60)),y=Math.round(67*2),row=[];for(let i=0;i<14;i++){const k=(y*c.w+Math.round((76+i*10.5+4.25)*2))*4;row.push(c.d[k+2]>200);}return row.filter(Boolean).length;};
   for(const box of ['on','off']){B.set({hudCarAlertBox:box});assert.deepStrictEqual([500,490,250,0].map(lit),[0,1,7,14],'box '+box);
    const first=Buffer.from(A.draw(v(300,60)).d);A.draw(v(100,60));A.draw(v(300,100));assert(first.equals(Buffer.from(A.draw(v(300,60)).d)),'drawn again: the same');}B.set({});
   assert(!/좌/.test(A.pick({camera:{section:true,inside:true,avg:90,remain:4200,limit:100},speed:90}).title),'the way left, not the left side');}
  // (1.7.63, the user) the speed now is not on it: it only turns it red, and a change of it within the limit draws nothing anew
  {const c=(speed)=>({camera:{m:300,limit:60},speed});assert.strictEqual(A.key(c(50)),A.key(c(55)));assert.notStrictEqual(A.key(c(55)),A.key(c(65)));assert(!/km\/h/.test(A.key(c(55))));assert(!/km\/h/.test(A.key({school:{m:150,limit:30},speed:20})));assert(/71 km\/h/.test(A.key({speeding:{limit:60},speed:71})),'speeding keeps its figure');}
  // (1.6.55) the quiet choice is kept, and a wrong value falls back
  {const {settings}=require('../../apps/cluster_redline/policy');assert.deepStrictEqual(['quiet','nav','db','x'].map(v=>settings({hudCarCams:v}).hudCarCams),['quiet','nav','db','db']);}
  assert.strictEqual(A.key(SAMPLE),A.key({speed:SAMPLE.speed,camera:SAMPLE.camera}),'1.3.99: one badge, the camera first');assert.strictEqual(A.pick({school:SAMPLE.school,speeding:SAMPLE.speeding}).kind,'school','then the school zone');assert.strictEqual(count(A.draw(null)),0);
  const s=A.drawSized(SAMPLE,231,105);assert(s.w<=231&&s.h<=105);
  const {SettingsPage}=require(path.join(dir,'settings-ui')),{Canvas}=require(path.join(dir,'kit/canvas')),spec=require(path.join(dir,'kit/app-spec.json'));
  const vals={};spec.settings.forEach(x=>{vals[x.key]=x.default;});
  const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},()=>{},'test');
  page.selectTab(3);assert(!page.keys().includes('hudCarAlerts'),'no option: always on (1.3.48)');
  page.openLayout();const i=page.layoutParts().findIndex(p=>p.key==='CarAlert');assert(i>=0,'Vehicle alerts in the NAV Position / size');
  page.selectLayoutPart(i,true);assert(/^nav:CarAlert@/.test(vals.layoutPreview));page.adjust(0,1);page.adjust(2,1);
  assert.strictEqual(vals.hudCarAlertOffsetX,D.defaults.hudCarAlertOffsetX+10);assert.strictEqual(vals.hudCarAlertSize,D.defaults.hudCarAlertSize+5,'(1.4.3: the view\'s left middle by default)');
  page.back();assert.strictEqual(vals.layoutPreview,'');
  const cv=new Canvas(1600,520);page.draw(cv,'',{vehicleAlerts:{state:'ready',queries:3,replies:2,kinds:{speedCamera:1}}});
 }
 console.log('PASS: vehicle alerts: speeding and children signs from the camera sign recognition (log shapes), install-time inputs, route event decoding (camera, section, school zone, the car\'s TOO_FAST), includedTypes fallback, freshness and modes, HUD overlay, demand (alerts, yield flags), NAV tab row and Position / size'+(process.argv[2]?', icons and settings screen':''));
})().catch(e=>{console.error(e);process.exitCode=1;});
