'use strict';
const assert=require('assert'),path=require('path');
const dir=path.join(path.resolve(process.argv[2]),'source/javascript');
const hud=require(path.join(dir,'hud-draw')),cluster=require(path.join(dir,'draw'));
const {settings}=require('../../apps/cluster_redline/policy');
const {placement}=require('../../apps/cluster_redline/layout');
const base={config:settings(),gear:'M1',rpm:4000,shift:false,flash:false,torqueNm:380,powerPS:216,torquePeak:410,powerPeak:250};
assert.deepStrictEqual([hud.W,hud.H],[800,240]);
const rect=placement(base.config,'hud',hud);
assert.deepStrictEqual([rect.x,rect.y,rect.w,rect.h],[100,50,600,180]);
assert(hud.layout.torqueLeft+hud.layout.miniWidth<hud.layout.rpmLeft);
assert(hud.layout.powerLeft>hud.layout.rpmRight);
assert(hud.layout.powerLeft+hud.layout.miniWidth<=hud.layout.right);
const before=hud.draw(base),frames=[];
for(const engineProfile of ['petrol','diesel','hybrid','m']) {
 const config=settings({engineProfile});
 for(const rpm of [0,700,3500,config.shiftRpm,config.redlineRpm,config.maxRpm])frames.push(hud.draw(Object.assign({},base,{config,rpm,shift:rpm>=config.shiftRpm,flash:true})));
}
for(const change of [{gear:'D10'},{gear:'P'},{torqueNm:null,powerPS:null},{torqueNm:210},{powerPS:100},{config:settings({torqueUnit:'kgfm',powerUnit:'kW'})}])frames.push(hud.draw(Object.assign({},base,change)));
function reconstruct(a,b,painter) {
 const aa=Buffer.from(a.d),bb=Buffer.from(b.d),copy=Buffer.from(aa),delta=painter.difference(aa,bb);let at=0;
 for(const r of delta.rects){assert(r.x>=0&&r.y>=0&&r.x+r.w<=painter.W&&r.y+r.h<=painter.H);for(let y=r.y;y<r.y+r.h;y++){const n=r.w*4;delta.pixels.copy(copy,(y*painter.W+r.x)*4,at,at+n);at+=n;}}
 assert(copy.equals(bb),'deltas must erase transparent pixels too');assert.strictEqual(at,delta.pixels.length);
 return delta;
}
for(const next of frames)reconstruct(before,next,hud);
const px=(cv,x,y)=>Array.from(cv.d.slice((y*cv.w+x)*4,(y*cv.w+x)*4+4));
for(const [x,y] of [[0,0],[799,239],[400,14]])assert.strictEqual(px(before,x,y)[3],0);
for(const rpm of [500,1500,2500,3500,4500,5500]) {
 const state=Object.assign({},base,{rpm:5900}),a=cluster.draw(state),b=hud.draw(state);
 const sample=(p)=>Math.round(p.left+(p.right-p.left-p.slant)*(rpm+200)/base.config.maxRpm+p.slant/2);
 const ac=px(a,sample(cluster.layout),132),bc=px(b,sample(hud.layout),Math.round((hud.layoutFor(base.config).barTop+hud.layoutFor(base.config).barBottom)/2));
 // Different bar widths sample slightly different positions in the continuous ramp.
 assert(ac.slice(0,3).every((v,i)=>Math.abs(v-bc[i])<=34),'HUD/cluster share the RPM-locked palette (1.7.81: the HUD\'s lit from above): '+ac+' / '+bc);
}
const barBase=Object.assign({},base,{config:settings({hudAlertStyle:'bar'})});
const zero=hud.draw(Object.assign({},barBase,{rpm:0}));assert.ok(Math.max(...px(zero,100,hud.layout.alertTop+6).slice(0,3))<60,'the alert line unlit');
const bright=hud.draw(Object.assign({},barBase,{rpm:5500,shift:true,flash:true})),dim=hud.draw(Object.assign({},barBase,{rpm:5500,shift:true,flash:false}));
assert(px(bright,100,hud.layout.alertTop+6)[0]>220&&px(dim,100,hud.layout.alertTop+6)[0]<150);
const blink=reconstruct(bright,dim,hud);assert(blink.rects.every(r=>r.y+r.h<=65));
assert(Buffer.from(bright.d).slice(155*hud.W*4).equals(Buffer.from(dim.d).slice(155*hud.W*4)),'RPM stays steadily red during LED flash');

