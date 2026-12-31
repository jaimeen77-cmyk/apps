'use strict';
// Cluster Redline's own layouts in the Redline layout family (redline-hud.js): M shift lights, data logger,
// analog needle, G-force + RPM rings, mode ribbon and hexagon. Drawn in a 1088x480 design space scaled to the
// layouts' 400x176 image, so the same frame (f) and element filter (f.only) work as for the other layouts.
// Readouts are the display's selected auxiliary items (f.readouts), like the other layouts.
const {language}=require('./strings');
const {HOUR,HOUR_DARK}=require('./hour-chime');   // (1.7.58) the clock on the hour
const S=400/1088,IH=176,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),isNum=x=>typeof x==='number'&&isFinite(x);
const C={track:'#1b212b',dim:'#8d97a4',soft:'#c8d2df',text:'#f4f7fb',accent:'#ff6a1a',red:'#c4202f',redDim:'#3a1218',off:'#171c23'};
const want=(f,p)=>!f.only||f.only===p;
const rpmText=d=>d.word?d.word:isNum(d.rpm)?String(Math.round(d.rpm/10)*10):'----';
// Fraction of the way from the first light to the shift point, and whether the alert flashes now.
// (1.6.43) a filled gauge's colour at v rpm: its own, yellow then red towards the change point, red in the red zone
// (1.6.113) on electricity its blue (as [r, g, b] where the layout's own colours are)
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),evCol=(f,c)=>f.ev?f.ev.col:c;
const tier=(f,v,low,mid,high)=>f.ev?(Array.isArray(low)?rgb(f.ev.col):f.ev.col):v>=f.redline||v>=f.cue.red?high:v>=f.cue.yellow?mid:low;
function cue(f){const c=f.cue,r=isNum(f.d.rpm)?f.d.rpm:0;return {p:clamp((r-c.from)/Math.max(1,c.at-c.from),0,1),flash:c.shift||c.limiter,on:f.blink!==false};}
function pill(cv,x,y,w,h,col){cv.fillRect(x+h/2,y,w-h,h,col);cv.circle(x+h/2,y+h/2,h/2,col);cv.circle(x+w-h/2,y+h/2,h/2,col);}
function ring(cv,cx,cy,r,w,col){cv.arc(cx,cy,r-w/2,r+w/2,0,360,col);}
// Drive-mode colour and name for the ribbon: Comfort blue, Sport orange, Eco green.
function drive(mode){const m=String(mode||'');if(/SPORT|BOOST/.test(m))return {col:'#ff6a1a',name:language()==='ko'?'스포츠':'SPORT'};
 if(/ECO/.test(m))return {col:'#2bd46a',name:language()==='ko'?'에코':'ECO'};if(m)return {col:'#3d8bff',name:language()==='ko'?'컴포트':'COMFORT'};return {col:'#ff6a1a',name:''};}
// (1.6.84, the user) the drive mode as a colour, on the layouts without a gear: the line under the clock, the song's time
// line, the line under each readout, the compass's box. Comfort blue, Sport red, Eco green; other: the mode not known
function modeCol(f,other){const m=String(f.drive||'');return !m?other:/SPORT|BOOST/.test(m)?'#ff4a2a':/ECO/.test(m)?'#2fd86a':'#3d8bff';}
// gauge mode: the item has a range to show
const gb=it=>!!(it&&it.gauge&&it.frac!==null&&it.frac!==undefined);
// a row of slanted segments from x (w wide), lit up to frac, the rest a faint copy of the lit colour (or off)
function slants(cv,x,y,w,h,n,sl,frac,on,off,gap){const pitch=w/n,lit=Math.round(clamp(frac,0,1)*n);for(let i=0;i<n;i++){const bx=x+i*pitch,c=typeof on==='function'?on(i,n):on;cv.quad([[bx+sl,y],[bx+pitch-(gap||3)+sl,y],[bx+pitch-(gap||3),y+h],[bx,y+h]],i<lit?c:off||fade(c,0.25));}}
const {withAlpha:fade}=require('./kit/canvas');
// a temperature (oil, outside) is drawn as a thermometer: a bulb at the low end of its bar
const isTemp=it=>!!it&&(it.id==='oil'||it.id==='outside'||it.id==='coolant'||it.id==='gearbox'),{thermo}=require('./rl-thermo');
function readout(cv,it,x,y,ls,vs,align,col){if(!it)return;const o={align,font:'bold'};cv.text(it.label,x,y,ls,C.dim,o);cv.text(it.value,x,y+vs*0.95,vs,it.tone==='hour'?HOUR:col||C.text,o);}

function drawShift(cv,f,h){
 const d=f.d,q=cue(f),lit=q.flash?15:Math.floor(q.p*15+1e-6);
 if(want(f,'alert'))for(let i=0;i<15;i++){const col=i<5?h.P.low:i<10?h.P.mid:h.P.high,on=i<lit&&(!q.flash||q.on);pill(cv,84+i*62,36,48,26,on?(q.flash?h.P.flash:col):C.off);}
 if(want(f,'gear'))cv.text(h.gearText(d),544,330,230,C.text,{align:'center',font:h.gearFont(f.opts)});
 if(want(f,'mode')&&f.mode)cv.text(f.mode,640,170,44,C.accent,{font:'bold'});
 if(want(f,'rpm'))cv.text(rpmText(d),544,395,46,evCol(f,'#9aa6b6'),{align:'center',font:'bold',spacing:6});
 // (1.4.14, the user) the readouts on the gear's line, left and right of it, twice as large
 if((want(f,'read')||/^read/.test(f.only))&&f.readouts.length){const slots=[[372,'right'],[716,'left'],[176,'right'],[912,'left']];f.readouts.forEach((it,i)=>{const sl=slots[i];if(!sl||!want(f,'read')&&!want(f,'read'+'ABCD'[i]))return;const [x,al]=sl,bar=gb(it),mid=al==='right'?x-80:x+80;
  cv.text(it.label,x,232,36,C.dim,{align:al,font:'bold'});cv.text(it.value,x,300,64,it.tone==='hour'?HOUR:C.soft,{align:al,font:'bold'});
  // gauge mode: ten round dots, green / yellow / red like the shift lights
  if(bar){if(isTemp(it)){thermo(cv,mid-80,322,160,9,it.frac,it.tone==='hot'?h.P.high:h.P.low,{glass:C.soft});return;}
   const lit=Math.round(clamp(it.frac,0,1)*10),pc=k=>k<4?h.P.low:k<7?h.P.mid:h.P.high;for(let k=0;k<10;k++)cv.circle(mid+(k-4.5)*16,326,6,k<lit?pc(k):fade(pc(k),0.25));}});}
}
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
function drawRibbon(cv,f,h){
 const d=f.d,dm=drive(f.drive),B=t=>{const u=1-t;return [u*u*u*60+3*u*u*t*330+3*u*t*t*520+t*t*t*1028,u*u*u*410+3*u*u*t*410+3*u*t*t*140+t*t*t*90];};
 if(want(f,'gauge')){const pts=[];for(let i=0;i<=64;i++)pts.push(B(i/64));cv.polyline(pts,40,C.track);
  const p=isNum(d.rpm)?clamp(d.rpm/f.max,0,1):0,n=Math.round(p*64);if(n>0)cv.polyline(pts.slice(0,n+1),40,f.cue.shift?(f.blink?h.P.flash:C.track):tier(f,d.rpm,dm.col,h.P.mid,h.P.high));}
 // (1.4.14, the user: least room round them, larger letters)
 if(want(f,'gear'))cv.text(h.gearText(d),70,240,236,C.text,{font:h.gearFont(f.opts)});
 if(want(f,'mode')&&(dm.name||f.mode))cv.text(dm.name||f.mode,76,304,48,dm.col,{font:'bold',spacing:4});
 [[600,282],[848,282],[600,398],[848,398]].forEach((p,i)=>{if(!want(f,'read'+'ABCD'[i]))return;const it=f.readouts[i];readout(cv,it,p[0],p[1],36,72,'left');
  // gauge mode: a slanted band in the drive mode's colour, like the ribbon
  if(gb(it)){const c=it.tone==='hot'?'#ff3a3a':dm.col;if(isTemp(it))thermo(cv,p[0],p[1]+92,200,13,it.frac,c,{glass:C.soft});else slants(cv,p[0],p[1]+84,200,18,10,8,it.frac,c,null,3);}});
}
// Hexagon: an angular hexagonal tachometer (yellow, red past the redline) round a hexagonal gear cell,
// readouts in angled side boxes, two chevrons as the shift light.
// The part of a polyline between fractions t0 and t1 of its length.
function sub(pts,t0,t1){const seg=[];let total=0;for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(l);total+=l;}
 const d0=clamp(t0,0,1)*total,d1=clamp(t1,0,1)*total,at=(i,u)=>[pts[i][0]+(pts[i+1][0]-pts[i][0])*u,pts[i][1]+(pts[i+1][1]-pts[i][1])*u],out=[];let run=0;
 for(let i=0;i<seg.length;i++){const a=run,b=run+seg[i];if(b>=d0&&a<=d1){if(!out.length)out.push(at(i,(Math.max(d0,a)-a)/seg[i]));out.push(at(i,(Math.min(d1,b)-a)/seg[i]));}run=b;}
 return out.length?out:[pts[0],pts[0]];}
