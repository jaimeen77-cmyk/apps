'use strict';
let nixieMod=null;const nixie=()=>nixieMod||(nixieMod=require('./nixie'));   // (1.8.12) found once, not at every frame
const D=require('./display-config'),{alertState}=require('./shift-alert');
function alertKey(s){const a=alertState(s);return [a.lit,a.stage,a.dark];}
// (1.5.107, probe-4) what each item shows (aux-draw.js look: its text, its bar to 1/400), not its raw value: the car's
// boost, G and torque change at every sample and repainted the HUD's auxiliary values up to 12 times a second
let look_=null;const look=(s,id,gauge)=>(look_||(look_=require('./aux-draw').look))(s,id,gauge);
// (1.5.107, the user: "the numbers 4 times a second") a shown value that changed less than 250 ms ago waits: what the
// display shows then is held (the part is not repainted) and the newest value comes at the first frame after. Another
// choice of items or mode shows at once.
const AUX_HOLD_MS=250,auxHeld={};let auxHoldMs=AUX_HOLD_MS;
// tests that compare the screen with a fresh draw of the newest state switch the hold off (auxHold(0))
function auxHold(ms){auxHoldMs=ms;for(const k in auxHeld)delete auxHeld[k];}
function auxiliary(s,d,side,index){
 const cfg=s.config,a=D.auxConfig(cfg[d+'AuxConfig']);
 if(a.mode==='off')return ['off'];
 const gauge=a.mode!=='values',slots=D.metricSlots(a.items).filter(v=>index?v.index===index:v.side===side);
 const shape=a.mode+'|'+slots.map(v=>v.id+':'+v.row+':'+v.rows).join(','),id=d+(index?'r'+index:side),h=auxHeld[id],now=typeof s.now==='number'&&isFinite(s.now)?s.now:Date.now();
 if(h&&h.shape===shape&&now>=h.at&&now-h.at<auxHoldMs)return h.value;
 const value=[a.mode,slots.map(v=>[v.id,v.row,v.rows,look(s,v.id,gauge)])],text=JSON.stringify(value);
 if(h&&h.shape===shape&&h.text===text)return h.value;   // unchanged: its time stays, so the next change shows at once
 auxHeld[id]={shape,text,value,at:now};return value;
}
function partKey(s,d,name,sub){
 const c=s.config,style=c[d+'AlertStyle'];let value=[];
 const NX=d==='hud'?nixie().look(s):null;   // (1.6.105) the figures' look
 const OLD=D.oldOn(c,d);   // (1.7.90) the earlier look: no revs in its round alert
 if(name==='RpmGauge')value=[c.maxRpm,c.redlineRpm,sub==='track'||sub==='ticks'?null:s.rpm].concat(!s.ev?[]:sub==='track'||sub==='ticks'?['ev']:['ev',s.ev.f,!!s.ev.regen]);
 else if(name==='RpmValue')value=s.ev?['ev',!!s.ev.regen]:[Math.round(s.rpm/10)*10,!!s.shift,NX];
 else if(name==='Alert')value=[c[d+'AlertHidden']?null:d==='cluster'&&style==='circle'&&!OLD?alertKey(s).concat(s.ev?['ev',s.ev.f,!!s.ev.regen]:Math.round(s.rpm/40)):s.ev?null:alertKey(s)];
 else if(name==='Gear')value=[s.gear,d==='hud'&&style==='circle'&&!c.hudAlertHidden?OLD?(s.ev?'ev':alertKey(s)):alertKey(s).concat(s.ev?['ev',s.ev.f,!!s.ev.regen]:Math.round(s.rpm/40)):null,NX];   // (1.7.84: the ring around it shows the revs)
 else if(name==='AuxLeft'||name==='AuxRight')value=[auxiliary(s,d,name==='AuxLeft'?0:1),d==='hud'?c.hudAuxTextOffsetY:0];
 else if(/^RlRead[A-D]$/.test(name))value=[auxiliary(s,d,0,'ABCD'.indexOf(name[6])+1),d==='hud'?c.hudAuxTextOffsetY:0];   // (1.6.84) the default design's text readouts
 else value=[!!c[d+name+'Hidden']];
 return JSON.stringify([style,name,sub||'',value].concat(OLD?['old']:[]));
}
function navKey(s,part){
 if(part==='Then'){const c=s.config,n=s.navigation,t=n&&n.then;return D.navAllowed(c,s.mode)&&n&&n.visible&&n.maneuverVisible!==false&&!n.reroute&&!c.hudNavHidden&&t&&t.maneuver?[t.maneuver,t.exitNumber,t.text,c.navColor,c.navTextColor,c.navArrowStyle]:null;}
 const c=s.config,n=s.navigation,on=D.navAllowed(c,s.mode)&&n&&n.visible,p=D.NAV_PARTS.find(p=>p.key===part);
 if(!on||c[p.prefix+'Hidden'])return null;
 // (1.6.15) "Rerouting" in the Direction part's place; the distance to the destination as long as it is known
 if(part==='Direction'&&n.reroute)return ['reroute',c.navColor,c.navTextColor];
 if(part==='Dest')return n.destText?[n.destText,c.navTextColor]:null;
 if(part==='Text'&&n.reroute)return null;
 if(part!=='Lanes'&&n.maneuverVisible===false)return null;
 if(part==='Direction')return [n.kind,n.branchType,n.maneuver,n.exitNumber,n.distanceText,c.navColor,c.navTextColor,c.navArrowStyle,c.navSteps,c.navNear].concat(n.then&&n.branchType?['then']:[]);
 if(part==='Text')return n.description?[n.description,c.navTextColor]:null;
 const lanes=n.lanes;return lanes&&lanes.visible?[c.navColor,c.navArrowStyle,lanes.lanes]:null;
}
// (1.5.33, probe-16: Object.keys / sort / charCodeAt of this 2-3 % of the app's CPU with Waze and Android Auto on) the
// display's own settings in the key are worked out once per settings object (a new one comes only when a setting
// changes), not at every frame: sorting and writing out ~600 keys for each display 20-30 times a second
const CONFIG_KEYS=new WeakMap(),CONFIG_MARK='\u0000cfg',NO_RPM=['rl-eco','rl-fuel','rl-music','rl-tyres','rl-compass'];
function configKey(c,d){let m=CONFIG_KEYS.get(c);if(!m){m={};CONFIG_KEYS.set(c,m);}if(m[d]===undefined){const config={};Object.keys(c).sort().forEach(k=>{if(k.indexOf(d)===0&&!(d==='hud'&&/^hud(?:Nav|Text|Lanes|Navigation)/.test(k)))config[k]=c[k];});m[d]=JSON.stringify(config);}return m[d];}
// (1.5.100; probe of 1.5.99: the displays' state 1.7 ms a frame without a repaint) the display's settings in the key as a
// short token, the same for the same settings: their whole text (HUD about 7 KB, cluster 5 KB) was written into a new key
// string and compared at every frame, for each display
const CONFIG_IDS=new Map();let configSeq=0;
function configToken(c,d){let m=CONFIG_KEYS.get(c);if(!m){m={};CONFIG_KEYS.set(c,m);}const t=d+'#';if(m[t]===undefined){const text=configKey(c,d);let id=CONFIG_IDS.get(text);if(id===undefined){if(CONFIG_IDS.size>=64)CONFIG_IDS.clear();id=++configSeq;CONFIG_IDS.set(text,id);}m[t]=CONFIG_MARK+id;}return m[t];}
function key(s,d){
 const c=s.config,face=s.renderRpm!==false,values=[];
 // (1.5.68, the user: "find what takes the CPU") the AR layout draws no rpm or gear, only its arrow and (1.5.112) text readouts: the
 // rpm in its key repainted (and compared, and copied: 1.5 MB each) the whole HUD at every frame while driving
 // (1.6.17) the cluster's Music layout (cover-fill.js): the cover alone, so a song's time or a new song with the same picture repaints nothing
 if(face&&d==='cluster'&&c.clusterDesign==='rl-music'&&!c.clusterRpmGaugeHidden){values.push(configToken(c,d),['cover',require('./cover-fill').key((s.aux||{}).music||null)],['reads',require('./cover-fill').readKey(require('./cover-fill').reads(s))]);const w=require('./cover-fill').wordsKey(s);if(w)values.push(['words',w]);}
 // (1.6.44) Route & standstill: only what its page shows (standing, the revs repaint nothing)
 else if(face&&d==='cluster'&&(c.clusterDesign==='rl-guide'||c.clusterDesign==='rl-lanes')){values.push(configToken(c,d));if(!c.clusterRpmGaugeHidden)values.push(['redline',require('./redline-hud').key(s,d)]);}
 else if(face&&d==='hud'&&c.hudDesign==='rl-arnav'){values.push(configToken(c,d),['arface',s.mode,!!s.shift,!!s.flash,c.hudRpmGaugeHidden?0:require('./redline-hud').readouts(s,d)]);}   // (1.8.13) its text readouts too: a new number waited for something else to change
 else if(face){
  values.push(configToken(c,d));
  /* (1.5.70, the user: the Pedal / Fuel economy gauges' CPU) these HUD layouts draw the gear, their gauge and the readouts but no rpm: the rpm in their key repainted the whole HUD at every frame while driving; only whether it is at the limiter (the shift flash) stays */
  const k=d==='hud'&&NO_RPM.indexOf(c.hudDesign)>=0&&typeof s.rpm==='number'?Object.assign({},s,{rpm:s.rpm>=c.maxRpm-50?c.maxRpm:0}):s;
  /* (1.8.13) the default design's readouts are not on a Redline layout, which has its own in its key below: theirs repainted it once more, a moment later, for the same picture */
  const own=!c[d+'Design']||c[d+'Design']==='own';
  D.partsFor(d,c).forEach(p=>{if((own||!/^(?:RlRead[A-D]|Aux(?:Left|Right))$/.test(p.key))&&!D.partHidden(c,d,p.key))values.push(partKey(k,d,p.key));});
  /* (1.5.73, the user: no RPM gauge on the screen, still the CPU) a Redline layout switched off (its RPM gauge row hidden) draws nothing: its rpm repainted the display for nothing */
  if(c[d+'Design']&&c[d+'Design']!=='own'&&!c[d+'RpmGaugeHidden'])values.push(['redline',require('./redline-hud').key(k,d)]);
 }
 if(d==='hud')D.NAV_PARTS.forEach(p=>{const n=navKey(s,p.key);if(n)values.push([p.key,n,D.navRect(c,p.key)]);});
 if(d==='hud'){const n=navKey(s,'Then');if(n)values.push(['Then',n,D.navRect(c,'Then')]);}
 if(d==='hud'&&s.turnInLayer){const sides=D.turnSides(c,s.indicator,s.turnLit,!!s.turnPreview);if(sides.length)values.push(['turn',sides,c.hudTurnStyle,c.hudTurnColor,D.turnCount(c,s.turnStep,!!s.turnPreview),sides.map(v=>D.turnRect(c,v))]);}
 // (1.4.45) the parking radar's place while it shows: the parts under it left out
 // (1.5.60) the AR navigation layout's arrow
 if(d==='hud'){const A=require('./ar-nav'),ar=A.view(s);if(ar){values.push(['ar',ar.key]);const pl=A.placeView(s);if(pl)values.push(['arplace',pl.key]);}}
 if(d==='hud'&&s.avoid)values.push(['avoid',s.avoid.x,s.avoid.y,s.avoid.w,s.avoid.h]);
 if(d==='hud'&&typeof s.only==='string')values.push(['only',s.only]);if(d==='hud'&&s.faint)values.push(['faint',s.faint]);   // (1.6.84) the arrange screen's one part
 if(d==='hud'&&s.alertAvoid)values.push(['alertAvoid',s.alertAvoid.x,s.alertAvoid.y,s.alertAvoid.w,s.alertAvoid.h]);   // (1.6.4)
 if(d==='hud'&&s.overAvoid)s.overAvoid.forEach(o=>values.push(['overAvoid',o.r.x,o.r.y,o.r.w,o.r.h]));
 if(d==='hud'&&s.accAvoid)values.push(['accAvoid',s.accAvoid.x,s.accAvoid.y,s.accAvoid.w,s.accAvoid.h]);   // (1.7.71)
 return JSON.stringify(values);
}
module.exports={NO_RPM,CONFIG_MARK,AUX_HOLD_MS,auxHold,configKey,key,partKey,navKey,auxiliary};
