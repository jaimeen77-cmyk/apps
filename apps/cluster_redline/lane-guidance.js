'use strict';
const {INTERFACE,INSTANCE,FIELD}=require('./lane-config');
const DIRECTIONS=['NONE','STRAIGHT_ON','LEFT','SLIGHT_LEFT','HARD_LEFT','RIGHT','SLIGHT_RIGHT','HARD_RIGHT','UTURN_RIGHT','UTURN_LEFT'];
const INFO=['NONE','ELLIPSIS','BUS','HOV','SCOOTER','BIKE','TOLL_ETC','TOLL_CASH','TOLL_ETC_CASH','BLOCKED'];
const named=(v,n)=>typeof v==='string'&&n.includes(v)?v:Number.isInteger(v)&&v>=0&&v<n.length?n[v]:null;
function decode(value){
 if(!value||!Array.isArray(value.rows)||value.rows.length===0)return null;
 // Row zero is the upcoming lane group. Never substitute a later group's
 // lanes when the first is empty or unreadable. Do not crop road lanes.
 const row=value.rows[0];if(!row||!Array.isArray(row.lanes)||row.lanes.length<1||row.lanes.length>8)return null;
 const list=v=>Array.isArray(v)&&v.length<=10?v.map(d=>named(d,DIRECTIONS)).filter(d=>d&&d!=='NONE').filter((d,i,a)=>a.indexOf(d)===i):[];
 const lanes=row.lanes.map(l=>{
  if(!l||typeof l!=='object')return null;
  const direct=named(l.directionToFollow,DIRECTIONS),directions=list(l.directionsToFollow),other=list(l.otherDirections),info=named(l.additionalLaneInfo,INFO);
  if(!directions.length&&direct&&direct!=='NONE')directions.push(direct);
  if(!directions.length&&!other.length&&info!=='BLOCKED')return null;
  return {directions,other,highlighted:l.isHighlighted===true&&info!=='BLOCKED',blocked:info==='BLOCKED'};
 });
 // (1.6.15) the row's distance to the destination: the car's, to the metre (nav-dest.js)
 const toGo=typeof row.distanceToDestination==='number'&&isFinite(row.distanceToDestination)&&row.distanceToDestination>=0?row.distanceToDestination:null;
 // (1.7.17, a CarPlay driver of the cafe) the one lane the guidance prefers among several that fit the route: marked only
 // when more than one is highlighted and the index names one of those (255 or none: not known). The car's own navigation
 // (nav-capture.log, 2026-12-24 and 26) leaves the index at 255 and highlights that one alone; the others that fit have
 // their directions to follow too: they are lit as CarPlay's are.
 // (1.7.82, a CarPlay driver with Naver Map) the car's index for the phone is not the lane the phone prefers: it was the
 // rightmost highlighted lane each time (the cafe's photos: three to take, the phone prefers the left one, the index said the
 // right one; redline-nav-carplay-2026-11-09.txt: the right one of two too). That one is therefore not marked; an index that
 // names another highlighted lane is no such default and still is.
 let best=row.recommendedCarPositionLaneIndex;
 if(Number.isInteger(best)&&row.lanes[best]&&!row.lanes.some((l,i)=>i>best&&l&&l.isHighlighted===true))best=null;
 else if(lanes.every(Boolean)&&!(Number.isInteger(best)&&lanes[best])&&lanes.filter(l=>l.highlighted).length===1){
  best=lanes.findIndex(l=>l.highlighted);
  if(list(row.lanes[best].directionsToFollow).length)lanes.forEach((l,i)=>{if(!l.blocked&&list(row.lanes[i].directionsToFollow).length)l.highlighted=true;});
 }
 if(lanes.every(Boolean)&&lanes.filter(l=>l.highlighted).length>1&&Number.isInteger(best)&&lanes[best]&&lanes[best].highlighted)lanes[best].best=true;
 return lanes.every(Boolean)?(toGo===null?{lanes}:{lanes,toGo}):null;
}
class LaneGuidance{
 constructor(clock,seen){this.clock=clock;this.seen=seen||null;this.sub=null;this.key=null;this.epoch=0;this.revision=0;this.pending=false;this.lastPoll=-Infinity;this.value=null;this.at=null;this.closed=false;this.confirmed=false;this.state='not_connected';this.available=false;}
 attach(sub){if(!this.closed){this.sub=sub;this.context(null);}}
 context(key){
  const available=!!(this.sub&&this.sub.available===true&&!this.sub.error&&this.sub.proxy);
  if(key!==this.key||available!==this.available){this.epoch++;this.key=key;this.available=available;this.value=null;this.at=null;this.confirmed=false;this.lastPoll=-Infinity;}
 }
 sample(value){
  if(this.closed||this.key===null||!this.available||!this.confirmed)return;
  this.revision++;this.accept(value);
 }
 accept(value){this.value=decode(value);this.at=this.value?this.clock():null;this.state=this.value?'lanes_ready':'no_lane_data';}
 tick(now,key){
  this.context(key);const s=this.sub;
  if(this.closed||key===null||!this.available||this.pending||now-this.lastPoll<2000)return;
  this.pending=true;this.lastPoll=now;const epoch=this.epoch,revision=this.revision;
  const current=()=>!this.closed&&epoch===this.epoch&&key===this.key&&s===this.sub&&s.available===true&&!s.error;
  Promise.resolve().then(()=>s.proxy.getValue(FIELD,1000)).then(v=>{
   if(!current())return;if(this.seen)this.seen(v);this.confirmed=true;if(revision===this.revision)this.accept(v);
  },()=>{if(current()){this.value=null;this.at=null;this.confirmed=false;this.state='read_failed';}}).then(()=>{this.pending=false;});
 }
 read(now,key){return !this.closed&&key!==null&&key===this.key&&this.sub&&this.sub.available===true&&!this.sub.error&&this.value&&this.at!==null&&now>=this.at&&now-this.at<=5000?Object.assign({visible:true},this.value):null;}
 status(now){return {available:this.available,state:this.state,pending:this.pending,ageMs:this.at===null?null:Math.max(0,now-this.at),laneCount:this.value?this.value.lanes.length:0};}
 stop(){this.closed=true;this.epoch++;this.value=null;this.at=null;this.key=null;this.state='stopped';}
}
module.exports={LaneGuidance,decode,INTERFACE,INSTANCE,FIELD};
