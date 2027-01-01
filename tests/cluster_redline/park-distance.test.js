'use strict';
// 1.4.29 / redline-lead 0.11.0 (the user: a parking radar on the HUD while reversing): the park distance is read to see
// what it sends, by the app (optional ParkDistanceInformation / PDCFunctions) and by the helper as root (probe.js, the
// numbers from the car's interface descriptions), shown on the QR log screen and written with each frame of the
// warning recording. Nothing is drawn yet; nothing is sent to the car.
// 1.4.30 / 0.11.1 (the user's car: weather came as root, the park distance not): the services looked for on any instance,
// one offered elsewhere than 1 subscribed there; probe.txt on the QR page says what came; the screen says what is offered.
// Usage: node park-distance.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const PD=require(root+'/park-distance'),{RoadLog}=require(root+'/road-log'),{SettingsPage}=require(root+'/settings-ui');
const spec=require(root+'/kit/app-spec.json'),repo=path.join(__dirname,'../..');
// the app asks for them, optional
{const app=JSON.parse(fs.readFileSync(path.join(repo,'apps/cluster_redline/app.json'),'utf8'));
 const a=app.signals[PD.IFACE],b=app.signals[PD.ACTIVE_IFACE];assert(a&&a._optional&&a.RearDistanceNotificationPDC2==='rs'&&a.FrontDistanceNotificationPDC2==='rs','declared, optional');assert(b&&b._optional&&b.statusFunctionActivePDC==='rs'&&b.distanceNotificationFlankProtectionLeft==='rs'&&b.distanceNotificationFlankProtectionRight==='rs','the sides, left and right');}
// the helper's numbers from the car's descriptions; a field not found listed with why
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pdc-'));
const put=(app,iface,o)=>{const d=path.join(tmp,app,'someipInterfaces');fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,iface.replace(/\./g,'_')+'.json'),JSON.stringify(o));};
put('oap_12206','de.bmw.dass.ParkDistanceInformation',{serviceId:0x3532,version:{major:1,minor:0},fields:{RearDistanceNotificationPDC2:{notifier:{id:0x8002,eventGroups:[5]}},FrontDistanceNotificationPDC2:{notifier:{eventId:0x8001}}}});
put('oap_12227','de.bmw.dass.parking.PDCFunctions',{serviceId:0x300e,version:{major:1},fields:{distanceNotificationFlankProtectionLeft:{event:{id:0x8005,groups:[1,4]}},distanceNotificationFlankProtectionRight:{notifier:{id:0x8004}}}});
put('oap_12206','de.bmw.environmentalmodel.environmentalconditions.Weather',{serviceId:0xd028,version:{major:1},fields:[{name:'RecognitionWeather',getter:{id:1}}]});
const probe=require(path.join(repo,'native/redline-lead/probe'));
{const r=probe.specs(tmp);
 assert.deepStrictEqual(r.list.map(s=>s.spec),['0x3532:1:1:5:0x8002:f','0x3532:1:1:1:0x8001:f','0x300e:1:1:1:0x8005:f','0x300e:1:1:4:0x8004:f','0xb50e:1:1:1:0x8022:f','0xb50e:1:1:1:0x8023:f','0xb048:1:1:1:0x8001:f','0x5531:1:1:1:0x8001:f','0x5531:1:1:3:0x8003:f'],'the event group given, else the notifier id\'s low part');
 assert(r.missing.some(m=>/RecognitionWeather: no notifier \{"name":"RecognitionWeather","getter"/.test(m)),'the description\'s shape when no notifier: '+r.missing);
 assert(r.missing.some(m=>/PDCFunctions\.statusFunctionActivePDC: no such field/.test(m)));}
// (0.11.6) FASuS's side protection: not in the apps' descriptions (they hold only what those apps asked for), so the
// numbers found in the car's catalog (0x8022 / 0x8023, group 1); a description that has them wins
{assert.deepStrictEqual(probe.specs(path.join(tmp,'none')).list.map(x=>x.field+'='+x.spec),['statusDistanceSideProtectionLeft=0xb50e:1:1:1:0x8022:f','statusDistanceSideProtectionRight=0xb50e:1:1:1:0x8023:f','bcDataAll=0xb048:1:1:1:0x8001:f','wiper=0x5531:1:1:1:0x8001:f','rainSensorWiperSpeed=0x5531:1:1:3:0x8003:f']);
 const d=path.join(tmp,'fasus','oap_12205','someipInterfaces');fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'de_bmw_infotainment_fasus_FASuS.json'),JSON.stringify({serviceId:0xb50e,version:{major:1},fields:{displayDriverAssistenceSystemLongitudinalGuidance:{event:{id:0x8002,groups:[2]}},statusDistanceSideProtectionLeft:{event:{id:0x8022,groups:[7]}}}}));
 assert.deepStrictEqual(probe.specs(path.join(tmp,'fasus')).list.map(x=>x.spec),['0xb50e:1:1:7:0x8022:f','0xb50e:1:1:1:0x8023:f','0xb048:1:1:1:0x8001:f','0x5531:1:1:1:0x8001:f','0x5531:1:1:3:0x8003:f'],'described: its own; not: the known one');}
