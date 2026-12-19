'use strict';
// app 1.6.23 (the user: "since the cluster's Music, another layout chosen shows a little of the music screen behind"):
// the music screen is a canvas of its own, not the retained scene's surface, and the next layout compared only the
// regions its scene repainted, so the parts it had not changed since it was last shown kept the music's pixels on the
// display. After a frame from another canvas the whole frame is compared.
const assert=require('assert'),path=require('path'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),{settings}=require(root+'/policy');
const HUD=require(root+'/hud-compose'),CLUSTER=require(root+'/draw'),{Controller}=require(root+'/controller'),MD=require(root+'/music-draw');
const screens={};
class Client extends EventEmitter{constructor(){super();this.ready=true;this.targets='map:1088x480,hud:800x480';this.n=0;}
 image(o){const id=++this.n;screens[id]={w:o.iw,h:o.ih,d:Buffer.alloc(o.iw*o.ih*4)};return id;}
 pixels(ref,rects,px){const s=screens[ref];if(!rects){px.copy(s.d);return;}let o=0;for(const r of rects)for(let y=r.y;y<r.y+r.h;y++){px.copy(s.d,(y*s.w+r.x)*4,o,o+r.w*4);o+=r.w*4;}}
 showWhenSent(){}set(){}drop(){}close(){}}
for(const design of ['own','rl-standard']){
 const c=new Client(),out=new Controller(c,CLUSTER,HUD,{liveLayout:true});out.gear='D3';out.aux={boost:0.4,oil:92};
 const cfg=d=>settings({displayTarget:'map',displayMode:'all',clusterDesign:d,allClusterOutput:'redline',sportClusterOutput:'redline'});
 let t=1000;const run=(d,n)=>{for(let i=0;i<n;i++){t+=50;out.policy.modeSample(1,t-1000);out.policy.rpmSample(2500+i*10,t);out.aux.music=d==='rl-music'?MD.sample():null;out.tick(t,cfg(d));}};
 run(design,20);run('rl-music',200);
 const s=screens[out.ref];assert(s,'a layer');run(design,200);
 const f=out.renderCache&&out.renderCache.surface;assert(f,design+': the retained scene drew');
 assert.strictEqual(Buffer.compare(s.d,Buffer.from(f.d.buffer,f.d.byteOffset,f.d.length)),0,design+': after the music screen the display is the layout, nothing of the music left');
}
console.log('PASS: from the cluster\'s Music to another layout: the whole frame compared, nothing of the music left');
