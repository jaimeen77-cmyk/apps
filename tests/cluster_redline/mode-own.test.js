'use strict';
// 1.7.9 (the user, from mock-ups): the screen all drive modes share, and a mode's own; (1.7.26) wholly apart once set up. What a mode keeps, what it
// follows, the screens saved by the versions before, the cluster's giving way to Waze by mode, one screen to other modes, a
// phone's screen taken over and back, the common screen set up while a BC page shows, the notice.
const assert=require('assert'),path=require('path'),fs=require('fs'),js=path.join(path.resolve(process.argv[2]),'source/javascript'),R=f=>require(path.join(js,f));
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),P=R('policy'),D=R('display-config'),BF=R('bc-features'),BC=R('bc-follow'),PS=R('phone-screens'),SP=R('spread'),{Outputs}=R('outputs'),M=require('./screens-menu');
const schema=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8')).settings,NAME={sport:'SPORT',comfort:'COMFORT',eco:'ECO_PRO',other:'ADAPTIVE'},RED={sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'redline'},other:{out:'comfort'}};
const dof=k=>{const s=schema.find(x=>x.key===k);return s&&s.default!==undefined?s.default:P.DEFAULTS[k];},feat=BF.keys(schema,P.DEFAULTS),KEYS=PS.keys(schema,P.DEFAULTS);
function car(o){
 const v={};schema.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{clusterMenu:'on',bcHmi:'ID7',bcIndex:2,hudModeSetup:JSON.stringify(RED),clusterModeSetup:JSON.stringify(RED)},o);const L=[];
 const st={schema,get:k=>v[k],set:(k,x)=>{if(v[k]===x)return;v[k]=x;L.forEach(f=>f(k,x));},setMany:c=>Object.keys(c).forEach(k=>st.set(k,c[k])),onChange:f=>L.push(f)},p=new SettingsPage(st,()=>{},'t');BC.setNow({cluster:false,hud:false});
 const f=p.bcFollow=new BC.BcFollow({settings:st,signals:{loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})},apply:M.apply(p)});f.editing=d=>p.bcEdit&&p.bcEdit.display===d?p.bcEdit.snap||{}:null;
 const live={phoneScreens:{on:true,list:PS.checkList([{id:'a',name:'야간',small:false,savedAt:1798174800000,values:Object.assign(PS.valuesOf(KEYS,()=>undefined,dof),{hudDesign:'rl-calm',hudWeather:'always'})}],KEYS,dof,PS.choicesOf(schema))}};
 const texts=[],draw=()=>{texts.length=0;const cv=new Canvas(1600,520),t=cv.text;cv.text=function(s,...a){texts.push(String(s));return t.call(this,s,...a);};p.draw(cv,'',live);return cv.targets;},find=id=>draw().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,'no '+id);(t.act||t.run)();};
 // what the background app shows in a drive mode
 const at=(m,d)=>{const raw={};Object.keys(P.DEFAULTS).forEach(k=>{raw[k]=v[k];});const base=P.settings(raw);return P.screenSettings(new BF.PageFeatures({schema:()=>schema,defaults:P.DEFAULTS,settings:P.settings}).use(raw,base,NAME[m]).base,d||'hud',NAME[m]);};
 const own=(g,d)=>JSON.parse(v[(d||'hud')+'ModeSetup'])[g],change=(d,what,o)=>{M.step(p,'place',d,what);Object.keys(o).forEach(k=>st.set(k,o[k]));tap('done');assert.strictEqual(p.open,'deco');};
 return {v,p,f,st,draw,find,tap,at,own,change,said:()=>{draw();return texts.join('|');},end:()=>{f.stop();BC.setNow({cluster:false,hud:false});}};}
const same=assert.strictEqual,eq=assert.deepStrictEqual;

