'use strict';
// The driver greeting on the HUD and the cluster (driver-greeting.js): one overlay layer of its own, above whatever the HUD shows,
// in the upper half of the part of the HUD the driver sees (iDrive 7: x 120..605, y 100..378, from car photos, as
// appsKOR's Redline measures it), for five seconds (1.3.31; ten in 1.3.29-1.3.30, three before), and the goodbye when the engine is switched off; the Redline HUD face steps aside meanwhile (outputs.js), so the
// words do not sit on the gauges. Drawn once per greeting; hidden, kept for the next one.
const W=440,H=64,X=(800-W)/2,Y=140;
// bye: the goodbye when the engine is switched off (1.3.29)
// (1.6.30) se: the day's holiday or season (season.js): on a holiday the hello's own words
function text(name,bye,se){const {tr,language}=require('./strings'),ko=language()==='ko',w=tr(bye?'Goodbye':se&&se.hello||'Hello');
 return name?(ko?name+'님 '+w:w+', '+name):w;}
// (1.6.9, the user) the goodbye with the drive's summary (trip-meter.js): the driving time, the distance, the average and
// the top speed under the words, on a taller picture drawn only then and dropped once the goodbye is gone
const TH=140,TCH=186;
// (1.6.43, the user) the hello with the briefing (briefing.js) under the words
const BH=176,BCH=236;
// (1.6.73, the user) today's schedule (phone-plan.js) under the briefing, or without one right under the words
const PH=256,PY=112,PCH=346,SH=150,SCH=210;
function plan(cv,p,brief,w,k,y){const P=require('./phone-plan');if(brief)cv.fillRect(40*k,y+82*k,w-80*k,1,'#2a3440');P.rows(cv,p,0,w,brief?y+114*k:y+8*k,Math.round(25*k),34*k);}
function hm(m){return Math.floor(m/60)+':'+('0'+(m%60)).slice(-2);}
// (1.6.59) - for what is not known: the car's speed never came in this drive
function summaryRows(trip){const {tr}=require('./strings'),of=(v,d,unit)=>typeof v==='number'?[v.toFixed(d),unit]:['-',''];
 return [[tr('Driving time'),hm(trip.mins),''],[tr('Distance')].concat(of(trip.km,1,'km')),[tr('Average speed')].concat(of(trip.avg,0,'km/h')),[tr('Top speed')].concat(of(trip.top,0,'km/h'))];}
function summary(cv,trip,x0,w,y0,k){const q=w/4;
 summaryRows(trip).forEach(([lab,val,unit],i)=>{
  const cx=x0+q*i+q/2;cv.text(lab,cx,y0,16*k,'#8fa3bb',{literal:true,align:'center'});
  const vw=cv.textWidth(val,30*k,{literal:true,font:'bold'}),uw=unit?cv.textWidth(unit,15*k,{literal:true})+4*k:0,x=cx-(vw+uw)/2;
  cv.text(val,x,y0+32*k,30*k,'#ffffff',{literal:true,font:'bold'});if(unit)cv.text(unit,x+vw+4*k,y0+32*k,15*k,'#c1cddd',{literal:true});});}
