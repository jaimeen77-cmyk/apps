'use strict';
// 1.5.25 (the user's reference pictures): seven looks, each an option that keeps today's look by default — the Glow
// navigation arrows, the parking radar's nearest glow, the weather as text only (the temperature coloured, larger), the
// white-frame traffic light, the blind spot white (the other car small, as large as ours once red), the headway's usual
// colour white, the lane picture's white cars. Each changes the picture and its redraw key, is kept in favourites, and has
// its buttons in its settings screen.
// Usage: node hud-looks.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const R=(f)=>require(root+'/'+f),{settings}=R('policy');
const same=(a,b)=>Buffer.from(a.d).equals(Buffer.from(b.d));
// defaults: today's looks; the stored values kept, anything else falls back
const def=settings({});
assert.deepStrictEqual([def.navArrowStyle,def.hudPdcGlow,def.hudWeatherStyle,def.hudWeatherTemp,def.hudLightStyle,def.hudTurnBlindColor,def.hudHeadwayColor,def.hudLaneCars],['icon','off','box','same','black','blue','blue','grey']);
const on=settings({navArrowStyle:'glow',hudPdcGlow:'on',hudWeatherStyle:'text',hudWeatherTemp:'big',hudLightStyle:'white',hudTurnBlindColor:'white',hudHeadwayColor:'white',hudLaneCars:'white'});
assert.deepStrictEqual([on.navArrowStyle,on.hudPdcGlow,on.hudWeatherStyle,on.hudWeatherTemp,on.hudLightStyle,on.hudTurnBlindColor,on.hudHeadwayColor,on.hudLaneCars],['glow','on','text','big','white','white','white','white']);
assert.strictEqual(settings({navArrowStyle:'neon',hudLightStyle:'x'}).navArrowStyle,'icon');
// 1 Glow: every maneuver has its shape, mirrored to the right; the distance steps; drawn at the part's size
const G=R('nav-glow'),N=R('nav-draw');
['STRAIGHT_ON','LEFT','RIGHT','SLIGHT_LEFT','SLIGHT_RIGHT','SHARP_LEFT','HARD_RIGHT','UTURN_LEFT','UTURN_RIGHT','KEEP_LEFT','LANE_RIGHT','ROUNDABOUT','ARRIVAL_LEFT'].forEach((m)=>assert(G.shapeOf({maneuver:m})[0],m));
assert.deepStrictEqual(G.shapeOf({maneuver:'RIGHT'}),['left',true]);assert.deepStrictEqual(G.shapeOf({kind:'branch',branchType:'HIGHWAY_OUT_RIGHT'}),['exit',false]);
assert.strictEqual(G.metres('1.2 km').m,1200);assert.strictEqual(G.metres('300 m').m,300);assert.strictEqual(G.metres(''),null);
const nav={visible:true,maneuver:'RIGHT',distanceText:'150 m',color:'orange',textColor:'white'};
const glow=N.drawSized(Object.assign({arrowStyle:'glow'},nav),240,112),icon=N.drawSized(Object.assign({arrowStyle:'icon'},nav),240,112);
assert.strictEqual(glow.w,240);assert(!same(glow,icon),'Glow draws its own arrow');
let orange=0;for(let i=0;i<glow.d.length;i+=4)if(glow.d[i]>220&&glow.d[i+1]>90&&glow.d[i+1]<160&&glow.d[i+2]<80&&glow.d[i+3]>200)orange++;assert(orange>200,'the glow in the arrow colour');
assert.notDeepStrictEqual(R('render-state').navKey({config:on,navigation:nav},'Direction'),R('render-state').navKey({config:def,navigation:nav},'Direction'),'a new style redraws');
// 2 the parking radar's nearest glow
const P=R('pdc-draw');assert(!same(P.drawSized(P.SAMPLE,300,330),P.drawSized(Object.assign({glow:true},P.SAMPLE),300,330)));assert.notStrictEqual(P.key(P.SAMPLE),P.key(Object.assign({glow:true},P.SAMPLE)));
// 3 the weather as text: no box; the temperature blue at 5 °C and under, red at 30 °C and over, white between
const WD=R('weather-draw'),px=(c,f)=>{let n=0;for(let i=0;i<c.d.length;i+=4)if(c.d[i+3]>200&&f(c.d[i],c.d[i+1],c.d[i+2]))n++;return n;};
const box=WD.drawSized({kind:'clear',temp:18},150,40),txt=WD.drawSized({kind:'clear',temp:18,style:'text'},150,40);
assert(px(box,(r,g,b)=>r<40&&g<45&&b<50)>500&&px(txt,(r,g,b)=>r<40&&g<45&&b<50)<20,'text only: no box');
const blue=(r,g,b)=>b>220&&r<120,red=(r,g,b)=>r>220&&g<90&&b<90;
assert(px(WD.drawSized({kind:'clear',temp:3,style:'text'},150,40),blue)>30);assert(px(WD.drawSized({kind:'clear',temp:32,style:'text'},150,40),red)>30);
assert.strictEqual(px(WD.drawSized({kind:'clear',temp:18,style:'text'},150,40),red)+px(WD.drawSized({kind:'clear',temp:18,style:'text'},150,40),blue),0);
assert.notStrictEqual(WD.key({kind:'rain',temp:6}),WD.key({kind:'rain',temp:6,style:'text',big:true}));
// 4 the white frame
const LD=R('light-draw'),wf=LD.drawSized({colour:'green',left:true,style:'white'},118,70);assert(px(wf,(r,g,b)=>r>215&&g>215&&b>215)>800,'a white frame');assert.notStrictEqual(LD.key({colour:'red'}),LD.key({colour:'red',style:'white'}));
// 6 the headway's usual colour: white for the safe step only
const HW=R('headway-overlay');assert.strictEqual(HW.content({gap:36,headway:1.8,level:'ok',white:true},'detail').color,'#f4f7fb');assert.strictEqual(HW.content({gap:9,headway:0.7,level:'red',white:true},'detail').color,'#ff2b3a');
// 6b (1.8.3, the user) its picture as before 1.7.64, a choice off at first: every step another picture, redrawn as it is chosen, and the button
{const c0=settings({hudHeadway:'simple'}),c1=settings({hudHeadway:'simple',hudHeadwayLook:'old'});assert.deepStrictEqual([c0.hudHeadwayLook,c1.hudHeadwayLook,settings({hudHeadwayLook:'x'}).hudHeadwayLook],['new','old','new']);
 const steps=[{gap:36,headway:1.8,closing:-6,level:'ok'},{gap:36,headway:1.8,closing:-6,level:'ok',white:true},{gap:20,headway:1.3,closing:-8,level:'amber'},{gap:9,headway:0.7,closing:-12,level:'red'},{gap:5,headway:null,closing:null,level:'ok'},{gap:8,headway:null,go:true}],seen=steps.map((v)=>{const o=HW.draw(Object.assign({old:true},v),'detail');assert(!same(o,HW.draw(v,'detail')));return Buffer.from(o.d).toString('base64');});
 assert.strictEqual(new Set(seen).size,steps.length,'each step its own picture');
 let up=0,last=null;const O=new HW.HeadwayOverlay({image(){return 1;},pixels(r,x,d){up++;last=Buffer.from(d);},set(){},drop(){}});
 O.tick(steps[0],c0,'simple',false);const first=last;O.tick(steps[0],c1,'simple',false);assert.strictEqual(up,2);assert(!last.equals(first));O.tick(steps[0],c1,'simple',false);assert.strictEqual(up,2);O.tick(steps[0],c0,'simple',false);assert(last.equals(first),'back to the new one');
 O.tick(steps[0],Object.assign({},c1,{hudHeadwayColor:'white'}),'simple',false);assert.strictEqual(up,4,'its usual colour too');}
