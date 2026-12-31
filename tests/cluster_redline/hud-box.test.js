'use strict';
// 1.7.77 (a cafe report: with many features on, everything shows on the HUD but the guidance; its report.txt: renderer_refused):
// the HUD picture refused for the renderer's memory is asked for again only as large as what is drawn, and shows the same.
const assert=require('assert'),path=require('path'),{EventEmitter}=require('events');
const stage=process.argv[2];if(!stage){console.log('hud box: needs a build');process.exit(0);}
const js=path.join(stage,'source/javascript'),{Controller}=require(js+'/controller'),HUD=require(js+'/hud-compose'),{settings}=require(js+'/policy'),BOX=require(js+'/hud-box');
const FULL="the service's pixel memory is full",W=800,H=480;
class Client extends EventEmitter{constructor(){super();this.ready=true;this.targets='map:1088x480,hud:800x480';this.next=0;this.live=new Map();this.made=[];this.most=0;}
 image(o){const ref=++this.next;this.live.set(ref,{o:Object.assign({},o),px:null});this.made.push(ref);this.most=Math.max(this.most,this.live.size);return ref;}
 pixels(ref,rects,px){const l=this.live.get(ref),{iw,ih}=l.o;if(!rects){assert.strictEqual(px.length,iw*ih*4);l.px=Buffer.from(px);return;}let at=0;
  rects.forEach(r=>{assert(r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=iw&&r.y+r.h<=ih,'inside its picture');for(let y=r.y;y<r.y+r.h;y++){px.copy(l.px,(y*iw+r.x)*4,at,at+r.w*4);at+=r.w*4;}});assert.strictEqual(at,px.length);}
 set(ref,o){Object.assign(this.live.get(ref).o,o);}drop(ref){this.live.delete(ref);}close(){}
 screen(){const out=Buffer.alloc(W*H*4);this.live.forEach(l=>{assert(l.o.w===l.o.iw&&l.o.h===l.o.ih,'one to one');for(let y=0;y<l.o.ih;y++)l.px.copy(out,((l.o.y+y)*W+l.o.x)*4,y*l.o.iw*4,(y+1)*l.o.iw*4);});return out;}}