// 1. (1.7.26, the user: "a mode set up by itself keeps to itself, only the ones on the common screen take the common screen's") set up
// once, a mode is whole and follows nothing; one never set up follows; the common screen and the other modes stay
{const c=car({hudDesign:'rl-standard',hudWeather:'always',hudHeadway:'simple'});
 c.change('hud','mode-sport',{hudWeather:'off',hudRlGearOffsetX:20});same(c.own('sport').over,undefined);assert(c.own('sport').screen.features);
 same(c.v.hudWeather,'always');same(c.v.hudRlGearOffsetX||0,0);eq([c.at('sport').hudWeather,c.at('sport').hudHeadway,c.at('comfort').hudWeather],['off','simple','always']);
 const is=()=>[c.at('sport').hudDesign].concat(KEYS.map(k=>c.at('sport')[k])),kept=JSON.stringify(is());
 // the common screen changed later, its layout too: nothing of it comes into Sport
 c.change('hud','mode-common',{hudHeadway:'detail',hudWeather:'change',hudRlRpmOffsetX:30,hudRlGearOffsetX:-10});same(JSON.stringify(is()),kept);eq([c.at('comfort').hudWeather,c.at('comfort').hudHeadway,c.at('comfort').hudRlGearOffsetX],['change','detail',-10]);
 c.st.setMany(c.p.designSwitch('rl-arc','hud'));same(JSON.stringify(is()),kept);same(c.at('comfort').hudDesign,'rl-arc');
 // a layout of its own, a place on it: what it had stays
 M.step(c.p,'design','hud','mode-sport');c.tap('rl-digital');c.change('hud','mode-sport',{hudRlGearOffsetX:7});eq([c.at('sport').hudDesign,c.at('sport').hudRlGearOffsetX,c.at('sport').hudHeadway,c.at('sport').hudWeather],['rl-digital',7,'simple','off']);
 // said on the first screen and in its menu; follow the common screen, pressed twice
 c.p.selectTab(1);c.draw();M.open(c.p,'hud','mode-sport');assert(/공통을 따르지 않음/.test(c.said()),c.said());c.tap('deco-follow');assert(c.own('sport').screen);c.tap('deco-follow');eq(c.own('sport'),{out:'redline'});same(c.at('sport').hudDesign,'rl-arc');assert(!c.find('deco-follow'));
 // set up and put back as the common one is before Done: it goes on following
 c.change('hud','mode-sport',{hudWeather:'off'});c.tap('deco-follow');c.tap('deco-follow');M.step(c.p,'place','hud','mode-sport');c.st.set('hudWeather','off');c.st.set('hudWeather','change');c.tap('done');eq(c.own('sport'),{out:'redline'});c.end();}

// 1b. the modes kept as differences by 1.7.9 to 1.7.25: whole from the first look at the settings, as they show now
for(const over of [{at:'rl-standard',v:{hudWeather:'off',hudRlGearOffsetX:20}},{at:'rl-arc',v:{hudRlGearOffsetX:20,hudTpms:'on'}},{at:'rl-standard',d:1,v:{hudDesign:'rl-digital',hudAlertStyle:'bar',hudRlGearOffsetX:7,hudHeadway:'detail'}},{at:'rl-standard',v:{hudWeather:null}}]){
 const c=car({hudDesign:'rl-standard',hudWeather:'always',hudHeadway:'simple',hudWeatherOffsetX:12,hudRlRpmOffsetX:30,hudModeSetup:JSON.stringify(Object.assign({},RED,{sport:{out:'redline',over},eco:{out:'bc',over}}))}),is=m=>JSON.stringify([c.at(m).hudDesign].concat(KEYS.map(k=>c.at(m)[k])));
 const was=is('sport'),com=is('comfort');c.draw();const text=c.v.hudModeSetup;assert(!/"over"/.test(text)&&c.own('sport').screen.features);same(c.own('eco').out,'bc');eq(c.own('comfort'),{out:'redline'});same(is('sport'),was);same(is('comfort'),com);
 c.draw();same(c.v.hudModeSetup,text,'once');c.change('hud','mode-common',{hudHeadway:'off',hudWeather:'change',hudRlRpmOffsetX:-5,hudWeatherOffsetX:-40});same(is('sport'),was);assert(is('comfort')!==com);same(c.v.hudModeSetup,text);
 // a setup of the versions before, taken in while the settings are open
 c.st.set('hudModeSetup',JSON.stringify(Object.assign({},RED,{comfort:{out:'redline',over}})));const in_=is('comfort');c.draw();assert(!/"over"/.test(c.v.hudModeSetup));same(is('comfort'),in_);c.end();}

