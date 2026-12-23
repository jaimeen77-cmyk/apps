'use strict';
// 1.6.63 (the user: the bend by the steering wheel): lane-bend.js. No bend until the wheel's straight-ahead angle is
// learned; left positive; straight when slow, with the wheel turned far and with the turn signal on; no flicker.
// Usage: node lane-bend.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'../../apps/cluster_redline');
const {LaneBend,curvature,farPx,STEP}=require(root+'/lane-bend');
let t=0;const run=(b,ms,wheel,kmh,ind)=>{let o=0;for(const e=t+ms;t<e;t+=100)o=b.tick(t,typeof wheel==='function'?wheel(t):wheel,kmh,ind);return o;};
// the size of it: a 110 m bend at 60 km/h is about 26 degrees of wheel
assert(Math.abs(1/curvature(26,60)-110)<25,'radius '+1/curvature(26,60));assert(farPx(1/110)<-30&&farPx(-1/500)>9&&farPx(-1/500)<15);
// a wheel whose straight is 6 degrees off: nothing drawn before and after it is learned
const b=new LaneBend();assert.strictEqual(run(b,15000,20,60),0,'not known yet: straight');b.reset();
for(let i=0;i<300;i++){assert.strictEqual(b.tick(t,6+Math.sin(i/7),60),0,'driving straight');t+=100;}
assert(Math.abs(b.zero-6)<0.8,'zero '+b.zero);
const l=run(b,5000,26,60);assert(l<=-20,'left bend to the left '+l);assert.strictEqual(Math.abs(l)%STEP,0);
assert(run(b,5000,-14,60)>=20,'right bend to the right');assert(Math.abs(b.zero-6)<1.5,'a bend moves the zero little: '+b.zero);
assert.strictEqual(run(b,6000,7,60),0,'1-2 degrees: straight');
// not while slow, turning at a junction, changing lanes, or without the wheel
assert(run(b,5000,30,60)<0);assert.strictEqual(run(b,8000,30,20),0,'slow');assert.strictEqual(run(b,5000,30,28),0,'on again from 30');assert(run(b,5000,30,32)<0);
assert.strictEqual(run(b,8000,200,35),0,'a junction');assert(run(b,5000,30,60)<0);assert.strictEqual(run(b,8000,30,60,'left'),0,'the turn signal');
assert(run(b,5000,30,60)<0);assert.strictEqual(run(b,8000,null,60),0,'no wheel');assert.strictEqual(run(b,3000,30,null),0,'no speed');
// a wheel trembling at a bend does not change the picture again and again
run(b,8000,24,60);let changes=0,was=b.out;run(b,20000,(x)=>{if(b.out!==was){changes++;was=b.out;}return 24+Math.sin(x/170)*1.2;},60);assert(changes<=2,'changes '+changes);
// the worker: the helper is asked for the wheel only for these looks; the picture gets the bend
const w=fs.readFileSync(root+'/worker.js','utf8');
assert(w.includes("const bendOn = lanesOn && config.hudLaneLook !== 'basic';")&&w.includes('(arFaces.length > 0 || bendOn)')&&w.includes('bend: bendNow }'));
console.log('PASS: the lane picture bends with the wheel (straight learned, left and right, slow / junction / signal straight, no flicker)');
