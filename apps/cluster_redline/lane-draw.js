'use strict';
const {Canvas}=require('./kit/canvas');
// HUD lane guidance in the style of stock lane boards: fixed-size lanes with
// dashed dividers, solid outer edges and arrows with filled heads. Glyphs never
// shrink when more lanes are shown, and drawSized() paints directly at the HUD
// pixel size so the image is not resampled (resampling broke thin strokes).
// Arrows use only straight lines, single-pass arcs and filled triangles; a
// many-segment polyline blends its overlapping joints and looks jagged.
// (1.7.54, the user, from a photo of the HUD) every arrow as high as the straight one and as thick, lit or not; the lanes
// wider (as wide as fits up to 8); the lines between them thicker, brighter and on whole pixels.
const W=240,H=72,CELL=38,BOTTOM=60,TOP=8,SW=5.4,HB=13.5,HL=9.5,PAD=2,MAX=8;
const DIM='#5d6670',OTHER='#3f4750',LINE='#a3aebb';
const RISE=BOTTOM-TOP;
// A lane's highest arrow reaches the top; another direction of the same lane branches lower, so both stay readable.
// Straight on with one turn: two arrows side by side, both full height. A lit turn over a U-turn not to take: the U-turn under it.
const rank=d=>d==='STRAIGHT_ON'?4:/^UTURN_/.test(d)?3:/^HARD_/.test(d)?2:/^SLIGHT_/.test(d)?1:0;
const D2R=Math.PI/180;
const dir=a=>[Math.sin(a*D2R),-Math.cos(a*D2R)];        // heading, degrees clockwise from up
// Arrow geometry in local units: trunk at x=0, lane base at y=BOTTOM.
// paired: this lane also has the U-turn and 90-degree turn to the same side;
// the turn bends lower and the U-turn tail is shorter so both stay readable.
const BESIDE=9.5;
function plan(lane){
 const all=lane.directions.concat(lane.other),side=d=>(d.match(/LEFT|RIGHT/)||[''])[0],turns=all.filter(d=>d!=='STRAIGHT_ON'),beside=all.length===2&&turns.length===1;
 const lit=lane.highlighted?lane.directions:[],over=lit.length===1&&(lit[0]==='LEFT'||lit[0]==='RIGHT')&&all.length===2&&all.includes('UTURN_'+lit[0]),top=Math.max(...all.map(rank));
 const paired=d=>(d==='LEFT'||d==='RIGHT'||/^UTURN_/.test(d))&&all.includes(side(d))&&all.includes('UTURN_'+side(d));
 return {beside,of:d=>({paired:!over&&paired(d),tall:beside||(over?d===lit[0]:rank(d)===top),short:beside||all.includes('LEFT')&&all.includes('RIGHT'),under:over&&d!==lit[0],dx:beside&&d==='STRAIGHT_ON'?(side(turns[0])==='LEFT'?BESIDE:-BESIDE):0})};
}
function glyph(d,o){
 const {paired,tall,short,under,dx}=o;
 const parts=[];let x=dx,y=BOTTOM,heading=0;
 const straight=len=>{const v=dir(heading),nx=x+v[0]*len,ny=y+v[1]*len;parts.push({t:'line',a:[x,y],b:[nx,ny]});x=nx;y=ny;};
 const turn=(deg,r)=>{                                  // deg>0 clockwise, centre-line radius r
  const s=Math.sign(deg),v=dir(heading+s*90),cx=x+v[0]*r,cy=y+v[1]*r,from=heading-s*90,to=from+deg;
  parts.push({t:'arc',c:[cx,cy],r,a0:Math.min(from,to),a1:Math.max(from,to)});
  const p=dir(to);x=cx+p[0]*r;y=cy+p[1]*r;heading+=deg;
 };
 const head=()=>{const v=dir(heading),n=[-v[1],v[0]],tip=[x+v[0]*HL,y+v[1]*HL];parts.push({t:'tri',p:[[x+n[0]*HB/2,y+n[1]*HB/2],[x-n[0]*HB/2,y-n[1]*HB/2],tip]});};
 const s=/LEFT/.test(d)?-1:1;
 if(d==='STRAIGHT_ON'){straight(BOTTOM-TOP-HL);}
 else if(/^SLIGHT_/.test(d)){const up=10*Math.SQRT1_2+(9+HL)*Math.SQRT1_2;straight(tall?RISE-up:20);turn(s*45,10);straight(9);}
 else if(/^HARD_/.test(d)){straight(tall?RISE-6.5-SW/2:22);turn(s*135,6.5);straight(5);}
 else if(/^UTURN_/.test(d)){straight(under?28:tall?RISE-6.5-SW/2:32);turn(s*180,6.5);straight(paired||under?0.5:4);}
 else if(d==='LEFT'||d==='RIGHT'){straight(paired?8:tall?RISE-7-HB/2:22);turn(s*90,7);if(!short)straight(6);}
 else return null;
 head();return parts;
}
function bounds(parts){
 let lo=Infinity,hi=-Infinity;const add=(px,pad)=>{lo=Math.min(lo,px-pad);hi=Math.max(hi,px+pad);};
 parts.forEach(p=>{
  if(p.t==='line'){add(p.a[0],SW/2);add(p.b[0],SW/2);}
  else if(p.t==='tri')p.p.forEach(q=>add(q[0],0.5));
  else for(let a=p.a0;a<=p.a1;a+=5)add(p.c[0]+Math.sin(a*D2R)*p.r,SW/2);
 });return [lo,hi];
}
function paint(cv,parts,map,k,width,color){
 parts.forEach(p=>{
  if(p.t==='line'){const a=map(p.a),b=map(p.b);cv.line(a[0],a[1],b[0],b[1],width*k,color);}
  else if(p.t==='tri')cv.triangle(p.p.map(map),color);
  else{const c=map(p.c),r=p.r*k,hw=width*k/2;
   // Split arcs that cross 12 o'clock so a0<a1 stays within one turn.
   const spans=p.a0<0?[[p.a0+360,360],[0,p.a1]]:p.a1>360?[[p.a0,360],[0,p.a1-360]]:[[p.a0,p.a1]];
   spans.forEach(s=>{if(s[1]>s[0])cv.arc(c[0],c[1],r-hw,r+hw,s[0],s[1],color);});}
 });
}
// The lane arrows as pictures (1.3.81, tools/hud-art/nav lg-*): each direction's icon (a right one mirrored from the
// left), bottom-centred in the lane; the lane's other directions dimmer; true when every direction had one.
const LG={STRAIGHT_ON:['lg-straight',false],SLIGHT_LEFT:['lg-slight-left',false],SLIGHT_RIGHT:['lg-slight-right',false],LEFT:['lg-left',false],RIGHT:['lg-left',true],
 HARD_LEFT:['lg-left',false],HARD_RIGHT:['lg-left',true],UTURN_LEFT:['lg-uturn-left',false],UTURN_RIGHT:['lg-uturn-left',true]};
