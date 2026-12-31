'use strict';
// app 1.6.22 (the user: "a BC page's setup ends with Back"): Position / size of a BC page or a drive mode has Back, smaller,
// and Done beside it: Done keeps it, Back cancels it (the settings as before it). (1.7.9) both lead to the screen's menu, whose
// Done leaves it and whose Back, pressed twice, takes back what was changed since it opened. The settings screens whose choices
// are saved at once end with Done; a screen opened from another and a submenu keep Back.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json'),DC=require(root+'/display-config'),M=require('./screens-menu');
const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{allClusterOutput:'bc',bcHmi:'ID7',bcPages:'',bcIndex:0});
const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},()=>{},'t');
const ids=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},hit=id=>ids().find(x=>x.id===id).run();
// a BC page set up to its Position / size
const setUp=()=>{M.step(page,'place','cluster','page-torque');page.selectLayoutPart(0,true);page.adjust(0,1);};
const now=()=>{const c=page.config();return {design:c.clusterDesign,aux:c.clusterAuxConfig,x:c.clusterOffsetX};},before=now();
setUp();const t=ids().map(x=>x.id);assert(t.includes('back')&&t.includes('done'),'Back and Done: '+t.join(' '));
hit('back');assert.strictEqual(page.open,'deco','Back: to the menu');assert.strictEqual(page.bcEdit,null);assert(!v.bcPages,'Back: nothing kept for the page');
assert.deepStrictEqual(now(),before,'Back: the settings as before');
setUp();hit('done');assert.strictEqual(page.open,'deco');M.step(page,'aux');page.choose(0);page.choose(DC.metricsNow().indexOf('oil'));hit('back');assert.strictEqual(page.open,'auxMode','not taken over yet');page.choose(0);page.choose(DC.metricsNow().indexOf('oil'));page.choose(DC.metricsNow().length);
const saved=JSON.parse(v.bcPages).ID7.torque;assert.deepStrictEqual(JSON.parse(saved.aux).items,['oil']);assert(Object.keys(saved.layout).some(k=>/OffsetX$/.test(k)&&saved.layout[k]!==(v[k]===undefined?DC.defaults[k]:v[k])),'both kept for the page');assert.deepStrictEqual(now(),before);
// the menu: Back asks once more, then takes back everything since it opened; Done leaves it as it is; nothing changed: it just leaves
assert(ids().some(x=>x.id==='done'));hit('back');assert.strictEqual(page.open,'deco');assert(v.bcPages);hit('back');assert.strictEqual(page.open,null);assert(!v.bcPages,'taken back');
setUp();hit('done');hit('done');assert.strictEqual(page.open,null);const kept=v.bcPages;assert(kept);M.open(page,'cluster','page-torque');hit('back');assert.strictEqual(page.open,null);assert.strictEqual(v.bcPages,kept);v.bcPages='';
// a drive mode's own screen: the same
M.step(page,'place','cluster','mode-sport');page.selectLayoutPart(0,true);page.adjust(0,1);assert(ids().some(x=>x.id==='done'));hit('done');assert.strictEqual(page.open,'deco');
assert(JSON.parse(v.clusterModeSetup).sport.screen,'Done: the mode\'s screen kept');
const ms=v.clusterModeSetup;M.step(page,'place','cluster','mode-eco');page.selectLayoutPart(0,true);page.adjust(0,1);hit('back');assert.strictEqual(page.open,'deco');assert.strictEqual(v.clusterModeSetup,ms,'Back: nothing kept');
// the labels
const label=o=>{page.open=o;return page.backLabel();};
['weather','rest','pdc','navDest','lyrics','qrLogs','launch','door','turn'].forEach(o=>assert.notStrictEqual(label(o),'Back',o+': Done'));
['auxMode','auxSelect','myPic','myPicQr','gong','greetSounds','position','arTurn','layoutPresets'].forEach(o=>assert.strictEqual(label(o),'Back',o+': Back'));
page.open=null;assert.strictEqual(page.backLabel(),'Back','a submenu: Back');
console.log('PASS: Done buttons (1.6.22): a BC page / drive mode: Done keeps it, Back cancels it; settings screens end with Done');
