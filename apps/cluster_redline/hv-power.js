'use strict';
// (1.7.45, the user: learn how ghidorsi/bmw-330e-themes handles electric driving and use it) The electric motor's power in
// kW for the rpm bar on electricity (electric-power.js), instead of the cluster's eDRIVE needle alone, whose scale and
// "no value" are not known: the high-voltage battery's voltage x current from its unit (0x07), READ ONLY through the kit's
// ReadOnlyDiag, seen answering in a 2022 330e by that project. Identifiers and scales are those of its shared/ev.js (MIT,
// Copyright (c) 2026 bimmer-lab) and of the upstream Redline app (MIT, cauliflowermossgrape); this code is written anew.
//
// The battery also feeds the air conditioning, the heater and the 12 V side. So as there: standing, none of it is the motor,
// and that draw is learned; driving, it is taken off, at most half of the reading (the heater may have stopped since, and
// the bar must not fall to nothing); what comes back while slowing down may go straight to the air conditioning, so the
// draw is added to it.
// Asked only while the engine is off in an eDrive car whose rpm face shows: the engine running shows its rpm. The voltage
// hardly moves, so most readings are the current alone. One question at a time; a lost answer is asked again soon.
const SME=0x07;
const VOLTS=[{did:0xDDB4,factor:0.01},{did:0xDD68,factor:0.01},{did:0xDD66,factor:0.01},{did:0xDDEF,factor:1},{did:0xE54D,factor:0.01}];
const AMPS=0xDD69,VOLT_MIN=150,VOLT_MAX=500,AMP_MAX=800;   // 150 V: a 48 V mild hybrid's battery never counts
const POLL_MS=300,VOLTS_MS=8000,TIMEOUT_MS=600,AGAIN_MS=1000,EARLY_MS=10000,EARLY_TRIES=20,NEVER_MS=60000,MISSES=4,STALE_MS=5000;
const AUX_START=0.5,AUX_MAX=9,AUX_LEARN_MS=2000,STILL_KMH=1,SLOW_KMH=1,SLOW_MS=1000,BACK_KW=0.7;
/** The data of a reply to 22 <did> (at least n bytes), or null. */
function data(u,did,n){return u&&typeof u.length==='number'&&u[0]===0x62&&((u[1]<<8)|u[2])===did&&u.length>=3+n?Array.prototype.slice.call(u,3,3+n):null;}
/** The pack voltage of a reply, or null. */
function volts(u,c){const b=data(u,c.did,2);if(!b)return null;const v=((b[0]<<8)|b[1])*c.factor;return v>=VOLT_MIN&&v<=VOLT_MAX?v:null;}
/** The current of a reply in A (signed, 4 bytes), or null. */
function amps(u){const b=data(u,AMPS,4);if(!b)return null;const a=((b[0]<<24)|(b[1]<<16)|(b[2]<<8)|b[3])*0.01;return a>=-AMP_MAX&&a<=AMP_MAX?a:null;}
class HvPower{
 constructor(signals,log,create){
  this.log=log||{info(){},warn(){}};
  this.create=create||(()=>{const {ReadOnlyDiag}=require('./kit/readonly-diag');return new ReadOnlyDiag(signals,this.log,{silentAfter:5});});
  this.link=null;this.initializing=false;this.busy=false;this.epoch=0;this.nextAt=-Infinity;
  this.pick=0;this.known=false;this.misses=0;this.tries=0;this.reads=0;this.good=0;
  this.volts=null;this.voltsAt=null;this.amps=null;this.kw=null;this.at=null;this.aux=AUX_START;this.speeds=[];this.speed=null;
 }
 // now: monotonic ms; wanted: an rpm face of an eDrive car being driven; speed: km/h or null (a car may send none standing);
 // engineOn: nothing asked, the link kept for when the engine stops
 tick(now,wanted,speed,engineOn){
  this.now=now;this.speed=typeof speed==='number'&&isFinite(speed)?speed:null;
  if(this.speed===null)this.speeds.length=0;
  else{this.speeds.push([now,this.speed]);while(this.speeds.length>1&&now-this.speeds[1][0]>=SLOW_MS)this.speeds.shift();}
  if(!wanted){if(this.link||this.initializing)this.release();return;}
  if(!this.link){
   if(this.initializing||now<this.nextAt)return;this.initializing=true;const epoch=this.epoch;let l=null;
   const failed=()=>{if(epoch!==this.epoch)return;this.initializing=false;this.nextAt=now+NEVER_MS;};
   Promise.resolve().then(()=>{l=this.create();return l.init();}).then(()=>{if(epoch!==this.epoch)return;if(!l.ready){failed();return;}this.initializing=false;this.link=l;},failed);
   return;
  }
  if(engineOn){this.kw=null;return;}
  if(this.busy||now<this.nextAt||!this.link.ready)return;
  this.busy=true;this.nextAt=now+POLL_MS;const epoch=this.epoch,l=this.link;
  if(this.misses)try{l.wake(SME);}catch(e){}
  this.ask(l,now,()=>epoch===this.epoch).catch(()=>null).then(kw=>{
   if(epoch!==this.epoch)return;this.busy=false;this.reads++;const t=this.now;
   if(typeof kw==='number'){
    if(!this.known)this.log.info('electric power: the battery unit answers ('+this.volts.toFixed(0)+' V, '+this.amps.toFixed(1)+' A)');
    this.learn(kw,this.at===null?0:Math.min(500,t-this.at));this.known=true;this.misses=0;this.good++;this.kw=kw;this.at=t;return;}
   // a lost answer: soon again; a car that never answered: every 10 s for a few minutes, then once a minute
   this.misses++;this.tries++;
   if(this.misses>=MISSES)this.nextAt=t+(this.known?AGAIN_MS:this.tries<EARLY_TRIES?EARLY_MS:NEVER_MS);
  });
 }
 async ask(l,now,alive){
  let v=this.known&&this.voltsAt!==null&&now-this.voltsAt<VOLTS_MS?this.volts:null;
  if(v===null){
   const list=this.known?[this.pick]:VOLTS.map((c,i)=>i);   // the one that has answered, alone: a lost reply must not cost five
   for(const i of list){v=volts(await l.read(SME,VOLTS[i].did,TIMEOUT_MS),VOLTS[i]);if(!alive())return null;if(v!==null){this.pick=i;this.volts=v;this.voltsAt=now;break;}}
   if(v===null)v=this.known?this.volts:null;
  }
  if(v===null)return null;
  const a=amps(await l.read(SME,AMPS,TIMEOUT_MS));if(a===null)return null;
  this.amps=a;return -v*a/1000;   // + the battery drives, - it is charged
 }
 still(){return this.speed===null||this.speed<=STILL_KMH;}
 learn(kw,dt){if(this.still()&&kw>0&&kw<=AUX_MAX)this.aux+=(kw-this.aux)*(1-Math.exp(-dt/AUX_LEARN_MS));}
 /** The motor's power in kW (+ it drives, - it charges the battery), or null: not known (now). */
 read(now){
  if(this.kw===null||now<this.at||now-this.at>STALE_MS)return null;
  const kw=this.kw;let m;
  if(this.still())m=kw<=0?kw:kw>AUX_MAX?kw-this.aux:0;   // over that: pulling away before the speed shows
  else{const s=this.speeds,slowing=s.length>1&&s[0][1]-s[s.length-1][1]>=SLOW_KMH;
   m=kw<0||slowing&&kw<this.aux?kw-this.aux:kw-Math.min(this.aux,kw/2);}
  return m<0&&m>-BACK_KW?0:m;
 }
 status(now){return {known:this.known,reads:this.reads,good:this.good,volts:this.volts,amps:this.amps,kw:this.kw,motor:this.read(now),aux:this.aux};}
 release(){this.epoch++;const l=this.link;this.link=null;this.initializing=false;this.busy=false;if(l&&l.cancel)try{l.cancel();}catch(e){}}
}
module.exports={HvPower,volts,amps,SME,VOLTS,AMPS,POLL_MS,VOLTS_MS,STALE_MS,NEVER_MS,AUX_START,AUX_MAX,BACK_KW};
