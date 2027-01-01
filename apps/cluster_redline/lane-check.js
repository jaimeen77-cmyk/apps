'use strict';
// (1.7.83, the user: a log to find the lane the phone prefers) The app's side of the lane value check (QR log collection →
// Lane value check, off by default): nav-capture.log's 'app' lines, written by the lead-car helper (0.15.72, nav-capture.js
// 'lanes'), which adds the raw bytes of every lane guidance value of the car beside them.
//   lanes phone / lanes car   the lanes as sent (currentLaneGuiding), every row, a line when anything but its distances changes
//   turn                      who guides, the turn shown on the HUD and its distance, at each change of the lanes (to match a
//                             photo of the phone's picture); no road name, no place
const QUEUE=80,LANES=8,ROWS=6;
const text=v=>typeof v==='string'?v.slice(0,24):typeof v==='number'||typeof v==='boolean'?v:Array.isArray(v)?v.slice(0,10).map(text):null;
/** One lane as sent, its known members only. */
const lane=l=>l&&typeof l==='object'?{to:text(l.directionToFollow),tos:text(l.directionsToFollow),other:text(l.otherDirections),hi:l.isHighlighted===true,info:text(l.additionalLaneInfo),
 more:Object.keys(l).filter(k=>!/^(directionToFollow|directionsToFollow|otherDirections|isHighlighted|additionalLaneInfo)$/.test(k)).slice(0,8)}:null;
/** The value as sent without its distances: {car, rows: [{rec, lanes, marks}]}. */
function plain(v){
 if(!v||typeof v!=='object'||!Array.isArray(v.rows))return null;
 return {car:text(v.carPositionLaneIndex),rows:v.rows.slice(0,ROWS).map(r=>r&&typeof r==='object'?{rec:text(r.recommendedCarPositionLaneIndex),lanes:Array.isArray(r.lanes)?r.lanes.slice(0,LANES).map(lane):null,marks:text(r.laneMarkers)}:null)};
}
class LaneCheck{
 constructor(clock){this.clock=clock||Date.now;this.on=false;this.queue=[];this.last={};this.count=0;this.turn=null;}
 set(on){if(on===this.on)return;this.on=on;this.queue=[];this.last={};this.count=0;this.turn=null;}
 /** What the HUD shows now: {provider, maneuver, distance}. */
 now(t){if(this.on)this.turn=t;}
 add(k,v){this.queue.push({t:this.clock(),k,v});if(this.queue.length>QUEUE)this.queue.shift();}
 /** A currentLaneGuiding value: src 'phone' or 'car'. */
 sample(src,value){
  if(!this.on)return;
  const v=plain(value),key=JSON.stringify(v);if(key===this.last[src])return;
  this.last[src]=key;if(v&&v.rows.length)this.count++;
  const far=value&&Array.isArray(value.rows)?value.rows.slice(0,ROWS).map(r=>r&&typeof r.length==='number'?r.length:null):[];
  this.add('lanes '+src,v&&Object.assign({m:far},v));this.add('turn',this.turn);
 }
 /** The lines since the last call, for the helper's command. */
 take(){const q=this.queue.splice(0,40);return q;}
}
module.exports={LaneCheck,plain};
