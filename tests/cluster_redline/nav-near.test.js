'use strict';
// (1.6.51, the user) The guidance arrow turns red little by little from 100 m to 30 m, the distance steps in several colours: HUD
// and the cluster, every style and colour; off as before; the pictures not kept in memory.
// Usage: node nav-near.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript'),R=f=>require(root+'/'+f);
const N=R('nav-draw'),D=R('display-config'),HC=R('hud-compose'),RL=R('redline-hud'),RS=R('render-state'),{settings}=R('policy'),rgb=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16));
// the colour by the distance
assert.deepStrictEqual([600,100,30,0,null].map(N.heatAt),[0,0,1,1,0]);let last=-1;for(let m=130;m>=0;m--){const t=N.heatAt(m);assert(t>=last&&t-Math.max(0,last)<=1/14+1e-9);last=t;}
for(const c of Object.keys(D.NAV_COLORS)){const b=D.NAV_COLORS[c];assert.strictEqual(N.heated(b,0),b);assert.strictEqual(N.heated(b,1),'#ff2626');let p=rgb(b);for(let i=1;i<=14;i++){const q=rgb(N.heated(b,i/14));assert(Math.max(...q.map((v,k)=>Math.abs(v-p[k])))<=60,c+': little by little');p=q;}}
// what is drawn, in every style, colour and picture
const same=(a,b)=>Buffer.from(a.d).equals(Buffer.from(b.d)),pic=(o,d,warm)=>N.drawSized(Object.assign({visible:true,maneuver:'RIGHT',color:'blue',textColor:'white',steps:true,distanceText:d,warm},o),240,112);
const share=(cv,x0,x1)=>{let red=0,all=0;for(let y=0;y<cv.h;y++)for(let x=x0;x<x1;x++){const i=(y*cv.w+x)*4,d=cv.d,M=Math.max(d[i],d[i+1],d[i+2]);if(d[i+3]<200||M-Math.min(d[i],d[i+1],d[i+2])<90)continue;all++;if(d[i]===M&&d[i+1]<d[i]*0.62&&d[i+2]<d[i]*0.62)red++;}return all?red/all:0;};
const kinds=[{},{maneuver:'UTURN_LEFT'},{kind:'branch',maneuver:'SLIGHT_RIGHT',branchType:'FORK_RIGHT'},{kind:'branch',maneuver:'SLIGHT_RIGHT',branchType:'HIGHWAY_OUT_RIGHT'},{maneuver:'SHARP_LEFT'}];
for(const st of ['icon','drawn','glow'])for(const c of Object.keys(D.NAV_COLORS))for(const k of kinds){const o=Object.assign({arrowStyle:st,color:c},k),n=st+' '+c+' '+JSON.stringify(k);
 const no={steps:false};assert(same(pic(Object.assign({},o,no),'120 m',true),pic(Object.assign({},o,no),'120 m',false)),n+': far, as before');
 const near=pic(o,'30 m',true),off=pic(o,'30 m',false);assert(share(near,16,105)>0.8,n+': red '+share(near,16,105));if(c!=='orange')assert(share(off,16,105)<0.2,n);assert(!same(pic(o,'70 m',true),near));}
assert(same(pic({steps:false},'',true),pic({steps:false},'',false)),'no distance');assert(same(pic({},'0.03 km',true),pic({},'0.03 km',true)));
// the steps: the chosen colour at the bottom, red at the top
{const g=N.stepColors({color:'green',warm:true});assert.deepStrictEqual([g.length,g[0],g[9]],[10,rgb(D.NAV_COLORS.green),[255,38,38]]);assert.strictEqual(new Set(g.map(String)).size,10);assert.strictEqual(N.stepColors({color:'green'}),null);
 for(const st of ['icon','glow']){const cv=pic({arrowStyle:st,color:'green'},'20 m',true),at=i=>{const y=96-i*9,p=(y*cv.w+6)*4;return Array.from(cv.d.slice(p,p+3));};for(let i=0;i<10;i++)assert(at(i).every((v,k)=>Math.abs(v-g[i][k])<=3),st+' step '+i+' '+at(i)+' / '+g[i]);}}
// memory: a drive's worth of colours leaves nothing behind
{const A=R('hud-art'),z=require('zlib'),old=z.inflateSync;let n=0;z.inflateSync=function(){n++;return old.apply(this,arguments);};pic({arrowStyle:'icon'},'52 m',true);const a=n;pic({arrowStyle:'icon'},'52 m',true);assert.strictEqual(n,a,'the last one kept');pic({arrowStyle:'icon'},'44 m',true);pic({arrowStyle:'icon'},'52 m',true);assert(n>=a+2,'the others not kept');z.inflateSync=old;void A;}
// the setting, the HUD, the cluster and their repaint keys
assert.strictEqual(settings({}).navNear,'on');assert.strictEqual(settings({navNear:'off'}).navNear,'off');
const nav=d=>({visible:true,maneuverVisible:true,known:true,kind:'intersection',maneuver:'RIGHT',distanceText:d,description:'Main Street'});
const hud=(near,d,o)=>HC.draw({config:settings(Object.assign({appEnabled:true,displayMode:'all',allHudOutput:'redline',hudDesign:'rl-standard',navDisplayMode:'all',navNear:near},o)),rpm:1500,gear:'D3',mode:'COMFORT',renderRpm:true,now:1e12,aux:{},navigation:nav(d)});
for(const o of [{navSteps:'off'},{navSteps:'off',hudDesign:'own'}]){assert(!same(hud('on','30 m',o),hud('off','30 m',o)),JSON.stringify(o));assert(same(hud('on','300 m',o),hud('off','300 m',o)));}
{const k=(near)=>RS.navKey({config:settings({navNear:near}),navigation:nav('30 m')},'Direction');assert.notDeepStrictEqual(k('on'),k('off'));}
{const G=R('guide-face'),g=Object.assign(G.sample('guide')),f=(m,near)=>{const s=JSON.parse(JSON.stringify(g));s.nav.num=String(m);return RL.drawSized?R('draw').draw({config:settings({appEnabled:true,clusterDesign:'rl-guide',navNear:near}),rpm:1500,gear:'D3',mode:'COMFORT',renderRpm:true,now:1e12,aux:{guide:s}}):null;};assert(!same(f(30,'on'),f(30,'off')));assert(same(f(300,'on'),f(300,'off')));}
// the button
{const {SettingsPage}=R('settings-ui'),spec=R('kit/app-spec.json'),{Canvas}=R('kit/canvas'),v={};spec.settings.forEach(s=>v[s.key]=s.default);const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},null,'x'),shot=()=>{const c=new Canvas(1600,520);p.draw(c,null,{});return c;};
 p.selectTab(3);p.open='navColor';p.choice=0;const a=shot();p.layoutActions.find(x=>x.id==='navnear').act();assert.strictEqual(settings(v).navNear,'off');assert(!same(a,shot()));p.layoutActions.find(x=>x.id==='navnear').act();assert.strictEqual(settings(v).navNear,'on');assert(R('settings-ui').favKeys([]).includes('navNear'));}
console.log('PASS: the arrow red near the turn: colours, styles, steps, memory, HUD, cluster, the button');
