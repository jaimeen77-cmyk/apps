'use strict';
// 1.6.117 (the user, from a mock-up): the turn after the next one under the HUD's distance, with the car's own navigation. It
// was taken out in 1.4.6 (the phones never sent it with a distance); the user's log of 2026-12-26 has the car's own navigation
// sending up to six turns, each with its distance to the destination. The distances here are that log's.
// Usage: node next-turn.test.js [built cluster_redline stage]
const assert=require('assert'),fs=require('fs'),path=require('path'),A='../../apps/cluster_redline/',D=require(A+'display-config'),{settings}=require(A+'policy'),{decodeReply,gapText,RouteEvents}=require(A+'route-events');
const turn=(direction,m,d,uid)=>({intersection:{uid,direction,distanceToDestination:d,formattedDistance:{distance:String(m),unit:'METER',rawDistance:m}}});
const flag=(m,d)=>({destinationManeuver:{position:'LEFT',distanceToDestination:d,formattedDistance:{distance:String(m),unit:'METER',rawDistance:m}}});
const say=ev=>({GuidanceEventListError:'NO_ERROR',viewContent:[{eventsInView:ev}]}),then=ev=>decodeReply(say(ev)).then;
const pick=t=>t&&[t.maneuver,t.gap];
assert.deepStrictEqual(pick(then([turn('LEFT',343,1003),turn('RIGHT',361,985)])),['RIGHT',18]);
assert.deepStrictEqual(pick(then([turn('RIGHT',10,985),turn('RIGHT',224,771)])),['RIGHT',214]);
assert.deepStrictEqual(pick(then([turn('LEFT',60,361),turn('LEFT',196,225)])),['LEFT',136]);
assert.deepStrictEqual(pick(then([turn('UTURN_LEFT',40,149),flag(92,97)])),['ARRIVAL_LEFT',52]);
assert.strictEqual(then([turn('LEFT',484,854),turn('LEFT',977,361)]),null,'493 m: too far');
assert.strictEqual(then([turn('LEFT',484,854)]),null);assert.strictEqual(then([turn('LEFT',20,361),turn('LEFT',0,400)]),null,'one already passed');
assert.deepStrictEqual(pick(then([turn('LEFT',60,361,9),turn('LEFT',196,225,3)])),['LEFT',136],'the numbers of the events say nothing of their order');
assert.deepStrictEqual([18,30,31,136,214].map(m=>gapText(m)),[null,null,'30 m','140 m','210 m']);assert.strictEqual(gapText(214,true),'230 yd');
// on by default; the old switch stays off; no part of its own, but a place that follows the Direction part
assert.strictEqual(settings({}).navThen,'on');assert.strictEqual(settings({navThen:'off'}).navThen,'off');assert.strictEqual(settings({hudNavThen:'on'}).hudNavThen,'off');
assert(!D.NAV_LAYOUT_PARTS.some(p=>p.key==='Then'));
{const a=settings({}),b=settings({hudNavOffsetX:a.hudNavOffsetX-40,hudNavOffsetY:a.hudNavOffsetY-30}),r=D.navRect(a,'Then'),q=D.navRect(b,'Then'),l=D.navRect(a,'Lanes');
 assert.deepStrictEqual([q.x-r.x,q.y-r.y],[-40,-30]);assert(r.y+r.h<=l.y,'clear of the lanes');const d=D.navRect(a,'Direction');assert(r.x+r.w<=d.x+d.w+1,'within the Direction part, so in the windscreen\'s view');}
