'use strict';
// 1.5.40 Fuel economy check: the install adds the consumption, coasting, recuperation and accelerator pedal fields this
// unit's catalog has (economy-config.js), read only; economy-check.js reads them only while the check is on and shows
// each one's raw members. Optional: node economy-check.test.js <built package dir> (the screen).
const assert=require('assert'),path=require('path'),fs0=()=>require('fs');
const EC=require('../../apps/cluster_redline/economy-check'),CFG=require('../../apps/cluster_redline/economy-config');
const RL='de.bmw.infotainment.resetlogic.ResetLogic',EFF='de.bmw.infotainment.drivingexcitement.Efficiencytainment',PEDAL='de.bmw.powertrain.AcceleratorPedal',CDS2='de.bmw.infotainment.vehicle.CDS2';
// a catalog: ResetLogic with three fields (one without ids), recuperation notified only, the pedal on instance 'Inst1'
const cat={instanceIDs:{[RL]:{'1':1},[EFF]:{'1':1},[PEDAL]:{Inst1:3},[CDS2]:{'1':1}},
 interfaces:{[RL]:{fields:{currentConsumption:{getter:{id:1},notifier:{id:32769}},averageConsumption:{getter:{id:2}},statusCoastingIgr:{}}},
  [EFF]:{fields:{statusPowerRelativRecuperation:{notifier:{id:32770}}}},
  [PEDAL]:{fields:{AngleAcceleratorPedal:{getter:{id:3},notifier:{id:32771}}}},
  [CDS2]:{fields:{statusInjectionVolume:{getter:{id:4},notifier:{id:32772}}}}}};
