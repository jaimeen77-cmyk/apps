'use strict';
// 1.6.63 (the user: the headway is another feature, and the lane screen had too much on it): the lead-car headway has its
// own row in HUD lamps, right under Lane lines; the cut-in and pedestrian warnings (1.4.41) and the line warning are in
// Lane lines, More settings.
// Usage: node lanes-headway.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});values.hudLaneLines='on';
const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');page.selectTab(0);
page.sub='hudLamps';assert.deepStrictEqual(page.keys().slice(0,2),['hudLaneLines','hudHeadway']);assert(!page.keys().includes('hudRoadAlerts'));
const live={laneLines:{helper:'connected',rx:120,lines:2,visibility:3,now:{left:{y:1.7,type:'dashed',color:'white',margin:0.6},right:{y:-1.6,type:'solid',color:'white',margin:0.5},width:3.3}}};
const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',live);for(const t of cv.targets)assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520,'on the screen: '+t.id);return cv.targets;};
const tap=id=>{const t=draw().find(x=>x.id===id);assert(t,'no '+id);(t.run||t.act)();};
page.activate(page.keys().indexOf('hudLaneLines'));assert.strictEqual(page.open,'laneLines');
// no two targets overlap on the screens
const apart=()=>{const ts=draw();for(let i=0;i<ts.length;i++)for(let j=i+1;j<ts.length;j++){const a=ts[i],b=ts[j];assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id);}};
apart();tap('lanes-more');assert.strictEqual(page.open,'laneMore');apart();
tap('lanes-road-off');assert.strictEqual(values.hudRoadAlerts,'off','the cut-in and pedestrian warnings set here too');tap('lanes-road-on');assert.strictEqual(values.hudRoadAlerts,'on');
// (1.4.41, the user) the last row: Lane line warning Off / 1 / 5 / 10 cm (5 by default; the old low / normal carried over)
{const D=require(root+'/display-config'),n=v=>{const o={};D.normalize({hudLaneSensitivity:v},o);return o.hudLaneSensitivity;};
 assert.deepStrictEqual([n(undefined),n('low'),n('normal'),n('off'),n('1'),n('10'),n('x')],['5','5','10','off','1','10','5']);
 tap('lanesens-1');assert.strictEqual(values.hudLaneSensitivity,'1');tap('lanesens-10');assert.strictEqual(values.hudLaneSensitivity,'10');tap('lanesens-off');assert.strictEqual(values.hudLaneSensitivity,'off');
 // the distance it warns at: amber after 0.7 s within 1 / 5 / 10 cm of the line (the red over the line whatever it is)
 const {LaneLines}=require(root+'/lane-lines'),L=new LaneLines(()=>0,()=>{const e=new (require('events').EventEmitter)();e.destroy=()=>{};return e;});
 const lv=(m,sens)=>{L.held=null;L.levelHeld('right',{margin:m},false,0,{sensitivity:sens,speed:60});return L.levelHeld('right',{margin:m},false,800,{sensitivity:sens,speed:60});};
 assert.strictEqual(lv(0.03,'1'),'ok');assert.strictEqual(lv(0.005,'1'),'near');assert.strictEqual(lv(0.08,'5'),'ok');assert.strictEqual(lv(0.04,'5'),'near');assert.strictEqual(lv(0.08,'10'),'near');assert.strictEqual(lv(0.12,'10'),'ok');
 assert.strictEqual(lv(0.005,'off'),'ok','off: no amber');assert.strictEqual(lv(-0.02,'off'),'over','over the line: red still');}
page.back();assert.strictEqual(page.open,'laneLines','More settings: back to Lane lines');page.back();assert.strictEqual(page.open,null);
apart();page.activate(page.keys().indexOf('hudHeadway'));assert.strictEqual(page.open,'headway','its own row');tap('headway-detail');assert.strictEqual(values.hudHeadway,'detail');tap('headway-simple');assert.strictEqual(values.hudHeadway,'simple');
page.back();assert.strictEqual(page.open,null,'back to HUD lamps');assert.strictEqual(page.sub,'hudLamps');
console.log('PASS: the lead-car headway and the cut-in / pedestrian warnings each in its place: the headway a row of HUD lamps, the warnings in Lane lines, More settings');