// what is drawn: a new picture when the turn or its distance changes; nothing while rerouting or with Direction hidden
const RS=require(A+'render-state'),nav={visible:true,maneuverVisible:true,maneuver:'LEFT',distanceText:'60 m',then:{maneuver:'LEFT',gap:136,text:'140 m'}},key=(c,x)=>RS.navKey({config:settings(c),mode:'COMFORT',navigation:Object.assign({},nav,x)},'Then');
assert.deepStrictEqual(key({}).slice(0,3),['LEFT',null,'140 m'].map((v,i)=>i===1?undefined:v));
[[{},{reroute:true}],[{},{then:null}],[{},{maneuverVisible:false}],[{hudNavHidden:true},{}],[{navDisplayMode:'stock'},{}]].forEach(([c,x])=>assert.strictEqual(key(c,x),null,JSON.stringify([c,x])));
{const d=x=>RS.navKey({config:settings({}),mode:'COMFORT',navigation:Object.assign({},nav,x)},'Direction');assert.notDeepStrictEqual(d({branchType:'HIGHWAY_OUT_RIGHT'}),d({branchType:'HIGHWAY_OUT_RIGHT',then:null}),'a highway exit makes room for it');assert.deepStrictEqual(d({}),d({then:null}));}
// (1.7.19, the user) its arrow in the chosen style, the Glow one too: white inside, as the turn's own; another picture for each style
if(process.argv[2]){const N=require(path.join(path.resolve(process.argv[2]),'source/javascript/nav-draw')),pic=(arrowStyle,maneuver,k)=>N.then.drawSized({visible:true,arrowStyle,color:'blue',textColor:'white',then:{maneuver,exitNumber:2,text:'140 m'}},133*k,46*k),white=im=>{let n=0;for(let y=0;y<im.h;y++)for(let x=0;x<im.w*.33;x++){const i=(y*im.w+x)*4;if(im.d[i]>235&&im.d[i+1]>235&&im.d[i+3]>200)n++;}return n;};
 for(const k of [1,2])for(const m of ['RIGHT','LEFT','SLIGHT_LEFT','UTURN_LEFT','ROUNDABOUT','ARRIVAL_LEFT','STRAIGHT_ON']){const l=['drawn','icon','glow'].map(s=>pic(s,m,k));l.forEach(im=>assert.deepStrictEqual([im.w,im.h],[133*k,46*k]));
  assert.strictEqual(new Set(l.map(im=>Buffer.from(im.d).toString('base64'))).size>=2,true,m);assert(!Buffer.from(l[2].d).equals(Buffer.from(l[1].d)),m+': not the 3D one');{const g=l[2];let edge=0;for(let x=0;x<g.w*.33;x++)edge=Math.max(edge,g.d[((g.h-1)*g.w+x)*4+3]);assert(edge<20,m+': (1.7.20) its foot is not cut off');}if(m==='RIGHT'||m==='LEFT')assert(white(l[2])>white(l[1])+10*k,m+' glows');}}
(async()=>{
 // the route list's first turn must be the one on the HUD, and fresh
 let t=0;const r=new RouteEvents(()=>t,()=>Promise.resolve(say([turn('LEFT',60,361),turn('LEFT',196,225)]))),sub={available:true,proxy:{}};
 r.attach(sub);r.tick(0,'k');await new Promise(f=>setTimeout(f,5));
 assert.strictEqual(r.next(100,'k',{maneuver:'LEFT'}).gap,136);assert.strictEqual(r.next(100,'k',{maneuver:'RIGHT'}),null);assert.strictEqual(r.next(2500,'k',{maneuver:'LEFT'}),null);assert.strictEqual(r.next(100,'other',{maneuver:'LEFT'}),null);
 const W=fs.readFileSync(path.join(__dirname,A,'worker.js'),'utf8');assert(/commonManeuver\.provider!=='NONE'\|\|!maneuverState\.visible\)thenTurn=null;/.test(W),'the car\'s own navigation only');
 if(process.argv[2]){const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),R=f=>require(path.join(dir,f)),HC=R('hud-compose'),S=R('policy').settings,DD=R('display-config');
  const lit=(cfg,x)=>{const c=S(cfg),im=HC.draw({renderRpm:false,rpm:0,gear:'D',mode:'COMFORT',config:c,navigation:Object.assign({},nav,x)}),b=DD.navRect(c,'Then');let n=0;for(let y=b.y;y<b.y+b.h;y++)for(let i=b.x;i<b.x+b.w;i++)if(im.d[(y*im.w+i)*4+3]>120)n++;return n;};
  const none=lit({},{then:null});['icon','drawn','glow'].forEach(s=>assert(lit({navArrowStyle:s})>none+300,s));assert(lit({},{then:{maneuver:'RIGHT',gap:18,text:null}})>none+150);
  const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),spec=R('kit/app-spec.json'),v={};spec.settings.forEach(x=>{v[x.key]=x.default;});
  const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'t');p.selectTab(3);p.open='navDest';
  const cv=new Canvas(1600,520);p.draw(cv,'',{});const off=cv.targets.find(t=>t.id==='navthen-off');assert(off,'the switch');off.run();assert.strictEqual(p.config().navThen,'off');
  // (1.7.2) all of the guidance and the traffic light from the Navigation tab; after the whole guidance off, one switched on comes alone
  const q=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o),onChange(){}},()=>{},'t'),tap=id=>q.draw(new Canvas(1600,520),'',{}).targets.find(t=>t.id===id).run(),on=()=>['Direction','Text','Lanes','Dest'].filter(k=>q.navPartOn(q.config(),k)).join();
  q.selectTab(3);assert(q.keys().includes('hudTrafficLight'));q.activate(q.keys().indexOf('navDisplayMode'));assert.strictEqual(on(),'Direction,Text,Lanes');tap('navpart-Dest');tap('navpart-Text');assert.strictEqual(on(),'Direction,Lanes,Dest');
  tap('navmode-stock');assert.strictEqual(on(),'');tap('navpart-Text');assert.strictEqual(on(),'Text');v.hudNavigationEnabled=false;assert.strictEqual(on(),'');tap('navmode-all');assert.strictEqual(on(),'Text');tap('navpart-Light');assert.strictEqual(q.config().hudTrafficLight,'off');}
 console.log('PASS: the turn after the next one with the car\'s own navigation');
})().catch(e=>{console.error(e);process.exit(1);});
