'use strict';
// (1.6.113, a 530e driver of the cafe, the mock-up shown to the user) Driving on electricity, the engine speed is 0 and the
// rpm bar empty: the same bar fills with the electric power instead, blue (light blue while the car charges itself), and
// "EV" stands in the rpm number's place. From the cluster's eDRIVE needle (electric-check.js): its scale is not known on a
// car yet, 15 is "no value" (a car without an electric motor sends 0f 0f). So the bar is full at FULL, or at the largest
// value seen when that is more; values over 15 mean the car sends per cent.
const {needle,DRIVE,RECUP}=require('./electric-check');
const COLOR='#3d8bff',CHARGE='#7fe3ff',WORD='EV',BLANK=15,FULL=10,EASE_MS=180,STEPS=50;
const clamp01=v=>Math.max(0,Math.min(1,v));
class ElectricPower{
 constructor(){this.seen=false;this.full=FULL;this.clear();}
 /** Nothing coming any more: the bar empty. */
 clear(){this.drive=this.recup=0;this.shown=0;this.at=null;this.regen=false;}
 sample(v){
  const n=needle(v),num=x=>typeof x==='number'&&isFinite(x)&&x>=0&&x!==BLANK&&x<=100?x:null,d=n?num(n[DRIVE]):null,r=n?num(n[RECUP]):null;
  if(d!==null||r!==null)this.seen=true;
  this.drive=d||0;this.recup=r||0;const top=Math.max(this.drive,this.recup);this.full=top>BLANK?100:Math.max(this.full,top);
 }
 /** {f: 0 to 1, regen} to draw now, gliding between the car's coarse steps. */
 read(now){
  const regen=this.recup>this.drive,want=clamp01((regen?this.recup:this.drive)/this.full);
  if(regen!==this.regen&&want>0){this.regen=regen;this.shown=0;}
  const dt=this.at===null?0:Math.max(0,now-this.at);this.at=now;
  this.shown+=(want-this.shown)*(1-Math.exp(-dt/EASE_MS));if(Math.abs(want-this.shown)<0.01)this.shown=want;
  return {f:Math.round(this.shown*STEPS)/STEPS,regen:this.regen};
 }
}
/** What the faces draw with: null, or the look of {f, regen}. */
const lookOf=ev=>ev?{f:clamp01(ev.f||0),col:ev.regen?CHARGE:COLOR,word:WORD}:null;
module.exports={ElectricPower,lookOf,COLOR,CHARGE,WORD,BLANK,FULL};
