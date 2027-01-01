'use strict';
// (1.7.90, the user: some like the earlier drawings better) the layouts as they were drawn before 1.7.57, for the design list's
// "Earlier look" button: these nine, whose code was taken out when they were drawn anew (rl-hud-new.js, sport-dial.js). The
// earlier code of the others is still where it was (rl-hud-draw.js, rl-hud-m.js, rl-hud-x.js; f.old). Loaded only while it is on.
const {language}=require('./strings'),{HOUR}=require('./hour-chime'),{thermo}=require('./rl-thermo'),{withAlpha:fade}=require('./kit/canvas');
const {clamp,isNum,C,want,rpmText,evCol,tier,cue,ring,drive,gb,slants,isTemp,readout,sdTheme,rgbA,rr}=require('./rl-hud-x').tools;
function drawLogger(cv,f,h){
 const d=f.d,max=f.max;
 if(want(f,'gauge')){const r=isNum(d.rpm)?d.rpm:0;for(let i=0;i<40;i++){const v=i/40*max,col=tier(f,v,h.P.low,h.P.mid,h.P.high);cv.fillRect(60+i*24.2,60,20,70,v<r?(f.cue.shift&&!f.blink?C.off:col):v>=f.redline?C.redDim:C.off);}
  if(!f.ev)for(let k=0;k*1000<=max;k++)cv.text(String(k),60+968*k*1000/max,166,26,C.dim,{align:k===0?'left':k*1000===max?'right':'center',font:'bold'});}
 if(want(f,'gear')){cv.polyline([[60,190],[310,190],[310,440],[60,440],[60,190]],4,C.accent);cv.text('GEAR',80,225,26,C.accent,{font:'bold'});cv.text(h.gearText(d),185,390,210,C.text,{align:'center',font:h.gearFont(f.opts)});}
 if(want(f,'mode')&&f.mode)cv.text(f.mode,292,225,30,C.accent,{align:'right',font:'bold'});
 if(want(f,'rpm')){if(!f.ev)cv.text('RPM',1028,232,26,C.dim,{align:'right',font:'bold'});cv.text(rpmText(d),1028,300,56,f.cue.shift?h.P.high:evCol(f,'#ffd522'),{align:'right',font:'bold'});}
 [[350,232],[700,232],[350,362],[700,362]].forEach((p,i)=>{if(!want(f,'read'+'ABCD'[i]))return;const it=f.readouts[i];readout(cv,it,p[0],p[1],26,72,'left');
  // gauge mode: a 20-block strip like the rev graph with a scale under it
  if(gb(it)){const x=p[0],y=p[1]+92,fm=v=>Math.abs(v)>=10?String(Math.round(v)):String(Math.round(v*10)/10);
   if(isTemp(it)){thermo(cv,x,y+13,297,16,it.frac,it.tone==='hot'?h.P.high:h.P.low,{glass:C.soft});cv.text(fm(it.lo),x+30,y+60,20,C.dim,{font:'bold'});cv.text(fm(it.hi),x+297,y+60,20,C.dim,{align:'right',font:'bold'});return;}
   const n=20,pitch=15,lit=Math.round(clamp(it.frac,0,1)*n),pc=k=>k<14?h.P.low:k<17?h.P.mid:h.P.high;
   for(let k=0;k<n;k++)cv.fillRect(x+k*pitch,y,pitch-3,26,k<lit?pc(k):fade(pc(k),0.25));
   for(let k=0;k<=4;k++)cv.fillRect(x+k*74.25,y+30,2,k%2?6:10,C.dim);
   cv.text(fm(it.lo),x,y+60,20,C.dim,{font:'bold'});cv.text(fm(it.hi),x+297,y+60,20,C.dim,{align:'right',font:'bold'});}});
}
function drawNeedle(cv,f,h){
 const d=f.d,max=f.max,cx=544,cy=430,A=v=>-90+180*clamp(v,0,max)/max,pt=(a,r)=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)];
 if(want(f,'gauge')){
  cv.arc(cx,cy,330,360,-90,90,C.track);cv.arc(cx,cy,330,360,A(f.redline),90,C.red);
  for(let k=0;k*1000<=max;k++){const a=A(k*1000),p=pt(a,360),q=pt(a,328),l=pt(a,292);cv.line(p[0],p[1],q[0],q[1],5,'#e6ecf3');cv.text(String(k),l[0],l[1]+12,34,k*1000>=f.redline?'#ff4a55':'#e6ecf3',{align:'center',font:'bold'});}
  const a=A(isNum(d.rpm)?d.rpm:0),tip=pt(a,320);cv.line(cx,cy,tip[0],tip[1],9,f.cue.shift&&f.blink?h.P.flash:'#ff7a1a');cv.circle(cx,cy,28,'#2a3039');ring(cv,cx,cy,26,4,'#ff7a1a');
 }
 if(want(f,'gear'))cv.text(h.gearText(d),544,345,130,C.text,{align:'center',font:h.gearFont(f.opts)});
 if(want(f,'mode')&&f.mode)cv.text(f.mode,600,255,36,C.accent,{font:'bold'});
 // (1.4.14, the user) the readouts nearer the dial (inside its corners) and larger
 const at=[[140,398,'right'],[948,398,'left'],[130,150,'left'],[958,150,'right']];
 at.forEach((p,i)=>{if(want(f,'read'+'ABCD'[i]))readout(cv,f.readouts[i],p[0],p[1],34,60,p[2],C.soft);});
}
function drawRings(cv,f,h){
 const d=f.d,max=f.max,g=f.g||{};
 if(want(f,'gmeter')){const cx=290,cy=240;ring(cv,cx,cy,160,4,'#2a3039');ring(cv,cx,cy,80,3,'#1f252d');cv.line(130,cy,450,cy,3,'#1f252d');cv.line(cx,80,cx,400,3,'#1f252d');
  const lat=isNum(g.lat)?clamp(g.lat,-1.2,1.2):0,lon=isNum(g.long)?clamp(g.long,-1.2,1.2):0;cv.circle(cx+lat*150,cy-lon*150,16,'#ffd522');
  cv.text(isNum(g.total)?g.total.toFixed(2)+' G':'-- G',cx,455,34,'#ffd522',{align:'center',font:'bold'});}
 if(want(f,'gauge')){const cx=800,cy=240,A=v=>-135+270*clamp(v,0,max)/max,r=isNum(d.rpm)?d.rpm:0;
  cv.arc(cx,cy,144,176,-135,135,C.track);cv.arc(cx,cy,144,176,A(f.redline),135,C.redDim);
  if(r>0)cv.arc(cx,cy,144,176,-135,A(r),f.cue.shift?(f.blink?h.P.flash:C.track):tier(f,r,C.accent,h.P.mid,h.P.high));}
 if(want(f,'gear'))cv.text(h.gearText(d),800,290,150,C.text,{align:'center',font:h.gearFont(f.opts)});
 if(want(f,'mode')&&f.mode)cv.text(f.mode,868,175,40,C.accent,{font:'bold'});
 if(want(f,'rpm'))cv.text(rpmText(d),800,440,40,evCol(f,'#9aa6b6'),{align:'center',font:'bold',spacing:4});
 // (1.4.14, the user) larger, in the middle between the two circles (x 452-624), not over them
 if(want(f,'read')||/^read/.test(f.only)){const n=f.readouts.length,gap=n>3?104:118,y0=240-(n-1)*gap/2-20;f.readouts.forEach((it,i)=>{if(want(f,'read')||want(f,'read'+'ABCD'[i]))readout(cv,it,538,y0+i*gap,30,56,'center');});}
}
const SD={cx:544,cy:228,R:204,a0:-130,a1:112,yellow:'#ffd21f',glow:'#ff2a1a',panel:'#0d1014',box:'#15191f',edge:'#2b313a'};
function sdBox(cv,it,x,y,w,hh,right,th){
 // no box background: a red accent on the outer side, then the label and value
 cv.fillRect(right?x+w-4:x,y+10,4,hh-20,rgbA((th||sdTheme('')).main,200));
 if(!it)return;
 const ko=language()==='ko',bar=it.gauge&&it.frac!==null;
 // (1.4.14, the user: much room) the label and the value much larger
 cv.text(it.label,x+24,y+44,36,C.soft,{font:'bold'});
 const unitless=/[°%:]/.test(it.value)||!it.unit,vy=bar?y+108:y+hh-28;
 cv.text(it.value,x+w-(unitless?24:84),vy,bar?66:84,it.tone==='hour'?HOUR:it.tone==='hot'?'#ff5a3a':it.tone==='cold'?'#5ab0ff':C.text,{align:'right',font:'bold'});
 if(!unitless)cv.text(it.unit,x+w-24,vy,30,C.dim,{align:'right',font:'bold'});
 if(bar){const b0=x+24,bx=b0,bw=w-48,by=y+hh-46,n=16,seg=bw/n,lit=Math.round(it.frac*n);
  if(isTemp(it))thermo(cv,b0,by+4,bw,14,it.frac,SD.yellow,{glass:C.soft});
  else for(let i=0;i<n;i++)cv.fillRect(bx+i*seg+1,by,seg-3,12,i<lit?SD.yellow:fade(SD.yellow,0.22));
  const fmt=v=>Math.abs(v)>=10?String(Math.round(v)):String(Math.round(v*10)/10);
  const ly=by+(isTemp(it)?44:34);cv.text(fmt(it.lo)+(it.unit&&it.unit!=='%'?' '+it.unit:''),b0,ly,17,C.dim,{font:'bold'});cv.text(fmt(it.hi)+(it.unit&&it.unit!=='%'?' '+it.unit:''),bx+bw,ly,17,C.dim,{align:'right',font:'bold'});}
 void ko;
}
function drawSportDial(cv,f,h){
 const th=sdTheme(f.drive),d=f.d,max=f.max,{cx,cy,R}=SD,A=v=>SD.a0+(SD.a1-SD.a0)*clamp(v,0,max)/max,pt=(a,r)=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)];
 const rpm=isNum(d.rpm)?clamp(d.rpm,0,max):0,q=cue(f),atShift=f.cue.shift,ko=language()==='ko';
 if(want(f,'gauge')&&f.sel!=='live'){
  // red neon trims framing the side wings (the readouts stand on the black inside them)
  [[1],[-1]].forEach(([sg])=>{const X=x=>sg>0?x:1088-x,trim=[[X(318),20],[X(52),20],[X(16),56],[X(16),424],[X(52),460],[X(318),460]];
   [[12,rgbA(th.main,30)],[6,rgbA(th.main,70)],[2.2,rgbA(th.trim,255)]].forEach(([w,c])=>cv.polyline(trim,w,c));
   [[X(300),20],[X(330),60]].forEach(()=>{});cv.line(X(318),20,X(338),46,2,rgbA(th.trim,200));cv.line(X(318),460,X(338),434,2,rgbA(th.trim,200));});
  // the dial: a dark housing, a metal bezel lit from the top left, the red glow strongest at the rim
  cv.circle(cx+5,cy+8,R+26,[0,0,0,150]);cv.circle(cx,cy,R+22,'#060708');
  for(let a=0;a<360;a+=5){const L=0.5+0.5*Math.cos((a+2.5+45)*Math.PI/180);cv.arc(cx,cy,R+6,R+20,a,a+5.4,[0,1,2].map(k=>Math.round([38,40,46][k]+([214,220,228][k]-[38,40,46][k])*L)).concat([255]));}
  cv.arc(cx,cy,R+2,R+6,0,360,rgbA(th.trim,255));
  cv.circle(cx,cy,R+2,rgbA(th.deep,255));
  for(let k=0;k<10;k++){const r=R-k*9,a=0.85*Math.pow(1-k/10,1.6);cv.arc(cx,cy,r-9.6,r,0,360,rgbA(th.main,a*255));}
  for(let v=0;v<=max+1;v+=250){const major=v%1000===0,a=A(v),p=pt(a,R-6),q2=pt(a,major?R-30:R-16);cv.line(p[0]+1.5,p[1]+2,q2[0]+1.5,q2[1]+2,major?5:2.5,[0,0,0,140]);cv.line(p[0],p[1],q2[0],q2[1],major?5:2.5,v>=f.redline?SD.yellow:'#f6f7f9');}
  for(let k=0;k*1000<=max;k++){const a=A(k*1000),l=pt(a,R-58),col=k*1000>=f.redline?SD.yellow:'#f6f7f9';cv.text(String(k),l[0]+2,l[1]+17,46,[0,0,0,170],{align:'center',font:'bold'});cv.text(String(k),l[0],l[1]+15,46,col,{align:'center',font:'bold'});}
  // the inner disc: dark, a little lighter at the top, ringed in grey with a lit upper edge
  const ri=R-92;cv.circle(cx,cy,ri+6,'#2b2e33');for(let a=0;a<360;a+=10){const L=0.5+0.5*Math.cos((a+5)*Math.PI/180);cv.arc(cx,cy,ri+2,ri+6,a,a+10.5,[0,1,2].map(k=>Math.round([30,32,36][k]+([180,186,194][k]-[30,32,36][k])*L)).concat([255]));}
  cv.circle(cx,cy,ri+2,'#08090b');for(let k=0;k<4;k++)cv.arc(cx,cy,0,ri-k*ri/4,-70,70,[255,255,255,9]);
 }
 if(want(f,'gauge')&&f.sel!=='face'){
  // the needle: glow, shadow, then a tapered yellow blade from the inner disc to the ticks
  const a=A(rpm),u=[Math.sin(a*Math.PI/180),-Math.cos(a*Math.PI/180)],n=[-u[1],u[0]],L0=R-90,L1=R-6;
  const blade=(ox,oy,w,c)=>cv.quad([[cx+ox+u[0]*L0+n[0]*w,cy+oy+u[1]*L0+n[1]*w],[cx+ox+u[0]*L1+n[0]*w*0.35,cy+oy+u[1]*L1+n[1]*w*0.35],[cx+ox+u[0]*L1-n[0]*w*0.35,cy+oy+u[1]*L1-n[1]*w*0.35],[cx+ox+u[0]*L0-n[0]*w,cy+oy+u[1]*L0-n[1]*w]],c);
  blade(0,0,11,[255,190,40,50]);blade(4,6,4,[0,0,0,120]);blade(0,0,4.5,atShift&&f.blink?'#ff3b24':SD.yellow);
  cv.line(cx+u[0]*L0,cy+u[1]*L0,cx+u[0]*L1,cy+u[1]*L1,1.2,[255,248,210,220]);
 }
 if(want(f,'alert')&&rpm>50){
  // the rpm alert: the dial's rim lit red up to the rpm, brighter towards the shift point, flashing at it
  const col=q.flash?(q.on?'#ff2a1a':null):rgbA(th.main,255*(0.35+0.65*q.p));
  if(col)cv.arc(cx,cy,R+4,R+14,SD.a0,A(rpm),col);
 }
 if(want(f,'rpm')){
  cv.text(ko?'엔진 회전수':'ENGINE RPM',cx,cy-82,24,'#f2f4f7',{align:'center',font:'bold',literal:true});cv.text('×1,000 rpm',cx,cy-58,16,C.dim,{align:'center',font:'bold',literal:true});
  if(!f.ev)cv.text('rpm',cx,cy+66,22,C.dim,{align:'center',font:'bold',literal:true});
  cv.text(rpmText(d),cx,cy+40,104,atShift?(f.blink?'#ff3b24':C.text):evCol(f,C.text),{align:'center',font:'bold'});
 }
 if(want(f,'gear')){
  const g=[[cx-66,cy+92],[cx+66,cy+92],[cx+86,cy+182],[cx-86,cy+182]];
  cv.quad(g,'#0b0d10');cv.polyline(g.concat([g[0]]),2.5,SD.edge);cv.line(g[1][0],g[1][1],g[2][0],g[2][1],3,SD.yellow);cv.line(g[0][0],g[0][1],g[3][0],g[3][1],3,SD.yellow);
  cv.text(ko?'기어':'GEAR',cx,cy+118,21,'#f2f4f7',{align:'center',font:'bold',literal:true});
  cv.text(h.gearText(d),cx,cy+176,70,atShift&&f.blink?'#ff3b24':C.text,{align:'center',font:h.gearFont(f.opts)});
  if(f.mode)cv.text(f.mode,cx+50,cy+140,24,SD.yellow,{font:'bold'});
 }
 if(want(f,'mode')){const m=String(f.drive||''),word=/SPORT/.test(m)?(/PLUS/.test(m)?(ko?'스포츠+':'SPORT+'):(ko?'스포츠':'SPORT')):/ECO/.test(m)?(ko?'에코 프로':'ECO PRO'):m?(ko?'컴포트':'COMFORT'):'';
  if(word){cv.text(word,cx,cy+218,34,SD.yellow,{align:'center',font:'bold',literal:true});cv.text(ko?'주행 모드':'DRIVE MODE',cx,cy+240,16,C.dim,{align:'center',font:'bold',literal:true});}}
 // readouts: A top left, B top right, C bottom left, D bottom right
 [[26,60,0],[790,60,1],[26,256,0],[790,256,1]].forEach((p,i)=>{if(want(f,'read'+'ABCD'[i])&&f.readouts[i])sdBox(cv,f.readouts[i],p[0],p[1],272,170,p[2],th);});
}
const SH={x0:80,x1:1000,y:128,hgt:18,slant:10,seg:40};
function drawSportHud(cv,f,h){
 // (1.4.14, the user: the letters far too small, the look may change) every figure and word much larger, spaced to fit
 const d=f.d,max=f.max,cx=544,rpm=isNum(d.rpm)?clamp(d.rpm,0,max):0,q=cue(f),ko=language()==='ko';
 const W=[236,236,236],Y=[255,214,0],R=[255,40,30],X=v=>SH.x0+(SH.x1-SH.x0)*clamp(v,0,max)/max;
 const zone=v=>tier(f,v,W,Y,R);
 if(want(f,'gauge')){
  const n=SH.seg,step=max/n,gap=4,top=SH.y-SH.hgt;
  for(let i=0;i<n;i++){const v0=i*step,v1=(i+1)*step,x0=X(v0)+gap/2,x1=X(v1)-gap/2,on=rpm>v0+step*0.5||(rpm>v0&&i===0&&rpm>50),c=zone(v0+step/2);
   const hot=on&&f.cue.shift&&f.blink?R:c;
   cv.quad([[x0,SH.y],[x1,SH.y],[x1+SH.slant,top],[x0+SH.slant,top]],on?rgbA(hot,255):rgbA(c,60));}
  cv.line(SH.x0-4,SH.y+4,SH.x1+SH.slant,SH.y+4,2,[200,200,200,200]);
  if(!f.ev)for(let v=0;v<=max+1;v+=1000){const x=X(v);cv.line(x,SH.y+4,x,SH.y+16,2,[220,220,220,230]);
   cv.text(String(v/1000),x,SH.y+56,44,v>=f.redline?rgbA(R,255):[230,230,230,255],{align:'center',font:'bold'});}
  if(!f.ev)cv.text(ko?'RPM ×1000':'RPM ×1000',SH.x1+SH.slant,SH.y-SH.hgt-10,28,[200,200,200,230],{align:'right',font:'bold',literal:true});
 }
 if(want(f,'alert')){
  const n=7,lit=q.flash?n:Math.floor(q.p*n+1e-6);
  for(let i=0;i<n;i++){const x=cx+(i-3)*38,y=38,on=i<lit&&(!q.flash||q.on),c=q.flash?R:i<4?Y:R;
   cv.circle(x,y,10,on?rgbA(c,255):rgbA(c,55));}
 }
 if(want(f,'gear')){
  const lc=[220,220,220,200];
  [1,-1].forEach(s=>{const X2=x=>cx+s*x;cv.polyline([[X2(250),300],[X2(160),300],[X2(130),226],[X2(80),226]],2,lc);});
  cv.text(h.gearText(d),cx,304,150,[240,240,240,255],{align:'center',font:'bold'});
 }
 if(want(f,'rpm')){
  const t=rpmText(d),c=f.cue.shift&&f.blink?rgbA(R,255):[240,240,240,255];
  if(f.ev)cv.text(t,cx,428,112,f.ev.col,{align:'center',font:'bold'});else{
  cv.text(t,cx+30,428,124,c,{align:'right',font:'bold'});cv.text('rpm',cx+44,428,44,[220,220,220,230],{align:'left',font:'bold',literal:true});}
 }
 if(want(f,'mode')){const m=String(f.drive||''),th=sdTheme(m),word=/SPORT/.test(m)?(ko?'스포츠':'SPORT'):/ECO/.test(m)?(ko?'에코 프로':'ECO PRO'):m?(ko?'컴포트':'COMFORT'):'';
  if(word){cv.text(word,cx,472,42,rgbA(th.main,255),{align:'center',font:'bold',literal:true});
   cv.line(cx-200,458,cx-120,458,2,[200,200,200,170]);cv.line(cx+120,458,cx+200,458,2,[200,200,200,170]);}}
 // readouts: two on each side beside the gear and rpm, with a thin divider on the inner side
 [[80,'left',150],[1008,'right',938]].forEach(([x,al,dx],side)=>{[0,1].forEach(r=>{const i=side+2*r,it=f.readouts[i];if(!it||!want(f,'read'+'ABCD'[i]))return;const y=258+r*116;
  cv.line(side?dx-100:dx+100,y-34,side?dx-100:dx+100,y+20,2,[200,200,200,150]);
  cv.text(it.label,x,y-14,36,[200,200,200,235],{align:al,font:'bold'});cv.text(it.value,x,y+46,64,it.tone==='hour'?HOUR:[240,240,240,255],{align:al,font:'bold'});
  // gauge mode: slanted white segments like the rev bar, the top two yellow
  if(gb(it)){const x0=side?x-150:x;if(isTemp(it))thermo(cv,x0,y+69,152,11,it.frac,[240,240,240,255],{glass:[190,190,190,230]});
   else slants(cv,x0,y+62,150,14,12,6,it.frac,(k,n)=>k>=n-2?[255,210,40,255]:[240,240,240,255],null,3);}});});
}
const TY={cx:544,cy:176,hw:64,hh:150,psi:14.5038};
function tyreCol(t){return !isNum(t)?'#5d6b7c':t<20?'#3aa0ff':t<45?'#2fd27a':t<75?'#ffcf33':'#ff4a3a';}
function drawTyres(cv,f,h){
 const {cx,cy,hw,hh}=TY,d=f.d,dm=drive(f.drive),ko=language()==='ko',ty=f.tyres||{};
 if(want(f,'car')){
  const B=[[cx-hw+10,cy-hh],[cx+hw-10,cy-hh],[cx+hw,cy-hh+34],[cx+hw+2,cy+hh-36],[cx+hw-8,cy+hh],[cx-hw+8,cy+hh],[cx-hw-2,cy+hh-36],[cx-hw,cy-hh+34]];
  // body as one rectangle and two trapezoids (no seams inside), then the outline
  const top=cy-hh,bot=cy+hh;cv.fillRect(cx-hw-1,top+33,2*hw+3,bot-36-top-33+1,'#1b2330');
  cv.quad([[cx-hw+10,top],[cx+hw-10,top],[cx+hw+0.5,top+34],[cx-hw-0.5,top+34]],'#1b2330');cv.quad([[cx-hw-1.5,bot-37],[cx+hw+2,bot-37],[cx+hw-8,bot],[cx-hw+8,bot]],'#1b2330');
  cv.polyline(B.concat([B[0]]),3,'#5d6b7c');
  cv.quad([[cx-52,cy-92],[cx+52,cy-92],[cx+44,cy-56],[cx-44,cy-56]],'#2b3a4d');
  cv.quad([[cx-44,cy+70],[cx+44,cy+70],[cx+50,cy+100],[cx-50,cy+100]],'#2b3a4d');
  rr(cv,cx-46,cy-52,92,118,14,'#10161f');
  cv.fillRect(cx-44,cy-hh-5,26,5,'#d9e2ec');cv.fillRect(cx+18,cy-hh-5,26,5,'#d9e2ec');
  cv.fillRect(cx-46,cy+hh,26,5,'#ff3b30');cv.fillRect(cx+20,cy+hh,26,5,'#ff3b30');
  [['FL',-1,-1],['FR',1,-1],['RL',-1,1],['RR',1,1]].forEach(([k,sx,sy])=>{
   const t=ty.temp&&ty.temp[k],b=ty.bar&&ty.bar[k],x=cx+sx*(hw+10),y=cy+sy*94,col=tyreCol(t),al=sx<0?'right':'left',tx=sx<0?x-26:x+26;
   rr(cv,x-11,y-28,22,56,7,col);rr(cv,x-6,y-23,12,46,4,[0,0,0,90]);
   // (1.5.48, the user: too small on the HUD) larger, on the HUD only (the cluster's as they were)
   const big=f.display!=='cluster';
   // (the user: the pressure as large as the temperature) both 50 on the HUD
   // (1.5.49, the user: left-aligned) on the HUD the left wheels' two lines start at one x too, the wider one ending by the wheel
   const tt=isNum(t)?Math.round(t)+'°C':'--°C',bt=isNum(b)?Math.round(b*TY.psi)+' psi':'-- psi',ts=big?50:38,bs=big?50:21;
   let lx=tx,la=al;if(big&&sx<0&&cv.textWidth){lx=tx-Math.max(cv.textWidth(tt,ts,{font:'bold'}),cv.textWidth(bt,bs,{font:'bold'}));la='left';}
   cv.text(tt,lx,y+(big?-4:2),ts,col,{align:la,font:'bold'});
   cv.text(bt,lx,y+(big?48:30),bs,big?'#c9d2dc':C.dim,{align:la,font:'bold'});
  });
 }
 // (1.5.49, the user: the gear and the mode as large as the tyre temperatures) on the HUD larger, with the gear and mode
 // parts at 150 / 130 % (HUD_BASE.tyres); the cluster's as they were
 const hb=f.display!=='cluster';
 if(want(f,'gear'))cv.text(h.gearText(d),cx,cy+(hb?-6:18),hb?58:54,C.text,{align:'center',font:h.gearFont(f.opts)});
 if(want(f,'mode')&&dm.name)cv.text(dm.name,cx,cy+(hb?60:48),hb?42:18,dm.col,{align:'center',font:'bold'});
 // readouts: four text columns, or two wider columns with bars in gauge mode
 // (1.5.48, the user: the car 130 % as its default on the HUD) the readouts lower there, clear of the bigger car
 const list=f.readouts||[],gauges=list.length&&list[0].gauge,n=gauges?2:4,x0=140,w=808/n,dy=f.display!=='cluster'?56:0;
 for(let i=0;i<n;i++){const it=list[i],id='read'+'ABCD'[i];if(!want(f,id))continue;
  // (1.4.14, the user: room above them) the readouts a little higher and larger
  const x=x0+i*w;if(i&&(it||list[i-1]))cv.line(x,350+dy,x,450+dy,1,'#2a3038');if(!it)continue;const mid=x+w/2;
  cv.text(it.label,mid,374+dy,28,C.dim,{align:'center',font:'bold'});
  const unitless=/[°%:]/.test(it.value)||!it.unit,vw=cv.textWidth(it.value,56,{font:'bold'}),uw=unitless?0:cv.textWidth(it.unit,22,{font:'bold'})+6;
  const vx=mid-(vw+uw)/2,vy=(gauges?420:436)+dy,col=it.tone==='hour'?HOUR:it.tone==='hot'?'#ff5a3a':it.tone==='cold'?'#5ab0ff':C.text;
  cv.text(it.value,vx,vy,56,col,{font:'bold'});if(!unitless)cv.text(it.unit,vx+vw+6,vy,22,C.dim,{font:'bold'});
  if(gauges&&it.frac!==null){const b0=x+24,bx=b0,bw=w-48,n=16,seg=bw/n,lit=Math.round(it.frac*n);
   if(isTemp(it))thermo(cv,b0,440+dy,bw,13,it.frac,'#ff9a1a',{glass:C.soft});
   else for(let k=0;k<n;k++)cv.fillRect(bx+k*seg+1,436+dy,seg-3,10,k<lit?'#ff9a1a':fade('#ff9a1a',0.22));}
 }
 void ko;
}
function drawGg(cv,f,h){
 // (1.4.13, the user) the G-G picture larger; the gear larger and next to it; the G now an element of its own (moved and
 // sized apart); every small figure larger
 const d=f.d,max=f.max,cx=544,cy=236,R=200,hud=f.display!=='cluster',A='#ff7a2a',T='#eef3f8',DM=hud?'#aab6c4':'#8a96a4',LN=hud?'#5b6672':'#232b34',g=f.gg||{trail:[],peaks:{left:0,right:0,brake:0}},ko=language()==='ko',q=cue(f);
 if(want(f,'gauge')){const r=isNum(d.rpm)?clamp(d.rpm,0,max):0,t=r/max,red=f.redline/max;if(cv.reserve)cv.reserve(cx-R-36,cy-R-36,2*R+72,2*R+72);
  cv.arc(cx,cy,R+20,R+32,-135,135,hud?'#3a434d':'#171d24');
  for(let i=0;i<54;i++){const a0=-135+i*5,u=i/54;if(u<t){const c=u>=red||q.flash&&q.on?'#ff3a2a':u>red-0.15?'#ffd21a':A;cv.arc(cx,cy,R+20,R+32,a0,a0+4,c);}}}
 const lat=isNum(f.g.lat)?f.g.lat:0,lon=isNum(f.g.long)?f.g.long:0;
 if(want(f,'gmeter')){if(cv.reserve)cv.reserve(cx-R,cy-R,2*R,2*R+60);
  [1,2/3,1/3].forEach(k=>cv.arc(cx,cy,R*k-1,R*k+1,0,360,LN));cv.line(cx-R,cy,cx+R,cy,1.5,LN);cv.line(cx,cy-R,cx,cy+R,1.5,LN);
  ['0.4','0.8','1.2'].forEach((l,i)=>cv.text(l+' G',cx+R*(i+1)/3+4,cy-8,30,DM,{font:'num',literal:true}));
  const P=p=>[cx+clamp(p[0],-1.2,1.2)*R/1.2,cy-clamp(p[1],-1.2,1.2)*R/1.2],tr=g.trail,n=tr.length;
  for(let i=1;i<n;i++){const a=P(tr[i-1]),b=P(tr[i]);cv.line(a[0],a[1],b[0],b[1],2+5*i/n,fade(A,0.15+0.85*i/n));}
  const p=P([lat,lon]);cv.circle(p[0],p[1],13,'#ffd21a');cv.circle(p[0],p[1],5,hud?'#000':'#06080b');
  // (1.4.14, the user: the line under the circle too small) this drive's highest G as three larger lines under the gear
  const pk=g.peaks;[[ko?'최고 좌':'Max L',pk.left],[ko?'최고 우':'Max R',pk.right],[ko?'최고 제동':'Max brake',pk.brake]].forEach(([l,v],i)=>cv.text(l+' '+v.toFixed(2),226,372+i*46,42,DM,{align:'center',font:'bold',literal:true}));}
 if(want(f,'gnow')){const now=isNum(f.g.total)?f.g.total:Math.hypot(lat,lon);if(cv.reserve)cv.reserve(810,96,276,240);
  cv.text(now.toFixed(2),950,250,150,'#ffd21a',{align:'center',font:'num',literal:true});cv.text(ko?'G 지금':'G now',950,312,54,DM,{align:'center',font:'bold',literal:true});}
 if(want(f,'gear'))cv.text(h.gearText(d),226,254,200,T,{align:'center',font:'num',literal:true});
 if(want(f,'speed')){if(cv.reserve)cv.reserve(120,280,212,56);if(isNum(f.speed))cv.text(f.speed+' km/h',226,318,48,DM,{align:'center',font:'num',literal:true});}
 if(want(f,'rpm'))cv.text(rpmText(d)+' rpm',950,390,62,DM,{align:'center',font:'num',literal:true});
}
const ECO={bar:'#b2b2b2',hot:'#ffaa3c',off:'#383838',frame:'#ffffff',zone:'#163a46',zoneOn:'#18dcff',dim:'#cdcdcd'};
function battery(cv,x,y,s,c){const k=s/26;cv.fillRect(x,y+3*k,26*k,2*k,c);cv.fillRect(x,y+16*k,26*k,2*k,c);cv.fillRect(x,y+3*k,2*k,15*k,c);cv.fillRect(x+24*k,y+3*k,2*k,15*k,c);
 cv.fillRect(x+4*k,y,4*k,3*k,c);cv.fillRect(x+18*k,y,4*k,3*k,c);cv.fillRect(x+5*k,y+9.5*k,5*k,2*k,c);cv.fillRect(x+16*k,y+9.5*k,5*k,2*k,c);cv.fillRect(x+17.5*k,y+8*k,2*k,5*k,c);}