// 2. every step opened and left with Done, in every screen: nothing is written
{const whole={design:'rl-gg',aux:'{"mode":"off","items":[]}',alert:'bar',layout:{hudRpmGaugeOffsetX:22}};
 const c=car({hudDesign:'rl-standard',hudWeather:'always',hudRlGearWidthScale:120,hudModeSetup:JSON.stringify(Object.assign({},RED,{sport:{out:'redline',screen:Object.assign({features:{v:{hudWeather:'off'}}},whole)},comfort:{out:'redline',screen:whole}})),bcHudPages:JSON.stringify({ID7:{trip:Object.assign({kind:'redline'},whole)}}),clusterYieldGuidance:'nosport'});
 same(c.v.hudRlGearHeightScale,undefined);const first=JSON.stringify(['sport','comfort'].map(g=>feat.map(k=>c.at(g)[k])));c.draw();same(JSON.stringify(['sport','comfort'].map(g=>feat.map(k=>c.at(g)[k]))),first);const was=['hudModeSetup','clusterModeSetup','bcPages','bcHudPages'].map(k=>c.v[k]),look=JSON.stringify(['sport','comfort','eco','other'].map(g=>[c.at(g),c.at(g,'cluster')]));
 for(const d of ['hud','cluster'])for(const w of c.p.decoHome(d==='hud'?1:2).filter(k=>/^(mode|page)-/.test(k))){for(const s of ['design','aux','place']){M.step(c.p,s,d,w);c.p.bcSave();}
  c.p.back();same(c.p.open,null,'nothing changed: Back just leaves '+d+' '+w);}
 eq(['hudModeSetup','clusterModeSetup','bcPages','bcHudPages'].map(k=>c.v[k]),was);same(JSON.stringify(['sport','comfort','eco','other'].map(g=>[c.at(g),c.at(g,'cluster')])).replace(/"layoutPreview":"[^"]*",?/g,''),look.replace(/"layoutPreview":"[^"]*",?/g,''));
 // 3. the screens of the versions before: 1.7.4 to 1.7.8 whole (features too): stays whole and follows nothing; before 1.7.4 only
 // the layout: the features are the common ones of the first look at the settings, its own from then on (1.7.26)
 eq([c.at('sport').hudDesign,c.at('sport').hudWeather,c.at('comfort').hudDesign,c.at('comfort').hudWeather],['rl-gg','off','rl-gg','always']);
 c.change('hud','mode-sport',{hudHeadway:'detail'});assert(c.own('sport').screen.features&&!c.own('sport').over);c.change('hud','mode-common',{hudWeather:'change',hudTpms:'on'});eq([c.at('sport').hudWeather,c.at('sport').hudHeadway,c.at('sport').hudTpms],['off','detail',dof('hudTpms')]);
 c.change('hud','mode-comfort',{hudHeadway:'simple'});assert(c.own('comfort').screen.features&&!c.own('comfort').over);eq([c.at('comfort').hudDesign,c.at('comfort').hudRpmGaugeOffsetX,c.at('comfort').hudHeadway,c.at('comfort').hudWeather],['rl-gg',22,'simple','always']);
 M.open(c.p,'hud','mode-sport');assert(/공통을 따르지 않음/.test(c.said()),c.said());c.end();}

