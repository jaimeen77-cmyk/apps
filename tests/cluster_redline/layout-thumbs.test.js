'use strict';
// 1.5.19 / 1.5.20 (the user: keep the layout pictures in the layout list, draw them again less; 1.5.20: from a fixed sample): a picture's layer key holds only
// what it can show (its display's settings, the engine's): a change on the other display or in the app's bookkeeping
// draws none of the 21 again; a change on its display does.
// Usage: node layout-thumbs.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),G=require(root+'/kit/gauges'),spec=require(root+'/kit/app-spec.json');
const keys=[];const orig=G.layer;G.layer=function(key){keys.push(key);return orig.apply(this,arguments);};
const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});v.hudDesign='rl-standard';
const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};
const p=new SettingsPage(st,()=>{},spec.version);p.selectTab(1);p.open='rlDesign';
const {Recorder}=require(root+'/kit/record');
const draw=()=>{keys.length=0;const r=new Recorder(1600,520);p.draw(r);return keys.filter(k=>/^redline-preview\|(rl|jam)\|/.test(k));};
const first=draw();assert(first.length>=10,'the pictures are drawn as layers: '+first.length);
assert.deepStrictEqual(draw(),first,'drawn again: the same layers');
v.clusterRpmGaugeOffsetX=(v.clusterRpmGaugeOffsetX||0)+30;v.displaySettingsRevision=(v.displaySettingsRevision||0)+1;v.layoutPreview='hud:Design@1';
assert.deepStrictEqual(draw(),first,'a cluster setting and the bookkeeping: the same layers (nothing drawn again)');
// (1.5.20, the user: the app closes going back and forth in the settings) drawn from a fixed sample: a HUD setting draws none again either
v.hudRpmGaugeOffsetX=(v.hudRpmGaugeOffsetX||0)+30;v.hudAuxConfig=JSON.stringify({mode:'gauges',items:['coolant','gearbox']});v.maxRpm=(v.maxRpm||7000)+500;
assert.deepStrictEqual(draw(),first,'a HUD setting: the same layers (1.5.20: a fixed sample)');
v.hudAlertStyle=v.hudAlertStyle==='bar'?'circle':'bar';assert.deepStrictEqual(draw(),first,'the alert style: the same');
console.log('PASS: layout pictures drawn once from a fixed sample: kept across every settings change');
