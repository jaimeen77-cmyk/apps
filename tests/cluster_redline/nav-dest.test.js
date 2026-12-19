'use strict';
// 1.6.15 (the user): the distance to the destination under the navigation (a part of its own, off by default, moved and
// sized with the navigation parts), "Rerouting" in the arrow's place for 3 s when the route changes, and the route's
// events the HUD does not draw (a tunnel...) in the app's events log while the probe log is on.
// Usage: node nav-dest.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),fs=require('fs'),os=require('os'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const R=(f)=>require(root+'/'+f),N=R('nav-dest'),D=R('display-config'),{decodeDart,oddEvent,NativeNavigation}=R('native-navigation'),{decodeReply}=R('route-events'),{settings}=R('policy');
// the phone's values (CarPlay, 2026-11-09): the lane row's distance to the destination, else the event's plus the distance to it
const lg=R('lane-guidance');
const row={rows:[{uid:'0',distanceToDestination:9983,lanes:[{directionToFollow:'STRAIGHT_ON',otherDirections:[],isHighlighted:true,additionalLaneInfo:'NONE',directionsToFollow:['STRAIGHT_ON']}]}]};
assert.strictEqual(lg.decode(row).toGo,9983);
const dart={maneuver:{intersection:{direction:'RIGHT',distanceToDestination:8985,formattedDistance:{distance:'900',unit:'METER',rawDistance:1}}}};
const d=decodeDart(dart);assert.strictEqual(d.toGo,8985);
assert.strictEqual(N.toGoOf(d,null),9885);assert.strictEqual(N.toGoOf(d,{toGo:9983}),9983);assert.strictEqual(N.toGoOf(null,null),null);
assert.strictEqual(N.toGoOf({toGo:500,distanceText:'1.2 km'},null),1700);
['12.4 km','850 m','40 m','123 km'].forEach((t,i)=>assert.strictEqual(N.text([12380,850,42,123400][i]),t));assert.strictEqual(N.text(null),null);assert.strictEqual(N.text(16093,true),'10.0 mi');
// rerouting: a jump up of more than 300 m, or BMW's guidance going to "calculating"; 3 s; not at the start, not at the end
let t=new N.DestTrack();t.update(0,'k',9000,false);t.update(1000,'k',8980,false);assert(!t.read(1000,'k').reroute);
t.update(2000,'k',9600,false);assert(t.read(2000,'k').reroute);assert(t.read(4900,'k').reroute);assert(!t.read(5100,'k').reroute);assert.strictEqual(t.read(2000,'k').m,9600);
t=new N.DestTrack();t.update(0,'k',9000,false);t.update(1000,null,null,true);assert(t.read(1000,null).reroute,'calculating after guiding');assert.strictEqual(t.read(1000,null).m,null);
t=new N.DestTrack();t.update(0,null,null,true);t.update(1000,'k',9000,false);assert(!t.read(1000,'k').reroute,'a first route is no reroute');
t=new N.DestTrack();t.update(0,'k',150,false);t.update(1000,null,null,true);assert(!t.read(1000,null).reroute,'arrived: no reroute');
t=new N.DestTrack();t.update(0,'k',9000,false);t.update(20000,'k',9900,false);assert(!t.read(20000,'k').reroute,'an old value is no jump');
// settings: off by default, the reroute notice on; stored values kept
const def=settings({});assert.strictEqual(def.hudDestHidden,true);assert.strictEqual(def.navReroute,'on');
const on=settings({hudDestHidden:false,navReroute:'off',hudDestOffsetX:5,hudDestScale:100});assert.deepStrictEqual([on.hudDestHidden,on.navReroute,on.hudDestOffsetX,on.hudDestScale],[false,'off',5,100]);
assert(D.NAV_PARTS.some(p=>p.key==='Dest'));const r=D.navRect(def,'Dest');assert(r.w>0&&r.h>0);
// render-state keys and the drawings
const RS=R('render-state'),nav={visible:true,maneuverVisible:true,maneuver:'RIGHT',distanceText:'300 m',destText:'12.4 km'};
const st=(c,n)=>({config:c,navigation:n,mode:'comfort'});
assert.strictEqual(RS.navKey(st(def,nav),'Dest'),null,'hidden by default');assert.deepStrictEqual(RS.navKey(st(on,nav),'Dest'),['12.4 km',on.navTextColor]);
assert.deepStrictEqual(RS.navKey(st(on,Object.assign({},nav,{reroute:true,maneuverVisible:false})),'Direction'),['reroute',on.navColor,on.navTextColor]);
const lit=(c)=>{let n=0;for(let i=3;i<c.d.length;i+=4)if(c.d[i]>200)n++;return n;};
assert(lit(N.drawSized({destText:'12.4 km',textColor:'#f4f7fb'},112,28))>150);assert(lit(N.reroute.drawSized({color:'#b4ff2a',textColor:'#f4f7fb',label:'Rerouting'},168,78))>1500);
// the HUD picture: the Dest part and the reroute notice painted in their rectangles
const HC=R('hud-compose'),{Canvas}=R('kit/canvas');
// tunnels and other events the HUD does not draw
assert.deepStrictEqual(oddEvent({tunnel:{formattedDistance:{distance:'300',unit:'METER'},distanceToDestination:5000}}),{kind:'tunnel',dist:'300 m',toGo:5000});
assert.strictEqual(oddEvent({intersection:{direction:'LEFT'}}),null);assert.strictEqual(oddEvent({passiveManeuver:{}}),null);
const nn=new NativeNavigation();nn.sample('conclusiveDart',{maneuver:{tunnel:{formattedDistance:{distance:'300',unit:'METER'}}}},10);assert.strictEqual(nn.odd.kind,'tunnel');
const rep=decodeReply({GuidanceEventListError:0,viewContent:[{eventsInView:[dart.maneuver,{tunnel:{formattedDistance:{distance:'2',unit:'KM'},distanceToDestination:7000}}]}]});
assert.deepStrictEqual(rep.odd,[{kind:'tunnel',dist:'2 km',toGo:7000}]);assert.strictEqual(rep.value.maneuver,'RIGHT');
// the worker wires it: the probe log notes, the reroute and the distance
const W=fs.readFileSync(root+'/worker.js','utf8');assert(/destTrack\.update\(/.test(W)&&/nav event '\+o\.kind/.test(W)&&/config\.probeLog==='on'/.test(W));
console.log('nav dest ok');