// redline-someip's lines: the values raw, counted
{const p=new probe.Probe(tmp);p.on=true;p.start();assert.strictEqual(p.line('ok'),false);assert.strictEqual(p.child,'registered');p.line('av 0x3532 1 1');
 assert.strictEqual(p.line('ev 0x3532 0x8002 0A0B0C',5),true);assert.strictEqual(p.line('ev 0x3532 0x8002 0a0b0c',6),false,'the same value: no new message');
 assert.strictEqual(p.line('ev 0x3532 0x9999 00'),false,'not one it asked for');assert.strictEqual(p.line('ev 0x3532 0x8001 '+'ff'.repeat(100)),true);
 const s=p.status();assert.deepStrictEqual(s.values.RearDistanceNotificationPDC2,{n:2,hex:'0a0b0c',at:6});assert.strictEqual(s.values.FrontDistanceNotificationPDC2.hex.length,probe.MAX_BYTES*2,'cut at 64 bytes');assert.deepStrictEqual(s.avail,{'0x3532':true,'0x3532/1':true});}
// the helper: started and stopped by the app's command, its state in the message, nothing when no field is found
(async()=>{
 const bin=path.join(tmp,'fake-someip');fs.writeFileSync(bin,'#!/usr/bin/env node\nconst a=process.argv.slice(2).join(" ");console.log("ok");if(/:65535:/.test(a)){setTimeout(()=>console.log("av 0x3532 2 1"),300);}else if(/0x3532:2:/.test(a)){console.log("av 0x3532 2 1");console.log("ev 0x3532 0x8002 1122");console.log("ev 0x3532 0x8009 ab");}else{console.log("av 0x3532 1 0");}setTimeout(()=>{},60000);process.stdin.on("end",()=>process.exit(0));process.stdin.resume();\n');fs.chmodSync(bin,0o755);
 process.env.REDLINE_SOMEIP=bin;process.env.REDLINE_BUS_MS='50';process.env.REDLINE_OAP_ROOT=tmp;process.env.REDLINE_LEAD_DIR=path.join(tmp,'run');
 const lead=require(path.join(repo,'native/redline-lead/redline-lead'));assert.strictEqual(lead.VERSION,'0.15.78');
 const msg=()=>JSON.parse(lead.message(true));assert.strictEqual(msg().probe,undefined,'not asked: not in the message');
 lead.command(JSON.stringify({t:'cmd',probe:true}));await new Promise(r=>setTimeout(r,500));
 assert.strictEqual(msg().probe.avail['0x3532/1'],false,'instance 1 not offered');
 await new Promise(r=>setTimeout(r,1200));
 const m=msg().probe;assert(m&&m.on&&m.child==='registered','started: '+JSON.stringify(m));assert.deepStrictEqual(m.values.RearDistanceNotificationPDC2&&m.values.RearDistanceNotificationPDC2.hex,'1122','subscribed again on instance 2, where the car offers it');
 assert(m.specs.some(x=>x==='RearDistanceNotificationPDC2=0x3532:2:1:5:0x8002:f'),m.specs);assert.deepStrictEqual(m.found['0x3532'],{2:true});
 // probe.txt on the QR page: what came, also an event not asked for, and the car's descriptions
 const {Share}=require(path.join(repo,'native/redline-lead/share'));
 // (helper 0.13.30, the user) probe.txt: only the app's CPU and memory, only with the probe log on
 assert(/probe log off/.test(lead.probeText()),'off: nothing');lead.command(JSON.stringify({t:'cmd',probeLog:true}));
 const t=lead.probeText();assert(!/0x3532 0x8009/.test(t)&&!/ParkDistanceInformation/.test(t)&&/memory/.test(t),t);
 // its fields only for the features on (probeNeed): parking alone reads the parking fields only
 {const P=require(path.join(repo,'native/redline-lead/probe'));assert.deepStrictEqual(['de.bmw.environmentalmodel.environmentalconditions.Weather','de.bmw.body.Wiper','de.bmw.dass.ParkDistanceInformation','de.bmw.powertrain.AcceleratorPedal','de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer'].map(P.needOf),['weather','weather','pdc','eco','music']);
  /* (0.13.31) the gauges' group: only the four fields they read */
  assert.deepStrictEqual([].concat.apply([],P.wanted(['eco']).map(t=>t[1])).sort(),P.ECO_FIELDS.slice().sort());assert(!P.wanted(['eco']).some(t=>/Powertrain$|ResetLogic|ConsumptionHistory2/.test(t[0])));assert(P.wanted(['weather']).some(t=>t[1].indexOf('wiper')>=0));}
 {const sh=new Share(()=>{},{read:()=>null});sh.probeText=()=>t;const out={};sh.serve({method:'GET',url:'/probe.txt'},{writeHead:(c)=>{out.c=c;},end:(b)=>{out.b=b;}});assert.strictEqual(out.c,200);assert(/memory/.test(String(out.b)));
  const pg={};sh.serve({method:'GET',url:'/'},{writeHead:()=>{},end:(b)=>{pg.b=String(b);}});assert(/value="probe\.txt"/.test(pg.b));}
 lead.command(JSON.stringify({t:'cmd',probe:false}));assert.strictEqual(msg().probe,undefined,'stopped');assert(/memory/.test(lead.probeText()),'the probe log kept');
 const comp=JSON.parse(fs.readFileSync(path.join(repo,'native/redline-lead/component.json'),'utf8'));assert.strictEqual(comp.version,'0.15.78');assert(comp.files.some(f=>f.path==='probe.js'),'probe.js installed');
 // the app's side: the state for the screen, the frame for the recording
 const pd=new PD.ParkDistance();assert.strictEqual(pd.frame(null),null,'nothing came: no pd in the frame');
 pd.sample('RearDistanceNotificationPDC2',{sector:[3,4]},1);pd.sample('statusFunctionActivePDC',1,2);pd.sample('distanceNotificationFlankProtectionLeft',{d:45},3);pd.sub={proxy:{},available:true};
 const hp={child:'registered',specs:['RearDistanceNotificationPDC2=0x3532:1:1:5:0x8002:f','distanceNotificationFlankProtectionLeft=0x300e:1:1:3:0x8003:f'],avail:{'0xd028':false,'0x3532/1':true,'0x300e/1':false},values:{RearDistanceNotificationPDC2:{n:3,hex:'0a0b'},distanceNotificationFlankProtectionRight:{n:2,hex:'ff01'},statusDistanceSideProtectionRight:{n:2,hex:'ff01'}},missing:['de.bmw.environmentalmodel.environmentalconditions.Weather.RecognitionWeather: no notifier {"getter":{}}']};
 assert.deepStrictEqual(pd.frame(hp),['subscribed','{"sector":[3,4]}',null,'{"d":45}',null,'1','registered','0a0b',null,null,'ff01',null,null]);
 const st=pd.status(hp);assert.strictEqual(st.state,'subscribed');assert.strictEqual(st.rear.received,1);
 // the QR log screen
 const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 const at=(live)=>Object.assign(Object.create(page),{liveState:live});
 const park=(live)=>page.parkStatus.call(at(live)),wx=(live)=>page.weatherStatus.call(at(live));
 const got=park({parkDistance:st});assert(/sector:\[3,4\]/.test(got)&&/(left|좌) 1 · \{d:45\}/.test(got)&&/(root|루트): 3 · 0a0b/.test(got),got);
 const side=page.parkHelperStatus.call(at({parkDistance:st}));assert(/(right|우) 2 · ff01/.test(side)&&/(left|좌) /.test(side),'the helper\'s sides: '+side);
 assert(/0x3532\/1 (offered by the car|차가 제공함)/.test(side)&&/0x300e\/1 (not offered by the car|차가 제공 안 함)/.test(side),'each service offered or not: '+side);
 assert(/(not in this car's software|이 차 소프트웨어에 없음)/.test(park({parkDistance:new PD.ParkDistance().status(null)})));
 const none=new PD.ParkDistance();none.state='subscribing';none.sub={proxy:{},available:false};assert(/(not offered by the car|차가 제공 안 함)/.test(park({parkDistance:none.status({child:'old_helper'})}))&&/0\.11\.0/.test(park({parkDistance:none.status({child:'old_helper'})})),'an older helper');
 const w=wx({weather:{state:'subscribed',available:false,received:0},parkDistance:st});assert(/(not found|못 찾음) \(no notifier\)/.test(w),'the weather line: what the helper found: '+w);
 // (1.4.31) the car's layouts decoded: the gaps (255 none), the weather (the user's ff0400: clear, sight unknown, intensity 0)
 assert.deepStrictEqual(PD.gaps('1e28ffff32ffff0a',8),[30,40,null,null,50,null,null,10]);assert.strictEqual(PD.gaps('1e28',8),null);
 assert.deepStrictEqual(PD.weatherOf('ff0400'),{weather:'clear',sight:null,intensity:0});assert.strictEqual(PD.weatherOf('030007').weather,'rain');
 {const dec=page.parkStatus.call(at({parkDistance:Object.assign({},st,{helper:Object.assign({},st.helper,{values:{RearDistanceNotificationPDC2:{n:9,hex:'1e28ffff32ffff0a'}}})})}));assert(/9 · 30 40 - - \| 50 - - 10/.test(dec),dec);
  const w2=wx({weather:{state:'subscribed',available:false,received:0},parkDistance:{helper:{child:'registered',values:{RecognitionWeather:{n:399,hex:'ff0400'}}}}});assert(/399 · (weather clear|맑음) · (sight|시야) (unknown|모름) · (intensity|강도) 0/.test(w2),w2);}
 // the recording writes it
 const files={};const fsx={statSync:f=>{if(!(f in files))throw new Error('none');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},renameSync(){},unlinkSync(){}};
 const log=new RoadLog({fs:fsx,dir:'/d',clock:()=>0});log.frame({light:{at:1000,data:{id:63,arrow:15,dir:15,color:15,status:15}}},2,{pd:pd.frame(hp)});log.miss();
 const ls=files['/d/road-alerts.log'].trim().split('\n').map(l=>JSON.parse(l));assert(/pd: \[park distance/.test(ls[0].keys));assert.strictEqual(ls[1].pd[7],'0a0b');assert.strictEqual(ls[1].pd[10],'ff01');
 // (1.4.42) the side distances in each frame (sp: [left, right] as sent)
 {const f2={};const fx={statSync:f=>{if(!(f in f2))throw new Error('none');return {size:f2[f].length};},appendFileSync:(f,t)=>{f2[f]=(f2[f]||'')+t;},renameSync(){},unlinkSync(){}};const lg=new RoadLog({fs:fx,dir:'/d',clock:()=>0});lg.frame({light:{at:1000,data:{id:63,arrow:15,dir:15,color:15,status:15}}},8,{sp:['54fefefefe64','42fefefefe46']});lg.miss();
  const l2=f2['/d/road-alerts.log'].trim().split('\n').map(l=>JSON.parse(l));assert(/sp: \[side protection left/.test(l2[0].keys));assert.deepStrictEqual(l2[1].sp,['54fefefefe64','42fefefefe46']);
  assert.deepStrictEqual(PD.gaps('54fefefefe64',6),[84,null,null,null,null,100],'253 / 254 none');
  assert(fs.readFileSync(root+'/worker.js','utf8').includes("l = h('statusDistanceSideProtectionLeft'), r = h('statusDistanceSideProtectionRight'); return l || r ? [l, r] : null;"),'the worker records them');}
 // the worker: subscribes, asks the helper while QR log collection or the warning recording is on, hands both on
 const src=fs.readFileSync(root+'/worker.js','utf8');assert(/watchPd\(PD\.IFACE/.test(src)&&/cmd\.probe = true/.test(src)&&/config\.roadLog === 'on' \? \['weather', 'pdc'\]/.test(src)&&/pd: parkDistance\.frame\(probeLive\)/.test(src)&&/parkDistance: parkDistance\.status\(probeLive\)/.test(src));
 fs.rmSync(tmp,{recursive:true,force:true});
 console.log('PASS: the park distance: declared optional, the helper\'s numbers from the car\'s descriptions (probe 0.11.1: any instance looked for, probe.txt; started and stopped by the app), raw on the QR log screen and in the warning recording');
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
// (helper 0.13.34, app 1.5.73) probe.txt: the app's CPU by part (its own measurement) and by thread
{const {MemoryLog,threadsOf}=require(path.join(repo,'native/redline-lead/memory'));const m=new MemoryLog();m.cgroups=false;m.kernel=false;
 for(let i=0;i<5;i++)m.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',20],['helper',5]]}},1e12+i*1000);
 assert(/CPU by part \(5 s, % of one core\): all 15\.0% · frame 2\.0% · helper 0\.5% · the rest \(the kit, the signals' native side, collections, threads; paint is part of frame, the gc parts are the JS thread stopped for V8 collections, inside the others\) 12\.5%/.test(m.text(1e12+6000)));
 /* (0.13.40, app 1.5.78) the car's signals: in each sample with how many a second, and by interface in the minute */
 {const m5=new MemoryLog();m5.cgroups=false;m5.kernel=false;for(let i=0;i<=10;i++)m5.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',30,20],['signals',20,40],['sig:VehicleInformation',15,30],['sig:FES',5,10]]}},5e12+i*1000);
  const tx=m5.text(5e12+11000);assert(/· frame 3% signals 2% \(40\/s\)$/m.test(tx),tx);assert(/frame 3\.0% · signals 2\.0% · the rest .* 10\.0%/.test(tx),tx);
  assert(/the car's signals by interface \(their handlers, % of one core, a second\): VehicleInformation 1\.5% 30\/s · FES 0\.5% 10\/s/.test(tx),tx);}
 /* (0.13.37) every redline-someip on the head unit, ours and any left behind */
 {const {someipProcs}=require(path.join(repo,'native/redline-lead/memory'));assert(Array.isArray(someipProcs(null,0).list));
  const m4=new MemoryLog();m4.cgroups=false;m4.kernel=false;m4.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7},4e12);m4.someip={raw:{},list:[{pid:5,ppid:process.pid,threads:6,rss:4194304,cpu:1,args:'0xb042:2'},{pid:9,ppid:1,threads:6,rss:4194304,cpu:0,args:'0xb042:3'}]};
  const tx=m4.text(4e12+1000);assert(/redline-someip on the head unit \(every 30 s\): 2 · 1 of this helper, 1 of others or left behind · threads 12 · memory 8\.0 MB · cpu 1%/.test(tx),tx);assert(/pid 9 parent 1 · threads 6/.test(tx));
  const L=require(path.join(repo,'native/redline-lead/redline-lead'));assert(L.kids instanceof Set,'children kept');}
 /* (0.13.36) each 10 s sample carries its own parts, % of one core */
 {const m2=new MemoryLog();m2.cgroups=false;m2.kernel=false;for(let i=0;i<=10;i++)m2.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',30],['menu',10]]}},2e12+i*1000);
  assert(/· frame 3% menu 1%$/m.test(m2.text(2e12+11000)),'sample parts');}
 const a=threadsOf(process.pid,null,0);{const e=Date.now()+300;while(Date.now()<e);}const b=threadsOf(process.pid,a.raw,1000);assert(b.count>=1&&Array.isArray(b.list));assert(b.top===null||(b.top.length===2&&typeof b.top[1]==='number'),'0.14.0: the busiest other thread');
 assert(a.raw[process.pid],'the JS thread read');assert(b.list.some(x=>x[0]==='main (JS)'),'0.13.43: the JS thread apart '+JSON.stringify(b.list));
 const W=require(path.join(repo,'apps/cluster_redline/work-meter'));W.take();W.add('frame',process.hrtime());const t=W.take();assert(typeof t.cpu==='number'&&t.parts[0][0]==='frame');
 /* (1.5.75) CPU time from start(), and how many times; the probe sample shows the repaints a second */
 W.add('paint',W.start());W.add('paint',W.start());const t2=W.take();assert(t2.parts[0][0]==='paint'&&t2.parts[0][2]===2);
 {const m3=new MemoryLog();m3.cgroups=false;m3.kernel=false;for(let i=0;i<=10;i++)m3.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',40,20],['paint',30,15]]}},3e12+i*1000);
  const tx=m3.text(3e12+11000);assert(/· frame 4% paint 3% \(15\/s\)$/m.test(tx),'paints a second');assert(/frame 4\.0% · paint 3\.0% · the rest .* 11\.0%/.test(tx),'paint not counted twice');}
 // 1.5.82 / 0.14.0: V8's collections as parts with how many a second, not taken from the rest; the thread count and the busiest other thread
 {const m5=new MemoryLog();m5.cgroups=false;m5.kernel=false;for(let i=0;i<=10;i++)m5.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',40,20],['gc minor',10,5]]},v8m:[(i===5?30:2)*1048576,3*1048576,'memory-reducer flush-code']},5e12+i*1000);
  const tx=m5.text(5e12+11000);assert(/frame 4% gc minor 1% \(5\/s\)$/m.test(tx),tx);assert(/the rest .* 11\.0%/.test(tx),'gc inside the others');assert(/threads: JS \d+% others \d+% \(\d+ threads/.test(tx),tx);assert(/V8 compiler 30\.0 MB code 3\.0 MB/.test(tx),'1.5.83: the highest compiler memory of the reports '+tx);assert(/V8 keeps its compiled code \(app 1\.5\.84\): no memory-reducer, no flush-code/.test(tx),tx);}}