// 4. giving way to Waze: as it was set before, then by mode, only where Redline shows the map again
{const all=y=>{const c=car({clusterYieldGuidance:y}),r=D.MODE_GROUPS.map(g=>D.groupYield(c.p.config(),g));c.end();return r;};eq(all('off'),[false,false,false,false]);eq(all('phone'),[true,true,true,true]);eq(all('nosport'),[false,true,true,true]);
 const c=car({clusterYieldGuidance:'nosport'});M.open(c.p,'cluster','mode-comfort');c.tap('deco-waze');const cfg=()=>P.settings(c.v);eq(['SPORT','COMFORT','ECO_PRO','ADAPTIVE'].map(m=>D.wazeYield(cfg(),m)),[false,false,true,false],'the other modes as Comfort');same(c.own('comfort','cluster').waze,'off');
 M.open(c.p,'hud','mode-comfort');assert(!c.draw().some(t=>/waze|yield/i.test(t.id)),'the cluster only');
 // the outputs: released in Eco, not in Comfort
 const {EventEmitter}=require('events');class C extends EventEmitter{constructor(){super();this.ready=true;this.targets='map:1088x480,hud:800x480';this.n=0;}image(){return ++this.n;}pixels(){}showWhenSent(){}set(){}drop(){}close(){}}
 const pt={W:1088,H:480,draw:()=>({d:Buffer.alloc(64)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};for(const [m,want] of [[4,false],[7,true]]){const o=new Outputs(new C(),pt,Object.assign({},pt,{W:800,H:353}));o.policy.modeSample(m,0);o.policy.rpmSample(3000,1000);o.guidanceYield=true;same(o.tick(1000,Object.assign({appEnabled:true},c.v)).outputs.cluster.reason==='cluster_yield',want,'mode '+m);}
 // 5. the cluster: a mode's screen is its own at the first change; the same in other modes, their giving way as it was
 c.change('cluster','mode-sport',{clusterRlGearOffsetX:12});same(c.at('sport','cluster').clusterRlGearOffsetX,12);same(c.at('eco','cluster').clusterRlGearOffsetX||0,0);M.open(c.p,'cluster','mode-sport');c.tap('deco-copy');same(c.p.open,'copyTo');c.tap('copy-apply');assert(!c.own('eco','cluster').screen,'none chosen: nothing');c.tap('copy-eco');c.tap('copy-apply');same(c.p.open,'deco');
 same(c.at('eco','cluster').clusterRlGearOffsetX,12);same(c.at('comfort','cluster').clusterRlGearOffsetX||0,0);eq(['SPORT','COMFORT','ECO_PRO'].map(m=>D.wazeYield(cfg(),m)),[false,false,true]);c.end();}

// 6. taken over from the phone, for a mode, a BC page and the common screen; back to before, pressed twice
for(const [w,of] of [['mode-sport',c=>c.at('sport')],['page-trip',c=>c.p.decoCfg(c.p.decoValues({d:'hud',kind:'bc',hmi:'ID7',page:'trip'}))],['mode-common',c=>c.at('comfort')]]){
 const c=car({hudDesign:'rl-standard',hudWeather:'off'});c.change('hud',w,{hudRlGearOffsetX:15});const before=JSON.stringify([of(c),c.v.hudModeSetup,c.v.bcHudPages].map(x=>x&&x.hudDesign?feat.concat('hudDesign','hudRlGearOffsetX').map(k=>x[k]):x));
 M.open(c.p,'hud',w);c.tap('deco-phone');c.tap('phone-0');c.tap('back');same(c.p.open,'deco');same(of(c).hudDesign,'rl-calm',w);same(of(c).hudWeather,'always');if(w!=='mode-common')assert(/받은 화면 "야간"/.test(c.said()));
 c.tap('deco-before');same(of(c).hudDesign,'rl-calm');c.tap('deco-before');same(JSON.stringify([of(c),c.v.hudModeSetup,c.v.bcHudPages].map(x=>x&&x.hudDesign?feat.concat('hudDesign','hudRlGearOffsetX').map(k=>x[k]):x)),before,w+': as before');c.end();}

// 7. the common screen set up while a BC page shows on the HUD: the page stays, the common one is kept
{const c=car({hudDesign:'rl-standard',hudModeSetup:JSON.stringify(Object.assign({},RED,{other:{out:'bc'}})),bcHudPages:JSON.stringify({ID7:{trip:{kind:'redline',design:'rl-gg',aux:'{"mode":"off","items":[]}'}}})});BC.setNow({cluster:false,hud:true});c.f.here('trip');same(c.v.hudDesign,'rl-gg');
 M.step(c.p,'design','hud','mode-common');same(c.v.hudDesign,'rl-standard','shown to be changed');c.tap('rl-arc');same(c.v.hudDesign,'rl-gg','the page again');BC.setNow({cluster:false,hud:false});same(c.v.hudDesign,'rl-arc');c.end();}

// 8. Back in a menu, pressed twice: everything changed since it opened; the notice once, only where something was set before
{const c=car({hudDesign:'rl-standard',hudWeather:'off'});c.p.selectTab(1);assert(/그대로/.test(c.said()));c.change('hud','mode-common',{hudWeather:'always',hudRlGearOffsetX:9});M.step(c.p,'design');c.tap('rl-arc');c.p.back();same(c.p.open,'deco');same(c.v.hudDesign,'rl-arc');c.p.back();same(c.p.open,null);eq([c.v.hudDesign,c.v.hudWeather,c.v.hudRlGearOffsetX||0],['rl-standard','off',0]);assert(!/메뉴가 새로/.test(c.said()));
 same(c.p.keys()[c.p.focus],'mode-common','back on the card it came from');c.end();const n=car({hudModeSetup:'',clusterModeSetup:''});n.p.selectTab(1);assert(!/메뉴가 새로/.test(n.said()),'a new install');n.end();}

// 9. the suggested arrangement with every drive mode on the stock display: clear of the RPM all the same
{const STOCK=JSON.stringify({sport:{out:'stock'},comfort:{out:'stock'},eco:{out:'stock'},other:{out:'stock'}}),c=car({hudDesign:'rl-standard',hudWeather:'always',hudHeadway:'detail',hudTrafficLight:'on',hudModeSetup:STOCK});M.open(c.p,'hud','mode-common');c.tap('deco-arrange');c.draw();
 eq(SP.overlapping(P.settings(Object.assign({},c.v,{hudModeSetup:JSON.stringify(RED)}))),[]);assert(c.v.hudWeatherOffsetX!==dof('hudWeatherOffsetX')||c.v.hudHeadwayOffsetX!==dof('hudHeadwayOffsetX'));const at=c.v.hudHeadwayOffsetX;c.tap('deco-arrange');assert(c.v.hudHeadwayOffsetX!==at||at===undefined,'and back');c.end();}
// (the user) with nothing set apart the button stays, dim: a press changes nothing
{const c=car({hudDesign:'rl-standard'});M.open(c.p,'hud','mode-sport');assert(/공통을 따르는 중/.test(c.said())&&!c.find('deco-follow'));const b=JSON.stringify(c.v);c.tap('deco-following');same(JSON.stringify(c.v),b);same(c.p.open,'deco');c.end();}

// 10. (1.7.89) Map on cluster: BC mode has a switch for all its pages, a favorite chosen before keeps its giving way, the stock display with or without the map
{const c=car({clusterYieldGuidance:'off',favorite1:JSON.stringify({version:1,savedAt:1,values:{clusterDesign:'rl-calm'}}),clusterModeSetup:JSON.stringify({sport:{out:'bc'},comfort:{out:'fav1'},eco:{out:'stock'},other:{out:'comfort'}})}),cfg=()=>P.settings(c.v);
 M.open(c.p,'cluster','mode-comfort');assert(!c.find('out-fav'),'no favorite on the cluster');assert(c.find('out-fav')===undefined);same(D.wazeYield(cfg(),'COMFORT'),false);c.tap('deco-waze');same(D.wazeYield(cfg(),'COMFORT'),true);same(c.own('comfort','cluster').out,'fav1');c.tap('done');
 M.open(c.p,'cluster','mode-sport');c.tap('deco-waze');eq([c.own('sport','cluster').map,c.own('sport','cluster').waze],['off',undefined]);c.tap('done');
 // saved before: with the map, as it was; chosen anew, the stock display (1.8.2) or BC mode: with
 same(D.mapHidden(cfg(),'ECO_PRO'),false);M.open(c.p,'cluster','mode-eco');c.tap('out-stock');same(D.mapHidden(cfg(),'ECO_PRO'),false,'pressed again: kept');c.tap('deco-waze');same(D.mapHidden(cfg(),'ECO_PRO'),true);c.tap('deco-waze');c.tap('deco-waze');same(D.mapHidden(cfg(),'ECO_PRO'),true);c.tap('out-stock');same(D.mapHidden(cfg(),'ECO_PRO'),true,'off and pressed again: kept');c.tap('out-redline');c.tap('out-stock');same(D.mapHidden(cfg(),'ECO_PRO'),false,'chosen anew: on');c.tap('out-bc');same(c.own('eco','cluster').map,undefined);c.end();}

// 11. another driver while a menu is open: it closes, and Back puts nothing of the driver before into theirs
for(const w of ['mode-sport','mode-common','page-trip'])for(const at of ['menu','place','phone']){const c=car({hudDesign:'rl-standard',hudWeather:'off'});if(at==='place')M.step(c.p,'place','hud',w);else M.open(c.p,'hud',w);if(at==='phone')c.tap('deco-phone');
 if(c.p.bcEdit)c.p.bcSave();c.p.driverLeaves();c.st.setMany({hudDesign:'rl-arc',hudWeather:'always',hudModeSetup:JSON.stringify(Object.assign({},RED,{eco:{out:'bc'}})),bcHudPages:'{"ID7":{"trip":{"kind":"redline","design":"rl-gg"}}}'});
 const pick=()=>[c.v.hudDesign,c.v.hudWeather,c.v.hudModeSetup,c.v.bcHudPages],b=pick();same(c.p.deco,null);same(c.p.open,null,w+' '+at);c.draw();c.p.back();c.p.back();eq(pick(),b,w+' '+at);c.end();}

console.log('PASS: a drive mode set up is wholly its own, the rest follow the common screen; screens saved before as they were; Waze by mode; copy, phone, Back, notice');process.exit(0);
