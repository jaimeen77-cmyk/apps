'use strict';
// 1.4.1: the HUD traffic light (the front camera's colour through redline-lead 0.10.0, the green light alert, a listed
// light ahead from the public list), its place under the headway, the turn signals centred, and the HUD giving the
// stock ACC its place.
const assert=require('assert'),path=require('path');
const L=require('../../native/redline-lead/redline-lead.js'),{TrafficLight,colourOf,SETTLE_MS,HOLD_MS}=require('../../apps/cluster_redline/traffic-light');
const {TrafficLights,load}=require('../../apps/cluster_redline/traffic-lights'),D=require('../../apps/cluster_redline/display-config'),{settings}=require('../../apps/cluster_redline/policy');
// the helper: subscribed, decoded
assert(L.SPECS.includes('0xd536:1:1:1:0x8001'),'the camera traffic light subscribed');
assert.deepStrictEqual(L.decodeLight(Buffer.from([3,40,2,5,1,0,15,2,7])),{id:3,x:40,y:2,z:5,status:1,arrow:0,dir:15,color:2,q:7});
assert.strictEqual(L.decodeLight(Buffer.from([1,2])),null);
assert.strictEqual(colourOf({id:63,color:15}),null);assert.strictEqual(colourOf({id:3,color:0}),'red');assert.strictEqual(colourOf({id:3,color:2}),'green');assert.strictEqual(colourOf({id:3,color:3}),'yellow');assert.strictEqual(colourOf({id:3,color:1}),null);
// a colour settles before it shows, and is held
{const t=new TrafficLight();let now=0;const feed=(c,ms)=>{for(let e=now+ms;now<e;now+=70)t.sample(now,{id:3,color:c});};
 feed(0,200);assert.strictEqual(t.colour(now),null,'not yet settled');feed(0,300);assert.strictEqual(t.colour(now),'red');
 feed(3,150);assert.strictEqual(t.colour(now),'red','a yellow for a moment is not taken');
 feed(0,140);t.sample(now,{id:63,color:15});assert.strictEqual(t.colour(now+HOLD_MS-100),'red','held through a moment of none');assert.strictEqual(t.colour(now+HOLD_MS+100),null,'then gone');
 void SETTLE_MS;}
// the green light alert: standing at red, green, not moving off
{const t=new TrafficLight();let now=0;const step=(c,v,ms)=>{for(let e=now+ms;now<e;now+=70){if(c!==null)t.sample(now,{id:3,color:c});t.tick(now,v);}};
 step(0,0,3000);assert(!t.view(now).go);step(2,0,700);assert(!t.view(now).go,'not at once');step(2,0,800);assert(t.view(now).go,'Go once it has been green a second');
 step(2,8,200);assert(!t.view(now).go,'moving off ends it');
 const u=new TrafficLight();now=0;const s2=(c,v,ms)=>{for(let e=now+ms;now<e;now+=70){u.sample(now,{id:3,color:c});u.tick(now,v);}};s2(0,0,800);s2(2,0,2500);assert(!u.view(now).go,'a moment at red is no wait');
 const w=new TrafficLight();now=0;const s3=(c,v,ms)=>{for(let e=now+ms;now<e;now+=70){w.sample(now,{id:3,color:c});w.tick(now,v);}};s3(0,30,3000);s3(2,0,2500);assert(!w.view(now).go,'driving through red is no stop');}
// the helper message: one sample per camera instant
{const t=new TrafficLight();for(let i=0;i<10;i++)t.fromHelper({light:{at:1000,data:{id:3,color:0}}},i*70);assert.strictEqual(t.seen,1);}
// the public list: a light ahead along the way, not one behind or to the side
{const t=load();assert(t.n>10000,'the list loads: '+t.n);const i=0,lat=t.lat[i],lon=t.lon[i],dl=m=>m/110540;
 const tl=new TrafficLights();tl.position({lat:lat-dl(400),lon,at:1},0);tl.position({lat:lat-dl(200),lon,at:2},1000);const a=tl.tick(1000,50);assert(a&&Math.abs(a.m-200)<25,'200 m ahead: '+JSON.stringify(a));
 const b=new TrafficLights();b.position({lat:lat+dl(400),lon,at:1},0);b.position({lat:lat+dl(380),lon,at:2},1000);const r=b.tick(1000,50);assert(!r||r.m>0,'going away from it: not that one');}