const pointAt=(pts,t)=>{const p=sub(pts,0,t);return p[p.length-1];};
function drawHexagon(cv,f,h){
 const d=f.d,max=f.max,q=cue(f),P=[[354,342],[354,158],[544,62],[734,158],[734,342]],r=isNum(d.rpm)?d.rpm/max:0,red=f.redline/max,YEL='#e8ff1a';
 if(want(f,'gauge')){
  cv.polyline([[544,30],[760,140],[760,360],[544,470],[328,360],[328,140],[544,30]],3,'#2a2f37');
  cv.polyline(P,22,C.track);if(!f.ev)cv.polyline(sub(P,red,1),22,C.redDim);
  if(r>0){const flash=q.flash&&!q.on;cv.polyline(sub(P,0,Math.min(r,red)),22,flash?C.track:q.flash?h.P.flash:evCol(f,YEL));if(r>red)cv.polyline(sub(P,red,r),22,flash?C.track:'#ff2a2a');}
  if(!f.ev)for(let k=0;k*1000<=max;k++){const p=pointAt(P,k*1000/max),x=p[0]+(544-p[0])*0.16,y=p[1]+(250-p[1])*0.16;cv.text(String(k),x,y+11,30,k*1000>=f.redline?'#ff4a55':'#e6ecf3',{align:'center',font:'bold'});}}
 if(want(f,'alert')){const lit=q.flash?(q.on?h.P.flash:C.off):q.p>=0.66?h.P.high:q.p>=0.33?h.P.mid:q.p>0?h.P.low:C.off;cv.quad([[300,40],[330,40],[316,62],[314,62]],lit);cv.quad([[758,40],[788,40],[774,62],[772,62]],lit);}
 if(want(f,'gear')){cv.polyline([[544,170],[613,210],[613,290],[544,330],[475,290],[475,210],[544,170]],3,YEL);cv.text(h.gearText(d),544,292,120,C.text,{align:'center',font:h.gearFont(f.opts)});}
 if(want(f,'mode')&&f.mode)cv.text(f.mode,624,206,32,YEL,{font:'bold'});
 if(want(f,'rpm'))cv.text(rpmText(d),544,396,54,q.flash?h.P.flash:evCol(f,YEL),{align:'center',font:'bold',spacing:4});
 if(f.readouts.length&&f.readouts[0].gauge){
  // gauge mode: one tall angled box each side, the value and a vertical stack of hex cells on its inner edge
  [[90,1],[998,-1]].forEach(([x,s],i)=>{const it=f.readouts[i];if(!it||!want(f,'read'+'ABCD'[i]))return;const y0=150,y1=380;
   cv.polyline([[x,y0],[x+190*s,y0],[x+230*s,y0+30],[x+230*s,y1],[x+30*s,y1],[x,y1-30],[x,y0]],3,'#2a2f37');
   // (1.5.34, the user) the name and the value next to the gauge: aligned to its side, clear of its scale numbers
   readout(cv,it,x+132*s,y0+42,30,62,s>0?'right':'left');
   if(!gb(it))return;const t=isTemp(it),fm=v=>Math.abs(v)>=10?String(Math.round(v)):String(Math.round(v*10)/10),n=t?8:9,cx=x+196*s,base=t?y1-56:y1-24,lit=Math.round(clamp(it.frac,0,1)*n);
   const hex=(cy,r,col)=>{cv.quad([[cx-r,cy],[cx-r/2,cy-r*0.87],[cx+r/2,cy-r*0.87],[cx+r,cy]],col);cv.quad([[cx-r,cy],[cx+r,cy],[cx+r/2,cy+r*0.87],[cx-r/2,cy+r*0.87]],col);};
   // a temperature stands up as a thermometer: a big hex bulb at the bottom, the cells as its column
   if(t)thermo(cv,cx,y1-6,(n-1)*21+56,15,it.frac,it.tone==='hot'?'#ff2a2a':YEL,{vertical:true,glass:C.soft});
   else for(let k=0;k<n;k++){const c=k>=n-2?'#ff2a2a':YEL;hex(base-k*21,11,k<lit?c:fade(c,0.22));}
   cv.text(fm(it.hi),cx-24*s,base-(n-1)*21+6,18,C.dim,{align:s>0?'right':'left',font:'bold'});cv.text(fm(it.lo),cx-24*s,base+6,18,C.dim,{align:s>0?'right':'left',font:'bold'});});
  return;}
 // (1.4.14, the user) the boxes nearer the hexagon, taller, their letters larger
 const box=[[100,136,1],[100,266,1],[988,136,-1],[988,266,-1]];
 box.forEach((b,i)=>{if(!want(f,'read'+'ABCD'[i])||!f.readouts[i])return;const [x,y,s]=b;cv.polyline([[x,y],[x+190*s,y],[x+220*s,y+30],[x+220*s,y+112],[x+30*s,y+112],[x,y+82],[x,y]],3,'#2a2f37');
  readout(cv,f.readouts[i],x+18*s,y+40,30,60,s>0?'left':'right');});
}
// Sport dial: a big round tachometer with a glow in the drive mode's colour (Sport red, Comfort blue, Eco sky blue) in the middle (0 at bottom left round to the end at
// the right, numbers from the redline in yellow, a yellow needle), the rpm in big digits inside it, the gear
// in a box under it and the drive mode below; side panels hold up to four readouts in boxes, with a
// segmented bar under each when the readouts are gauges.
const SD={cx:544,cy:228,R:204,a0:-130,a1:112,yellow:'#ffd21f',glow:'#ff2a1a',panel:'#0d1014',box:'#15191f',edge:'#2b313a'};
// The dial's colour follows the drive mode: Sport red, Comfort blue, Eco sky blue.
function sdTheme(drive){const m=String(drive||'');
 if(/ECO/.test(m))return {main:[64,200,255],trim:[110,214,255],deep:[2,12,18]};
 if(/SPORT/.test(m)||!m)return {main:[255,40,24],trim:[255,70,50],deep:[18,4,4]};
 return {main:[40,110,255],trim:[80,140,255],deep:[3,6,20]};}
