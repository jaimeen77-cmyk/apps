'use strict';
const {Canvas}=require('./kit/canvas');
const face=require('./hud-draw'),nav=require('./nav-draw'),text=require('./nav-text');
const lanes=require('./lane-draw'),RL=require('./redline-hud');
const D=require('./display-config'),turn=require('./turn-draw');
const {placement}=require('./layout');
const W=800,H=480,OWN_DY=30;
const {blitScaled,drawWithParts}=require('./component-canvas');
// Default HUD design, tuned on the car (1.2.27): the whole design two presses (10 each) lower and the gear
// two more down and two to the left, for both the top alert bar and the circle beside the gear. Added to what
// Position / size stores, so stored 0 is this default.
const OWN_SHIFT={all:[0,20],Gear:[-20,20]};
// (1.5.3) once per settings object: it was copied whole (hundreds of keys) every frame, about a tenth of a HUD frame.
// The settings are a new object whenever they change (policy settings / screenSettings), so the copy follows them.
const TUNED=new WeakMap();
function ownTuned(cfg){
    const was=TUNED.get(cfg);if(was)return was;
    const out=Object.assign({},cfg);
    D.PARTS.forEach(n=>{const extra=OWN_SHIFT[n]||[0,0],k='hud'+n;out[k+'OffsetX']=(cfg[k+'OffsetX']||0)+OWN_SHIFT.all[0]+extra[0];out[k+'OffsetY']=(cfg[k+'OffsetY']||0)+OWN_SHIFT.all[1]+extra[1];});
    TUNED.set(cfg,out);return out;
}
// (1.7.71) the default design's parts that touch the stock ACC hidden, each by itself (a Redline layout's are by their own places)
const CLEARED=new WeakMap();
function ownClear(state,at,avoid){
    const cfg=state.config,id=[at.x,at.y,at.w,at.h,avoid.x,avoid.y,avoid.w,avoid.h].join(),was=CLEARED.get(cfg);if(was&&was.id===id)return was.cfg;
    const out=Object.assign({},cfg),gx=at.w/face.W,gy=at.h/face.H,noop=()=>{},cv={clear:noop,text:noop,line:noop,polyline:noop,quad:noop,arc:noop,fillRect:noop,roundRect:noop,blit:noop,textWidth:(v,s)=>String(v).length*s*0.6,
        part:(c,d,n,b)=>{const k=d+n,sx=(c[k+'WidthScale']||100)/100,sy=(c[k+'HeightScale']||100)/100;
            if(D.overlaps({x:at.x+(b.x+b.w*(1-sx)/2+(c[k+'OffsetX']||0))*gx,y:at.y+(b.y+b.h*(1-sy)/2+(c[k+'OffsetY']||0))*gy,w:b.w*sx*gx,h:b.h*sy*gy},avoid))out[k+'Hidden']=true;}};
    face.draw(Object.assign({},state,{renderCache:null}),cv);CLEARED.set(cfg,{id,cfg:out});return out;
}
const arView=state=>require('./ar-nav').view(state);
// (1.6.84) a part being placed: which of the scene's tiles (retained-scene.js ids) are drawn faint, all but the selected parts' ('+' between them)
function faintOf(sel,cfg){
    const list=sel.split('+').map(p=>faintOne(p,cfg));return id=>list.every(f=>f(id));
}
function faintOne(part,cfg){
    const e=RL.active(cfg)&&part!=='RpmGauge'?RL.parts(cfg,'hud').find(v=>v.key===part):null;
    const own=part==='RpmGauge'&&RL.active(cfg)?['nav.redline']:e?(e.id==='read'?['read','readA','readB','readC','readD']:[e.id]).map(x=>'nav.redline.'+x):part==='ArNav'?['nav.ar']:part==='ArPlace'?['nav.arplace']:['hud.'+part,'nav.'+part];
    return id=>!own.some(o=>id===o||id.indexOf(o+'.')===0);
}
function draw(state) {
    const cache=state.renderCache,cv=cache?(cache.begin(W,H),cache.surface):new Canvas(W,H);if(!cache)cv.clear([0,0,0,0]);
    // (1.4.45) the parking radar's place while it shows (state.avoid): the parts that would be under it are left out
    const underPdc=r=>!!(state.avoid&&r&&D.overlaps(r,state.avoid));
    // (1.6.4, the user) while a vehicle alert shows (state.alertAvoid, its badge's place), the parts under it are left out
    // too; the turn signals are not (as important)
    // (1.7.71, the user) while the stock ACC shows (state.accAvoid), whatever touches it, the turn signals too
    const underAcc=r=>!!(state.accAvoid&&r&&D.overlaps(r,state.accAvoid));
    const underOther=r=>underPdc(r)||!!(state.alertAvoid&&r&&D.overlaps(r,state.alertAvoid))||!!(state.overAvoid&&r&&state.overAvoid.some(o=>D.overlaps(r,o.r)));
    const under=r=>underOther(r)||underAcc(r);
    // (1.6.84) the arrange screen: one part alone (outputs.js onlyPart), the others are outlines (arrange-boxes.js)
    if(cache)cache.faint=state.faint?faintOf(state.faint,state.config):null;
    const only=typeof state.only==='string'?state.only.split('+'):null;
    if(state.renderRpm!==false){
        const at=placement(state.config,'hud',face);
        if(RL.active(state.config)){
            // A Redline app layout replaces the RPM face; painted at HUD size (no resampling).
            // "Whole layout" (the RPM gauge part) places it; each element then has its own move, size and hide.
            if(!state.config.hudRpmGaugeHidden){const key=RL.keys(state,'hud'),base=RL.rect(state.config,at,'hud'),one=only===null?null:RL.placed(state,base,'hud',at).filter(e=>only.includes(e.key));RL.scene(state,base,'hud',at,key).filter(n=>!under(n.r)&&(only===null||only.includes('RlRead')&&/^read/.test(n.id)||one.some(e=>n.id===e.id||n.id.indexOf(e.id+'.')===0))).forEach(({id,key:k,painter,r})=>{if(cache)cache.navigation('redline.'+id,k,painter,state,r);else blitScaled(cv,painter.draw(state),r);});}
            // (1.5.60) the AR navigation layout's arrow (ar-nav.js) under it; the car's own guidance parts still show as set
            const ar=arView(state);if(ar&&!under(ar.r)&&(only===null||only.includes('ArNav'))){const AR=require('./ar-nav'),p=AR.painter(ar.r.iw||ar.r.w,ar.r.ih||ar.r.h);if(cache)cache.navigation('ar',ar.key,p,ar.v,ar.r);else blitScaled(cv,p.draw(ar.v),ar.r);
             const pl=AR.placeView(state);if(pl&&!under(pl.r)&&(only===null||only.includes('ArPlace'))){const pp=AR.placePainter(pl.r.iw||pl.r.w,pl.r.ih||pl.r.h);if(cache)cache.navigation('arplace',pl.key,pp,pl.v,pl.r);else blitScaled(cv,pp.draw(pl.v),pl.r);}}
        }else{
            // The tuned copy keeps the render cache: the controller adds it as a hidden (non-enumerable)
            // property, which Object.assign does not copy. Without it the default design was painted straight
            // onto the cache's surface and never cleared, so its alert bar / circle stayed behind (1.2.27-1.2.37).
            const own=Object.assign({},state,{config:ownTuned(state.config)});
            if(cache)Object.defineProperty(own,'renderCache',{value:cache,enumerable:false});
            // (1.4.5) 30 px lower: the windscreen shows from y 100 (display-config HUD_VIEW) and the default design's alert
            // bar was drawn from y 75 (the user: Jam top alert line outside the HUD); its stored Y offset is kept
            const ownAt=Object.assign({},at,{y:Math.min(at.th-at.h,at.y+OWN_DY)});if(!underOther(ownAt)){if(state.accAvoid&&underAcc(ownAt))own.config=ownClear(own,ownAt,state.accAvoid);drawWithParts(face,own,cv,ownAt,'hud');}
        }
    }
    if(D.navAllowed(state.config,state.mode)&&state.navigation&&state.navigation.visible){
        const hasTurn=state.navigation.maneuverVisible!==false;
        // Painters with drawSized() paint at the final HUD size (1:1 copy, no resampling).
        const paintNav=(id,base,value)=>{const r=D.navRect(state.config,id);if(under(r))return;const iw=r.iw||r.w,ih=r.ih||r.h,painter=base.drawSized?{W:iw,H:ih,draw:v=>base.drawSized(v,iw,ih),into:base.intoSized?(c,v)=>{if(!base.intoSized(c,v,iw,ih))c.blit(base.drawSized(v,iw,ih),0,0);}:undefined}:base;   // (1.5.64) intoSized: no canvas made   // (1.4.15: drawn at iw x ih, stretched to r)
           if(cache){const key=require('./render-state').navKey(state,id);if(key)cache.navigation(id,key,painter,value,r);}else blitScaled(cv,painter.draw(value),r);};
        // (1.6.15) the route changed: "Rerouting" in the Direction part's place for 3 s
        const dest=require('./nav-dest');
        if(state.navigation.reroute&&!state.config.hudNavHidden)paintNav('Direction',dest.reroute,{color:D.NAV_COLORS[state.config.navColor]||'#37c6ff',textColor:D.NAV_COLORS[state.config.navTextColor]||'#f4f7fb',label:require('./strings').tr('Rerouting')});
        else if(hasTurn&&!state.config.hudNavHidden)paintNav('Direction',nav,Object.assign({},state.navigation,{color:state.config.navColor,textColor:state.config.navTextColor,arrowStyle:state.config.navArrowStyle,steps:state.config.navSteps!=='off',warm:state.config.navNear!=='off'}));
        // (1.6.117) the turn after the next one, under the distance (the car's own navigation)
        if(require('./render-state').navKey(state,'Then'))paintNav('Then',nav.then,Object.assign({},state.navigation,{color:state.config.navColor,textColor:state.config.navTextColor,arrowStyle:state.config.navArrowStyle}));
        if(!state.config.hudLanesHidden&&state.navigation.lanes&&state.navigation.lanes.visible){
            paintNav('Lanes',lanes,Object.assign({},state.navigation.lanes,{color:state.config.navColor,arrowStyle:state.config.navArrowStyle}));
        }
        if(!state.config.hudDestHidden&&state.navigation.destText)paintNav('Dest',dest,{destText:state.navigation.destText,textColor:D.NAV_COLORS[state.config.navTextColor]||'#f4f7fb'});
        if(hasTurn&&!state.navigation.reroute&&!state.config.hudTextHidden)paintNav('Text',text,Object.assign({},state.navigation,{textColor:state.config.navTextColor}));
    }
    // Turn signals, when the Redline HUD is on screen (turnInLayer; otherwise turn-overlay.js shows them): only the
    // lit side is in the scene, so a flash uploads just its own small rectangle.
    if(state.turnInLayer){
        const c=state.config,preview=!!state.turnPreview,count=D.turnCount(c,state.turnStep,preview);
        D.turnSides(c,state.indicator,state.turnLit,preview).forEach(side=>{
            // (1.4.15) drawn at its whole-size shape (iw x ih), stretched to its place (width / height)
            const r=D.turnRect(c,side);if(underPdc(r)||underAcc(r))return;const iw=r.iw||r.w,ih=r.ih||r.h,painter=turn.painter(iw,ih,side,c.hudTurnStyle,c.hudTurnColor,count);
            if(cache)cache.navigation('turn.'+side,[c.hudTurnStyle,c.hudTurnColor,iw,ih,count],painter,state,r);else blitScaled(cv,painter.draw(state),r);
        });
    }
    return cache?cache.finish():cv;
}
function difference(previous,next,within) { return require('./component-canvas').dirtyRects(previous,next,W,H,within?{within}:undefined); }
module.exports={arView,draw,difference,W,H,fullTarget:true,key:state=>require('./render-state').key(state,'hud'),createCache:()=>new (require('./retained-scene').RetainedScene)()};
