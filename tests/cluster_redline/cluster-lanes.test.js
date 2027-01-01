'use strict';
// The cluster layout Lane lines (cluster-lanes.js): only in the cluster's list, three looks never bent, the lanes beside
// ours, what repaints it, the car's own display until the camera's lines come, its signals, the settings and the worker.
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),C=require(root+'/cluster-lanes'),LL=require(root+'/lane-lines'),RL=require(root+'/redline-hud'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
const {demand}=require(root+'/data-demand'),K=require(root+'/render-state'),DRAW=require(root+'/draw'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');
const base={};(spec.settings||[]).forEach(s=>{base[s.key]=s.default;});
const cfg=o=>settings(Object.assign({},base,{appEnabled:true,displayMode:'all',allClusterOutput:'redline',clusterDesign:'rl-lanes'},o));
const state=(lanes,o,c)=>Object.assign({config:c||cfg(),rpm:2000,gear:'D4',mode:'SPORT',torqueNm:null,renderRpm:true,aux:{speedNow:72,lanes}},o);
const now=(o)=>Object.assign(C.sample(true),{sample:undefined,id:'a'},o);
// the cluster's list only; the settings kept or put right
assert(RL.stylesFor('cluster',cfg()).includes('lanes'));assert(!RL.stylesFor('hud',cfg()).includes('lanes'));
assert.strictEqual(cfg().clusterDesign,'rl-lanes');assert.notStrictEqual(cfg({hudDesign:'rl-lanes'}).hudDesign,'rl-lanes','not a HUD layout');
assert.deepStrictEqual([cfg().clusterLaneLook,cfg().clusterLaneSides],['plus','on']);assert.strictEqual(cfg({clusterLaneLook:'8bit'}).clusterLaneLook,'8bit');assert.strictEqual(cfg({clusterLaneLook:'x'}).clusterLaneLook,'plus');
assert.strictEqual(D.lookKey('cluster','rl-lanes'),'clusterLaneLook');assert.strictEqual(D.lookKey('cluster','rl-music'),D.LOOK_KEY.cluster);assert.deepStrictEqual(D.lookOf({design:'rl-lanes',look:'basic'}),{look:'basic'});
// the three looks draw, all different; the HUD's own look and its bend do not matter
{const px=(o,l)=>Buffer.from(DRAW.draw(state(l||now(),{},cfg(o))).d).toString('base64'),a=['basic','plus','8bit'].map(k=>px({clusterLaneLook:k}));assert.strictEqual(new Set(a).size,3);
 assert.strictEqual(px({hudLaneLook:'8bit'}),a[1],'the look of the HUD is its own');
 const im=DRAW.draw(state(now()));let n=0;for(let i=3;i<im.d.length;i+=4)if(im.d[i])n++;assert(im.w===1088&&n>40000,'the picture fills the centre: '+n);
 assert.strictEqual(C.of(state(now())).bend,0);}
// the gear with its letter, the speed; the places
{const h={gearText:d=>d.gear};assert.strictEqual(C.gear({mode:'M',d:{gear:'3'}},h),'M3');assert.strictEqual(C.gear({mode:null,d:{gear:'P'}},h),'P');
 assert.deepStrictEqual(RL.ELEMENTS.lanes,['pic','speed','gear','readA','readB','readC','readD']);}
// (1.7.97) the extra values: as many as chosen, each a part to place, size and switch off; read from the car; only their own place repaints
{const A=(mode,...items)=>cfg({clusterAuxConfig:JSON.stringify({mode,items})}),four=A('values','boost','torque','oil','coolant'),ids=c=>RL.elements(c,'cluster').map(e=>e.id).filter(i=>/^read/.test(i));
 assert.deepStrictEqual(ids(four),['readA','readB','readC','readD']);assert.deepStrictEqual(ids(A('gauges','boost','oil')),['readA','readB']);assert.deepStrictEqual(ids(A('off')),[]);
 assert.deepStrictEqual(D.visibleMetrics(four,'cluster'),['boost','torque','oil','coolant']);assert(demand(four,'SPORT').fields.size>demand(A('off'),'SPORT').fields.size,'the values are read');
 const px=(c,o)=>Buffer.from(DRAW.draw(state(now(),{aux:Object.assign({speedNow:72,lanes:now(),boost:0.8,oil:92,coolant:88},o)},c)).d),has=(a,b)=>!a.equals(b),off=px(A('off'));
 assert(has(px(four),off));assert(has(px(four),px(four,{boost:1.1})),'live');assert(has(px(A('gauges','boost','oil')),px(A('values','boost','oil'))),'the bars');
 const move=o=>settings(Object.assign({},four,o));['A','B','C','D'].forEach(k=>{assert(has(px(four),px(move({['clusterRlRead'+k+'Hidden']:true}))),'hidden '+k);assert(has(px(four),px(move({['clusterRlRead'+k+'WidthScale']:60,['clusterRlRead'+k+'HeightScale']:60}))),'size '+k);assert(has(px(four),px(move({['clusterRlRead'+k+'OffsetY']:-40}))),'place '+k);});
 const K1=RL.keys(state(now(),{aux:{boost:0.8,lanes:now()}},four),'cluster'),K2=RL.keys(state(now(),{aux:{boost:0.9,lanes:now()}},four),'cluster');assert.notStrictEqual(K1('readA'),K2('readA'));['pic','speed','gear','readB'].forEach(k=>assert.strictEqual(K1(k),K2(k),k));
 assert.notStrictEqual(RL.key(state(now(),{aux:{boost:0.8,lanes:now()}},four),'cluster'),RL.key(state(now(),{aux:{boost:0.9,lanes:now()}},four),'cluster'));}
// repaints: the revs nothing; the speed and the gear only their own place
{const k=(o)=>K.key(state(now(),o),'cluster');assert.strictEqual(k({rpm:900}),k({rpm:6000}));
 const e=(l,o)=>RL.keys(state(l,o),'cluster'),A=e(now()),B=e(now(),{aux:{speedNow:73,lanes:now()}}),G=e(now(),{gear:'D5'}),P=e(now({id:'b'}));
 assert.strictEqual(A('pic'),B('pic'));assert.notStrictEqual(A('speed'),B('speed'));assert.strictEqual(A('gear'),B('gear'));
 assert.notStrictEqual(A('gear'),G('gear'));assert.strictEqual(A('pic'),G('pic'));assert.notStrictEqual(A('pic'),P('pic'));assert.strictEqual(A('speed'),P('speed'));
 const cache=DRAW.createCache();[now(),now({id:'b',lead:null}),now({id:'c',levels:{left:'red',right:'ok'}}),now()].forEach((l,i)=>{const s=state(l,{gear:'D'+(i+1)}),a=DRAW.draw(Object.assign({renderCache:cache},s)),b=DRAW.draw(s);assert(Buffer.from(a.d).equals(Buffer.from(b.d)),'retained = fresh '+i);});}
// held: places alone twice a second, a warning and the turn signal at once; no bend
{const c=new C.ClusterLanes(),l=(gap,o)=>Object.assign({left:{type:'solid',color:'white'},right:null,levels:{left:'ok',right:'ok'},bend:0.004,lead:{gap,level:'ok',type:3,closing:0}},o);
 const a=c.tick(1000,l(30));assert.strictEqual(a.bend,0);assert.strictEqual(c.tick(1100,l(34)),a,'held');assert.notStrictEqual(c.tick(1100+LL.LANE_HOLD_MS,l(34)),a);
 const b=c.view;assert.notStrictEqual(c.tick(1650,l(34,{levels:{left:'red',right:'ok'}})),b,'a warning at once');const t=c.view;assert.notStrictEqual(c.tick(1700,l(34,{levels:{left:'red',right:'ok'}}),{lit:true,indicator:'left'}),t,'the turn signal at once');
 assert.strictEqual(c.tick(1800,null),null);assert.strictEqual(c.view,null);}
// signals: our speed; the engine speed only with the side lanes; nothing with another layout
{const off={hudLaneLines:'off',hudTurnBlindSpot:'off'},SPEED='de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2',a=demand(cfg(off),'SPORT'),o=demand(cfg(Object.assign({clusterDesign:'rl-music'},off)),'SPORT');
 assert(a.laneFace&&a.fields.has(SPEED));assert(!o.laneFace);assert(demand(cfg(Object.assign({clusterLaneSides:'on'},off)),'SPORT').rpm);
 assert(!demand(cfg({clusterRpmGaugeHidden:true}),'SPORT').laneFace,'cluster hidden');}
// the settings: the layout's button opens the looks; a look and the side lanes set; More settings comes back
{const {Canvas}=require(root+'/kit/canvas'),values=Object.assign({},base,{appEnabled:true,clusterEnabled:true,clusterDesign:'rl-lanes'}),st={get:k=>values[k],set:(k,v)=>{values[k]=v;}};
 const page=new SettingsPage({schema:spec.settings,get:st.get,set:st.set,onChange(){}},()=>{},spec.version);page.selectTab(2);
 page.display=()=>'cluster';page.openLaneLook();assert.strictEqual(page.open,'laneLook');
 const cv=()=>{const c=new Canvas(1600,520);page.draw(c);return page.layoutActions;};
 const act=key=>{const t=cv().find(x=>x.key===key||x.id===key||x.name===key);assert(t,'button '+key+' in '+JSON.stringify(page.layoutActions.map(x=>Object.keys(x)+':'+(x.key||x.id))));t.act();};
 act('lanelook-8bit');assert.strictEqual(values.clusterLaneLook,'8bit');assert(!page.layoutActions.some(x=>x.id==='lanelook-scope'),'(1.7.88) no screen is set up: the common ones');act('lanelook-sides');assert.strictEqual(values.clusterLaneSides,'off');
 act('lanelook-more');assert.strictEqual(page.open,'laneMore');cv();page.back();assert.strictEqual(page.open,'laneLook');page.back();assert.strictEqual(page.open,'rlDesign');}
// (1.7.68, a cafe report) the menu of a drive mode or a BC page set to Lane lines opens, on a PC and on the car's recorder; and with every
// other layout of the cluster's list too
{const {Canvas}=require(root+'/kit/canvas'),{Recorder}=require(root+'/kit/record'),BC=require(root+'/bc-follow');
 const open=(design,car,bc)=>{const values=Object.assign({},base,{appEnabled:true,clusterEnabled:true,clusterDesign:'rl-lanes'}),page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},()=>{},spec.version),draw=()=>{const c=car?new Recorder(1600,520):new Canvas(1600,520);page.draw(c);return c;};
  page.selectTab(2);if(bc){const p=BC.PAGES.ID7[0][0];page.pageSet({d:'cluster',kind:'bc',hmi:'ID7',page:p},()=>({kind:'redline',design}));draw();page.homeAct('page-'+p);}
  else{values.clusterModeSetup=JSON.stringify({comfort:{out:'redline',screen:{design}}});draw();page.homeAct('mode-comfort');}
  const c=draw();assert.strictEqual(page.open,'deco');const at=k=>page.layoutActions.find(x=>x.key===k||x.id===k||x.name===k);assert(at('deco-design')&&at('done'),'the menu of '+design);return {page,at,draw,c};};
 [false,true].forEach(car=>[false,true].forEach(bc=>{const m=open('rl-lanes',car,bc);assert(m.at('deco-lanelook'),'the lane look');assert(m.at('deco-aux')&&m.at('deco-place'),'(1.7.97) the extra values, place and size');if(car)assert(m.c.layersUsed&&m.c.layersUsed.size,'its picture is a layer');
  m.at('deco-lanelook').act();m.draw();assert.strictEqual(m.page.open,'laneLook');m.page.back();m.draw();assert.strictEqual(m.page.open,'deco');}));
 RL.stylesFor('cluster',cfg()).forEach(s=>open('rl-'+s,true,false));}
