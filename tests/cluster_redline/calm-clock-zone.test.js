'use strict';
// (1.5.38, the user) the Calm clock's page: its colours and the clock time (Korea UTC+9 / the head unit's) side by side
const assert=require('assert'),path=require('path');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),UI=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(s=>values[s.key]=s.default);values.hudDesign='rl-calm';values.clockZone='utc9';
const page=new UI.SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'ko');page.tab=1;page.open='auxMode';
const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets.targets||cv.targets;};
let t=draw();const find=id=>t.find(x=>x.id===id||x.name===id||x.key===id);
const zone=find('calm-zone'),tone=find('calm-tone');assert(zone&&tone,'both buttons');assert(zone.x>=tone.x+tone.w,'side by side');
zone.act();assert.strictEqual(values.clockZone,'auto','pressed: the head unit time');
t=draw();const z2=find('calm-zone');z2.act();assert.strictEqual(values.clockZone,'utc9','again: Korea');
console.log('calm-clock-zone ok');