// 6b2 (1.8.9, the user) the lane picture's cars to choose: kept as chosen, each another picture in every step; the flat one
// takes the step's colour itself, the 8-bit one keeps its violet
{const looks=['new','old','flat','basic','plus','8bit'];assert.deepStrictEqual(looks.map(k=>settings({hudHeadwayLook:k}).hudHeadwayLook),looks);
 const steps=[{gap:36,headway:1.8,level:'ok'},{gap:20,headway:1.3,level:'amber'},{gap:9,headway:0.7,level:'red'},{gap:8,headway:null,level:'ok',go:true}],seen=new Set();
 const car=(im,f)=>{let n=0;for(let y=0;y<31*3;y++)for(let x=0;x<38*3;x++){const i=(y*im.w+x)*4;if(im.d[i+3]>250&&f(im.d[i],im.d[i+1],im.d[i+2]))n++;}return n;};
 const amber=(r,g,b)=>r>225&&g>130&&g<170&&b<60,violet=(r,g,b)=>r===176&&g===95&&b===230;
 looks.forEach(k=>['blue','white'].forEach(c=>steps.forEach(v=>{const im=HW.draw(HW.looked(v,{hudHeadwayLook:k,hudHeadwayColor:c}),'detail',336,180);seen.add(k+Buffer.from(im.d).toString('base64'));
  if(v.level==='amber'){if(k==='flat')assert(car(im,amber)>1500,'the flat car turns amber');if(k==='8bit')assert(car(im,violet)>500&&car(im,amber)<300,'the 8-bit car stays violet');}})));
 assert.strictEqual(seen.size,looks.length*5,'every car and step its own picture, white in the safe step only');
 let up=0;const O=new HW.HeadwayOverlay({image(){return 1;},pixels(){up++;},set(){},drop(){}});looks.concat(looks).forEach(k=>O.tick(steps[0],settings({hudHeadway:'simple',hudHeadwayLook:k}),'simple',false));assert.strictEqual(up,12,'drawn again as another is chosen');}
