'use strict';
// 1.4.41 (the user: too many items in HUD lamps): the lead-car headway is set inside the Lane lines screen (its mode, and
// Headway settings for the rest), and HUD lamps no longer lists it.
// Usage: node lanes-headway.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});
const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');page.selectTab(0);
page.sub='hudLamps';assert(!page.keys().includes('hudHeadway'),'not in HUD lamps');assert(page.keys().includes('hudLaneLines'));
const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});for(const t of cv.targets)assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520,'on the screen: '+t.id);return cv.targets;};
const tap=id=>{const t=draw().find(x=>x.id===id);assert(t,'no '+id);(t.run||t.act)();};
page.activate(page.keys().indexOf('hudLaneLines'));assert.strictEqual(page.open,'laneLines');
// no two targets overlap on the screen
{const ts=draw();for(let i=0;i<ts.length;i++)for(let j=i+1;j<ts.length;j++){const a=ts[i],b=ts[j];assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id);}}
tap('lanes-headway-detail');assert.strictEqual(values.hudHeadway,'detail');tap('lanes-headway-off');assert.strictEqual(values.hudHeadway,'off');
tap('lanes-headway-more');assert.strictEqual(page.open,'headway','Headway settings: its own screen');tap('headway-simple');assert.strictEqual(values.hudHeadway,'simple');
page.back();assert.strictEqual(page.open,'laneLines','back to Lane lines');
console.log('PASS: the lead-car headway set inside Lane lines (its mode, Headway settings, back), not listed in HUD lamps');