function ecoReadouts(cv,f,h){
 const list=f.readouts||[],n=Math.min(4,list.length);if(!n)return;const x0=236,w=(690-x0)/n,big=n<=2;
 for(let i=0;i<n;i++){const it=list[i],id='read'+'ABCD'[i];if(!want(f,id)||!it)continue;const mid=x0+w*(i+0.5);
  cv.text(it.label,mid,364,big?34:28,C.dim,{align:'center',font:'bold'});
  cv.text(it.value,mid,big?432:424,big?60:48,it.tone==='hour'?HOUR:it.tone==='hot'?'#ff5a3a':it.tone==='cold'?'#5ab0ff':C.text,{align:'center',font:'bold'});}
}
function drawEco(cv,f,h){
 const e=f.eco||{},rec=!!e.recup,v=isNum(e.pedal)?clamp(e.pedal,0,100):null,d=f.d;
 if(want(f,'gauge')){const x=250,y=150,w=800,hh=70,b=8,zw=w*0.2,bw=w-zw,fx=x+b,inner=bw-b*1.5,o={font:'bold'};   // (the user's photo: no dark gap at the bar's start) from just inside the frame to the divider
  if(cv.reserve)cv.reserve(x,y,w,hh);
  cv.fillRect(x,y,w,hh,ECO.frame);cv.fillRect(x+b,y+b,w-b*2,hh-b*2,ECO.off);
  if(v!==null){cv.fillRect(fx,y+b,inner*Math.min(v,75)/100,hh-b*2,ECO.bar);if(v>75)cv.fillRect(fx+inner*0.75,y+b,inner*(v-75)/100,hh-b*2,ECO.hot);}
  cv.fillRect(x+bw+b,y+b,zw-b*2,hh-b*2,rec?ECO.zoneOn:ECO.zone);cv.fillRect(x+bw-b/2,y,b,hh,ECO.frame);
  [25,50,75].forEach(t=>cv.fillRect(fx+inner*t/100-b/2,y+b,b,hh*0.55,ECO.frame));
    // (the user: bold, a little larger) every letter in the bold font, about 15 % over the draft
  const ly=y+hh+70;cv.text('0',fx,ly,60,ECO.frame,o);[25,50,75].forEach(t=>cv.text(String(t),fx+inner*t/100,ly,60,ECO.frame,{align:'center',font:'bold'}));
  battery(cv,x+w-66,ly-52,60,rec?ECO.zoneOn:ECO.dim);
  const ny=ly+132;if(rec)cv.text(language()==='ko'?'충전':'CHARGE',x+w,ny,84,ECO.zoneOn,{align:'right',font:'bold'});
  else{const uw=cv.textWidth?cv.textWidth('%',60,o):46;cv.text('%',x+w,ny,60,C.text,{align:'right',font:'bold'});cv.text(v===null?'--':String(Math.round(v)),x+w-uw-12,ny,110,C.text,{align:'right',font:'bold'});}}
 if(want(f,'gear'))cv.text(h.gearText(d),120,310,196,C.text,{align:'center',font:'bold'});
 ecoReadouts(cv,f,h);
}
const FUEL_MAX=60;
function drawFuel(cv,f,h){
 const e=f.eco||{},rec=!!e.recup,d=f.d,kml=isNum(e.bar)?clamp(e.bar,0,FUEL_MAX):e.cut?FUEL_MAX:isNum(e.kml)?clamp(e.kml,0,FUEL_MAX):null;
 if(want(f,'gauge')){const x=250,y=150,w=800,hh=70,b=8,zw=w*0.2,bw=w-zw,fx=x+b,inner=bw-b*1.5,o={font:'bold'};
  if(cv.reserve)cv.reserve(x,y-96,w,hh+96);   // (the user's photo: the Ø number above the bar was cut off on the HUD) its room kept in the layout's extent
  
  cv.fillRect(x,y,w,hh,ECO.frame);cv.fillRect(x+b,y+b,w-b*2,hh-b*2,ECO.off);
  if(kml!==null&&!e.stand)cv.fillRect(fx,y+b,inner*kml/FUEL_MAX,hh-b*2,ECO.bar);
  cv.fillRect(x+bw+b,y+b,zw-b*2,hh-b*2,rec?ECO.zoneOn:ECO.zone);cv.fillRect(x+bw-b/2,y,b,hh,ECO.frame);
  [15,30,45].forEach(t=>cv.fillRect(fx+inner*t/FUEL_MAX-b/2,y+b,b,hh*0.55,ECO.frame));
  // (the user's photo of the car's own gauge) the trip average a white line across the bar, its Ø number next to it on the
  // other side from the scale (above the bar); the scale's numbers below
  const ly=y+hh+70;[0,15,30,45].forEach(t=>cv.text(String(t),fx+inner*t/FUEL_MAX,ly,60,ECO.frame,{align:t?'center':'left',font:'bold'}));
  const avg=isNum(e.avg)&&e.avg>0?e.avg:null;
  if(avg!==null){const ax=fx+inner*clamp(avg,0,FUEL_MAX)/FUEL_MAX,lw=12;cv.fillRect(ax-lw/2,y-34,lw,hh+34,ECO.frame);
   const r=24,cx=ax+lw/2+14+r,cy=y-62;   // Ø drawn: the number font has none
   for(let a=0;a<48;a++){const t=a/48*Math.PI*2;cv.fillRect(cx+Math.cos(t)*r-4,cy+Math.sin(t)*r*1.15-4,8,8,C.text);}
   for(let k=0;k<=20;k++){const u=k/20;cv.fillRect(cx-r-6+u*(2*r+12)-4,cy+r*1.4-u*(r*2.8)-4,8,8,C.text);}
   cv.text(avg.toFixed(1),cx+r+10,y-30,72,C.text,{font:'bold'});}
  battery(cv,x+w-66,ly-52,60,rec?ECO.zoneOn:ECO.dim);
  const ny=ly+132,uw=cv.textWidth?cv.textWidth('km/L',56,o):130,num=e.stand?'--':e.cut?'99.9':isNum(e.kml)?(e.kml>=99.9?'99.9':e.kml.toFixed(1)):'--';
  cv.text('km/L',x+w,ny,56,C.text,{align:'right',font:'bold'});cv.text(num,x+w-uw-18,ny,110,C.text,{align:'right',font:'bold'});}
 if(want(f,'gear'))cv.text(h.gearText(d),120,310,196,C.text,{align:'center',font:'bold'});
 ecoReadouts(cv,f,h);
}
module.exports={DRAW:{logger:drawLogger,needle:drawNeedle,rings:drawRings,sportdial:drawSportDial,sporthud:drawSportHud,tyres:drawTyres,gg:drawGg,eco:drawEco,fuel:drawFuel}};