// 6c (1.8.4, the user) the blind spot sign as before 1.7.61, a choice off at first: each side, step and colour another picture
{const B=R('blind-spot-overlay'),c0=settings({hudTurnBlindSpot:'on'}),c1=settings({hudTurnBlindSpot:'on',hudTurnBlindLook:'old'});assert.deepStrictEqual([c0.hudTurnBlindLook,c1.hudTurnBlindLook,settings({hudTurnBlindLook:'x'}).hudTurnBlindLook],['new','old','new']);
 const seen=[];['left','right'].forEach((s)=>[B.AMBER,B.RED].forEach((c)=>[false,true].forEach((w)=>{const o=B.draw(51,54,s,c,w,true);assert(!same(o,B.draw(51,54,s,c,w)));seen.push(Buffer.from(o.d).toString('base64'));})));assert.strictEqual(new Set(seen).size,8,'each its own picture');
 let up=0,last=null;const O=new B.BlindSpotOverlay({image(){return 1;},pixels(r,x,d){up++;last=Buffer.from(d);},set(){},drop(){}}),at=(cfg,dir)=>{O.tick(cfg,{left:1,right:0},dir,false);return last;},is=(c,w,old)=>{const g=B.rect(c0,'left');return last.equals(Buffer.from(B.draw(g.iw||g.w,g.ih||g.h,'left',c,w,old).d));};
 at(c0,'off');assert(is(B.AMBER,false,false));at(c1,'off');assert(is(B.AMBER,false,true)&&up===2);at(c1,'off');assert.strictEqual(up,2,'the same: no new picture');at(c1,'left');assert(is(B.RED,false,true),'red towards the turn signal');
 at(Object.assign({},c1,{hudTurnBlindColor:'white'}),'left');assert(is(B.RED,true,true),'its colour too');at(c0,'off');assert(is(B.AMBER,false,false),'back to the new one');}
