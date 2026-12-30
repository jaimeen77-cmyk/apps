'use strict';
const {Canvas}=require('./kit/canvas');
const W=240,H=112,WHITE='#f4f7fb',ARROW='#37c6ff';
const {NAV_COLORS}=require('./display-config');
// state.color: the arrow (orange / green / blue / white); state.textColor: the distance and exit name.
const baseColor=state=>NAV_COLORS[state.color]||(state.color==='gray'?WHITE:ARROW),arrowColor=state=>heated(baseColor(state),heatOf(state)),textColor=state=>NAV_COLORS[state.textColor]||WHITE;
function highwayInfo(state) {
    if(!state||state.kind!=='branch'||typeof state.branchType!=='string')return null;
    const match=/^HIGHWAY_(IN|OUT)_(LEFT|RIGHT|STRAIGHT)$/.exec(state.branchType);
    if(!match)return null;
    return {action:match[1]==='IN'?'entry':'exit',side:match[2],label:match[1]==='IN'?'Highway entry':'Highway exit'};
}
// (1.7.55) the arrows, junctions and highways are drawn by nav-road.js, in all three styles; here the colours, the texts
// and the places.
// (1.6.51, the user: from 100 m before the turn the arrow turns little by little, red at 30 m; the distance steps in several
// colours) state.warm: on. The colour goes from the one chosen over yellow and orange to red, in 14 steps of 5 m.
const HOT=[[0.38,[255,222,70]],[0.7,[255,140,30]],[1,[255,38,38]]],rgb3=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16));
const heatAt=m=>m===null||!isFinite(m)?0:Math.round(Math.max(0,Math.min(1,(100-m)/70))*14)/14;
function heatOf(state){if(typeof state.heat==='number')return state.heat;if(!state.warm)return 0;const d=require('./nav-glow').metres(state.distanceText);return d?heatAt(d.m):0;}
function between(base,t){const st=[[0,rgb3(base)]].concat(base===NAV_COLORS.orange?HOT.slice(-1):HOT);let i=0;while(i<st.length-2&&t>st[i+1][0])i++;const a=st[i],b=st[i+1],u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return a[1].map((v,k)=>Math.round(v+(b[1][k]-v)*u));}
function heated(base,t){return t>0?'#'+between(base,t).map(v=>(v<16?'0':'')+v.toString(16)).join(''):base;}
/** The ten distance steps' own colours, from the bottom (far) to the top (at the turn). */
function stepColors(state){const c=baseColor(state);if(!state.warm)return null;const o=[];for(let i=0;i<10;i++)o.push(between(c,i/9));return o;}
function diagramKind(state){
 const b=state&&typeof state.branchType==='string'?state.branchType:'',m=state&&state.maneuver;
 if(/^(FORK|TRIPLE_FORK|BRANCH)_(LEFT|RIGHT|STRAIGHT)$/.test(b))return 'branch';
 if(highwayInfo(state))return 'highway';
 if(m==='ROUNDABOUT'&&Number.isInteger(state.exitNumber)&&state.exitNumber>0)return 'roundabout';
 if(/^(KEEP|LANE)_(LEFT|RIGHT)$/.test(m||''))return 'road';
 return null;
}
// (1.6.44, the user: the cluster's arrow in step with the HUD's) only the picture of the HUD's Direction part, without its
// words: the junction diagram, the highway icon or the arrow, in the chosen style and colour; its 104 x 112 box at (x, y),
// s times the size. False for a turn the HUD has no picture for.
function turnPicture(cv,state,x,y,s){return require('./nav-road').picture(cv,state,arrowColor(state),textColor(state),x,y,s);}
function draw(state,target) {
    const cv=target||new Canvas(W,H);if(!target)cv.clear([0,0,0,0]);
    if(!state||!state.visible)return cv;
    const kind=diagramKind(state),color0=arrowColor(state),ink=textColor(state);
    if(kind){
        require('./nav-road').picture(cv,state,color0,ink,0,0,1);const info=highwayInfo(state),text=state.distanceText||'';let size=40;
        while(size>20&&cv.textWidth(text,size,{font:'num',literal:true})>130)size--;
        if(info){const up=state.then?1:0;/* (1.6.117) higher, with the turn after it below */let ls=22;while(ls>14&&cv.textWidth(info.label,ls,{font:'bold'})>130)ls--;cv.text(info.label,108,up?26:32,ls,ink,{font:'bold'});cv.text(text,108,up?70:84,size,ink,{font:'num',literal:true});}
        else cv.text(text,108,67,size,ink,{font:'num',literal:true});
        return cv;
    }
    if(!require('./nav-road').picture(cv,state,color0,ink,0,0,1))return cv;
    const text=state.distanceText||'';let size=40;
    while(size>20&&cv.textWidth(text,size,{font:'num',literal:true})>130)size--;
    cv.text(text,108,67,size,ink,{font:'num',literal:true});
    return cv;
}
// The turn after this one, when it follows close behind (1.3.35; 1.6.117, the user's choice of two mock-ups): under the
// distance, its small arrow with "Then" and 140 m beside it, or "Right after" when it follows at once. Drawn at Direction's
// own scale (240 x 112) and within its width: the windscreen's view ends where Direction does by default, so the label stands
// over the distance and not before the arrow.
const THEN_W=133,THEN_H=46;
function thenLine(cv,then,color,ink){
    const tr=require('./strings').tr,soft=withAlpha(ink,0.8),fit=(t,size,font)=>{while(size>12&&cv.textWidth(t,size,{font,literal:true})>THEN_W-48)size--;return size;};
    // (1.7.55) the arrow alone in the style's look: the road would not read that small
    require('./nav-road').picture(cv,{maneuver:then.maneuver,exitNumber:then.exitNumber,arrowStyle:then.arrowStyle},color,ink,0,-0.5,0.39,true);
    if(!then.text){const t=tr('Right after');cv.text(t,48,34,fit(t,28,'bold'),ink,{font:'bold',literal:true});return;}
    cv.text(tr('Then'),48,17,20,soft,{font:'bold',literal:true});cv.text(then.text,48,43,fit(then.text,28,'num'),ink,{font:'num',literal:true});
}
function drawThen(state,target){
    const cv=target||new Canvas(THEN_W,THEN_H);if(!target)cv.clear([0,0,0,0]);
    const then=state&&state.visible&&state.then;if(!then||!then.maneuver)return cv;
    thenLine(cv,Object.assign({},then,{arrowStyle:state.arrowStyle}),baseColor(state),textColor(state));return cv;
}
const withAlpha=(c,a)=>{const m=/^#([0-9a-f]{6})$/i.exec(c);if(!m)return c;const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255,Math.round(a*255)];};
// The lanes' little arrows of the Navigation focus layout (rl-hud-x.js): the guidance icons (1.3.81) cut from the user's icon
// sheet (tools/hud-art/nav, hud-art.js), in the sheet's blue or turned to the chosen navigation colour. A view that cannot
// paint pixels (cv.art missing or false), and Basic, get the line arrows. (1.7.55: the turn itself is nav-road.js's.)
const ICON={LEFT:'left',RIGHT:'right',HARD_LEFT:'left',HARD_RIGHT:'right',SHARP_LEFT:'left',SHARP_RIGHT:'right',SLIGHT_LEFT:'slight-left',SLIGHT_RIGHT:'slight-right',
 STRAIGHT_ON:'straight',UTURN_LEFT:'uturn-left',UTURN_RIGHT:'uturn-right'};
const DEFAULT_BLUE=['#37c6ff','#29c5ff','#45b8ff'];
// the neon colour (1.3.86) has its own icons, the user's second sheet, as they are (not tinted)
const NEON=()=>require('./display-config').NAV_COLORS.lime;
// paint the icon fitted in the box (x, y, w, h), bottom-centred
function icon(cv,state,color,x,y,w,h){
 const name=state.arrowStyle!=='drawn'?ICON[state.maneuver]:null,art=typeof cv.art==='function'?cv.art:null;if(!name||!art)return false;
 const neon=String(color).toLowerCase()===NEON(),id=(neon?'neon/':'nav/')+name,sz=require('./hud-art').size(id);if(!sz)return false;
 const k=Math.min(w/sz.w,h/sz.h),iw=sz.w*k,ih=sz.h*k;
 return art(id,x+(w-iw)/2,y+h-ih,iw,ih,{tint:neon||DEFAULT_BLUE.indexOf(String(color).toLowerCase())>=0?null:color})!==false;
}
/** A lane's arrow in the 104 x 112 box; false for a direction it has no arrow for. */
function arrow(cv,state,color){
    if(icon(cv,state,color,4,8,96,98))return true;
    const dir=String(state.maneuver||''),mirror=p=>/RIGHT/.test(dir)?p.map(q=>[104-q[0],q[1]]):p,line=p=>cv.polyline(mirror(p),10,color);
    if(dir==='STRAIGHT_ON'){line([[52,90],[52,20]]);line([[30,42],[52,20],[74,42]]);}
    else if(/UTURN/.test(dir)){
        const pts=[[74,90],[74,42]];for(let i=1;i<=24;i++){const a=-Math.PI*i/24;pts.push([52+22*Math.cos(a),42+22*Math.sin(a)]);}
        line(pts.concat([[30,71]]));line([[14,55],[30,71],[46,55]]);
    }else if(/^(SHARP|HARD)_(LEFT|RIGHT)$/.test(dir)){line([[74,90],[74,24],[30,64]]);line([[52,65],[30,64],[31,42]]);}
    else if(/^SLIGHT_/.test(dir)){line([[76,90],[76,65],[28,20]]);line([[28,48],[28,20],[56,20]]);}
    else if(/LEFT|RIGHT/.test(dir)){line([[78,90],[78,43],[23,43]]);line([[44,22],[23,43],[44,64]]);}
    else return false;
    return true;
}
// Paint at the final HUD size: the same 240x112 drawing through a scaled view,
// so no resampled image loses thin strokes.
function scaled(cv,s,ox){ox=ox||0;const X=x=>ox+x*s;return {art:(n,x,y,w,h,o)=>require('./hud-art').paint(cv,n,X(x),y*s,w*s,h*s,o),line:(a,b,c,d,w,col)=>cv.line(X(a),b*s,X(c),d*s,w*s,col),polyline:(p,w,c)=>cv.polyline(p.map(v=>[X(v[0]),v[1]*s]),w*s,c),
 quad:(p,c)=>cv.quad(p.map(v=>[X(v[0]),v[1]*s]),c),fill:(p,c)=>cv.fill(p.map(v=>[X(v[0]),v[1]*s]),c),stroke:(p,w,c)=>cv.stroke(p.map(v=>[X(v[0]),v[1]*s]),w*s,c),arc:(x,y,r0,r1,a0,a1,c,o)=>cv.arc(X(x),y*s,r0*s,r1*s,a0,a1,c,o),roundRect:(x,y,w,h,r,c)=>cv.roundRect(X(x),y*s,w*s,h*s,r*s,c),
 text:(t,x,y,size,c,o)=>cv.text(t,X(x),y*s,size*s,c,o),textWidth:(t,size,o)=>cv.textWidth(t,size*s,o)/s};}
// (1.5.25, the user) the distance steps of the Glow style beside the other styles too: the steps in a 14-unit column on
// the left, the arrow and distance drawn as before in the rest (94 % of the size)
const STEP_W=14,STEP_K=(W-STEP_W)/W;
// (1.5.25) the Glow style (nav-glow.js) paints itself at the part's size
function drawSized(state,w,h){if(state&&state.arrowStyle==='glow')return require('./nav-glow').drawSized(state,w,h,arrowColor(state),textColor(state));const s=(w||W)/W,cv=new Canvas(Math.max(1,Math.round(w||W)),Math.max(1,Math.round(h||H*s)));cv.clear([0,0,0,0]);return paintSized(cv,state,s);}
function paintSized(cv,state,s){
 if(state&&state.visible&&state.steps){const G=require('./nav-glow');G.steps(scaled(cv,s),state.distanceText,G.rgb(baseColor(state)),2,stepColors(state));draw(state,scaled(cv,s*STEP_K,STEP_W*s));}
 else draw(state,scaled(cv,s));return cv;}
// (1.5.64, the user's probe-4: nav-draw.js made 18.6 MB of canvases in 30 s, the app restarted as the car's Node apps
// reached their shared 1000 MB) drawn on the render cache's own cleared picture of w x h; null for the Glow style
function intoSized(cv,state,w,h){if(state&&state.arrowStyle==='glow')return null;return paintSized(cv,state,(w||W)/W);}
const then={W:THEN_W,H:THEN_H,draw:drawThen,drawSized(state,w,h){const s=(w||THEN_W)/THEN_W;if(state&&state.arrowStyle==='glow'){const {ScaledCanvas}=require('./kit/canvas'),g=new ScaledCanvas(THEN_W,THEN_H,s);g.clear([0,0,0,0]);drawThen(state,g);return g.canvas;}const cv=new Canvas(Math.max(1,Math.round(w||THEN_W)),Math.max(1,Math.round(h||THEN_H*s)));cv.clear([0,0,0,0]);drawThen(state,scaled(cv,s));return cv;}};
module.exports={draw,drawSized,intoSized,then,W,H,highwayInfo,diagramKind,arrow,turnPicture,heatAt,heated,stepColors};
