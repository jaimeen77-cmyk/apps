'use strict';
// Vehicle alerts on the HUD: one overlay layer of their own, above whatever the HUD shows (stock or Redline HUD),
// like the turn signal overlay. Placed and sized by the NAV tab's Position / size (display-config ALERT_PART).
// Pixels are sent only when what is shown changes (a new alert, a distance step); between alerts the layer is
// hidden, kept for the next one.
const D=require('./display-config');
class AlertOverlay{
 constructor(client){this.client=client;this.layer=null;this.state={shown:false};}
 // value: VehicleAlerts.read() (or the preview sample), null for nothing. under (1.8.7, the user): a cut-in / pedestrian
 // badge is on its place: not seen for that time, its state (what it hides, what waits for it) as it was.
 tick(cfg,value,under){
  if(!value||cfg.hudCarAlertHidden&&!value.preview){this.hide();this.state={shown:false};return this.state;}
  if(value.preview&&require('./faint').on())value=Object.assign({},value,{faint:true});
  const draw=require(cfg.hudCarAlertLook==='simple'?'./alert-simple':'./alert-draw'),g=D.navRect(cfg,'CarAlert'),r={x:g.x,y:g.y,w:g.iw||g.w,h:g.ih||g.h},key=draw.key(value)+'|'+r.w+'x'+r.h;
  let l=this.layer;
  if(l&&(l.w!==r.w||l.h!==r.h)){this.client.drop(l.ref);l=this.layer=null;}
  if(!l){
   const ref=this.client.image({target:'hud',klass:'overlay',z:11,x:g.x,y:g.y,w:g.w,h:g.h,iw:r.w,ih:r.h,visible:false});
   if(!ref)return this.state;
   l=this.layer={ref,x:g.x,y:g.y,dw:g.w,dh:g.h,w:r.w,h:r.h,key:null,visible:false};
  }
  if(l.key!==key){const im=draw.drawSized(value,r.w,r.h),px=l.px&&l.px.length===r.w*r.h*4?l.px.fill(0):(l.px=Buffer.alloc(r.w*r.h*4));   // (1.5.11) the pixels reused
   // drawSized may round one pixel short: copy row by row into the layer's exact size
   for(let y=0;y<Math.min(r.h,im.h);y++)Buffer.from(im.d.buffer,im.d.byteOffset+y*im.w*4,Math.min(r.w,im.w)*4).copy(px,y*r.w*4);
   this.client.pixels(l.ref,null,px);l.key=key;}
  if(l.x!==g.x||l.y!==g.y||l.dw!==g.w||l.dh!==g.h){this.client.set(l.ref,{x:g.x,y:g.y,w:g.w,h:g.h});l.x=g.x;l.y=g.y;l.dw=g.w;l.dh=g.h;}
  const see=!under||!!value.preview;if(l.visible!==see){this.client.set(l.ref,{visible:see});l.visible=see;}
  this.state={shown:true,preview:!!value.preview,speeding:!!value.speeding,school:!!value.school,camera:!!value.camera};return this.state;
 }
 hide(){const l=this.layer;if(l&&l.visible){this.client.set(l.ref,{visible:false});l.visible=false;}}
 close(){if(this.layer)this.client.drop(this.layer.ref);this.layer=null;}
 status(){return this.state;}
}
module.exports={AlertOverlay};