const rgbA=(c,a)=>[c[0],c[1],c[2],Math.round(a)];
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
// Classic dial: a cream dial in a knurled chrome bezel on black (0 at lower left round to the end at
// lower right, a red band from the redline, a bronze needle on a chrome hub), "x1000 rpm" under the top
// numbers, a small temperature dial in a green window at the bottom (oil, C 50 - H 150 °C, red past 130),
// and up to four readouts in panels left and right.
const CL={cx:544,cy:230,R:184,a0:-128,a1:128,cream:'#efe6cf',ink:'#26231e',bronze:'#c88a4c',green:'#12312a',green2:'#0b211c',gold:'#b89a5e',red:'#c4241c',chrome:'#c9cdd2'};
// gauge mode: a vertical chrome-rimmed tube on the outer edge (side -1 left, 1 right), cream inside with black ticks
// and a red column (faint red to the top); a temperature gets the bulb (a thermometer); label and value on the inner side
function clTube(cv,it,side){
 // (1.4.14, the user: the tubes far from the clock) right beside the dial's bezel, their words on the outer side
 const tx=side<0?286:802,y0=70,y1=380,tw=30,al=side<0?'right':'left',ix=tx+side*30,bar=gb(it);
 rr(cv,tx-tw/2-4,y0-4,tw+8,y1-y0+8,(tw+8)/2,[150,156,164,255]);rr(cv,tx-tw/2-1,y0-1,tw+2,y1-y0+2,(tw+2)/2,[236,240,244,255]);rr(cv,tx-tw/2+2,y0+2,tw-4,y1-y0-4,(tw-4)/2,[218,206,174,255]);
 const t=isTemp(it);if(t){cv.circle(tx,y1+26,28,[150,156,164,255]);cv.circle(tx,y1+26,24,[236,240,244,255]);cv.circle(tx,y1+26,20,'#c8402a');}
 const ty0=y0+14,ty1=y1-6,hh=ty1-ty0;
 for(let k=0;k<=10;k++){const y=ty1-hh*k/10,l=k%5?5:9;cv.fillRect(tx-tw/2+3,y-1,l,2,'#2a2418');cv.fillRect(tx+tw/2-3-l,y-1,l,2,'#2a2418');}
 // the column: faint red to the top, red to the value; a temperature runs on into its bulb, the rest end in a rounded foot
 const fr=bar?clamp(it.frac,0,1):0;cv.fillRect(tx-5,ty0,10,hh,[200,64,42,60]);cv.fillRect(tx-5,ty1-hh*fr,10,hh*fr+(t?8:0),'#c8402a');if(t)cv.fillRect(tx-5,ty1,10,22,'#c8402a');
 const fm=v=>Math.abs(v)>=10?String(Math.round(v)):String(Math.round(v*10)/10);
 if(bar){cv.text(fm(it.hi),ix,ty0+8,20,'#cdbf98',{align:al,font:'bold'});cv.text(fm(it.lo),ix,ty1+6,20,'#cdbf98',{align:al,font:'bold'});}
 const lx=tx+side*44;
 cv.text(it.label,lx+2,182,26,[0,0,0,200],{align:al,font:'bold'});cv.text(it.label,lx,180,26,'#d8c99e',{align:al,font:'bold'});
 cv.text(it.value,lx+2,248,58,[0,0,0,200],{align:al,font:'bold'});cv.text(it.value,lx,246,58,it.tone==='hour'?HOUR:it.tone==='hot'?'#ff6a4a':it.tone==='cold'?'#7fc4ff':'#f3ead2',{align:al,font:'bold'});
 if(it.unit&&!/[°%:]/.test(it.value))cv.text(it.unit,lx,282,22,'#cdbf98',{align:al,font:'bold'});
}
// (1.5.39, the user: in text mode the names and numbers next to the clock) the label over its value, both aligned to the
// side facing the dial (side -1: a left panel, right-aligned; 1: a right panel, left-aligned), the unit after the value
function clPanel(cv,it,x,y,w,hh,side){
 if(!it)return;
 const toDial=side<0,ax=toDial?x+w-13:x+13,al=toDial?'right':'left',vs=54,us=21,tw=(t,z)=>cv.textWidth?cv.textWidth(String(t),z,{font:'bold'}):String(t).length*z*0.55;
 cv.text(it.label,ax+2,y+54,24,[0,0,0,200],{align:al,font:'bold'});cv.text(it.label,ax,y+52,24,'#d8c99e',{align:al,font:'bold'});
 const unitless=/[°%:]/.test(it.value)||!it.unit,col=it.tone==='hour'?HOUR:it.tone==='hot'?'#ff6a4a':it.tone==='cold'?'#7fc4ff':'#f3ead2',uw=unitless?0:tw(it.unit,us)+6;
 const vx=toDial?ax-uw:ax,ux=toDial?ax:ax+tw(it.value,vs)+6;
 cv.text(it.value,vx+2,y+114,vs,[0,0,0,200],{align:al,font:'bold'});cv.text(it.value,vx,y+112,vs,col,{align:al,font:'bold'});
 if(!unitless)cv.text(it.unit,ux,y+112,us,'#cdbf98',{align:toDial?'right':'left',font:'bold'});
}
// light from the top left: 1 facing it, 0 facing away (angle in degrees clockwise from 12)
const lit=a=>0.5+0.5*Math.cos((a+45)*Math.PI/180);
const mixc=(a,b,t)=>[0,1,2].map(k=>Math.round(a[k]+(b[k]-a[k])*t)).concat([255]);
function drawClassic(cv,f,h){
 const d=f.d,max=f.max,{cx,cy,R}=CL,A=v=>CL.a0+(CL.a1-CL.a0)*clamp(v,0,max)/max,pt=(a,r,x0,y0)=>[(x0||cx)+r*Math.sin(a*Math.PI/180),(y0||cy)-r*Math.cos(a*Math.PI/180)];
 const rpm=isNum(d.rpm)?clamp(d.rpm,0,max):0,q=cue(f),ko=language()==='ko';
 // the dial is a clock in Korean time and nothing else (the rpm only lights the alert lamp at the top)
 if(want(f,'gauge')&&f.sel!=='live'){
  // quilted green leather: each diamond lit on its upper-left edges, shaded on the lower-right ones
  // on black: the dial's shadow, then the knurled chrome bezel lit from the top left
  for(let k=0;k<3;k++)cv.circle(cx+6,cy+10,R+40-k*5,[0,0,0,50]);
  for(let a=0;a<360;a+=5){const L=lit(a+2.5);cv.arc(cx,cy,R+6,R+30,a,a+5.4,mixc([58,62,68],[236,240,244],L));}
  for(let k=0;k<120;k++){const a=k*3,L=lit(a),p=pt(a,R+9),q2=pt(a,R+27);cv.line(p[0],p[1],q2[0],q2[1],2,k%2?mixc([120,126,134],[255,255,255],L):mixc([30,33,37],[150,156,164],L));}
  for(let a=0;a<360;a+=6){const L=lit(a+3);cv.arc(cx,cy,R+30,R+33,a,a+6.4,mixc([20,22,25],[200,205,210],L));cv.arc(cx,cy,R+1,R+6,a,a+6.4,mixc([110,70,34],[236,184,120],1-L));}
  // the face: cream, lighter in the middle; a soft shadow under the bezel's top-left edge
  cv.circle(cx,cy,R,[218,206,174,255]);for(let k=1;k<6;k++)cv.arc(cx,cy,0,R-k*R/6,0,360,[255,252,240,46]);
  for(let k=0;k<3;k++)cv.arc(cx,cy,R-4-k*6,R,-150,60,[60,45,20,26]);
  // a clock face (Korean time): minute ticks (longer every five), the hours in the same embossed numerals
  for(let m=0;m<60;m++){const a=m*6;const major=m%5===0,p=pt(a,R-14),q2=pt(a,major?R-40:R-24);cv.line(p[0],p[1],q2[0],q2[1],major?5:2.2,CL.ink);}
  for(let k=1;k<=12;k++){const a=k*30,l=pt(a,R-68);cv.text(String(k),l[0]+1.5,l[1]+16.5,42,[255,255,255,120],{align:'center',font:'bold'});cv.text(String(k),l[0],l[1]+15,42,k===12?CL.red:CL.ink,{align:'center',font:'bold'});}
  cv.text(ko?'한국 시간':'KOREA TIME',cx,cy-60,19,'#5a5348',{align:'center',font:'bold',literal:true});
  // the glass: a faint highlight across the upper left
  for(let k=0;k<5;k++)cv.arc(cx,cy,R-40-k*14,R-34-k*14,-75,5,[255,255,255,Math.round(26-k*4)]);
 }
 if(want(f,'alert')&&rpm>50&&rpm>=f.cue.from){
  // the rpm alert: a domed lamp at the top of the dial, amber while counting in, red (flashing) at the shift
  const on=q.flash?q.on:true,base=q.flash?[220,36,28]:[255,160,30];
  const x=cx,y=cy-R+58;cv.circle(x,y,16,[60,48,30,255]);
  if(on){for(let k=0;k<5;k++)cv.circle(x,y,30-k*4,[base[0],base[1],base[2],Math.round(18+k*10)]);cv.circle(x,y,12,mixc(base,[255,255,255],0.15));cv.circle(x-4,y-4,4,[255,255,255,170]);}
 }
 if(want(f,'gauge')&&f.sel!=='face'){
  // the hands (Korean time): tapered bronze blades with a lit edge and their shadows, hour short and wide, minute
  // long; a thin red seconds hand with a counterweight; all on the domed chrome hub
  const t=f.clock||{h:10,m:10,s:0},hand=(a,L1,L0,w,c,edge)=>{const u=[Math.sin(a*Math.PI/180),-Math.cos(a*Math.PI/180)],n=[-u[1],u[0]];
   const blade=(ox,oy,cc)=>cv.quad([[cx+ox-u[0]*L0+n[0]*w*1.6,cy+oy-u[1]*L0+n[1]*w*1.6],[cx+ox+u[0]*L1+n[0]*w*0.3,cy+oy+u[1]*L1+n[1]*w*0.3],[cx+ox+u[0]*L1-n[0]*w*0.3,cy+oy+u[1]*L1-n[1]*w*0.3],[cx+ox-u[0]*L0-n[0]*w*1.6,cy+oy-u[1]*L0-n[1]*w*1.6]],cc);
   blade(5,7,[0,0,0,70]);blade(0,0,c);if(edge)cv.line(cx-u[0]*L0+n[0]*2,cy-u[1]*L0+n[1]*2,cx+u[0]*L1,cy+u[1]*L1,1.4,edge);};
  // 1.5.53 (the user: the hands hard to see on the HUD): thick and dark on the cream face, the seconds hand wider
  hand((t.h+t.m/60)*30,R*0.54,26,12,t.hour?HOUR_DARK:[34,24,16,255],[150,110,70,200]);
  hand((t.m+t.s/60)*6,R-26,30,9,t.hour?HOUR_DARK:[44,30,18,255],[150,110,70,220]);
  const sa=t.s*6,su=[Math.sin(sa*Math.PI/180),-Math.cos(sa*Math.PI/180)];
  cv.line(cx-su[0]*40+3,cy-su[1]*40+5,cx+su[0]*(R-20)+3,cy+su[1]*(R-20)+5,5,[0,0,0,70]);cv.line(cx-su[0]*40,cy-su[1]*40,cx+su[0]*(R-20),cy+su[1]*(R-20),5,[210,20,20,255]);cv.circle(cx-su[0]*32,cy-su[1]*32,9,[210,20,20,255]);
  cv.circle(cx+3,cy+4,24,[0,0,0,70]);for(let k=0;k<8;k++)cv.circle(cx-k*0.9,cy-k*0.9,22-k*2.4,mixc([92,98,106],[250,252,255],k/7));
 }

 if(f.readouts.length&&f.readouts[0].gauge)[0,1].forEach(i=>{if(want(f,'read'+'ABCD'[i])&&f.readouts[i])clTube(cv,f.readouts[i],i?1:-1);});
 else [[24,52,-1],[764,52,1],[24,252,-1],[764,252,1]].forEach((p,i)=>{if(want(f,'read'+'ABCD'[i])&&f.readouts[i])clPanel(cv,f.readouts[i],p[0],p[1],300,170,p[2]);});
}
// Luxury arc (for the HUD): a wide shallow gold arc across the top (rpm, 0 at the left), finely ticked, lit
// brighter up to the rpm with a glowing marker; the rpm in big gold digits under it; the gear in a gold pill
// between two fading rules; the drive mode spelt out below; gold pips over the number as the rpm alert;
// readouts left and right; two gold ribbons sweeping up at the lower corners. On the glass black is clear.
const LX={cx:544,cy:780,r:700,half:30,gold:[217,178,106],bright:[255,227,168],dim:[122,98,55]};
const lxc=(c,a)=>[c[0],c[1],c[2],Math.round(a===undefined?255:a)];
function drawLuxury(cv,f,h){
 const d=f.d,max=f.max,{cx,cy,r}=LX,A=v=>-LX.half+2*LX.half*clamp(v,0,max)/max,pt=(a,rr)=>[cx+rr*Math.sin(a*Math.PI/180),cy-rr*Math.cos(a*Math.PI/180)];
 const rpm=isNum(d.rpm)?clamp(d.rpm,0,max):0,q=cue(f),ko=language()==='ko';
 if(want(f,'gauge')){
  // the arc: a dim gold track, ticks every 250 rpm (taller each 1000 with its number above), the redline
  // section in amber, then the lit part to the rpm and a glowing marker
  cv.arc(cx,cy,r-3,r+3,-LX.half,LX.half,lxc(LX.dim,200));
  cv.arc(cx,cy,r-3,r+3,A(f.redline),LX.half,lxc([210,120,60],220));
  for(let v=0;v<=max+1;v+=250){const major=v%1000===0,a=A(v),p=pt(a,r+4),q2=pt(a,r+(major?26:12));cv.line(p[0],p[1],q2[0],q2[1],major?3:1.6,lxc(major?LX.gold:LX.dim,major?255:220));
   if(major){const l=pt(a,r+52);cv.text(String(v/1000),l[0],l[1]+12,40,lxc(v>=f.redline?[235,150,90]:LX.gold),{align:'center',font:'bold'});}}
  if(rpm>50){const hot=f.cue.shift?(f.blink?[255,90,60]:LX.gold):LX.bright;
   cv.arc(cx,cy,r-5,r+5,-LX.half,A(rpm),lxc(hot));cv.arc(cx,cy,r-12,r-5,-LX.half,A(rpm),lxc(hot,60));
   const a=A(rpm),p=pt(a,r-22),q2=pt(a,r+30);cv.line(p[0],p[1],q2[0],q2[1],12,lxc(LX.bright,50));cv.line(p[0],p[1],q2[0],q2[1],4,lxc([255,245,220]));}
  // gold ribbons at the lower corners: two strands each, the outer one bright
  [[1],[-1]].forEach(([s])=>{const X=x=>s>0?x:1088-x,B=(t,o)=>{const u=1-t;return [X(10+2*u*t*140+t*t*300)+o*s,u*u*466+2*u*t*462+t*t*404];};
   [[0,4,LX.gold,230],[18,2,LX.dim,200],[34,1.4,LX.dim,140]].forEach(([o,w,c,al])=>{const pts=[];for(let i=0;i<=24;i++)pts.push(B(i/24,o));cv.polyline(pts,w,lxc(c,al));});});
 }
 if(want(f,'alert')){
  // seven gold pips over the number: lit with the count-in, all red (flashing) at the shift point
  const n=7,lit=q.flash?n:Math.floor(q.p*n+1e-6);
  for(let i=0;i<n;i++){const x=cx+(i-3)*30,y=168,on=i<lit&&(!q.flash||q.on),c=q.flash?[255,70,50]:LX.bright;
   cv.quad([[x,y-7],[x+7,y],[x,y+7],[x-7,y]],on?lxc(c):lxc(LX.dim,150));}
 }
 if(want(f,'rpm')){
  const t=rpmText(d);cv.text(t,cx+3,338+4,172,[40,28,10,180],{align:'center',font:'bold'});cv.text(t,cx,338,172,lxc(f.cue.shift&&f.blink?[255,110,80]:LX.bright),{align:'center',font:'bold'});
  cv.text('rpm',cx,372,36,lxc(LX.gold),{align:'center',font:'bold',literal:true});
 }
 if(want(f,'gear')){
  // the gear in a gold pill between two rules that fade outwards
  const w=150,y=382,g=h.gearText(d)+(f.mode&&f.mode!==h.gearText(d)?'':'');
  cv.polyline([[cx-w/2+18,y],[cx+w/2-18,y],[cx+w/2,y+25],[cx+w/2-18,y+50],[cx-w/2+18,y+50],[cx-w/2,y+25],[cx-w/2+18,y]],2.4,lxc(LX.gold));
  for(let k=0;k<6;k++){const a=220-k*36;cv.line(cx-w/2-12-k*36,y+25,cx-w/2-12-(k+1)*36,y+25,2,lxc(LX.gold,a));cv.line(cx+w/2+12+k*36,y+25,cx+w/2+12+(k+1)*36,y+25,2,lxc(LX.gold,a));}
  cv.text((f.mode||'')+h.gearText(d),cx,y+41,42,lxc(LX.bright),{align:'center',font:'bold'});
 }
 if(want(f,'mode')){const m=String(f.drive||''),word=/SPORT/.test(m)?(ko?'스포츠':'SPORT'):/ECO/.test(m)?(ko?'에코 프로':'ECO PRO'):m?(ko?'컴포트':'COMFORT'):'';
  if(word)cv.text(ko?word:word.split('').join(' '),cx,470,36,lxc(LX.gold),{align:'center',font:'bold',literal:true});}
 // readouts: two left and two right, under the arc's ends
 // (1.4.14, the user: much room) the readouts' letters much larger
 [[70,236,'left'],[1018,236,'right'],[70,352,'left'],[1018,352,'right']].forEach((p,i)=>{const it=f.readouts[i];if(!it||!want(f,'read'+'ABCD'[i]))return;
  cv.text(it.label,p[0],p[1],34,lxc(LX.gold,230),{align:p[2],font:'bold'});cv.text(it.value,p[0],p[1]+66,68,it.tone==='hour'?HOUR:lxc(LX.bright),{align:p[2],font:'bold'});});
}
// Sport HUD: four yellow and three red pips, a long slanted segment bar 0..max with the scale under it,
// the gear big inside a stepped frame, the rpm big under it, the drive mode at the foot, readouts left/right.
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
// Tyres & trip (cluster only): the car from above, nose up, gear and drive mode in its middle, each tyre's
// temperature (colour: cold blue, warm green, hot yellow, very hot red) and pressure in psi beside it, and up to
// four auxiliary items underneath (two with bars in gauge mode).
const TY={cx:544,cy:176,hw:64,hh:150,psi:14.5038};
function tyreCol(t){return !isNum(t)?'#5d6b7c':t<20?'#3aa0ff':t<45?'#2fd27a':t<75?'#ffcf33':'#ff4a3a';}
function rr(cv,x,y,w,h,r,c){cv.fillRect(x+r,y,w-2*r,h,c);cv.fillRect(x,y+r,r,h-2*r,c);cv.fillRect(x+w-r,y+r,r,h-2*r,c);
 [[x+r,y+r],[x+w-r,y+r],[x+r,y+h-r],[x+w-r,y+h-r]].forEach(p=>cv.circle(p[0],p[1],r,c));}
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
// Car (cluster only): a big picture of a car seen from behind at night in the middle, doing what the car does
// (car-meter.js: driving on, flames when accelerating, brake lamps, a drift either way, reversing); a slim rpm
// bar under it, the gear on the left, the rpm on the right, and along the bottom a small G meter and up to four
// readouts (power, torque, G, ... as chosen; two with bars in gauge mode).
// The drive mode colours it (as the Sport dial): Sport red with a neon frame round the picture, Comfort blue, Eco sky blue.
const CAR={x:254,y:8,w:580,h:326};
function carMode(drive){const m=String(drive||''),ko=language()==='ko';
 if(/SPORT/.test(m))return {sport:true,word:/PLUS/.test(m)?(ko?'스포츠+':'SPORT+'):(ko?'스포츠':'SPORT')};
 if(/ECO/.test(m))return {sport:false,word:ko?'에코 프로':'ECO PRO'};return {sport:false,word:m?(ko?'컴포트':'COMFORT'):''};}
