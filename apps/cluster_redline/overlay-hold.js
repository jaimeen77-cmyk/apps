'use strict';
// (1.6.43, the user: while the greeting shows, everything else is hidden) the renderer client the HUD overlays draw through.
// It passes every call on; hold(true) hides each layer made through it and keeps hidden what an overlay shows meanwhile,
// hold(false) gives each the visibility its overlay last asked for. The greeting's own layers use the plain client.
function holdable(client){
 const wanted=new Map(),bound=new Map();let on=false;
 const own={
  image(o){const v=!(o&&o.visible===false),ref=client.image(on&&v?Object.assign({},o,{visible:false}):o);if(ref)wanted.set(ref,v);return ref;},
  set(ref,o){if(o&&Object.prototype.hasOwnProperty.call(o,'visible')){wanted.set(ref,!!o.visible);if(on&&o.visible)o=Object.assign({},o,{visible:false});}return client.set(ref,o);},
  drop(ref){wanted.delete(ref);return client.drop(ref);},
 };
 const hold=now=>{now=!!now;if(now===on)return;on=now;wanted.forEach((v,ref)=>{if(v)client.set(ref,{visible:!on});});};
 return {hold,held:()=>on,client:new Proxy(client,{get(t,k){if(own[k])return own[k];const v=t[k];if(typeof v!=='function')return v;let b=bound.get(k);if(!b||b.of!==v){b=v.bind(t);b.of=v;bound.set(k,b);}return b;}})};
}
// (1.6.57, the user: the lane lines over the greeting) what is hidden now. From 10 km/h the warnings show again at once; the
// pictures (lanes, weather, music, ...) wait for the greeting's end, a few seconds at most, or they would sit on its words:
// the camera finds the lanes just as the car moves off. A cut-in or a pedestrian is drawn on the lane picture: that shows.
function rules(greeting,driving,preview,roadAlert){
 const on=!!greeting&&!preview;return {pictures:on&&!(driving&&roadAlert),warnings:on&&!driving};
}
module.exports={holdable,rules};
