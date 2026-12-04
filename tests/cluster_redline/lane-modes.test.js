'use strict';
// 1.5.22 (the user): the lane lines only in the drive modes chosen in the lane lines' own screen: Sport, Comfort, Eco,
// Adaptive, any of them. Every sporty mode (Sport Plus, Sport Individual, the PHEV sports, Boost) counts as Sport, and so
// on; any other mode and a mode not known yet count as Comfort. All four chosen at first (as before).
// Usage: node lane-modes.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),fs=require('fs'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const D=require(root+'/display-config'),{settings}=require(root+'/policy');
const g={SPORT:'sport',SPORT_PLUS:'sport',SPORT_INDIVIDUAL:'sport',PHEV_SPORT_PLUS:'sport',BOOST:'sport',COMFORT:'comfort',COMFORT_PLUS:'comfort',COMFORT_INDIVIDUAL:'comfort',
 ECO_PRO:'eco',ECO_PRO_PLUS:'eco',ECO_PRO_INDIVIDUAL:'eco',PHEV_HYBRID_ECO:'eco',ADAPTIVE:'adaptive',OFFROAD_GRIP:'comfort',PHEV_ELECTRIC_INDIVIDUAL:'comfort'};
Object.keys(g).forEach(m=>assert.strictEqual(D.laneGroup(m),g[m],m));assert.strictEqual(D.laneGroup(null),'comfort','not known yet');
// the setting: all four at first; kept in order; unknown words dropped; none allowed
assert.strictEqual(settings({}).hudLaneModes,'sport,comfort,eco,adaptive');
assert.strictEqual(settings({hudLaneModes:'eco,x,sport'}).hudLaneModes,'sport,eco');assert.strictEqual(settings({hudLaneModes:''}).hudLaneModes,'');
// shown only where chosen
const c=settings({hudLaneLines:'on',hudLaneModes:'eco'});
assert(D.lanesInMode(c,'ECO_PRO_PLUS'));assert(!D.lanesInMode(c,'SPORT_PLUS'));assert(!D.lanesInMode(c,'COMFORT'));
const c2=settings({hudLaneLines:'on',hudLaneModes:'sport,eco'});assert(D.lanesInMode(c2,'SPORT_INDIVIDUAL')&&D.lanesInMode(c2,'ECO_PRO')&&!D.lanesInMode(c2,'ADAPTIVE'));
assert(!D.lanesInMode(settings({hudLaneLines:'off'}),'SPORT'),'off: never');assert(!D.lanesInMode(settings({hudLaneLines:'on',hudLaneModes:''}),'COMFORT'),'none chosen: never');
// the background app asks the same
assert(/const lanesOn = live && config\.appEnabled && D\.lanesInMode\(config, controller\.policy\.mode\);/.test(fs.readFileSync(path.join(root,'worker.js'),'utf8')));
// the lane lines' screen: four buttons, a press adds or takes one away; kept in a favourite
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});v.hudLaneLines='on';const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};
const p=new SettingsPage(st,()=>{},spec.version);p.selectTab(0);p.open='laneLines';
const tap=id=>{const t=p.draw(new Canvas(1600,520)).targets.find(r=>r.id===id);assert(t,id);t.act();};
['sport','comfort','eco','adaptive'].forEach(m=>assert(p.draw(new Canvas(1600,520)).targets.some(r=>r.id==='lanemode-'+m),m));
tap('lanemode-comfort');assert.strictEqual(v.hudLaneModes,'sport,eco,adaptive');tap('lanemode-adaptive');assert.strictEqual(v.hudLaneModes,'sport,eco');
tap('lanemode-comfort');assert.strictEqual(v.hudLaneModes,'sport,comfort,eco','back in its place');
['sport','comfort','eco'].forEach(m=>tap('lanemode-'+m));assert.strictEqual(v.hudLaneModes,'');
assert(/'hudLaneLines','hudLaneModes'/.test(fs.readFileSync(path.join(root,'settings-ui.js'),'utf8')),'kept in a favourite and a driver\'s settings');
// (1.5.28, the user) the headway badge (and its moving-off alert) in the same modes, whether the lane lines are on or not
{const D2=require(path.join(root,'display-config'));assert.strictEqual(D2.inChosenModes({hudLaneModes:'sport,eco'},'SPORT'),true);assert.strictEqual(D2.inChosenModes({hudLaneModes:'sport,eco'},'COMFORT'),false);
 assert.strictEqual(D2.inChosenModes({},'COMFORT'),true,'all four at first');assert.strictEqual(D2.inChosenModes({hudLaneModes:''},'SPORT'),false);
 assert(/const headwayOn = [^\n]*D\.inChosenModes\(config, controller\.policy\.mode\)/.test(fs.readFileSync(path.join(root,'worker.js'),'utf8')),'the worker gates the headway by them');}
console.log('PASS: the lane lines in the drive modes chosen (Sport / Comfort / Eco / Adaptive; sporty modes count as Sport), the headway too');
