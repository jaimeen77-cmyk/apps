'use strict';
// 1.7.83 / helper 0.15.72 (the user: a log to find the lane CarPlay prefers): the lane value check
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),repo=path.join(__dirname,'../..');
const {LaneCheck,plain}=require(repo+'/apps/cluster_redline/lane-check'),{LaneGuidance}=require(repo+'/apps/cluster_redline/lane-guidance'),{settings}=require(repo+'/apps/cluster_redline/policy');
const {NavCapture}=require(repo+'/native/redline-lead/nav-capture');
assert.strictEqual(settings({}).laneCheck,'off');assert.strictEqual(settings({laneCheck:'on'}).laneCheck,'on');assert.strictEqual(settings({laneCheck:1}).laneCheck,'off');
const L=(hi,d,x)=>Object.assign({directionToFollow:hi?d:'NONE',directionsToFollow:hi?[d]:[],otherDirections:hi?[]:[d],isHighlighted:hi,additionalLaneInfo:'NONE'},x);
const val=(d,i)=>({rows:[{uid:'0',distanceToDestination:d,length:d,roadName:'테헤란로',lanes:[L(false,'LEFT'),L(true,'STRAIGHT_ON',{laneStatus:2}),L(true,'STRAIGHT_ON')],laneMarkers:['DASHED'],recommendedCarPositionLaneIndex:i}],carPositionLaneIndex:255});
let t=1000;const c=new LaneCheck(()=>t);
c.sample('phone',val(500,2));assert.deepStrictEqual(c.take(),[],'off: nothing kept');
c.set(true);c.now({by:'CAR_PLAY',turn:'LEFT',dist:'583 m'});c.sample('phone',val(500,2));c.sample('phone',val(490,2));
let q=c.take();assert.deepStrictEqual(q.map(e=>e.k),['lanes phone','turn'],'its distance alone is no change');
assert.strictEqual(q[0].v.rows[0].rec,2);assert.deepStrictEqual(q[0].v.rows[0].lanes.map(l=>l.hi),[false,true,true]);assert.deepStrictEqual(q[0].v.rows[0].lanes[1].more,['laneStatus'],'an unknown member is named');
assert.strictEqual(q[1].v.dist,'583 m');assert(!/테헤란로|destination/i.test(JSON.stringify(q)),'no road name');
c.sample('phone',val(480,1));c.sample('car',{rows:[]});assert.strictEqual(c.take().length,4);assert.strictEqual(c.count,2,'an empty one is not counted');
c.sample('phone',null);assert.strictEqual(plain(null),null);
for(let i=0;i<300;i++)c.sample('phone',val(1,i));assert(c.queue.length<=80);assert.strictEqual(c.take().length,40);c.set(false);assert.strictEqual(c.take().length,0);
// 8 lanes and 6 rows still fit the helper's line (4096)
{const big=val(1,1);big.rows[0].lanes=Array(8).fill(L(true,'SLIGHT_RIGHT'));c.set(true);c.sample('phone',big);assert(JSON.stringify(c.take()[0].v).length<4096);}
// the helper: the lane guidance members only, from the navigation, the phone and LaneGuiding; not the driver assistance's
const root=fs.mkdtempSync(path.join(os.tmpdir(),'lane-check-')),cat=path.join(root,'c.json'),f=id=>({notifier:{id,groups:[1]},getter:{id:1}});
fs.writeFileSync(cat,JSON.stringify({interfaces:{
 'de.bmw.infotainment.LaneGuiding':{serviceId:0xb075,version:{major:1},fields:{laneGuiding:f(0x8001)}},
 'de.bmw.infotainment.navigation.projectedmodeguiding.ProjectedModeGuiding':{serviceId:0xfb35,version:{major:1},fields:{currentLaneGuiding:f(0x8004),currentRoad:f(0x8002),waypoints:f(0x8003)}},
 'de.bmw.infotainment.navigation.guiding.Guidance':{serviceId:0xfb1a,version:{major:7},fields:{currentLaneGuiding:f(0x8005),finalDestinationInfo:f(0x8006)}},
 'de.bmw.infotainment.navigation.positioning.Positioning':{serviceId:0xfb0c,version:{major:4},fields:{currentLocation:f(0x8001)}},
 'de.bmw.dass.LaneChangeWarning':{serviceId:0x3333,version:{major:1},fields:{statusLaneChangeWarning:f(0x8001)}}}}));
const n=new NavCapture(cat,path.join(root,'none'));assert(n.ask({only:'lanes',ver:'1.7.83',ev:q},root,1000));
assert.deepStrictEqual(n.start().sort(),['0xb075:1:1:1:0x8001:f','0xfb1a:1:7:1:0x8005:f','0xfb35:1:1:1:0x8004:f']);
n.line('ev 0xb075 0x8001 00020301',2000);n.line('ev 0xfb35 0x8004 0102',2000);assert(n.write());
const rows=fs.readFileSync(path.join(root,'nav-capture.log'),'utf8').trim().split('\n').map(JSON.parse);
assert(rows.some(r=>r.k==='LaneGuiding.laneGuiding'&&r.v==='00020301'));assert(rows.some(r=>r.k==='ProjectedModeGuiding.currentLaneGuiding'&&r.v==='0102'));assert(rows.some(r=>r.src==='app'&&r.k==='lanes phone'&&r.v.rows[0].rec===2));
for(let i=0;i<40;i++)n.line('ev 0xb075 0x8001 '+(i%2?'01':'02'),3000+i*100);{const b=n.queue.length;n.line('ev 0xb075 0x8001 03',9100);n.line('ev 0xb075 0x8001 04',9200);assert.strictEqual(n.queue.length,b+1,'busy: every 2 s');}
n.reset();n.ask({},root,1);assert.strictEqual(n.only,null,'the next one as asked');
// a getter's answer is seen too, and the worker and the screen are wired
(async()=>{const seen=[],g=new LaneGuidance(()=>0,v=>seen.push(v));g.attach({available:true,proxy:{getValue:()=>Promise.resolve(val(1,1))}});g.tick(0,'k');for(let i=0;i<10;i++)await Promise.resolve();assert.strictEqual(seen.length,1);
 const w=fs.readFileSync(repo+'/apps/cluster_redline/worker.js','utf8');assert(/cmd\.navCapture = \{ only: 'lanes'/.test(w));assert.strictEqual(w.split('capOn || laneCheckOn || phoneCheckOn').length,3);
 fs.rmSync(root,{recursive:true,force:true});console.log('PASS: lane value check (app 1.7.83, helper 0.15.72)');})();
