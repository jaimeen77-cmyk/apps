'use strict';
// 1.5.3 (the user: find what can be made faster): three changes to the HUD's drawing that keep its pixels the same.
// - fast-convex.js: the kit's convex fill, the fully covered middle of each row filled at once (random shapes, byte for byte);
// - band-cache.js: the default design's RPM bar from a kept picture plus the last quads (rpm going up and down at random,
//   every frame compared with drawing every quad);
// - hud-compose.js: the default design's tuned settings worked out once per settings object.
// Usage: node hud-speed.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),crypto=require('crypto'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Canvas}=require(root+'/kit/canvas');require(root+'/component-canvas');
const fast=Canvas.prototype.convex,kit=Canvas.prototype._kitConvex;assert(Canvas.prototype._redlineFastConvex&&kit&&fast!==kit,'patched, the kit\'s kept');
// 1. random convex shapes, opaque and translucent, over random pixels: the same bytes
{let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
 for(let t=0;t<1500;t++){const w=40+Math.floor(rnd()*80),h=30+Math.floor(rnd()*60),a=new Canvas(w,h),b=new Canvas(w,h);
  for(let i=0;i<a.d.length;i++){const v=rnd()<0.3?0:Math.floor(rnd()*256);a.d[i]=v;b.d[i]=v;}
  const k=3+Math.floor(rnd()*4),cx=rnd()*w,cy=rnd()*h,R=2+rnd()*Math.max(w,h),pts=[];for(let i=0;i<k;i++){const g=i/k*Math.PI*2+rnd()*0.5;pts.push([cx+Math.cos(g)*R*(0.5+rnd()),cy+Math.sin(g)*R*(0.5+rnd())]);}
  if(rnd()<0.3){const x=rnd()*w,z=x+rnd()*20,sl=rnd()*25-12,top=rnd()*h*0.5,bot=top+rnd()*h;pts.length=0;pts.push([x+sl,top],[z+sl,top],[z,bot],[x,bot]);}
  const col=[Math.floor(rnd()*256),Math.floor(rnd()*256),Math.floor(rnd()*256),rnd()<0.6?255:Math.floor(rnd()*256)];
  kit.call(a,pts,col);fast.call(b,pts,col);assert.strictEqual(Buffer.compare(Buffer.from(a.d),Buffer.from(b.d)),0,'case '+t);}}
// 2. the HUD frames with the kept RPM bar against drawing every quad (the band cache switched off), rpm at random
{const {settings}=require(root+'/policy'),HUD=require(root+'/hud-compose'),BC=require(root+'/band-cache').BandCache.prototype,fill=BC.fill;
 const run=(cached,diesel)=>{BC.fill=cached?fill:()=>false;let seed=11;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const st={config:settings(Object.assign({appEnabled:true,allHudOutput:'redline'},diesel?{engineProfile:'diesel'}:{})),mode:'SPORT',rpm:800,gear:'D3',renderRpm:true,aux:{oil:92,boost:0.6,outside:6,torque:240},renderCache:HUD.createCache()},h=[];
  for(let i=0;i<700;i++){const p=rnd();st.rpm=p<0.1?rnd()*9000:p<0.2?Math.max(0,st.rpm-rnd()*3000):Math.max(0,Math.min(9000,st.rpm+(rnd()-0.4)*180));h.push(crypto.createHash('sha1').update(Buffer.from(HUD.draw(st).d)).digest('hex'));}return h;};
 for(const diesel of [false,true]){const a=run(false,diesel),b=run(true,diesel);assert.deepStrictEqual(b,a,(diesel?'diesel':'petrol')+': the same frames');}
 BC.fill=fill;
 // its memory: the bar's rows only, a picture every 2000 rpm and the running one
 let inst=null;BC.fill=function(...x){inst=this;return fill.apply(this,x);};const st={config:settings({appEnabled:true,allHudOutput:'redline'}),mode:'SPORT',rpm:0,gear:'D3',renderRpm:true,aux:{},renderCache:HUD.createCache()};
 for(let r=0;r<=8000;r+=37){st.rpm=r;HUD.draw(st);}BC.fill=fill;let bytes=inst.cur.d.length;inst.checks.forEach(v=>bytes+=v.length);assert(inst&&bytes<600*1024,'under 600 KB: '+bytes);}
// 3. the tuned settings once per settings object
{const src=require('fs').readFileSync(root+'/hud-compose.js','utf8');assert(/const was=TUNED\.get\(cfg\);if\(was\)return was;/.test(src));}
console.log('PASS: the HUD drawn faster with the same pixels: the convex fill, the kept RPM bar, the tuned settings once');
