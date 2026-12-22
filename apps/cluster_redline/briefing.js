'use strict';
// (1.6.43, the user) The briefing under the greeting at the engine start (greeting-overlay.js): the outside temperature,
// the lowest tyre pressure and the battery, with one line under them: all fine, or what to look at. Only values the car
// has sent; none at all: no briefing. The limits are the ice warning's (hudIceTemp) and the tyre alert's (hudTpmsLow).
const {tr}=require('./strings'),ok=v=>typeof v==='number'&&isFinite(v);
const LOW_VOLT=11.8;   // under 11.8 V with the car just started: hardly any charge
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
/** Draws it under the greeting's words: x0, w: the room; y0: the labels' line; k: the size (the cluster's larger). */
function under(cv,b,x0,w,y0,k){
 const L={literal:true},B={literal:true,font:'bold'},q=Math.min(w/b.items.length,150*k),x1=x0+(w-q*b.items.length)/2;
 b.items.forEach((it,i)=>{const cx=x1+q*i+q/2,vw=cv.textWidth(it.value,32*k,B),uw=cv.textWidth(it.unit,16*k,L)+4*k,x=cx-(vw+uw)/2;
  cv.text(it.label,cx,y0,17*k,'#8fa3bb',{literal:true,align:'center'});cv.text(it.value,x,y0+35*k,32*k,TONE[it.tone],B);cv.text(it.unit,x+vw+4*k,y0+35*k,16*k,'#c1cddd',L);if(i)cv.fillRect(x1+q*i,y0-13*k,1,50*k,'#2a3440');});
 let z=19*k;while(z>12&&cv.textWidth(b.foot,z,B)>w-16)z--;cv.text(b.foot,x0+w/2,y0+66*k,z,b.warn?'#ffb020':'#3ddc6a',{literal:true,font:'bold',align:'center'});
}
module.exports={of,under,LOW_VOLT};
