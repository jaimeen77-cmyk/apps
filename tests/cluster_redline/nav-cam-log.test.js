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
 const q=l.take(),c=q.filter(x=>x.k==='event camera');
 assert.deepStrictEqual(c.map(x=>x.v&&x.v[0].m),[null,320,240,null],JSON.stringify(q));
 assert(!/Teheran|secret/.test(JSON.stringify(q))&&/FIXED/.test(JSON.stringify(q))&&/"speedLimit":60/.test(JSON.stringify(q)),JSON.stringify(q));
 assert.deepStrictEqual(q.filter(x=>x.k==='event list').map(x=>x.v.kinds),[{},{speedCamera:1},{}]);
 l.reply(TYPES,null,null,'timeout');assert.strictEqual(l.take()[0].v.error,'timeout');
 l.listCam(null);l.listCam({m:290,limit:60});l.listCam({m:285,limit:60});l.listCam({m:200,limit:60});l.listCam(null);l.listCam(null);
 assert.deepStrictEqual(l.take().map(x=>x.v&&x.v.m),[290,200,null]);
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
  const off={hudCarAlerts:'off',hudNavigationEnabled:false},f=x=>Array.from(demand(settings(Object.assign({},off,x)),[],'COMFORT').fields);
  const on=f({phoneCapture:'on'}),no=f({});['GuidanceEventList','GuidanceRenderedContent','guidanceState'].forEach(n=>assert(on.some(x=>x.includes(n)),n));assert(on.length>no.length);}
 console.log('nav-cam-log: passed');
})().catch(e=>{console.error(e);process.exit(1);});
