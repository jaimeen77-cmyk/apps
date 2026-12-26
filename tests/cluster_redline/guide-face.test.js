'use strict';
// 1.6.44: the cluster layout Route & standstill (guide-face.js): which page shows when, the shifts it lists, its four
// places (moved and sized whatever the page), what repaints it, what it subscribes, its preview pages, and the worker.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),G=require(root+'/guide-face'),RL=require(root+'/redline-hud'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
const {demand}=require(root+'/data-demand'),K=require(root+'/render-state'),DRAW=require(root+'/draw'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');
const nav=(d,o)=>Object.assign({visible:true,maneuverVisible:true,maneuver:'RIGHT',distanceText:d,description:'Main Street'},o);
const lead={gap:3.6,headway:null,level:'ok'};
// driving: the guidance, else the shifts
{const g=new G.GuideFace(),t=(at,o)=>g.tick(at,Object.assign({speed:50,gear:'D3',rpm:2000,nav:null,light:null,lead:null,going:false},o));
 assert.strictEqual(t(0).page,'log');let v=t(100,{nav:nav('400 m'),lead:{gap:30,headway:1.84,level:'amber'}});
 assert.strictEqual(v.page,'guide');assert.deepStrictEqual([v.nav.num,v.nav.unit,v.nav.frac,v.nav.near],['400','m',1,false]);assert.deepStrictEqual(v.lead,{text:'1.8s',level:'amber'});
 v=t(200,{nav:nav('100 m')});assert.deepStrictEqual([v.nav.frac,v.nav.near],[0.25,true],'a quarter of the way left; near from 100 m');
 v=t(300,{nav:nav('600 m',{maneuver:'LEFT'})});assert.strictEqual(v.nav.frac,1,'the next turn starts full');
 v=t(400,{nav:nav('1.2 km',{maneuver:'LEFT'})});assert.deepStrictEqual([v.nav.num,v.nav.unit,v.nav.frac],['1.2','km',1]);
 assert.strictEqual(t(500,{nav:nav('50 m',{maneuverVisible:false})}).page,'log','guidance without a turn: the shifts');}
// the shifts: the highest rpm before an upshift; a downshift and P are not one
{const g=new G.GuideFace();let at=0;const run=(gear,rpm)=>g.tick(at+=100,{speed:60,gear,rpm});
 run('S2',5200);run('S2',6480);let v=run('S3',5000);assert.deepStrictEqual(v.rows,[{from:2,to:3,rpm:6480}]);
 run('S2',5600);assert.strictEqual(run('S2',5600).rows.length,1,'a downshift is not listed');
 run('P',800);run('D1',900);assert.strictEqual(run('D1',900).rows.length,1,'P to D1 is not a shift');
 for(let i=0;i<20;i++)run('D1',2000);run('D2',1500);run('D3',1400);v=run('D4',1300);assert.strictEqual(v.rows.length,3,'the last three');assert.deepStrictEqual([v.rows[0].from,v.rows[0].to],[3,4]);assert.strictEqual(v.best,6480,'the highest of the drive stays');
 g.reset();assert.strictEqual(g.tick(9e5,{speed:50,gear:'D4',rpm:1500}).rows.length,3,'the layout off and on: the shifts kept');}
// standing: from 0.8 s under 1 km/h to 3 km/h; a speed that stops coming at rest; guidance or not
{const g=new G.GuideFace(),t=(at,speed,o)=>g.tick(at,Object.assign({speed,gear:'D1',rpm:800,nav:nav('300 m'),light:null,lead,going:false},o));
 assert.strictEqual(t(0,null).page,'guide','speed not known yet: driving');assert.strictEqual(t(1000,0).page,'guide');assert.strictEqual(t(1700,0).page,'guide');
 let v=t(1800,0);assert.deepStrictEqual([v.page,v.time,v.wait],['stop','0:00','lead']);assert.deepStrictEqual(v.lead,{text:'4 m',level:'ok'});
 v=t(43000,null,{light:{colour:'red',go:false}});assert.deepStrictEqual([v.page,v.time,v.light,v.wait],['stop','0:42','red','light'],'no speed at rest: still standing');
 assert.strictEqual(t(43100,2).page,'stop','rolling a little');
 // the car ahead creeping on at red is no reason to go; at green or with no light seen it is
 assert.strictEqual(t(43200,0,{going:true,light:{colour:'red'}}).page,'stop');
 v=t(43300,0,{going:true});assert.deepStrictEqual([v.page,v.why,v.light],['go','lead',null]);
 v=t(43400,0,{light:{colour:null,go:true}});assert.deepStrictEqual([v.page,v.why,v.light,v.lead.level],['go','light','green','go']);
 assert.strictEqual(t(43500,0,{gear:'P',going:true}).page,'stop','in P nothing says go');assert.strictEqual(t(43500,0,{gear:'P'}).wait,null);
 assert.strictEqual(t(43600,0,{depart:false}).wait,null,'the moving-off alert off: not promised');
 assert.strictEqual(t(43700,3).page,'guide','driving off');assert.strictEqual(t(43800,0).page,'guide','a new stop counts anew');}
// the layout: cluster only, off by default, four places
const cfg=o=>settings(Object.assign({appEnabled:true,displayMode:'all',allClusterOutput:'redline',clusterDesign:'rl-guide'},o));
assert(RL.stylesFor('cluster').includes('guide')&&!RL.stylesFor('hud').includes('guide'));assert.strictEqual(settings({hudDesign:'rl-guide'}).hudDesign,'own');assert.strictEqual(settings({}).clusterDesign,'own');assert.strictEqual(cfg().clusterDesign,'rl-guide');
assert.deepStrictEqual(D.partsFor('cluster',cfg()).map(p=>p.key),['RpmGauge','RlPic','RlBig','RlAhead','RlBottom']);
const state=(guide,o,c)=>Object.assign({config:c||cfg(),mode:'SPORT',rpm:2000,gear:'D3',renderRpm:true,aux:{guide}},o),face={x:0,y:0,w:1088,h:480};
const rects=(page,c)=>RL.placed(state(G.sample(page),{},c),RL.rect(c||cfg(),face,'cluster'),'cluster',face).map(e=>[e.id,e.r]);
G.PAGES.forEach(p=>assert.deepStrictEqual(rects(p),rects('guide'),'the places are the same on every page: '+p));
{const base=new Map(rects('stop')),moved=new Map(rects('stop',cfg({clusterRlPicOffsetX:-10,clusterRlBigWidthScale:80,clusterRlBigHeightScale:80})));
 assert(moved.get('pic').x<base.get('pic').x&&moved.get('pic').w===base.get('pic').w);assert(moved.get('big').w<base.get('big').w);assert.deepStrictEqual(moved.get('ahead'),base.get('ahead'));
 assert(!rects('go',cfg({clusterRlAheadHidden:true})).some(r=>r[0]==='ahead'),'hidden');}
// every page draws, inside its places; the go page has the green edge
G.PAGES.forEach(p=>{const im=DRAW.draw(state(G.sample(p)));assert.strictEqual(im.w,1088);const px=(x,y)=>Array.from(im.d.slice((y*1088+x)*4,(y*1088+x)*4+4));assert.deepStrictEqual(px(2,240),p==='go'?[61,220,106,255]:[0,0,0,0],p);
 const pic=rects(p)[0][1];let n=0;for(let y=pic.y;y<pic.y+pic.h;y++)for(let x=pic.x;x<pic.x+pic.w;x++)if(im.d[(y*1088+x)*4+3])n++;assert(n>500,'the picture is drawn: '+p+' '+n);});
// the retained drawing equals a fresh one through every change of page (the edge gone again after go)
{const cache=DRAW.createCache();['guide','log','stop','go','stop','go','guide'].forEach(p=>{const s=state(G.sample(p)),a=DRAW.draw(Object.assign({renderCache:cache},s)),b=DRAW.draw(s);assert(Buffer.from(a.d).equals(Buffer.from(b.d)),'retained = fresh: '+p);});}
// repaints: standing, the revs and the auxiliary values change nothing; driving, only in the steps drawn
{const k=(p,o)=>K.key(state(G.sample(p),o),'cluster');assert.strictEqual(k('stop',{rpm:700}),k('stop',{rpm:3000}));assert.strictEqual(k('go',{rpm:700}),k('go',{rpm:900}));assert.notStrictEqual(k('guide',{rpm:2000}),k('guide',{rpm:3000}));assert.strictEqual(k('guide',{rpm:2000}),k('guide',{rpm:2004}));assert.notStrictEqual(k('stop'),k('go'));
 const e=(p,o)=>RL.keys(state(G.sample(p),o),'cluster');['pic','big','ahead'].forEach(id=>assert.strictEqual(e('guide',{rpm:2000})(id),e('guide',{rpm:5000})(id),id+' does not follow the revs'));assert.notStrictEqual(e('guide',{rpm:2000})('bottom'),e('guide',{rpm:5000})('bottom'));}
// (the user) the arrow is the HUD's Direction picture: the same style and colours, the settings' sample too
{const px=(o,t)=>{const g=G.sample('guide');Object.assign(g.nav,t);const im=DRAW.draw(state(g,{},cfg(o))),r=rects('guide')[0][1],out=[];for(let y=r.y;y<r.y+r.h;y++)out.push(im.d.slice((y*1088+r.x)*4,(y*1088+r.x+r.w)*4));return Buffer.concat(out.map(x=>Buffer.from(x))).toString('base64');};
 const seen=new Set();[{},{navArrowStyle:'drawn'},{navArrowStyle:'glow'},{navColor:'orange'},{navColor:'lime'}].forEach(o=>seen.add(px(o)));assert.strictEqual(seen.size,5,'style and colour followed');
 const turns=[{maneuver:'RIGHT'},{maneuver:'KEEP_LEFT'},{maneuver:'SLIGHT_RIGHT',branchType:'FORK_RIGHT'},{maneuver:'SLIGHT_RIGHT',branchType:'HIGHWAY_OUT_RIGHT'},{maneuver:'ROUNDABOUT',exitNumber:2},{maneuver:'ROUNDABOUT',exitNumber:3}];
 ['icon','drawn','glow'].forEach(s=>assert.strictEqual(new Set(turns.map(t=>px({navArrowStyle:s},t))).size,turns.length,s+': junctions, highways and roundabouts have their own pictures'));
 const e=o=>RL.keys(state(G.sample('guide'),{},cfg(o)),'cluster')('pic');assert.notStrictEqual(e({}),e({navColor:'orange'}));assert.notStrictEqual(e({}),e({navArrowStyle:'glow'}));}
// signals: the speed, the revs, the gear and the guidance whatever the HUD's navigation and headway are set to
{const off={hudCutin:'off',hudVru:'off',hudNavigationEnabled:false,navDisplayMode:'stock',hudHeadway:'off',hudCarAlerts:'off',hudTrafficLight:'off'},d=demand(cfg(off),'SPORT'),SPEED='de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2';
 assert(d.guide&&d.fields.has(SPEED)&&d.rpm&&d.gear&&d.turns);assert(d.fields.has('de.bmw.infotainment.navigation.guiding.GuidanceEventList'));assert.strictEqual(D.visibleMetrics(cfg(),'cluster').length,0,'no auxiliary values read for it');
 const n=demand(cfg(Object.assign({clusterDesign:'rl-standard'},off)),'SPORT');assert(!n.guide&&!n.turns&&!n.fields.has(SPEED),'another layout: as before');assert(!demand(cfg(Object.assign({appEnabled:false},off)),'SPORT').guide);}
// the settings: the page buttons, and the page in the preview marker
{const values={};spec.settings.forEach(s=>values[s.key]=s.default);Object.assign(values,{clusterDesign:'rl-guide',clusterMenu:'on'});const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'1.6.44');
 page.openLayout('cluster');assert.strictEqual(page.open,'layout');let pv=D.layoutPreview(settings(values));assert.deepStrictEqual([pv.display,pv.page],['cluster','guide'],'shown at once, nothing selected');
 page.setGuidePage('stop');page.selectLayoutPart(2,true);pv=D.layoutPreview(settings(values));assert.deepStrictEqual([pv.part,pv.page],['RlBig','stop']);
 page.adjust(0,1);pv=D.layoutPreview(settings(values));assert.strictEqual(pv.page,'stop','kept while moving');assert(values.clusterRlBigOffsetX>0);
 const {Canvas}=require(root+'/kit/canvas'),cv=new Canvas(1600,520);page.draw(cv);assert(page.layoutActions.length>10);
 page.leave();assert.strictEqual(values.layoutPreview,'');}
