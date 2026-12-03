'use strict';
// 1.5.11 (the user's car: the app closed as the shared Node memory pool, 1000 MB for every OAP Node app, filled): pictures
// reused instead of made anew: the retained scene's parts across design switches (BC pages), the lane lines', front-car
// gap's, warning's and parking radar's overlays at their update rates. Freed memory is not given back to the system, so a
// new buffer at every switch or update grew the app.
// Usage: node memory-reuse.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
let bytes=0,counting=false;
for(const T of ['Uint8ClampedArray','Uint8Array','Uint32Array','Int32Array']){const O=global[T];global[T]=new Proxy(O,{construct(t,a){if(counting&&typeof a[0]==='number')bytes+=a[0]*O.BYTES_PER_ELEMENT;return Reflect.construct(t,a);}});}
const CL=require(root+'/draw'),HC=require(root+'/hud-compose'),{settings}=require(root+'/policy');
const cc=CL.createCache(),hc=HC.createCache(),pages=['rl-needle','rl-tyres','rl-rings','own','rl-standard','rl-luxury'];
const lap=()=>{for(const d of pages){const cfg=settings({clusterDesign:d,hudDesign:d==='rl-tyres'?'rl-standard':d});for(let f=0;f<4;f++){CL.draw({config:cfg,rpm:1500+f*90,gear:'3',speed:50,aux:{oil:90,boost:0.5},renderCache:cc});HC.draw({config:cfg,rpm:1500+f*90,gear:'3',speed:50,aux:{oil:90},renderCache:hc});}}};
lap();counting=true;bytes=0;lap();lap();counting=false;
assert(bytes<2*1048576,'two more rounds of six BC pages: '+(bytes/1048576).toFixed(1)+' MB allocated (14 MB a round before 1.5.11)');
const st=cc.stats?cc.stats():null;if(st)assert(st.reused>0,'the pool used');
// the overlays' drawings: the same canvas again while the size is the same
{const {draw}=require(root+'/lane-lines'),hold={},v=i=>({left:{c0:-1.7+i*0.01,c1:0.01,c2:0.0005},right:{c0:1.8,c1:0.01,c2:0.0005},levels:[1,1],width:3.5});
 const a=draw(v(1),300,160,hold),b=draw(v(2),300,160,hold);assert.strictEqual(a,b,'lane lines: one canvas');counting=true;bytes=0;for(let i=0;i<50;i++)draw(v(i),300,160,hold);counting=false;assert(bytes<256*1024,'lane lines: '+bytes+' bytes for 50 updates');}
{const {draw,SAMPLE}=require(root+'/headway-overlay'),hold={};const a=draw(SAMPLE,'detail',200,80,hold),b=draw(Object.assign({},SAMPLE,{gap:30}),'detail',200,80,hold);assert.strictEqual(a,b,'front-car gap: one canvas');}
{const P=require(root+'/pdc-draw'),hold={},v={front:[50,60,70,80,90,100,110,120],rear:[40,50,60,70,80,90,100,110],left:[253,253,253,253,253,253],right:[253,253,253,253,253,253],m:40,gear:'R'};
 const a=P.drawSized(v,220,300,hold),b=P.drawSized(Object.assign({},v,{m:45}),220,300,hold);assert.strictEqual(a,b,'parking radar: one canvas');}
console.log('PASS: pictures reused: the retained scene across BC pages (under 2 MB for two rounds), the lane lines, front-car gap and parking radar overlays');