function drawCar(cv,f,h){
 const d=f.d,max=f.max,q=cue(f),g=f.g||{},th=sdTheme(f.drive),dm=carMode(f.drive),main=rgbA(th.main,255);
 if(want(f,'carpic')){if(cv.reserve)cv.reserve(CAR.x-10,CAR.y-6,CAR.w+20,CAR.h+12);if(f.car&&typeof cv.picture==='function')cv.picture(f.car,CAR.x,CAR.y,CAR.w,CAR.h);
  // a frame in the drive mode's colour: a glowing neon one in Sport, a thin line otherwise (none on the HUD,
  // where the car stands alone on the glass)
  if(!(f.car&&f.car.set==='hud')){const x0=CAR.x-4,y0=CAR.y-2,x1=CAR.x+CAR.w+4,y1=CAR.y+CAR.h+2,c=18,fr=[[x0+c,y0],[x1-c,y0],[x1,y0+c],[x1,y1-c],[x1-c,y1],[x0+c,y1],[x0,y1-c],[x0,y0+c],[x0+c,y0]];
  (dm.sport?[[12,rgbA(th.main,30)],[6,rgbA(th.main,70)],[2.4,rgbA(th.trim,255)]]:[[2,rgbA(th.main,150)]]).forEach(([w,col])=>cv.polyline(fr,w,col));}}
 if(want(f,'gauge')){
  // slim segmented rpm bar: the drive mode's colour in Sport (white otherwise), then the count-in colours, flashing at the shift point
  const n=40,pitch=CAR.w/n,r=isNum(d.rpm)?clamp(d.rpm,0,max):0,lo=dm.sport?main:'#e8edf3';
  for(let i=0;i<n;i++){const v=(i+0.5)/n*max,on=v<=r,col=tier(f,v,lo,h.P.mid,h.P.high),fl=on&&q.flash;
   cv.fillRect(CAR.x+i*pitch+1,346,pitch-3,14,fl?(q.on?h.P.flash:C.off):on?col:v>=f.redline?C.redDim:C.off);}
 }
 if(want(f,'gear')){cv.text(language()==='ko'?'기어':'GEAR',128,92,32,dm.sport?main:C.dim,{align:'center',font:'bold',literal:true});cv.text(h.gearText(d),128,246,150,C.text,{align:'center',font:h.gearFont(f.opts)});}
 if(want(f,'mode')){if(f.mode)cv.text(f.mode,196,128,34,C.accent,{font:'bold'});
  // the drive mode spelt out under the rpm, in its colour
  if(dm.word)cv.text(dm.word,960,270,dm.sport?36:28,main,{align:'center',font:'bold',literal:true,spacing:dm.sport?3:1});}
 if(want(f,'rpm')){cv.text(rpmText(d),960,176,64,q.flash&&q.on?h.P.flash:evCol(f,dm.sport?main:C.text),{align:'center',font:'bold'});if(!f.ev)cv.text('rpm',960,214,24,C.dim,{align:'center',font:'bold',literal:true});}
 if(want(f,'gmeter')){const cx=128,cy=416;ring(cv,cx,cy,54,3,'#2a3039');ring(cv,cx,cy,27,2,'#1f252d');cv.line(cx-54,cy,cx+54,cy,2,'#1f252d');cv.line(cx,cy-54,cx,cy+54,2,'#1f252d');
  const lat=isNum(g.lat)?clamp(g.lat,-1.2,1.2):0,lon=isNum(g.long)?clamp(g.long,-1.2,1.2):0;cv.circle(cx+lat*48,cy-lon*48,9,'#ffd522');
  cv.text(isNum(g.total)?g.total.toFixed(2)+' G':'-- G',cx,344,38,'#ffd522',{align:'center',font:'bold'});}
 const list=f.readouts||[],gauges=list.length&&list[0].gauge,n=gauges?2:4,x0=250,w=(1068-x0)/n;
 for(let i=0;i<n;i++){const it=list[i],id='read'+'ABCD'[i];if(!want(f,id)||!it)continue;const mid=x0+w*(i+0.5);
  // (1.4.13, the user: too small to read) larger label and figures
  cv.text(it.label,mid,400,36,C.dim,{align:'center',font:'bold'});
  cv.text(it.value,mid,gauges?450:468,gauges?56:68,it.tone==='hour'?HOUR:it.tone==='hot'?'#ff5a3a':it.tone==='cold'?'#5ab0ff':C.text,{align:'center',font:'bold'});
  if(gauges&&gb(it)){if(isTemp(it))thermo(cv,mid-150,464,300,10,it.frac,it.tone==='hot'?h.P.high:h.P.low,{glass:C.soft});else slants(cv,mid-150,458,300,14,16,6,it.frac,(k,m)=>k>=m-3?h.P.high:h.P.low,null,3);}}
}
// Calm clock (1.3.71): the time, big and thin, its date under it, then up to four readouts in quiet figures; the gear,
// the speed and the drive mode small at the top. The rpm stays out of sight until 1500 rpm before the shift point,
// then a thin bar fills above the clock (sky blue, amber, red; flashing at the shift point). Cool (white on blue-black)
// or warm (cream) tones; on the HUD the dim figures are a little brighter, as the glass needs.
const CALM={cool:{text:'#e9eef5',dim:'#7d8896',rule:'#262d36',accent:'#8fd3ff',off:'#151a20'},warm:{text:'#f6ead8',dim:'#a3917a',rule:'#2f2820',accent:'#ffcf8a',off:'#1a1510'}};
const WEEK_KO=['일','월','화','수','목','금','토'],WEEK_EN=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON_EN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function drawCalm(cv,f,h){
 const hud=f.display!=='cluster',T=Object.assign({},CALM[f.tone]||CALM.cool,hud?{dim:'#b4bfcc',rule:'#5b6672',off:'#3a434d'}:{}),cx=544,ko=language()==='ko',q=cue(f),d=f.d;
 if(want(f,'gauge')){const from=f.cue.from,r=isNum(d.rpm)?d.rpm:0;
  if(cv.reserve)cv.reserve(cx-290,98,640,18);
  if(r>=from){const t=clamp((r-from)/Math.max(1,f.cue.at-from),0,1),w=580,x0=cx-w/2,n=30,lit=q.flash&&!q.on;
   for(let i=0;i<n;i++){const on=i/n<t,c=i/n>0.8?'#ff5a4a':i/n>0.5?'#ffb43a':T.accent;cv.fillRect(x0+i*w/n+1,100,w/n-3,9,on&&!lit?c:T.off);}
   cv.text(rpmText(d),cx+w/2+12,112,24,t>0.8?'#ff5a4a':T.dim,{align:'left',font:'num',literal:true});}}
 if(want(f,'clock')&&f.clock){const c=f.clock,hh=String(c.h).padStart(2,'0')+':'+String(c.m).padStart(2,'0');
  // (1.3.104, the user: too thin to read) the bold face, drawn a little apart a few times to be thicker still
  // (1.6.105) as nixie digits once: their own wire and glow
  const one=typeof f.nixie==='number'&&!f.measure,wx=one?0:2,wy=one?0:1;for(let dx=-wx;dx<=wx;dx+=1)for(let dy=-wy;dy<=wy;dy+=1)cv.text(hh,cx+dx,250+dy,150,c.hour?HOUR:T.text,{align:'center',font:'bold',literal:true});
  const date=c.mo?(ko?c.mo+'월 '+c.day+'일 '+WEEK_KO[c.wd]+'요일':WEEK_EN[c.wd]+' '+c.day+' '+MON_EN[c.mo-1]):'';
  if(date)cv.text(date,cx,300,42,T.dim,{align:'center',font:'bold',literal:true});
  cv.fillRect(cx-200,316,400,7,modeCol(f,T.rule));}
 // (1.4.13, the user: the readouts too small) larger
 if(want(f,'speed')){if(cv.reserve)cv.reserve(cx-130,28,260,66);if(isNum(f.speed))cv.text(f.speed+' km/h',cx,84,52,T.dim,{align:'center',font:'bold',literal:true});}
 const list=f.readouts||[],n=Math.min(4,list.length);
 for(let i=0;i<n;i++){const it=list[i],id='read'+'ABCD'[i];if(!want(f,id)||!it)continue;const x=cx+(i-(n-1)/2)*(n>3?200:240);
  cv.text(it.value,x,394,76,it.tone==='hour'?HOUR:it.tone==='hot'?'#ff6a52':it.tone==='cold'?'#7cc2ff':T.text,{align:'center',font:'bold',literal:true});
  cv.text(it.label,x,440,44,T.dim,{align:'center',font:'bold',literal:true});}
}
// Retro VU meters (1.3.72, cluster): two lit cream meters as on a hi-fi amplifier, the rpm and the first readout
// (boost, torque ... as chosen; without one the rpm meter alone, centred), the drive mode, the gear and the clock under
// them. In the red zone the needle's tip turns red and the PEAK lamp lights (flashing at the shift point).
const VU={face:'#f1d9a6',ink:'#3a2a18',ink2:'#6b5638',red:'#c8261e',hot:'#ff2a1a',bezel:'#2a2016',lamp:'#5a1810',under:'#c9a46a',
 pt:(cx,cy,r,a)=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)]};
