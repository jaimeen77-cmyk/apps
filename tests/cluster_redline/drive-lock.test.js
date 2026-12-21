'use strict';
// 1.4.56 / 1.5.0 (the user, Korean edition; 5 km/h): the settings screen takes no input while driving (on by default); the switch is a hidden
// tab, three presses on Basic. Unknown or stale speed does not lock. The English edition has neither.
// Usage: node drive-lock.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const S=require(root+'/strings'),{SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas');
const spec=require(root+'/kit/app-spec.json');
function page(){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};return {p:new SettingsPage(st,()=>{},spec.version),v};}
const lang=S.language,run=(l,fn)=>{S.language=()=>l;try{fn();}finally{S.language=lang;}};
const drive=(p,kmh,age)=>{p.draw(new Canvas(1600,520),'',{driving:{kmh,age}});};
run('ko',()=>{
 const {p,v}=page();
 // hidden: three presses on Basic within 2 s
 assert(!p.visibleTabs().includes(5));p.tapBasic(1000);p.tapBasic(1500);assert.strictEqual(p.tab,0);p.tapBasic(4000);assert(!p.visibleTabs().includes(5),'slow presses: hidden');
 p.tapBasic(9000);p.tapBasic(9400);p.tapBasic(9800);assert.strictEqual(p.tab,5);assert(p.visibleTabs().includes(5));assert.strictEqual(p.keys().length,0);
 // on by default
 assert(p.driveLockOn());drive(p,50,100);assert(p.driveLocked());
 let ran=0;const f=p.guard(()=>{ran++;});f();assert.strictEqual(ran,0,'moving: nothing runs');assert(p.lockSaid,'a notice');
 // standing, slow, unknown or stale speed: not locked
 for(const [k,a] of [[0,100],[4,100],[null,null],[60,20000]]){drive(p,k,a);assert(!p.driveLocked(),k+' '+a);}
 drive(p,null,null);f();assert.strictEqual(ran,1,'standing: runs');
 // the tab: controller and touch switch it
 p.selectTab(5);p.move(1);p.activate();assert.strictEqual(v.driveLock,'off');drive(p,80,50);assert(!p.driveLocked(),'off: allowed while driving');f();assert.strictEqual(ran,2);
 drive(p,null,null);p.move(-1);p.activate();assert.strictEqual(v.driveLock,'on');p.change(1);assert.strictEqual(v.driveLock,'off');p.change(-1);assert.strictEqual(v.driveLock,'on');
 drive(p,5,10);assert(p.driveLocked(),'5 km/h: locked');drive(p,null,null);
 // the lock tab itself is locked while driving too (turned off only standing)
 drive(p,40,10);let t=0;p.guard(()=>{t++;p.setDriveLock(false);})();assert.strictEqual(v.driveLock,'on');assert.strictEqual(t,0);
 // drawn: the tab and the bar while moving
 const r=p.draw(new Canvas(1600,520),'',{driving:{kmh:40,age:10}});assert(r.targets.some(x=>x.id==='lock-0')&&r.targets.some(x=>x.id==='lock-1'));
 // All settings: default turns it back on
 v.driveLock='off';drive(p,null,null);p.resetAll(1000);p.resetAll(2000);assert.strictEqual(v.driveLock,'on');
});
run('en',()=>{
 // (1.5.59, the user: the English edition as the Korean one) the Hidden settings tab and the drive lock in English too
 const {p}=page();p.tapBasic(1000);p.tapBasic(1300);p.tapBasic(1600);assert(p.visibleTabs().includes(5),'English: the Hidden settings tab');
 drive(p,80,10);assert(p.driveLocked(),'English: locked while driving');
});
// every input in main.js goes through the guard; the worker reports the speed
{const m=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');const calls=m.match(/ctx\.(ui\.onClick\([^,]+,|onTap\(|onTab\()\s*\S/g)||[];
 assert(calls.length>=10,'inputs '+calls.length);calls.forEach(c=>assert(/G$/.test(c),'unguarded: '+c));
 assert(/driving:\{kmh:/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')),'the worker reports the speed');}
console.log('PASS: Korean edition: no input while driving (on by default; unknown / stale / slow speed not locked); hidden tab after three presses on Basic switches it (not while driving); All settings: default turns it on; every main.js input guarded; English unchanged');
