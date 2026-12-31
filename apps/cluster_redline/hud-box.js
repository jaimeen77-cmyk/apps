'use strict';
// (1.7.77, a cafe report: with many features on, only the HUD's guidance did not come) the HUD face and the guidance are one
// picture as large as the HUD (800x480, 1.5 MB), the largest the app asks the renderer for. After it is refused for its memory,
// controller.js asks for only the part of it that is drawn on. The box holds the guidance's places from the start and grows with
// whatever is drawn outside of it, so nothing is cut off.
const STEP=32;
const MEMORY=["the service's pixel memory is full",'image buffer or quad refused'];
const join=(a,b)=>{if(!a||!b)return a||b||null;const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return{x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y};};
const inside=(a,b)=>a.x>=b.x&&a.y>=b.y&&a.x+a.w<=b.x+b.w&&a.y+a.h<=b.y+b.h;
function common(a,b){const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),w=Math.min(a.x+a.w,b.x+b.w)-x,h=Math.min(a.y+a.h,b.y+b.h)-y;return w>0&&h>0?{x,y,w,h}:null;}
/** Out to whole steps, within the picture. */
function round(r,W,H){const x=Math.max(0,Math.floor(r.x/STEP)*STEP),y=Math.max(0,Math.floor(r.y/STEP)*STEP);return{x,y,w:Math.min(W,Math.ceil((r.x+r.w)/STEP)*STEP)-x,h:Math.min(H,Math.ceil((r.y+r.h)/STEP)*STEP)-y};}
/** Where the guidance goes with these settings; the middle of the HUD without it. */
function start(cfg,W,H){
 const D=require('./display-config');let b=null;
 if(cfg.hudNavigationEnabled)[['Direction','hudNavHidden'],['Then','hudNavHidden'],['Lanes','hudLanesHidden'],['Dest','hudDestHidden'],['Text','hudTextHidden']].forEach(([k,hidden])=>{if(!cfg[hidden])b=join(b,common(D.navRect(cfg,k),{x:0,y:0,w:W,h:H}));});
 return round(b||{x:W/2-STEP,y:H/2-STEP,w:STEP*2,h:STEP*2},W,H);
}
/** What is drawn (not clear) in r of the W wide RGBA picture; null: nothing. */
function ink(px,W,r){
 let x0=Infinity,x1=-1,y0=-1,y1=-1;
 for(let y=r.y;y<r.y+r.h;y++){let a=-1,b=-1;
  for(let x=r.x,i=(y*W+r.x)*4+3;x<r.x+r.w;x++,i+=4)if(px[i]){a=x;break;}
  if(a<0)continue;
  for(let x=r.x+r.w-1,i=(y*W+x)*4+3;x>=a;x--,i-=4)if(px[i]){b=x;break;}
  if(y0<0)y0=y;y1=y;if(a<x0)x0=a;if(b>x1)x1=b;}
 return y0<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}
/** The box, larger where something is drawn outside of it in the changed places; the same object when it holds all. */
function grow(box,px,W,H,rects){
 let need=box;(rects||[{x:0,y:0,w:W,h:H}]).forEach(r=>{if(inside(r,need))return;const k=ink(px,W,r);if(k&&!inside(k,need))need=join(need,k);});
 return need===box?box:round(need,W,H);
}
/** The changed places inside the box, in its own coordinates, with their pixels. */
function cut(px,W,box,rects){
 const own=rects.map(r=>common(r,box)).filter(Boolean),out=Buffer.allocUnsafe(own.reduce((n,r)=>n+r.w*r.h*4,0));let at=0;
 own.forEach(r=>{for(let y=r.y;y<r.y+r.h;y++){const i=(y*W+r.x)*4;px.copy(out,at,i,i+r.w*4);at+=r.w*4;}});
 return{rects:own.map(r=>({x:r.x-box.x,y:r.y-box.y,w:r.w,h:r.h})),pixels:out};
}
/** (1.7.78) The app's own pictures at the renderer, for the report: how many, and what they count there (a picture twice its size). */
function held(layers){if(!layers||typeof layers.forEach!=='function')return null;let n=0,b=0;layers.forEach(l=>{if(l&&l.bpp&&l.iw&&l.ih){n++;b+=l.iw*l.ih*l.bpp*2;}});return{n,mb:Math.round(b/1048576*10)/10};}
module.exports={held,STEP,MEMORY,start,ink,grow,cut};