function rrect(cv,x,y,w,h,r,c){cv.fillRect(x+r,y,w-2*r,h,c);cv.fillRect(x,y+r,r,h-2*r,c);cv.fillRect(x+w-r,y+r,r,h-2*r,c);[[x+r,y+r],[x+w-r,y+r],[x+r,y+h-r],[x+w-r,y+h-r]].forEach(p=>cv.circle(p[0],p[1],r,c));}
function vuMeter(cv,x,y,frac,redFrac,labels,title,unit,value,lit){
 const w=440,h=300,cx=x+w/2,cy=y+h*0.92,R=h*0.72,a0=-50,a1=50,A=t=>a0+(a1-a0)*clamp(t,0,1),P=VU.pt;
 if(cv.reserve)cv.reserve(x-6,y-6,w+12,h+12);
 rrect(cv,x-6,y-6,w+12,h+12,14,VU.bezel);rrect(cv,x,y,w,h,10,VU.face);
 cv.arc(cx,cy,R-2,R+2,a0,A(redFrac),VU.ink);cv.arc(cx,cy,R-2,R+6,A(redFrac),a1,VU.red);
 const n=labels.length-1;
 for(let i=0;i<=n*2;i++){const t=i/(n*2),a=A(t),red=t>=redFrac-1e-6,p1=P(cx,cy,R,a),p2=P(cx,cy,R+(i%2?10:18),a);cv.line(p1[0],p1[1],p2[0],p2[1],2,red?VU.red:VU.ink);
  if(i%2===0){const p=P(cx,cy,R+34,a);cv.text(labels[i/2],p[0],p[1]+9,28,red?VU.red:VU.ink,{align:'center',font:'num',literal:true});}}
 cv.text(title,cx,y+h*0.62,36,VU.ink,{align:'center',font:'bold',literal:true,spacing:4});
 cv.text(unit,cx,y+h*0.62+30,26,VU.ink2,{align:'center',font:'bold',literal:true});
 if(value)cv.text(value,x+26,y+h-16,42,VU.ink2,{font:'num',literal:true});
 const a=A(frac),tip=P(cx,cy,R+12,a),base=P(cx,cy,18,a),hot=frac>=redFrac;
 cv.line(base[0],base[1],tip[0],tip[1],3,hot?VU.red:'#1b140c');if(hot){const t1=P(cx,cy,R-14,a);cv.line(t1[0],t1[1],tip[0],tip[1],5,VU.hot);}
 cv.circle(cx,cy,14,'#1b140c');cv.circle(cx,cy,6,VU.ink2);
 cv.circle(x+w-30,y+28,8,lit?'#ff3a24':VU.lamp);cv.text(language()==='ko'?'피크':'PEAK',x+w-44,y+35,20,VU.ink2,{align:'right',font:'bold',literal:true});
}
function drawVu(cv,f,h){
 const d=f.d,max=f.max,q=cue(f),list=f.readouts||[],it=list[0],two=!!it,ko=language()==='ko';
 if(want(f,'gauge')){const r=isNum(d.rpm)?clamp(d.rpm,0,max):0,top=Math.ceil(max/1000),labels=[];for(let i=0;i<=top;i++)labels.push(String(i));
  vuMeter(cv,two?70:324,56,r/(top*1000),f.redline/(top*1000),labels,'RPM','×1000',null,(q.flash&&q.on)||r>=f.redline);}
 if(two&&want(f,'readA')){const lo=isNum(it.lo)?it.lo:0,hi=isNum(it.hi)?it.hi:1,labels=[];
  for(let i=0;i<=5;i++){const v=lo+(hi-lo)*i/5;labels.push(Math.abs(hi-lo)>=20?String(Math.round(v)):v.toFixed(1));}
  vuMeter(cv,578,56,isNum(it.frac)?it.frac:0,0.8,labels,it.label,it.unit||'',it.value,isNum(it.frac)&&it.frac>=0.8);}
 // (1.4.13, the user: the row under the meters too small) the gear, the drive mode and the clock larger
 if(want(f,'gear')){if(cv.reserve)cv.reserve(470,366,148,110);cv.text(h.gearText(d),544,456,104,VU.face,{align:'center',font:'num',literal:true});}
 if(want(f,'mode')){const dm=carMode(f.drive);if(cv.reserve)cv.reserve(190,386,280,80);if(dm.word)cv.text(dm.word,330,450,64,VU.under,{align:'center',font:'bold',literal:true,spacing:3});}
 if(want(f,'clock')&&f.clock){if(cv.reserve)cv.reserve(620,386,280,80);cv.text(String(f.clock.h).padStart(2,'0')+':'+String(f.clock.m).padStart(2,'0'),760,452,68,f.clock.hour?HOUR:VU.under,{align:'center',font:'num',literal:true});}
}
// Navigation focus (1.3.72, cluster): the turn big in the middle (the HUD's own arrows, three times their size), its
// distance and description over it, the lanes and the turn after it under it; a small rpm ring on the left, the gear
// and speed on the right. Without guidance the speed takes the middle.
const NF={blue:'#45b8ff',text:'#eef3f8',dim:'#7b8796',ring:'#1c242e',lane:'#141a21',laneOn:'#16405e',laneBest:'#23709f'};
const TURN_KO={LEFT:'좌회전',RIGHT:'우회전',SLIGHT_LEFT:'왼쪽 방향',SLIGHT_RIGHT:'오른쪽 방향',SHARP_LEFT:'급좌회전',SHARP_RIGHT:'급우회전',STRAIGHT_ON:'직진',UTURN_LEFT:'유턴',UTURN_RIGHT:'유턴',ROUNDABOUT:'회전교차로',KEEP_LEFT:'왼쪽 유지',KEEP_RIGHT:'오른쪽 유지',LANE_LEFT:'왼쪽 차로',LANE_RIGHT:'오른쪽 차로'};
function navArrow(cv,state,x,y,s,color){const N=require('./nav-draw'),m=p=>[x+p[0]*s,y+p[1]*s];
 return N.arrow({art:(n,ax,ay,w,h,o)=>typeof cv.art==='function'?cv.art(n,x+ax*s,y+ay*s,w*s,h*s,o):require('./hud-art').paint(cv,n,x+ax*s,y+ay*s,w*s,h*s,o),arc:(ax,ay,r0,r1,a0,a1,c,o)=>cv.arc(x+ax*s,y+ay*s,r0*s,r1*s,a0,a1,c,o),polyline:(pts,w,c)=>cv.polyline(pts.map(m),w*s,c),quad:(pts,c)=>cv.quad(pts.map(m),c),text:(t,tx,ty,size,c,o)=>cv.text(t,x+tx*s,y+ty*s,size*s,c,Object.assign({literal:true},o))},state,color);}
