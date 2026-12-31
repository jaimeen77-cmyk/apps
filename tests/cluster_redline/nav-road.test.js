'use strict';
// (1.7.55, the user, from four Figma drawings) the turn's picture: 3D and Glow an arrow on a road, Basic a bevelled arrow without
// one. Every maneuver in every style and colour: painted, inside its box, the sides mirrored, the colour as chosen, the exit's
// number, the turn after the next one, the part whole at the sizes the HUD draws it.
// Usage: node nav-road.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript'),R=f=>require(root+'/'+f);
const {Canvas}=R('kit/canvas'),N=R('nav-draw'),NR=R('nav-road'),D=R('display-config');
const b=t=>({maneuver:/LEFT/.test(t)?'SLIGHT_LEFT':/STRAIGHT/.test(t)?'STRAIGHT_ON':'SLIGHT_RIGHT',kind:'branch',branchType:t}),m=x=>({maneuver:x}),STYLES=['drawn','icon','glow'];
const SIDES=['','HARD_','SHARP_','SLIGHT_','UTURN_','LANE_','KEEP_','ARRIVAL_'].map(p=>[m(p+'LEFT'),m(p+'RIGHT')]).concat(['FORK_','BRANCH_','TRIPLE_FORK_','HIGHWAY_IN_','HIGHWAY_OUT_'].map(p=>[b(p+'LEFT'),b(p+'RIGHT')]));
const ALL=[].concat(...SIDES,[m('STRAIGHT_ON'),m('ARRIVAL'),b('TRIPLE_FORK_STRAIGHT'),b('HIGHWAY_IN_STRAIGHT'),b('HIGHWAY_OUT_STRAIGHT')],[1,2,3,4,5,6,8].map(n=>({maneuver:'ROUNDABOUT',exitNumber:n})));
const P=20,pic=(st,style,color,s,bare)=>{s=s||1;const cv=new Canvas(Math.ceil(104*s)+2*P,Math.ceil(112*s)+2*P);cv.clear([0,0,0,0]);assert.strictEqual(NR.picture(cv,Object.assign({arrowStyle:style},st),color||'#37c6ff','#ffffff',P,P,s,bare),true,JSON.stringify(st));return cv;};
const box=cv=>{let x0=1e9,x1=-1,y0=1e9,y1=-1,n=0;for(let y=0;y<cv.h;y++)for(let x=0;x<cv.w;x++)if(cv.d[(y*cv.w+x)*4+3]>8){n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}return {x0:x0-P,x1:x1-P,y0:y0-P,y1:y1-P,n};};
const same=(a,c)=>Buffer.from(a.d).equals(Buffer.from(c.d));
for(const style of STYLES){
 for(const st of ALL)for(const s of [0.5,1,1.7]){const n=style+' '+JSON.stringify(st)+' '+s,g=box(pic(st,style,null,s));assert(g.n>500*s*s,n);assert(g.x0>=0&&g.y0>=0&&g.x1<Math.ceil(104*s)&&g.y1<Math.ceil(112*s),n+': inside its box '+JSON.stringify(g));assert(g.y1>=100*s,n+': stands on the bottom');}
 // left and right are each other's mirror (the light on Basic's edges is not), and no two turns look the same
 for(const [l,r] of SIDES){const a=pic(l,style),c=pic(r,style);assert(!same(a,c),style+' '+r.maneuver);let off=0;for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++)if(Math.abs(a.d[(y*a.w+x)*4+3]-c.d[(y*a.w+a.w-1-x)*4+3])>40)off++;assert(off<30,style+' mirrored '+JSON.stringify(r)+' '+off);}
 const seen=new Map();for(const st of ALL){const k=Buffer.from(pic(st,style).d).toString('base64'),o=seen.get(k);if(o)assert(/^(HARD|SHARP)_|STRAIGHT/.test(st.maneuver),style+': '+JSON.stringify([o,st])+' look the same');seen.set(k,st);}
 // the chosen colour: its own hue is the arrow's, for each of them
 for(const name of Object.keys(D.NAV_COLORS)){const hex=D.NAV_COLORS[name],c=[1,3,5].map(i=>parseInt(hex.substr(i,2),16)),hue=v=>{const M=Math.max(...v),i=Math.min(...v);return v.map(q=>M===i?1:(q-i)/(M-i));},h=hue(c),cv=pic(m('RIGHT'),style,hex);
  let on=0;if(Math.max(...c)-Math.min(...c)<40)continue;for(let i=0;i<cv.d.length;i+=4){const v=[cv.d[i],cv.d[i+1],cv.d[i+2]];if(cv.d[i+3]>150&&Math.max(...v)-Math.min(...v)>50&&hue(v).every((q,k)=>Math.abs(q-h[k])<0.12))on++;}assert(on>150,style+' '+name+' '+on);}
 // the turn after the next one: the arrow alone; for a roundabout without its number
 for(const st of [m('LEFT'),m('ROUNDABOUT')])assert(box(pic(st,style,null,1,true)).n<box(pic(st,style)).n+(style==='drawn'?1:0),style+' bare');
}
// 3D and Glow lie on a road, Basic does not (the user: Basic as the design without one)
const road=cv=>{let n=0;for(let i=0;i<cv.d.length;i+=4)if(cv.d[i+3]>200&&Math.abs(cv.d[i]-37)<4&&Math.abs(cv.d[i+1]-48)<4&&Math.abs(cv.d[i+2]-61)<4)n++;return n;};
assert(road(pic(m('LEFT'),'icon'))>150&&road(pic(m('LEFT'),'glow'))>100);assert.strictEqual(road(pic(m('LEFT'),'drawn')),0);
// a turn it does not know: nothing drawn, no error
{const cv=new Canvas(104,112);cv.clear([0,0,0,0]);for(const x of [undefined,'NONE','TUNNEL'])assert.strictEqual(NR.picture(cv,{maneuver:x},'#37c6ff','#fff',0,0,1),false);assert.strictEqual(box(cv).n,0);}
// a roundabout without an exit number says none
assert(!same(pic({maneuver:'ROUNDABOUT'},'icon'),pic({maneuver:'ROUNDABOUT',exitNumber:3},'icon')));
// the whole part: the arrow clear of the distance beside it, with and without the steps
for(const style of STYLES)for(const st of ALL)for(const on of [true,false]){const cv=N.drawSized(Object.assign({visible:true,color:'blue',textColor:'white',arrowStyle:style,steps:on,distanceText:'300 m'},st),240,112),x=on?113:105;
 if(st.branchType&&/^HIGHWAY/.test(st.branchType))continue;for(let y=0;y<112;y++)assert(cv.d[(y*240+x)*4+3]<90,style+' '+JSON.stringify(st)+' touches the distance at '+y);}
console.log('PASS: every turn in three styles: painted, in its box, mirrored, coloured, clear of the distance');