// the worker: the pages from the car's speed, revs, guidance state, the light and the car ahead
(async()=>{
 const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8'),SPEED='de.bmw.infotainment.vehicle.Vehicle2',config=cfg({hudTrafficLight:'off',hudHeadway:'off',hudLaneLines:'off'}),out=[];let time=0,timer=null,light=null,gap=null,leadOn=null;const feeds={},lightHud=[];
 class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){}set(){}drop(){}close(){}}
 const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})},real=require('../../apps/cluster_redline/guide-face');
 const box={module:{exports:{}},require:n=>{
  if(n==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){}};
  if(n==='path')return path;if(n==='./cluster_render_client')return {ClusterRender:FakeClient};if(n==='./draw')return painter;if(n==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true});
  if(n==='./guide-face')return Object.assign({},real,{GuideFace:class extends real.GuideFace{tick(at,i){const v=super.tick(at,i);out.push(v);return v;}}});
  if(n==='./traffic-light')return {TrafficLight:class{constructor(){this.shown=null;this.redSince=null;}reset(){}fromHelper(){}tick(){}view(){return light;}status(){return {};}}};
  if(n==='./light-overlay')return {LightOverlay:class{tick(v){lightHud.push(v);}close(){}status(){return {};}}};
  if(n==='./lead-vehicle')return Object.assign({},require('../../apps/cluster_redline/lead-vehicle'),{LeadVehicle:class{sampleSpeed(){}sync(v){leadOn=v;}read(){return gap===null?null:{gap,headway:null,closing:null,level:'ok'};}frontGap(){return gap;}status(){return {};}close(){}}});
  return require('../../apps/cluster_redline/'+n.slice(2));},process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
 vm.runInNewContext(src,box,{filename:'worker.js'});
 const worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(){},info(){}},signals:{hasNative:()=>true,loadConfig:i=>{if(i===SPEED)return {fields:{statusCarSpeed2:{getter:{id:7},notifier:{id:32775}}}};throw new Error('absent');},watch:(i,x,h)=>{feeds[i]=h;return Promise.resolve({available:false,shutdown(){}});}}});
 const run=async(from,to,kmh)=>{for(let at=from;at<=to;at+=100){time=at;if(feeds[SPEED])feeds[SPEED].statusCarSpeed2({speedVehicleCentreOfGravity:kmh*64});const fn=timer;timer=null;fn();for(let i=0;i<5;i++)await Promise.resolve();}return out[out.length-1];};
 gap=4;let v=await run(500,1500,40);assert.strictEqual(v.page,'log');assert.strictEqual(leadOn,true,'the car ahead read with the HUD headway off');
 light={colour:'red',go:false,left:false};v=await run(1600,6000,0);assert.deepStrictEqual([v.page,v.light],['stop','red']);assert(v.lead&&/ m$/.test(v.lead.text));
 light={colour:'green',go:true,left:false};v=await run(6100,6400,0);assert.deepStrictEqual([v.page,v.why],['go','light']);
 light=null;v=await run(6500,6800,0);assert.strictEqual(v.page,'stop');gap=9;v=await run(6900,7600,0);assert.deepStrictEqual([v.page,v.why],['go','lead'],'the car ahead moved off');
 v=await run(7700,8200,20);assert.strictEqual(v.page,'log');
 assert(lightHud.length&&lightHud.every(x=>x===null),'the HUD traffic light stays off');
 worker.stop();
 console.log('PASS: Route & standstill: pages, shifts, places, repaints, signals, settings and the worker');
})().catch(e=>{console.error(e);process.exitCode=1;});
