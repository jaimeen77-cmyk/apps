'use strict';
// Fuel economy check (1.5.40): what the car sends for the coming fuel economy gauge layout, before the gauge is built
// on it. Read only (subscriptions and getters, never a write) and only while the check is on (QR log collection ->
// Fuel economy check). Which of these the app's uid is given, what they carry and in which unit is not known yet:
// the screen shows each one's raw members as they come, to be photographed while driving, coasting and standing.
// The fields are in the car's catalog (services.txt of a G30, 2026-12-02); the install adds the ones this unit has
// (economy-config.js); CDS2.statusInjectionVolume is already in the app's manifest.
// (1.5.41, the user: "just give it as a log") economy.log in the app's data folder, one JSON line a second while the
// check is on: {at, v (km/h), <id>: {member: value} for each field fresh then}. Taken off the phone with QR log
// collection (helper 0.13.14). At most 2 MB: economy.log up to 1 MB, then it becomes economy.log.1.
const STALE_MS=5000,POLL_MS=1000,MIN_GAP_MS=200,LOG_MS=1000,LOG_NAME='economy.log',PART_BYTES=1024*1024;
const CANDIDATES=[
 {id:'current',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'currentConsumption',label:'Current consumption'},
 {id:'average',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'averageConsumption',label:'Average consumption'},
 {id:'coasting',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'statusCoastingIgr',label:'Coasting'},
 {id:'recup',iface:'de.bmw.infotainment.drivingexcitement.Efficiencytainment',name:'statusPowerRelativRecuperation',label:'Recuperation'},
 {id:'hybrid',iface:'de.bmw.infotainment.drivingexcitement.Efficiencytainment2',name:'statusPowerRelativHybrid',label:'eDrive / recuperation (PHEV)'},
 // (1.5.42) the trip computer's list (per reset option: average and current consumption): currentConsumption and
 // averageConsumption came once as zeros on the user's car (economy.log, 2026-12-05)
 {id:'trip',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'bcDataAll',label:'Trip computer'},
 // (1.5.43) bcDataAll was all zeros too (economy.log, 2026-12-05): other places the km/L may be (services.txt)
 {id:'history',iface:'de.bmw.infotainment.ConsumptionHistory2',name:'consumptionHistoryFull',label:'Consumption history'},
 {id:'distance',iface:'de.bmw.infotainment.ConsumptionHistory2',name:'counterDistance',label:'History distance'},
 {id:'coastDistance',iface:'de.bmw.infotainment.ConsumptionHistory2',name:'counterDistanceCoasting',label:'Coasting distance'},
 {id:'rangeCalc',iface:'de.bmw.powertrain.Range',name:'dataRangeCalculation',label:'Range calculation'},
 {id:'rangeShown',iface:'de.bmw.powertrain.Range',name:'dataRangeDisplay',label:'Range shown'},
 {id:'vehicleRange',iface:'de.bmw.infrastructure.VehicleInformation',name:'Range',label:'Vehicle range'},
 {id:'powertrain',iface:'de.bmw.infrastructure.VehicleInformation',name:'DataPowerTrain2',label:'Powertrain data'},
 {id:'tank',iface:'de.bmw.infotainment.KombiIF',name:'statusRangeTankStatus',label:'Range / tank (cluster)'},
 {id:'drive',iface:'de.bmw.powertrain.Powertrain',name:'InformationVehicleDrive',label:'Drive information'},
 {id:'pedal',iface:'de.bmw.powertrain.AcceleratorPedal',name:'AngleAcceleratorPedal',label:'Accelerator pedal'},
 {id:'injection',iface:'de.bmw.infotainment.vehicle.CDS2',name:'statusInjectionVolume',label:'Fuel injection'},
 // 1.5.45 (the user: a BMW-like gauge, the live km/L and the trip average Ø): the cluster's trip average (consumption and
 // average speed, as aux-info.js reads it) as the app and as root
 {id:'tripAverage',iface:'de.bmw.infotainment.KombiIF',name:'statusBordcomputerAverage',label:'Trip average (cluster)'}
];
/** The numbers inside a value, flattened: [[path, number]], at most 12 (arrays: their first entry). */
function flat(v){
 const out=[];(function walk(x,p,d){if(out.length>=12||d>6)return;
  if(typeof x==='number'&&isFinite(x)){out.push([p||'.',x]);return;}
  if(typeof x==='boolean'){out.push([p||'.',x?1:0]);return;}
  if(typeof x==='string'){out.push([p||'.',x.slice(0,24)]);return;}
  if(Array.isArray(x)){if(x.length)walk(x[0],p+'[0]',d+1);return;}
  if(x&&typeof x==='object')Object.keys(x).forEach((k)=>walk(x[k],p?p+'.'+k:k,d+1));})(v,'',0);
 return out;
}
/** Shortens member paths for the screen: the last part of each (with an array index kept). */
const shortKey=(p)=>{const parts=String(p).split('.');return parts[parts.length-1];};
// what the install found (economy-config.js); without the file (a preview build) every field is tried on instance 1
function loadFound(){try{const j=require('./economy-candidates.json');return Array.isArray(j.list)?j.list:null;}catch(e){return null;}}
class EconomyCheck {
 // signals: the kit's signals (watch); clock: the worker's monotonic ms; found: the install's list (null: all, instance 1)
 constructor(signals,log,clock,found){
  this.signals=signals;this.log=log||{info(){},warn(){}};this.clock=clock||Date.now;
  const list=found===undefined?loadFound():found;
  this.cands=CANDIDATES.map((c)=>{const f=list?list.find((x)=>x.id===c.id):{inst:'1'};
   return Object.assign({count:0,first:null,last:null,lastAt:null,changes:0,error:null,sub:null,seenAt:null,logged:false,poll:false,missing:!f,inst:f?String(f.inst||'1'):'1'},c);});
  this.on=false;this.token=0;this.timer=null;
 }
 /** on: the check wanted. Subscribes every candidate (one watch per interface), or lets them go. */
 sync(on){
  if(!on){if(this.on){this.token++;if(this.timer){clearInterval(this.timer);this.timer=null;}this.cands.forEach((c)=>{if(c.sub)try{c.sub.shutdown();}catch(e){}c.sub=null;});}this.on=false;return;}
  if(this.on||!this.signals||!this.signals.watch)return;
  this.on=true;const token=++this.token,groups={};
  this.cands.filter((c)=>!c.missing).forEach((c)=>{const k=c.iface+'|'+c.inst;(groups[k]=groups[k]||[]).push(c);c.error='waiting';});
  Object.keys(groups).forEach((k)=>{const list=groups[k],iface=list[0].iface,handlers={};
   list.forEach((c)=>{handlers[c.name]=(v)=>{if(token===this.token)this.value(c,v,this.clock());};});
   Promise.resolve().then(()=>this.signals.watch(iface,list[0].inst,handlers,this.log,{})).then((s)=>{
    if(token!==this.token){try{s&&s.shutdown&&s.shutdown();}catch(e){}return;}
    const err=s&&s.error?String(s.error).slice(0,80):null;list.forEach((c)=>{c.sub=s;c.error=err;c.poll=!err;});
    this.log.info('economy check: '+iface+' ('+list.map((c)=>c.name).join(', ')+')'+(err?' error: '+err:' watched'));
   },(e)=>{if(token===this.token)list.forEach((c)=>{c.error=String(e&&e.message||e).slice(0,80);});});
  });
  // a field the car only answers when asked: read once a second while the check is on
  this.timer=setInterval(()=>{if(token!==this.token)return;const now=this.clock();
   this.cands.forEach((c)=>{const px=c.poll&&c.sub&&c.sub.available!==false&&c.sub.proxy;if(!px||!px.getValue)return;
    if(c.lastAt!==null&&now-c.lastAt<POLL_MS)return;
    Promise.resolve().then(()=>px.getValue(c.name,3000)).then((v)=>{if(token===this.token)this.value(c,v,this.clock());},()=>{});});},POLL_MS);
 }
 value(c,v,now){
  if(c.seenAt!==null&&now>=c.seenAt&&now-c.seenAt<MIN_GAP_MS)return;c.seenAt=now;
  try{
   const f=flat(v),key=JSON.stringify(f);
   if(c.last!==null&&key!==c.lastKey)c.changes++;
   c.last=f;c.lastKey=key;c.lastAt=now;c.count++;if(c.first===null)c.first=now;c.error=null;
   // the members' names once (no values), so a log shows what the field carries
   if(!c.logged){c.logged=true;this.log.info('economy check: '+c.name+' members '+f.map((x)=>x[0]).join(' ').slice(0,300));}
  }catch(e){this.log.warn('economy check '+c.name+': '+e);}
 }
 /** (1.5.41) The helper's probe (root, helper 0.13.14): {values: {field: {n, hex, at}}} or null; its connection state. */
 fromHelper(probe,state,now){
  if(!this.on){this.root=null;return;}
  const vals=probe&&probe.values||{},out={};
  this.cands.forEach((c)=>{const v=vals[c.name];if(v&&typeof v.n==='number')out[c.id]={n:v.n,hex:typeof v.hex==='string'?v.hex:null,at:v.at};});
  this.root={state:state||null,child:probe&&probe.child||null,values:out,missing:probe&&Array.isArray(probe.missing)?probe.missing.filter((m)=>this.cands.some((c)=>String(m).indexOf(c.name)>=0)):[]};
  // a new value from the helper counts as fresh for the log
  Object.keys(out).forEach((id)=>{const v=out[id],k=this.rootSeen||(this.rootSeen={});if(v.n!==k[id]){k[id]=v.n;(this.rootAt||(this.rootAt={}))[id]=now;}});
 }
 /** Once a second while on: a line of economy.log in dir (the app's data folder) with the speed and the fresh fields. */
 record(now,speed,dir,fsm){
  if(!this.on||!dir){return;}if(this.loggedAt!==undefined&&now>=this.loggedAt&&now-this.loggedAt<LOG_MS)return;this.loggedAt=now;
  const line={at:new Date().toISOString(),v:typeof speed==='number'?Math.round(speed*10)/10:null};let any=false;
  this.cands.forEach((c)=>{if(c.last&&c.lastAt!==null&&now-c.lastAt<=STALE_MS){const o={};c.last.forEach(([k,x])=>{o[k]=x;});line[c.id]=o;any=true;}});
  // the helper's (root) values as received (hex), while fresh
  const rv=this.root&&this.root.values||{},ra=this.rootAt||{};Object.keys(rv).forEach((id)=>{if(ra[id]!==undefined&&now-ra[id]<=STALE_MS&&rv[id].hex){(line.root||(line.root={}))[id]=rv[id].hex;any=true;}});
  if(!any&&this.emptyLogged)return;this.emptyLogged=!any;
  const f=fsm||require('fs'),file=require('path').join(dir,LOG_NAME),text=JSON.stringify(line)+'\n';
  try{let size=0;try{size=f.statSync(file).size;}catch(e){}
   if(size+text.length>PART_BYTES&&size>0){try{f.unlinkSync(file+'.1');}catch(e){}f.renameSync(file,file+'.1');}
   f.appendFileSync(file,text);this.lines=(this.lines||0)+1;this.logError=null;}catch(e){this.logError=String(e&&e.message||e).slice(0,80);}
 }
 /** For the screen and the QR log: each candidate's raw members now, how many came, how often they changed. */
 status(now){
  const rv=this.root&&this.root.values||{},ra=this.rootAt||{};
  return {on:this.on,lines:this.lines||0,logError:this.logError||null,helper:this.root?{state:this.root.state,child:this.root.child,missing:this.root.missing}:null,candidates:this.cands.map((c)=>{const fresh=c.lastAt!==null&&now-c.lastAt<=STALE_MS,r=rv[c.id];
   return {id:c.id,label:c.label,name:c.iface.split('.').pop()+'.'+c.name,received:c.count,changes:c.changes,error:c.missing?'not in this car\'s catalog':c.error,missing:c.missing,
    available:c.sub?c.sub.available===undefined?null:c.sub.available:null,age:c.lastAt===null?null:Math.round((now-c.lastAt)/100)/10,fresh,
    values:c.last?c.last.map(([k,x])=>shortKey(k)+' '+x):[],root:r?{n:r.n,hex:r.hex,fresh:ra[c.id]!==undefined&&now-ra[c.id]<=STALE_MS}:null};})};
 }
}
module.exports={EconomyCheck,CANDIDATES,flat,STALE_MS,LOG_NAME};
