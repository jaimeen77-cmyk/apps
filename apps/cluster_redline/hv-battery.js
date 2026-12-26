'use strict';
// (1.6.113, a 530e driver of the cafe; the user: recognise an eDrive car by itself, the vehicle type setting stays) The
// high-voltage battery's charge from the battery unit (0x07), READ ONLY through the kit's ReadOnlyDiag, as the eDrive app
// reads it: 22 DDBC (0.1 % a step, plug-in hybrids; zero is never an empty battery), else 22 E5CE (0.01 %, fully electric).
// A car whose battery unit answers with a charge is an eDrive car: kept in <data>/edrive.json, so the next start knows it
// at once. A car not known yet is asked only while its engine speed comes in (0 too), TRIES times PROBE_MS apart, then
// left alone until that has been away for REST_MS. After that the charge is read only while its readout shows.
const fs=require('fs'),path=require('path');
const SME=0x07,DIDS=[{did:0xDDBC,factor:0.1,min:0.5},{did:0xE5CE,factor:0.01,min:0.5}];
const TRIES=4,PROBE_MS=10000,POLL_MS=15000,SLOW_MS=60000,FRESH_MS=180000,REST_MS=300000,FILE='edrive.json';
const ABSENT=[0x11,0x12,0x31];   // refusals that mean "this unit has no such identifier"
/** A reply to 22 <did>: the charge in %, 'absent', or null (nothing usable). */
function parse(u,d){
 if(!u||typeof u.length!=='number')return null;
 if(u[0]===0x7F&&u[1]===0x22)return ABSENT.indexOf(u[2])>=0?'absent':null;
 if(u[0]!==0x62||u.length<5||((u[1]<<8)|u[2])!==d.did)return null;
 const v=((u[3]<<8)|u[4])*d.factor;return v>=d.min&&v<=100?v:'absent';
}
class HvBattery{
 constructor(signals,log,dir,create){
  this.log=log||{info(){},warn(){}};this.file=dir?path.join(dir,FILE):null;
  this.create=create||(()=>{const {ReadOnlyDiag}=require('./kit/readonly-diag');return new ReadOnlyDiag(signals,this.log,{silentAfter:5});});
  this.known=false;this.which=0;this.tries=0;this.awayAt=null;this.value=null;this.at=null;this.link=null;this.initializing=false;this.busy=false;this.epoch=0;this.nextAt=-Infinity;this.misses=0;
  try{const k=this.file&&JSON.parse(fs.readFileSync(this.file,'utf8')),i=k?DIDS.findIndex(d=>d.did===k.did):-1;if(i>=0){this.known=true;this.which=i;}}catch(e){}
 }
 /** Not known yet and still being asked. */
 asking(){return !this.known&&this.tries<TRIES;}
 // now: monotonic ms; awake: the car's engine speed comes in; probe: whether it matters if this is an eDrive car; wanted: the readout shows
 tick(now,awake,probe,wanted){
  if(!awake){if(this.awayAt===null)this.awayAt=now;else if(now-this.awayAt>=REST_MS){this.tries=0;this.misses=0;}}else this.awayAt=null;
  if(!awake||!(wanted||probe&&this.asking())){if(this.link||this.initializing)this.release();return;}
  if(!this.link){
   if(this.initializing||now<this.nextAt)return;this.initializing=true;const epoch=this.epoch;let l=null;
   const failed=()=>{if(epoch!==this.epoch)return;this.initializing=false;this.tries++;this.nextAt=now+SLOW_MS;};
   Promise.resolve().then(()=>{l=this.create();return l.init();}).then(()=>{if(epoch!==this.epoch)return;if(!l.ready){failed();return;}this.initializing=false;this.link=l;},failed);
   return;
  }
  if(this.busy||now<this.nextAt||!this.link.ready)return;
  const d=DIDS[this.which],epoch=this.epoch,l=this.link;this.busy=true;
  if(this.misses)try{l.wake(SME);}catch(e){}
  Promise.resolve().then(()=>l.read(SME,d.did,1000)).catch(()=>null).then(u=>{
   if(epoch!==this.epoch)return;this.busy=false;const v=parse(u,d);
   if(typeof v==='number'){this.value=v;this.at=now;this.misses=0;this.nextAt=now+POLL_MS;if(!this.known)this.learn(d);return;}
   this.misses++;
   if(v==='absent'&&!this.known){const last=this.which===DIDS.length-1;this.which=(this.which+1)%DIDS.length;if(!last){this.nextAt=now+500;return;}}
   this.tries++;this.nextAt=now+(this.tries<TRIES&&!this.known?PROBE_MS:this.misses<4&&this.known?POLL_MS:SLOW_MS);
  });
 }
 learn(d){this.known=true;this.log.info('eDrive car recognised: the high-voltage battery answered '+d.did.toString(16).toUpperCase());
  if(this.file)try{fs.writeFileSync(this.file,JSON.stringify({did:d.did})+'\n');}catch(e){this.log.warn('edrive.json not written: '+(e&&e.message||e));}}
 /** The charge in %, or null. */
 read(now){return this.value!==null&&now>=this.at&&now-this.at<=FRESH_MS?this.value:null;}
 status(){return {known:this.known,tries:this.tries,charge:this.value};}
 release(){this.epoch++;const l=this.link;this.link=null;this.initializing=false;this.busy=false;if(l&&l.cancel)try{l.cancel();}catch(e){}}
}
module.exports={HvBattery,parse,DIDS,SME,FILE,TRIES,PROBE_MS,POLL_MS,SLOW_MS,FRESH_MS,REST_MS};
