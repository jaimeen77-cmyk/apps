'use strict';
// 1.7.83 / helper 0.15.72 (the user: a log to find the lane CarPlay prefers): the lane value check
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),repo=path.join(__dirname,'../..');
const {NavCapture}=require(repo+'/native/redline-lead/nav-capture'),D=require(repo+'/apps/cluster_redline/policy');
// 1.8.8 (the user): its switch and the app's side are gone, also where it was on; the helper's side stays, asked by nobody
assert.strictEqual(D.settings({laneCheck:'on'}).laneCheck,undefined);assert(!/laneCheck|only: 'lanes'/.test(fs.readFileSync(repo+'/apps/cluster_redline/worker.js','utf8')+fs.readFileSync(repo+'/apps/cluster_redline/settings-ui.js','utf8')));
const q=[{t:1000,k:'lanes phone',v:{rows:[{rec:2}]}}];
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
fs.rmSync(root,{recursive:true,force:true});console.log('PASS: the helper\'s lanes-only capture (0.15.72); the app\'s lane value check is gone (1.8.8)');
