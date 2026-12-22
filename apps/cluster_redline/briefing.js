'use strict';
// (1.6.43, the user) The first start's briefing, 5 s after the greeting's 5 s (driver-greeting.js): the outside temperature,
// the lowest tyre pressure and the battery, with one line under them: all fine, or what to look at. Only values the car
// has sent; none at all: no briefing. The limits are the ice warning's (hudIceTemp) and the tyre alert's (hudTpmsLow).
const {tr}=require('./strings'),ok=v=>typeof v==='number'&&isFinite(v);
const W=520,H=190,Y=130,LOW_VOLT=11.8;   // under 11.8 V with the car just started: hardly any charge
/** {items: [{label, value, unit, tone}], foot, warn} from the readouts' values, or null. */
function of(aux,cfg){
 const a=aux||{},T=require('./tpms-hud'),items=[],warn=[];
 if(ok(a.outside)){const ice=a.outside<=(cfg.hudIceTemp||3);items.push({label:tr('Outside'),value:String(Math.round(a.outside)),unit:'°C',tone:ice?'cold':'text'});if(ice)warn.push(tr('Icy roads possible'));}
 const p=a.tyrePressure||{},cs=['FL','FR','RL','RR'].filter(c=>ok(p[c])&&p[c]>0.5);
 if(cs.length){const u=cfg.hudTpmsUnit||'psi',c=cs.reduce((m,x)=>p[x]<p[m]?x:m,cs[0]),low=p[c]<T.limitBar(cfg)-1e-6;items.push({label:tr('Tyres'),value:String(T.shown(p[c],u)),unit:T.unitName(u),tone:low?'red':'text'});if(low)warn.push(tr(T.NAMES[c])+' '+tr('pressure low'));}
 if(ok(a.batteryVoltage)){const low=a.batteryVoltage<LOW_VOLT;items.push({label:tr('Battery'),value:a.batteryVoltage.toFixed(1),unit:'V',tone:low?'red':'text'});if(low)warn.push(tr('Battery low'));}
 else if(ok(a.batteryCharge)){const low=a.batteryCharge<(cfg.hudBatteryLow||60);items.push({label:tr('Battery'),value:String(Math.round(a.batteryCharge)),unit:'%',tone:low?'red':'text'});if(low)warn.push(tr('Battery low'));}
 return items.length?{items,foot:warn.length?warn.join(' · '):tr('All fine'),warn:warn.length>0}:null;
}
const TONE={text:'#f4f7fb',cold:'#37c6ff',red:'#ff3b3b'};
/** The picture; card: on the dark card the cluster's greeting has. */
function draw(b,card){
 const {Canvas}=require('./kit/canvas');require('./crisp-text');
 const cv=new Canvas(W,H),L={literal:true},C={literal:true,align:'center'},B={literal:true,font:'bold'},CB={literal:true,font:'bold',align:'center'};cv.clear([0,0,0,0]);if(card)cv.roundRect(0,0,W,H,18,[8,12,18,235]);
 cv.text(tr('Before you set off'),W/2,36,26,TONE.text,CB);cv.fillRect(W/2-60,48,120,3,'#37c6ff');
 const q=160,x0=(W-q*b.items.length)/2;
 b.items.forEach((it,i)=>{const cx=x0+q*i+q/2,vw=cv.textWidth(it.value,40,B),uw=cv.textWidth(it.unit,18,L)+5,x=cx-(vw+uw)/2;
  cv.text(it.label,cx,88,18,'#8fa3bb',C);cv.text(it.value,x,130,40,TONE[it.tone],B);cv.text(it.unit,x+vw+5,130,18,'#c1cddd',L);if(i)cv.fillRect(x0+q*i,72,1,62,'#2a3440');});
 let s=22;while(s>14&&cv.textWidth(b.foot,s,B)>W-24)s--;cv.text(b.foot,W/2,172,s,b.warn?'#ffb020':'#3ddc6a',CB);
 return cv;
}
const key=b=>JSON.stringify(b);
module.exports={of,draw,key,W,H,Y,LOW_VOLT};
