'use strict';
// (1.6.43, the user: while the greeting shows, everything else is hidden) the renderer client the HUD overlays draw through.
// It passes every call on; hold(true) hides each layer made through it and keeps hidden what an overlay shows meanwhile,
// hold(false) gives each the visibility its overlay last asked for. The greeting's own layers use the plain client.
// (1.7.28, a cafe report: in R everything went and the parking radar did not come, nor in Position / size) a picture the renderer
// refused (its pixel memory full, too many layers) or lost was never asked for again: each overlay keeps the ref it got. tick(now)
// asks again for the same one, whole, while its overlay wants it shown: after RETRY_MS, then every AGAIN_MS. refused(ref): not on
// the HUD as far as known, until SETTLE_MS after an asking with no new refusal.
const RETRY_MS=[2000,5000,10000],AGAIN_MS=30000,SETTLE_MS=1000;
function holdable(client){
 const wanted=new Map(),bound=new Map(),bad=new Map();let on=false,at=0;
 const fail=(op,ref,reason)=>{if(!wanted.has(ref))return;
  const again=require('./controller').transientFailure(op,reason);if(op!=='layer'&&!again)return;   // a frame or a setting refused: the layer is there
  const b=bad.get(ref);if(!b){bad.set(ref,{reason,again,since:at,n:0,asked:null});return;}
  if(b.asked!==null){b.asked=null;b.since=at;b.reason=reason;b.again=again;}};   // the rest of what was sent with a refused layer is no new refusal
 if(typeof client.on==='function'){client.on('refused',fail);client.on('layer',(ref,state,reason)=>{if(state==='error')fail('layer-state',ref,reason);else if(state==='shown'&&bad.has(ref)&&bad.get(ref).asked!==null)bad.delete(ref);});
  client.on('ready',()=>bad.clear());}   // a new connection: every layer is made again
 const tick=now=>{at=now;bad.forEach((b,ref)=>{if(b.asked!==null){if(now-b.asked>=SETTLE_MS)bad.delete(ref);return;}
  if(!b.again||!wanted.get(ref)||on||typeof client.renew!=='function'||now-b.since<(b.n<RETRY_MS.length?RETRY_MS[b.n]:AGAIN_MS))return;
  b.n++;b.asked=now;client.renew(ref);});};
 const own={
  image(o){const v=!(o&&o.visible===false),ref=client.image(on&&v?Object.assign({},o,{visible:false}):o);if(ref)wanted.set(ref,v);return ref;},
  set(ref,o){if(o&&Object.prototype.hasOwnProperty.call(o,'visible')){wanted.set(ref,!!o.visible);if(on&&o.visible)o=Object.assign({},o,{visible:false});}return client.set(ref,o);},
  drop(ref){wanted.delete(ref);bad.delete(ref);return client.drop(ref);},
  refused(ref){return bad.has(ref);},refusal(ref){const b=bad.get(ref);return b?{reason:b.reason,tries:b.n}:null;},
 };
 const hold=now=>{now=!!now;if(now===on)return;on=now;wanted.forEach((v,ref)=>{if(v)client.set(ref,{visible:!on});});};
 // (1.7.78, that cafe report's second file) whether a picture is refused for the renderer's memory; soon(): room was made, ask again in 2 s
 const full=()=>Array.from(bad.values()).some(b=>b.again&&require('./hud-box').MEMORY.indexOf(b.reason)>=0),soon=()=>bad.forEach(b=>{if(b.asked===null){b.n=0;b.since=at;}});
 return {hold,tick,full,soon,pictures:()=>require('./hud-box').held(client.layers),held:()=>on,client:new Proxy(client,{get(t,k){if(own[k])return own[k];const v=t[k];if(typeof v!=='function')return v;let b=bound.get(k);if(!b||b.of!==v){b=v.bind(t);b.of=v;bound.set(k,b);}return b;}})};
}
module.exports={holdable,RETRY_MS,AGAIN_MS,SETTLE_MS};