assert(Math.abs((hud.layout.barBottom-hud.layout.barTop)-36*0.9)<1e-9);
assert(Math.abs(hud.typography.rpm-54*1.1)<1e-9);
const ringCfg=settings({hudAlertStyle:'circle'}),ringBase=Object.assign({},base,{config:ringCfg,gear:'M3'});
const Canvas=require(path.join(dir,'kit/canvas')).Canvas,g=hud.RING;
assert(g.cx-g.r>=630&&g.cx+g.r<=790&&g.cy-g.r>=10&&Math.abs(g.cy-(hud.layoutFor(ringCfg).barTop+hud.layoutFor(ringCfg).barBottom)/2)<30,'the ring beside the top RPM gauge');
for(const [rpm,expected] of [[0,'green'],[ringCfg.shiftRpm*0.7,'green'],[ringCfg.shiftRpm*0.87,'yellow'],[ringCfg.shiftRpm,'red']]) {
 const a=hud.alertState(Object.assign({},ringBase,{rpm,shift:rpm>=ringCfg.shiftRpm}));assert.strictEqual(a.stage,expected);
}
const first=3900;   // (1.6.43) from the acceleration goal's green start
assert(!hud.alertState(Object.assign({},ringBase,{rpm:4500,shift:false,gear:'D4'})).visible,'only in S and M');
assert(!hud.alertState(Object.assign({},ringBase,{rpm:first-0.01,shift:false})).visible);
assert(hud.alertState(Object.assign({},ringBase,{rpm:first+0.01,shift:false})).visible);
// (1.7.81) the alert is a ring around the gear: how far the revs are; all of it red at the change point, its inside tinted
const at=a=>[Math.round(g.cx+(g.r-3)*Math.sin(a*Math.PI/180)),Math.round(g.cy-(g.r-3)*Math.cos(a*Math.PI/180))],lit=c=>c[3]>200&&Math.max(c[0],c[1],c[2])>120;
const idle=hud.draw(Object.assign({},ringBase,{rpm:700})),half=hud.draw(Object.assign({},ringBase,{rpm:3500}));
assert(lit(px(idle,...at(-135)))&&!lit(px(idle,...at(-60)))&&lit(px(half,...at(-60)))&&!lit(px(half,...at(120))),'filled as far as the revs are');
const redOn=hud.draw(Object.assign({},ringBase,{rpm:6000,shift:true,flash:true}));
const redOff=hud.draw(Object.assign({},ringBase,{rpm:6000,shift:true,flash:false}));
for(const a of [-130,0,130]){const on=px(redOn,...at(a));assert(on[0]>220&&on[1]<170,'red all around, '+a+': '+on);assert(!lit(px(redOff,...at(a))),'dark during its blink');}
assert(px(redOn,g.cx-40,g.cy)[3]>20&&px(redOff,g.cx-40,g.cy)[3]===0,'its inside tinted red, erased during the blink');
reconstruct(redOn,redOff,hud);
for(const hudAlertStyle of ['bar','circle'])for(const hudAuxDisplay of ['gauges','values','off']) {
 const s=Object.assign({},base,{config:settings({hudAlertStyle,hudAuxDisplay})});
 const image=hud.draw(s);reconstruct(before,image,hud);
 for(let yy=0;yy<10;yy++)for(let xx=0;xx<630;xx++)assert.strictEqual(px(image,xx,yy)[3],0,'no upper M');
}
for(const hudAlertStyle of ['bar','circle']){const l=hud.layoutFor(settings({hudAlertStyle}));assert(l.baseline<(hudAlertStyle==='circle'?180:204),'metrics are moved upward');}
console.log('PASS: compact metrics, 90% auxiliary gauges, separated lower M, filled warning/aligned gear, blink erasure, palette and auxiliary modes across presets');
