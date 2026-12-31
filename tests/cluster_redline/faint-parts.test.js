'use strict';
// 1.7.11 (the user: "with the traffic light chosen, show Go faintly too"): what a HUD feature shows only at times is drawn faintly in the
// Position / size preview, never while driving, and not in a saved screen's picture.
const assert=require('assert'),path=require('path');if(!process.argv[2]){console.log('SKIP: faint-parts needs a built stage');process.exit(0);}
const R=n=>require(path.join(path.resolve(process.argv[2]),'source/javascript',n)),P=R('policy'),F=R('faint');R('settings-ui');
class Client{constructor(){this.l=[];}image(o){this.l.push(Object.assign({sent:0},o));return this.l.length;}pixels(r,a,b){const l=this.l[r-1];l.b=Buffer.from(b);l.sent++;}set(r,o){Object.assign(this.l[r-1],o);}drop(){}}
const base={hudHeadway:'detail',hudTrafficLight:'on',hudLaneLines:'on',hudLaunch:'on'},cfg=o=>P.settings(Object.assign({},base,o));
const show=(file,cls,tick,o)=>{const c=new Client(),v=new(R(file)[cls])(c);assert(tick(v,cfg(o))!==false,cls+' shows');tick(v,cfg(o));const l=c.l.find(x=>x.b);assert.strictEqual(l.sent,1,cls+': one picture, sent once');return l.b;};
// how many pixels differ, and that no pixel of the plain picture went away
const more=(a,b)=>{assert.strictEqual(a.length,b.length);let n=0;for(let i=0;i<a.length;i+=4){if(b[i]!==a[i]||b[i+1]!==a[i+1]||b[i+2]!==a[i+2]||b[i+3]!==a[i+3])n++;assert(b[i+3]>=a[i+3]-2);}return n;};
const V=R('vehicle-alerts');
const all=[['headway-overlay','HeadwayOverlay',(v,c)=>v.tick(null,c,'detail',true),(v,c)=>v.tick(R('headway-overlay').SAMPLE,c,'detail',false)],
 ['light-overlay','LightOverlay',(v,c)=>v.tick(null,c,true),(v,c)=>v.tick(R('light-draw').SAMPLE,c,false)],
 ['launch-overlay','LaunchOverlay',(v,c)=>v.tick(null,c,true),(v,c)=>v.tick(R('launch-draw').SAMPLE,c,false)],
 ['alert-overlay','AlertOverlay',(v,c)=>v.tick(c,Object.assign({preview:true},V.SAMPLE)).shown,(v,c)=>v.tick(c,V.SAMPLE).shown]];
for(const [f,k,pv,live] of all){const a=show(f,k,pv),b=show(f,k,live),q=F.without(()=>show(f,k,pv));assert(more(b,a)>20,k+': the faint part in the preview');assert(b.equals(q),k+': as driving in a saved picture');}
// the traffic light: both looks; nothing without the green light alert
for(const hudLightStyle of ['usual','white'])assert(more(F.without(()=>show(...all[1].slice(0,3),{hudLightStyle})),show(...all[1].slice(0,3),{hudLightStyle}))>50);
assert(show(...all[1].slice(0,3),{hudLightGo:'off'}).equals(F.without(()=>show(...all[1].slice(0,3)))),'no Go with its alert off');
// the headway: fewer parts with the moving-off alert off
const hw=o=>more(F.without(()=>show(...all[0].slice(0,3),o)),show(...all[0].slice(0,3),o));assert(hw({hudHeadwayDepart:'off'})<hw({}));
// the lane picture, every look, with and without the lanes beside ours
const lane=(v,c)=>v.tick(null,c,true,null,0);
for(const hudLaneLook of ['basic','plus','8bit'])for(const hudLaneSides of ['on','off']){const o=x=>Object.assign({hudLaneLook,hudLaneSides},x),d=x=>more(F.without(()=>show('lane-lines','LaneOverlay',lane,o(x))),show('lane-lines','LaneOverlay',lane,o(x)));
 const n=d({});assert(n>100,hudLaneLook);assert(d({hudCutin:'off',hudVru:'off'})<n);assert(d({hudCutin:'off'})>d({hudCutin:'off',hudVru:'off'}),'a pedestrian in its place');}
// driving: no faint part though the preview flag of a value is set by nobody
{const c=new Client(),v=new(R('lane-lines').LaneOverlay)(c),val={left:{y:1.7,type:'dashed',color:'white'},right:{y:-1.05,type:'solid',color:'white'},levels:{left:'ok',right:'ok'},lead:{gap:22,level:'ok',closing:-3,type:3}};v.tick(val,cfg(),false,null,0);const a=c.l[0].b;F.without(()=>{const c2=new Client(),w=new(R('lane-lines').LaneOverlay)(c2);w.tick(val,cfg(),false,null,0);assert(c2.l[0].b.equals(a));});}
console.log('PASS: what shows only at times is faint in the Position / size preview, not while driving nor in a saved picture');
