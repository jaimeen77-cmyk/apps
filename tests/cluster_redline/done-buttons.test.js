'use strict';
// app 1.6.22 (the user: "a BC page's setup ends with Back"): a BC page's and a drive mode's last step (Position / size)
// has Back, smaller, and Done beside it: Done keeps the setup, Back cancels it (the settings as before it, as Back from
// its earlier steps); the settings screens whose choices are saved at once end with Done, a step of a longer setup, a
// screen opened from another and a submenu keep Back.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json'),DC=require(root+'/display-config');
const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{allClusterOutput:'bc',bcHmi:'ID7',bcPages:'',bcIndex:0});
const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},()=>{},'t');
const ids=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},hit=id=>ids().find(x=>x.id===id).run();
page.selectTab(2);
// a BC page set up to its Position / size
const setUp=()=>{page.bcEdit={hmi:'ID7',page:'torque',display:'cluster',snap:page.bcSnap('cluster')};page.open='rlDesign';page.choice=0;
 page.choose(1);assert.strictEqual(page.open,'auxMode');page.choose(0);page.choose(DC.METRICS.indexOf('oil'));page.choose(DC.METRICS.length);assert.strictEqual(page.open,'layout');page.adjust(0,1);};
const now=()=>{const c=page.config();return {design:c.clusterDesign,aux:c.clusterAuxConfig,x:c.clusterOffsetX};},before=now();
setUp();const t=ids().map(x=>x.id);assert(t.includes('back')&&t.includes('done'),'Back and Done: '+t.join(' '));
hit('back');assert.strictEqual(page.open,'bc','Back: to the BC screen');assert.strictEqual(page.bcEdit,null);assert(!v.bcPages,'Back: nothing kept for the page');
assert.deepStrictEqual(now(),before,'Back: the settings as before');
setUp();hit('done');assert.strictEqual(page.open,'bc');const saved=JSON.parse(v.bcPages).ID7.torque;assert.deepStrictEqual(JSON.parse(saved.aux).items,['oil'],'Done: the page kept');
// an earlier step's Back cancels too
v.bcPages='';const before2=now();
page.bcEdit={hmi:'ID7',page:'torque',display:'cluster',snap:page.bcSnap('cluster')};page.open='rlDesign';page.choose(1);assert.strictEqual(page.open,'auxMode');page.back();
assert.strictEqual(page.open,'bc');assert.deepStrictEqual(now(),before2,'an earlier step: cancelled as well');assert(!v.bcPages);
// a drive mode's own screen: the same
page.modeEdit('cluster','sport');page.bcLayout();assert.strictEqual(page.open,'layout');assert(ids().some(x=>x.id==='done'));hit('done');assert.strictEqual(page.open,'modes');
assert(JSON.parse(v.clusterModeSetup).sport.screen,'Done: the mode\'s screen kept');
const ms=v.clusterModeSetup;page.modeEdit('cluster','eco');page.bcLayout();page.adjust(0,1);hit('back');assert.strictEqual(page.open,'modes');assert.strictEqual(v.clusterModeSetup,ms,'Back: nothing kept');
// the labels
const label=o=>{page.open=o;return page.backLabel();};
['weather','rest','pdc','navDest','bc','modes','qrLogs','launch','door','turn'].forEach(o=>assert.notStrictEqual(label(o),'Back',o+': Done'));
['auxMode','auxSelect','rlDesign','myPicQr','gong','greetSounds','position','arTurn','layoutPresets'].forEach(o=>assert.strictEqual(label(o),'Back',o+': Back'));
page.open=null;assert.strictEqual(page.backLabel(),'Back','a submenu: Back');
console.log('PASS: Done buttons (1.6.22): a BC page / drive mode: Done keeps it, Back cancels it; settings screens end with Done');
