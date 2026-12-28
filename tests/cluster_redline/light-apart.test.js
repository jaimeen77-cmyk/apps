'use strict';
// 1.7.34 (a user: the traffic light is switched off, yet it goes on showing): its screen sets the common screen only, and a drive
// mode or BC page set up by itself keeps its own. The screen names them, and one button sets them the same.
const assert=require('assert'),path=require('path'),fs=require('fs'),js=path.join(path.resolve(process.argv[2]),'source/javascript'),R=f=>require(path.join(js,f));
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),P=R('policy'),BF=R('bc-features'),BC=R('bc-follow'),M=require('./screens-menu');
const schema=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8')).settings,NAME={sport:'SPORT',comfort:'COMFORT',eco:'ECO_PRO'},RED={sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'redline'},other:{out:'comfort'}},same=assert.strictEqual;
function car(o){
 const v={};schema.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{bcHmi:'ID7',bcIndex:2,hudDesign:'rl-standard',hudModeSetup:JSON.stringify(RED)},o);const L=[];
 const st={schema,get:k=>v[k],set:(k,x)=>{if(v[k]===x)return;v[k]=x;L.forEach(f=>f(k,x));},setMany:c=>Object.keys(c).forEach(k=>st.set(k,c[k])),onChange:f=>L.push(f)},p=new SettingsPage(st,()=>{},'t'),texts=[];BC.setNow({cluster:false,hud:false});
 const draw=()=>{texts.length=0;const cv=new Canvas(1600,520),t=cv.text;cv.text=function(s,...a){texts.push(String(s));return t.call(this,s,...a);};p.draw(cv,'',{});return cv.targets;},find=id=>draw().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,'no '+id);(t.act||t.run)();};
 const at=m=>{const raw={};Object.keys(P.DEFAULTS).forEach(k=>{raw[k]=v[k];});return new BF.PageFeatures({schema:()=>schema,defaults:P.DEFAULTS,settings:P.settings}).use(raw,P.settings(raw),NAME[m]).base;};
 return {v,p,st,find,tap,at,light:()=>{p.bcEdit=null;p.selectTab(3);p.activate(p.keys().indexOf('hudTrafficLight'));same(p.open,'light');},said:()=>{draw();return texts.join('|');}};}

// the report: Sport set up by itself with the light on, then the light switched off on its screen
{const c=car();M.step(c.p,'place','hud','mode-sport');c.st.set('hudWeather','always');c.tap('done');const sport=()=>JSON.parse(c.v.hudModeSetup).sport.screen;
 c.light();assert(!c.find('apart-same'),'the same everywhere: nothing said');
 c.tap('light-off');same(c.at('comfort').hudTrafficLight,'off');same(c.at('sport').hudTrafficLight,'on','it goes on showing in Sport');
 assert(/켜져 있음: 스포츠\|/.test(c.said()+'|'),c.said());const was=sport();
 c.tap('apart-same');same(c.at('sport').hudTrafficLight,'off');same(c.at('sport').hudWeather,'always','the rest stays its own');assert(!c.find('apart-same'));
 const is=sport();delete is.features.v.hudTrafficLight;delete was.features.v.hudTrafficLight;assert.deepStrictEqual(is,was);
 // and on again
 c.tap('light-on');same(c.at('sport').hudTrafficLight,'off');assert(/꺼져 있음: 스포츠\|/.test(c.said()+'|'));c.tap('apart-same');same(c.at('sport').hudTrafficLight,'on');
 // a mode on the stock display shows nothing of the app: not named
 c.tap('light-off');const all=JSON.parse(c.v.hudModeSetup);all.sport.out='stock';c.st.set('hudModeSetup',JSON.stringify(all));assert(!c.find('apart-same'));}

// a BC page with its own features, named only while a drive mode shows the BC pages
{const page=BC.PAGES.ID7[1][0],pages=JSON.stringify({ID7:{[page]:{kind:'redline',design:'rl-arc',features:{v:{},set:2,left:[]}}}}),bc=o=>car(Object.assign({hudTrafficLight:'off',bcHudPages:pages},o));
 const c=bc({hudModeSetup:JSON.stringify(Object.assign({},RED,{eco:{out:'bc'}}))});c.light();assert(/켜져 있음: BC 2번\|/.test(c.said()+'|'),c.said());c.tap('apart-same');same(JSON.parse(c.v.bcHudPages).ID7[page].features.v.hudTrafficLight,'off');assert(!c.find('apart-same'));
 const d=bc();d.light();assert(!d.find('apart-same'));}

// a favourite shown in a mode: named, kept as registered
{const c=car({hudTrafficLight:'off',favorite1:JSON.stringify({version:2,values:{hudTrafficLight:'on'}}),hudModeSetup:JSON.stringify(Object.assign({},RED,{sport:{out:'fav1'}}))}),was=c.v.favorite1;c.light();assert(/켜져 있음: 즐겨찾기 1\|/.test(c.said()+'|'),c.said());assert(!c.find('apart-same'));same(c.v.favorite1,was);}
console.log('light-apart ok');
