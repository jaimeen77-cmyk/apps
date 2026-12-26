'use strict';
// Read-only sign alerts for the vehicle alerts (speeding, children signs), restored from 1.2.57. Written from the
// 2026-11-14 drive log (speed-probe2): TSR class 2/6/8/10 came with the camera's SPEED_LIMIT 10/30/40/50, so a class is
// the limit / 5. (1.6.52, the user: roads of 60 km/h and more too) The same rule up to 130 km/h; it cannot show a wrong
// limit, as the camera must have read the very same number. A camera candidate alone is never treated as the
// current road's speed limit. The children sign is the camera's DS_CHILDREN (seen 13 times in that log).
const SPEED_IF='de.bmw.infotainment.vehicle.Vehicle2',SPEED='statusCarSpeed2';
const TSR_IF='de.bmw.dass.TrafficSignRecognition',TSR='TrafficSignRecognition';
const CAMERA_IF='de.bmw.environmentalmodel.SignRecognitionFrontCamera',CAMERA='TrafficSignRecognitionFrontCamera';
const FIELDS=[[SPEED_IF,SPEED],[TSR_IF,TSR],[CAMERA_IF,CAMERA]];
const CLASSES={};for(let v=10;v<=130;v+=10)CLASSES[v/5]=v;
const LIMITS=Object.keys(CLASSES).map(k=>CLASSES[k]);
const TTL=30000,CHILD_HOLD=6000,CHILD_COOLDOWN=30000;
const finite=v=>typeof v==='number'&&isFinite(v);
const fresh=(at,now,ttl)=>at!==null&&now>=at&&now-at<=ttl;
class TrafficSigns{
 constructor(){this.clear();}
 clear(){this.speed=null;this.speedAt=null;this.limit=null;this.limitAt=null;this.camera=null;this.cameraAt=null;this.childAt=null;this.lastChild=-Infinity;this.over=false;this.overAt=null;this.rawClass=null;this.lastCamera=null;}
 sample(kind,v,now){
  if(kind===SPEED){const r=v&&v.speedVehicleCentreOfGravity;this.speed=finite(r)&&r>=0&&r<=400*64?r/64:null;this.speedAt=this.speed===null?null:now;return;}
  if(kind===TSR){
   this.rawClass=v&&Number.isInteger(v.presentClassLimitSpeed)?v.presentClassLimitSpeed:null;
   const before=this.limit;
   const n=v&&Number.isInteger(v.presentClassLimitSpeed)&&CLASSES[v.presentClassLimitSpeed];
   // On the observed car: unit 0 accompanies valid km/h classes, unit 2 / class 254 accompanies withdrawal.
   this.limit=v&&v.presentWithdrawalLimitSpeed===1&&v.unitOfMeasurementSpeedLimit===0&&n?n:null;
   this.limitAt=this.limit===null?null:now;if(this.limit===null||before!==this.limit){this.over=false;this.overAt=null;}return;
  }
  if(kind!==CAMERA)return;
  const h=v&&v.trafficSignRecognition,n=h&&h.numberSigns;
  if(!v||v.eventDataQualifier!=='EVENT_DATA_AVAILABLE'||v.extendedQualifier!=='NORMAL_OPERATION_MODE'||!h||h.speedLimitUnit!=='KM_H'||!Number.isInteger(n)||n<0||n>32||!Array.isArray(v.trafficSign)){
   this.camera=null;this.cameraAt=null;this.childAt=null;return;
  }
  const signs=v.trafficSign.slice(0,n),qs=v.trafficSignRecognitionQuality||[];
  const valid=(s,i)=>{const q=qs[i],p=s&&s.position,l=s&&s.location;
   return s&&s.type!=='SIGNAL_UNFILLED'&&s.additionalInfo==='NO_ADDITIONAL_RESTRICTION'&&l&&l.locationInvalidFlags===0&&p&&!p.left&&(p.right||p.overhead)&&q&&q.qualityType===100&&finite(q.qualityValue)&&q.qualityValue>=40&&q.qualityValue<=100;
  };
  if(signs.some((s,i)=>valid(s,i)&&/^WITHDRAWAL_SPEED_LIMIT/.test(s.type))){this.camera=null;this.cameraAt=null;}
  else{
   const candidates=signs.filter((s,i)=>valid(s,i)&&s.type==='SPEED_LIMIT'&&LIMITS.includes(s.value)&&s.firstSupplementalType==='SIGNAL_UNFILLED'&&s.secondSupplementalType==='SIGNAL_UNFILLED');
   const limits=Array.from(new Set(candidates.map(s=>s.value)));
   if(limits.length===1){this.camera=this.lastCamera=limits[0];this.cameraAt=now;}
   else if(limits.length>1){this.camera=null;this.cameraAt=null;}
  }
  if(signs.some((s,i)=>valid(s,i)&&s.type==='DS_CHILDREN')&&now-this.lastChild>=CHILD_COOLDOWN){this.childAt=now;this.lastChild=now;}
 }
 read(now,mode,available){
  if(!['speed','children','both'].includes(mode)||!available)return {visible:false,limit:null,children:false,over:false};
  const limit=mode!=='children'&&fresh(this.limitAt,now,TTL)&&fresh(this.cameraAt,now,TTL)&&this.limit===this.camera?this.limit:null;
  const children=mode!=='speed'&&fresh(this.childAt,now,CHILD_HOLD);
  if(limit!==null&&fresh(this.speedAt,now,2000)){
   if(this.speed>limit+3){if(this.overAt===null)this.overAt=now;if(now-this.overAt>=1000)this.over=true;}
   else if(this.speed<=limit+1){this.over=false;this.overAt=null;}
   else if(!this.over)this.overAt=null;
  }else{this.over=false;this.overAt=null;}
  return {visible:limit!==null||children,limit,children,over:limit!==null&&this.over,speed:fresh(this.speedAt,now,2000)?this.speed:null};
 }
 // For the vehicle alerts: { speeding: { limit } } while over the agreed limit, { school: { sign: true } } for a
 // children sign (6 s, 30 s between alerts). mode: the vehicle alerts' setting (display-config.js alertHas; without 'speed' and 'school': nothing).
 alerts(now,mode,available){
  const {alertHas}=require('./display-config'),sp=alertHas(mode,'speed'),sc=alertHas(mode,'school'),m=sp&&sc?'both':sp?'speed':sc?'children':null;if(!m)return null;
  const r=this.read(now,m,available);if(!r.visible)return null;
  const v={speeding:r.over?{limit:r.limit}:null,school:r.children?{sign:true}:null};
  return v.speeding||v.school?v:null;
 }
 diagnostics(now){return {rawClass:this.rawClass,lastCamera:this.lastCamera,limit:this.limit,camera:this.camera,limitAgeMs:this.limitAt===null?null:now-this.limitAt,cameraAgeMs:this.cameraAt===null?null:now-this.cameraAt,childrenAgeMs:this.childAt===null?null:now-this.childAt};}
}
module.exports={TrafficSigns,FIELDS,SPEED_IF,SPEED,TSR_IF,TSR,CAMERA_IF,CAMERA,CLASSES};
