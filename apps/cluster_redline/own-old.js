'use strict';
// (1.7.90, the user: some like the earlier drawings better) the two default designs as they were painted before 1.7.84, for the
// design list's "Earlier look" button: the HUD's (hud) and the cluster's (cluster) face and the auxiliary items' bar (barGauge,
// aux-draw.js). Places, parts and settings are today's; hud-draw.js, draw.js and aux-draw.js come here only while it is on.
const fonts=require('./kit/fonts'),{mix}=require('./kit/canvas'),{drawMark}=require('./m-mark'),rpmColors=require('./rpm-colors'),NIXIE=require('./nixie');
const BT=require('./bold-text'),{part:part0}=require('./component-canvas'),{alertState}=require('./shift-alert'),evLook=require('./electric-power').lookOf;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),RED='#ff2a2a',WHITE='#f4f7fb';
// (1.5.3) the RPM bar's quads kept up to the rpm now (band-cache.js: the same pixels, a few quads a frame)
const BAND=new (require('./band-cache').BandCache)();
// (1.4.14, the user) every letter on the HUD bolder and 5 % larger: each part draws on a surface that does so
const partHud=(cv,cfg,d,n,b,paint,sub)=>part0(cv,cfg,d,n,b,(c,...more)=>paint(BT.look(c,{grow:BT.HUD_GROW}),...more),sub);
function gearLayout(cv,gear,l,TYPE) {
    let size=TYPE.gear,width,top,bottom,diameter;
    do {
        const f=fonts.get('bold',size,gear),scale=f?size/f.size:1;
        const glyphs=f?Array.from(gear,c=>f.glyphs[c.codePointAt(0)]).filter(Boolean):[];
        top=glyphs.length?Math.min.apply(null,glyphs.map(g=>g[5]))*scale:-size*0.72;
        bottom=glyphs.length?Math.max.apply(null,glyphs.map(g=>g[5]+g[3]))*scale:0;
        const reference=f&&f.glyphs[68];
        diameter=(gear==='--'&&reference?reference[3]*scale:bottom-top)*0.7;width=cv.textWidth(gear,size,{font:'bold',literal:true});
        if(width+12+diameter<=160||size<=44)break;
        size-=1;
    }while(true);
    const baseline=(l.barTop+l.barBottom)/2-(top+bottom)/2,right=780;
    return {size,right,baseline,left:right-width,diameter,cx:right-width-12-diameter/2,cy:baseline+(top+bottom)/2};
}
function metricUnitSize(cv,value,unit,width,size,TYPE) {
    const nw=cv.textWidth(value,size,{font:'num',literal:true});
    const natural=cv.textWidth(unit,TYPE.rpmUnit,{font:'bold',literal:true});
    return Math.max(TYPE.unit,Math.min(TYPE.rpmUnit,TYPE.rpmUnit*Math.max(0,width-nw-8)/Math.max(1,natural)));
}
// (1.6.105) the figure as a nixie tube's when that is on (n: nixie.js look) and it is white
function figure(cv,value,x,y,size,tint,font,n) {
    if(n!==null&&typeof cv.blit==='function'&&NIXIE.mine(value,size,tint,'rpm')){NIXIE.draw(cv,value,x,y,size,cv.textWidth(value,size,{font,literal:true}),n);return;}
    cv.text(value,x,y,size,tint,{font,literal:true});
}
function metric(cv,value,unit,left,right,baseline,size,tint,n,TYPE) {
    const unitSize=metricUnitSize(cv,value,unit,right-left,size,TYPE),uw=cv.textWidth(unit,unitSize,{font:'bold',literal:true});
    const nw=cv.textWidth(value,size,{font:'num',literal:true}),x=(left+right-nw-8-uw)/2;
    figure(cv,value,x,baseline,size,tint,'num',n);
    cv.text(unit,x+nw+8,baseline,unitSize,tint,{font:'bold',literal:true});
}
/** api: hud-draw.js's { layoutFor, TYPE }. */
function hud(state,cv,{layoutFor,TYPE}) {
    const cfg=state.config,l=layoutFor(cfg),alert=alertState(state),ev=evLook(state.ev);
    if(!cfg.hudMarkHidden)partHud(cv,cfg,'hud','Mark',{x:303,y:l.markTop,w:54,h:17},c=>drawMark(c,330,l.markTop,54,17));
    const span=l.right-l.left-l.slant;
    const gaugeBounds={x:50,y:l.barTop-5,w:580,h:l.tickBaseline-l.barTop+14};
    const gaugeBand=(c,a,b,tint)=>{if(b<=a)return;const x=l.left+span*a/cfg.maxRpm,z=l.left+span*b/cfg.maxRpm;c.quad([[x+l.slant,l.barTop],[z+l.slant,l.barTop],[z,l.barBottom],[x,l.barBottom]],tint);};
    partHud(cv,cfg,'hud','RpmGauge',gaugeBounds,c=>{
        gaugeBand(c,0,cfg.maxRpm,'#1b212b');if(!ev)gaugeBand(c,cfg.redlineRpm,cfg.maxRpm,'#4c1621');
    },'track');
    partHud(cv,cfg,'hud','RpmGauge',gaugeBounds,(c,image,raw)=>{
        const quad=(q,a,b,tint)=>{if(b<=a)return;const x=l.left+span*a/cfg.maxRpm,z=l.left+span*b/cfg.maxRpm;q.quad([[x+l.slant,l.barTop],[z+l.slant,l.barTop],[z,l.barBottom],[x,l.barBottom]],tint);};
        if(ev){quad(c,0,ev.f*cfg.maxRpm,ev.col);return;}   // (1.6.113) on electricity: its power, blue
        const top=clamp(state.rpm,0,cfg.maxRpm);
        if(BAND.fill(image,raw,[l.left,l.slant,l.barTop,l.barBottom,span,cfg.maxRpm],top,(q,a,b)=>quad(q,a,b,rpmColors.colorAt(a,cfg)),[l.barTop,l.barBottom]))return;
        for(let rpm=0;rpm<top;rpm+=50)quad(c,rpm,Math.min(rpm+75,top),rpmColors.colorAt(rpm,cfg));
    },'fill');
    partHud(cv,cfg,'hud','RpmGauge',gaugeBounds,c=>{
        for(let rpm=500;rpm<cfg.maxRpm;rpm+=500){const x=l.left+span*rpm/cfg.maxRpm;c.line(x+l.slant,l.barTop,x,l.barBottom,0.8,'#000000');}
        if(!ev)for(let rpm=0;rpm<=cfg.maxRpm;rpm+=1000){const x=l.left+span*rpm/cfg.maxRpm,tint=rpm>=cfg.redlineRpm?RED:'#aeb9c6';c.line(x,l.barBottom+4,x,l.barBottom+10,1,tint);c.text(String(rpm/1000),x,l.tickBaseline,TYPE.ticks,tint,{align:'center',font:'num',literal:true});}
    },'ticks');
    const gear=typeof state.gear==='string'&&/^(?:[DSM]?(?:[1-9]|10)|P|R|N|D|--)$/.test(state.gear)?state.gear:'--',gl=gearLayout(cv,gear,l,TYPE);
    const alertBounds=cfg.hudAlertStyle==='circle'?{x:gl.cx-gl.diameter/2-3,y:gl.cy-gl.diameter/2-3,w:gl.diameter+6,h:gl.diameter+6}:{x:l.left-2,y:l.alertTop-2,w:span+l.slant+4,h:16};
    const paintAlert=c=>{
        if(cfg.hudAlertHidden||ev)return;
        if(cfg.hudAlertStyle!=='circle')for(let i=0;i<12;i++){
            const a=l.left+span*i/12,b=l.left+span*(i+1)/12-1,color=alert.dark?'#711318':alert.color;
            c.quad([[a+l.slant,l.alertTop],[b+l.slant,l.alertTop],[b,l.alertTop+12],[a,l.alertTop+12]],i<alert.lit?color:'#000000');
        }
        else if(alert.visible&&!alert.dark)c.arc(gl.cx,gl.cy,0,gl.diameter/2,0,360,alert.color);
    };
    if(cfg.hudAlertStyle!=='circle')partHud(cv,cfg,'hud','Alert',alertBounds,paintAlert);
    partHud(cv,cfg,'hud','RpmValue',{x:l.rpmLeft-3,y:l.baseline-70,w:l.rpmRight-l.rpmLeft+6,h:76},c=>{
        if(ev){c.text(ev.word,(l.rpmLeft+l.rpmRight)/2,l.baseline,TYPE.rpm*0.85,ev.col,{align:'center',font:'bold',literal:true});return;}
        const num=String(Math.round(state.rpm/10)*10);let size=TYPE.rpm;
        while(size>24&&c.textWidth(num,size,{font:'num',literal:true})+8+c.textWidth('RPM',TYPE.unit,{font:'bold',literal:true})>l.rpmRight-l.rpmLeft)size--;
        metric(c,num,'RPM',l.rpmLeft,l.rpmRight,l.baseline,size,state.shift?RED:WHITE,NIXIE.look(state),TYPE);
    });
    require('./aux-draw').drawAux(cv,state,'hud',{left:l.torqueLeft,right:l.powerLeft,width:l.miniWidth,top:cfg.hudAlertStyle==='circle'?125:133,bottom:cfg.hudAlertStyle==='circle'?204:211,textShift:cfg.hudAlertStyle==='circle'?20:0});
    const circle=cfg.hudAlertStyle==='circle',left=circle?Math.min(620,alertBounds.x):620,right=790;
    const top=Math.min(gl.baseline-TYPE.gear,circle?alertBounds.y:Infinity),bottom=Math.max(gl.baseline+14,circle?alertBounds.y+alertBounds.h:0);
    partHud(cv,cfg,'hud','Gear',{x:left,y:top,w:right-left,h:bottom-top},c=>{figure(c,gear,gl.right-c.textWidth(gear,gl.size,{font:'bold',literal:true}),gl.baseline,gl.size,WHITE,'bold',NIXIE.look(state));if(circle)paintAlert(c);});
}
// Depth for the cluster RPM bar: whole-length translucent overlays on the flat bands,
// so the colour slices keep no seams (lit/gloss top and shaded bottom on the fill,
// inner shadow on the track). The HUD keeps its flat bar (dark overlays dim a HUD).
function shade(c,x0,x1,top,bottom,slant,t0,t1,col){if(x1<=x0)return;const h=bottom-top,a=slant*(1-t0),b=slant*(1-t1);c.quad([[x0+a,top+h*t0],[x1+a,top+h*t0],[x1+b,top+h*t1],[x0+b,top+h*t1]],col);}
function lit(c,x0,x1,top,bottom,slant){shade(c,x0,x1,top,bottom,slant,0,0.45,'#ffffff3a');shade(c,x0,x1,top,bottom,slant,0.06,0.2,'#ffffff3c');shade(c,x0,x1,top,bottom,slant,0.68,1,'#00000066');}
function recess(c,x0,x1,top,bottom,slant){shade(c,x0,x1,top,bottom,slant,0,0.32,'#00000070');shade(c,x0,x1,top,bottom,slant,0.85,1,'#ffffff14');}
/** L, W: draw.js's places. */
function cluster(state,cv,L,W) {
    const cfg=state.config,ev=evLook(state.ev),rpm=ev?ev.f*cfg.maxRpm:state.rpm;
    if(!cfg.clusterMarkTopHidden)part0(cv,cfg,'cluster','MarkTop',{x:W/2-44,y:L.markTop,w:88,h:28},c=>drawMark(c,W/2,L.markTop));
    if(!cfg.clusterMarkBottomHidden)part0(cv,cfg,'cluster','MarkBottom',{x:W/2-44,y:L.markBottom,w:88,h:28},c=>drawMark(c,W/2,L.markBottom));
    const span=L.right-L.left-L.slant;
    const gaugeBounds={x:204,y:L.top-5,w:680,h:90},band=(c,a,b,color)=>{if(b<=a)return;const xa=L.left+span*a/cfg.maxRpm,xb=L.left+span*b/cfg.maxRpm;c.quad([[xa+L.slant,L.top],[xb+L.slant,L.top],[xb,L.bottom],[xa,L.bottom]],color);};
    part0(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>{band(c,0,cfg.maxRpm,'#1b212b');if(!ev)band(c,cfg.redlineRpm,cfg.maxRpm,'#4c1621');recess(c,L.left,L.left+span,L.top,L.bottom,L.slant);},'track');
    part0(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>{
        const polygon=(a,b,color)=>{if(b<=a)return;const xa=L.left+span*a/cfg.maxRpm,xb=L.left+span*b/cfg.maxRpm;c.quad([[xa+L.slant,L.top],[xb+L.slant,L.top],[xb,L.bottom],[xa,L.bottom]],color);};
        const top=clamp(rpm,0,cfg.maxRpm);
        if(ev)polygon(0,top,ev.col);else for(let r=0;r<top;r+=50)polygon(r,Math.min(r+75,top),rpmColors.colorAt(r,cfg));
        if(top>0)lit(c,L.left,L.left+span*top/cfg.maxRpm,L.top,L.bottom,L.slant);
    },'fill');
    part0(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>{
        for(let r=500;r<cfg.maxRpm;r+=500){const x=L.left+span*r/cfg.maxRpm;c.line(x+L.slant,L.top,x,L.bottom,0.7,'#05060a');}
        if(!ev)for(let r=0;r<=cfg.maxRpm;r+=500){const x=L.left+span*r/cfg.maxRpm,major=r%1000===0,color=r>=cfg.redlineRpm?RED:'#b8c2d1';c.line(x,L.bottom+5,x,L.bottom+(major?13:9),1,color);if(major)c.text(String(r/1000),x,187,22,color,{align:'center',font:'num'});}
    },'ticks');
    part0(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>{const top=clamp(rpm,0,cfg.maxRpm);if(top>0){const x=L.left+span*top/cfg.maxRpm;c.line(x+L.slant,L.top-2,x,L.bottom+2,3,WHITE);}},'cursor');
    const gear=typeof state.gear==='string'&&/^(?:[DSM]?(?:[1-9]|10)|P|R|N|D|--)$/.test(state.gear)?state.gear:'--';
    const gearWidth=cv.textWidth(gear,74,{font:'bold',literal:true}),font=fonts.get('bold',74,gear),glyphs=font?Array.from(gear,c=>font.glyphs[c.codePointAt(0)]).filter(Boolean):[];
    const scale=font?74/font.size:1,top=glyphs.length?Math.min.apply(null,glyphs.map(g=>g[5]))*scale:-54,bottom=glyphs.length?Math.max.apply(null,glyphs.map(g=>g[5]+g[3]))*scale:0,diameter=(gear==='--'&&font&&font.glyphs[68]?font.glyphs[68][3]*scale:bottom-top)*0.7;
    const circleX=W/2-gearWidth/2-12-diameter/2,circleY=400+(top+bottom)/2,alert=alertState(state);
    part0(cv,cfg,'cluster','Alert',cfg.clusterAlertStyle==='circle'?{x:circleX-diameter/2-3,y:circleY-diameter/2-3,w:diameter+6,h:diameter+6}:{x:L.left-2,y:L.alertTop-2,w:span+L.slant+4,h:24},c=>{
        if(ev)return;
        if(cfg.clusterAlertStyle==='circle'){
            if(alert.visible&&!alert.dark)c.arc(circleX,circleY,0,diameter/2,0,360,alert.color);
        }else for(let i=0;i<12;i++){
            const a=L.left+span*i/12,b=L.left+span*(i+1)/12-0.5,color=alert.dark?'#711318':alert.color;
            c.quad([[a+L.slant,L.alertTop],[b+L.slant,L.alertTop],[b,L.alertBottom],[a,L.alertBottom]],i<alert.lit?color:'#000000');
        }
    });
    part0(cv,cfg,'cluster','RpmValue',{x:380,y:190,w:330,h:94},c=>{
        if(ev){c.text(ev.word,W/2,270,72,ev.col,{align:'center',font:'bold',literal:true});return;}
        const num=String(Math.round(rpm/10)*10),size=78,nw=c.textWidth(num,size,{font:'num'}),sw=c.textWidth('RPM',22,{font:'bold',literal:true}),nx=(W-nw-10-sw)/2,tint=state.shift?RED:WHITE;
        c.text(num,nx,270,size,tint,{font:'num'});c.text('RPM',nx+nw+10,270,22,tint,{font:'bold',literal:true});
    });
    part0(cv,cfg,'cluster','Gear',{x:W/2-gearWidth/2-4,y:320,w:gearWidth+8,h:96},c=>c.text(gear,W/2,400,74,WHITE,{align:'center',font:'bold'}));
    require('./aux-draw').drawAux(cv,state,'cluster');
}
const BLUE='#1caeff',valid=n=>typeof n==='number'&&isFinite(n),tone=(c,f)=>mix(c,f>0?'#ffffff':'#000000',Math.abs(f));
// Slanted band. With [top, mid, bottom] it is drawn as a solid mid-tone band with a
// lighter upper and darker lower band on top (no seams between slices).
function band(c,gx,y,length,bh,slant,stops){
 if(length<=0)return;
 const strip=(t0,t1,color)=>{const l0=slant*(1-t0),l1=slant*(1-t1);c.quad([[gx+l0,y+bh*t0],[gx+l0+length,y+bh*t0],[gx+l1+length,y+bh*t1],[gx+l1,y+bh*t1]],color);};
 if(stops.length===1){strip(0,1,stops[0]);return;}
 strip(0,1,stops[1]);strip(0,0.38,stops[0]);strip(0.68,1,stops[2]);
}
function barGauge(c,item,gx,y,gw,bh,fraction,peak){
 const slant=7,span=gw-slant;
 band(c,gx+2,y+2,span,bh,slant,['#00000088']);                                  // drop shadow (cluster)
 band(c,gx,y,span,bh,slant,['#2c3543','#181e27','#0d1117']);                   // recessed track
 c.line(gx+slant,y+0.5,gx+slant+span,y+0.5,1,'#3c4858');
 if(fraction>0){
  band(c,gx,y,span*fraction,bh,slant,[tone(BLUE,0.5),BLUE,tone(BLUE,-0.4)]);
  band(c,gx+slant*0.1,y+1.5,span*fraction-1.5,bh*0.2,slant*0.2,['#ffffff50']);   // gloss
 }
 if(valid(item.value))c.line(gx+slant+span*fraction,y-1,gx+span*fraction,y+bh+1,1.5,WHITE);
 if(valid(item.peak))c.line(gx+slant,y-2,gx+slant+span*peak,y-2,2,'#ff2a2a');
 return {from:gx,span:gw-7};
}
module.exports={hud,cluster,barGauge};