// 6d (1.8.5, the user) the speed and camera badge simplified, a choice off at first; the usual one and its keys as they were
{const A=R('alert-draw'),M=R('alert-simple'),O=R('alert-overlay').AlertOverlay,box=R('badge-box'),{tr}=R('strings'),c0=settings({}),c1=settings({hudCarAlertLook:'simple'});assert.deepStrictEqual([c0.hudCarAlertLook,c1.hudCarAlertLook,settings({hudCarAlertLook:'x'}).hudCarAlertLook],['new','simple','new']);
 const L=[{camera:{m:420,limit:60,signal:true},speed:52},{camera:{m:300,limit:60},speed:71},{camera:{section:true,inside:true,avg:96,remain:4200,limit:100},speed:90},{camera:{section:true,inside:true,remain:900},speed:90},{camera:{m:150,limit:30,zone:'elder'},speed:28},{school:{sign:true,limit:30},speed:20},{school:{inside:true},speed:20},{speeding:{limit:50},speed:63},{speeding:{limit:50}}],ink=c=>{let n=0;for(let i=3;i<c.d.length;i+=4)if(c.d[i]&&c.d[i-3]+c.d[i-2]+c.d[i-1]>60)n++;return n;};
 L.forEach((v)=>{const c=M.content(A.pick(v));[c.word,c.figure,c.unit,String(c.limit||'!')].forEach((s)=>assert(M.has(s),'in the font: '+s));assert(!c.word.includes(tr('Slow down')));const im=M.drawSized(v,153,50);assert.deepStrictEqual([im.w,im.h],[153,50]);assert(ink(im)>800);assert(!same(im,A.drawSized(v,153,50)));
  for(const [w,h] of [[153,50],[460,150],[200,90]])for(const im of [M.drawSized(v,w,h)])for(let y=0;y<h;y++){const k=(y*w+w-1)*4;assert(im.d[k]+im.d[k+1]+im.d[k+2]<300,'the words stay inside');}});
 assert.deepStrictEqual(L.slice(0,3).map((v)=>{const c=M.content(A.pick(v));return [c.figure,c.unit,c.over];}),[['400','m',false],['300','m',true],['96','km/h',false]]);assert.strictEqual(ink(M.drawSized(null,153,50)),0);assert.strictEqual(M.key(null),'');
 assert.strictEqual(M.key({camera:{m:410,limit:60},speed:50}),M.key({camera:{m:390,limit:60},speed:55}),'nothing drawn for what is not seen');assert(!M.has('速'),'another letter: the app\'s own font');
 box.set({hudCarAlertBox:'off'});const bare=M.key(L[0]),b=M.drawSized(L[0],230,76);box.set({});assert.notStrictEqual(bare,M.key(L[0]));assert(!same(b,M.drawSized(L[0],230,76)),'with and without its border');
 let up=0,last=null;const o=new O({image(){return 1;},pixels(r,x,d){up++;last=Buffer.from(d);},set(){},drop(){}}),r=R('display-config').navRect(c0,'CarAlert'),is=(m)=>last.equals(Buffer.from(m.drawSized(L[0],r.iw||r.w,r.ih||r.h).d));
 o.tick(c0,L[0]);assert(is(A));o.tick(c1,L[0]);assert(is(M)&&up===2);o.tick(c1,L[0]);assert.strictEqual(up,2);o.tick(c0,L[0]);assert(is(A),'back to the usual one');}
// 7 white cars: another picture, and the key follows the option
const LL=R('lane-lines'),lv={left:{y:1.7,type:'dashed',color:'white'},right:{y:-1.05,type:'solid',color:'white'},levels:{left:'ok',right:'near'},lead:{gap:22,level:'ok',closing:-3,type:3},surface:'dark'};
assert(!same(LL.draw(lv,112,84),LL.draw(Object.assign({cars:'white'},lv),112,84)));
{const layers=new Map();let k=0,up=0;const client={image(o){layers.set(++k,o);return k;},pixels(){up++;},set(){},drop(){}};const O=new LL.LaneOverlay(client);
 const c1=Object.assign({},on,{hudLaneLines:'on'});O.tick(lv,c1,false,null);const n=up;assert(n>0);O.tick(lv,c1,false,null);assert.strictEqual(up,n,'the same: no new picture');O.tick(lv,Object.assign({},c1,{hudLaneCars:'grey'}),false,null);assert.strictEqual(up,n+1,'the cars\' colour redraws');}
