'use strict';
// (1.6.61, the user: drive with the car's own navigation, then without it, and collect a log) The app's side of the
// navigation capture (nav-capture.log, written by the lead-car helper): does the car give its speed cameras to apps, with
// its own navigation guiding and without any guidance? Three things, each a line only when it changes:
//   guide     who guides now: 'car navigation', the phone's name, or 'none' (with the car's own guidance state)
//   event ..  the route event list's answer (GuidanceEventList.queryContent, vehicle-alerts.js): its state, and each
//             camera, school zone and speed limit event as sent; hud view .. the event of each view the car draws itself
//   list cam  a camera of the public list ahead (its distance and limit), so a drive past one the car said nothing about shows
// (1.6.62, the user: the car's own guidance draws an L-shaped bend or a large three-way junction; can the HUD?) and the
// shape of the turn ahead, as far as the car gives it (turnOf): its kind, the junction's shape (detailedGeometry), a
// roundabout's exit angle, and the angle between the road in and the road out, worked out here from their end points:
//   event turn    the route event list's next turns, asked for here (whatever the HUD shows)
//   bmw turn      Guidance.conclusiveDart
//   hud drawn ..  what the car draws itself as it changes (viewContentChanged; on a G30 getViewContent said NONE all the time)
// (1.6.106, the user: the turn after the next one, and where the car's own cameras are, which way, their limit and what they
// check, so the turn after the next can go on the HUD) the turns: up to six, each with its distance to the destination (d: the
// gap between two turns); the cameras: 'camera full', every member the car sends, texts and coordinates too, once for each camera
// and again when it changes (its guiding step), and 'here', the car's own place and heading as a camera of the car comes within
// 1 km (a camera sent without coordinates can still be placed).
// (1.6.117, the user: the car's own guidance names a tunnel, the log had none) the app had never asked for tunnels:
//   event tunnel  what else the route has ahead when tunnels are asked for (INCLUDE_TUNNELS), as sent without its name
// Read only: no view is registered. No road name, destination or description of a turn is kept, and no coordinate of one: the
// angle and the two roads' rough lengths only. Places are written for cameras alone ('camera full', 'here').
const {shownDistance}=require('./vehicle-alerts');
const {queryParams}=require('./route-events-config');
const TUNNEL_TYPES=['INCLUDE_ACTIVE_MANEUVERS','INCLUDE_DESTINATIONS','INCLUDE_TUNNELS','INCLUDE_ALONG_MAIN_ROAD'],TURN_KINDS=['intersection','branch','roundabout','alongMainRoad','laneChange','destinationManeuver','passiveManeuver'];
const POLL_MS=2000,CONFIG_MS=30000,QUEUE=80,RAW=1500,MAX_VIEWS=8,TURNS=6,FULL=3600,HERE_M=1000,SEEN=400;
const CAM=/camera|speed|school|zone|hazard|danger|warn/i;
const PRIVATE=/description|destination|name|road|street|text|address|position|coordinat|lat|lon|poi/i;
const UNITS={KM:1000,METER:1,1:1000,4:1};
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** A value as sent, without the members named for a place (whole: with them, for a camera). */
function plain(v,depth,whole){
 const deep=whole?9:5;
 if(Array.isArray(v))return depth>deep?[]:v.slice(0,8).map(x=>plain(x,depth+1,whole));
 if(!object(v))return typeof v==='string'?v.slice(0,60):typeof v==='bigint'?String(v):v;
 const out={};if(depth>deep)return out;
 Object.keys(v).slice(0,whole?40:24).forEach(k=>{if(whole||!PRIVATE.test(k))out[k]=plain(v[k],depth+1,whole);});return out;
}
const SHAPE=['direction','branchType','detailedGeometry','exitNumber','exitAngle','driveDirection','changeSide','passiveManeuverType','mainRoadDirection','dangerousCurveDirection','guidingStep','combinedManeuverType'];
const RAD=Math.PI/180,wrap=d=>((d+540)%360+360)%360-180;
const point=c=>object(c)&&c.coordinatesValid!==false&&[c.latitude,c.longitude].every(v=>typeof v==='number'&&isFinite(v))&&Math.abs(c.latitude)<=90&&Math.abs(c.longitude)<=180&&(c.latitude!==0||c.longitude!==0)?c:null;
// metres east and north from a to b
const leg=(a,b)=>[(b.longitude-a.longitude)*Math.cos(a.latitude*RAD)*111320,(b.latitude-a.latitude)*110540],far=(a,b)=>Math.hypot.apply(null,leg(a,b));
/** The turn's angle from the junction's roads (roadlinks): {angle: degrees, right positive; in, out: the roads' lengths and
 *  gap: how far they end from the turning point, metres}, or why there is none. A road's points may come in either order: its
 *  end further from the turning point is taken as the far one. */
