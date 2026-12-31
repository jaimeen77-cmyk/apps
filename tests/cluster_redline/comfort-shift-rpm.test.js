'use strict';
// (1.6.43) the shift alert's one choice, Fuel economy / Acceleration / Off, in place of the two shift rpm numbers;
// only in the S and M gears; it fills green, yellow, red and flashes full red at the change point.
// Usage: node comfort-shift-rpm.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {settings}=require(root+'/policy'),{shiftSpec,alertState,shiftGear,POINTS}=require(root+'/shift-alert');
const {Canvas}=require(root+'/kit/canvas'),{getLanguage,t}=require(root+'/kit/i18n'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');

// the points: in order, before the engine's limit, a diesel's lower
Object.keys(POINTS).forEach(p=>['eco','accel'].forEach(g=>{const q=POINTS[p][g],c=settings({engineProfile:p,shiftGoal:g});assert(q[0]<q[1]&&q[1]<q[2]&&q[2]<q[3]&&q[3]<c.maxRpm,p+g);assert.strictEqual(c.shiftRpm,q[3]);}));
assert.strictEqual(settings({shiftRpm:6200,comfortShiftRpm:2500}).shiftRpm,6000,'saved numbers no longer count');
// the gears
['S1','M3','S8','M10'].forEach(g=>assert(shiftGear(g),g));['D4','P','R','N','4','--','S',null,undefined].forEach(g=>assert(!shiftGear(g),String(g)));
const eco=settings({shiftGoal:'eco'}),acc=settings({}),off=settings({shiftGoal:'off'}),at=(config,rpm,gear,shift)=>alertState({config,rpm,gear:gear||'S3',shift:!!shift,flash:true});
assert.strictEqual(at(eco,1990).visible,false);assert.strictEqual(at(eco,2100).stage,'green');assert.strictEqual(at(eco,2300).stage,'yellow');assert.strictEqual(at(eco,2450).stage,'red');
assert.strictEqual(at(eco,2450).dark,false,'red before the change point is lit');assert(at(eco,2450).lit<12);assert.strictEqual(at(eco,2500,'S3',true).lit,12);
assert.strictEqual(at(acc,3800).visible,false);assert.strictEqual(at(acc,4500).stage,'green');assert.strictEqual(at(acc,5200).stage,'yellow');assert.strictEqual(at(acc,5800).stage,'red');
for(let r=2000,last=0;r<=2500;r+=20){const l=at(eco,r).lit;assert(l>=last,'fills, never back');last=l;}
assert.strictEqual(at(acc,5800,'D3').visible,false,'nothing in D');assert.strictEqual(at(off,5800).visible,false,'nothing with Off');
assert.strictEqual(shiftSpec(settings({shiftGoal:'eco',engineProfile:'diesel'}),'S2').shift,2000);
// the Redline layouts' cue: the same points in S, out of reach in D
{const RL=require(root+'/redline-hud'),f=(gear,rpm)=>RL.frame({config:eco,rpm,gear,shift:false,flash:true,aux:{}},0,'hud');
 assert.deepStrictEqual([f('S3',2000).cue.from,f('S3',2000).cue.yellow,f('S3',2000).cue.red,f('S3',2000).cue.at],[2000,2250,2400,2500]);assert(f('D3',2000).cue.from>1e8,'out of reach in D');}

const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});
const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},setMany(c){Object.assign(values,c);}},null,'1.6.43');
page.selectTab(0);page.activate(page.keys().indexOf('vehiclePreset'));const i=page.keys().indexOf('shiftGoal');
assert(i>=0);assert(!page.keys().includes('shiftRpm')&&!page.keys().includes('comfortShiftRpm'),'the numbers are gone');
page.focus=i;assert(/6000 rpm/.test(page.value(page.item(),page.config())),'the choice with its rpm: '+page.value(page.item(),page.config()));
const show=()=>page.draw(new Canvas(1600,520),null,null);
page.activate(i);assert.strictEqual(page.open,'shiftGoal');show();page.choose(0);page.back();assert.strictEqual(values.shiftGoal,'eco');assert(/2500 rpm/.test(page.value(page.item(),page.config())));
page.activate(i);show();page.choose(2);show();page.back();assert.strictEqual(values.shiftGoal,'off');assert(!/rpm/.test(page.value(page.item(),page.config())));
let bottom=0;const english=[];const cv=new Canvas(1600,520),text=cv.text;
cv.text=function(v,x,y,z,c,o){const shown=o&&o.literal?String(v):t(v);bottom=Math.max(bottom,y);if(/[A-Za-z]{4,}/.test(shown.replace(/\b(HUD|RPM|MGU|cluster|render)\b/g,'')))english.push(shown);return text.apply(this,arguments);};
page.open=null;page.draw(cv,null,null);page.activate(i);['eco','accel','off'].forEach(g=>{values.shiftGoal=g;page.draw(cv,null,null);});assert(bottom<=515,'inside the screen');
// (1.7.72) the change point by hand: 100 rpm a press, one for each goal, for its own vehicle type; the red zone with it
{const tap=id=>{const c=new Canvas(1600,520);page.draw(c,null,null);const b=c.targets.find(x=>x.id===id);assert(b,'no '+id);b.act();},now=()=>settings(page.config()),pts=c=>{const s=shiftSpec(c,'S3');return [s.start,s.yellow,s.red,s.shift];};
 values.shiftGoal='accel';for(let n=0;n<4;n++)tap('shift-more');
 assert.strictEqual(values.shiftAtAccel,'petrol:6400');assert.deepStrictEqual(pts(now()),[4300,5500,6100,6400]);assert.strictEqual(now().redlineRpm,6400);assert.strictEqual(now().maxRpm,7000);assert.strictEqual(now().shiftRpm,6400);
 {const {Policy}=require(root+'/policy'),fires=(c,rpm)=>{const p=new Policy();p.modeSample(1,0);p.rpmSample(rpm,1000);return p.evaluate(1000,true,c).shift;};assert.strictEqual(fires(now(),6300),false);assert.strictEqual(fires(now(),6400),true);}
 for(let n=0;n<9;n++)tap('shift-more');assert.strictEqual(now().shiftRpm,6900,'no further than under the scale\'s end');for(let n=0;n<40;n++)tap('shift-less');assert.strictEqual(now().shiftRpm,4500);
 tap('shift-default');assert.strictEqual(values.shiftAtAccel,'');assert.strictEqual(now().shiftRpm,6000);
 tap('shift-more');tap('shift-eco');assert.strictEqual(now().shiftRpm,2500,'the other goal has its own');tap('shift-more');assert.deepStrictEqual(pts(now()),[2100,2350,2500,2600]);assert.strictEqual(now().redlineRpm,6000,'Fuel economy leaves the red zone');
 tap('shift-accel');assert.strictEqual(now().shiftRpm,6100);tap('shift-off');assert.strictEqual(now().redlineRpm,6000);tap('shift-accel');
 values.engineProfile='diesel';assert.deepStrictEqual([now().shiftRpm,now().redlineRpm],[4400,5000],'another vehicle type: its own points');values.engineProfile='petrol';assert.strictEqual(now().shiftRpm,6100,'and back');
 ['petrol:9900','petrol:100','x',6400,'petrol:64000'].forEach(v=>assert.strictEqual(settings({shiftAtAccel:v}).shiftRpm,6000,String(v)));
 const W=require(root+'/warm-hud').warmView(settings({shiftAtAccel:'petrol:6400'}),{rpm:3500});assert.strictEqual(shiftSpec(W,'S3').shift,3500,'a cold engine still first');
 values.shiftAtAccel='';values.shiftAtEco='';}
if(getLanguage()==='ko')assert.deepStrictEqual(english,[],'Korean: '+english.join(' | '));
console.log('PASS: shift alert: Fuel economy / Acceleration / Off, only in S and M, green / yellow / red filling then full red; the rpm numbers are gone');
