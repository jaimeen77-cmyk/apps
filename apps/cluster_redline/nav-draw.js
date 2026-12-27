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
// Simplified road diagrams for junction types where a plain arrow says too little:
// forks, branches, roundabouts, highway entries/exits, keep-on-main-road and lane
// changes. Generic shapes from the maneuver type only (the vehicle data has no arm
// count or angles), drawn in a 104x112 box shrunk towards its bottom so they stay
// clear of the texts. Plain turns, U-turns and arrivals keep the large arrow.
const ROAD='#3a4552',FAINT='#232b34',RW=24,AW=7,K=0.82,D2R=Math.PI/180;
const ray=(c,deg,len)=>[c[0]+Math.sin(deg*D2R)*len,c[1]-Math.cos(deg*D2R)*len];
// (1.6.51, the user: from 100 m before the turn the arrow turns little by little, red at 30 m; the distance steps in several
// colours) state.warm: on. The colour goes from the one chosen over yellow and orange to red, in 14 steps of 5 m.
const HOT=[[0.38,[255,222,70]],[0.7,[255,140,30]],[1,[255,38,38]]],rgb3=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16));
const heatAt=m=>m===null||!isFinite(m)?0:Math.round(Math.max(0,Math.min(1,(100-m)/70))*14)/14;
function heatOf(state){if(typeof state.heat==='number')return state.heat;if(!state.warm)return 0;const d=require('./nav-glow').metres(state.distanceText);return d?heatAt(d.m):0;}
function between(base,t){const st=[[0,rgb3(base)]].concat(base===NAV_COLORS.orange?HOT.slice(-1):HOT);let i=0;while(i<st.length-2&&t>st[i+1][0])i++;const a=st[i],b=st[i+1],u=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));return a[1].map((v,k)=>Math.round(v+(b[1][k]-v)*u));}
function heated(base,t){return t>0?'#'+between(base,t).map(v=>(v<16?'0':'')+v.toString(16)).join(''):base;}
/** The ten distance steps' own colours, from the bottom (far) to the top (at the turn). */
function stepColors(state){const c=baseColor(state);if(!state.warm)return null;const o=[];for(let i=0;i<10;i++)o.push(between(c,i/9));return o;}
function box(cv,k){k=k||K;const X=x=>52+(x-52)*k,Y=y=>110-(110-y)*k;return{
 path:(pts,w,col)=>{for(let i=1;i<pts.length;i++)cv.line(X(pts[i-1][0]),Y(pts[i-1][1]),X(pts[i][0]),Y(pts[i][1]),w*k,col);},
 line:(a,b,c,d,w,col)=>cv.line(X(a),Y(b),X(c),Y(d),w*k,col),
 ring:(x,y,r0,r1,col)=>cv.arc(X(x),Y(y),r0*k,r1*k,0,360,col),
 tri:(p,col)=>cv.quad([p[0],p[1],p[2],p[2]].map(q=>[X(q[0]),Y(q[1])]),col),
 quad:(p,col)=>cv.quad(p.map(q=>[X(q[0]),Y(q[1])]),col),
 text:(t,x,y,size,col,o)=>cv.text(t,X(x),Y(y),size*k,col,o),
 // one stroke along a path (no darker dots where segments of a see-through colour overlap); segments without stroke()
 stroke:(pts,w,col)=>{if(typeof cv.stroke==='function')cv.stroke(pts.map(q=>[X(q[0]),Y(q[1])]),w*k,col);else for(let i=1;i<pts.length;i++)cv.line(X(pts[i-1][0]),Y(pts[i-1][1]),X(pts[i][0]),Y(pts[i][1]),w*k,col);}};}
