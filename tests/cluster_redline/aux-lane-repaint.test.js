'use strict';
// 1.5.107 (the user: probe-4 of 2026-12-12, while driving the HUD's auxiliary values repainted up to 12 times a second for
// 21 % of a core, and the lane picture took 4 %): both are repainted only when what they show changes.
// Usage: node aux-lane-repaint.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path');
const root=process.argv[2]?path.join(path.resolve(process.argv[2]),'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const R=require(root+'/render-state'),A=require(root+'/aux-draw'),{settings}=require(root+'/policy'),{LaneOverlay,draw}=require(root+'/lane-lines');

// --- the auxiliary values: the key follows the shown text and the bar to 1/400 ---
const gaugesCfg=settings({hudDesign:'own',hudAuxConfig:JSON.stringify({mode:'gauges',items:['boost','torque']})});
const valuesCfg=settings({hudDesign:'own',hudAuxConfig:JSON.stringify({mode:'values',items:['boost','gforce','oil','coolant']})});
let clock=0;   // each state a second after the one before: the 250 ms hold (below) out of the way
const st=(cfg,boost,torque,extra)=>Object.assign({config:cfg,now:(clock+=1000),rpm:3000,gear:'4',aux:Object.assign({boost,gforce:0.12,gLat:0.31,oil:95,coolant:90},extra||{}),torqueNm:torque,torquePeak:400,powerPS:200,powerPeak:250},{});
const key=(s,side)=>R.partKey(s,'hud',side||'AuxLeft');
// text mode: a boost that moves under the shown 0.01 bar keeps the key; 0.01 more changes it
{const a=key(st(valuesCfg,0.501,300)),b=key(st(valuesCfg,0.5049,300)),c=key(st(valuesCfg,0.512,300));
 assert.strictEqual(a,b,'the same 0.50 bar shown: no repaint');assert.notStrictEqual(a,c,'0.51 bar: repainted');
 // the G value by its 2 decimals; the sideways G is not shown in text mode
 assert.strictEqual(key(st(valuesCfg,0.5,300,{gforce:0.121,gLat:0.1})),key(st(valuesCfg,0.5,300,{gforce:0.1249,gLat:0.9})));
 assert.notStrictEqual(key(st(valuesCfg,0.5,300,{gforce:0.12})),key(st(valuesCfg,0.5,300,{gforce:0.13})));
 assert.strictEqual(key(st(valuesCfg,0.5,300,{oil:95.2}),'AuxRight'),key(st(valuesCfg,0.5,300,{oil:94.6}),'AuxRight'),'95 °C both');}
// gauge mode: the torque bar to 1/400 of its scale, the peak too
{const cfg=gaugesCfg,scale=cfg.torqueScale,stepNm=scale/400;
 const a=key(st(cfg,0.5,300),'AuxRight'),b=key(st(cfg,0.5,300+stepNm*0.3),'AuxRight'),c=key(st(cfg,0.5,300+stepNm*2),'AuxRight');
 assert.strictEqual(a,b,'under a step: the same');assert.notStrictEqual(a,c,'two steps: repainted');
 assert.notStrictEqual(key(st(cfg,0.5,300),'AuxRight'),key(Object.assign(st(cfg,0.5,300),{torquePeak:450}),'AuxRight'),'a new peak');}
// what is drawn is what is keyed: two states with the same key draw the same pixels
if(process.argv[2]){const {ScaledCanvas}=require(root+'/kit/canvas');
 const px=(s)=>{const cv=new ScaledCanvas(800,280,1);cv.clear([0,0,0,0]);A.drawAux(cv,s,'hud');return Buffer.from(cv.canvas.d.buffer).toString('base64');};
 for(const cfg of [gaugesCfg,valuesCfg,settings({hudDesign:'own',hudAuxConfig:JSON.stringify({mode:'gauges',items:['gforce','batteryCharge']})})]){
  let pairs=0;
  for(let i=0;i<60;i++){const b0=Math.random()*2.5,t0=Math.random()*cfg.torqueScale,g0=Math.random()*2,l0=Math.random()*4-2,c0=Math.random()*100;
   const s1=st(cfg,b0,t0,{gforce:g0,gLat:l0,batteryCharge:c0}),s2=st(cfg,b0+1e-5,t0+1e-4,{gforce:g0+1e-5,gLat:l0+1e-5,batteryCharge:c0+1e-5});
   if(key(s1)===key(s2)&&key(s1,'AuxRight')===key(s2,'AuxRight')){pairs++;assert.strictEqual(px(s1),px(s2),'same key, same picture');}}
  assert(pairs>30,'pairs compared '+pairs);}}
// a drive's boost and torque noise: far fewer keys than samples
{let last=null,changes=0;for(let i=0;i<200;i++){const s=st(gaugesCfg,0.8+Math.sin(i/40)*0.2+(Math.random()-0.5)*0.002,250+Math.sin(i/30)*40+(Math.random()-0.5)*0.4);const k=key(s)+key(s,'AuxRight');if(k!==last)changes++;last=k;}
 assert(changes<200,'repaints '+changes+' of 200 samples');}

// 4 times a second (the user): a shown value that changed less than 250 ms ago is held, then the newest one shows
{assert.strictEqual(R.AUX_HOLD_MS,250);const at=(t,b)=>Object.assign(st(valuesCfg,b,300),{now:1e7+t});
 const k0=key(at(0,0.40)),k1=key(at(100,0.55)),k2=key(at(240,0.60)),k3=key(at(260,0.60));
 assert.strictEqual(k1,k0,'100 ms later: held');assert.strictEqual(k2,k0,'240 ms: held');assert.notStrictEqual(k3,k0,'260 ms: the newest');
 assert(/0\.60/.test(k3),'the newest value, not the one in between');
 // after a quiet spell the first change shows at once
 key(at(2000,0.60));assert(/0\.61/.test(key(at(2010,0.61))),'a change after a quiet second: at once');
 // another choice of items shows at once
 const other=Object.assign(st(settings({hudDesign:'own',hudAuxConfig:JSON.stringify({mode:'values',items:['oil','boost','coolant','gforce']})}),0.61,300),{now:1e7+2020});
 assert(/oil/.test(key(other)),'new items: at once');
 // a drive: 10 samples a second, the boost changing at each: at most 4 repaints a second
 let last=null,n=0;for(let i=0;i<100;i++){const k=key(Object.assign(st(valuesCfg,0.3+i*0.02,300),{now:2e7+i*100}));if(k!==last)n++;last=k;}
 assert(n<=34&&n>=30,'repaints in 10 s: '+n);}

// --- the lane picture: the lines' centimetres, angle and the lane's width do not redraw it ---
{let up=0,k=0;const client={image(){return ++k;},pixels(){up++;},set(){},drop(){}};
 const cfg=settings({hudLaneLines:'on'}),O=new LaneOverlay(client);
 const v=(dy,ds,w,type)=>({left:{y:1.6+dy,slope:0.01+ds,type:type||'dashed',color:'white',margin:0.65+dy},right:{y:-1.7-dy,slope:0.01,type:'solid',color:'white',margin:0.75+dy},levels:{left:'ok',right:'ok'},width:w});
 O.tick(v(0,0,3.3),cfg,false);assert.strictEqual(up,1);
 O.tick(v(0.3,0.05,3.6),cfg,false);assert.strictEqual(up,1,'the lines moved 30 cm, the lane wider: the same picture');
 O.tick(v(0.3,0.05,3.6,'solid'),cfg,false);assert.strictEqual(up,2,'a line of another kind: drawn');
 O.tick(Object.assign(v(0.3,0.05,3.6,'solid'),{levels:{left:'near',right:'ok'}}),cfg,false);assert.strictEqual(up,3,'a warning: drawn');
 // and the picture really is the same for those values
 if(process.argv[2]){const a=draw(v(0,0,3.3),112,84),b=draw(v(0.3,0.05,3.6),112,84);assert.strictEqual(Buffer.from(a.d.buffer).toString('base64'),Buffer.from(b.d.buffer).toString('base64'));}
 // the road alert's label is in the key (its text is drawn)
 const al=(label)=>Object.assign(v(0,0,3.3),{alert:{type:3,x:10,y:1,level:'warn',dir:'left',label}});
 O.tick(al('Cut-in'),cfg,false);const n=up;O.tick(al('Pedestrian'),cfg,false);assert.strictEqual(up,n+1,'another label: drawn');}
// (1.5.109, the user: twice a second) places alone wait up to 0.5 s; what it warns of is drawn at once
{const LL=require(root+'/lane-lines');assert.strictEqual(LL.LANE_HOLD_MS,500);
 let up=0,k=0;const client={image(){return ++k;},pixels(){up++;},set(){},drop(){}};
 const cfg=settings({hudLaneLines:'on'}),O=new LaneOverlay(client);
 const v=(gap,extra)=>Object.assign({left:{y:1.6,type:'dashed',color:'white',margin:0.65},right:{y:-1.7,type:'solid',color:'white',margin:0.75},levels:{left:'ok',right:'ok'},lead:{gap,level:'ok',closing:-3,type:3}},extra||{});
 O.tick(v(20),cfg,false,null,1000);assert.strictEqual(up,1);
 O.tick(v(18),cfg,false,null,1100);O.tick(v(16),cfg,false,null,1400);assert.strictEqual(up,1,'the gap alone: held under 0.5 s');
 O.tick(v(15),cfg,false,null,1500);assert.strictEqual(up,2,'0.5 s: the newest');
 O.tick(v(15,{levels:{left:'near',right:'ok'}}),cfg,false,null,1510);assert.strictEqual(up,3,'a lane warning: at once');
 O.tick(Object.assign(v(15,{levels:{left:'near',right:'ok'}}),{lead:{gap:15,level:'near',closing:-3,type:3}}),cfg,false,null,1520);assert.strictEqual(up,4,'the car ahead too near: at once');
 O.tick(Object.assign(v(15,{levels:{left:'near',right:'ok'}}),{lead:null}),cfg,false,null,1530);assert.strictEqual(up,5,'the car ahead gone: at once');
 // a drive: the gap changing at every frame (15 a second for 10 s): about twice a second
 const n0=up;for(let i=0;i<150;i++)O.tick(v(30-i*0.1),cfg,false,null,10000+i*1000/15);assert((up-n0)>=15&&(up-n0)<=21,'redrawn '+(up-n0)+' times in 10 s');
 // the preview is not held
 const n1=up;O.tick(null,cfg,true,null,30000);O.tick(null,cfg,true,null,30010);assert(up-n1<=1);}
console.log('aux-lane-repaint ok');