(async()=>{
 // the install: read-only entries for what the unit has; the app's own CDS2 entry untouched
 const manifest={proxies:{[CDS2]:{instances:'1',attributes:{statusInjectionVolume:'rs',statusLateralAccelerationMassCenter:'rs'}}}};
 const list=CFG.filterEconomy(manifest,cat);
 assert.deepStrictEqual(list.map((c)=>c.id),['current','average','recup','pedal','injection'],'no coasting (no ids), no PHEV field (not in the catalog)');
 assert.deepStrictEqual(manifest.proxies[RL],{instances:'1',attributes:{currentConsumption:'rs',averageConsumption:'r'}});
 assert.deepStrictEqual(manifest.proxies[EFF],{instances:'1',attributes:{statusPowerRelativRecuperation:'s'}});
 assert.deepStrictEqual(manifest.proxies[PEDAL],{instances:'Inst1',attributes:{AngleAcceleratorPedal:'rs'}});
 assert.deepStrictEqual(manifest.proxies[CDS2],{instances:'1',attributes:{statusInjectionVolume:'rs',statusLateralAccelerationMassCenter:'rs'}},'our other inputs untouched');
 assert.strictEqual(list.find((c)=>c.id==='pedal').inst,'Inst1');
 assert.deepStrictEqual(CFG.filterEconomy({},{}),[],'no catalog: nothing');
 // nothing is ever set
 Object.values(manifest.proxies).forEach((p)=>Object.values(p.attributes||{}).forEach((m)=>assert(/^r?s?$/.test(m),m)));
 // the raw members, flattened
 assert.deepStrictEqual(EC.flat({a:{b:3,c:[{d:true}]},e:'X'}),[['a.b',3],['a.c[0].d',1],['e','X']]);
 // reading: one watch per interface and instance, only while on; values counted, changes counted, polled when it can
 {let t=0;const watched=[],subs=[];const signals={watch:(iface,inst,handlers)=>{const s={available:true,shutdown(){s.down=true;},proxy:{getValue:(n)=>Promise.resolve({value:7})}};watched.push([iface,inst,Object.keys(handlers),handlers]);subs.push(s);return Promise.resolve(s);}};
  const e=new EC.EconomyCheck(signals,{info(){},warn(){}},()=>t,list);
  assert.strictEqual(e.status(0).candidates.find((c)=>c.id==='coasting').error,'not in this car\'s catalog');
  e.sync(false);assert.strictEqual(watched.length,0,'off: nothing read');
  e.sync(true);await new Promise((r)=>setImmediate(r));
  assert.deepStrictEqual(watched.map((w)=>[w[0].split('.').pop(),w[1],w[2]]),[['ResetLogic','1',['currentConsumption','averageConsumption']],['Efficiencytainment','1',['statusPowerRelativRecuperation']],['AcceleratorPedal','Inst1',['AngleAcceleratorPedal']],['CDS2','1',['statusInjectionVolume']]]);
  const h=watched[0][3];t=1000;h.currentConsumption({consumptionCurrent:183,unit:'KM_L'});t=1100;h.currentConsumption({consumptionCurrent:184,unit:'KM_L'});
  t=1300;h.currentConsumption({consumptionCurrent:990,unit:'KM_L'});
  let st=e.status(1400),c=st.candidates.find((x)=>x.id==='current');
  assert.strictEqual(c.received,2,'200 ms between looks');assert.strictEqual(c.changes,1);assert.deepStrictEqual(c.values,['consumptionCurrent 990','unit KM_L']);assert(c.fresh);
  assert(!e.status(7000).candidates.find((x)=>x.id==='current').fresh,'stale after 5 s');
  e.sync(false);assert(subs.every((s)=>s.down),'all let go');
  st=e.status(8000);assert.strictEqual(st.on,false);}
 // 1.5.41 economy.log: a line a second while on, the fresh fields only, rolled over at 1 MB
 {const files={},fsm={statSync:(f)=>{if(!(f in files))throw new Error('ENOENT');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},
   renameSync:(a,b)=>{files[b]=files[a];delete files[a];},unlinkSync:(f)=>{delete files[f];}};
  const e=new EC.EconomyCheck(null,null,()=>0,list);e.record(0,50,'/d',fsm);assert.deepStrictEqual(files,{},'off: nothing written');
  e.on=true;e.value(e.cands[0],{consumptionCurrent:183},100);e.record(200,72.34,'/d',fsm);e.record(700,72,'/d',fsm);
  let lines=files['/d/economy.log'].trim().split('\n').map((l)=>JSON.parse(l));assert.strictEqual(lines.length,1,'once a second');
  assert.strictEqual(lines[0].v,72.3);assert.deepStrictEqual(lines[0].current,{consumptionCurrent:183});assert(!('average' in lines[0]),'only what came');
  e.record(6000,0,'/d',fsm);e.record(7000,0,'/d',fsm);lines=files['/d/economy.log'].trim().split('\n');assert.strictEqual(lines.length,2,'one empty line at most while nothing comes');
  assert.strictEqual(e.status(7000).lines,2);
  files['/d/economy.log']='x'.repeat(1024*1024);e.value(e.cands[0],{consumptionCurrent:1},8000);e.record(8100,1,'/d',fsm);assert(files['/d/economy.log.1']&&files['/d/economy.log'].length<200,'rolled over');}
 // 1.5.41 the helper's root reading (0.13.14 probe): shown per field and logged as hex while new
 {const PR=require('../../native/redline-lead/probe');['currentConsumption','statusCoastingIgr','statusPowerRelativRecuperation','AngleAcceleratorPedal'].forEach((f)=>assert(PR.TARGETS.some(([,fs])=>fs.indexOf(f)>=0),f+' probed as root'));
  const files={},fsm={statSync:(f)=>{if(!(f in files))throw new Error('x');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},renameSync(){},unlinkSync(){}};
  const e=new EC.EconomyCheck(null,null,()=>0,[]);e.on=true;
  e.fromHelper({child:'running',values:{currentConsumption:{n:3,hex:'00b7',at:1},RecognitionWeather:{n:9,hex:'ff0400',at:1}},missing:['statusCoastingIgr (no description)']},'connected',1000);
  let st=e.status(1500),c=st.candidates.find((x)=>x.id==='current');assert.deepStrictEqual(c.root,{n:3,hex:'00b7',fresh:true});assert.strictEqual(st.helper.missing.length,1,'only our fields');
  e.record(1500,40,'/d',fsm);assert.deepStrictEqual(JSON.parse(files['/d/economy.log']).root,{current:'00b7'});
  e.fromHelper({values:{currentConsumption:{n:3,hex:'00b7',at:1}}},'connected',9000);assert(!e.status(9000).candidates[0].root.fresh,'no new value: stale');
  e.on=false;e.fromHelper(null,'connected',9100);assert.strictEqual(e.status(9100).helper,null);}
 // 1.5.41 / helper 0.13.14 the Wiper check: the explore finds the wiper module and rain members, subscribes them first
 // after the turn signals, and writes their changes in order (busy bytes masked) into probe.txt
 {const fs=require('fs'),os=require('os'),X=require('../../native/redline-lead/explore');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wiper-')),catFile=path.join(tmp,'cat.json');
  fs.writeFileSync(catFile,JSON.stringify({interfaces:[
   {name:'de.bmw.body.Wiper',serviceId:0x5531,version:{major:1},fields:[{name:'statusWiperFront',notifier:{id:0x8001,eventGroups:[1]}},{name:'statusIntervalWiper',notifier:{id:0x8002,eventGroups:[1]}}]},
   {name:'de.bmw.body.doorsandwindows.SunProtectionRoofWindows',serviceId:0x5501,version:{major:1},fields:[{name:'statusRainMonitoringSHD',notifier:{id:0x8003,eventGroups:[2]}},{name:'controlShadowingPanoramicRoof',notifier:{id:0x8004,eventGroups:[2]}}]},
   {name:'de.bmw.powertrain.Powertrain',serviceId:0x9530,version:{major:1},fields:[{name:'DataPowerTrain2',notifier:{id:0x8005,eventGroups:[1]}}]}]}));
  const x=new X.Explore(catFile,tmp),specs=x.start();
  assert(x.found.list.some((f)=>f.name==='de.bmw.body.Wiper'),'the wiper module found');assert(!x.found.list.some((f)=>/Powertrain/.test(f.name)),'not the powertrain');
  assert(specs.some((sp)=>/^0x5531:1:1:1:0x8001/.test(sp)),'its front wiper subscribed: '+specs.join(' '));
  assert(specs.some((sp)=>/^0x5501:.*0x8003/.test(sp)),'the rain member of another interface');assert(specs.findIndex((sp)=>/0x5531/.test(sp))<specs.findIndex((sp)=>/0x8004/.test(sp)),'the wipers before the rest');
  x.line('ev 0x5531 0x8001 00',1000);x.line('ev 0x5531 0x8001 00',1500);x.line('ev 0x5531 0x8001 02',2000);x.line('ev 0x5531 0x8001 00',3000);
  const t=x.text();assert(/## wiper \/ rain changes in order/.test(t));assert.strictEqual(x.wipers.length,3,'each change once');assert(/Wiper\.statusWiperFront 02/.test(t));
  fs.rmSync(tmp,{recursive:true,force:true});}
 {const src=fs0().readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');assert(/cmd\.explore = !!\(probeOn && live && config\.wiperCheck === 'on'\)/.test(src),'the app asks for the explore while the Wiper check is on');}
 // a refused interface shows its error
 {const e=new EC.EconomyCheck({watch:()=>Promise.resolve({error:'not allowed',shutdown(){}})},null,()=>0,list);e.sync(true);await new Promise((r)=>setImmediate(r));
  assert.strictEqual(e.status(0).candidates[0].error,'not allowed');e.sync(false);}
 // the screen, from the built package: QR log collection -> Fuel economy check
 if(process.argv[2]){const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage}=require(dir+'/settings-ui'),{Canvas}=require(dir+'/kit/canvas'),sp=require(dir+'/kit/app-spec.json');
  const v={};sp.settings.forEach((s)=>v[s.key]=s.default);const page=new SettingsPage({schema:sp.settings,get:(k)=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');
  page.selectTab(0);page.open='qrLogs';const texts=[],t0=Canvas.prototype.text;Canvas.prototype.text=function(s){texts.push(String(s));return t0.apply(this,arguments);};
  // 1.5.41 (the user's photo): with QR on and two addresses, no button covers another (Next address hid it in 1.5.40)
  {v.navShare='on';page.draw(new Canvas(1600,520),null,{navShare:{state:'connected',listening:true,urls:[{iface:'a',url:'http://172.16.222.97:18889/'},{iface:'b',url:'http://192.168.1.5:18889/'}],roadLog:{}}});
   const bs=page.layoutActions;assert(bs.some((x)=>x.id==='qrlog-next'));
   bs.forEach((a,i)=>bs.slice(i+1).forEach((b)=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' overlaps '+b.id)));v.navShare='off';}
  try{page.draw(new Canvas(1600,520),null,{});const b=page.layoutActions.find((x)=>x.id==='economy');assert(b,'the Fuel economy check button');b.act();assert.strictEqual(page.open,'economy');
   page.draw(new Canvas(1600,520),null,{});page.layoutActions.find((x)=>x.id==='economy-on').act();assert.strictEqual(v.economyCheck,'on');
   const e=new EC.EconomyCheck(null,null,()=>0,list);e.value(e.cands[0],{consumptionCurrent:183},100);
   texts.length=0;page.draw(new Canvas(1600,520),null,{economyCheck:Object.assign(e.status(200),{on:true}),driving:{kmh:72}});
   assert(texts.some((x)=>/consumptionCurrent 183/.test(x)),'the raw value shown');assert(texts.some((x)=>/72 km\/h/.test(x)),'the speed shown');
   page.back();assert.strictEqual(page.open,'qrLogs');}finally{Canvas.prototype.text=t0;}}
 console.log('PASS: fuel economy check: install entries read only, read only while on, raw members, the screen');
})().catch((e)=>{console.error(e);process.exit(1);});
