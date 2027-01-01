'use strict';
const { Canvas } = require('./kit/canvas');
const NIXIE = require('./nixie');
const { drawMark } = require('./m-mark');
const FINE = require('./fine-face');   // (1.7.84) how everything here is painted
const BT=require('./bold-text'),{part:part0}=require('./component-canvas');
// (1.4.14, the user) every letter on the HUD bolder and 5 % larger: each part draws on a surface that does so
const part=(cv,cfg,d,n,b,paint,sub)=>part0(cv,cfg,d,n,b,(c,...more)=>paint(BT.look(c,{grow:BT.HUD_GROW}),...more),sub);
const {drawAux}=require('./aux-draw');
const {alertStage,alertState}=require('./shift-alert'),evLook=require('./electric-power').lookOf;
const W = 800, H = 240;
const TYPE = { rpm:59.4, rpmUnit:19.8, label:15.4, value:26.4, unit:12.1, scale:13.2, ticks:16.5, gear:70.4 };
const L = { left:64, right:612, slant:12, alertTop:14, barTop:52, barBottom:84.4, tickBaseline:116, baseline:180,
    miniWidth:160, torqueLeft:64, powerLeft:452, miniBaseline:154, miniTop:162, miniHeight:32, miniLabels:211,
    gaugeScale:0.9, markTop:221, rpmLeft:236, rpmRight:440 };
