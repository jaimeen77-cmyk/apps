'use strict';
const {Canvas}=require('./kit/canvas');
// HUD lane guidance in the style of stock lane boards: fixed-size lanes with
// dashed dividers, solid outer edges and arrows with filled heads. drawSized() paints directly at the HUD
// pixel size so the image is not resampled (resampling broke thin strokes).
// (1.7.54, the user, from a photo of the HUD and then a sheet of lane arrows) short, thick arrows, all of one height and
// thickness, lit or not; a lane with several directions is ONE stem that branches, the directions to take lit over the
// grey rest; wider lanes with clearer lines. 3D, Basic and Glow are the same shapes, painted differently.
// Every arrow is a distance field (lines, arcs, one polygon for the head): smooth edges, no seams where parts meet, and
// the bevel and the glow come from the same distance.
const W=240,H=72,CELL=40,AH=40,TOP=16,BOTTOM=TOP+AH,EDGE=2,SW=6.6,PAD=1.8,MAX=8;
const DIM=[122,132,143],LINE='#a3aebb';
const D2R=Math.PI/180;
const dir=a=>[Math.sin(a*D2R),-Math.cos(a*D2R)];        // heading, degrees clockwise from up
const side=d=>/LEFT/.test(d)?-1:/RIGHT/.test(d)?1:0;
const kind=d=>d==='STRAIGHT_ON'?'S':d==='LEFT'||d==='RIGHT'?'T':/^SLIGHT_/.test(d)?'L':/^HARD_/.test(d)?'H':/^UTURN_/.test(d)?'U':'';
// One direction's arrow in a lane with the directions `all`: the stem at x=0 from y=0 (the lane's foot) up to y=-AH.
// The directions of one lane leave the stem at different heights: straight on, slight, 90 degrees, sharp / U-turn.
function glyph(d,all){
 const k=kind(d),s=side(d),others=all.filter(x=>x!==d),has=(c,same)=>others.some(x=>kind(x)===c&&(!same||side(x)===s)),parts=[];
 let x=0,y=0,a=0;
 const go=len=>{const v=dir(a),b=[x+v[0]*len,y+v[1]*len];parts.push({t:'line',a:[x,y],b,foot:!parts.length});x=b[0];y=b[1];};
 const turn=(deg,r)=>{const q=deg<0?-1:1,v=dir(a+q*90),c=[x+v[0]*r,y+v[1]*r];parts.push({t:'arc',c,r,mid:a-q*90+deg/2,half:Math.abs(deg)/2});a+=deg;const e=dir(a-q*90);x=c[0]+e[0]*r;y=c[1]+e[1]*r;};
 // the head: its back edges sweep back a little
 const head=(w,l)=>{const v=dir(a),n=[-v[1],v[0]],at=(f,g)=>[x+v[0]*f+n[0]*g,y+v[1]*f+n[1]*g];parts.push({t:'poly',p:[at(l,0),at(-1.4,w/2),at(-0.3,SW/2),at(-0.3,-SW/2),at(-1.4,-w/2)]});};
 if(!k)return null;
 if(k==='S'){go(AH-11.6);head(18.6,11.6);}
 else if(k==='L'){                                      // the tip at the top, or below a straight arrow's head
  const top=has('S')?AH*0.8:AH,l=10.8,r=8,after=has('S')?4.6:3;
  go(top-(r+after+l)*Math.SQRT1_2);turn(s*45,r);go(after);head(17,l);
 }else if(k==='T'){                                     // the centre line of its branch, from the foot
  const under=has('S')||has('L',true),u=has('U',true)||has('H',true),both=has('T'),yc=under?AH*(u?0.66:0.47):AH-9.2,r=6;
  const reach=(under||both?22.6:26)-(both?6.4:0),l=11;
  go(yc-r);turn(s*90,r);go(Math.max(0.2,reach-r-l));head(under&&u?15.6:18,l);
 }else{                                                 // U-turn, sharp turn
  const up=has('T',true)||has('L',true),st=has('S'),low=up&&st?AH*0.46:up?AH*0.51:st||others.length?AH*0.6:AH,alone=low===AH,r=alone?8.9:7.4;
  go(low-SW/2-r);
  if(k==='U'){turn(s*180,r);if(alone)go(6);else if(low>AH*0.55)go(1.6);head(alone?18:15,alone?11.4:Math.min(10.4,low-SW/2-r-0.6));}
  else{turn(s*135,r);go(alone?4:1.5);head(alone?17:15,10);}
 }
 return parts;
}
// How far a point is from a part's edge (negative inside).
function distance(p,x,y){
 if(p.t==='line'){                                      // a flat-ended bar (inside, only the lane's foot is an edge: the other ends go on)
  const dx=p.b[0]-p.a[0],dy=p.b[1]-p.a[1],len=Math.hypot(dx,dy)||1e-6,ux=dx/len,uy=dy/len,rx=x-p.a[0],ry=y-p.a[1],at=rx*ux+ry*uy,along=Math.abs(at-len/2)-len/2,across=Math.abs(rx*uy-ry*ux)-SW/2;
  return along>0?(across>0?Math.hypot(along,across):along):p.foot?Math.max(-at,across):across;
 }
 if(p.t==='arc'){
  const rx=x-p.c[0],ry=y-p.c[1],ang=((Math.atan2(rx,-ry)/D2R-p.mid)%360+540)%360-180,ring=Math.abs(Math.hypot(rx,ry)-p.r)-SW/2;
  if(Math.abs(ang)<=p.half)return ring;
  let m=Infinity;for(const e of [-1,1]){const v=dir(p.mid+e*p.half),t=Math.max(p.r-SW/2,Math.min(p.r+SW/2,rx*v[0]+ry*v[1]));m=Math.min(m,Math.hypot(rx-v[0]*t,ry-v[1]*t));}
  return m;
 }
 let best=Infinity,inside=false;const q=p.p;
 for(let i=0,j=q.length-1;i<q.length;j=i++){
  const ex=q[j][0]-q[i][0],ey=q[j][1]-q[i][1],wx=x-q[i][0],wy=y-q[i][1],t=Math.max(0,Math.min(1,(wx*ex+wy*ey)/(ex*ex+ey*ey)));
  if(i!==3)best=Math.min(best,Math.hypot(wx-ex*t,wy-ey*t));   // (3: where the head sits on the bar, not an edge)
  if((q[i][1]>y)!==(q[j][1]>y)&&x<(q[j][0]-q[i][0])*(y-q[i][1])/(q[j][1]-q[i][1])+q[i][0])inside=!inside;
 }
 return inside?-best:best;
}
const nearest=(parts,x,y)=>{let m=Infinity;for(const p of parts)m=Math.min(m,distance(p,x,y));return m;};
function bounds(parts){
 let x0=Infinity,x1=-Infinity;const add=(x,pad)=>{x0=Math.min(x0,x-pad);x1=Math.max(x1,x+pad);};
 parts.forEach(p=>{
  if(p.t==='line')[p.a,p.b].forEach(q=>add(q[0],Math.abs(p.a[0]-p.b[0])<0.01?SW/2:0));
  else if(p.t==='poly')p.p.forEach(q=>add(q[0],0));
  else for(let i=-1;i<=1.001;i+=0.1)add(p.c[0]+dir(p.mid+i*p.half)[0]*(p.r+SW/2),0);
 });return [x0,x1];
}
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),WHITE=[255,255,255],BLACK=[0,0,0],clamp=v=>v<0?0:v>1?1:v;
// Paint one group of parts. look: 'flat', '3d' (light from the top left, a bevel along the edge) or 'glow' (a white
// middle, the colour at the edge and around it; the arrow itself stays as thick as the others).
function paint(cv,parts,ox,oy,k,rgb,look){
 const reach=look==='glow'?4.5:look==='3d+'?2.6:0,b=bounds(parts),pad=reach*k+1,d=cv.d,bev=1.7;
 const X0=Math.max(0,Math.floor(ox+b[0]*k-pad)),X1=Math.min(cv.w-1,Math.ceil(ox+b[1]*k+pad)),Y0=Math.max(0,Math.floor(oy-AH*k-pad)),Y1=Math.min(cv.h-1,Math.ceil(oy+pad));
 for(let py=Y0;py<=Y1;py++)for(let px=X0;px<=X1;px++){
  const x=(px+0.5-ox)/k,y=(py+0.5-oy)/k,m=nearest(parts,x,y);if(m>reach+1/k)continue;
  let cover=clamp(0.5-m*k),c=rgb;
  if(look==='glow')c=mix(rgb,WHITE,clamp((-m-0.5)/1.3));
  else if(look!=='flat'){
   const h=clamp(-y/AH);c=h>0.5?mix(rgb,WHITE,(h-0.5)*0.9):mix(rgb,BLACK,(0.5-h)*0.62);
   if(m>-bev){const e=0.35,gx=nearest(parts,x+e,y)-m,gy=nearest(parts,x,y+e)-m,g=Math.hypot(gx,gy)||1,lit=(-gx*0.5-gy*0.87)/g,f=clamp((m+bev)/bev);c=lit>0?mix(c,WHITE,lit*f*0.7):mix(c,BLACK,-lit*f*0.55);}
  }
  if(reach&&cover<1){const halo=clamp(1-Math.max(0,m)/reach),g=halo*halo*(look==='glow'?0.6:0.38),a=cover+g*(1-cover);if(a>0)c=mix(rgb,c,cover/a);cover=a;}
  if(cover<=0.004)continue;
  const i=(py*cv.w+px)*4,under=d[i+3]/255*(1-cover),a=cover+under;
  for(let j=0;j<3;j++)d[i+j]=Math.round((c[j]*cover+d[i+j]*under)/a);
  d[i+3]=Math.round(a*255);
 }
}
function drawSized(state,w,h){
 const s=(w||W)/W,cv=new Canvas(Math.max(1,Math.round(w||W)),Math.max(1,Math.round(h||H*s)));cv.clear([0,0,0,0]);
 if(!state||!state.visible||!Array.isArray(state.lanes)||!state.lanes.length)return cv;
 const lanes=state.lanes.slice(0,MAX),n=lanes.length,cell=Math.min(CELL,(W-4)/n),left=(W-cell*n)/2,y0=TOP-EDGE,y1=BOTTOM+EDGE;
 const selected=require('./display-config').NAV_COLORS[state.color]||(state.color==='gray'?'#f2f4f8':'#29c5ff');
 const hex=/^#([0-9a-f]{6})$/i.exec(selected),v=hex?parseInt(hex[1],16):0x29c5ff,RGB=[v>>16&255,v>>8&255,v&255];
 const style=state.arrowStyle==='drawn'?['flat','flat']:state.arrowStyle==='glow'?['flat','glow']:['3d','3d+'];
 const vline=(x,a,b,width)=>{const w=Math.max(1,Math.round(width*s));cv.fillRect(Math.round(x*s-w/2),Math.round(a*s),w,Math.max(1,Math.round((b-a)*s)),LINE);};
 // Solid outer edges, dashed lane dividers.
 vline(left,y0,y1,2.4);vline(left+cell*n,y0,y1,2.4);
 for(let i=1;i<n;i++)for(let j=0;j<4;j++)vline(left+cell*i,y0+j*12.4,y0+j*12.4+6.8,2);
 const drawn=lanes.map(lane=>{
  const all=lane.directions.concat(lane.other),of=list=>[].concat(...list.map(d=>glyph(d,all)||[])),lit=lane.highlighted?of(lane.directions):[],dim=of(lane.highlighted?lane.other:all),both=lit.concat(dim);
  return both.length?{lit,dim,b:bounds(both)}:null;
 });
 // One scale for the whole board, so that no lane's arrow is lower or thinner than another's.
 const k=drawn.reduce((m,e)=>e?Math.min(m,(cell-2*PAD)/(e.b[1]-e.b[0])):m,1);
 lanes.forEach((lane,i)=>{
  const cx=left+cell*(i+0.5),e=drawn[i];
  // (1.7.17, the user, from a mock-up) the preferred lane among several to take: a tile in the arrow's colour behind it
  if(lane.best&&lane.highlighted)cv.roundRect(Math.round((cx-cell/2+2.2)*s),Math.round(y0*s),Math.round((cell-4.4)*s),Math.round((y1-y0)*s),Math.round(3*s),RGB.concat([88]));
  if(e){const ox=(cx-(e.b[0]+e.b[1])/2*k)*s,oy=((TOP+BOTTOM+AH*k)/2)*s;if(e.dim.length)paint(cv,e.dim,ox,oy,k*s,DIM,style[0]);if(e.lit.length)paint(cv,e.lit,ox,oy,k*s,RGB,style[1]);}
  if(lane.blocked){const r=6,y=(TOP+BOTTOM)/2;for(const q of [-1,1])cv.line((cx-r)*s,(y-r*q)*s,(cx+r)*s,(y+r*q)*s,3.4*s,'#5d6670');}
 });
 return cv;
}
function draw(state){return drawSized(state,W,H);}
module.exports={W,H,draw,drawSized};