const nav=(text)=>({visible:true,maneuverVisible:true,kind:'intersection',maneuver:'RIGHT',distanceText:text,description:'Seongnam-daero',provider:'X',destText:'12.4 km',lanes:{visible:true,lanes:[{directions:['LEFT'],other:[],highlighted:false,blocked:false},{directions:['RIGHT'],other:[],highlighted:true,blocked:false}]}});
const clear=b=>{for(let i=0;i<b.length;i+=4)if(!b[i+3])b[i]=b[i+1]=b[i+2]=0;return b;};
function run(extra,face){
 const client=new Client(),c=new Controller(client,HUD,HUD),cfg=settings(Object.assign({appEnabled:true,hudNavigationEnabled:true,navDisplayMode:'all'},extra));
 Object.assign(cfg,{displayTarget:'hud',displayMode:'all'});let at=1000,last;c.renderRpm=face;c.requiresRpm=face;
 const tick=(rpm,n)=>{at+=1000;c.policy.modeSample(1,at);c.policy.rpmSample(rpm,at);c.navigation=n;return last=c.tick(at,cfg);};
 const same=(rpm,n,what)=>{tick(rpm,n);tick(rpm,n);assert(last.requested,what);
  assert(clear(client.screen()).equals(clear(Buffer.from(c.previous))),what+': on the HUD what was drawn');};
 return{client,c,tick,same,cfg};
}
[['guidance only',{hudDesign:'rl-none'},false],['readouts only',{hudDesign:'rl-aux',hudAuxConfig:'{"mode":"off","items":[]}',hudNavOffsetX:200,hudNavOffsetY:-70},true],['Ramp',{hudDesign:'rl-ramp'},true],['default design',{hudDesign:'own'},true]].forEach(([name,extra,face])=>{
 const t=run(extra,face);t.same(1500,nav('300 m'),name+' whole');assert.strictEqual(t.client.live.get(t.c.ref).o.iw,W,'the whole picture first, as before');
 t.client.emit('refused','layer',t.c.ref,FULL);assert(!t.tick(1500,nav('300 m')).requested);assert.strictEqual(t.client.live.size,0);t.tick(1500,nav('300 m'));t.tick(1500,nav('300 m'));
 t.same(1500,nav('300 m'),name+' small');const o=t.client.live.get(t.c.ref).o,part=o.iw*o.ih/(W*H);console.log('  '+name+': '+o.iw+'x'+o.ih+', '+Math.round(part*100)+' % of the memory');
 assert(part<(face&&name!=='readouts only'?0.7:0.35),name+' smaller: '+part);
 [[6800,nav('250 m')],[3000,nav('1.2 km')],[5200,Object.assign(nav('80 m'),{maneuver:'LEFT'})],[900,nav('40 m')]].forEach(([r,n],i)=>t.same(r,n,name+' '+i));
 if(face){t.same(2500,null,name+' without guidance');t.same(6900,nav('90 m'),name+' guidance again');}
 assert.strictEqual(t.client.live.size,1,'the one before is given back');
 t.client.emit('ready');assert.strictEqual(t.c.tight,false);t.same(1500,nav('300 m'),name+' new connection');assert.strictEqual(t.client.live.get(t.c.ref).o.iw,W,'a new renderer: the whole one again');
});
// not for memory (too many layers): the size stays
{const t=run({hudDesign:'rl-none'},false);t.tick(900,nav('1 km'));t.client.emit('refused','layer',t.c.ref,'too many layers');t.tick(900,nav('1 km'));t.tick(900,nav('1 km'));t.tick(900,nav('1 km'));assert.strictEqual(t.client.live.get(t.c.ref).o.iw,W);}
// 1.7.78 (the same car's next report.txt: the HUD's picture was there, the parking radar "the service's pixel memory is full"): the
// HUD's picture gives back what it does not draw on as soon as another one is refused for the memory, and that one is asked for soon
{const t=run({hudDesign:'rl-ramp'},true);t.same(1500,nav('300 m'),'whole');const before=t.c.ref;assert(t.c.shrink());assert(!t.c.shrink(),'once');
 t.same(1500,nav('300 m'),'given back');assert(t.c.ref!==before&&t.client.live.size===1);const o=t.client.live.get(t.c.ref).o;assert(o.iw*o.ih<W*H*0.7);assert.strictEqual(t.c.failure,null,'nothing of its own was refused');}
{const {ClusterRender}=require(js+'/cluster_render_client'),{holdable}=require(js+'/overlay-hold'),cr=new ClusterRender('t');let made=0;cr.sock={write(b){if(b[4]===0x4a&&/"op":"layer"/.test(b.toString()))made++;return true;}};cr.connected=cr.ready=true;
 const h=holdable(cr),img=()=>{const r=h.client.image({target:'hud',klass:'overlay',x:0,y:0,w:16,h:16,iw:16,ih:16,visible:true});h.client.pixels(r,null,Buffer.alloc(1024));return r;},a=img(),n=()=>made;h.tick(0);
 cr._event({ev:'error',op:'layer',ref:a,reason:'too many layers'});assert(!h.full(),'not for the memory');h.client.drop(a);
 const b=img();cr._event({ev:'error',op:'layer',ref:b,reason:FULL});assert(h.full());let at=0;[2000,5000,10000].forEach(ms=>{h.tick(at+=ms);cr._event({ev:'error',op:'layer',ref:b,reason:FULL});});
 const was=n();h.tick(at+2000);assert.strictEqual(n(),was,'30 s by now');h.soon();h.tick(at+3999);assert.strictEqual(n(),was);h.tick(at+4000);assert.strictEqual(n(),was+1,'room was made: 2 s');h.tick(at+5000);assert(!h.full(),'taken');
 assert.deepStrictEqual(BOX.held(new Map([[1,{iw:800,ih:480,bpp:4}],[2,{iw:100,ih:100,bpp:4}],[3,{opts:{}}]])),{n:2,mb:3});}
// said in the report
{const R=require(js+'/report'),v={requested:false,reason:'renderer_refused',recovery:{state:'failed',op:'layer',reason:FULL,attempts:3}};
 assert(R.text({symptom:'blank',live:{outputs:{hud:v}},dir:'/nonexistent'},0).includes('"reason":"'+FULL+'"'));}
{const R=require(js+'/report'),st='upload: cap 1 KB/s\nlayer 3 image of cluster-redline on hud, overlay z 12: shown\nlayer 9 video of waze-on-cluster on map, content z 0: shown\n  12 frames\nasset 4 rgba 512x512 of other-app on hud: 3 frames\n';
 const x=R.text({symptom:'blank',live:{pictures:{n:2,mb:3}},dir:'/nonexistent',fs:{readFileSync:()=>st}},0);
 assert(x.includes('pictures: {"n":2,"mb":3}')&&x.includes('count: {"cluster-redline layer":1,"waze-on-cluster layer":1,"other-app asset":1}')&&x.includes('asset 4 rgba 512x512 of other-app')&&!x.includes('layer 3 image'),x);}
assert.strictEqual(BOX.ink(Buffer.alloc(16*16*4),16,{x:0,y:0,w:16,h:16}),null);
console.log('PASS: HUD picture refused for memory comes back as large as what is drawn');