// the worker: HUD lane lines off, the cluster's on: the camera is read, the HUD picture stays off
(async()=>{
 const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8'),SPEED='de.bmw.infotainment.vehicle.Vehicle2',config=cfg({hudLaneLines:'off',hudTrafficLight:'off',hudHeadway:'off'}),hud=[];let time=0,timer=null,lines=null,on=null;const feeds={};
 class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){}set(){}drop(){}close(){}}
 const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})},real=require('../../apps/cluster_redline/lane-lines');
 const box={module:{exports:{}},require:n=>{
  if(n==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){}};
  if(n==='path')return path;if(n==='./cluster_render_client')return {ClusterRender:FakeClient};if(n==='./draw')return painter;if(n==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true,draw:()=>({d:Buffer.alloc(4)})});
  if(n==='./lane-lines')return Object.assign({},real,{LaneLines:class extends real.LaneLines{sync(v){on=v;}read(){return lines;}},LaneOverlay:class{tick(v){hud.push(v);}reset(){}close(){}status(){return {};}}});
  return require('../../apps/cluster_redline/'+n.slice(2));},process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
 vm.runInNewContext(src,box,{filename:'worker.js'});
 const worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(){},info(){}},signals:{hasNative:()=>true,loadConfig:i=>{if(i===SPEED)return {fields:{statusCarSpeed2:{getter:{id:7},notifier:{id:32775}}}};throw new Error('absent');},watch:(i,x,h)=>{feeds[i]=h;return Promise.resolve({available:false,shutdown(){}});}}});
 const run=async(from,to)=>{for(let at=from;at<=to;at+=100){time=at;if(feeds[SPEED])feeds[SPEED].statusCarSpeed2({speedVehicleCentreOfGravity:60*64});const fn=timer;timer=null;fn();for(let i=0;i<5;i++)await Promise.resolve();}};
 await run(500,1500);assert.strictEqual(on,true,'the camera is read for the cluster');let c=worker.status().outputs.cluster;assert.deepStrictEqual([c.show,c.reason,c.aux.lanes],[false,'lanes_wait',null],'no lines yet: the car\'s own display');
 lines={left:{type:'solid',color:'white'},right:{type:'dashed',color:'white'},levels:{left:'ok',right:'ok'}};await run(1600,3000);
 c=worker.status().outputs.cluster;assert.notStrictEqual(c.reason,'lanes_wait');const last=c.aux.lanes;assert(last&&last.bend===0&&last.wide&&last.left.type==='solid','the camera lines, straight, with the side lanes');
 assert(hud.every(x=>!x),'the HUD lane picture stays off');
 worker.stop();
 console.log('PASS: Lane lines on the cluster: list, looks, places, repaints, signals, settings and the worker');
})().catch(e=>{console.error(e);process.exitCode=1;});
