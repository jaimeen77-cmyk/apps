'use strict';
// (1.5.38, the user) the Calm clock's page: its colours and the clock time (Korea UTC+9 / the head unit's), in Car settings since 1.7.74
const assert=require('assert'),path=require('path');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),UI=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(s=>values[s.key]=s.default);values.hudDesign='rl-calm';values.clockZone='utc9';
const page=new UI.SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'ko');page.tab=1;page.open='auxMode';
const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets.targets||cv.targets;};
assert(draw().some(x=>(x.id||x.name||x.key)==='calm-tone')&&!draw().some(x=>(x.id||x.name||x.key)==='calm-zone'),'the colours only');
// (1.7.74) the clock time is one for the car: Car settings
page.carGo('cgCar','clockZone');page.activate();assert.strictEqual(page.open,'clockZone');assert.strictEqual(page.choice,0,'on what is set');
page.choose(1);assert.strictEqual(values.clockZone,'auto','the head unit time');page.choose(0);assert.strictEqual(values.clockZone,'utc9','again: Korea');
console.log('calm-clock-zone ok');
