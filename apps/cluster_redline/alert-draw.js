'use strict';
// Vehicle alerts on the HUD (1.3.99, the user's choice of the new design): one badge, the most important alert only.
//   speed camera (the car navigation's own event, else the public list: speed-cams.js), its section, a children's or
//   elderly zone camera > a children's zone from the navigation or a children sign > speeding against a recognised sign.
// The badge: the speed limit sign on the left; on the right what it is, how far (or the section's average speed), and the
// speed now. Cyan while within the limit, amber edge in a children's or elderly zone, red over the limit (a section: its
// average). Drawn in a 230 x 76 design (1.4.17; 140 x 62 before), at the final size (Position / size, 460 x 150 at 100 %).
const {Canvas,ScaledCanvas}=require('./kit/canvas');
const {tr}=require('./strings');
require('./crisp-text');
// (1.7.42, the user: the camera's letters bolder) Hangul in the true bold face (more-glyphs.js), every letter drawn twice a
// little apart, the title white
const BOLD={font:'bold',literal:true,heavy:true};
const strong=(cv,t,x,y,size,col)=>{const d=size*0.06;cv.text(t,x-d/2,y,size,col,BOLD);cv.text(t,x+d/2,y,size,col,BOLD);};
// (1.4.17, the user: the title and the speed now too small) a wider badge, its three lines nearly one size
const W=460,H=150,BW=230,BH=76,SLOT=W;
const CYAN=[62,200,245],AMBER=[255,154,31],RED=[255,52,58];
const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
const dist=m=>m>=1000?(Math.round(m/100)/10)+' km':(m>=100?Math.round(m/50)*50:Math.max(0,Math.round(m/10)*10))+' m';
/** The one thing to show, or null: {kind, limit, title, main, sub, colour, over, bar} */
function pick(v){
 if(!v)return null;
 const speed=typeof v.speed==='number'?Math.round(v.speed):null,now=speed!==null?tr('Now')+' '+speed+' km/h':'';
 const c=v.camera,s=v.school;
 if(c){
  const limit=c.limit||null;
  if(c.section&&c.inside){
   const avg=typeof c.avg==='number'?c.avg:null,over=limit!==null&&avg!==null&&avg>limit;
   return {kind:'section',limit,title:tr('Section camera')+(typeof c.remain==='number'?' · '+tr('left')+' '+dist(c.remain):''),main:avg!==null?tr('Average')+' '+avg:tr('In the section'),sub:now,over,zone:null,bar:null,icon:'camera'};
  }
  const over=limit!==null&&speed!==null&&speed>limit,m=typeof c.m==='number'?c.m:null;
  const title=c.zone==='child'?tr('School zone'):c.zone==='elder'?tr('Elderly zone'):tr(c.section?'Section camera':c.signal?'Signal/speed camera':'Speed camera');
  return {kind:'camera',limit,title:over?title+' · '+tr('Slow down'):title,main:m!==null?dist(m):c.text||'',sub:now,over,zone:c.zone||null,bar:m!==null?Math.max(0,Math.min(1,1-m/(c.from||500))):null,icon:c.signal?'both':'camera'};
 }
 if(s){
  const limit=s.limit||30,over=speed!==null&&speed>limit;
  return {kind:'school',limit,title:tr('School zone'),main:s.sign?tr('Sign detected'):s.inside?tr('In the zone'):typeof s.m==='number'?dist(s.m):s.text||'',sub:now,over,zone:'child',bar:null};
 }
 if(v.speeding){const limit=v.speeding.limit||null;return {kind:'speeding',limit,title:tr('Speeding'),main:speed!==null?speed+' km/h':tr('Over limit'),sub:tr('Over limit'),over:true,zone:null,bar:null};}
 return null;
}
// (1.6.54, the user) at the right, beside the two lower lines: an enforcement camera, and a traffic light with it where the
// camera checks the signal too. The title keeps its whole width.
function cameraIcon(cv,x,y){   // 34 x 32, from its top left
 const body=[232,238,245,255],dark=[70,80,94,255];
 cv.roundRect(x+3,y+21,5,11,1.5,dark);cv.roundRect(x,y+28,14,4,1.5,dark);cv.roundRect(x+4,y+19,12,5,2,dark);   // its mount
 cv.roundRect(x,y+4,27,17,3.5,body);cv.roundRect(x-1,y,31,5.5,2.2,[150,163,180,255]);   // the housing and its hood
 cv.roundRect(x+25,y+7,6,11,2,dark);cv.circle(x+17,y+12.8,5.8,[18,24,32,255]);cv.circle(x+17,y+12.8,3.4,[52,120,190,255]);cv.circle(x+15.8,y+11.4,1.3,[235,245,255,255]);cv.circle(x+5,y+12.8,2,[255,52,58,255]);
}
function lightIcon(cv,x,y){   // 15 x 34
 cv.roundRect(x,y,15,34,4.5,[190,200,212,255]);cv.roundRect(x+1.1,y+1.1,12.8,31.8,3.6,[24,28,34,255]);
 [[255,60,60],[255,190,40],[60,220,110]].forEach((c,i)=>cv.circle(x+7.5,y+7+i*10,4,c.concat([255])));
}
function badge(cv,p){
 const col=p.over?RED:p.zone?AMBER:CYAN;
 if(require('./badge-box').on('car')){cv.roundRect(1,1,BW-2,BH-2,9,p.over?[90,8,12,235]:[10,14,20,225]);
 cv.strokeRoundRect(1,1,BW-2,BH-2,9,1.6,col.concat([255]));}
 else cv.roundRect(1,1,BW-2,BH-2,9,[0,0,0,255]);   // (1.6.11) no box: black, see-through on the HUD (the words drawn over it, not over nothing)
 const cx=37,cy=38,r=29;cv.circle(cx,cy,r,[255,255,255,255]);cv.circle(cx,cy,r-6,[230,30,40,255]);cv.circle(cx,cy,r-11,[255,255,255,255]);
 cv.text(p.limit?String(p.limit):'!',cx,cy+8,p.limit>=100?19:23,'#111111',{font:'bold',align:'center',literal:true});
 const fit=(t,size,max)=>{let s=size;while(s>5&&cv.textWidth(t,s,BOLD)>max)s-=0.5;return s;},X=74,room=BW-X-8;
 strong(cv,p.title,X,22,fit(p.title,15,room),p.zone&&!p.over?'#ffb547':'#ffffff');
 const lower=p.icon==='both'?room-55:p.icon?room-38:room;
 if(p.icon==='both'){cameraIcon(cv,BW-62,31);lightIcon(cv,BW-24,30);}else if(p.icon)cameraIcon(cv,BW-42,31);
 strong(cv,p.main,X,46,fit(p.main,19,lower),p.over?'#ff5a5f':'#ffffff');
 if(p.sub)strong(cv,p.sub,X,67,fit(p.sub,15,lower),p.over?'#ff8a8e':hex(col));
 if(p.bar!==null&&p.bar!==undefined){cv.roundRect(X,71,room,3,1.5,[255,255,255,40]);if(p.bar>0)cv.roundRect(X,71,Math.max(3,room*p.bar),3,1.5,col.concat([255]));}
}
// (1.7.11, the user) v.faint (the Position / size preview): 'Slow down' after the title, faintly, as over the limit
function slowDown(cv,p){
 const o=BOLD,t=' · '+tr('Slow down'),x=74+cv.textWidth(p.title,15,o);
 let size=15;while(size>9&&x+cv.textWidth(t,size,o)>BW-8)size-=0.5;
 if(x+cv.textWidth(t,size,o)<=BW-8)cv.text(t,x,22,size,RED.concat([Math.round(255*require('./faint').ALPHA)]),o);
}
function paint(cv,v,k,ox,oy){
 const p=pick(v);if(!p)return cv;
 const s=new ScaledCanvas(BW,BH,k);s.clear([0,0,0,0]);badge(s,p);if(v.faint&&!p.over)slowDown(s,p);const im=s.canvas;cv.drawImage(im.d,im.w,im.h,Math.round(ox),Math.round(oy),im.w,im.h);
 return cv;
}
const K=Math.min(W/BW,H/BH);
function draw(v){const cv=new Canvas(W,H).clear([0,0,0,0]);return paint(cv,v,K,(W-BW*K)/2,(H-BH*K)/2);}
// At w x h (the Position / size scale), anti-aliased at that size rather than resampled.
function drawSized(v,w,h){const k=Math.min(w/BW,h/BH),cv=new Canvas(w,h).clear([0,0,0,0]);return paint(cv,v,k,(w-BW*k)/2,(h-BH*k)/2);}
function key(v){const p=pick(v);return p?JSON.stringify(p)+(v.faint?'faint':'')+require('./badge-box').key('car'):'';}
module.exports={W,H,SLOT,BW,BH,draw,drawSized,key,pick,dist};