function linkTurn(links){
 const v=object(links)?links.value:null;if(!object(v))return 'none';
 const ends=l=>object(l)?[point(l.startPointCoordinate),point(l.endPointCoordinate)]:[null,null],a=ends(v.entryLink),b=ends(v.exitLink);
 if(!a[0]||!a[1]||!b[0]||!b[1])return 'not valid';
 let at=point(v.turningPoint);const given=!!at;
 if(!at){let best=Infinity;a.forEach(p=>b.forEach(q=>{const d=far(p,q);if(d<best){best=d;at=p;}}));}
 const order=l=>far(at,l[0])>far(at,l[1])?[l[0],l[1]]:[l[1],l[0]],i=order(a),o=order(b),x=leg(i[0],at),y=leg(at,o[0]);
 if(Math.hypot(x[0],x[1])<1||Math.hypot(y[0],y[1])<1)return 'too short';
 const deg=p=>Math.atan2(p[0],p[1])/RAD,five=m=>Math.min(9995,Math.round(m/5)*5);
 return {angle:Math.round(wrap(deg(y)-deg(x))),in:five(far(at,i[0])),out:five(far(at,o[0])),gap:five(Math.max(far(at,i[1]),far(at,o[1]))),point:given};
}
/** What the car says of a turn's shape, without anything that names a place; null when it says nothing. */
function turnOf(b){
 const out={};SHAPE.forEach(k=>{const v=b[k];if(typeof v==='string')out[k]=v.slice(0,60);else if(typeof v==='number'&&isFinite(v))out[k]=v;});
 if(b.roadlinks!==undefined)out.roads=linkTurn(b.roadlinks);
 return Object.keys(out).length?out:null;
}
/** One event of the union: {kind, m (metres or null), raw (camera kinds only), turn (the other kinds: turnOf)}. */
function eventOf(e){
 if(!object(e))return null;const keys=Object.keys(e).filter(k=>e[k]!==undefined&&e[k]!==null);if(keys.length!==1)return null;
 const b=object(e[keys[0]])?e[keys[0]]:{},d=object(b.formattedDistance)?b.formattedDistance:null,n=d?Number(d.rawDistance):NaN,t=d?parseFloat(String(d.distance||'')):NaN,k=d&&UNITS[d.unit]&&(isFinite(t)&&UNITS[d.unit]>1&&n>t*UNITS[d.unit]/2?1:UNITS[d.unit]);   /* (1.6.68) '7.4' KM comes with 7429, metres */
 const out={kind:keys[0].slice(0,40),m:isFinite(n)&&k?Math.round(n*k):null};
 if(typeof b.distanceToDestination==='number'&&isFinite(b.distanceToDestination))out.d=Math.round(b.distanceToDestination);   // (1.6.106)
 if(CAM.test(out.kind))out.raw=plain(b,0);else{const t=turnOf(b);if(t)out.turn=t;}
 return out;
}
// the same event nearer is a new line only every 50 m (1.6.62: a turn further than 500 m, every 500 m)
const keyOf=x=>x.kind+'|'+(x.m===null?'-':!x.raw&&x.m>500?'~'+Math.round(x.m/500):shownDistance(x.m))+'|'+(x.turn?JSON.stringify(x.turn):'')+'|'+(x.raw?JSON.stringify(Object.assign({},x.raw,{formattedDistance:0,distanceToDestination:0,uid:0})):'');
class NavCamLog{
 constructor(clock,call,wall){this.clock=clock;this.call=call;this.wall=wall||Date.now;this.on=false;this.epoch=0;this.reset();}
 reset(){this.last={};this.queue=[];this.configs={};this.pending=false;this.lastPoll=-Infinity;this.asking=false;this.lastAsk=-Infinity;this.askingTunnel=false;this.lastTunnel=-Infinity;this.cam=null;this.seen=new Set();this.epoch++;}
 set(on){if(on===this.on)return;this.on=on;this.reset();}
 /** A line when the value differs from the last one under this name. */
 note(k,v,key,max){
  if(!this.on)return;const id=key===undefined?JSON.stringify(v):key;if(this.last[k]===id)return;this.last[k]=id;const cut=max||RAW;
  let s=v;try{if(JSON.stringify(v).length>cut)s=JSON.stringify(v).slice(0,cut);}catch(e){s='unreadable';}
  this.queue.push({t:this.wall(),k,v:s});if(this.queue.length>QUEUE)this.queue.shift();
 }
 guide(m,state){this.note('guide',{by:m&&m.active?(m.provider==='NONE'?'car navigation':String(m.provider||'unknown')):'none',state:state===undefined?null:state});}
 /** The route event list's answer (vehicle-alerts.js onReply). */
 reply(types,reply,d,error,here){
  if(!this.on)return;
  this.note('event list',{ok:!!(d&&d.ok),error:error||d&&d.error||null,types:types.slice(),kinds:d&&d.kinds||{}});
  const v=reply&&Array.isArray(reply.viewContent)&&reply.viewContent[0],ev=v&&Array.isArray(v.eventsInView)?v.eventsInView:[];
  const cams=ev.map(e=>[eventOf(e),e]).filter(x=>x[0]&&x[0].raw);
  this.events('event camera',cams.map(x=>x[0]));cams.forEach(x=>this.full(x[0],x[1][x[0].kind]));
  const near=cams.map(x=>x[0].m).filter(m=>m!==null&&m<=HERE_M).sort((a,b)=>a-b)[0];
  if(near===undefined)this.last.here=undefined;else if(here)this.note('here',Object.assign({m:near},here),shownDistance(near));
 }
 /** (1.6.106) A camera's event with all the car sends, once and again when anything but its distance changes. */
 full(x,b){
  const raw=plain(b,0,true),still=Object.assign({},raw);['uid','formattedDistance'].forEach(k=>delete still[k]);
  // (its distance to the destination tells two alike apart, unless it is the car's own and runs down: to 1 km only)
  if(x.d!==undefined)still.distanceToDestination=Math.round(x.d/1000);
  const id=x.kind+JSON.stringify(still);if(this.seen.has(id))return;if(this.seen.size>=SEEN)this.seen.clear();this.seen.add(id);
  this.note('camera full',{kind:x.kind,m:x.m,d:x.d,all:raw},id+this.seen.size,FULL);
 }
 events(name,list,max){this.note(name,list.length?list.slice(0,6):null,list.length?list.map(keyOf).join('/'):'none',max);}
 /** (1.6.62) The car's own next turn (Guidance.conclusiveDart). */
 dart(v){if(!this.on)return;const e=eventOf(object(v)?v.maneuver:null);this.events('bmw turn',e?[e]:[]);}
 /** (1.6.62) What the car draws in a view of its own, as it changes (viewContentChanged). */
 drawn(v){
  if(!this.on)return;const id=object(v)&&typeof v.viewId==='string'?v.viewId.slice(0,40):'-',x=object(v)&&object(v.viewContent)?v.viewContent:v;
  if(!object(x)){this.note('hud drawn '+id,'unreadable');return;}
  const e=eventOf(x.associatedEvent),type=object(x.type)?x.type.contentType:x.contentType,scene=x.ramsesSceneId;
  this.note('hud drawn '+id,{type:type===undefined?null:type,scene:typeof scene==='number'?scene:null,event:e},[type,scene,e?keyOf(e):''].join('|'));
 }
 /** (1.6.62) The route's next turns, every 2 s, asked as the HUD's own direction asks (route-events-config.js). */
 turns(now,sub){
  if(!this.on||this.asking||now-this.lastAsk<POLL_MS)return;
  if(!sub||sub.available!==true||sub.error||!sub.proxy){this.note('event turn','not available');return;}
  this.lastAsk=now;this.asking=true;const epoch=this.epoch,mine=()=>epoch===this.epoch;
  Promise.resolve().then(()=>this.call(sub.proxy,'queryContent',queryParams(),1000)).then(r=>{
   if(!mine())return;const err=r&&r.GuidanceEventListError;
   if(!r||err!==0&&err!=='NO_ERROR'){this.note('event turn','refused: '+String(err).slice(0,40));return;}
   const v=Array.isArray(r.viewContent)&&r.viewContent[0],ev=v&&Array.isArray(v.eventsInView)?v.eventsInView:[];
   this.events('event turn',ev.map(eventOf).filter(Boolean).slice(0,TURNS),FULL);
  }).catch(e=>{if(mine())this.note('event turn','error: '+String(e&&e.message||e).slice(0,100));}).then(()=>{if(mine())this.asking=false;});
 }
 /** (1.6.117) The events other than turns when tunnels are asked for, every 2 s: a question of its own, so a car that refuses
  *  the type still has its turns written. */
 tunnels(now,sub){
  if(!this.on||this.askingTunnel||now-this.lastTunnel<POLL_MS||!sub||sub.available!==true||sub.error||!sub.proxy)return;
  this.lastTunnel=now;this.askingTunnel=true;const epoch=this.epoch,mine=()=>epoch===this.epoch,q=queryParams();q.viewConfigs[0].viewport.includedTypes=TUNNEL_TYPES.slice();
  Promise.resolve().then(()=>this.call(sub.proxy,'queryContent',q,1000)).then(r=>{
   if(!mine())return;const err=r&&r.GuidanceEventListError;
   if(!r||err!==0&&err!=='NO_ERROR'){this.note('event tunnel','refused: '+String(err).slice(0,40));return;}
   const v=Array.isArray(r.viewContent)&&r.viewContent[0],ev=v&&Array.isArray(v.eventsInView)?v.eventsInView:[];
   this.events('event tunnel',ev.map(e=>{const x=eventOf(e);if(x&&!x.raw&&TURN_KINDS.indexOf(x.kind)<0){delete x.turn;x.raw=plain(e[Object.keys(e).find(k=>e[k]!==undefined&&e[k]!==null)],0);}return x;}).filter(x=>x&&TURN_KINDS.indexOf(x.kind)<0));
  }).catch(e=>{if(mine())this.note('event tunnel','error: '+String(e&&e.message||e).slice(0,100));}).then(()=>{if(mine())this.askingTunnel=false;});
 }
 /** The public list's camera ahead now ({m, limit, ...} or null). */
 listCam(c){
  if(!this.on)return;
  if(!c||typeof c.m!=='number'){if(this.last['list cam'])this.note('list cam',null,'none');return;}
  this.note('list cam',{m:c.m,limit:c.limit,signal:!!c.signal},shownDistance(c.m)+'|'+c.limit);
 }
 /** The views the car draws itself (GuidanceRenderedContent), every 2 s: which UI, the content's type, its event. */
 tick(now,sub){
  if(!this.on||this.pending||now-this.lastPoll<POLL_MS)return;
  if(!sub||sub.available!==true||sub.error||!sub.proxy){this.note('hud views','not available');return;}
  this.lastPoll=now;this.pending=true;const epoch=this.epoch,mine=()=>epoch===this.epoch;
  const read=async()=>{
   const raw=await sub.proxy.getValue('registeredViews',1000);if(!mine())return;
   const ids=(Array.isArray(raw)?raw:[]).filter(id=>typeof id==='string'&&id.length>0&&id.length<=128).slice(0,MAX_VIEWS);
   this.note('hud views',ids);
   for(const id of ids){
    let c=this.configs[id];
    if(!c||now-c.at>CONFIG_MS){const r=await this.call(sub.proxy,'getViewConfig',{viewId:id},1000);if(!mine())return;c=this.configs[id]={at:now,ui:r&&r.viewConfig&&r.viewConfig.targetUI};}
    const r=await this.call(sub.proxy,'getViewContent',{viewId:id},1000);if(!mine())return;
    const x=r&&r.viewContent,e=eventOf(x&&x.associatedEvent),type=x&&x.type&&x.type.contentType;
    this.note('hud view '+id.slice(0,40),{ui:c.ui===undefined?null:c.ui,type:type===undefined?null:type,error:r&&r.GenericListError===undefined?null:r&&r.GenericListError,event:e},[c.ui,type,r&&r.GenericListError,e?keyOf(e):''].join('|'));
   }
  };
  Promise.resolve().then(read).catch(e=>{if(mine())this.note('hud views','error: '+String(e&&e.message||e).slice(0,100));}).then(()=>{if(mine())this.pending=false;});
 }
 take(){const q=this.queue.slice(0,30);this.queue=this.queue.slice(30);return q;}
}
module.exports={NavCamLog,eventOf,plain,linkTurn,turnOf};
