'use strict';
// 1.6.61 (the user: a log with the car's own navigation, then without it): the app's side of nav-capture.log
// (nav-cam-log.js): who guides, the camera events as sent, the car's HUD views and the public list's camera; each only when it
// changes, nothing named for a place; and the vehicle alerts hand over every answer, errors too
const assert=require('assert');
const {NavCamLog,plain}=require('../../apps/cluster_redline/nav-cam-log'),{VehicleAlerts,TYPES}=require('../../apps/cluster_redline/vehicle-alerts'),{demand}=require('../../apps/cluster_redline/data-demand');
const cam=(m,x)=>({speedCamera:Object.assign({uid:m,description:'Teheran-ro',formattedDistance:{distance:String(m),rawDistance:m,unit:'METER'},speedCameraInfo:{type:'FIXED',roadName:'secret'},speedLimitAssistInfo:{value:{reason:{speedLimitInfo:{speedLimit:60}}}}},x)});
const reply=(ev)=>({GuidanceEventListError:'NO_ERROR',viewContent:[{eventsInView:ev}]});
(async()=>{
 let t=0,wall=1000;const {decode}=require('../../apps/cluster_redline/vehicle-alerts');
 const l=new NavCamLog(()=>t,()=>Promise.reject(new Error('no')),()=>wall);
 l.guide({active:true,provider:'NONE'},'x');assert.strictEqual(l.take().length,0,'off: nothing');
 l.set(true);
 l.guide({active:true,provider:'NONE'},'GUIDING');l.guide({active:true,provider:'NONE'},'GUIDING');l.guide({active:false,provider:'NONE'},'IDLE');l.guide({active:true,provider:'CAR_PLAY'},'GUIDING');
 assert.deepStrictEqual(l.take().map(x=>x.v.by),['car navigation','none','CAR_PLAY']);
 const say=ev=>l.reply(TYPES,reply(ev),decode(reply(ev)),null);
 say([]);say([cam(320)]);say([cam(318)]);say([cam(240)]);say([]);
 const all=l.take(),q=all.filter(x=>x.k!=='camera full'),c=q.filter(x=>x.k==='event camera');
 assert.deepStrictEqual(c.map(x=>x.v&&x.v[0].m),[null,320,240,null],JSON.stringify(q));
 assert(!/Teheran|secret/.test(JSON.stringify(q))&&/FIXED/.test(JSON.stringify(q))&&/"speedLimit":60/.test(JSON.stringify(q)),JSON.stringify(q));
 assert.deepStrictEqual(q.filter(x=>x.k==='event list').map(x=>x.v.kinds),[{},{speedCamera:1},{}]);
 l.reply(TYPES,null,null,'timeout');assert.strictEqual(l.take()[0].v.error,'timeout');
 l.listCam(null);l.listCam({m:290,limit:60});l.listCam({m:285,limit:60});l.listCam({m:200,limit:60});l.listCam(null);l.listCam(null);
 assert.deepStrictEqual(l.take().map(x=>x.v&&x.v.m),[290,200,null]);
 // 1.6.106: the cameras whole, once each and again when something but the distance changes; the car's place within 1 km
 {const w=all.filter(x=>x.k==='camera full');assert.strictEqual(w.length,1,JSON.stringify(w));assert.strictEqual(w[0].v.all.description,'Teheran-ro');assert.strictEqual(w[0].v.all.speedCameraInfo.type,'FIXED');
  const f=new NavCamLog(()=>t,()=>{},()=>wall),here={lat:37.5,lon:127,heading:90},tell=(ev,h)=>{f.reply(TYPES,reply(ev),decode(reply(ev)),null,h);return f.take();},P2={coordinate:{latitude:37.51,longitude:127.02},guidingStep:'GS30',distanceToDestination:5000};
  assert.strictEqual(tell([cam(300,P2)],here).length,0,'off: nothing');f.set(true);
  let x=tell([cam(1400,P2),cam(3000,Object.assign({},P2,{distanceToDestination:2000}))],here);assert.strictEqual(x.filter(y=>y.k==='camera full').length,2);assert(!x.some(y=>y.k==='here'));
  assert.deepStrictEqual(x.find(y=>y.k==='camera full').v.all.coordinate,P2.coordinate);assert.strictEqual(x.find(y=>y.k==='camera full').v.d,5000);assert(!/37\.51/.test(JSON.stringify(x.filter(y=>y.k==='event camera'))));
  x=tell([cam(900,P2)],here);assert.deepStrictEqual(x.filter(y=>y.k==='here').map(y=>y.v),[{m:900,lat:37.5,lon:127,heading:90}]);assert(!x.some(y=>y.k==='camera full'));
  x=tell([cam(300,Object.assign({},P2,{guidingStep:'GS31'}))],null);assert.strictEqual(x.filter(y=>y.k==='camera full').length,1);assert(!x.some(y=>y.k==='here'),'no fix: none');
  for(let m=290;m>0;m-=10)tell([cam(m,Object.assign({},P2,{guidingStep:'GS31'}))],here).forEach(y=>assert(y.k!=='camera full'));}
 // the car's own views, every 2 s, read only
 const calls=[],v=new NavCamLog(()=>t,(p,m,a)=>{calls.push(m+' '+a.viewId);return Promise.resolve(m==='getViewConfig'?{GenericListError:'NO_ERROR',viewConfig:{targetUI:'HUD'}}:{GenericListError:'NO_ERROR',viewContent:{type:{contentType:'WARNING'},associatedEvent:cam(150)}});},()=>wall);
 v.set(true);const sub={available:true,proxy:{getValue:()=>Promise.resolve(['HUD.RB.Main'])}};
 const wait=()=>new Promise(r=>setTimeout(r,5));
 v.tick(0,sub);v.tick(1,sub);await wait();v.tick(1000,sub);await wait();v.tick(2000,sub);await wait();
 assert.deepStrictEqual(calls,['getViewConfig HUD.RB.Main','getViewContent HUD.RB.Main','getViewContent HUD.RB.Main']);
 const views=v.take();assert.deepStrictEqual(views.map(x=>x.k),['hud views','hud view HUD.RB.Main']);assert.strictEqual(views[1].v.event.m,150);assert.strictEqual(views[1].v.ui,'HUD');
 v.tick(5000,null);assert.strictEqual(v.take()[0].v,'not available');
 // turned off in the middle of a read: nothing more, and the next start reads again
 v.tick(9000,sub);v.set(false);await wait();assert.strictEqual(v.take().length,0);v.set(true);v.tick(9001,sub);await wait();assert.strictEqual(v.take().length,2);
 // the lines waiting are bounded, and what cannot be written as JSON does no harm
 for(let i=0;i<500;i++)v.note('n',i);assert(v.queue.length<=80);assert.strictEqual(v.take().length,30);
 v.note('big',BigInt(5),'b');assert.strictEqual(v.queue[v.queue.length-1].v,'unreadable');assert.strictEqual(plain({a:BigInt(5)},0).a,'5');
 // the vehicle alerts' answers, errors too
 const got=[],answers=[reply([cam(100)]),new Error('refused')];const a=new VehicleAlerts(()=>t,()=>{const r=answers.shift();return r instanceof Error?Promise.reject(r):Promise.resolve(r);});
 a.onReply=(types,r,d,e)=>got.push([types.length,!!d&&d.ok,e]);a.attach({proxy:{}});a.tick(0,true);await wait();a.tick(1000,true);await wait();
 assert.deepStrictEqual(got,[[3,true,null],[3,false,'refused']]);
 // the switch asks for the guidance, the route events and the views, whatever else is on; off, it adds nothing
 if(process.argv[2]){const {settings}=require(require('path').join(require('path').resolve(process.argv[2]),'source/javascript/policy'));
  const off={hudCarAlerts:'off',hudNavigationEnabled:false},f=x=>Array.from(demand(Object.assign({},settings(off),x),[],'COMFORT').fields);
  const on=f({phoneCapture:'on'}),no=f({});['GuidanceEventList','GuidanceRenderedContent','guidanceState'].forEach(n=>assert(on.some(x=>x.includes(n)),n));assert(on.length>no.length);}
 // 1.6.62: the turn's shape, without a place: the angle from the junction's roads whichever way their points run
 const {linkTurn,turnOf}=require('../../apps/cluster_redline/nav-cam-log');
 const P=(e,n)=>({coordinatesValid:true,latitude:37.5+n/110540,longitude:127+e/(Math.cos(37.5*Math.PI/180)*111320)}),L=(a,b)=>({startPointCoordinate:a,endPointCoordinate:b}),R=(x,y,t)=>({value:{entryLink:x,exitLink:y,turningPoint:t||{coordinatesValid:false}}});
 const S=P(0,-100),O=P(0,0),E=P(80,0),W=P(-60,0),NE=P(50,50);
 assert.deepStrictEqual(linkTurn(R(L(S,O),L(O,E),O)),{angle:90,in:100,out:80,gap:0,point:true});
 [[L(S,O),L(E,O)],[L(O,S),L(O,E)],[L(O,S),L(E,O)]].forEach(([a,b])=>{assert.strictEqual(linkTurn(R(a,b)).angle,90);assert.strictEqual(linkTurn(R(a,b,O)).angle,90);});
 assert.strictEqual(linkTurn(R(L(S,O),L(O,W))).angle,-90);assert.strictEqual(linkTurn(R(L(S,O),L(O,NE))).angle,45);assert.strictEqual(Math.abs(linkTurn(R(L(S,O),L(O,P(1,-90)))).angle),179);
 [undefined,null,{nil:'NO_VALUE'},{value:null}].forEach(x=>assert.strictEqual(linkTurn(x),'none'));
 assert.strictEqual(linkTurn(R(L(S,O),L(O,{coordinatesValid:false,latitude:1,longitude:1}))),'not valid');assert.strictEqual(linkTurn(R(L(S,O),L(O,O),O)),'too short');
 const bend=(m,x)=>({intersection:Object.assign({uid:7,description:{elements:[{text:'Teheran-ro'}]},formattedDistance:{rawDistance:m,unit:'METER'},direction:'LEFT',detailedGeometry:'UNDEFINED',roadlinks:R(L(S,O),L(O,W),O)},x)});
 assert.deepStrictEqual(turnOf(bend(1).intersection),{direction:'LEFT',detailedGeometry:'UNDEFINED',roads:{angle:-90,in:100,out:60,gap:0,point:true}});assert.strictEqual(turnOf({uid:1}),null);
 // the route's next turns, asked every 2 s; a line at 500 m steps far away, 50 m near
 let evs=[bend(3000)],asked=0;const n=new NavCamLog(()=>t,(p,m,a)=>{asked++;assert.strictEqual(m,'queryContent');assert(a.viewConfigs[0].viewport.includedTypes.includes('INCLUDE_ACTIVE_MANEUVERS'));return evs instanceof Error?Promise.reject(evs):Promise.resolve(evs===0?{GuidanceEventListError:2}:reply(evs));},()=>wall),el={available:true,proxy:{}};
 n.turns(0,el);assert.strictEqual(asked,0,'off: not asked');n.set(true);let at=0;const next=async e=>{evs=e;at+=2000;n.turns(at,el);await wait();return n.take();};
 const q1=await next([bend(3000),bend(3200)]);assert.strictEqual(q1.length,1);assert.strictEqual(q1[0].k,'event turn');assert.strictEqual(q1[0].v[0].turn.roads.angle,-90);assert(!/Teheran|37\.|127/.test(JSON.stringify(q1)),JSON.stringify(q1));
 n.turns(at+1000,el);assert.strictEqual(asked,1,'every 2 s');
 // 1.6.106: the turn after the next one and those behind it, up to six, each with its distance to the destination
 {const two=await next([300,420,900,1500,2500,4000,6000].map(m=>bend(m,{distanceToDestination:9000-m})));assert.strictEqual(two[0].v.length,6);assert.deepStrictEqual(two[0].v.slice(0,2).map(x=>[x.m,x.d,x.turn.direction]),[[300,8700,'LEFT'],[420,8580,'LEFT']]);assert(JSON.stringify(two[0].v).length<3600);await next([bend(3000),bend(3200)]);}
 assert.strictEqual((await next([bend(2900),bend(3100)])).length,0);assert.strictEqual((await next([bend(400)])).length,1);assert.strictEqual((await next([bend(340)])).length,1);assert.strictEqual((await next([])).length,1);
 assert(/refused/.test((await next(0))[0].v)&&/error: no/.test((await next(new Error('no')))[0].v));n.turns(at+4000,null);assert.strictEqual(n.take()[0].v,'not available');
 // 1.6.117: tunnels, asked for on their own; a car that refuses them does not lose its turns. No name is kept
 {let ans=reply([bend(300),{tunnel:{uid:3,name:'Namsan',length:1200,distanceToDestination:4000,formattedDistance:{rawDistance:800,distance:'800',unit:'METER'}}}]),types=null,k=0;
  const u=new NavCamLog(()=>t,(p,m,a)=>{types=a.viewConfigs[0].viewport.includedTypes;return Promise.resolve(ans);},()=>wall),ask=async()=>{k+=2000;u.tunnels(k,el);await wait();return u.take();};
  u.tunnels(0,el);assert.strictEqual(types,null,'off: not asked');u.set(true);let x=await ask();assert(types.includes('INCLUDE_TUNNELS'));
  assert.strictEqual(x.length,1);assert.deepStrictEqual([x[0].k,x[0].v.length,x[0].v[0].kind,x[0].v[0].m,x[0].v[0].d,x[0].v[0].raw.length],['event tunnel',1,'tunnel',800,4000,1200]);assert(!/Namsan/.test(JSON.stringify(x)));
  assert.strictEqual((await ask()).length,0);ans={GuidanceEventListError:3};assert(/refused/.test((await ask())[0].v));
  assert(!require('../../apps/cluster_redline/route-events-config').queryParams().viewConfigs[0].viewport.includedTypes.includes('INCLUDE_TUNNELS'),'the HUD\'s own question unchanged');}
 // BMW's own turn and what the car draws itself, each change once
 n.dart({maneuver:bend(100)});n.dart({maneuver:bend(98)});n.dart(null);assert.deepStrictEqual(n.take().map(x=>x.v&&x.v[0].m),[100,null]);
 const draw=(type,scene,e)=>n.drawn({viewId:'HUD.RB.Main',viewContent:{type:{contentType:type},ramsesSceneId:scene,associatedEvent:e}});
 draw('HIGH_GUIDING',0x1000200,bend(150));draw('HIGH_GUIDING',0x1000200,bend(149));draw('NONE',0,null);n.drawn('x');
 const dr=n.take();assert.deepStrictEqual(dr.map(x=>[x.k,x.v.type,x.v.scene]),[['hud drawn HUD.RB.Main','HIGH_GUIDING',0x1000200],['hud drawn HUD.RB.Main','NONE',0],['hud drawn -',undefined,undefined]]);assert(!/Teheran/.test(JSON.stringify(dr)));
 // 1.6.62: in the worker: the turns and the car's own drawing reach the helper, only with the capture on; a proxy opened again is
 // subscribed again, once
 {const fs=require('fs'),path=require('path'),vm=require('vm'),EventEmitter=require('events'),{settings}=require('../../apps/cluster_redline/policy'),source=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
  const G='de.bmw.infotainment.navigation.guiding.',HUD=G+'GuidanceRenderedContent',EV=G+'GuidanceEventList',DART=G+'Guidance';
  const run=async(capture,offered)=>{
   let time=0,timer=null;const sent=[],ons=[],opened=[],feeds={},config=settings({allHudOutput:'stock',allClusterOutput:'stock'});assert.strictEqual(settings({phoneCapture:'on'}).phoneCapture,'off','left on from before 1.6.95: off');assert.strictEqual(settings({}).phoneCapture,'off');assert.strictEqual(settings({navLog:'on'}).phoneCapture,'off','1.7.70: gone again, left on from 1.6.106: off');config.phoneCapture=capture;
   class Helper{constructor(){this.state='off';this.last=null;}sync(on){this.state=on?'connected':'off';}send(c){sent.push(c);return true;}status(){return {state:this.state};}read(){return null;}frontGap(){return null;}}
   class Client extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,panel:1920x720,hud:800x480';this.n=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.n;}pixels(){}set(){}drop(){}close(){}}
   const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};
   const box={module:{exports:{}},/* (1.6.95) always off in the settings: the switch put back here, for the code kept */ require:n=>n==='./policy'?(p=>Object.assign({},p,{settings:c=>Object.assign({},p.settings(c),{phoneCapture:c&&c.phoneCapture||'off'})}))(require('../../apps/cluster_redline/policy')):n==='fs'?{readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){},mkdirSync(){}}:n==='path'?path:n==='./cluster_render_client'?{ClusterRender:Client}:n==='./draw'?painter:n==='./hud-compose'?Object.assign({},painter,{W:800,H:480,fullTarget:true}):n==='./lead-helper'?{LeadHelper:Helper}:require('../../apps/cluster_redline/'+n.slice(2)),
    process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
   vm.runInNewContext(source,box,{filename:'worker.js'});
   const get={getter:{id:1}},cfgs={[HUD]:{fields:{registeredViews:get},methods:{getViewConfig:{},getViewContent:{}},events:offered?{viewContentChanged:{eventId:32769}}:{}},[EV]:{methods:{queryContent:{}}},[DART]:{fields:{guidanceState:get,guidingProvider:get,conclusiveDart:get}}};
   const worker=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(){},info(){}},signals:{hasNative:()=>true,loadConfig:i=>{if(!cfgs[i])throw new Error('absent');return cfgs[i];},
    watch:(i,n,h)=>{feeds[i]=h;const proxy={i,getValue:()=>Promise.resolve([])};if(i===HUD)opened.push(proxy);return Promise.resolve({available:true,proxy,shutdown(){}});},
    call:(p,m)=>Promise.resolve(p.i===EV?reply([bend(300)]):{}),on:(p,n,fn)=>{ons.push([p,n,fn]);return Promise.resolve();}}});
   for(let at=500;at<=9000;at+=100){time=at;if(at===4000&&feeds[DART])feeds[DART].conclusiveDart({maneuver:bend(210)});if(at===5000)ons.forEach(o=>o[2]({viewId:'HUD.RB.Main',viewContent:{type:{contentType:'JUNCTION_VIEW'},ramsesSceneId:5}}));
    if(at===6000)config.appEnabled=false;if(at===7000)config.appEnabled=true;const fn=timer;timer=null;if(fn)fn();for(let k=0;k<12;k++)await Promise.resolve();}
   worker.stop();return {ons,opened,ev:[].concat(...sent.map(c=>c.navCapture&&c.navCapture.ev||[]))};
  };
  const r=await run('on',true),k=n=>r.ev.filter(e=>e.k===n);
  assert(k('event turn').some(e=>Array.isArray(e.v)&&e.v[0].turn.roads.angle===-90),JSON.stringify(r.ev));assert(k('bmw turn').some(e=>Array.isArray(e.v)&&e.v[0].m===210),JSON.stringify(r.ev));assert(k('hud drawn HUD.RB.Main').some(e=>e.v.type==='JUNCTION_VIEW'),JSON.stringify(r.ev));
  assert(r.ons.length&&r.ons.every(o=>o[1]==='viewContentChanged')&&new Set(r.ons.map(o=>o[0])).size===r.ons.length&&r.ons[r.ons.length-1][0]===r.opened[r.opened.length-1],'once for each proxy: '+r.ons.length+' of '+r.opened.length);
  assert(r.opened.length>1,'the proxy opened again when the app came back on');
  const o=await run('off',true);assert(!o.ons.length&&!o.ev.length,'off: nothing');
  const m=await run('on',false);assert(!m.ons.length&&m.ev.some(e=>e.k==='hud drawn'&&e.v==='not offered'),'not in this car');}
 console.log('nav-cam-log: passed');
})().catch(e=>{console.error(e);process.exit(1);});
