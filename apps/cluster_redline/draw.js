'use strict';
const { Canvas } = require('./kit/canvas');
const { drawMark } = require('./m-mark');
const FINE = require('./fine-face');   // (1.7.84) how the default design is painted, as on the HUD
const {part}=require('./component-canvas');
const {drawAux}=require('./aux-draw');
const {alertState}=require('./hud-draw'),evLook=require('./electric-power').lookOf;
const BT=require('./bold-text'),RL=require('./redline-hud');
const W = 1088, H = 480;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const L = { left: 220, right: 868, slant: 14, top: 112, bottom: 153,
    alertTop: 59, alertBottom: 77, miniHeight: 26, markTop: 17, markBottom: 436 };
// the bar's places for fine-face.js; the round alert's ring, the gear inside it
const BAR={left:L.left,right:L.right,slant:L.slant,barTop:L.top,barBottom:L.bottom,tickBaseline:189,alertTop:64,alertHalf:4},RING={cx:W/2,cy:364,r:62},bold=c=>BT.look(c,{grow:1});
// A Redline app layout chosen for the cluster replaces the cluster face: each element painted at its
// final size, placed by Whole layout (the RPM gauge part) and its own move, size and hide.
function drawRedline(state,target){
    const cfg=state.config,layout=RL.rect(cfg,{x:0,y:0,w:W,h:H},'cluster');
    if(target){if(!cfg.clusterRpmGaugeHidden)RL.paint(target,state,layout.w/RL.IW,layout.x,layout.y,0,'cluster');return target;}
    const cache=state.renderCache,cv=cache?(cache.begin(W,H),cache.surface):new Canvas(W,H);if(!cache)cv.clear([0,0,0,0]);
    if(!cfg.clusterRpmGaugeHidden){const key=RL.keys(state,'cluster');RL.scene(state,layout,'cluster',{x:0,y:0,w:W,h:H},key).forEach(({id,key:k,painter,r})=>{if(cache)cache.navigation('redline.'+id,k,painter,state,r);else{const {blitScaled}=require('./component-canvas');blitScaled(cv,painter.draw(state),r);}});}
    return cache?cache.finish():cv;
}
// (1.6.17, the user) the cluster's Music layout: the album cover filling the display (cover-fill.js), kept until the picture changes
let fill={key:null,cv:null};
// (1.6.20) the readouts over the kept cover picture: a new number copies the picture and writes the numbers again
function drawFill(state){const F0=require('./cover-fill');if(F0.lookOf(state)!=='fill')return drawWords(state,F0);if(fill.ly)fill={key:null,cv:null};const m=(state.aux||{}).music||null,F=require('./cover-fill'),k=F.key(m);if(!fill.cv||fill.key!==k){fill={key:k,cv:F.draw(m,W,H),rk:null,out:fill.out};if(module.exports.onFill)try{module.exports.onFill(F.stats.ms,F.stats.picture,m);}catch(e){}}   /* (1.6.27) the drawing time for the probe log (worker.js) */
 fill.cv.noTint=true;   /* (1.6.29) the album cover: no Evening mode colour */
 const r=F.reads(state);if(!r.length)return fill.cv;const rk=F.readKey(r);if(fill.rk!==rk){fill.out=F.compose(fill.cv,r,fill.out);fill.rk=rk;}fill.out.noTint=true;return fill.out;}
// (1.6.46) with the song's lyrics: the picture, the lines over it (kept until the next line) and the readouts over those, each
// layer drawn again only for its own change
function drawWords(state,F){const m=state.aux.music,look=F.lookOf(state),r=F.reads(state),low=r.length>0,k=look+low+F.key(Object.assign({},m,{paused:false})),wk=JSON.stringify(F.wordsKey(state));
 if(!fill.ly||fill.key!==k)fill={key:k,cv:F.base(m,look,low,W,H),ly:fill.ly||new Canvas(W,H),wk:null,rk:null,out:fill.out};
 if(fill.wk!==wk){fill.ly.d.set(fill.cv.d);F.words(fill.ly,m,look,r,W,H);fill.wk=wk;fill.rk=null;}
 fill.ly.noTint=true;if(!low)return fill.ly;const rk=F.readKey(r);if(fill.rk!==rk){fill.out=F.compose(fill.ly,r,fill.out,true);fill.rk=rk;}fill.out.noTint=true;return fill.out;}
