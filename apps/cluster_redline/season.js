'use strict';
// (1.6.30, the user) Holidays and seasons on the driver greeting (greeting-overlay.js): small pictures beside the words, and
// on the holidays other words for the hello. Only while the greeting is on; nothing else draws them.
//  - Korea's public holidays: New Year's Day, Seollal (the day before, the day and the day after), Independence Movement
//    Day (1 March), Children's Day (5 May), Buddha's Birthday, Memorial Day (6 June, quiet words and the flag at half-mast),
//    Liberation Day (15 August), Chuseok (three days, as Seollal), National Foundation Day (3 October), Hangul Day
//    (9 October), Christmas (24 and 25 December)
//  - otherwise December: snowflakes;  25 March to 15 April: cherry petals
// The date is Korea's (UTC+9) in Korean, the unit's own otherwise.
// Seollal (1/1), Buddha's Birthday (4/8) and Chuseok (8/15) as MM-DD, worked out from the new moons and the solar terms
// (the month holding 330 degrees is the first, 60 the fourth, 180 the eighth) and checked against the published dates;
// 2033-34 are the published ones (the leap eleventh month of 2033, where that rule does not hold).
const LUNAR={2026:['02-17','05-24','09-25'],2027:['02-07','05-13','09-15'],2028:['01-27','05-02','10-03'],2029:['02-13','05-20','09-22'],
 2030:['02-03','05-09','09-12'],2031:['01-23','05-28','10-01'],2032:['02-11','05-16','09-19'],2033:['01-31','05-06','09-08'],
 2034:['02-19','05-25','09-27'],2035:['02-08','05-15','09-16'],2036:['01-28','05-03','10-04'],2037:['02-15','05-22','09-24'],
 2038:['02-04','05-11','09-13'],2039:['01-24','04-30','10-02'],2040:['02-12','05-18','09-21'],2041:['02-01','05-07','09-10'],
 2042:['01-22','05-26','09-28'],2043:['02-10','05-16','09-17'],2044:['01-30','05-05','10-05'],2045:['02-17','05-24','09-25']};
const DAY=86400000;
// the solar-calendar holidays: month, day, kind, the hello's words
const FIXED=[[1,1,'newyear','Happy New Year'],[3,1,'samil','Today is Independence Movement Day'],[5,5,'children',"Happy Children's Day"],
 [6,6,'memorial','Today is Memorial Day'],[8,15,'liberation','Today is Liberation Day'],[10,3,'foundation','Today is National Foundation Day'],
 [10,9,'hangul','Today is Hangul Day'],[12,24,'xmas','Merry Christmas'],[12,25,'xmas','Merry Christmas']];
function dayOf(now,ko){const d=new Date(ko?now+9*3600000:now);return ko?Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()):Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());}
function lunarDay(y,md){return md?Date.UTC(y,+md.slice(0,2)-1,+md.slice(3)):NaN;}
// what to show on that day: { kind, hello: other words for the hello or null } or null
function at(now,ko){
 if(ko===undefined)ko=require('./strings').language()==='ko';
 const day=dayOf(typeof now==='number'?now:Date.now(),ko),d=new Date(day),y=d.getUTCFullYear(),m=d.getUTCMonth()+1,dd=d.getUTCDate();
 // Seollal's three days can reach into the year before it (a late-December or 1 January eve: the next year's entry)
 for(const yy of [y,y+1]){const l=LUNAR[yy];if(l&&Math.abs(day-lunarDay(yy,l[0]))<=DAY)return {kind:'seol',hello:'Happy New Year'};}
 const l=LUNAR[y]||[];
 if(Math.abs(day-lunarDay(y,l[2]))<=DAY)return {kind:'chuseok',hello:'Happy Chuseok'};
 if(day===lunarDay(y,l[1]))return {kind:'buddha',hello:"Today is Buddha's Birthday"};
 const f=FIXED.find(v=>v[0]===m&&v[1]===dd);if(f)return {kind:f[2],hello:f[3]};
 if(m===12)return {kind:'snow',hello:null};
 if(m===3&&dd>=25||m===4&&dd<=15)return {kind:'spring',hello:null};
 return null;
}
// the pictures: one beside each end of the words, in a box of size s (the HUD's picture: 40, the cluster's: 64)
function flake(cv,x,y,r,c){for(let a=0;a<3;a++){const t=a*Math.PI/3,cx=Math.cos(t),sy=Math.sin(t);cv.line(x-cx*r,y-sy*r,x+cx*r,y+sy*r,Math.max(1.5,r/6),c);
 for(const s of [-1,1]){const px=x+s*cx*r*0.6,py=y+s*sy*r*0.6;for(const k of [-0.8,0.8]){const u=t+k;cv.line(px,py,px+s*Math.cos(u)*r*0.32,py+s*Math.sin(u)*r*0.32,Math.max(1,r/9),c);}}}}