// favourites keep them; the settings screens have their buttons
const UI=R('settings-ui'),fav=UI.favKeys([]);['navArrowStyle','hudPdcGlow','hudWeatherStyle','hudWeatherTemp','hudLightStyle','hudTurnBlindColor','hudTurnBlindLook','hudHeadwayColor','hudHeadwayLook','hudLaneCars','hudCarAlertLook'].forEach((k)=>assert(fav.includes(k),'favourite keeps '+k));
{const {Canvas}=R('kit/canvas'),spec=require(root+'/kit/app-spec.json'),values={};spec.settings.forEach((s)=>values[s.key]=s.default);
 const page=new UI.SettingsPage({schema:spec.settings,get:(k)=>values[k],set:(k,v)=>{values[k]=v;}},null,'t');
 [['navColor','navArrowStyle-glow'],['pdc','pdcglow-on'],['weather','weatherstyle-text'],['weather','weathertemp-big'],['light','lightstyle-white'],['turn','blindcolor-white'],['turn','blind-old'],['headwayCar','headwaycolor-white'],['headwayCar','headwaycar-old'],['laneMore','lanecars-white'],['carAlerts','caralert-look-simple']].forEach(([open,id])=>{
  page.open=open;page.choice=0;const targets=[];const old=page.button;page.button=function(cv,t,l,x,y,w,h,act,o,bid){if(bid===id)targets.push(act);return old.apply(this,arguments);};
  page.draw(new Canvas(1600,520),'',{});page.button=old;assert.strictEqual(targets.length,1,open+': '+id);targets[0]();});
 assert.deepStrictEqual([values.navArrowStyle,values.hudPdcGlow,values.hudWeatherStyle,values.hudWeatherTemp,values.hudLightStyle,values.hudTurnBlindColor,values.hudHeadwayColor,values.hudLaneCars,values.hudHeadwayLook,values.hudTurnBlindLook,values.hudCarAlertLook],['glow','on','text','big','white','white','white','white','old','old','simple']);}
// the distance steps (on by default) beside every arrow style; off draws without them, the exit as the user's sheet
{const S=settings({});assert.strictEqual(S.navSteps,'on');assert.strictEqual(settings({navSteps:'off'}).navSteps,'off');assert.strictEqual(settings({navSteps:'x'}).navSteps,'on');
 const n2=Object.assign({},nav,{color:'orange'});['icon','drawn','glow'].forEach((st)=>assert(!same(N.drawSized(Object.assign({arrowStyle:st,steps:true},n2),240,112),N.drawSized(Object.assign({arrowStyle:st,steps:false},n2),240,112)),st+': the steps'));
 let lit=0;const c=N.drawSized(Object.assign({arrowStyle:'icon',steps:true},n2),240,112);for(let y=40;y<100;y++)for(let x=0;x<10;x++){const i=(y*c.w+x)*4;if(c.d[i]>220&&c.d[i+1]>120&&c.d[i+2]<80&&c.d[i+3]>200)lit++;}assert(lit>40,'lit steps on the left');
 assert(UI.favKeys([]).includes('navSteps'));
 assert.notDeepStrictEqual(R('render-state').navKey({config:Object.assign({},def,{navSteps:'off'}),navigation:nav},'Direction'),R('render-state').navKey({config:def,navigation:nav},'Direction'));
 assert(!same(G.drawSized({visible:true,kind:'branch',branchType:'HIGHWAY_OUT_RIGHT',distanceText:'500 m'},240,112,'#ff9a1f','#f4f7fb'),G.drawSized({visible:true,kind:'branch',branchType:'HIGHWAY_OUT_LEFT',distanceText:'500 m'},240,112,'#ff9a1f','#f4f7fb')));
 const {Canvas}=R('kit/canvas'),spec=require(root+'/kit/app-spec.json'),values={};spec.settings.forEach((s)=>values[s.key]=s.default);
 const page=new UI.SettingsPage({schema:spec.settings,get:(k)=>values[k],set:(k,v)=>{values[k]=v;}},null,'t');page.open='navColor';page.choice=0;const t=[];const old=page.button;
 page.button=function(cv,tg,l,x,y,w,h,act,o,bid){if(bid==='navsteps-off')t.push(act);return old.apply(this,arguments);};page.draw(new Canvas(1600,520),'',{});assert.strictEqual(t.length,1);t[0]();assert.strictEqual(values.navSteps,'off');}
console.log('PASS: 1.5.25 looks: Glow arrows, nearest glow, weather text only, white frame, blind spot white, headway white, white cars, distance steps (on); off by default, in favourites and their screens');
