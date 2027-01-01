'use strict';
// 1.6.105 (the user: nixie tube digits, a button like the M mark's; thicker and brighter by day, thin and soft after sunset): the large
// white figures of the HUD only, a warning's red one stays plain, nothing moves, each BC page and drive mode its own switch.
const assert=require('assert'),path=require('path');if(!process.argv[2]){console.log('SKIP: nixie needs a built stage');process.exit(0);}
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),NX=require(root+'/nixie'),HUD=require(root+'/hud-compose'),RL=require(root+'/redline-hud'),EV=require(root+'/evening'),D=require(root+'/display-config'),{settings}=require(root+'/policy'),{Canvas}=require(root+'/kit/canvas'),{SettingsPage}=require(root+'/settings-ui'),BC=require(root+'/bc-follow'),spec=require(root+'/kit/app-spec.json');
const AUX=JSON.stringify({mode:'values',items:['boost','torque','outside','oil']}),state=(design,on,night,o)=>Object.assign({renderRpm:true,rpm:5290,gear:'S4',mode:'SPORT',torqueNm:300,now:1e6,config:settings(Object.assign({hudDesign:design,hudAuxConfig:AUX,hudAnimation:'on'},on===undefined?{}:{hudRlNixieHidden:!on})),aux:{night,boost:1.1,oil:96,coolant:90,outside:18,speedNow:62,gLat:.3,gLong:.2,gforce:.4}},o),px=(...a)=>Buffer.from(HUD.draw(state(...a)).d);
const all=['own'].concat(RL.stylesFor('hud',{hudAnimation:'on'}).map(x=>'rl-'+x)),NONE=['classic','compass','arnav','music','none'].map(x=>'rl-'+x);
// off at first; on, the picture changes where there are such figures, by day and at night
assert.strictEqual(D.nixieOn(settings({})),false);
for(const d of all){const off=px(d,false,0);assert(px(d,undefined,0).equals(off),d);const day=px(d,true,0),night=px(d,true,1);
 if(NONE.includes(d)){assert(day.equals(off)&&night.equals(off),d+' has none');continue;}assert(!day.equals(off),d+' changes');assert(!night.equals(day),d+': day and night');assert(px(d,true,undefined).equals(day),'not known: as by day');}
// brighter by day: the light of the figures
const light=b=>{let s=0;for(let i=0;i<b.length;i+=4)s+=(b[i]*.2126+b[i+1]*.7152+b[i+2]*.0722)*b[i+3]/255;return s;};assert(light(px('rl-standard',true,0))>light(px('rl-standard',true,1))*1.03);
// (1.7.59, the user: not on the 80s digital, Ramp and Dial gears) every layout that shows a gear has it as a nixie figure, a red one on the limiter as before
{let n=0;const gearPx=(d,o)=>{const a=px(d,false,0,Object.assign({gear:'S4'},o)),b=px(d,false,0,Object.assign({gear:'S7'},o)),c=px(d,true,0,Object.assign({gear:'S4'},o));let g=0,ch=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i]){g++;if(a[i]!==c[i])ch++;}return [g,ch];};
 for(const d of all){const [g,ch]=gearPx(d,{rpm:3000});if(!g)continue;n++;assert(ch>g*.5,d+': the gear '+ch+' of '+g);}assert(n>=15,String(n));
 for(const d of ['rl-digital','rl-ramp','rl-dial']){const [a,b]=[false,true].map(on=>HUD.draw(state(d,on,0,{gear:'S4',rpm:7000,shift:true,flash:true})).d);let r=0,same=0;for(let i=0;i<a.length;i+=4)if(a[i]>200&&a[i+1]<90&&a[i+2]<90&&a[i+3]===255){r++;if(b[i]===a[i]&&b[i+1]===a[i+1])same++;}assert(r>500&&same===r,d+': red as before '+same+' of '+r);}}