function petal(cv,x,y,r,rot,c){const p=[];for(let i=0;i<14;i++){const a=i/14*Math.PI*2,rr=r*(0.55+0.45*Math.abs(Math.cos(a)));p.push([x+Math.cos(a+rot)*rr*1.3,y+Math.sin(a+rot)*rr*0.8]);}cv.fill(p,c);}
function tree(cv,x,y,s){const g=[40,170,90,255];[[0.10,0.42],[0.30,0.36],[0.52,0.30]].forEach(([dy,w],i)=>cv.triangle([[x,y-s*0.42+dy*s*0.5+i*s*0.1],[x-w*s,y+dy*s*0.5+i*s*0.14],[x+w*s,y+dy*s*0.5+i*s*0.14]],g));
 cv.fillRect(x-s*0.06,y+s*0.34,s*0.12,s*0.1,[150,95,50,255]);
 const st=s*0.1,sx=x,sy=y-s*0.44;cv.triangle([[sx,sy-st],[sx-st*0.9,sy+st*0.6],[sx+st*0.9,sy+st*0.6]],[255,214,90,255]);cv.triangle([[sx,sy+st],[sx-st*0.9,sy-st*0.4],[sx+st*0.9,sy-st*0.4]],[255,214,90,255]);
 [[-0.14,0.02,[235,60,60,255]],[0.12,0.16,[255,214,90,255]],[-0.2,0.28,[90,170,255,255]],[0.2,0.32,[235,60,60,255]]].forEach(([a,b,c])=>cv.circle(x+a*s,y+b*s,s*0.045,c));}
function pouch(cv,x,y,s){cv.roundRect(x-s*0.3,y-s*0.2,s*0.6,s*0.56,s*0.2,[220,50,70,255]);cv.triangle([[x-s*0.2,y-s*0.42],[x+s*0.2,y-s*0.42],[x,y-s*0.16]],[220,50,70,255]);
 cv.fillRect(x-s*0.26,y-s*0.22,s*0.52,s*0.07,[255,200,90,255]);cv.circle(x,y+s*0.1,s*0.09,[255,200,90,255]);}
function moon(cv,x,y,s){cv.circle(x,y,s*0.36,[255,214,120,255]);cv.circle(x+s*0.1,y-s*0.08,s*0.07,[230,185,95,255]);cv.circle(x-s*0.12,y+s*0.12,s*0.05,[230,185,95,255]);}
// the national flag (Taegukgi), small: white, the red and blue circle, the four trigrams; low: lowered on its pole (Memorial Day)
function flag(cv,x,y,s,low){const w=s*0.8,h=w*2/3,x0=x-w/2+(low?s*0.08:0),y0=low?y-h*0.1:y-h/2,cx=x0+w/2,cy=y0+h/2,r=h/4;
 if(low){cv.line(x-s*0.42,y-s*0.48,x-s*0.42,y+s*0.48,Math.max(1.5,s/22),[190,195,205,255]);cv.circle(x-s*0.42,y-s*0.48,Math.max(1.5,s/20),[220,220,225,255]);}
 cv.fillRect(x0,y0,w,h,[245,245,245,255]);
 cv.arc(cx,cy,0,r,-90+33,90+33,[205,46,58,255]);cv.arc(cx,cy,0,r,90+33,270+33,[0,71,160,255]);
 const t=33*Math.PI/180,ux=Math.cos(t)*r/2,uy=Math.sin(t)*r/2;cv.circle(cx-ux,cy-uy,r/2,[205,46,58,255]);cv.circle(cx+ux,cy+uy,r/2,[0,71,160,255]);
 const k=[0,0,0,255],lw=Math.max(1,h/22);[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy])=>{const dx=sx*w*0.33,dy=sy*h*0.31,n=Math.hypot(dx,dy),ax=dx/n,ay=dy/n,px=-ay,py=ax,L=h*0.12;
  for(let i=-1;i<=1;i++){const mx=cx+dx+ax*i*lw*2.2,my=cy+dy+ay*i*lw*2.2;cv.line(mx-px*L,my-py*L,mx+px*L,my+py*L,lw,k);}});}