const RED='#ff2a2a',WHITE='#f4f7fb';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function layoutFor(cfg) {
    if(cfg.hudAlertStyle!=='circle')return L;
    const result=Object.assign({},L,{barTop:18,barBottom:50.4,tickBaseline:82,baseline:146,miniBaseline:120,miniTop:134,miniHeight:32,miniLabels:184,markTop:189});
    ['alertTop','barTop','barBottom','tickBaseline','baseline','miniBaseline','miniTop','miniLabels','markTop'].forEach(k=>{result[k]+=20;});return result;
}
function metricUnitSize(cv,value,unit,width,size) {
    const nw=cv.textWidth(value,size,{font:'num',literal:true});
    const natural=cv.textWidth(unit,TYPE.rpmUnit,{font:'bold',literal:true});
    return Math.max(TYPE.unit,Math.min(TYPE.rpmUnit,TYPE.rpmUnit*Math.max(0,width-nw-8)/Math.max(1,natural)));
}
// (1.6.105) the figure as a nixie tube's when that is on (n: nixie.js look) and it is white
function figure(cv,value,x,y,size,tint,font,n) {
    if(n!==null&&typeof cv.blit==='function'&&NIXIE.mine(value,size,tint,'rpm')){NIXIE.draw(cv,value,x,y,size,cv.textWidth(value,size,{font,literal:true}),n);return;}
    FINE.lit(cv,value,x,y,size,tint===RED?'red':'white',{font,literal:true});
}
function metric(cv,value,unit,left,right,baseline,size,tint,n) {
    const unitSize=metricUnitSize(cv,value,unit,right-left,size),uw=cv.textWidth(unit,unitSize,{font:'bold',literal:true});
    const nw=cv.textWidth(value,size,{font:'num',literal:true}),x=(left+right-nw-8-uw)/2;
    figure(cv,value,x,baseline,size,tint,'num',n);
    cv.text(unit,x+nw+8,baseline,unitSize,FINE.LABEL,{font:'bold',literal:true});
}
// (1.7.84) the round alert's ring, the gear inside it; without it the gear beside the middle of the bar (mid)
const RING={cx:712,cy:72,r:56};
// the gear: its figure large, the letter before it (D, S, M) small beside or above it
function paintGear(c,gear,ring,mid,n) {
    const m=/^([DSM])(\d+)$/.exec(gear),v=m?m[2]:gear,o={font:'bold',literal:true};let size=ring?66:88;const room=ring?66:112;
    while(size>24&&c.textWidth(v,size,o)>room)size-=2;
    const w=c.textWidth(v,size,o),cx=ring?ring.cx:712,base=ring?ring.cy+(m?size*0.36+8:size*0.36):mid+size*0.36;
    figure(c,v,cx-w/2,base,size,WHITE,'bold',n);
    if(m)c.text(m[1],ring?cx:cx+w/2+7,ring?ring.cy-24:base-size*0.72+20,ring?22:28,FINE.LETTER,Object.assign({align:ring?'center':'left'},o));
}
function draw(state,target) {
    const cv=target||new Canvas(W,H),cfg=state.config,l=layoutFor(cfg),alert=alertState(state),ev=evLook(state.ev);
    if(!target)cv.clear([0,0,0,0]);
    if(require('./display-config').oldOn(cfg,'hud')){require('./own-old').hud(state,cv,{layoutFor,TYPE});return cv;}   // (1.7.90) painted as before 1.7.84
    if(!cfg.hudMarkHidden)part(cv,cfg,'hud','Mark',{x:303,y:l.markTop,w:54,h:17},c=>drawMark(c,330,l.markTop,54,17));
    const span=l.right-l.left-l.slant;
    const gaugeBounds={x:50,y:l.barTop-5,w:580,h:l.tickBaseline-l.barTop+14};
    part(cv,cfg,'hud','RpmGauge',gaugeBounds,c=>FINE.track(c,l,span,cfg,ev),'track');
    // (1.6.113) on electricity: its power, blue, without the red zone and the numbers
    part(cv,cfg,'hud','RpmGauge',gaugeBounds,c=>ev?FINE.fill(c,l,span,cfg,ev.f*cfg.maxRpm,ev.col):FINE.fill(c,l,span,cfg,clamp(state.rpm,0,cfg.maxRpm)),'fill');
    part(cv,cfg,'hud','RpmGauge',gaugeBounds,c=>{if(!ev)FINE.scale(c,l,span,cfg,TYPE.ticks);},'ticks');
    const gear=typeof state.gear==='string'&&/^(?:[DSM]?(?:[1-9]|10)|P|R|N|D|--)$/.test(state.gear)?state.gear:'--',mid=(l.barTop+l.barBottom)/2;
    const alertBounds=cfg.hudAlertStyle==='circle'?{x:RING.cx-RING.r-8,y:RING.cy-RING.r-8,w:2*RING.r+16,h:2*RING.r+16}:{x:l.left-2,y:l.alertTop-2,w:span+l.slant+4,h:16};
    const paintAlert=c=>{
        if(cfg.hudAlertHidden)return;
        if(cfg.hudAlertStyle==='circle')FINE.alertRing(c,RING,cfg,ev?ev.f*cfg.maxRpm:clamp(Math.round(state.rpm/40)*40,0,cfg.maxRpm),ev?{}:alert,ev&&ev.col);   // (in steps of 40 rpm, as it is drawn again: render-state.js)
        else if(!ev)FINE.alertLine(c,l,span,alert);
    };
    if(cfg.hudAlertStyle!=='circle')part(cv,cfg,'hud','Alert',alertBounds,paintAlert);
    part(cv,cfg,'hud','RpmValue',{x:l.rpmLeft-3,y:l.baseline-70,w:l.rpmRight-l.rpmLeft+6,h:76},c=>{
        if(ev){c.text(ev.word,(l.rpmLeft+l.rpmRight)/2,l.baseline,TYPE.rpm*0.85,ev.col,{align:'center',font:'bold',literal:true});return;}
        const num=String(Math.round(state.rpm/10)*10);let size=TYPE.rpm;
        while(size>24&&c.textWidth(num,size,{font:'num',literal:true})+8+c.textWidth('RPM',TYPE.unit,{font:'bold',literal:true})>l.rpmRight-l.rpmLeft)size--;
        metric(c,num,'RPM',l.rpmLeft,l.rpmRight,l.baseline,size,state.shift?RED:WHITE,NIXIE.look(state));
    });
    drawAux(cv,state,'hud',{left:l.torqueLeft,right:l.powerLeft,width:l.miniWidth,top:cfg.hudAlertStyle==='circle'?125:133,bottom:cfg.hudAlertStyle==='circle'?204:211,textShift:cfg.hudAlertStyle==='circle'?20:0});
    const circle=cfg.hudAlertStyle==='circle',left=circle?Math.min(620,alertBounds.x):620,right=790;
    const top=circle?alertBounds.y:mid-46,bottom=circle?alertBounds.y+alertBounds.h:mid+40;
    part(cv,cfg,'hud','Gear',{x:left,y:top,w:right-left,h:bottom-top},c=>{if(circle)paintAlert(c);paintGear(c,gear,circle?RING:null,mid,NIXIE.look(state));});
    return cv;
}
function difference(previous, next) {
    const stride = W * 4;
    const rects = [], parts = [];
    [[0, 0, W, 65], [0, 65, 630, 155], [0, 155, L.rpmLeft, H],
        [L.rpmLeft, 155, L.rpmRight, H], [L.rpmRight, 155, 630, H], [630, 65, W, H]].forEach((region) => {
        const [x0, top, x1, bottom] = region;
        let left = x1, right = -1, first = H, last = -1;
        for (let y = top; y < bottom; y++) {
            const offset = y * stride;
            if (previous.slice(offset + x0 * 4, offset + x1 * 4).equals(next.slice(offset + x0 * 4, offset + x1 * 4))) continue;
            let a = x0, b = x1 - 1;
            while (a < x1 && previous.readUInt32LE(offset + a * 4) === next.readUInt32LE(offset + a * 4)) a++;
            while (b > a && previous.readUInt32LE(offset + b * 4) === next.readUInt32LE(offset + b * 4)) b--;
            left = Math.min(left, a); right = Math.max(right, b); first = Math.min(first, y); last = y;
        }
        if (last < first) return;
        const r = { x: left, y: first, w: right - left + 1, h: last - first + 1 };
        rects.push(r);
        for (let y = first; y <= last; y++) parts.push(next.slice(y * stride + left * 4, y * stride + (right + 1) * 4));
    });
    return { rects, pixels: Buffer.concat(parts) };
}
module.exports = { draw, difference, W, H, layout: L, layoutFor, RING, typography: TYPE, alertStage, alertState };