function drawNavFocus(cv,f,h){
 // (1.4.13, the user: the gear, the rpm and the guidance too small, too far apart) the three drawn closer to the middle
 // and larger: the rpm ring at x 236, the guidance 344-744, the speed and the gear at x 860
 const d=f.d,n=f.nav,ko=language()==='ko',max=f.max,L=222,M=544,Rx=840;
 if(want(f,'nav')){if(cv.reserve)cv.reserve(344,24,400,452);
  if(n){let size=92;while(size>40&&cv.textWidth(n.distanceText,size,{font:'num',literal:true})>396)size--;
   cv.text(n.distanceText||'',M,110,size,NF.text,{align:'center',font:'num',literal:true});
   const hw=/^HIGHWAY_(IN|OUT)/.exec(n.branchType||''),desc=(hw?(hw[1]==='OUT'?(ko?'고속도로 진출':'Highway exit'):(ko?'고속도로 진입':'Highway entry'))+(n.description?' · ':''):'')+(n.description||'');
   let line=desc;while(line.length>2&&cv.textWidth(line,42,{font:'bold',literal:true})>396)line=line.slice(0,-2);
   if(line)cv.text(line,M,158,42,NF.dim,{align:'center',font:'bold',literal:true});
   const s=n.lanes&&n.lanes.length?1.75:2.15,road=require('./nav-road').picture;
   // (1.7.55) the HUD's own picture of the turn, junctions and highways too
   if(!road(cv,n,NF.blue,NF.text,M-52*s,166,s))road(cv,{maneuver:'STRAIGHT_ON',arrowStyle:n.arrowStyle},NF.blue,NF.text,M-52*s,166,s);
   if(n.lanes&&n.lanes.length){const k=n.lanes.length,bw=Math.min(88,396/k-10),x0=M-(k*(bw+10)-10)/2;
    n.lanes.forEach((l,i)=>{const x=x0+i*(bw+10);rrect(cv,x,358,bw,66,8,l.best?NF.laneBest:l.on?NF.laneOn:NF.lane);navArrow(cv,{maneuver:l.d,arrowStyle:n.arrowStyle},x+bw/2-52*0.5,362,0.5,l.on?NF.blue:NF.dim);});}
   if(n.then){const w=ko?(TURN_KO[n.then.maneuver]||'안내'):String(n.then.maneuver).toLowerCase().replace(/_/g,' ');cv.text((ko?'그다음 ':'Then ')+w+(isNum(n.then.gap)?' '+n.then.gap+' m':''),M,466,40,NF.dim,{align:'center',font:'bold',literal:true});}}
  else{cv.text(isNum(f.speed)?String(f.speed):'--',M,290,150,NF.text,{align:'center',font:'num',literal:true});cv.text('km/h',M,340,40,NF.dim,{align:'center',font:'bold',literal:true});
   cv.text(ko?'길안내 없음':'No route guidance',M,410,36,NF.dim,{align:'center',font:'bold',literal:true});}}
 if(want(f,'gauge')){const r=isNum(d.rpm)?clamp(d.rpm,0,max):0,A=v=>-130+260*clamp(v/max,0,1),q=cue(f);if(cv.reserve)cv.reserve(L-134,116,268,268);
  cv.arc(L,250,118,130,-130,130,NF.ring);cv.arc(L,250,118,130,A(f.redline),130,'#3a1416');if(r>0)cv.arc(L,250,118,130,-130,A(r),r>=f.redline||q.flash&&q.on?'#ff4a3a':NF.blue);
  cv.text(rpmText(d),L,274,80,NF.text,{align:'center',font:'num',literal:true});cv.text('rpm',L,320,46,NF.dim,{align:'center',font:'bold',literal:true});}
 if(want(f,'speed')){if(cv.reserve)cv.reserve(Rx-120,214,240,150);if(n){cv.text(isNum(f.speed)?String(f.speed):'--',Rx,306,124,NF.text,{align:'center',font:'num',literal:true});cv.text('km/h',Rx,352,48,NF.dim,{align:'center',font:'bold',literal:true});}}
 if(want(f,'gear'))cv.text(h.gearText(d),Rx,192,124,NF.text,{align:'center',font:'num',literal:true});
}
// G-G trail (1.3.72): the sideways and forward G of the last 2.5 s left as a fading tail over rings at 0.4, 0.8 and 1.2 G,
// so a corner draws its shape; this drive's highest left, right and braking G under it, the G now on the right. Around
// it the rpm as a ring of segments (amber, then yellow and red towards the shift point); the gear and speed on the left.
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
// Readouts only (1.3.107, a user's request: oil, coolant and gearbox oil on their own): the chosen auxiliary items big, one
// row for one to three (with their thermometer / bar in gauge mode), two by two for four; the gear small in the top
// corner; the rpm only as a thin bar that comes up 1500 rpm before the shift point (flashing at it). Hot red, cold blue.
function drawAux(cv,f,h){
 const hud=f.display!=='cluster',dim=hud?'#b4bfcc':C.dim,d=f.d,q=cue(f);
 if(want(f,'gauge')){const from=f.cue.from,r=isNum(d.rpm)?d.rpm:0,w=680,x0=204;if(cv.reserve)cv.reserve(x0,26,w,18);
  if(r>=from){const t=clamp((r-from)/Math.max(1,f.cue.at-from),0,1),n=34;
   for(let i=0;i<n;i++){const on=i/n<t,c=i/n>0.8?h.P.high:i/n>0.5?h.P.mid:h.P.low;cv.fillRect(x0+i*w/n+1,30,w/n-3,10,on?(q.flash?(q.on?h.P.flash:C.off):c):C.off);}}}
 const list=f.readouts||[],n=Math.min(4,list.length);
 const grid=n>3,cols=grid?2:Math.max(1,n),x0=120,x1=1048,y0=grid?70:110,cw=(x1-x0)/cols,ch=grid?200:360,vs=grid?100:n===3?136:156,ls=grid?30:36;
 for(let i=0;i<n;i++){const it=list[i],id='read'+'ABCD'[i];if(!want(f,id)||!it)continue;
  const cx=x0+cw*((i%cols)+0.5),top=y0+ch*Math.floor(i/cols),col=it.tone==='hour'?HOUR:it.tone==='hot'?'#ff5a3a':it.tone==='cold'?'#5ab0ff':C.text;
  cv.text(it.label,cx,top+ls+6,ls,dim,{align:'center',font:'bold'});
  cv.text(it.value,cx,top+ls+16+vs,vs,col,{align:'center',font:'bold'});
  {const lw=Math.min(cw-60,240),ly=top+ls+vs+(gb(it)?66:grid?28:38);cv.fillRect(cx-lw/2,ly,lw,7,modeCol(f,dim));}
  if(gb(it)){const bw=Math.min(cw-60,420),by=top+ls+44+vs;
   if(isTemp(it))thermo(cv,cx-bw/2,by,bw,12,it.frac,it.tone==='hot'?h.P.high:h.P.low,{glass:C.soft});
   else slants(cv,cx-bw/2,by-4,bw,16,20,6,it.frac,(k,m)=>k>=m-3?h.P.high:h.P.low,null,3);}}
}
// Compass (1.4.20, the user): a heading tape across the top (N red; the 45 degree names, every 15 degrees a number, fading
// towards its ends), the heading under a pointer in a box (245° SW), the readouts in a row under it. The heading is the GPS
// track (compass-heading.js): '--' until the car has moved, the last one dimmed while it stands.
// (Korean: 북, 북동 ... as the Korean app's other words; English N, NE ...)
const DIRS=['N','NE','E','SE','S','SW','W','NW'],DIRS_KO=['북','북동','동','남동','남','남서','서','북서'],dirs=()=>language()==='ko'?DIRS_KO:DIRS,dirName=d=>dirs()[Math.round((((d%360)+360)%360)/45)%8];
function drawCompass(cv,f){
 const hud=f.display!=='cluster',cx=544,T='#f4f7fb',DM=hud?'#b4bfcc':'#8d97a4',A=modeCol(f,'#ff7a2a'),RED='#ff4a3a',TK=hud?'#dfe6ee':'#c8d2df';
 const hd=f.heading||{},deg=isNum(hd.deg)?((hd.deg%360)+360)%360:null,dim=deg===null||!!hd.stale;
 if(want(f,'compass')){const y0=150,span=120,pxd=920/span,H0=deg===null?0:deg;if(cv.reserve)cv.reserve(cx-470,40,940,120);
  cv.line(cx-460,y0,cx+460,y0,2,fade(DM,0.5));
  for(let dd=Math.ceil((H0-span/2)/5)*5;dd<=H0+span/2;dd+=5){const x=cx+(dd-H0)*pxd,a=(1-Math.abs(dd-H0)/(span/2)*0.75)*(dim?0.5:1),v=((dd%360)+360)%360,major=v%15===0;
   cv.line(x,y0,x,y0-(major?30:14),major?5:3,fade(TK,a));
   if(v%45===0){const n=dirs()[v/45];cv.text(n,x,y0-44,v%90?44:56,fade(v===0?RED:T,a),{align:'center',font:'bold',literal:true});}
   else if(major)cv.text(String(v),x,y0-44,34,fade(DM,a),{align:'center',font:'num',literal:true});}}
 if(want(f,'heading')){const bw=360,bh=112,bx=cx-bw/2,by=190;if(cv.reserve)cv.reserve(bx-6,156,bw+12,bh+40);
  cv.quad([[cx-22,186],[cx+22,186],[cx,160],[cx,160]],A);
  cv.fillRect(bx,by,bw,bh,fade('#ffffff',hud?0.08:0.05));[[bx,by,bx+bw,by],[bx+bw,by,bx+bw,by+bh],[bx+bw,by+bh,bx,by+bh],[bx,by+bh,bx,by]].forEach(l=>cv.line(l[0],l[1],l[2],l[3],4,A));
  if(deg===null)cv.text('--',cx,by+86,84,fade(T,0.6),{align:'center',font:'num',literal:true});
  else{cv.text(Math.round(deg)%360+'°',cx-40,by+86,84,fade(T,dim?0.55:1),{align:'center',font:'num',literal:true});cv.text(dirName(deg),cx+118,by+84,56,fade(A,dim?0.55:1),{align:'center',font:'bold',literal:true});}}
 const list=f.readouts||[],n=Math.min(4,list.length);
 for(let i=0;i<n;i++){const it=list[i],id='read'+'ABCD'[i];if(!want(f,id)||!it)continue;const x=cx+(i-(n-1)/2)*(n>3?230:260);
  cv.text(it.label,x,362,40,DM,{align:'center',font:'bold',literal:true});
  cv.text(it.value,x,438,72,it.tone==='hour'?HOUR:it.tone==='hot'?'#ff6a52':it.tone==='cold'?'#7cc2ff':T,{align:'center',font:'bold',literal:true});}
}
// (1.5.43+, the user: a BMW-style fuel economy gauge on the HUD) Pedal gauge: this car sends no km/L (economy.log, 2026-12-05:
// the trip computer and the consumption history all zeros), so the bar is the accelerator pedal (0-100 %, over 75 orange),
// and the segment on the right with the battery lights cyan while the car recuperates (foot off: Efficiencytainment
// statusPowerRelativRecuperation not 0), as the BMW gauge's charging segment. f.eco: {pedal (0-100 or null), recup}.
// The gear on the left is its own element (hidden in Position / size when not wanted).
const ECO={bar:'#b2b2b2',hot:'#ffaa3c',off:'#383838',frame:'#ffffff',zone:'#163a46',zoneOn:'#18dcff',dim:'#cdcdcd'};
function battery(cv,x,y,s,c){const k=s/26;cv.fillRect(x,y+3*k,26*k,2*k,c);cv.fillRect(x,y+16*k,26*k,2*k,c);cv.fillRect(x,y+3*k,2*k,15*k,c);cv.fillRect(x+24*k,y+3*k,2*k,15*k,c);
 cv.fillRect(x+4*k,y,4*k,3*k,c);cv.fillRect(x+18*k,y,4*k,3*k,c);cv.fillRect(x+5*k,y+9.5*k,5*k,2*k,c);cv.fillRect(x+16*k,y+9.5*k,5*k,2*k,c);cv.fillRect(x+17.5*k,y+8*k,2*k,5*k,c);}
