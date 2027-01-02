'use strict';
// The blind spot warning on the HUD (blind-spot.js): our car (blue) and the car in that side's blind spot seen from
// above, the other car amber while a car is in that side's blind spot, red when the turn signal is on towards it (the
// mirror lamp flashing). One overlay layer a side, above whatever the HUD shows; under each turn arrow by default,
// with its own place and size (in the turn signals' Position / size), apart from the arrows'. Drawn once a
// colour; a change of state only switches what is shown.
const D=require('./display-config');
const AMBER='#ff9a1f',RED='#ff2b3a',W=60,H=64;
// our car and the lane line keep the reference picture's blue; only the other car and the waves take the warning colour
const OURS='#4cc6f2',LANE='#3f8fc4',WHITE='#f2f5f9',WHITE_LANE='#cfd6df';
// (black is see-through on the HUD: the windows are drawn black so they read as glass)
const GLASS='#05070b';
/** Where a side's sign goes: its own place and size (display-config blindRect), apart from the turn arrows. */
function rect(cfg,side){return D.blindRect(cfg,side);}
// Seen from above, pointing up, as the reference picture draws it: our car large in its lane, the lane line dashed,
// the other car smaller behind in the next lane (left or right: the warning's side), detection waves between them.
// w x h, transparent ground. The kit's arc angles: 0 up, clockwise (90 right).
// The car in its own units, 44 wide (52 with the mirrors) x 96 long, origin at the nose's centre; each shape is the
// right half, mirrored. Painted body, then the glass (windscreen, side and rear windows as one dark band), the roof
// over it and the sunroof: the dark left between them reads as the windows.
function bez(p0,p1,p2,p3,n){const o=[];for(let i=1;i<=n;i++){const t=i/n,u=1-t;o.push([u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0],u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]);}return o;}
const mirror=half=>half.concat(half.slice().reverse().map(([x,y])=>[-x,y]));
const BODY=mirror([[0,0],...bez([0,0],[13,0],[22,3],[22,17],8),[22,44],[21.2,60],[21.4,80],...bez([21.4,80],[21.4,90],[15,96],[0,96],8)]);
const GLASS_BAND=mirror([[0,27],...bez([0,27],[8,27],[15,28.5],[19.5,32],5),[18.6,58],[18,80],...bez([18,80],[14,85],[6,86],[0,86],5)]);
const ROOF=mirror([[0,38],...bez([0,38],[7,38],[13,39],[15.5,42],4),[15.5,58],[15,71],...bez([15,71],[11,73],[5,73.5],[0,73.5],4)]);
const SUNROOF=mirror([[0,46],...bez([0,46],[6,46],[9.5,46.5],[10,49],3),[9.5,58],...bez([9.5,58],[9,60],[5,60.5],[0,60.5],3)]);
const MIRROR=[[21.5,31],[26,32.5],[26.5,35.5],[21.5,37]];
// cx, top: where the car's nose is; s: units to pixels.
function car(cv,cx,top,s,color){
 const at=pts=>pts.map(([x,y])=>[cx+x*s,top+y*s]);
 cv.fill(at(BODY),color);
 cv.fill(at(MIRROR),color);cv.fill(at(MIRROR.map(([x,y])=>[-x,y])),color);
 cv.fill(at(GLASS_BAND),GLASS);cv.fill(at(ROOF),color);cv.fill(at(SUNROOF),GLASS);
}
function paint(cv,w,h,side,color,white){
 const k=Math.min(w/W,h/H),right=side==='right',X=x=>(right?x:W-x)*k;
 // (1.5.25, the user) ours and the lane white or blue (Blind spot colour); the other car small behind while it is only
 // there (amber), as large as ours beside us once it is a warning (red)
 const red=color===RED,ours=white?WHITE:OURS,lane=white?WHITE_LANE:LANE;
 car(cv,X(14),4*k,0.42*k,ours);                                           // ours (18.5 x 40)
 for(let y=2;y<H;y+=12)cv.roundRect(X(right?30:32),y*k,2*k,7*k,1*k,lane);  // the lane line, dashed
 if(red)car(cv,X(46),22*k,0.42*k,color);else car(cv,X(45),34*k,0.29*k,color);
 const cx=X(31),cy=(red?18:26)*k;
 [4,7.5,11].forEach(r=>cv.arc(cx,cy,(r-1.1)*k,(r+1.1)*k,right?100:215,right?145:260,color));
}
// The sign on the HUD (the user's chosen mock-up): the two cars from above with light and shade (hud-art-lane.js), the other
// one on its own light. paint() above is the picture as before 1.7.61: the Earlier look (1.8.4, the user), and the first
// setup's small picture, whose canvas takes no pixels.
function draw(w,h,side,color,white,old){
 const {Canvas}=require('./kit/canvas'),cv=new Canvas(w,h);cv.clear([0,0,0,0]);if(old){paint(cv,w,h,side,color,white);return cv;}
 const art=require('./hud-art'),{shine}=require('./lane-plus');
 const k=Math.min(w/W,h/H),right=side==='right',red=color===RED,X=x=>(right?x:W-x)*k,c=red?[255,52,63]:[255,154,31];
 const above=(name,mid,top,s)=>{const pw=108*s*k,ph=208*s*k;art.paint(cv,'lane/above-'+name+'-'+(pw<=22?20:pw<=44?40:80),X(mid)-pw/2,top*k,pw,ph);};
 for(let y=1;y<H-1;y+=12.5)cv.roundRect(X(29)-0.95*k,y*k,1.9*k,Math.min(7.5,H-1-y)*k,0.95*k,white?WHITE_LANE:[143,190,226,255]);
 const s=red?0.185:0.15,mid=red?46.2:48,top=red?22:31;                     // as large as ours once it is a warning
 shine(cv,X(mid),(top+108*s)*k,(59.5-mid)*k,Math.min(130*s,H-1-top-108*s)*k,c,1);
 [7,10.4,13.8].forEach((r,i)=>cv.arc(X(24.5),17*k,(r-1.1)*k,(r+1.1)*k,right?108:184,right?176:252,c.concat([Math.round(255*(1-i*0.18))])));
 above(white?'silver':'blue',12,3,0.2);above(red?'red':'amber',mid,top,s);return cv;
}
class BlindSpotOverlay{
 constructor(client){this.client=client;this.layers={left:null,right:null};}
 // state: { left, right } 0 nothing / 1 a car there / 2 warning; dir: the turn signal; preview: both shown.
 tick(cfg,state,dir,preview){
  ['left','right'].forEach(side=>{
   const s=preview?1:state?state[side]:0,warn=s===2||s===1&&(dir===side||dir==='both');
   const hidden=!preview&&(cfg.hudTurnBlindHidden||cfg[(side==='left'?'hudTurnBlindLeft':'hudTurnBlindRight')+'Hidden']);
   if(!s||hidden){this.hide(side);return;}
   const g=rect(cfg,side),r={x:g.x,y:g.y,w:g.iw||g.w,h:g.ih||g.h},color=(warn?'red':'amber')+(cfg.hudTurnBlindColor==='white'?'/white':'')+(cfg.hudTurnBlindLook==='old'?'/old':'');let l=this.layers[side];
   if(l&&(l.w!==r.w||l.h!==r.h)){this.client.drop(l.ref);l=this.layers[side]=null;}
   if(!l){const ref=this.client.image({target:'hud',klass:'overlay',z:12,x:g.x,y:g.y,w:g.w,h:g.h,iw:r.w,ih:r.h,visible:false});if(!ref)return;l=this.layers[side]={ref,x:g.x,y:g.y,dw:g.w,dh:g.h,w:r.w,h:r.h,color:null,visible:false};}
   if(l.color!==color){const cv=draw(r.w,r.h,side,/^red/.test(color)?RED:AMBER,/\/white/.test(color),/\/old$/.test(color));this.client.pixels(l.ref,null,Buffer.from(cv.d.buffer,cv.d.byteOffset,cv.d.byteLength));l.color=color;}
   if(l.x!==g.x||l.y!==g.y||l.dw!==g.w||l.dh!==g.h){this.client.set(l.ref,{x:g.x,y:g.y,w:g.w,h:g.h});l.x=g.x;l.y=g.y;l.dw=g.w;l.dh=g.h;}
   if(!l.visible){this.client.set(l.ref,{visible:true});l.visible=true;}
  });
 }
 hide(side){(side?[side]:['left','right']).forEach(s=>{const l=this.layers[s];if(l&&l.visible){this.client.set(l.ref,{visible:false});l.visible=false;}});}
 close(){['left','right'].forEach(s=>{if(this.layers[s])this.client.drop(this.layers[s].ref);this.layers[s]=null;});}
}
module.exports={BlindSpotOverlay,rect,draw,paint,AMBER,RED,OURS};