const BLUE=['#29c5ff','#37c6ff'],BLUE_3D='#43e0ff';   // BLUE_3D: a drawn arrow beside the lit pictures, in their blue
// The 3D picture at its own size, its stem made longer to h (a row of the stem repeated).
function stretched(A,name,w,h0,h,o){
 const iw=Math.max(1,Math.round(w)),a=Math.max(1,Math.round(h0)),b=Math.max(a,Math.round(h)),src=new Canvas(iw,a);src.clear([0,0,0,0]);A.paint(src,name,0,0,iw,a,o);
 if(a===b)return src;
 const out=new Canvas(iw,b),cut=Math.round(a*0.74),row=iw*4;
 for(let y=0;y<b;y++){const from=y<cut?y:y<cut+b-a?cut:y-(b-a);out.d.set(src.d.subarray(from*row,(from+1)*row),y*row);}
 return out;
}
function laneIcons(cv,s,cx,lane,selected,cell){
 const A=require('./hud-art'),set=String(selected).toLowerCase()===require('./display-config').NAV_COLORS.lime?'neon':'nav',all=lane.other.map(d=>[d,'other']).concat(lane.directions.map(d=>[d,lane.highlighted?'on':'dim']));
 // (1.6.21, the user: "the 3D left turn is joined with the U-turn") the sheet's U-turn picture is a U-turn and a left
 // turn together: a lane with a U-turn is drawn as one stem that splits (the drawn arrows), the other lanes stay 3D
 // (1.7.54) so is one with straight on and a turn: the two pictures side by side are wider than a lane
 if(plan(lane).beside||all.some(([d])=>/^UTURN_/.test(d)))return false;
 if(!all.length||!all.every(([d])=>LG[d]&&A.size(set+'/'+LG[d][0])))return false;
 const top=Math.max(...all.map(([d])=>rank(d)));
 const tint=set==='neon'||BLUE.indexOf(String(selected).toLowerCase())>=0?null:selected;
 all.sort((p,q)=>(p[1]==='on')-(q[1]==='on')).forEach(([d,kind])=>{
  const [base,flip]=LG[d],g=A.size(set+'/'+base),k=Math.min((cell-3)/g.w,RISE/A.size(set+'/lg-straight').h),grow=rank(d)===top?Math.max(0,RISE-g.h*k):0;
  let name=set+'/'+base,w=g.w*k,h=g.h*k,y=BOTTOM-h,x=cx-w/2;
  if(kind==='on'){const on=A.size(name+'-on');if(on){name+='-on';const pad=8,kk=k;w=on.w*kk;h=on.h*kk;x=cx-w/2;y=BOTTOM-h+pad*kk;}}
  const o={flip,tint:kind==='on'?tint:null,alpha:kind==='other'?0.4:kind==='dim'?0.85:1};
  if(grow)cv.blit(stretched(A,name,w*s,h*s,(h+grow)*s,o),Math.round(x*s),Math.round((y-grow)*s));else A.paint(cv,name,x*s,y*s,w*s,h*s,o);
 });
 return true;
}
// (mock) the Glow style: the lit lane's arrows white with a glow in the colour, its other directions very faint
function paintGlow(cv,parts,map,k,rgb){
 [[3.6,rgb.concat([45])],[1.8,rgb.concat([95])],[0,rgb.concat([255])],[-2.2,[255,255,255,255]]].forEach(([ex,c])=>parts.forEach(p=>{
  if(p.t==='tri'){const m=[0,1].map(i=>(p.p[0][i]+p.p[1][i]+p.p[2][i])/3),f=ex<0?0.72:1;cv.triangle(p.p.map(q=>map(q.map((v,i)=>m[i]+(v-m[i])*f))),c);if(ex>0){const q=p.p.map(map);for(let i=0;i<3;i++){const a=q[i],b=q[(i+1)%3];cv.line(a[0],a[1],b[0],b[1],ex*k,c);}}}
  else paint(cv,[p],map,k,SW+ex,c);}));
}
function drawSized(state,w,h){
 const s=(w||W)/W,cv=new Canvas(Math.max(1,Math.round(w||W)),Math.max(1,Math.round(h||H*s)));cv.clear([0,0,0,0]);
 if(!state||!state.visible||!Array.isArray(state.lanes)||!state.lanes.length)return cv;
 const lanes=state.lanes.slice(0,MAX),n=lanes.length,cell=Math.min(CELL,(W-4)/n),left=(W-cell*n)/2;
 const selected=require('./display-config').NAV_COLORS[state.color]||(state.color==='gray'?'#f2f4f8':'#29c5ff');
 const pictures=state.arrowStyle!=='drawn'&&state.arrowStyle!=='glow';
 const vline=(x,y0,y1,width)=>{const w=Math.max(1,Math.round(width*s));cv.fillRect(Math.round(x*s-w/2),Math.round(y0*s),w,Math.max(1,Math.round((y1-y0)*s)),LINE);};
 // Solid outer edges, dashed lane dividers.
 vline(left,TOP,BOTTOM,2.6);vline(left+cell*n,TOP,BOTTOM,2.6);
 for(let i=1;i<n;i++)for(let y=TOP;y<BOTTOM;y+=11)vline(left+cell*i,y,Math.min(BOTTOM,y+7),2.4);
 lanes.forEach((lane,i)=>{
  const cx=left+cell*(i+0.5),on=lane.highlighted;
  // (1.7.17, the user, from a mock-up) the preferred lane among several to take: a tile in the arrow's colour behind it
  if(lane.best&&on){const n=parseInt(selected.slice(1),16),x0=Math.round((left+cell*i+2.4)*s),y0=Math.round((TOP-2)*s);cv.roundRect(x0,y0,Math.round((cell-4.8)*s),Math.round((BOTTOM-TOP+4)*s),Math.round(4*s),[n>>16&255,n>>8&255,n&255,88]);}
  const glowOn=state.arrowStyle==='glow',m=/^#([0-9a-f]{6})$/i.exec(selected),RGB=m?[parseInt(m[1],16)>>16&255,parseInt(m[1],16)>>8&255,parseInt(m[1],16)&255]:[180,255,42];
  const list=lane.other.map(d=>({d,color:glowOn&&on?[44,50,58,255]:OTHER})).concat(lane.directions.map(d=>({d,color:on?(pictures&&BLUE.includes(selected)?BLUE_3D:selected):DIM,lit:glowOn&&on})));
  const how=plan(lane);
  // (1.3.81) the arrows from the user's icon sheet: grey, the selected lane's lit (in its colour); drawn ones otherwise
  if(pictures&&laneIcons(cv,s,cx,lane,selected,cell))list.length=0;
  const shapes=list.map(e=>Object.assign(e,{parts:glyph(e.d,how.of(e.d))})).filter(e=>e.parts);
  if(shapes.length){
   // One transform per lane: centre the combined glyph; shrink only a lane whose
   // combined directions are wider than its cell, never because of the lane count.
   let lo=0,hi=0;shapes.forEach(e=>{const b=bounds(e.parts);lo=Math.min(lo,b[0]);hi=Math.max(hi,b[1]);});
   const k=Math.min(1,(cell-2*PAD)/(hi-lo)),x0=cx-(lo+hi)/2*k;
   const map=p=>[(x0+p[0]*k)*s,(BOTTOM+(p[1]-BOTTOM)*k)*s];
   shapes.forEach(e=>e.lit?paintGlow(cv,e.parts,map,k*s,RGB):paint(cv,e.parts,map,k*s,SW,e.color));
  }
  if(lane.blocked){const r=6,y=(TOP+BOTTOM)/2;cv.line((cx-r)*s,(y-r)*s,(cx+r)*s,(y+r)*s,3.4*s,DIM);cv.line((cx+r)*s,(y-r)*s,(cx-r)*s,(y+r)*s,3.4*s,DIM);}
 });
 return cv;
}
function draw(state){return drawSized(state,W,H);}
module.exports={W,H,draw,drawSized};