// its place, the turn signals centred beside it, the stock ACC's place
{const c=settings({});const lr=D.lightRect(c),hw=D.headwayRect(c);assert.deepStrictEqual([lr.x,lr.w],[hw.x,hw.w],'as wide as the headway, under it');assert(lr.y>=hw.y+hw.h);
 const L1=D.turnRect(c,'left'),R1=D.turnRect(c,'right');assert.strictEqual(Math.round((L1.x+L1.w/2+R1.x+R1.w/2)/2),400,'centred');assert(L1.x+L1.w<=hw.x&&R1.x>=hw.x+hw.w,'beside the headway, not over it');
 ['left','right'].forEach(s=>{const b=D.blindRect(c,s);assert(b.x+b.w<=lr.x||b.x>=lr.x+lr.w,'the blind spot sign beside the light');});
 assert(!D.overlaps(D.headwayRect(c),D.ACC_AREA),'1.6.107: the stock ACC is left of the headway');
 assert(!D.overlaps(lr,D.ACC_AREA),'the light is not');
 // (1.4.8) the area set by the user: the measured one by default (1.6.107), from the middle once set, moved with its Position / size
 assert.deepStrictEqual(D.accRect(c),D.ACC_AREA,'the measured place by default');assert.deepStrictEqual(D.accRect(settings({hudAccOffsetX:0,hudAccOffsetY:0})),{x:344,y:170,w:112,h:130},'one set before stays');assert(D.overlaps(D.headwayRect(settings({hudHeadwayOffsetX:-100})),D.accRect(c)));
 {const m=settings({hudAccOffsetX:200});assert(!D.overlaps(D.headwayRect(m),D.accRect(m)),'moved off: the headway keeps showing');const big=settings({hudAccScale:150});assert(D.accRect(big).w===168);}
 // (1.4.8, the user's bug) the ACC no longer pauses HUD · hide Waze (with it on, the Waze hiding seemed not to work)
 assert(!/accHud/.test(require('fs').readFileSync(path.join(__dirname,'../../apps/cluster_redline/outputs.js'),'utf8')),'the Waze hiding as set, ACC or not');
 assert(/const accOver = \(r, self, noAlert\) => !!r && \(self !== 'Danger' && underAcc\(r\)/.test(require('fs').readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')),'the worker hides by the user\'s area');assert(!D.overlaps(D.headwayRect(settings({hudHeadwayOffsetX:300})),D.ACC_AREA),'a headway moved away keeps showing');
 assert.strictEqual(c.hudTrafficLight,'on');assert.strictEqual(c.hudLightGo,'on');assert.strictEqual(c.hudYieldAcc,'on');}
if(process.argv[2]){
 const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),draw=require(path.join(dir,'light-draw')),{Canvas}=require(path.join(dir,'kit/canvas'));
 const lit=cv=>{let n=0;for(let i=0;i<cv.d.length;i+=4)if(cv.d[i+3]>200&&cv.d[i]>200&&cv.d[i+1]<80)n++;return n;};
 assert(lit(draw.drawSized({colour:'red'},112,66))>100,'the red lamp lit');assert.strictEqual(lit(draw.drawSized({colour:'green'},112,66)),0);
 assert.notStrictEqual(draw.key({colour:'red'}),draw.key({colour:'green'}));assert.strictEqual(draw.key({colour:null,m:181}),draw.key({colour:null,m:184}),'the distance to 10 m');
 // the overlay: hidden while off, a sample while placed
 const {LightOverlay}=require(path.join(dir,'light-overlay'));const calls=[];const client={image:o=>{calls.push(['image',o]);return 1;},pixels:()=>calls.push(['pixels']),set:(r,o)=>calls.push(['set',o]),drop:()=>{}};
 // (1.4.2) what it draws is the traffic light (1.4.1 drew the 0-100 screen in its place)
 {let px=null;const c2={image:()=>1,pixels:(r,x,b)=>{px=b;},set(){},drop(){}};const o2=new LightOverlay(c2);o2.tick({colour:'red'},settings({}),false);const r=D.lightRect(settings({}));
  let red=0,cyan=0;for(let i=0;i<px.length;i+=4){if(px[i+3]>200&&px[i]>200&&px[i+1]<80&&px[i+2]<80)red++;if(px[i+3]>200&&px[i]<80&&px[i+1]>200&&px[i+2]>200)cyan++;}
  assert(red>100,'the red lamp: '+red);assert.strictEqual(cyan,0,'no 0-100 picture (its cyan)');assert.strictEqual(px.length,r.w*r.h*4);
  const src=require('fs').readFileSync(path.join(dir,'light-overlay.js'),'utf8');assert(!/launch/.test(src.replace(/\/\/.*$/gm,'')),'light-overlay.js does not load the 0-100 picture');}
 const o=new LightOverlay(client);assert(!o.tick(null,settings({}),false));assert(o.tick(null,settings({hudTrafficLight:'off'}),true),'the Position / size sample');assert(!o.tick({colour:'red'},settings({hudTrafficLight:'off'}),false),'off: nothing');
 // the settings: HUD lamps → Traffic light
 const {SettingsPage}=require(path.join(dir,'settings-ui')),spec=require(path.join(dir,'kit/app-spec.json'));const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});
 const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'test');p.selectTab(0);
 p.open='light';const cv=new Canvas(1600,520);p.draw(cv,'',{});const tg=cv.targets.find(t=>t.id==='lightgo-off');(tg.run||tg.act)();assert.strictEqual(v.hudLightGo,'off');
 // (1.4.8) HUD display setting: the last row; (1.7.86) the stock ACC's area in Car settings, a button goes there
 p.open=null;p.selectTab(1);assert.strictEqual(p.keys()[p.keys().length-1],'hudYieldAcc','the last row');p.focus=p.keys().indexOf('hudYieldAcc');p.activate();assert.strictEqual(p.open,'accHud');{const press=id=>{const cv2=new Canvas(1600,520);p.draw(cv2,'',{});const t=cv2.targets.find(t=>t.id===id);assert(t,id);(t.run||t.act)();};press('accHud-off');assert.strictEqual(v.hudYieldAcc,'off');press('go-carAcc');assert.strictEqual(p.keys()[p.focus],'carAcc');}
 p.open=null;p.carGo('cgHud','carAcc');p.activate();assert.strictEqual(p.open,'layout');assert(/^hud:Acc@/.test(v.layoutPreview));p.adjust(1,1);assert.strictEqual(v.hudAccOffsetY,D.defaults.hudAccOffsetY+10);p.back();assert.strictEqual(p.open,null);
 p.open=null;p.selectTab(0);
 p.open=null;p.openLayout('features','Light');assert(/^hud:Light@/.test(v.layoutPreview));p.adjust(1,1);assert.strictEqual(v.hudLightOffsetY,10);
}
console.log('PASS: traffic light: helper 0xd536 decoded, colour settled and held, green light alert, the public list ahead, under the headway, turn signals centred, the stock ACC given its place');
