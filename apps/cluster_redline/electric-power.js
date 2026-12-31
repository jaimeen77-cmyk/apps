'use strict';
// (1.6.113, a 530e driver of the cafe, the mock-up shown to the user) Driving on electricity, the engine speed is 0 and the
// rpm bar empty: the same bar fills with the electric power instead, blue (light blue while the car charges itself), and
// "EV" stands in the rpm number's place. From the cluster's eDRIVE needle (electric-check.js): its scale is not known on a
// car yet, 15 is "no value" (a car without an electric motor sends 0f 0f). So the bar is full at FULL, or at the largest
// value seen when that is more; values over 15 mean the car sends per cent.
// (1.7.18, a plug-in hybrid driver of the cafe: the bar full, then empty with the pedal still pressed) What the car sent
// then is not known (electric-check.js keeps it now). Two things were wrong whatever it was: over 100 (up to 254) was drawn
// as nothing, it is a full bar; and 15 once the car sends per cent, it is 15 %. Otherwise 15 stays no value: an empty bar.
// (1.7.45, the user: as ghidorsi/bmw-330e-themes does it) The motor's power in kW (hv-power.js) comes first; the needle only
// while the battery unit does not answer. Full is DRIVE_KW, what the electric motor of BMW's plug-in hybrids gives (about
// 80 to 83 kW), or more once the car has held more; charging is full at CHARGE_KW.
const {needle,DRIVE,RECUP}=require('./electric-check');
const COLOR='#3d8bff',CHARGE='#7fe3ff',WORD='EV',BLANK=15,FULL=10,PER_CENT=100,MOST=254,DRIVE_KW=80,CHARGE_KW=40,HELD_MS=600,EASE_MS=180,STEPS=50;
const clamp01=v=>Math.max(0,Math.min(1,v));
class ElectricPower{
 constructor(){this.seen=false;this.full=FULL;this.kw=null;this.fullKw=DRIVE_KW;this.held=null;this.clear();}
 /** The motor's power in kW (+ it drives, - it charges), or null: not known, the needle then. */
 power(kw,now){
  this.kw=typeof kw==='number'&&isFinite(kw)?kw:null;
  if(this.kw===null||this.kw<=this.fullKw){this.held=null;return;}
  if(!this.held)this.held={at:now,kw:this.kw};this.held.kw=Math.min(this.held.kw,this.kw);
  if(now-this.held.at>=HELD_MS){this.fullKw=this.held.kw;this.held=null;}
 }
 /** Nothing coming any more: the bar empty. */
 clear(){this.drive=this.recup=0;if(this.kw===null){this.shown=0;this.at=null;this.regen=false;}}
 sample(v){
  const n=needle(v),raw=k=>n&&typeof n[k]==='number'&&isFinite(n[k])&&n[k]>=0&&n[k]<=MOST?n[k]:null,a=raw(DRIVE),b=raw(RECUP);
  if(Math.max(a===BLANK?0:a||0,b===BLANK?0:b||0)>BLANK)this.full=PER_CENT;
  const num=x=>x===BLANK&&this.full!==PER_CENT?null:x===null?null:Math.min(x,PER_CENT),d=num(a),r=num(b);
  if(d!==null||r!==null)this.seen=true;
  if(this.full!==PER_CENT)this.full=Math.max(this.full,d||0,r||0);
  this.drive=d||0;this.recup=r||0;
 }
 /** {f: 0 to 1, regen} to draw now, gliding between the car's coarse steps. */
 read(now){
  const own=this.kw!==null,regen=own?this.kw<0:this.recup>this.drive,want=clamp01(own?(regen?-this.kw/CHARGE_KW:this.kw/this.fullKw):(regen?this.recup:this.drive)/this.full);
  if(regen!==this.regen&&want>0){this.regen=regen;this.shown=0;}
  const dt=this.at===null?0:Math.max(0,now-this.at);this.at=now;
  this.shown+=(want-this.shown)*(1-Math.exp(-dt/EASE_MS));if(Math.abs(want-this.shown)<0.01)this.shown=want;
  return {f:Math.round(this.shown*STEPS)/STEPS,regen:this.regen};
 }
}
/** What the faces draw with: null, or the look of {f, regen}. */
const lookOf=ev=>ev?{f:clamp01(ev.f||0),col:ev.regen?CHARGE:COLOR,word:WORD}:null;
module.exports={ElectricPower,lookOf,COLOR,CHARGE,WORD,BLANK,FULL,MOST,DRIVE_KW,CHARGE_KW};