function lanterns(cv,x,y,s){cv.line(x-s*0.48,y-s*0.34,x+s*0.48,y-s*0.34,Math.max(1,s/30),[160,160,170,255]);
 [[-0.3,[235,70,90,255]],[0,[255,190,60,255]],[0.3,[240,120,190,255]]].forEach(([a,c],i)=>{const lx=x+a*s,ly=y-s*0.02+(i%2)*s*0.08;
  cv.line(lx,y-s*0.34,lx,ly-s*0.18,Math.max(1,s/40),[160,160,170,255]);cv.roundRect(lx-s*0.12,ly-s*0.18,s*0.24,s*0.34,s*0.11,c);
  cv.fillRect(lx-s*0.08,ly-s*0.2,s*0.16,s*0.04,[255,214,90,255]);cv.fillRect(lx-s*0.08,ly+s*0.14,s*0.16,s*0.04,[255,214,90,255]);});}
function balloons(cv,x,y,s){[[-0.2,-0.12,[235,70,90,255]],[0.06,-0.24,[255,200,60,255]],[0.24,-0.06,[70,160,255,255]]].forEach(([a,b,c])=>{const bx=x+a*s,by=y+b*s;
 cv.line(bx,by+s*0.15,x,y+s*0.44,Math.max(1,s/40),[190,195,205,255]);cv.circle(bx,by,s*0.15,c);cv.triangle([[bx,by+s*0.13],[bx-s*0.04,by+s*0.19],[bx+s*0.04,by+s*0.19]],c);cv.circle(bx-s*0.05,by-s*0.05,s*0.035,[255,255,255,200]);});}
function sunrise(cv,x,y,s){const c=[255,150,60,255],by=y+s*0.18;cv.arc(x,by,0,s*0.26,-90,90,c);
 for(let i=0;i<5;i++){const a=(-60+i*30)*Math.PI/180;cv.line(x+Math.sin(a)*s*0.33,by-Math.cos(a)*s*0.33,x+Math.sin(a)*s*0.44,by-Math.cos(a)*s*0.44,Math.max(1.5,s/18),c);}
 cv.line(x-s*0.46,by+1,x+s*0.46,by+1,Math.max(1.5,s/18),[255,190,110,255]);}
function chrysanthemum(cv,x,y,s){for(let i=0;i<12;i++){const a=i/12*Math.PI*2;petal(cv,x+Math.cos(a)*s*0.15,y+Math.sin(a)*s*0.15,s*0.09,a,[235,238,242,255]);}cv.circle(x,y,s*0.08,[200,200,190,255]);
 cv.line(x,y+s*0.14,x-s*0.06,y+s*0.48,Math.max(1.5,s/22),[120,150,120,255]);}
function tile(cv,x,y,s,ch){cv.roundRect(x-s*0.3,y-s*0.3,s*0.6,s*0.6,s*0.08,[245,232,200,255]);cv.text(ch,x,y+s*0.17,s*0.46,[60,45,30,255],{align:'center',font:'bold',literal:true});}
function decorate(cv,kind,cx,cy,s,right){
 const m=right?-1:1;
 if(kind==='snow'){const c=[200,225,255,255];flake(cv,cx,cy-s*0.1,s*0.24,c);flake(cv,cx+m*s*0.36,cy+s*0.24,s*0.14,c);flake(cv,cx-m*s*0.3,cy+s*0.3,s*0.1,c);}
 else if(kind==='spring'){const c=[255,170,200,255];petal(cv,cx,cy-s*0.12,s*0.14,right?2:0.4,c);petal(cv,cx+m*s*0.3,cy+s*0.22,s*0.11,1.3,c);petal(cv,cx-m*s*0.22,cy+s*0.3,s*0.09,2.2,c);}
 else if(kind==='xmas'){if(right)tree(cv,cx,cy,s);else{const c=[200,225,255,255];flake(cv,cx,cy-s*0.12,s*0.22,c);flake(cv,cx+s*0.3,cy+s*0.26,s*0.12,c);}}
 else if(kind==='seol')pouch(cv,cx,cy,s);
 else if(kind==='newyear'){if(right)pouch(cv,cx,cy,s);else sunrise(cv,cx,cy,s);}
 else if(kind==='chuseok'){if(right)moon(cv,cx,cy,s);else{cv.circle(cx,cy+s*0.1,s*0.1,[255,214,120,255]);cv.circle(cx-s*0.2,cy-s*0.16,s*0.06,[255,214,120,255]);cv.circle(cx+s*0.22,cy-s*0.2,s*0.05,[255,214,120,255]);}}
 else if(kind==='samil'||kind==='liberation'||kind==='foundation')flag(cv,cx,cy,s,false);
 else if(kind==='memorial'){if(right)chrysanthemum(cv,cx,cy,s);else flag(cv,cx,cy,s,true);}
 else if(kind==='children')balloons(cv,cx,cy,s);
 else if(kind==='buddha')lanterns(cv,cx,cy,s);
 else if(kind==='hangul')tile(cv,cx,cy,s,right?'ㅎ':'ㄱ');
}
module.exports={at,decorate,LUNAR};
