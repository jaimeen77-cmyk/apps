'use strict';
// (1.6.43) the briefing 5 s after the greeting's 5 s, and the other displays hidden meanwhile.
// Usage: node briefing.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const G=require(root+'/driver-greeting'),B=require(root+'/briefing'),{holdable}=require(root+'/overlay-hold'),{GreetingOverlay}=require(root+'/greeting-overlay'),{settings}=require(root+'/policy'),{tr}=require(root+'/strings');
const cfg=settings({});assert.strictEqual(cfg.greetBrief,'on');assert.strictEqual(settings({greetBrief:'off'}).greetBrief,'off');
// ---- its time
const start=brief=>{G.reset();G.setEnabled(true);G.setOptions(true,true);G.setBrief(brief);G.driver('A',true,0);G.engine(0,true,0,'P');G.engine(800,true,1000,'P');};
start(true);assert(G.wantsBrief(),'its values asked for already');
let hello=null,first=null,last=null;for(let t=1000;t<20000;t+=100){G.engine(800,true,t,'P');const g=G.read(true,t);if(g&&g.brief){if(first===null)first=t;last=t;}else if(g)hello=t;}
assert(hello!==null&&first!==null&&first-hello<=200,'right after the hello');assert(last-first>=4800&&last-first<=5000,'5 s: '+(last-first));assert(!G.wantsBrief(),'nothing asked for after it');
start(false);for(let t=1000;t<20000;t+=100){const g=G.read(true,t);assert(!(g&&g.brief),'off');}
start(true);for(let t=1000;t<20000;t+=100){if(t===3000)G.moving();const g=G.read(true,t);assert(!(g&&g.brief),'driving off: none');}
G.reset();
// ---- what it says
const all={outside:4.6,tyrePressure:{FL:2.4,FR:2.4,RL:2.5,RR:2.5},batteryVoltage:12.6};
let b=B.of(all,settings({hudTpmsUnit:'bar'}));assert.deepStrictEqual(b.items.map(i=>i.unit),['°C','bar','V']);assert.strictEqual(b.foot,tr('All fine'));assert(!b.warn);
b=B.of(Object.assign({},all,{outside:-3,tyrePressure:{FL:1.2,FR:2.4,RL:2.5,RR:2.5}}),cfg);assert(b.warn&&b.foot.includes(tr('Icy roads possible'))&&b.foot.includes(tr('pressure low')));assert.deepStrictEqual(b.items.map(i=>i.tone),['cold','red','text']);
assert.strictEqual(B.of({},cfg),null,'nothing sent: no briefing');assert.strictEqual(B.of({outside:10},cfg).items.length,1,'only what the car sends');assert.strictEqual(B.of({batteryCharge:80},cfg).items[0].unit,'%');
// ---- the other layers
const calls=[],real={ready:true,n:0,image(o){calls.push(['image',o.visible]);return ++this.n;},set(r,o){calls.push(['set',r,o.visible]);},drop(r){calls.push(['drop',r]);},pixels(r){assert.strictEqual(this,real);calls.push(['pixels',r]);}};
const h=holdable(real),c=h.client;const a=c.image({visible:true}),z=c.image({visible:false});c.pixels(a);assert(c.ready);
calls.length=0;h.hold(true);assert.deepStrictEqual(calls,[['set',a,false]],'only what was shown');h.hold(true);assert.strictEqual(calls.length,1);
c.set(z,{visible:true});assert.strictEqual(calls.pop()[2],false,'shown meanwhile: kept hidden');c.set(a,{visible:false});const n=c.image({w:1});assert.strictEqual(calls.pop()[1],false);c.set(z,{x:3});
calls.length=0;h.hold(false);assert.deepStrictEqual(calls,[['set',z,true],['set',n,true]],'each as its overlay last asked');c.drop(z);calls.length=0;h.hold(true);assert.deepStrictEqual(calls,[['set',n,false]]);
// ---- drawn on the HUD and the cluster, a layer of its own size, then the greeting's again
{const made=[];const cl={ready:true,targets:'map:1088x480,hud:800x480',image(o){made.push(o);return made.length;},set(){},pixels(r,x,p){assert.strictEqual(p.length,made[r-1].iw*made[r-1].ih*4);},drop(){}},o=new GreetingOverlay(cl);
 o.tick({name:'A'});const base=made.length;o.tick({brief:b});assert(made.length>base);const l=made[made.length-1];assert.deepStrictEqual([l.w,l.h],[B.W,B.H]);const k=made.length;o.tick({brief:b});assert.strictEqual(made.length,k,'once');o.tick({name:'A'});assert(made.length>k);o.tick(null);}
// ---- the worker
const w=fs.readFileSync(root+'/worker.js','utf8');assert(/overlayHold\.hold\(!!greetingNow && !drivingOff && !pv\)/.test(w),'not while driving, not in the editor');assert(/new GreetingOverlay\(client\)/.test(w));
assert(!/Overlay\)?\(client\)/.test(w.replace(/GreetingOverlay\(client\)/g,'')),'every other overlay through the holdable client');
console.log('PASS: briefing after the hello, its values and warnings, the other displays hidden meanwhile and back');
