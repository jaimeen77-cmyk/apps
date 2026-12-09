'use strict';
// 1.5.100: the controller compares and copies only the regions the retained scene repainted (not the whole frame);
// what the renderer shows is still the scene's surface after every frame sent, a frame held back by the upload
// budget included (its regions go with the next one).
const assert=require('assert'),path=require('path'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),{settings}=require(root+'/policy');
const HUD=require(root+'/hud-compose'),CLUSTER=require(root+'/draw'),{Controller}=require(root+'/controller');
const CC=require(root+'/component-canvas');
for(const design of ['own','rl-standard','rl-arc','rl-digital']){
 const screens={};let sent=0;
 class Client extends EventEmitter{constructor(){super();this.ready=true;this.targets='hud:800x480';this.n=0;}
  image(o){const id=++this.n;screens[id]={w:o.iw,h:o.ih,d:Buffer.alloc(o.iw*o.ih*4)};return id;}
  pixels(ref,rects,px){sent++;const s=screens[ref];if(!rects){px.copy(s.d);return;}let o=0;for(const r of rects)for(let y=r.y;y<r.y+r.h;y++){px.copy(s.d,(y*s.w+r.x)*4,o,o+r.w*4);o+=r.w*4;}}
  showWhenSent(){}set(){}drop(){}close(){}}
 const c=new Client(),out=new Controller(c,CLUSTER,HUD,{liveLayout:true});out.gear='D3';
 out.aux={boost:0.4,oil:92,outside:15,gforce:0.2};
 const config=settings({displayTarget:'hud',displayMode:'all',hudDesign:design,allHudOutput:'redline',sportHudOutput:'redline'});
 const allow=out.upload.allow.bind(out.upload);let held=0,checked=0;
 for(let i=0;i<300;i++){const t=1000+i*50;
  out.policy.modeSample(1,t-1000);out.policy.rpmSample(Math.round(2500+2000*Math.sin(i/6)),t);out.gear=i%40<20?'D3':'D4';
  // every 7th frame refused by the budget: its regions must go with the next
  out.upload.allow=i%7===3?(()=>{held++;return false;}):allow;
  const before=sent;out.tick(t,config);
  if(sent>before&&out.renderCache&&out.renderCache.surface){const s=screens[out.ref],f=out.renderCache.surface.d;
   assert.strictEqual(Buffer.compare(s.d,Buffer.from(f.buffer,f.byteOffset,f.length)),0,design+': the screen is the surface at frame '+i);
   assert.strictEqual(Buffer.compare(out.previous,s.d),0,design+': the snapshot is what was sent at frame '+i);checked++;}
 }
 assert(held>10&&checked>50,design+' held '+held+' checked '+checked);
}
// dirtyRects within regions: the same rectangles as the whole-frame comparison for a change inside them
{const w=800,h=480,a=Buffer.alloc(w*h*4),b=Buffer.alloc(w*h*4);for(let y=100;y<140;y++)for(let x=300;x<360;x++)b.writeUInt32LE(0xff00ff00,(y*w+x)*4);
 const all=CC.dirtyRects(a,b,w,h),inside=CC.dirtyRects(a,b,w,h,{within:[{x:280,y:90,w:120,h:70}]});
 assert.deepStrictEqual(inside.rects,all.rects);assert.strictEqual(Buffer.compare(inside.pixels,all.pixels),0);
 assert.deepStrictEqual(CC.dirtyRects(a,b,w,h,{within:[{x:0,y:0,w:50,h:50}]}).rects,[],'outside the regions: not looked at');}
console.log('PASS: only the repainted regions compared and copied; the screen stays the surface, held frames included');
