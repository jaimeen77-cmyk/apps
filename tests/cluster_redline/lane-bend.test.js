'use strict';
// 1.6.63 (the user: the bend by the steering wheel): lane-bend.js. The wheel's straight-ahead angle is learned; left
// positive; no flicker. 1.6.67 (the user: no bend where the car turns): junctions, with the turn signal, before learning.
// Usage: node lane-bend.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(__dirname,'../../apps/cluster_redline');
const {LaneBend,curvature,farPx,STEP}=require(root+'/lane-bend');
let t=0;const run=(b,ms,wheel,kmh,ind)=>{let o=0;for(const e=t+ms;t<e;t+=100)o=b.tick(t,typeof wheel==='function'?wheel(t):wheel,kmh,ind);return o;};
// the size of it: a 110 m bend at 60 km/h is about 26 degrees of wheel
assert(Math.abs(1/curvature(26,60)-110)<25,'radius '+1/curvature(26,60));assert(farPx(1/110)<-30&&farPx(-1/500)>=16&&farPx(-1/500)<24);
// a wheel whose straight is 6 degrees off: nothing drawn driving straight, before and after it is learned; a bend before too
const b=new LaneBend();assert(run(b,5000,30,60)<=-20,'a bend before straight is known');assert.strictEqual(b.zero,null);b.reset();
for(let i=0;i<300;i++){assert.strictEqual(b.tick(t,6+Math.sin(i/7),60),0,'driving straight');t+=100;}
assert(Math.abs(b.zero-6)<0.8,'zero '+b.zero);
const l=run(b,5000,26,60);assert(l<=-20,'left bend to the left '+l);assert.strictEqual(Math.abs(l)%STEP,0);
assert(run(b,5000,-14,60)>=20,'right bend to the right');assert(Math.abs(b.zero-6)<1.5,'a bend moves the zero little: '+b.zero);
assert.strictEqual(run(b,6000,7,60),0,'1-2 degrees: straight');
// at a junction, with the turn signal too, in a car park at walking pace, standing; a U-turn; not without the wheel
assert(run(b,3000,170,22)<=-32,'a left turn');assert(run(b,3000,-170,22,'right')>=32,'a right turn, signalling');assert(run(b,3000,480,12,'left')<=-32,'a U-turn');
assert(run(b,3000,300,3)<=-32,'a car park');assert(run(b,3000,-300,5)>=32,'a car park, right');assert(run(b,3000,300,null)<=-32,'standing, no speed');assert.strictEqual(run(b,5000,b.zero,3),0,'slow and straight');
assert.strictEqual(run(b,5000,null,60),0,'no wheel');
// a lane change with the signal on at 60 km/h: straight
{const s0=t;let m=0;run(b,5000,(x)=>{m=Math.max(m,Math.abs(b.out));return b.zero+12*Math.sin((x-s0)/5000*2*Math.PI);},60,'left');assert.strictEqual(m,0,'a lane change '+m);}
// a wheel trembling at a bend does not change the picture again and again
run(b,8000,24,60);let changes=0,was=b.out;run(b,20000,(x)=>{if(b.out!==was){changes++;was=b.out;}return 24+Math.sin(x/170)*1.2;},60);assert(changes<=2,'changes '+changes);
// the whole way: the car's bytes (0x8000 straight, 0.04395 a step, low byte first) through the helper's reader and the
// app's to the picture, each look
const up=process.argv[2]&&path.join(process.argv[2],'source/javascript'),J=up&&fs.existsSync(up+'/lane-lines.js')?up:root;
const {ArLog}=require('../../native/redline-lead/ar-log'),{wheelOf}=require(J+'/ar-nav'),L=require(J+'/lane-lines');
const log=new ArLog();log.list=[{sid:0x7532,event:0x8001,field:'ActualSteeringAngleDriver'}];
const wheelBytes=(deg)=>{const r=Math.round(deg/0.04395)+32768;log.line('ev 0x7532 0x8001 1122'+[r&255,r>>8].map(x=>x.toString(16).padStart(2,'0')).join('')+'ffff2f',1000);return wheelOf(log.wheel().hex);};
assert(Math.abs(wheelBytes(170)-170)<0.2&&Math.abs(wheelBytes(-170)+170)<0.2);
['basic','plus','8bit'].forEach(look=>{const px=[];const o=new L.LaneOverlay({image:()=>1,set(){},drop(){},pixels:(r,q,p)=>px.push(Buffer.from(p))});const c=new LaneBend(),line=(y)=>({y,type:'dashed',color:'white',margin:0.7});
 const show=(deg)=>{const w=wheelBytes(deg);let k=0;for(let i=0;i<40;i++,t+=100)k=c.tick(t,w,22,'left');o.tick({left:line(1.65),right:line(-1.65),levels:{left:'ok',right:'ok'},bend:k},Object.assign({},require(J+'/display-config').defaults,{hudLaneLines:'on',hudLaneLook:look}),false,null,t);return k;};
 show(0);show(170);if(look==='basic')assert.strictEqual(px.length,1,'Basic does not bend');else{assert.strictEqual(px.length,2,look+' drawn again in the turn');assert(!px[0].equals(px[1]));}});
// the worker: the helper is asked for the wheel only for these looks; the picture gets the bend
const w=fs.readFileSync(root+'/worker.js','utf8');
assert(w.includes("const bendOn = lanesOn && config.hudLaneLook !== 'basic';")&&w.includes('(arFaces.length > 0 || bendOn)')&&w.includes('bend: bendNow }'));
console.log('PASS: the lane picture bends with the wheel (straight learned, left and right, junctions and with the signal, a lane change straight, no flicker, from the raw bytes to the picture)');