// (1.5.46, the user: the readouts chosen did not show on the Pedal gauge) the Pedal / Fuel economy gauges' readouts: up
// to four in a row under the scale, left of the big number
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
// (1.5.46, the user's picture of the BMW gauge) Fuel economy gauge: the bar is the live km/L on 0-60 (ticks at 15 / 30 / 45),
// full while the fuel is cut; the trip average a white line across it with its Ø number above; the live number at the
// right (99.9 while the fuel is cut, -- standing); the charging segment as in the Pedal gauge.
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
// (1.5.53, the user's choice of the two drafts) Music: the cover picture at the left (a note on a dark square until it
// comes), the title big, the artist under it, the source in red; the gear at the left as in the gauges
// (1.6.45, the user) the Music layout with the song's lyrics (lyrics.js), in the same room: the cover with the line now and
// the next one, or the line now big in the middle; between the words three dots that light up in the last three seconds.
// The song's name small, the song time as a bar without figures.
// (1.6.45, the user: to choose from) the look 'full': the cover as tall as the layout, its blurred self at both sides
// (cover-fill.js, as on the cluster), a little darker for the night; no lyrics, no time, so drawn once for each song
const FULL_H=326,FULL_DIM=0.8;let fullPic={src:null,w:0,img:null};
function drawFull(cv,f,m,x,y,MD){
 const W=1080-x;
 if(f.cover&&f.cover.seq===-1){MD.sampleBack(cv,x,y,W,FULL_H,0.4);MD.sampleArt(cv,x+(W-FULL_H)/2,y,FULL_H,FULL_H,FULL_DIM);}   // (1.6.48) the sample: shapes
 else{if(!fullPic.img||fullPic.src!==f.cover||fullPic.w!==W){const w=W>>1,h=FULL_H>>1,p=require('./cover-fill').picture(f.cover,w,h).d,rgb=Buffer.alloc(w*h*3);for(let j=0,o=0;o<rgb.length;j+=4,o+=3){rgb[o]=p[j]*FULL_DIM;rgb[o+1]=p[j+1]*FULL_DIM;rgb[o+2]=p[j+2]*FULL_DIM;}
  fullPic={src:f.cover,w:W,img:{seq:'full'+(f.cover?f.cover.seq:'-'),w,h,rgb}};}
 if(typeof cv.cover==='function')cv.cover(fullPic.img,x,y,W,FULL_H);}
 const o={font:'bold',literal:true,align:'right'},tw=(W-FULL_H)/2-34,xr=x+(W-FULL_H)/2-18,p=[[50,2],[42,3],[36,4]].find(q=>MD.wrap(cv,m.title,q[0],tw,o,99).length<=q[1])||[36,4],rows=MD.wrap(cv,m.title,p[0],tw,o,p[1]),st=Math.round(p[0]*1.1);
 rows.forEach((t,i)=>cv.text(t,xr,y+54+i*st,p[0],m.playing?C.text:ECO.dim,o));cv.text(MD.fit(cv,m.artist,36,tw,o),xr,y+54+(rows.length-1)*st+48,36,ECO.dim,o);
}
// (1.6.50) the cover's colour (music-draw.js tint) for the song's line and the lyrics line now (a title in its place stays white)
const lineCol=(m,f)=>!m.playing?ECO.dim:modeCol(f,m.tint?m.tint.line:[230,40,40,255]),wordCol=m=>!m.playing?ECO.dim:m.tint&&m.tint.word&&!m.lyrics.name?m.tint.word:C.text;
// the looks without the cover: three lines (before, now, next), or the line now alone, as big as it fits
function drawWords(cv,m,x,y,MD){
 const l=m.lyrics,W=1080-x,cx=x+W/2,o={font:'bold',literal:true,align:'center'},on=wordCol(m),three=l.style==='lines',mid=y+(three?170:163);
 const S=three?[[76,1],[64,1],[54,2]]:[[112,1],[100,1],[88,1],[88,2],[70,3]];
 if(l.now){const p=S.find(q=>MD.wrap(cv,l.now,q[0],W,o,99).length<=q[1])||S[S.length-1],r=MD.wrap(cv,l.now,p[0],W,o,p[1]),st=Math.round(p[0]*1.1);r.forEach((t,i)=>cv.text(t,cx,mid-(r.length-1)*st/2+p[0]*0.36+i*st,p[0],on,o));}
 else if(l.dots!==null)for(let i=0;i<3;i++)cv.circle(cx-52+i*52,mid,13,i<l.dots?on:[70,72,80,255]);
 if(three){if(l.prev)cv.text(MD.fit(cv,l.prev,48,W,o),cx,y+52,48,[125,128,136,255],o);if(l.next)cv.text(MD.fit(cv,l.next,48,W,o),cx,y+300,48,ECO.dim,o);}
}
function drawLyrics(cv,f,m,x,y,MD){
 if(m.lyrics.style==='lines'||m.lyrics.style==='only'){drawWords(cv,m,x,y,MD);return;}
 const l=m.lyrics,big=l.style==='big',o={font:'bold',literal:true},c=big?Object.assign({align:'center'},o):o,name=[m.title,m.artist].filter(Boolean).join(' · '),on=wordCol(m),W=1080-x;
 const s=big?0:236,tx=big?x+W/2:x+s+32,tw=big?W:1080-tx;
 if(!big&&!(f.cover&&typeof cv.cover==='function'&&cv.cover(f.cover,x,y,s,s)))cv.fillRect(x,y,s,s,[38,40,46,255]);
 const dots=cy=>{if(l.dots===null)return;const x0=big?tx-52:tx+14;for(let i=0;i<3;i++)cv.circle(x0+i*52,cy,13,i<l.dots?on:[70,72,80,255]);};
 const L=big?[[92,1],[74,2],[58,3]]:[[62,1],[50,2],[42,3]],p=l.now?L.find(q=>MD.wrap(cv,l.now,q[0],tw,o,99).length<=q[1])||L[2]:null,rows=p?MD.wrap(cv,l.now,p[0],tw,o,p[1]):[],step=p?Math.round(p[0]*1.1):0;
 if(big){
  if(rows.length){const top=y+(200-(rows.length-1)*step)/2+p[0]*0.36;rows.forEach((t,i)=>cv.text(t,tx,top+i*step,p[0],on,c));}else dots(y+100);
  cv.text(MD.fit(cv,name,40,tw,o),tx,y+248,40,ECO.dim,c);
 }else{
  cv.text(MD.fit(cv,name,38,tw,o),tx,y+34,38,ECO.dim,o);const next=rows.length<3&&l.next,mid=y+(next?118:142);
  if(rows.length){const top=mid-(rows.length-1)*step/2+p[0]*0.36;rows.forEach((t,i)=>cv.text(t,tx,top+i*step,p[0],on,o));}else dots(mid);
  if(next)cv.text(MD.fit(cv,l.next,44,tw,o),tx,y+226,44,ECO.dim,o);
 }
 if(m.time){const by=y+300,k=Math.max(0,Math.min(1,m.time.pos/m.time.dur));cv.fillRect(x,by-5,W,10,[70,72,80,255]);if(k>0)cv.fillRect(x,by-5,Math.round(W*k),10,lineCol(m,f));}
}
function drawMusic(cv,f,h){
 const m=f.music,d=f.d,MD=require('./music-draw');
 if(want(f,'gauge')){const x=250,y=70,s=250,tx=x+s+36,tw=1080-tx;
  if(cv.reserve)cv.reserve(x,y,1080-x,s+76);   // (1.5.57) the song time row always in the box: the HUD measures the layout once, without a song, and draws nothing outside it
  if(m&&m.look==='full'&&(m.title||m.artist))drawFull(cv,f,m,x,y,MD);
  else if(m&&m.lyrics)drawLyrics(cv,f,m,x,y,MD);
  else{
  if(!(f.cover&&typeof cv.cover==='function'&&cv.cover(f.cover,x,y,s,s))){cv.fillRect(x,y,s,s,[38,40,46,255]);
   const n=s*0.36,cx=x+s/2-n*0.15,cy=y+s/2+n*0.45;cv.circle(cx,cy,n*0.3,ECO.dim);cv.fillRect(cx+n*0.22,cy-n*1.2,n*0.14,n*1.2,ECO.dim);cv.fillRect(cx+n*0.22,cy-n*1.2,n*0.6,n*0.16,ECO.dim);}
  if(m&&(m.title||m.artist)){const o={font:'bold',literal:true};
   // (paused: the title grey)
   // (1.5.54, the user) a long title goes on to the next line, and smaller again onto a third while it still does not fit
   // (an ellipsis only past that); the artist and source move down under it
   const L=[[70,1,80,70,160,56,232,44],[62,2,62,66,190,48,244,40],[50,3,50,52,206,42,248,34],[42,4,42,44,218,38,250,30]],ok=(z,n)=>MD.wrap(cv,m.title,z,tw,o,99).length<=n;
   const pick=L.find(l=>ok(l[0],l[1]))||L[3],tl=MD.wrap(cv,m.title,pick[0],tw,o,pick[1]);
   // placed by the lines there are (a title on one line at the smaller size leaves no gap), the whole block in the middle
   // (1.5.55, the user: a line from the song's start to its end, on this layout only) the song time under the cover and
   // the text (1.5.56, the user: moved down out of the text): elapsed, the line, the length across the whole width
   const tm=m.time&&m.time.dur>0?m.time:null,avail=s;
   let z=pick[0],step=Math.round(z*1.06),az=tl.length>1?pick[5]:56,sz=tl.length>1?pick[7]:44,hgt=z*0.8+(tl.length-1)*step+az*1.3+(m.source?sz*1.35:0);
   if(hgt>avail){const k=avail/hgt;z*=k;step*=k;az*=k;sz*=k;hgt=avail;}
   const top=y+Math.max(0,(avail-hgt)/2)+z*0.8;
   tl.forEach((t,i)=>cv.text(t,tx,top+i*step,z,m.playing?C.text:ECO.dim,o));
   const ay=top+(tl.length-1)*step+az*1.3;cv.text(MD.fit(cv,m.artist,az,tw,o),tx,ay,az,ECO.dim,o);
   if(m.source)cv.text(m.source,tx,ay+sz*1.35,sz,m.tint?m.tint.line:[230,40,40,255],o);
   if(tm){const ts=56,by=y+s+44,l0=MD.clock(tm.pos),l1=MD.clock(tm.dur),w0=(cv.textWidth?cv.textWidth('00:00',ts,{font:'bold'}):ts*2.6)+18,bx=x+w0,bw=1080-w0-bx,k=Math.max(0,Math.min(1,tm.pos/tm.dur));
    const tc=m.playing?[225,225,225,255]:ECO.dim;cv.text(l0,x,by+ts*0.36,ts,tc,{font:'bold'});cv.text(l1,1080,by+ts*0.36,ts,tc,{font:'bold',align:'right'});
    if(bw>20){cv.fillRect(bx,by-5,bw,10,[70,72,80,255]);cv.fillRect(bx,by-5,Math.round(bw*k),10,lineCol(m,f));cv.circle(bx+bw*k,by,12,m.playing?C.text:ECO.dim);}}}
  else cv.text(language()==='ko'?'음악 정보 없음':'No music',tx,y+150,60,ECO.dim,{font:'bold'});}}
}
// (1.5.60, the user: AR navigation, docs/NAV-AR-TURN-PLAN.ko.md) the top line of the AR navigation layout: the speed, the
// distance to the next maneuver and its road over a thin rpm bar, the gear. The AR arrow itself is ar-nav.js, painted
// under the layout by hud-compose.js (the car's own guidance parts can show with it).
// (1.5.60, the user) the AR navigation layout: only the speed and the gear above the arrow (ar-nav.js, drawn by
// hud-compose); no rpm bar, and the guidance not here: the stock navigation display shows as it does with any layout
// (1.5.62, the user: "take the speed and the gear out of the HUD layout") nothing of its own: the arrow and the dong name are
// ar-nav.js (its own place and size, Settings), the stock navigation as it is
// (1.5.112, the user: the mock-up's option 2) AR navigation's text readouts: 1 and 2 at the top left, 3 and 4 at the top right,
// either side of the dong name; the arrow and the stock navigation stay as they were. Text only (no gauge bars).
const AR_X0=10,AR_X1=200,AR_X2=905,AR_X3=1075,AR_LY=32,AR_LS=34,AR_VY=102,AR_VS=62,AR_US=30;
// (1.6.100, the user: "with four on AR, 3 and 4 run into each other") the two on a side never touch: as wide as each can get (its
// words or 88.88 with its unit, so that nothing moves with the value), the inner one further in where the outer one is wide, both
// smaller where the side is full (AR_SIDE wide: the dong name is in the middle).
const AR_GAP=22,AR_SIDE=430;
function arPlaces(cv,list){const o={font:'bold'},w=it=>it?Math.max(cv.textWidth(it.label,AR_LS,o),cv.textWidth('88.88',AR_VS,o)+(it.unit?cv.textWidth(it.unit,AR_US,o)+8:0)):0,W=[0,1,2,3].map(i=>w(list[i]));
 const k=(a,b)=>a&&b?Math.min(1,AR_SIDE/(a+AR_GAP+b)):1,L=k(W[0],W[1]),R=k(W[2],W[3]);
 return [[AR_X0,'left',L],[Math.max(AR_X0+(W[0]+AR_GAP)*L,Math.min(AR_X1,AR_X0+AR_SIDE-W[1]*L)),'left',L],
  W[3]?[Math.min(AR_X3-(W[3]+AR_GAP)*R,Math.max(AR_X2,AR_X3-AR_SIDE+W[2]*R)),'right',R]:[AR_X2,'right',R],[AR_X3,'right',R]];}
