'use strict';
// Vehicle alerts on the HUD (1.3.99, the user's choice of the new design): one badge, the most important alert only.
//   speed camera (the car navigation's own event, else the public list: speed-cams.js), its section, a children's or
//   elderly zone camera > a children's zone from the navigation or a children sign > speeding against a recognised sign.
// The badge: the speed limit sign on the left; on the right what it is, how far (or the section's average
// speed). Cyan while within the limit, amber edge in a children's or elderly zone, red over the limit (a section: its
// average). Drawn in a 230 x 76 design (1.4.17; 140 x 62 before; its look: 1.7.56), at the final size (Position / size, 460 x 150 at 100 %).
const {Canvas,ScaledCanvas}=require('./kit/canvas');
const {tr}=require('./strings');
require('./crisp-text');
// (1.7.42, 1.7.56, the user: the camera's letters bolder, bolder still) every letter in the black face (more-glyphs.js), drawn
// once since 1.7.100 (four times a little apart before, which filled the letters up); the title white
const BOLD={font:'bold',literal:true,heavy:true},spaced=size=>Object.assign({spacing:size*0.045},BOLD);
const strong=(cv,t,x,y,size,col)=>{if(require('./more-glyphs').black()){cv.text(t,x,y,size,col,spaced(size));return;}const d=size*0.042,e=size*0.015,o=spaced(size);[[-d,-e],[d,-e],[-d,e],[d,e]].forEach(q=>cv.text(t,x+q[0],y+q[1],size,col,o));};
// (1.4.17, the user: the title and the speed now too small) a wider badge, its three lines nearly one size
const W=460,H=150,BW=230,BH=76,SLOT=W;
const CYAN=[62,200,245],AMBER=[255,154,31],RED=[255,52,58];
const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
const dist=m=>m>=1000?(Math.round(m/100)/10)+' km':(m>=100?Math.round(m/50)*50:Math.max(0,Math.round(m/10)*10))+' m';
/** The one thing to show, or null: {kind, limit, title, main, sub, colour, over, bar} */
function pick(v){
 if(!v)return null;
 const speed=typeof v.speed==='number'?Math.round(v.speed):null;   // (1.7.63, the user) the speed now is no longer a line of it, only what turns it red
 const c=v.camera,s=v.school;
 if(c){
  const limit=c.limit||null;
  if(c.section&&c.inside){
   const avg=typeof c.avg==='number'?c.avg:null,over=limit!==null&&avg!==null&&avg>limit;
   return {kind:'section',limit,title:tr('Section camera')+(typeof c.remain==='number'?' · '+dist(c.remain)+' '+tr('to go'):''),main:avg!==null?tr('Average')+' '+avg:tr('In the section'),sub:'',over,zone:null,bar:null,icon:'camera'};
  }
  const over=limit!==null&&speed!==null&&speed>limit,m=typeof c.m==='number'?c.m:null;
  const title=c.zone==='child'?tr('School zone'):c.zone==='elder'?tr('Elderly zone'):tr(c.section?'Section camera':c.signal?'Signal/speed camera':'Speed camera');
  return {kind:'camera',limit,title:over?title+' · '+tr('Slow down'):title,main:m!==null?dist(m):c.text||'',sub:'',over,zone:c.zone||null,bar:m!==null?Math.max(0,Math.min(1,1-m/(c.from||500))):null,icon:c.signal?'both':'camera'};
 }
 if(s){
  const limit=s.limit||30,over=speed!==null&&speed>limit;
  return {kind:'school',limit,title:tr('School zone'),main:s.sign?tr('Sign detected'):s.inside?tr('In the zone'):typeof s.m==='number'?dist(s.m):s.text||'',sub:'',over,zone:'child',bar:null};
 }
 if(v.speeding){const limit=v.speeding.limit||null;return {kind:'speeding',limit,title:tr('Speeding'),main:speed!==null?speed+' km/h':tr('Over limit'),sub:tr('Over limit'),over:true,zone:null,bar:null};}
 return null;
}
// ---- (1.7.56, the user, from the Figma drawings) the badge in relief: the sign, the camera and the traffic light lit from the
// upper left, the way left as a row of 14 lights. What it says and its box (badge-box.js) are as before.
const X=76,ROOM=147,SEGS=14,mix=(a,b,t)=>[0,1,2].map(i=>Math.round(a[i]+(b[i]-a[i])*t)),rgb=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16));
/** What shape(cv) draws, filled from the colour at the top (y0) to the one at the bottom (y1). */
function shade(cv,x0,y0,x1,y1,top,bottom,shape){
 const c=cv.canvas,k=cv.k,t=cv.scratch||(cv.scratch=new ScaledCanvas(cv.w,cv.h,k)),d=t.canvas.d,A=rgb(top),B=rgb(bottom);shape(t);
 const xa=Math.max(0,Math.floor(x0*k)-1),xb=Math.min(c.w,Math.ceil(x1*k)+1),ya=Math.max(0,Math.floor(y0*k)-1),yb=Math.min(c.h,Math.ceil(y1*k)+1);
 for(let y=ya;y<yb;y++){const col=mix(A,B,Math.max(0,Math.min(1,((y+0.5)/k-y0)/(y1-y0)))).concat([255]);
  for(let x=xa,i=(y*c.w+xa)*4+3;x<xb;x++,i+=4)if(d[i]){c._blend(x,y,col,d[i]/255);d[i]=0;}}
}
const INK=[0,0,0,255],solid=h=>rgb(h).concat([255]),disc=(cv,x,y,r,top,bottom)=>shade(cv,x-r,y-r,x+r,y+r,top,bottom,t=>t.circle(x,y,r,INK));
function sign(cv,x,y,r,limit){
 cv.circle(x,y+2.5,r,[0,0,0,140]);cv.circle(x,y+1.5,r,solid('#6f7b88'));disc(cv,x,y,r,'#ffffff','#a9b4c0');disc(cv,x,y,r*0.9,'#ff5b60','#b70c17');
 cv.circle(x,y,r*0.66,solid('#8f0a12'));disc(cv,x,y+0.5,r*0.64,'#ffffff','#dde4eb');
 const arc=[];for(let i=0;i<=14;i++){const a=(188.5+i*(103.3/14))*Math.PI/180;arc.push([x+Math.cos(a)*r*0.81,y+Math.sin(a)*r*0.81]);}cv.stroke(arc,2,[255,255,255,140]);
 const big=limit>=100;cv.text(limit?String(limit):'!',x,y+r*(big?0.26:0.33),r*(big?0.72:0.92),'#10151b',{font:'bold',align:'center',literal:true});
}
// The enforcement camera, seen from its front left: 95 x 76 drawn at k
function cameraIcon(cv,x,y,k){
 const P=p=>p.map(q=>[x+q[0]*k,y+q[1]*k]),poly=(p,top,bottom)=>{const ys=p.map(q=>q[1]),xs=p.map(q=>q[0]);shade(cv,x+Math.min.apply(null,xs)*k,y+Math.min.apply(null,ys)*k,x+Math.max.apply(null,xs)*k,y+Math.max.apply(null,ys)*k,top,bottom,t=>t.fillPolys([P(p)],INK));};
 poly([[52,50],[64,50],[64,70],[52,70]],'#8593a3','#3d4856');poly([[38,68],[78,68],[83,76],[33,76]],'#8593a3','#3d4856');   // its mount
 poly([[36,16],[88,8],[88,42],[36,56]],'#8d9bab','#5b6878');   // the side and the front of the housing
 shade(cv,x+4*k,y+14*k,x+40*k,y+56*k,'#ffffff','#b3bfcc',t=>t.roundRect(x+4*k,y+14*k,36*k,42*k,8*k,INK));
 poly([[0,14],[1.75,9.25],[7,7],[58,0],[92,0],[94.2,0.8],[95,3],[95,9],[44,17],[3,17],[0.8,16.2]],'#c9d4e0','#7f8d9e');cv.stroke(P([[3,13.5],[43,13.5],[94,5.5]]),1.6*k,[255,255,255,153]);   // the hood
 const at=(a,b,r,c)=>cv.circle(x+a*k,y+b*k,r*k,c);at(22,36,15.5,solid('#19222d'));disc(cv,x+22*k,y+36*k,11*k,'#6fc3ff','#0c3f78');at(22,36,4.5,solid('#06213f'));at(17.5,31,3.2,[255,255,255,255]);at(64,30,3.6,solid('#ff343a'));
}
function lightIcon(cv,x,y,k){   // 31 x 71
 cv.roundRect(x+5*k,y+3*k,26*k,68*k,8*k,solid('#4a5663'));shade(cv,x,y,x+27*k,y+70*k,'#c9d4e0','#7f8d9e',t=>t.roundRect(x,y,27*k,70*k,8*k,INK));cv.roundRect(x+2.5*k,y+2.5*k,22*k,65*k,6*k,solid('#141a21'));
 [['#ff4a4e',14.5],['#ffc23a',35],['#43e07a',55.5]].forEach(l=>{cv.circle(x+13.5*k,y+l[1]*k,8*k,solid(l[0]));cv.circle(x+11*k,y+(l[1]-2.6)*k,2.2*k,[255,255,255,191]);});
}
/** How many of the lights are lit. */
const lights=p=>p.bar>0?Math.max(1,Math.round(p.bar*SEGS)):0;
/** The parts that stay while the way left and the speed change, kept for the last few: the box, the sign and the pictures. */
const kept=new Map();
function ground(p,col,k){
 const box=require('./badge-box').on('car'),id=[k,box,hex(col),p.limit,p.icon].join();let cv=kept.get(id);if(cv)return cv;
 cv=new ScaledCanvas(BW,BH,k);cv.clear([0,0,0,0]);
 if(box){shade(cv,1,1,BW-1,BH-1,p.over?'#5a0f15':'#1c2735',p.over?'#1c0407':'#070b11',t=>t.roundRect(1,1,BW-2,BH-2,10,INK));
  cv.strokeRoundRect(1,1,BW-2,BH-2,10,1.5,col.concat([255]));cv.strokeRoundRect(2.75,2.75,BW-5.5,BH-5.5,8.5,0.75,[255,255,255,36]);}
 else cv.roundRect(1,1,BW-2,BH-2,10,[0,0,0,255]);   // (1.6.11) no box: black, see-through on the HUD (the words drawn over it, not over nothing)
 sign(cv,38.5,37,30,p.limit);
 if(p.icon==='both'){cameraIcon(cv,164,27,0.4);lightIcon(cv,207,26,0.47);}else if(p.icon)cameraIcon(cv,174,26,0.46);
 cv.scratch=null;if(kept.size>=4)kept.delete(kept.keys().next().value);kept.set(id,cv);return cv;
}
// A line whose figures are the full size and its words small times that no wider than max;
// words: the size of a line without figures
function line(cv,t,x,y,size,small,max,col,words){
 const parts=t.split(/(\d[\d.]*)/).filter(s=>s),of=s=>/^\d/.test(s)||parts.length<2?1:small,wide=z=>parts.reduce((n,s)=>n+cv.textWidth(s,z*of(s),spaced(z*of(s))),0);
 if(words&&!/\d/.test(t))size=words;
 while(size>5&&wide(size)>max)size-=0.5;
 parts.forEach(s=>{strong(cv,s,x,y,size*of(s),col);x+=cv.textWidth(s,size*of(s),spaced(size*of(s)));});
}
// (1.7.63, the user) two lines, larger: [the title's size and baseline, the main line's size, its size of words alone, baseline].
// Speeding keeps its third line, 'Over limit'.
const TWO=[17,23,32,24,55],THREE=[14.5,20.5,24,19,43.5],rows=p=>p.sub?THREE:TWO;
// (1.7.11, the user) faint (the Position / size preview): 'Slow down' after the title, faintly, as over the limit
function badge(cv,p,faint){
 const col=p.over?RED:p.zone?AMBER:CYAN,R=rows(p);cv.canvas.d.set(ground(p,col,cv.k).canvas.d);
 const more=faint&&!p.over?' · '+tr('Slow down'):'';let size=R[0];while(size>5&&cv.textWidth(p.title+more,size,spaced(size))>ROOM)size-=0.5;strong(cv,p.title,X,R[1],size,p.zone&&!p.over?hex(AMBER):'#ffffff');
 if(more)cv.text(more,X+cv.textWidth(p.title,size,spaced(size)),R[1],size,RED.concat([Math.round(255*require('./faint').ALPHA)]),spaced(size));
 const lower=p.icon==='both'?84:p.icon?94:ROOM;
 line(cv,p.main,X,R[4],R[2],0.66,lower,p.over?'#ff5055':'#ffffff',R[3]);
 if(p.sub)line(cv,p.sub,X,60.5,15.5,0.86,lower,p.over?'#ff7478':hex(col));
 if(p.bar!==null&&p.bar!==undefined){const lit=lights(p);for(let i=0;i<SEGS;i++)cv.roundRect(X+i*10.5,65.5,8.5,3.5,1.25,i<lit?col.concat([255]):solid('#38424e'));}
}
function paint(cv,v,k,ox,oy){
 const p=pick(v);if(!p)return cv;
 const s=new ScaledCanvas(BW,BH,k);badge(s,p,v.faint);const im=s.canvas;cv.drawImage(im.d,im.w,im.h,Math.round(ox),Math.round(oy),im.w,im.h);
 return cv;
}
const K=Math.min(W/BW,H/BH);
function draw(v){const cv=new Canvas(W,H).clear([0,0,0,0]);return paint(cv,v,K,(W-BW*K)/2,(H-BH*K)/2);}
// At w x h (the Position / size scale), anti-aliased at that size rather than resampled.
function drawSized(v,w,h){const k=Math.min(w/BW,h/BH),cv=new Canvas(w,h).clear([0,0,0,0]);return paint(cv,v,k,(w-BW*k)/2,(h-BH*k)/2);}
// (1.7.100) by what is seen: by the metre it was drawn again, and sent, at every step of the way to the camera
function key(v){const p=pick(v);return p?JSON.stringify(p.bar===null||p.bar===undefined?p:Object.assign({},p,{bar:lights(p)}))+(v.faint?'faint':'')+require('./badge-box').key('car'):'';}
module.exports={W,H,SLOT,BW,BH,draw,drawSized,key,pick,dist};