function draw(state,target) {
    if(!target&&state.config.clusterDesign==='rl-music'&&!state.config.clusterRpmGaugeHidden)return drawFill(state);
    if(RL.active(state.config,'cluster'))return drawRedline(state,target);
    if(!target&&state.renderCache){state.renderCache.begin(W,H);state.renderCache.face(module.exports,state,{x:0,y:0,w:W,h:H},'cluster');return state.renderCache.finish();}
    const cv=target||new Canvas(W,H),cfg=state.config,ev=evLook(state.ev),rpm=ev?ev.f*cfg.maxRpm:state.rpm;   // (1.6.113) on electricity: its power, blue
    if(!target)cv.clear([0,0,0,0]);
    if(require('./display-config').oldOn(cfg,'cluster')){require('./own-old').cluster(state,cv,L,W);return cv;}   // (1.7.90) painted as before 1.7.84
    if(!cfg.clusterMarkTopHidden)part(cv,cfg,'cluster','MarkTop',{x:W/2-44,y:L.markTop,w:88,h:28},c=>drawMark(c,W/2,L.markTop));
    if(!cfg.clusterMarkBottomHidden)part(cv,cfg,'cluster','MarkBottom',{x:W/2-44,y:L.markBottom,w:88,h:28},c=>drawMark(c,W/2,L.markBottom));
    const span=L.right-L.left-L.slant,circle=cfg.clusterAlertStyle==='circle',top=clamp(rpm,0,cfg.maxRpm);
    const gaugeBounds={x:204,y:L.top-12,w:680,h:100};
    part(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>FINE.track(c,BAR,span,cfg,ev),'track');
    part(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>FINE.fill(c,BAR,span,cfg,top,ev&&ev.col),'fill');
    part(cv,cfg,'cluster','RpmGauge',gaugeBounds,c=>{if(!ev)FINE.scale(bold(c),BAR,span,cfg,23);},'ticks');
    const gear=typeof state.gear==='string'&&/^(?:[DSM]?(?:[1-9]|10)|P|R|N|D|--)$/.test(state.gear)?state.gear:'--',alert=alertState(state);
    part(cv,cfg,'cluster','Alert',circle?{x:RING.cx-RING.r-8,y:RING.cy-RING.r-8,w:2*RING.r+16,h:2*RING.r+16}:{x:L.left-2,y:BAR.alertTop-2,w:span+L.slant+4,h:16},c=>{
        // (in steps of 40 rpm, as it is drawn again: render-state.js)
        if(circle)FINE.alertRing(c,RING,cfg,ev?top:clamp(Math.round(rpm/40)*40,0,cfg.maxRpm),ev?{}:alert,ev&&ev.col);else if(!ev)FINE.alertLine(c,BAR,span,alert);
    });
    part(cv,cfg,'cluster','RpmValue',{x:380,y:190,w:330,h:94},c0=>{const c=bold(c0);
        if(ev){c.text(ev.word,W/2,270,72,ev.col,{align:'center',font:'bold',literal:true});return;}
        const num=String(Math.round(rpm/10)*10),size=78,nw=c.textWidth(num,size,{font:'num',literal:true}),sw=c.textWidth('RPM',22,{font:'bold',literal:true}),nx=(W-nw-10-sw)/2;
        FINE.lit(c,num,nx,270,size,state.shift?'red':'white',{font:'num',literal:true});c.text('RPM',nx+nw+10,270,22,FINE.LABEL,{font:'bold',literal:true});
    });
    // the gear: its figure large, the letter before it (D, S, M) small above it in the ring, beside it without one
    part(cv,cfg,'cluster','Gear',circle?{x:RING.cx-44,y:RING.cy-46,w:88,h:92}:{x:W/2-90,y:318,w:180,h:96},c0=>{
        const c=bold(c0),m=/^([DSM])(\d+)$/.exec(gear),v=m?m[2]:gear,o={font:'bold',literal:true},room=circle?70:120;let size=circle?70:96;while(size>24&&c.textWidth(v,size,o)>room)size-=2;
        const w=c.textWidth(v,size,o),base=circle?RING.cy+size*0.36+(m?9:0):402;FINE.lit(c,v,W/2-w/2,base,size,'white',o);
        if(m)c.text(m[1],circle?W/2:W/2+w/2+8,circle?RING.cy-25:base-size*0.72+21,circle?23:30,FINE.LETTER,Object.assign({align:circle?'center':'left'},o));
    });
    drawAux(cv,state,'cluster');
    return cv;
}
// Four independent horizontal regions keep updates below the link budget.
function difference(previous,next,within) { return require('./component-canvas').dirtyRects(previous,next,W,H,within?{within}:undefined); }
module.exports = { draw, difference, W, H, layout: L, key:state=>require('./render-state').key(state,'cluster'),createCache:()=>new (require('./retained-scene').RetainedScene)() };