// no part moves
for(const d of all){const box=on=>{const c=state(d,on,0).config;return JSON.stringify(D.partsFor('hud',c).map(p=>d==='own'?p.key:RL.partAt(c,RL.rect(c,{x:0,y:0,w:600,h:180,tw:800,th:480},'hud'),'hud',{x:0,y:0,w:600,h:180,tw:800,th:480},p.key)));};assert.strictEqual(box(true),box(false),d);}
// a warning's figure, a coloured or grey one, a readout and a word stay plain
const red=(d,o)=>{const a=HUD.draw(state(d,false,0,o)),b=HUD.draw(state(d,true,0,o));return [a,b];};
{const [a,b]=red('rl-standard',{rpm:7000,shift:true,flash:true});let n=0,same=0;for(let i=0;i<a.d.length;i+=4)if(a.d[i]>240&&a.d[i+1]<90&&a.d[i+3]===255){n++;if(b.d[i]===a.d[i]&&b.d[i+1]===a.d[i+1])same++;}assert(n>500);assert.strictEqual(same,n,'every red pixel as before');}
{const [a,b]=red('own',{rpm:6500,shift:true,flash:true,gear:'--'});assert(a.d.length===b.d.length);}
assert(NX.mine('5200',40,'#ffffff','rpm')&&NX.mine('S4',84,'#f4f7fb','gear')&&NX.mine('23:26',60,'#ffffff','clock')&&NX.mine('----',40,'#ffffff','rpm'));
assert(!NX.mine('5200',40,'#ff2a2a','rpm')&&!NX.mine('5200',40,'#ffd522','rpm')&&!NX.mine('5200',40,'#9aa6b6','rpm')&&!NX.mine('300',40,'#ffffff','readB')&&!NX.mine('62 km/h',40,'#ffffff','speed')&&!NX.mine('KNOCK',40,'#ffffff','alert'));
for(const ch of '0123456789PRNDSM-:'){const g=NX.glyph(ch,20,40,0).cv;let n=0;for(let i=3;i<g.d.length;i+=4)if(g.d[i]>200)n++;assert(n>8,ch+' is drawn');}
// the retained picture (as in the car) follows the switch and the night without another change
{const K=require(root+'/render-state');for(const d of ['own','rl-standard','rl-calm']){const k=(on,n)=>K.key(state(d,on,n),'hud');assert.notStrictEqual(k(true,0),k(false,0));assert.notStrictEqual(k(true,0),k(true,1),d);assert.strictEqual(k(true,0),k(true,.05),'in quarters');
 const cache=HUD.createCache(),show=(on,n)=>{const s=state(d,on,n);Object.defineProperty(s,'renderCache',{value:cache});return Buffer.from(HUD.draw(s).d);};show(false,0);for(const [on,n] of [[true,0],[true,1],[false,0]]){const kept=show(on,n),c2=HUD.createCache(),s=state(d,on,n);Object.defineProperty(s,'renderCache',{value:c2});assert(kept.equals(Buffer.from(HUD.draw(s).d)),d+' '+on+n);}}}
// the sun, whatever Evening mode is
{EV.reset();const t=s=>Date.parse('2026-12-26T'+s+':00+09:00');assert.strictEqual(EV.night(t('13:00')),0);assert.strictEqual(EV.night(t('17:15')),.5);assert.strictEqual(EV.night(t('22:00')),1);assert.strictEqual(EV.night(t('09:00')),0);assert.strictEqual(EV.current().key,'');EV.reset();}
// the button, a BC page's and a drive mode's own
{const v={},L=[];spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{allHudOutput:'bc',sportHudOutput:'redline',bcHmi:'ID7',bcPages:'',bcHudPages:'',bcIndex:0,hudDesign:'rl-standard'});
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.forEach(f=>f(k,x));},onChange:f=>L.push(f)};BC.setNow({cluster:false,hud:false});
 const signals={loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})},page=new SettingsPage(st,()=>{},'t'),f=page.bcFollow=new BC.BcFollow({settings:st,signals,clock:()=>0,apply:(values,dd)=>{const o=Object.assign({},values);delete o[dd+'Design'];page.setValues(Object.assign(values[dd+'Design']?page.designSwitch(values[dd+'Design'],dd):{},o));}});
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},tap=id=>{const t=scr().find(t=>t.id===id);assert(t,id);(t.run||t.act)();},on=()=>D.nixieOn(settings(v));
 const M=require('./screens-menu'),design=()=>M.step(page,'design','hud','mode-common');design();tap('rl-nixie');assert(on());tap('rl-arc');assert(on(),'stays on with another layout');design();
 {const t=scr().filter(t=>/^rl-|^back/.test(t.id));t.forEach((a,i)=>t.slice(i+1).forEach(b=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' over '+b.id)));}
 tap('rl-nixie');assert(!on());page.back();v.hudDesign='rl-music';design();assert(!scr().some(t=>t.id==='rl-nixie'),'not on Music');page.back();v.hudDesign='rl-standard';
 M.step(page,'design','cluster','mode-sport');assert(!scr().some(t=>t.id==='rl-nixie'),'the HUD only');page.back();
 const edit=(p,want)=>{M.step(page,'design','hud','page-'+p);if(want!==on())tap('rl-nixie');tap('rl-standard');tap('done');};
 edit('trip',true);assert(!on(),'the common screen as it was');edit('media',false);BC.setNow({cluster:false,hud:true});f.here('trip');assert(on(),'on that page');f.here('media');assert(!on());f.here('trip');assert(on());BC.setNow({cluster:false,hud:false});assert(!on(),'off again as BC mode ends');
 M.step(page,'design','hud','mode-sport');tap('rl-nixie');tap('rl-standard');tap('done');assert(!on());assert.strictEqual(page.decoValues({d:'hud',kind:'mode',group:'sport'}).hudRlNixieHidden,false,'the drive mode\'s own');f.stop();}
console.log('PASS: nixie digits: the large white HUD figures only, day and night, warnings as before, each page and mode its own switch');
