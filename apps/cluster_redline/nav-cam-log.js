'use strict';
// (1.6.61, the user: drive with the car's own navigation, then without it, and collect a log) The app's side of the
// navigation capture (nav-capture.log, written by the lead-car helper): does the car give its speed cameras to apps, with
// its own navigation guiding and without any guidance? Three things, each a line only when it changes:
//   guide     who guides now: 'car navigation', the phone's name, or 'none' (with the car's own guidance state)
//   event ..  the route event list's answer (GuidanceEventList.queryContent, vehicle-alerts.js): its state, and each
//             camera, school zone and speed limit event as sent; hud view .. the event of each view the car draws itself
//   list cam  a camera of the public list ahead (its distance and limit), so a drive past one the car said nothing about shows
// Read only: no view is registered. No position, road name, destination or description is kept.
const {shownDistance}=require('./vehicle-alerts');
const POLL_MS=2000,CONFIG_MS=30000,QUEUE=80,RAW=1500,MAX_VIEWS=8;
const CAM=/camera|speed|school|zone|hazard|danger|warn/i;
const PRIVATE=/description|destination|name|road|street|text|address|position|coordinat|lat|lon|poi/i;
const UNITS={KM:1000,METER:1,1:1000,4:1};
const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** A value as sent, without the members named for a place. */
function plain(v,depth){
 if(Array.isArray(v))return depth>5?[]:v.slice(0,8).map(x=>plain(x,depth+1));
 if(!object(v))return typeof v==='string'?v.slice(0,60):typeof v==='bigint'?String(v):v;
 const out={};if(depth>5)return out;
 Object.keys(v).slice(0,24).forEach(k=>{if(!PRIVATE.test(k))out[k]=plain(v[k],depth+1);});return out;
}
/** One event of the union: {kind, m (metres or null), raw (camera kinds only)}. */
function eventOf(e){
 if(!object(e))return null;const keys=Object.keys(e).filter(k=>e[k]!==undefined&&e[k]!==null);if(keys.length!==1)return null;
 const b=object(e[keys[0]])?e[keys[0]]:{},d=object(b.formattedDistance)?b.formattedDistance:null,n=d?Number(d.rawDistance):NaN,k=d&&UNITS[d.unit];
 const out={kind:keys[0].slice(0,40),m:isFinite(n)&&k?Math.round(n*k):null};
 if(CAM.test(out.kind))out.raw=plain(b,0);
 return out;
}
// the same event nearer is a new line only every 50 m
const keyOf=x=>x.kind+'|'+(x.m===null?'-':shownDistance(x.m))+'|'+(x.raw?JSON.stringify(Object.assign({},x.raw,{formattedDistance:0,distanceToDestination:0,uid:0})):'');
class NavCamLog{
 constructor(clock,call,wall){this.clock=clock;this.call=call;this.wall=wall||Date.now;this.on=false;this.epoch=0;this.reset();}
 reset(){this.last={};this.queue=[];this.configs={};this.pending=false;this.lastPoll=-Infinity;this.cam=null;this.epoch++;}
 set(on){if(on===this.on)return;this.on=on;this.reset();}
 /** A line when the value differs from the last one under this name. */
 note(k,v,key){
  if(!this.on)return;const id=key===undefined?JSON.stringify(v):key;if(this.last[k]===id)return;this.last[k]=id;
  let s=v;try{if(JSON.stringify(v).length>RAW)s=JSON.stringify(v).slice(0,RAW);}catch(e){s='unreadable';}
  this.queue.push({t:this.wall(),k,v:s});if(this.queue.length>QUEUE)this.queue.shift();
 }
 guide(m,state){this.note('guide',{by:m&&m.active?(m.provider==='NONE'?'car navigation':String(m.provider||'unknown')):'none',state:state===undefined?null:state});}
 /** The route event list's answer (vehicle-alerts.js onReply). */
 reply(types,reply,d,error){
  if(!this.on)return;
  this.note('event list',{ok:!!(d&&d.ok),error:error||d&&d.error||null,types:types.slice(),kinds:d&&d.kinds||{}});
  const v=reply&&Array.isArray(reply.viewContent)&&reply.viewContent[0],ev=v&&Array.isArray(v.eventsInView)?v.eventsInView:[];
  this.events('event camera',ev.map(eventOf).filter(x=>x&&x.raw));
 }
 events(name,list){this.note(name,list.length?list.slice(0,6):null,list.length?list.map(keyOf).join('/'):'none');}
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
module.exports={NavCamLog,eventOf,plain};