// (1.6.30) the day's pictures at both ends of the words (season.js), the words between them
function deco(cv,se,w,cy,s){if(!se)return 24;const S=require('./season');S.decorate(cv,se.kind,s*0.6,cy,s,false);S.decorate(cv,se.kind,w-s*0.6,cy,s,true);return 24+s*2.4;}
function draw(name,bye,trip,se,brief,today){
 const {Canvas}=require('./kit/canvas');require('./crisp-text');
 if(trip||brief||today){const cv=new Canvas(W,today?brief?PH:SH:brief?BH:TH);cv.clear([0,0,0,0]);const t=text(name,bye,se),room=W-deco(cv,se,W,H/2-2,40);let size=36;
  while(size>18&&cv.textWidth(t,size,{font:'bold',literal:true})>room)size--;
  cv.text(t,W/2,H/2+size*0.36,size,'#f4f7fb',{font:'bold',align:'center',literal:true});cv.fillRect(W/2-60,H-6,120,3,'#37c6ff');
  if(brief)require('./briefing').under(cv,brief,0,W,H+30,1);else if(trip)summary(cv,trip,0,W,H+26,1);if(today)plan(cv,today,brief,W,1,H+30);return cv;}
 const cv=new Canvas(W,H);cv.clear([0,0,0,0]);const t=text(name,bye,se),room=W-deco(cv,se,W,H/2-2,40);let size=36;
 while(size>18&&cv.textWidth(t,size,{font:'bold',literal:true})>room)size--;
 cv.text(t,W/2,H/2+size*0.36,size,'#f4f7fb',{font:'bold',align:'center',literal:true});
 cv.fillRect(W/2-60,H-6,120,3,'#37c6ff');
 return cv;
}
// The cluster (1.3.28): the same words, larger, on a dark card in the middle of the cluster's centre display (the map
// area, 1088 x 480), which the Redline cluster face gives up meanwhile (outputs.js); a content layer, as the face's own.
// The centre is the stock map's slot: a layer there is seen only while it asks for the slot (contend), as the face
// does (1.3.33: without it the greeting stayed under the stock map). Asked only while shown, handed back on hiding.
// (1.7.39, the user) z 900 (was 120): exclusive hides the layers below only, so another app's above 120 stayed beside the words.
const CW=600,CH=120,CX=(1088-CW)/2,CY=(480-CH)/2;
function drawCluster(name,bye,trip,se,brief,today){
 const {Canvas}=require('./kit/canvas');require('./crisp-text');
 if(trip||brief||today){const TH2=today?brief?PCH:SCH:brief?BCH:TCH,cv=new Canvas(CW,TH2);cv.clear([0,0,0,0]);cv.roundRect(0,0,CW,TH2,18,[8,12,18,235]);const t=text(name,bye,se),room=CW-24-deco(cv,se,CW,50,60);let size=46;
  while(size>22&&cv.textWidth(t,size,{font:'bold',literal:true})>room)size--;
  cv.text(t,CW/2,62,size,'#f4f7fb',{font:'bold',align:'center',literal:true});cv.fillRect(CW/2-80,80,160,4,'#37c6ff');
  if(brief)require('./briefing').under(cv,brief,0,CW,122,1.3);else if(trip)summary(cv,trip,0,CW,118,1.25);if(today)plan(cv,today,brief,CW,1.3,122);return cv;}
 const cv=new Canvas(CW,CH);cv.clear([0,0,0,0]);cv.roundRect(0,0,CW,CH,18,[8,12,18,235]);const t=text(name,bye,se),room=CW-24-deco(cv,se,CW,CH/2-4,64);let size=48;
 while(size>22&&cv.textWidth(t,size,{font:'bold',literal:true})>room)size--;
 cv.text(t,CW/2,CH/2+size*0.36-4,size,'#f4f7fb',{font:'bold',align:'center',literal:true});
 cv.fillRect(CW/2-80,CH-16,160,4,'#37c6ff');
 return cv;
}
const PLACES={hud:{target:'hud',klass:'overlay',z:13,x:X,y:Y,w:W,h:H,th:TH,ty:Y,bh:BH,by:Y,ph:PH,py:PY,sh:SH,sy:Y,draw},map:{target:'map',klass:'content',z:900,x:CX,y:CY,w:CW,h:CH,th:TCH,ty:(480-TCH)/2,bh:BCH,by:(480-BCH)/2,ph:PCH,py:(480-PCH)/2,sh:SCH,sy:(480-SCH)/2,draw:drawCluster,contend:true}};
class GreetingOverlay{
 // place: 'hud' (the default) or 'map' (the cluster)
 constructor(client,place){this.client=client;this.place=PLACES[place]||PLACES.hud;this.ref=0;this.key=null;this.visible=false;this.tall='';}
 tick(value){
  if(!value){this.hide();return false;}const p=this.place,tall=value.trip?'t':value.plan?value.brief?'p':'s':value.brief?'b':'';
  // the summary's taller picture: a layer of its own size (the short one dropped meanwhile, made again when needed)
  if(this.ref&&this.tall!==tall)this.close();
  if(!this.ref){const h=tall?p[tall+'h']:p.h,y=tall?p[tall+'y']:p.y;this.ref=this.client.image(Object.assign({target:p.target,klass:p.klass,z:p.z,x:p.x,y,w:p.w,h,iw:p.w,ih:h,visible:false},p.contend?{exclusive:true,contend:false}:{}));if(!this.ref)return false;this.tall=tall;}
  const EV=require('./evening'),ev=EV.current(),se=require('./season').at(Date.now()),key=(value.bye?'bye:':'')+(value.name||'')+(tall?':'+JSON.stringify([value.trip,value.brief,value.plan]):'')+'|'+ev.key+'|'+(se?se.kind:'');   // (1.6.30) the day's pictures   // (1.6.29) Evening mode's colour
  if(this.key!==key){const cv=p.draw(value.name,!!value.bye,value.trip||null,se,value.brief||null,value.plan||null),px=Buffer.from(cv.d.buffer,cv.d.byteOffset,cv.d.byteLength);this.client.pixels(this.ref,null,ev.add?EV.tint(px,ev.add):px);this.key=key;}
  if(!this.visible){this.client.set(this.ref,p.contend?{visible:true,contend:true}:{visible:true});this.visible=true;}
  return true;
 }
 hide(){if(this.ref&&this.visible){this.client.set(this.ref,this.place.contend?{visible:false,contend:false}:{visible:false});this.visible=false;}
  // (1.6.9) the summary's picture not kept
  if(this.ref&&this.tall)this.close();}
 close(){if(this.ref)this.client.drop(this.ref);this.ref=0;this.key=null;this.visible=false;this.tall='';}
}
module.exports={GreetingOverlay,text,summaryRows,draw,drawCluster,W,H,X,Y,CW,CH,CX,CY,TH,TCH,BH,BCH,PH,PY,PCH,SH,SCH};
