'use strict';
// (1.5.38, the user) the Calm clock's page: its colours and the clock time (Korea UTC+9 / the head unit's), in Car settings since 1.7.74
const assert=require('assert'),path=require('path');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),UI=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const values={};spec.settings.forEach(s=>values[s.key]=s.default);values.hudDesign='rl-calm';values.clockZone='utc9';
const page=new UI.SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'ko');page.tab=1;page.open='auxMode';
const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets.targets||cv.targets;};
assert(draw().some(x=>(x.id||x.name||x.key)==='calm-tone')&&!draw().some(x=>(x.id||x.name||x.key)==='calm-zone'),'the colours only');
// (1.8.6) a button to its place there
const go=draw().find(x=>(x.id||x.name||x.key)==='go-clockZone');assert(go,'the way to the clock time');const act=go.action||go.act||go.run||go.fn;assert.strictEqual(typeof act,'function');act();assert(page.sub==='cgCar'&&page.keys()[page.focus]==='clockZone','on the clock time');page.tab=1;page.sub=null;page.open='auxMode';
// (1.7.74) the clock time is one for the car: Car settings
page.carGo('cgCar','clockZone');page.activate();assert.strictEqual(page.open,'clockZone');assert.strictEqual(page.choice,0,'on what is set');
page.choose(1);assert.strictEqual(values.clockZone,'unit','the head unit time');page.choose(0);assert.strictEqual(values.clockZone,'utc9','again: Korea');
// (1.8.6) nobody's choice ('auto', the default) is the edition's own time, whatever wrote it: the reset, a favourite, a settings file
{const P=require(root+'/policy'),D=require(root+'/display-config'),ST=require(root+'/setup-transfer'),own=require(root+'/strings').language()==='ko'?'utc9':'unit',at=new Date('2027-01-02T04:34:00Z');
 const mk=()=>{const v={};spec.settings.forEach(s=>v[s.key]=s.default);return {v,p:new UI.SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)},null,'ko')};};
 const is=(v,z,why)=>{const c=P.settings(v);assert.strictEqual(c.clockZone,z,why);assert.strictEqual(P.settings(Object.assign({},c,{powerUnit:'kW'})).clockZone,z,why+', read again');if(z==='utc9')assert.strictEqual(D.clockText(c,at),'13:34',why);};
 let a=mk();is(a.v,own,'never set');a.p.resetAll(1000);a.p.resetAll(2000);is(a.v,own,'after the reset');
 a=mk();a.v.favorite1=a.p.favText(a.p.favNowValues(),Date.now());a.v.hudDesign='rl-calm';assert(a.p.loadFavorite(1));is(a.v,own,'a favourite');
 const list=ST.keys(spec.settings,P.DEFAULTS),of=k=>P.DEFAULTS[k],f=ST.parse(JSON.stringify(ST.pack(list,k=>mk().v[k],of,'x',0)),list,of);is(ST.target(f,list,of,true,false),own,'a settings file');
 a=mk();a.v.clockZone='unit';a.v.favorite1=a.p.favText(a.p.favNowValues(),Date.now());a.v.clockZone='utc9';a.p.loadFavorite(1);is(a.v,'unit','the head unit time by hand is kept');}
console.log('calm-clock-zone ok');