function smooth(pts,r){const out=[pts[0]];for(let i=1;i<pts.length-1;i++){const p=pts[i],a=pts[i-1],b=pts[i+1];
 const la=Math.hypot(p[0]-a[0],p[1]-a[1]),lb=Math.hypot(b[0]-p[0],b[1]-p[1]),k=Math.min(r,la/2,lb/2),A=[p[0]+(a[0]-p[0])*k/la,p[1]+(a[1]-p[1])*k/la],B=[p[0]+(b[0]-p[0])*k/lb,p[1]+(b[1]-p[1])*k/lb];
 for(let n=0;n<=8;n++){const t=n/8,u=1-t;out.push([u*u*A[0]+2*u*t*p[0]+t*t*B[0],u*u*A[1]+2*u*t*p[1]+t*t*B[1]]);}}
 out.push(pts[pts.length-1]);return out;}
function arrowAlong(b,p,color){const end=p[p.length-1],prev=p[p.length-2],l=Math.hypot(end[0]-prev[0],end[1]-prev[1])||1,dx=(end[0]-prev[0])/l,dy=(end[1]-prev[1])/l,base=[end[0]-dx*13,end[1]-dy*13];
 b.path(p.slice(0,-1).concat([base]),AW,color);b.tri([[base[0]-dy*9.5,base[1]+dx*9.5],[base[0]+dy*9.5,base[1]-dx*9.5],end],color);}
