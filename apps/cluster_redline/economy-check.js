'use strict';
// Fuel economy check (1.5.40): what the car sends for the coming fuel economy gauge layout, before the gauge is built
// on it. Read only (subscriptions and getters, never a write) and only while the check is on (QR log collection ->
// Fuel economy check). Which of these the app's uid is given, what they carry and in which unit is not known yet:
// the screen shows each one's raw members as they come, to be photographed while driving, coasting and standing.
// The fields are in the car's catalog (services.txt of a G30, 2026-12-02); the install adds the ones this unit has
// (economy-config.js); CDS2.statusInjectionVolume is already in the app's manifest.
const STALE_MS=5000,POLL_MS=1000,MIN_GAP_MS=200;
const CANDIDATES=[
 {id:'current',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'currentConsumption',label:'Current consumption'},
 {id:'average',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'averageConsumption',label:'Average consumption'},
 {id:'coasting',iface:'de.bmw.infotainment.resetlogic.ResetLogic',name:'statusCoastingIgr',label:'Coasting'},
 {id:'recup',iface:'de.bmw.infotainment.drivingexcitement.Efficiencytainment',name:'statusPowerRelativRecuperation',label:'Recuperation'},
 {id:'hybrid',iface:'de.bmw.infotainment.drivingexcitement.Efficiencytainment2',name:'statusPowerRelativHybrid',label:'eDrive / recuperation (PHEV)'},
 {id:'pedal',iface:'de.bmw.powertrain.AcceleratorPedal',name:'AngleAcceleratorPedal',label:'Accelerator pedal'},
 {id:'injection',iface:'de.bmw.infotainment.vehicle.CDS2',name:'statusInjectionVolume',label:'Fuel injection'}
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
 /** For the screen and the QR log: each candidate's raw members now, how many came, how often they changed. */
 status(now){
  return {on:this.on,candidates:this.cands.map((c)=>{const fresh=c.lastAt!==null&&now-c.lastAt<=STALE_MS;
   return {id:c.id,label:c.label,name:c.iface.split('.').pop()+'.'+c.name,received:c.count,changes:c.changes,error:c.missing?'not in this car\'s catalog':c.error,missing:c.missing,
    available:c.sub?c.sub.available===undefined?null:c.sub.available:null,age:c.lastAt===null?null:Math.round((now-c.lastAt)/100)/10,fresh,
    values:c.last?c.last.map(([k,x])=>shortKey(k)+' '+x):[]};})};
 }
}
module.exports={EconomyCheck,CANDIDATES,flat,STALE_MS};
