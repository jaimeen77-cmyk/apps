'use strict';
// (1.6.43) the briefing under the greeting at the start, and the other displays hidden meanwhile.
// Usage: node briefing.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const G=require(root+'/driver-greeting'),B=require(root+'/briefing'),{holdable}=require(root+'/overlay-hold'),GO=require(root+'/greeting-overlay'),{GreetingOverlay}=GO,{settings}=require(root+'/policy'),{tr}=require(root+'/strings');
const cfg=settings({});assert.strictEqual(cfg.greetBrief,'on');assert.strictEqual(settings({greetBrief:'off'}).greetBrief,'off');
// ---- its time
const start=brief=>{G.reset();G.setEnabled(true);G.setOptions(true,true);G.setBrief(brief);G.driver('A',true,0);G.engine(0,true,0,'P');G.engine(800,true,1000,'P');};
start(true);assert(G.wantsBrief(),'its values asked for already');
const run=(brief,at)=>{start(brief);let a=null,z=null,n=0;for(let t=1000;t<20000;t+=100){G.engine(800,true,t,'P');if(at&&at.move===t)G.moving();const g=G.read(true,t);if(!g)continue;assert.strictEqual(g.name,'A');if(a===null)a=t;z=t;if(g.brief){n++;if(at&&at.values!==undefined&&t>=at.values)G.briefed(t);}}return {ms:z-a+100,n,a};};
assert.deepStrictEqual([run(true).ms,run(false).ms,run(false).n],[5000,5000,0],'5 s as before');assert(run(true).n>0);assert(!G.wantsBrief(),'nothing asked for after it');
{const a=run(true).a;assert.strictEqual(run(true,{values:a}).ms,5000,'there at once: 5 s');assert.strictEqual(run(true,{values:a+2000}).ms,7000,'2 s late: still seen 5 s');assert.strictEqual(run(true,{values:a+4500}).ms,8000,'8 s at most');
 const m=run(true,{values:a+2000,move:a+3000});assert.strictEqual(m.ms,5000,'driving off: the usual 5 s');assert.strictEqual(m.n,30,'and no briefing from there');}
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
// ---- drawn with the words on one layer, on the HUD and the cluster
for(const [pl,w,h,bh] of [['hud',GO.W,GO.H,GO.BH],['map',GO.CW,GO.CH,GO.BCH]]){const made=[];const cl={ready:true,targets:'map:1088x480,hud:800x480',image(o){made.push(o);return made.length;},set(){},pixels(r,x,p){assert.strictEqual(p.length,made[r-1].iw*made[r-1].ih*4);},drop(){}},o=new GreetingOverlay(cl,pl);
 o.tick({name:'A'});assert.deepStrictEqual([made[0].w,made[0].h],[w,h]);o.tick({name:'A',brief:b});assert.strictEqual(made.length,2);assert.deepStrictEqual([made[1].w,made[1].h],[w,bh]);o.tick({name:'A',brief:b});assert.strictEqual(made.length,2,'once');o.tick({name:'A'});assert.strictEqual(made[2].h,h);o.tick(null);}
// ---- the worker
const w=fs.readFileSync(root+'/worker.js','utf8');assert(/overlayHold\.hold\(held\.pictures\); warnHold\.hold\(held\.warnings\)/.test(w));
// (1.6.57) driving off with the greeting still up: the lanes stay hidden, the warnings are back
const {rules}=require(root+'/overlay-hold');
assert.deepStrictEqual(rules(true,false,false,false),{pictures:true,warnings:true},'standing: all hidden');
assert.deepStrictEqual(rules(true,true,false,false),{pictures:true,warnings:false},'driving off');
assert.deepStrictEqual(rules(true,true,false,true),{pictures:false,warnings:false},'a cut-in or a pedestrian is drawn on the lane picture');
assert.deepStrictEqual(rules(false,true,false,false),{pictures:false,warnings:false},'over');assert.deepStrictEqual(rules(true,false,true,false),{pictures:false,warnings:false},'not in the editor');
assert(/new LaneOverlay\(hudClient\)/.test(w));['AlertOverlay','DangerOverlay','DoorOverlay','BlindSpotOverlay','PdcOverlay'].forEach(o=>assert(new RegExp(o+'\\)?\\(warnClient\\)').test(w),o));assert(/new GreetingOverlay\(client\)/.test(w));
assert(!/Overlay\)?\(client\)/.test(w.replace(/GreetingOverlay\(client\)/g,'')),'every other overlay through the holdable client');
console.log('PASS: briefing under the hello, its values and warnings, the other displays hidden meanwhile and back');
