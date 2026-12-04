'use strict';
// HUD turn signals: the direction from the car's light module (de.bmw.body.Light StatusFunctionsIndicators /
// StatusFunctionsIndicators2) and the flash phase the HUD shows.
//
// The binding hands an enum over as its name or as its number. controlIndicateDirection is the stalk / hazard
// switch: 1 and 3 left (tap, steady), 2 and 4 right, 8 both (hazards), 0 off. activeFunctionIndicateDirection is the
// function blinking: 7, 9, 18, 20, 22 left; 8, 10, 19, 21, 23 right; hazard and alarm functions (1, 5, 6, 11, 12, 13,
// 16, 17, 24, 25) both; 0 off. Values from BMW's interface catalog, as cluster_info (appscluster_fork) reads them.
const CONTROL={BLINKEN_AUS:0,TIPP_BLINKEN_LINKS_EIN:1,TIPP_BLINKEN_RECHTS_EIN:2,DAUER_BLINKEN_LINKS_EIN:3,DAUER_BLINKEN_RECHTS_EIN:4,BEIDSEITIGES_BLINKEN_EIN:8};
const ACTIVE={BLINKEN_AUS:0,CRASH_BLINKEN:1,DWA_BLINKEN:5,WARNBLINKEN_MANUELL:6,DAUERBLINKEN_LINKS:7,DAUERBLINKEN_RECHTS:8,TIPPBLINKEN_LINKS:9,TIPPBLINKEN_RECHTS:10,
 UEBERFALLALARM:11,FAS_WARNBLINKEN_AUSPRAEGUNG_1:12,AUFFAHRWARNBLINKEN:13,WARNBLINKEN_NACH_GEFAHRENBREMSUNG:16,WARNBLINKEN_VON_RCP:17,
 FAS_RICHTUNGSBLINKEN_LOWPRIO_LINKS:18,FAS_RICHTUNGSBLINKEN_LOWPRIO_RECHTS:19,FAS_RICHTUNGSBLINKEN_MIDPRIO_LINKS:20,FAS_RICHTUNGSBLINKEN_MIDPRIO_RECHTS:21,
 FAS_RICHTUNGSBLINKEN_HIGHPRIO_LINKS:22,FAS_RICHTUNGSBLINKEN_HIGHPRIO_RECHTS:23,FAS_WARNBLINKEN_AUSPRAEGUNG_2:24,FAS_WARNBLINKEN_AUSPRAEGUNG_3:25};
