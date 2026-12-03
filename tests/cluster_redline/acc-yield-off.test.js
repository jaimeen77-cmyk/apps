'use strict';
// 1.4.8 (the user's bugs): "계기판 · 크루즈에 양보 안 함" and the HUD's ACC option. The cluster keeps the RPM display while
// the ACC shows when its yield is off; the HUD's ACC option only hides the HUD parts over the stock ACC and never lets
// Waze through (1.4.1-1.4.7 dropped HUD · hide Waze while the ACC showed: the HUD looked as if it gave way).
const assert=require('assert'),{EventEmitter}=require('events');
const {Outputs}=require('../../apps/cluster_redline/outputs');
class C extends EventEmitter{constructor(){super();this.ready=true;this.targets='map:1088x480,hud:800x480';this.n=0;this.opts=new Map();}
 image(o){const r=++this.n;this.opts.set(r,Object.assign({},o));return r;}set(r,o){Object.assign(this.opts.get(r)||{},o);}pixels(){}showWhenSent(){}drop(){}close(){}}
const p=(w,h)=>({W:w,H:h,draw:()=>({d:Buffer.alloc(64)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})});
const client=new C(),out=new Outputs(client,p(1088,480),Object.assign(p(800,480),{fullTarget:true}));
const cfg={allClusterOutput:'redline',allHudOutput:'redline',clusterYieldAcc:'off',hudYieldAcc:'on',hudHideWaze:'always'};
const t=at=>{out.policy.modeSample(4,at-1);out.policy.rpmSample(2000,at);return out.tick(at,cfg).outputs;};
t(1000);
// the worker with the cluster's yield off: accYield stays false; the HUD's ACC option on: accHud true while ACC shows
out.accYield=false;out.accHud=true;
const o=t(1200);
assert(o.cluster.requested,'cluster yield off: the cluster keeps the RPM display while ACC shows');
assert.notStrictEqual(o.cluster.reason,'acc_yield');
assert(o.hud.requested,'the HUD stays');
const hud=[...client.opts.values()].find(x=>x.target==='hud');
assert(hud&&hud.exclusive,'HUD · hide Waze holds while the ACC shows');
out.close();
console.log('PASS: cruise-control yield off: the cluster stays while ACC shows; the HUD keeps hiding Waze');
