'use strict';
require('./crisp-text');
const {gauges}=require('./units');
const {auxConfig,metricSlots,LABELS,ownReads,readPlace}=require('./display-config');
const {part}=require('./component-canvas');
const {mix}=require('./kit/canvas'),{tr}=require('./strings');
const WHITE='#f4f7fb',BLUE='#1caeff',DIM='#b8c2d1',HOUR=require('./hour-chime').HOUR,LIQUID='#ff3b30';
const tone=(c,f)=>mix(c,f>0?'#ffffff':'#000000',Math.abs(f));
function metric(state,id){
 const g=gauges(state),v=state.aux||{};
 if(id==='torque'||id==='power')return Object.assign({id,label:LABELS[id],minimum:0},g[id]);
 // Trip 1 driving time: hours:minutes as text; its gauge runs to 5 h.
 if(id==='tripTime'){const m=v.tripTime;return {id,label:tr(LABELS.tripTime),text:valid(m)?Math.floor(m/60)+':'+String(m%60).padStart(2,'0'):'--:--',unit:'h',value:valid(m)?m:null,decimals:0,minimum:0,maximum:300};}
 if(id==='avgSpeed')return {id,label:tr(LABELS.avgSpeed),value:v.avgSpeed,unit:'km/h',decimals:0,minimum:0,maximum:200};
 if(id==='clock')return {id,label:tr(LABELS.clock),text:typeof v.clock==='string'&&/^\d\d:\d\d$/.test(v.clock)?v.clock:'--:--',unit:'',colour:v.hour&&v.clock?HOUR:null};   // (1.7.58) on the hour
 // (1.7.27, the user: "D4 S1 M1") the gear as the layouts' own big one says it: a text, no scale
 if(id==='gear')return {id,label:tr('Gear'),text:gearText(state.gear),unit:''};
 const spec={boost:[v.boost,'bar',2,0,2.5],gforce:[v.gforce,'g',2,0,2],outside:[v.outside,'°C',1,-40,60],oil:[v.oil,'°C',0,0,180],coolant:[v.coolant,'°C',0,0,140],gearbox:[v.gearbox,'°C',0,0,150],batteryCharge:[v.batteryCharge,'%',0,0,100],hvCharge:[v.hvCharge,'%',0,0,100],phoneCharge:[v.phoneCharge,'%',0,0,100],dpfSoot:[v.dpfSoot,'g',1,0,40],dpfKm:[v.dpfKm,'km',0,0,1000],batteryVoltage:[v.batteryVoltage,'V',2,0,18],economy:[v.economy,'km/L',1,0,50]}[id];
 return {id,label:id==='outside'?'Outside temp':id==='oil'?'Oil temp':id==='coolant'?'Coolant temp':id==='gearbox'?'Gearbox temp':id==='hvCharge'?tr('High-voltage battery'):id==='phoneCharge'?tr('Phone'):id==='dpfSoot'?tr('DPF soot'):id==='dpfKm'?tr('Since DPF regen'):LABELS[id],value:spec&&spec[0],unit:spec&&spec[1],decimals:spec&&spec[2],minimum:spec&&spec[3],maximum:spec&&spec[4]};
}
const gearText=g=>typeof g==='string'&&/^(?:[DSM]?(?:[1-9]|10)|[PRNDSM])$/.test(g)?g:'--';
function valid(v){return typeof v==='number'&&isFinite(v);}
// (1.5.107, the user: probe-4, the HUD's auxiliary values repainted up to 12 times a second for 21 % of a core while the
// shown numbers stayed the same) a gauge's position in steps of 1/400 (under half a pixel on the HUD's bar), the G dot by
// 0.01 g: drawn and keyed alike (render-state.js auxiliary), so a value that moves less repaints nothing
const STEPS=400,step=v=>Math.round(v*STEPS)/STEPS,clamp01=v=>Math.max(0,Math.min(1,v));
function textOf(item){return item.text||(valid(item.value)?item.value.toFixed(item.decimals):'--');}
function fractionOf(item){return valid(item.value)?step(clamp01((item.value-item.minimum)/(item.maximum-item.minimum))):0;}
function peakOf(item){return step(clamp01(item.peak/item.maximum));}
function latOf(state){const v=state.aux&&state.aux.gLat;return valid(v)?Math.round(v*100)/100:null;}
// the battery's colour: red, yellow, green. The high-voltage one is driven down to about 10 % every day (1.6.113); the
// phone's is red from 15 %, where its news comes (phone-link.js LOW), yellow to 30 %
const levelOf=item=>{const [low,mid]=item.id==='hvCharge'?[10,25]:item.id==='phoneCharge'?[16,31]:[40,65];return item.value<low?0:item.value<mid?1:2;};
const chargingOf=state=>!!(state.aux&&state.aux.phoneCharging);
const TEXT_ONLY=['batteryVoltage','economy','clock','gear'],BIG_TEXT=['clock','gear'];
// what the item shows: its text, and in gauge mode its bar, peak, G dot and battery colour
function look(state,id,gauge){
 const item=metric(state,id),text=textOf(item);if(item.colour)return [text,item.colour];if(!gauge||TEXT_ONLY.indexOf(id)>=0)return text;
 const on=valid(item.value);
 return [text,fractionOf(item),valid(item.peak)?peakOf(item):null,id==='gforce'&&on?latOf(state):null,(id==='batteryCharge'||id==='hvCharge'||id==='phoneCharge')&&on?levelOf(item):null].concat(id==='phoneCharge'?[on&&chargingOf(state)]:[]);
}
function valueY(h,cfg,s,shift){return (s.rows===2?(h?(cfg.hudAlertStyle==='circle'?(s.row?184:126):(s.row?204:159)):(s.row?385:315)):h?(cfg.hudAlertStyle==='circle'?146:180):370)+shift;}
// Largest size up to `size` (not below `min`) whose text fits `width`.
function fit(c,text,size,min,width,opts){while(size>min&&c.textWidth(text,size,opts)>width)size-=0.5;return size;}
// Slanted band. With [top, mid, bottom] it is drawn as a solid mid-tone band with a
// lighter upper and darker lower band on top (no seams between slices).
function band(c,gx,y,length,bh,slant,stops){
 if(length<=0)return;
 const strip=(t0,t1,color)=>{const l0=slant*(1-t0),l1=slant*(1-t1);c.quad([[gx+l0,y+bh*t0],[gx+l0+length,y+bh*t0],[gx+l1+length,y+bh*t1],[gx+l1,y+bh*t1]],color);};
 if(stops.length===1){strip(0,1,stops[0]);return;}
 strip(0,1,stops[1]);strip(0,0.38,stops[0]);strip(0.68,1,stops[2]);
}
function barGauge(c,item,gx,y,gw,bh,fraction){
 const slant=7,span=gw-slant;
 band(c,gx+2,y+2,span,bh,slant,['#00000088']);                                  // drop shadow (cluster)
 band(c,gx,y,span,bh,slant,['#2c3543','#181e27','#0d1117']);                   // recessed track
 c.line(gx+slant,y+0.5,gx+slant+span,y+0.5,1,'#3c4858');
 if(fraction>0){
  band(c,gx,y,span*fraction,bh,slant,[tone(BLUE,0.5),BLUE,tone(BLUE,-0.4)]);
  band(c,gx+slant*0.1,y+1.5,span*fraction-1.5,bh*0.2,slant*0.2,['#ffffff50']);   // gloss
 }
 if(valid(item.value))c.line(gx+slant+span*fraction,y-1,gx+span*fraction,y+bh+1,1.5,WHITE);
 if(valid(item.peak))c.line(gx+slant,y-2,gx+slant+span*peakOf(item),y-2,2,'#ff2a2a');
 return {from:gx,span:gw-7};
}
// A real thermometer lying on its side: glass bulb and tube, red liquid, scale marks.
function thermometer(c,item,gx,y,gw,bh,fraction){
 const cy=y+bh/2,r=bh*0.44,th=bh*0.4,tx=gx+r*1.55,tw=gw-r*1.55-2,glass='#9aabbe',inner='#0e1319';
 c.arc(gx+r+1.5,cy+1.5,0,r+1.5,0,360,'#00000088');
 c.roundRect(tx-r*0.6,cy-th/2-1.5,tw+r*0.6+1.5,th+3,th/2+1.5,glass);c.arc(gx+r,cy,0,r+1.5,0,360,glass);
 c.roundRect(tx-r*0.6+1.5,cy-th/2,tw+r*0.6-1.5,th,th/2,inner);c.arc(gx+r,cy,0,r,0,360,inner);
 for(let i=1;i<10;i++){const px=tx+tw*i/10;c.line(px,cy-th/2-1.5,px,cy-th/2-(i%5?3.5:6),1,DIM);}
 const on=valid(item.value);
 if(on){
  const liquid=[tone(LIQUID,0.35),LIQUID,tone(LIQUID,-0.35)],len=Math.max(0,(tw-2)*fraction),lh=th-4;
  c.arc(gx+r,cy,0,r-2.5,0,360,LIQUID);c.arc(gx+r-r*0.25,cy-r*0.3,0,r*0.32,0,360,'#ffffff66');
  if(len>0){for(let i=0;i<3;i++)c.fillRect(tx-r*0.6+2,cy-lh/2+lh*i/3,len+r*0.6-1,lh/3+0.5,liquid[i]);}
 }
 c.line(tx,cy-th/2+1.2,tx+tw-th/2,cy-th/2+1.2,1,'#ffffff40');                      // glass reflection
 return {from:tx,span:tw};
}
function batteryGauge(c,item,gx,y,gw,bh,fraction){
 const terminal=bh*0.16,body=gw-terminal-2,pad=bh*0.13,iw=body-pad*2,seg=iw/10,gap=Math.max(1,seg*0.2),color=!valid(item.value)?DIM:['#ff2a2a','#ffd522','#19ee67'][levelOf(item)];
 c.roundRect(gx+2,y+2,body,bh,bh*0.12,'#00000088');
 c.roundRect(gx,y,body,bh,bh*0.12,DIM);c.roundRect(gx+1.5,y+1.5,body-3,bh-3,bh*0.08,'#151a22');c.roundRect(gx+body+1,y+bh*0.3,terminal,bh*0.4,1,DIM);
 c.line(gx+bh*0.12,y+0.8,gx+body-bh*0.12,y+0.8,1,'#ffffff66');
 for(let n=0;n<10;n++){const sx=gx+pad+n*seg,sw=seg-gap,sh=bh-pad*2;c.roundRect(sx,y+pad,sw,sh,1,'#2d3644');const f=Math.max(0,Math.min(1,fraction*10-n));
  if(f>0){c.roundRect(sx,y+pad,sw*f,sh,1,color);c.fillRect(sx,y+pad+sh*0.62,sw*f,sh*0.38,tone(color,-0.3));c.fillRect(sx,y+pad,sw*f,sh*0.28,tone(color,0.45));}}
 return {from:gx,span:gw-7};
}
// (1.6.116, the user, from mock-ups: "more like a phone") the phone's battery: a phone from the front, its screen filling from
// below, a flash of lightning while it charges; its name and the value beside it. k: 1 is a phone 60 high.
function bolt(c,x,y,h){
 [[1.4,'#000000'],[1,'#ffffff']].forEach(([k,color])=>{const w=h*0.5*k,t=h/2*k;
  c.quad([[x+w*0.35,y-t],[x+w*0.35,y-t],[x+w*0.08,y+t*0.12],[x-w*0.6,y+t*0.12]],color);c.quad([[x-w*0.08,y-t*0.12],[x+w*0.6,y-t*0.12],[x-w*0.35,y+t],[x-w*0.35,y+t]],color);});
}
function phoneGauge(c,item,x0,y0,k,charging){
 // whole pixels: its thin rim stays even on the HUD
 const x=Math.round(x0),y=Math.round(y0),w=Math.round(29*k),h=Math.round(60*k),e=Math.max(1,Math.round(1.3*k)),b=e+Math.max(1,Math.round(1.2*k)),rim='#d5dce6',on=valid(item.value),f=on?fractionOf(item):0,color=on?['#ff2a2a','#ffd522','#19ee67'][levelOf(item)]:DIM;
 c.roundRect(x+w-k,y+h*0.2,2.3*k,h*0.17,k,rim);c.roundRect(x+w-k,y+h*0.42,2.3*k,h*0.1,k,rim);                    // the side buttons
 c.roundRect(x,y,w,h,6.5*k,rim);c.roundRect(x+e,y+e,w-2*e,h-2*e,5.4*k,'#000000');
 const sx=x+b,sy=y+b,sw=w-2*b,sh=h-2*b,r=4.3*k;c.roundRect(sx,sy,sw,sh,r,'#1d2530');
 if(f>0){const fh=Math.max(3*k,sh*f),fy=sy+sh-fh,rr=Math.min(r,fh/2),flat=fy-sy>=r;
  c.roundRect(sx,fy,sw,fh,rr,color);if(flat){c.fillRect(sx,fy,sw,rr,color);c.fillRect(sx,fy,sw,1.2*k,tone(color,0.6));}}
 c.arc(x+w/2,y+6*k,0,1.9*k,0,360,'#000000');c.roundRect(x+w/2-4.5*k,y+h-5.6*k,9*k,1.3*k,0.6*k,f>0.06?tone(color,-0.7):DIM);   // the camera, the gesture bar
 if(on&&charging)bolt(c,x+w/2,y+h*0.54,h*0.4);
}
function gforceGauge(c,item,gx,y,gw,bh,state){
 c.fillRect(gx+2,y+2,gw,bh,'#00000088');
 [['#252d39',0],['#1b212b',0.35],['#12161d',0.7]].forEach(s=>c.fillRect(gx,y+bh*s[1],gw,bh*0.35+0.5,s[0]));
 c.polyline([[gx,y],[gx+gw,y],[gx+gw,y+bh],[gx,y+bh],[gx,y]],1,DIM);c.line(gx+1,y+1,gx+gw-1,y+1,1,'#ffffff40');
 c.line(gx+gw/2,y+3,gx+gw/2,y+bh-3,1,'#506176');
 const lat=latOf(state);if(valid(item.value)&&lat!==null){const r=bh*0.3,cx=gx+gw/2+Math.max(-1,Math.min(1,lat/2))*(gw/2-r-3),cy=y+bh/2;
  c.arc(cx,cy,0,r,0,360,tone(BLUE,-0.35));c.arc(cx,cy,0,r*0.82,0,360,BLUE);c.arc(cx-r*0.28,cy-r*0.3,0,r*0.35,0,360,'#ffffff88');}
 return {from:gx,span:gw-7};
}
function drawAux(cv,state,display,geometry){
 const cfg=state.config,selected=auxConfig(cfg[display+'AuxConfig']),h=display==='hud';
 const columns=geometry||{left:h?64:200,right:h?452:658,width:h?160:230,top:h?100:310,bottom:h?188:422};
 const slots=metricSlots(selected.items),numberSize=h?26.4:32,labelSize=h?19:22,unitSize=h?14:15,scaleSize=15,shift=(columns.textShift||0)+(h&&selected.mode==='values'?cfg.hudAuxTextOffsetY:0);
 const reads=ownReads(cfg,display);
 [0,1].forEach(side=>{
  const x=side?columns.right:columns.left,w=columns.width,group=slots.filter(s=>s.side===side);
  const top=Math.min(columns.top-20,...group.map(s=>valueY(h,cfg,s,shift)-(s.rows===2?25:h?46:55)-labelSize-8))-12;
  const bottom=Math.max(columns.bottom+12,...group.map(s=>valueY(h,cfg,s,shift)+12));
  // (1.6.84, the user) three or four text readouts: each a part of its own, placed on its side's place
  const B={x:x-10,y:top,w:w+20,h:bottom-top};
  const parts=reads.length?group.map(s=>{const y=valueY(h,cfg,s,shift),up=s.rows===2?25:h?46:55,key=reads[s.index-1],b={x:B.x,y:y-up-labelSize-20,w:B.w,h:up+labelSize+32};return {key,b,list:[s],at:readPlace(cfg,display,key,b,B)};}):[{key:side?'AuxRight':'AuxLeft',b:B,list:group,at:cfg}];
  // (1.4.14) on the HUD: the letters bolder and 5 % larger
  parts.forEach(({key,b,list,at})=>part(cv,at,display,key,b,c0=>{const c=h?require('./bold-text').look(c0,{grow:require('./bold-text').HUD_GROW}):c0;
   if(selected.mode==='off')return;
   list.forEach(s=>{
    const item=metric(state,s.id),text=textOf(item);
    const bold={font:'bold'},num={font:'num',literal:true},lit={literal:true};
    if(selected.mode==='values'){
     const y=valueY(h,cfg,s,shift),size0=s.rows===2&&h?16.5:labelSize;c.text(item.label,x,y-(s.rows===2?25:h?46:55),fit(c,item.label,size0,12,w,bold),DIM,bold);
     const uw=c.textWidth(item.unit,unitSize,lit);let size=h?(s.rows===2?30:59.4):(s.rows===2?40:64);
     while(size>16&&c.textWidth(text,size,num)+uw+5>w)size--;
     c.text(text,x+w-uw-5,y,size,item.colour||WHITE,{font:'num',literal:true,align:'right'});c.text(item.unit,x+w,y,unitSize,DIM,{align:'right',literal:true});return;
    }
    const labelY=columns.top+15,y=columns.top+29,bh=h?28.8:26,gw=w*0.9,gx=x+(w-gw)/2;
    const uw=item.unit?c.textWidth(item.unit,unitSize,lit):0;
    if(TEXT_ONLY.includes(s.id)){
     c.text(item.label,x,labelY,fit(c,item.label,labelSize,12,w,bold),DIM,bold);
     let size=BIG_TEXT.includes(s.id)?(h?44:50):(h?36:42);while(size>16&&c.textWidth(text,size,num)+uw+6>w)size--;
     c.text(text,x+w-(uw?uw+6:0),y+bh+(BIG_TEXT.includes(s.id)?6:0),size,item.colour||WHITE,{font:'num',literal:true,align:'right'});if(uw)c.text(item.unit,x+w,y+bh,unitSize,DIM,{align:'right',literal:true});return;
    }
    if(s.id==='phoneCharge'){
     const k=Math.min((columns.bottom-columns.top)/66,w/118),tx=x+42*k,room=w-42*k,ls=Math.min(labelSize,16*k),us=Math.min(unitSize,15*k),pw=c.textWidth(item.unit,us,lit)+3*k;
     phoneGauge(c,item,x+2*k,columns.top,k,chargingOf(state));c.text(item.label,tx,columns.top+17*k,fit(c,item.label,ls,11,room,bold),DIM,bold);
     let size=38*k;while(size>16&&c.textWidth(text,size,num)+pw>room)size-=0.5;
     c.text(text,tx,columns.top+53*k,size,WHITE,num);c.text(item.unit,tx+c.textWidth(text,size,num)+3*k,columns.top+53*k,us,DIM,lit);return;
    }
    // Value and unit share the label's line: shrink only a label that would collide.
    const vw=c.textWidth(text,numberSize,num);
    c.text(item.label,x,labelY,fit(c,item.label,labelSize,11,w-vw-uw-14,bold),DIM,bold);
    c.text(text,x+w-uw-5,labelY,numberSize,WHITE,{font:'num',literal:true,align:'right'});c.text(item.unit,x+w,labelY,unitSize,DIM,{align:'right',literal:true});
    const fraction=fractionOf(item);
    const scale=s.id==='outside'||s.id==='oil'||s.id==='coolant'||s.id==='gearbox'?thermometer(c,item,gx,y,gw,bh,fraction):s.id==='gforce'?gforceGauge(c,item,gx,y,gw,bh,state):s.id==='batteryCharge'||s.id==='hvCharge'?batteryGauge(c,item,gx,y,gw,bh,fraction):barGauge(c,item,gx,y,gw,bh,fraction);
    [0,0.5,1].forEach(f=>{const px=scale.from+scale.span*f;c.line(px,y+bh+3,px,y+bh+6,1,DIM);c.text((s.id==='gforce'?(f-0.5)*4:item.minimum+(item.maximum-item.minimum)*f).toFixed(s.id==='gforce'?1:item.decimals),px,columns.bottom,scaleSize,DIM,{align:'center',font:'num',literal:true});});
   });
  }));
 });
}
module.exports={gearText,drawAux,metric,valueY,look,STEPS};