const LEFT=[7,9,18,20,22],RIGHT=[8,10,19,21,23],BOTH=[1,5,6,11,12,13,16,17,24,25];
// The cluster's own flasher: about 640 ms a cycle, lit about 335 ms; the head unit hears of the stalk ~40 ms after
// the cluster's first flash.
const ON_MS=335,CYCLE_MS=638,LEAD_MS=40;
function code(v,names){if(typeof v==='string'){if(Object.prototype.hasOwnProperty.call(names,v))return names[v];const n=Number(v);return isFinite(n)?n:null;}return typeof v==='number'?v:null;}
// A field however the value is wrapped ({ controlIndicateDirection: … } or nested one level deeper).
function field(v,key,depth){if(!v||typeof v!=='object')return undefined;if(key in v)return v[key];if((depth||0)>3)return undefined;for(const k of Object.keys(v)){const r=field(v[k],key,(depth||0)+1);if(r!==undefined)return r;}return undefined;}
/** 'off' | 'left' | 'right' | 'both', or null when the value says nothing. */
function direction(value){
 const c=code(field(value,'controlIndicateDirection'),CONTROL),a=code(field(value,'activeFunctionIndicateDirection'),ACTIVE);
 let dir=c===1||c===3?'left':c===2||c===4?'right':c===8?'both':c===0?'off':null;
 if(dir===null||dir==='off'&&a!==null&&a>0&&a<250)dir=LEFT.includes(a)?'left':RIGHT.includes(a)?'right':BOTH.includes(a)?'both':a===0?'off':dir;
 return dir;
}
class TurnSignal{
 constructor(){this.dir='off';this.at=null;this.since=0;this.received=0;this.raw=null;this.lastAt=null;this.stalk={n:0,raw:null,dir:'off',held:false,since:0,until:0};}
 /** The left stalk's value (1.4.48): its turn bits, for cars whose indicator fields send nothing. */
 sampleStalk(value,now){const r=stalkOf(value);if(r===null)return;const s=this.stalk;s.n++;s.raw=r;const d=stalkDirection(r);
  if(d!=='off'){if(!s.held||d!==s.dir){s.dir=d;s.since=now-LEAD_MS;s.until=0;}s.held=true;}
  else if(s.held){s.held=false;s.until=s.since+TAP_MS;}}
 /** The helper's Indicators (1.4.50): its bytes now, or null when the helper does not send them (cleared). */
 sampleHelper(hex,now){if(hex===null||hex===undefined){this.helper=null;return;}const d=helperDirection(hex);if(d===null)return;const h=this.helper||(this.helper={n:0,hex:null,dir:'off',since:0});if(h.hex!==hex)h.n++;h.hex=hex;if(d!==h.dir){h.dir=d;h.since=now-LEAD_MS;}}
 helperNow(){const h=this.helper;return this.received===0&&h&&h.n>0?h:null;}
 stalkNow(now){const s=this.stalk;return this.received===0&&s.n>0&&s.dir!=='off'&&(s.held||now<s.until)?s:null;}
 sample(value,now){this.received++;this.lastAt=now;try{this.raw=JSON.stringify(value);if(this.raw&&this.raw.length>160)this.raw=this.raw.slice(0,160)+'…';}catch(e){this.raw=String(value);}
  const d=direction(value);if(d===null)return;if(d!==this.dir){this.dir=d;this.since=now-LEAD_MS;}this.at=now;}
 clear(){this.dir='off';this.at=null;}
 // The fields notify on change only: the direction holds (flashing) until the car says otherwise or the
 // interface goes away (clear()).
 /** { indicator, lit, step }: lit is the flash phase (on while the cluster's arrow is lit). */
 read(now){const hp=this.helperNow(),st=hp?null:this.stalkNow(now),dir=hp?hp.dir:st?st.dir:this.at!==null?this.dir:'off',since=hp?hp.since:st?st.since:this.since;
  const t=((now-since)%CYCLE_MS+CYCLE_MS)%CYCLE_MS;
  // step: 1, 2, 3 chevrons, a third of the flasher's cycle each (the sequential <<< >>> style).
  return {indicator:dir,lit:dir!=='off'&&t<ON_MS,step:dir==='off'?0:Math.min(3,1+Math.floor(t*3/CYCLE_MS))};}
 /** (1.5.32, the user: the HUD turn signal stutters) ms until the flash next goes on or off (null while off), so the
  *  background app draws that moment then and not on its own 50 ms beat (steps: also the <<< >>> thirds). */
 nextIn(now,steps){const hp=this.helperNow(),st=hp?null:this.stalkNow(now),dir=hp?hp.dir:st?st.dir:this.at!==null?this.dir:'off',since=hp?hp.since:st?st.since:this.since;
  if(dir==='off')return null;const t=((now-since)%CYCLE_MS+CYCLE_MS)%CYCLE_MS,edges=steps?[CYCLE_MS/3,ON_MS,2*CYCLE_MS/3,CYCLE_MS]:[ON_MS,CYCLE_MS];
  for(const e of edges)if(e>t+0.5)return e-t;return CYCLE_MS-t;}
}
// (1.4.48, another user's ID6.5 5 Series with an ID7 head unit: StatusFunctionsIndicators / 2 never came) the turn signal
// from the left stalk instead (de.bmw.body.Light IndicatorSteeringColumn, {operationColumnStalks}, the field the BC button
// is read from, bit 64): its turn bits came as 1, 2, 4, 8 with the indicators. (1.4.49) 4 / 8 left and 1 / 2 right, from
// that car's probe.txt (redline-lead 0.11.9, the changes in order: left 04 then 08 with Indicators' direction 1, right
// 01 then 02 with 2; 1.4.48 had them the other way round, so the HUD showed the other side). Used only
// while the indicator fields have sent nothing; a tap flashes three times as the car does, a latched stalk until it
// comes back. The hazard button is not on the stalk: not seen this way.
const STALK_LEFT=0x04|0x08,STALK_RIGHT=0x01|0x02,TAP_MS=3*CYCLE_MS;
function stalkOf(v){const r=v&&typeof v==='object'?v.operationColumnStalks:v;return typeof r==='number'&&isFinite(r)&&r>=0&&r<255?r:null;}
// (1.4.50, redline-lead 0.12.0) the light module's Indicators as the helper reads them (root only): the second byte the
// direction, 1 left, 2 right, 3 hazards, 0 off (that car's probe.txt); the hazards come only this way
function helperDirection(hex){if(typeof hex!=='string'||!/^[0-9a-f]{4,}$/i.test(hex))return null;const d=parseInt(hex.slice(2,4),16);return d===1?'left':d===2?'right':d===3?'both':d===0?'off':null;}
function stalkDirection(r){const l=!!(r&STALK_LEFT),rt=!!(r&STALK_RIGHT);return l&&rt?'both':l?'left':rt?'right':'off';}
module.exports={direction,helperDirection,stalkOf,stalkDirection,TurnSignal,ON_MS,CYCLE_MS,TAP_MS};