// (1.6.32, the user: the forks looked flat beside the highway icons) the 3D style's forks, branches, three-way forks and
// keep-on-main-road roads shaded as the highway icons' (roads3d) and its arrows in 3D (route3d)
const hex=c=>{const m=/^#([0-9a-f]{6})$/i.exec(c||'');const n=m?parseInt(m[1],16):0x37c6ff;return [n>>16&255,n>>8&255,n&255];};
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
// a ribbon along p: across its width from u0 to u1 (-0.5 left .. 0.5 right), as wide as wf(y) (narrower far away, at the
// top) and in col(y) (darker into the distance); quads share their corners so the curves have no gaps
function ribbon(b,p,wf,u0,u1,col){
 const L=p.map((q,i)=>{const a=p[Math.max(0,i-1)],c=p[Math.min(p.length-1,i+1)],l=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return [(c[1]-a[1])/l,-(c[0]-a[0])/l];});
 const at=(i,u)=>{const w=wf(p[i][1]);return [p[i][0]-L[i][0]*w*u,p[i][1]-L[i][1]*w*u];};
 // each quad a little longer than its piece, so no hairline shows where two meet
 for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1])||1,ex=(p[i][0]-p[i-1][0])/l*0.6,ey=(p[i][1]-p[i-1][1])/l*0.6,s0=i>1?1:0,s1=i<p.length-1?1:0;
  const A=(q,s)=>[q[0]-ex*s,q[1]-ey*s],B=(q,s)=>[q[0]+ex*s,q[1]+ey*s];
  b.quad([A(at(i-1,u0),s0),A(at(i-1,u1),s0),B(at(i,u1),s1),B(at(i,u0),s1)],col((p[i-1][1]+p[i][1])/2));}
}
// pieces no longer than 4 so the shade can change along a long straight piece
const dense=p=>p.reduce((o,q,i)=>{if(i){const a=p[i-1],n=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/4));for(let j=1;j<=n;j++)o.push([a[0]+(q[0]-a[0])*j/n,a[1]+(q[1]-a[1])*j/n]);}else o.push(q);return o;},[]);
// (1.6.32, the user: "a 3D arrow and a 3D road") the roads as the highway icons draw theirs: narrower far away, a dark
// edge with a light line inside it (lighter on the left), a dashed middle line and darker into the distance; the roads
// not taken first and darker, so the taken road lies over them where they part
function roads3d(b,color,list){
 const c=hex(color),grey=mix(c,[150,158,164],0.72);
 list.filter(r=>!r[1]).concat(list.filter(r=>r[1])).forEach(([pts,taken,wide])=>{
  const p=dense(smooth(pts,14)),wf=y=>(wide?1.7:1)*(19+(RW+16-19)*Math.max(0,Math.min(1,(y-4)/106)));
  const tone=(c0,y)=>mix(mix(c0,[0,0,0],taken?0:0.45),[0,0,0],0.35*Math.max(0,Math.min(1,(110-y)/106))).concat([255]);
  const band=(u0,u1,c0)=>ribbon(b,p,wf,u0,u1,y=>tone(c0,y));
  const edge=mix(grey,[0,0,0],0.45),end=p[p.length-1],w=wf(end[1]);
  b.ring(end[0],end[1],0,w/2,tone(edge,end[1]));b.ring(end[0],end[1],0,w/2*0.86,tone(grey,end[1]));
  band(-0.5,0.5,edge);band(-0.43,0.43,mix(grey,[255,255,255],0.1));
  band(-0.41,-0.36,mix(grey,[255,255,255],0.55));band(0.36,0.41,mix(grey,[255,255,255],0.3));
  for(let i=2;i+1<p.length-3;i++)if((i>>1)%2===0)ribbon(b,[p[i],p[i+1]],wf,-0.025,0.025,y=>tone(mix(grey,[255,255,255],0.4),y));
 });
}
function route3d(b,pts,color){
 const p=smooth(pts,14),end=p[p.length-1],prev=p[p.length-2],l=Math.hypot(end[0]-prev[0],end[1]-prev[1])||1,dx=(end[0]-prev[0])/l,dy=(end[1]-prev[1])/l,base=[end[0]-dx*13,end[1]-dy*13];
 const shaft=p.slice(0,-1).concat([base]),c=hex(color),hi=mix(c,[255,255,255],0.45),lo=mix(c,[0,0,0],0.3);
 const head=(w)=>[[base[0]+dy*w,base[1]-dx*w],[base[0]-dy*w,base[1]+dx*w],[end[0]+dx*(w-9.5)*0.8,end[1]+dy*(w-9.5)*0.8]];
 const glow=[[shaft[0][0],shaft[0][1]-8]].concat(shaft.slice(1));
 [[AW+13,14,34],[AW+6,11.5,95]].forEach(([w,hw,al])=>{b.stroke(glow,w,c.concat([al]));b.tri(head(hw),c.concat([al]));});
 // the arrow lit as the road: a light left half, a darker right half
 const aw=()=>AW+3;ribbon(b,shaft,aw,-0.5,0.5,()=>lo.concat([255]));ribbon(b,shaft,aw,-0.5,0.22,()=>c.concat([255]));ribbon(b,shaft,aw,-0.5,-0.18,()=>hi.concat([255]));
 const h=head(9.5);b.tri([h[0],base,h[2]],hi.concat([255]));b.tri([base,h[1],h[2]],lo.concat([255]));
}
const road=(b,pts,col)=>b.path(smooth(pts,14),RW,col||ROAD);
const route=(b,pts,color)=>arrowAlong(b,smooth(pts,14),color);
function diagramKind(state){
 const b=state&&typeof state.branchType==='string'?state.branchType:'',m=state&&state.maneuver;
 if(/^(FORK|TRIPLE_FORK|BRANCH)_(LEFT|RIGHT|STRAIGHT)$/.test(b))return 'branch';
 if(highwayInfo(state))return 'highway';
 if(m==='ROUNDABOUT'&&Number.isInteger(state.exitNumber)&&state.exitNumber>0)return 'roundabout';
 if(/^(KEEP|LANE)_(LEFT|RIGHT)$/.test(m||''))return 'road';
 return null;
}
function roadDiagram(cv,state,color){
 const b=box(cv),m=state.maneuver,t=state.branchType||'',mir=/LEFT/.test(t)||/LEFT/.test(m)?-1:1,bottom=[52,110],C=[52,74];
 const info=highwayInfo(state);
 // (1.6.32) the 3D style draws the roads shaded as its icons, the highway exits and entries too; the drawn style flat
 const d3=state.arrowStyle!=='drawn',R=list=>d3?roads3d(b,color,list):list.forEach(([p,taken])=>road(b,p,taken?ROAD:FAINT)),A=p=>d3?route3d(b,p,color):route(b,p,color);
 if(info){
  if(info.side==='STRAIGHT'){road(b,[bottom,[52,4]]);route(b,[bottom,[52,8]],color);}
  else if(info.action==='exit'){road(b,[[52-mir*14,110],[52-mir*14,4]]);road(b,[[52-mir*14,90],[52-mir*14,70],[52+mir*34,14]]);route(b,[[52-mir*14,106],[52-mir*14,70],[52+mir*32,16]],color);}
  else{road(b,[[52+mir*20,110],[52+mir*20,4]]);road(b,[[52-mir*30,110],[52-mir*30,84],[52+mir*20,40]]);route(b,[[52-mir*30,106],[52-mir*30,84],[52+mir*20,40],[52+mir*20,10]],color);}
  return;
 }
 if(m==='ROUNDABOUT'){
  // Entry at the bottom, exits evenly spaced counterclockwise (right-hand traffic).
  // (1.6.34, the user: crowded) a wider ring on a narrower road, the exit number in its middle clear of the arrow, the
  // exits not taken shorter
  const n=state.exitNumber,count=Math.max(3,n),R=27,RR=17,cx=52,cy=52,ang=i=>180-i*360/(count+1);
  b.ring(cx,cy,R-RR/2,R+RR/2,ROAD);road(b,[bottom,[cx,cy+R]]);
  for(let i=1;i<=count;i++){const d=ray([cx,cy],ang(i),1),far=i===n?50:44;b.path([[cx+(d[0]-cx)*R,cy+(d[1]-cy)*R],[cx+(d[0]-cx)*far,cy+(d[1]-cy)*far]],RR,i===n?ROAD:FAINT);}
  const pts=[bottom];for(let a=180;a>=ang(n)-0.1;a-=6)pts.push(ray([cx,cy],a,R));pts.push(ray([cx,cy],ang(n),49));
  arrowAlong(b,pts,color);b.text(String(n),cx,cy+9,24,WHITE,{align:'center',font:'num',literal:true});return;
 }
 if(/^TRIPLE_FORK/.test(t)){const exits=[-28,0,28],pick=/LEFT/.test(t)?0:/RIGHT/.test(t)?2:1;
  R(exits.map((a,i)=>[[bottom,[52,72],ray([52,72],a,52)],i===pick]));A([bottom,[52,72],ray([52,72],exits[pick],50)]);return;}
 if(/^FORK_/.test(t)){R([[[bottom,C,ray(C,-mir*24,52)],false],[[bottom,C,ray(C,mir*24,52)],true]]);A([bottom,C,ray(C,mir*24,50)]);return;}
 if(/^BRANCH_/.test(t)||/^KEEP_/.test(m)){
  // BRANCH: leave the main road for a side road. KEEP: stay on the main road where it bends.
  R([[[bottom,[52,4]],!/^KEEP_/.test(m)],[[bottom,[52,76],ray([52,76],mir*42,52)],true]]);A([bottom,[52,76],ray([52,76],mir*42,50)]);return;}
 if(/^LANE_/.test(m)){const s=m==='LANE_RIGHT'?1:-1;b.path([[52,110],[52,2]],RW*2.1,ROAD);for(let y=8;y<108;y+=18)b.line(52,y,52,y+9,2,'#80909d');
  route(b,[[52-s*13,108],[52-s*13,80],[52+s*13,46],[52+s*13,14]],color);}
}
// (1.6.44, the user: the cluster's arrow in step with the HUD's) only the picture of the HUD's Direction part, without its
// words: the junction diagram, the highway icon or the arrow, in the chosen style and colour; its 104 x 112 box at (x, y),
// s times the size. False for a turn the HUD has no picture for.
function turnPicture(cv,state,x,y,s){
    const color=arrowColor(state);if(state.arrowStyle==='glow')return require('./nav-glow').figure(cv,state,color,textColor(state),x,y,s);
    const v=at(cv,s,x,y),kind=diagramKind(state);
    if(!kind)return arrow(v,state,color);
    if(!(kind!=='branch'&&!/^KEEP_/.test(state.maneuver||'')&&icon(v,state,color,4,8,96,98)))roadDiagram(v,state,color);
    return true;
}
function draw(state,target) {
    const cv=target||new Canvas(W,H);if(!target)cv.clear([0,0,0,0]);
    if(!state||!state.visible)return cv;
    const kind=diagramKind(state),color0=arrowColor(state),ink=textColor(state);
    if(kind){
        if(!(kind!=='branch'&&!/^KEEP_/.test(state.maneuver||'')&&icon(cv,state,color0,4,8,96,98)))roadDiagram(cv,state,color0);const info=highwayInfo(state),text=state.distanceText||'';let size=40;
        while(size>20&&cv.textWidth(text,size,{font:'num',literal:true})>130)size--;
        if(info){const up=state.then?1:0;/* (1.6.117) higher, with the turn after it below */let ls=22;while(ls>14&&cv.textWidth(info.label,ls,{font:'bold'})>130)ls--;cv.text(info.label,108,up?26:32,ls,ink,{font:'bold'});cv.text(text,108,up?70:84,size,ink,{font:'num',literal:true});}
        else cv.text(text,108,67,size,ink,{font:'num',literal:true});
        return cv;
    }
    if(!arrow(cv,state,arrowColor(state)))return cv;
    const text=state.distanceText||'';let size=40;
    while(size>20&&cv.textWidth(text,size,{font:'num',literal:true})>130)size--;
    cv.text(text,108,67,size,ink,{font:'num',literal:true});
    return cv;
}
// The turn after this one, when it follows close behind (1.3.35; 1.6.117, the user's choice of two mock-ups): under the
// distance, its small arrow with "Then" and 140 m beside it, or "Right after" when it follows at once. Drawn at Direction's
// own scale (240 x 112) and within its width: the windscreen's view ends where Direction does by default, so the label stands
// over the distance and not before the arrow. The arrow is the turn's own (a plain arrow for a junction diagram, which would
// not read that small).
const THEN_W=133,THEN_H=46;
function thenLine(cv,then,color,ink){
    const tr=require('./strings').tr,soft=withAlpha(ink,0.8),fit=(t,size,font)=>{while(size>12&&cv.textWidth(t,size,{font,literal:true})>THEN_W-48)size--;return size;};
    // (1.7.19, the user) in the Glow style too, not the 3D one; what that style has no shape for as before.
    // (1.7.20) a little smaller than the others: its glow goes below the arrow's foot, which the box cut off
    const v={maneuver:then.maneuver,exitNumber:then.exitNumber,arrowStyle:then.arrowStyle};
    if(!(v.arrowStyle==='glow'&&typeof cv.stroke==='function'&&require('./nav-glow').figure(cv,v,color,ink,0,-0.5,0.38)))arrow(at(cv,0.4,0,1),v,color,true);
    if(!then.text){const t=tr('Right after');cv.text(t,48,34,fit(t,28,'bold'),ink,{font:'bold',literal:true});return;}
    cv.text(tr('Then'),48,17,20,soft,{font:'bold',literal:true});cv.text(then.text,48,43,fit(then.text,28,'num'),ink,{font:'num',literal:true});
}
function drawThen(state,target){
    const cv=target||new Canvas(THEN_W,THEN_H);if(!target)cv.clear([0,0,0,0]);
    const then=state&&state.visible&&state.then;if(!then||!then.maneuver)return cv;
    thenLine(cv,Object.assign({},then,{arrowStyle:state.arrowStyle}),baseColor(state),textColor(state));return cv;
}
const withAlpha=(c,a)=>{const m=/^#([0-9a-f]{6})$/i.exec(c);if(!m)return c;const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255,Math.round(a*255)];};
// a view of cv drawn at scale s from (ox, oy)
function at(cv,s,ox,oy){const P=v=>[ox+v[0]*s,oy+v[1]*s];return {art:typeof cv.art==='function'?(n,x,y,w,h,o)=>cv.art(n,ox+x*s,oy+y*s,w*s,h*s,o):(n,x,y,w,h,o)=>require('./hud-art').paint(cv,n,ox+x*s,oy+y*s,w*s,h*s,o),line:(a,b,c,d,w,col)=>cv.line(ox+a*s,oy+b*s,ox+c*s,oy+d*s,w*s,col),polyline:(p,w,c)=>cv.polyline(p.map(P),Math.max(2.5,w*s),c),
 quad:(p,c)=>cv.quad(p.map(P),c),arc:(x,y,r0,r1,a0,a1,c,o)=>cv.arc(ox+x*s,oy+y*s,r0*s,r1*s,a0,a1,c,o),
 text:(t,x,y,size,c,o)=>cv.text(t,ox+x*s,oy+y*s,size*s,c,o),textWidth:(t,size,o)=>cv.textWidth(t,size*s,o)/s};}
// The guidance icons (1.3.81): cut from the user's icon sheet (tools/hud-art/nav, hud-art.js), in the sheet's blue or
// turned to the chosen navigation colour. A view that cannot paint pixels (cv.art missing or false) gets the drawn arrows.
const ICON={LEFT:'left',RIGHT:'right',HARD_LEFT:'left',HARD_RIGHT:'right',SHARP_LEFT:'left',SHARP_RIGHT:'right',SLIGHT_LEFT:'slight-left',SLIGHT_RIGHT:'slight-right',
 STRAIGHT_ON:'straight',UTURN_LEFT:'uturn-left',UTURN_RIGHT:'uturn-right',ROUNDABOUT:'roundabout',LANE_LEFT:'lane-left',LANE_RIGHT:'lane-right',ARRIVAL_LEFT:'arrival-left',ARRIVAL_RIGHT:'arrival-right'};
// the arrow's middle line in each highway icon (tools/hud-art/nav, picture pixels), bottom to tip
const HW_ARROW={"out-left":[[46.9,83.5],[48.0,77.5],[48.5,69.2],[49.1,61.3],[47.4,52.8],[42.3,47.1],[38.5,43.0],[34.8,38.8],[31.0,34.5],[26.7,30.8],[23.0,26.5],[18.2,23.2],[11,18]],"out-right":[[10.0,84.1],[9.4,78.1],[9.0,69.8],[9.0,61.8],[11.0,54.8],[15.2,48.8],[19.5,45.0],[23.1,40.7],[27.1,36.6],[31.0,32.5],[34.9,28.4],[38.3,23.6],[45,17]],"out-straight":[[12.0,85.1],[10.8,78.7],[10.4,70.8],[10.6,62.6],[10.2,55.1],[10.2,47.1],[11.1,38.4],[11.3,30.2],[11.6,22.0],[13,13]],"in-left":[[56.2,85.3],[56.9,79.2],[56.8,71.4],[54.6,63.2],[49.7,58.7],[45.5,55.0],[41.1,51.4],[37.2,47.4],[32.9,43.6],[28.5,40.0],[24.4,36.2],[21.2,31.2],[19.6,25.0],[21,13]],"in-right":[[25.2,81.9],[24.9,76.0],[25.2,67.8],[29.5,62.0],[33.6,58.1],[37.8,54.2],[42.0,50.5],[46.2,46.8],[50.2,42.8],[54.5,39.0],[58.4,34.8],[61.1,29.6],[61.5,22.3],[65,12]],"in-straight":[[34.8,87.1],[34.8,81.4],[34.5,74.0],[34.4,65.9],[34.1,57.4],[35.4,49.0],[35.5,41.6],[35.1,35.0],[34.6,26.0],[35.5,16.1],[40,8]]};
const DEFAULT_BLUE=['#37c6ff','#29c5ff','#45b8ff'];
function iconOf(state){
 const m=state&&state.maneuver,info=highwayInfo(state);
 if(info)return (info.action==='exit'?'out-':'in-')+(info.side==='LEFT'?'left':info.side==='RIGHT'?'right':'straight');
 if(/^ARRIVAL/.test(m||''))return m==='ARRIVAL_LEFT'?'arrival-left':'arrival-right';
 return ICON[m]||null;
}
// the neon colour (1.3.86) has its own icons, the user's second sheet, as they are (not tinted)
const NEON=()=>require('./display-config').NAV_COLORS.lime,ROUND={nav:[0.505,0.47,0.12],neon:[0.5,0.5,0.1]};
// paint the icon fitted in the box (x, y, w, h), bottom-centred; the roundabout's exit number over its middle
function icon(cv,state,color,x,y,w,h,small){
 const name=state&&state.arrowStyle!=='drawn'?iconOf(state):null,art=typeof cv.art==='function'?cv.art:cv&&cv.d?(n,a,b,c,d,o)=>require('./hud-art').paint(cv,n,a,b,c,d,o):null;if(!name||!art)return false;
 const hot=heatOf(state)>0,set=String(hot&&state.color?baseColor(state):color).toLowerCase()===NEON()?'neon':'nav',A=require('./hud-art'),sz=A.size(set+'/'+name);if(!sz)return false;
 const k=Math.min(w/sz.w,h/sz.h),iw=sz.w*k,ih=sz.h*k,ix=x+(w-iw)/2,iy=y+h-ih;
 const tint=hot?color:set==='neon'||DEFAULT_BLUE.indexOf(String(color).toLowerCase())>=0?null:color;
 if(art(set+'/'+name,ix,iy,iw,ih,hot?{tint,once:true}:{tint})===false)return false;
 // (1.6.32) the highway icons keep their roads; their arrow is drawn again over the picture's as the 3D arrow
 if(set==='nav'&&!small&&HW_ARROW[name])route3d(box(cv,1),HW_ARROW[name].map(q=>[ix+q[0]*k,iy+q[1]*k]),color);
 if(name==='roundabout'&&!small&&state.exitNumber){const R=ROUND[set],cx=ix+iw*R[0],cy=iy+ih*R[1],r=iw*R[2];
  cv.arc(cx,cy,0,r,0,360,'#141a22');cv.text(String(state.exitNumber),cx,cy+r*0.62,r*1.7,WHITE,{align:'center',font:'num',literal:true});}
 return true;
}
/** The turn's arrow in the 104 x 112 box; false for a turn it has no arrow for. small: the "then" arrow (no number). */
function arrow(cv,state,color,small){
    if(icon(cv,state,color,4,8,96,98,small))return true;
    const dir=state.maneuver,FLAG='#e5322d';
    const line=(points)=>cv.polyline(points,10,color);
    const mirror=(points)=>points.map((p)=>[104-p[0],p[1]]);
    if(/^ARRIVAL_/.test(dir)) {
        // (1.6.34, the user: the side did not show) the road with the arrow up it and the flag on the destination's side
        const side=dir==='ARRIVAL_LEFT'?-1:dir==='ARRIVAL_RIGHT'?1:0,x=side<0?34:side>0?72:47;
        if(side){cv.polyline([[52,96],[52,30]],22,ROAD);cv.polyline([[52,92],[52,46]],10,color);cv.polyline([[38,60],[52,46],[66,60]],10,color);}
        else line([[x,92],[x,20]]);
        // a pole with a red swallowtail flag (white outline, notched fly end)
        if(side)cv.polyline([[x,70],[x,20]],6,WHITE);
        // (on the left it flies to the left, away from the road)
        const g=side<0?-1:1,L=x+3*g,R=x+(side?24:29)*g,T=20,B=side?41:45,N=R-(side?8:10)*g,M=(T+B)/2;
        cv.quad([[L,T],[N,T],[N,B],[L,B]],FLAG);
        cv.quad([[N,T],[R,T],[N,M],[N,M]],FLAG);cv.quad([[N,M],[R,B],[N,B],[N,B]],FLAG);
        cv.polyline([[L,T],[R,T],[N,M],[R,B],[L,B]],3,WHITE);
    } else if(/^LANE_/.test(dir)) {
        // Offset lane-change arrow differs from a90-degree intersection turn.
        let pts=[[76,90],[76,70],[28,45],[28,20]],head=[[10,38],[28,20],[46,38]];
        if(dir==='LANE_RIGHT'){pts=mirror(pts);head=mirror(head);}line(pts);line(head);
    } else if(dir==='ROUNDABOUT') {
        // (1.6.34) a rounder, lower ring with the exit number inside it, clear of the arrow
        const pts=[];for(let i=0;i<=24;i++){const a=(i/24*1.7+0.15)*Math.PI;pts.push([52+30*Math.cos(a),52+30*Math.sin(a)]);}line(pts);
        if(!small)cv.text(String(state.exitNumber),52,63,26,WHITE,{align:'center',font:'num'});
    } else if(dir==='STRAIGHT_ON') {line([[52,90],[52,20]]);line([[30,42],[52,20],[74,42]]);}
    else if(/UTURN/.test(dir)) {
        // (1.6.34) a narrower U, so the right U-turn's head stays clear of the distance
        let pts=[[74,90],[74,42]],head=[[14,55],[30,71],[46,55]];
        for(let i=1;i<=24;i++){const a=-Math.PI*i/24;pts.push([52+22*Math.cos(a),42+22*Math.sin(a)]);}
        pts.push([30,71]);
        if(dir==='UTURN_RIGHT'){pts=mirror(pts);head=mirror(head);}line(pts);line(head);
    } else if(/^(SHARP|HARD)_(LEFT|RIGHT)$/.test(dir)) {
        // (1.6.34, the user: the sharp turn looked as the plain turn) up, then back down to the side
        let pts=[[74,90],[74,24],[30,64]],head=[[52,65],[30,64],[31,42]];
        if(/RIGHT/.test(dir)){pts=mirror(pts);head=mirror(head);}line(pts);line(head);
    } else if(/LEFT|RIGHT/.test(dir)) {
        const slight=/SLIGHT|KEEP/.test(dir);let pts=slight?[[76,90],[76,65],[28,20]]:[[78,90],[78,43],[23,43]];
        let head=slight?[[28,48],[28,20],[56,20]]:[[44,22],[23,43],[44,64]];
        if(/RIGHT/.test(dir)){pts=mirror(pts);head=mirror(head);}line(pts);line(head);
    } else return false;
    return true;
}
// Paint at the final HUD size: the same 240x112 drawing through a scaled view,
// so no resampled image loses thin strokes.
function scaled(cv,s,ox){ox=ox||0;const X=x=>ox+x*s;return {art:(n,x,y,w,h,o)=>require('./hud-art').paint(cv,n,X(x),y*s,w*s,h*s,o),line:(a,b,c,d,w,col)=>cv.line(X(a),b*s,X(c),d*s,w*s,col),polyline:(p,w,c)=>cv.polyline(p.map(v=>[X(v[0]),v[1]*s]),w*s,c),
 quad:(p,c)=>cv.quad(p.map(v=>[X(v[0]),v[1]*s]),c),arc:(x,y,r0,r1,a0,a1,c,o)=>cv.arc(X(x),y*s,r0*s,r1*s,a0,a1,c,o),roundRect:(x,y,w,h,r,c)=>cv.roundRect(X(x),y*s,w*s,h*s,r*s,c),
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
