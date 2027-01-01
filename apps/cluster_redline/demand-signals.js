'use strict';
// Field masks change only on settings/drive-mode transitions. No independent
// intervals: the existing worker timer owns polling, and shutdown cancels it.
function meter(){try{return typeof process!=='undefined'&&process.cpuUsage?require('./work-meter'):null;}catch(e){return null;}}
// (1.7.99, a cafe report: with the engine running the app never got the drive mode; the HUD came only once the cluster's
// setting was changed and put back, which changes the fields asked for and so opens the subscription anew) a source watched
// with {revive:[fields]} whose subscription failed, or that brings none of these fields for REVIVE_MS, is opened anew by itself,
// each time twice as long after the last (the car off: no value comes), at most REVIVE_MOST apart
const REVIVE_MS=15000,REVIVE_MOST=240000;
class DemandSignals{
 constructor(source){this.source=source;this.groups=[];this.now=0;this.closed=false;this.signals=Object.create(source||{});this.signals.watch=(...args)=>this.watch(...args);}
 watch(iface,instance,handlers,log,opts){
  const g={iface,instance,handlers:handlers||{},log,opts:opts||{},wanted:[],signature:null,generation:0,binding:null,pending:false,closed:false,error:null,reads:{},revision:{},heardAt:null,reviveMs:REVIVE_MS,revived:0};
  try{g.config=this.source.loadConfig(iface);}catch(e){g.config=null;}
  const facade={iface,shutdown:()=>this.close(g)};
  Object.defineProperties(facade,{available:{get:()=>!!(g.binding&&g.binding.available)},proxy:{get:()=>g.binding&&g.binding.proxy},error:{get:()=>g.error||g.binding&&g.binding.error}});
  this.groups.push(g);return Promise.resolve(facade);
 }
 dispose(s){try{return Promise.resolve(s&&s.shutdown()).catch(()=>{});}catch(e){return Promise.resolve();}}
 close(g){if(g.closed)return;g.closed=true;g.generation++;const s=g.binding;g.binding=null;return this.dispose(s);}
 open(g){
  if(this.closed||g.closed||g.pending||!g.wanted.length||g.binding||g.error)return;
  g.pending=true;const generation=g.generation,handlers={};g.reads={};
  g.wanted.filter(f=>f!=='*').forEach(f=>{g.reads[f]={pending:false,last:this.now};handlers[f]=v=>{
   if(this.closed||g.closed||generation!==g.generation)return;if(g.reads[f])g.reads[f].last=this.now;g.revision[f]=(g.revision[f]||0)+1;this.heard(g,f,v);
   /* (1.5.78, the user: the CPU still up now and then; probe: not the frame) each car signal's handler measured, by interface (work-meter.js) */
   const W=meter(),t=W&&W.start();g.handlers[f](v);if(t){W.add('signals',t);W.add('sig:'+String(g.iface).split('.').pop(),t);}
  };});
  let opened;try{opened=this.source.watch(g.iface,g.instance,handlers,g.log,{});}catch(e){opened=Promise.reject(e);}
  Promise.resolve(opened).then(s=>{
   g.pending=false;if(this.closed||g.closed||generation!==g.generation){this.dispose(s);this.open(g);return;}g.binding=s;
  },e=>{g.pending=false;if(generation===g.generation)g.error=String(e);this.open(g);});
 }
 heard(g,f,v){if(v===undefined||v===null||!g.opts.revive||!g.opts.revive.includes(f))return;g.heardAt=this.now;g.reviveMs=REVIVE_MS;}
 revive(g){
  if(!g.opts.revive||g.pending||!g.wanted.some(f=>g.opts.revive.includes(f)))return;if(g.heardAt===null||this.now<g.heardAt){g.heardAt=this.now;return;}
  if(this.now-g.heardAt<g.reviveMs)return;
  g.heardAt=this.now;g.reviveMs=Math.min(REVIVE_MOST,g.reviveMs*2);g.revived++;g.generation++;g.error=null;const old=g.binding;g.binding=null;this.dispose(old);
 }
 reconcile(fields,now){
  this.now=now;if(this.closed)return;
  this.groups.forEach(g=>{
   if(g.closed)return;
   // (1.5.105, the user: the CPU) the same fields as the last frame (worker.js keeps the set while nothing changed): not matched again
   if(g.fieldsSeen!==fields){g.fieldsSeen=fields;const names=Object.keys(g.handlers),wanted=names.length?names.filter(f=>fields.has(g.iface+'.'+f)):fields.has(g.iface)?['*']:[],signature=wanted.join('|');
   if(signature!==g.signature){g.generation++;g.signature=signature;g.wanted=wanted;g.error=null;g.heardAt=null;g.reviveMs=REVIVE_MS;const old=g.binding;g.binding=null;this.dispose(old);}}
   this.revive(g);this.open(g);const s=g.binding;
   if(!s||!s.available||s.error||!s.proxy||typeof s.proxy.getValue!=='function'||!g.opts.pollMs)return;
   const cfg=g.config;if(!cfg)return;
   g.wanted.forEach(f=>{
    const state=g.reads[f],def=cfg.fields&&cfg.fields[f];if(!state||state.pending||now-state.last<g.opts.pollMs||!def||!def.getter)return;
    state.pending=true;state.last=now;const generation=g.generation,revision=g.revision[f]||0;
    Promise.resolve().then(()=>s.proxy.getValue(f,1000)).then(v=>{
     if(!this.closed&&!g.closed&&generation===g.generation&&s===g.binding&&revision===(g.revision[f]||0)){g.revision[f]=revision+1;this.heard(g,f,v);g.handlers[f](v);}
    },()=>{}).then(()=>{state.pending=false;});
   });
  });
 }
 status(){return this.groups.filter(g=>!g.closed&&g.wanted.length).map(g=>({interface:g.iface,fields:g.wanted.slice(),available:!!(g.binding&&g.binding.available),pending:g.pending,revived:g.revived,error:g.error||g.binding&&g.binding.error||null}));}
 stop(){this.closed=true;this.groups.forEach(g=>this.close(g));}
}
module.exports={DemandSignals};