function drawArNav(cv,f){
 const at=arPlaces(cv,f.readouts||[]);
 (f.readouts||[]).forEach((it,i)=>{if(!it||!want(f,'read'+'ABCD'[i])||!at[i])return;const [x,al,k]=at[i],o={font:'bold'},VS=AR_VS*k,US=AR_US*k,LS=AR_LS*k,LY=AR_VY-(AR_VY-AR_LY)*k,sp=8*k;
  const unitless=/[°%:]/.test(it.value)||!it.unit,vw=cv.textWidth(it.value,VS,o),uw=unitless?0:cv.textWidth(it.unit,US,o)+sp,x0=al==='left'?x:x-Math.max(vw+uw,cv.textWidth(it.label,LS,o));
  const col=it.tone==='hour'?HOUR:it.tone==='hot'?'#ff5a3a':it.tone==='cold'?'#5ab0ff':C.text;
  // (1.5.113, the user: the Korean darker) the label (the Korean words) brighter and drawn thicker; the figures as they were
  const lw=LS*0.03;[-lw,0,lw].forEach(dx=>cv.text(it.label,x0+dx,LY,LS,'#e2e8f0',o));cv.text(it.value,x0,AR_VY,VS,col,o);if(!unitless)cv.text(it.unit,x0+vw+sp,AR_VY,US,'#b4bfcc',o);});
}
// (1.6.44) Route & standstill, the cluster's (guide-face.js)
function drawGuide(cv,f,h){require('./guide-face').draw(cv,f,h,{turnPicture:require('./nav-draw').turnPicture});}
const DRAW={guide:drawGuide,arnav:drawArNav,music:drawMusic,fuel:drawFuel,eco:drawEco,aux:drawAux,compass:drawCompass,vu:drawVu,navfocus:drawNavFocus,gg:drawGg,calm:drawCalm,car:drawCar,mypic:drawCar,shift:drawShift,logger:drawLogger,needle:drawNeedle,rings:drawRings,ribbon:drawRibbon,hexagon:drawHexagon,sportdial:drawSportDial,classic:drawClassic,luxury:drawLuxury,sporthud:drawSportHud,tyres:drawTyres};
// Each layout draws in one pass (no separate background layer); the bg layer request draws nothing.
function drawX(cv,f,layer,h){if(layer==='bg')return;DRAW[f.opts.style](h.scaled(cv,S,0,0),f,h);}
module.exports={STYLES:Object.keys(DRAW),IH,drawX,CAR,S,dirName};
