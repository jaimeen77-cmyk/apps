'use strict';
// 1.5.14 (the user's bug): the HUD features (Basic -> HUD features: the weather among them) keep their own place
// whatever the BC page, the drive mode or the design. A BC page's layout kept the weather's place and put it back at
// every page (display-config LAMP_KEY left Weather out), so the weather followed BC mode.
const assert=require('assert'),fs=require('fs'),path=require('path');
const stage=process.argv[2];if(!stage){console.log('SKIP: bc-feature-places needs a built stage');process.exit(0);}
const js=path.join(stage,'source/javascript');
const BC=require(path.join(js,'bc-follow'));const D=require(path.join(js,'display-config'));
const spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8'));
// every HUD feature part, now and to come: none is carried by a screen or a BC page
const parts=Object.keys(D).filter(k=>/_PARTS$/.test(k)&&Array.isArray(D[k])&&!['PARTS','RL_PARTS','LEGACY_PARTS','AR_PARTS'].includes(k));   // (1.6.84, the user: AR navigation is a layout) a page's own
assert(parts.includes('WEATHER_PARTS'),'the weather is a HUD feature part');
parts.forEach(g=>D[g].forEach(p=>{if(!p||!p.prefix)return;['OffsetX','OffsetY','WidthScale','HeightScale','Hidden'].forEach(s=>assert(!D.designKey(p.prefix+s),g+': '+p.prefix+s+' kept out of screens and BC pages'));}));
// the design's own parts still are, the AR layout's too; back with the common screen as BC mode ends
['hudArNavOffsetX','hudArNavScale','hudArNavScaleX','hudArPlaceScale'].forEach(k=>{assert(D.layoutKey(k),k);assert(BC.commonKeys('hud',{schema:spec.settings}).includes(k),k+' kept with the common screen');});
['hudRpmGaugeOffsetX','hudRlGearOffsetY','clusterAuxLeftHidden'].forEach(k=>assert(D.designKey(k),k+' is the design\'s'));
// a drive mode's screen
{const v=D.screenValues({design:'rl-standard',layout:{hudWeatherOffsetX:50,hudWeatherHidden:true,hudRpmGaugeOffsetX:12}},'hud');
 assert.strictEqual(v.hudRpmGaugeOffsetX,12);assert(!('hudWeatherOffsetX' in v)&&!('hudWeatherHidden' in v),'a screen never moves the weather');}
// a BC page on the HUD
{const v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});
 v.allHudOutput='bc';v.sportHudOutput='redline';v.hudModeSetup='';v.bcIndex=2;v.hudWeatherOffsetX=-30;v.hudWeatherOffsetY=8;
 v.bcHudPages=JSON.stringify({ID7:{trip:{kind:'redline',design:'rl-standard',layout:{hudWeatherOffsetX:50,hudWeatherOffsetY:-20,hudWeatherHidden:true,hudRpmGaugeOffsetX:12}}}});
 const L=[],settings={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.forEach(f=>f(k,x));},onChange:f=>L.push(f)},applied=[];
 const signals={loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})};
 BC.setNow({cluster:false,hud:false});
 const f=new BC.BcFollow({settings,signals,apply:(values)=>{applied.push(values);Object.keys(values).forEach(k=>settings.set(k,values[k]));}});
 BC.setNow({cluster:false,hud:true});
 assert(applied.length,'the trip page applied');assert.strictEqual(v.hudDesign,'rl-standard');assert.strictEqual(v.hudRpmGaugeOffsetX,12,'with the design\'s places');
 assert.strictEqual(v.hudWeatherOffsetX,-30);assert.strictEqual(v.hudWeatherOffsetY,8);assert.notStrictEqual(v.hudWeatherHidden,true,'the weather stays where it was set');
 f.stop();BC.setNow({cluster:false,hud:false});}
// the settings screen: a BC page or a drive mode's own screen set up there keeps no feature place in its layout; (1.7.4)
// one moved meanwhile is the page's or mode's own, among its features
{const {SettingsPage}=require(path.join(js,'settings-ui'));
 const v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});
 const settings={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange:()=>{}};
 const page=new SettingsPage(settings,()=>{},spec.version);
 assert(page.bcLayoutKeys('hud').includes('hudRpmGaugeOffsetX'));assert(!page.bcLayoutKeys('hud').some(k=>/^hud(Weather|Lanes|Headway|Pdc|Door|Light|Acc|Turn)/.test(k)),'no feature place kept for a page');
 page.modeEdit('hud','sport');settings.set('hudWeatherOffsetX',44);settings.set('hudRpmGaugeOffsetX',9);page.modeEditEnd(true);
 assert.strictEqual(v.hudWeatherOffsetX,0,'(1.7.4, the user: a mode keeps its features) the weather moved while a mode\'s screen was set up: the mode\'s, the common one back');assert.strictEqual(v.hudRpmGaugeOffsetX,0,'the design\'s place: the mode\'s, the common one back');
 const kept=()=>page.decoValues({d:'hud',kind:'mode',group:'sport'}),scr=D.modeSetup(page.config(),'hud').sport.screen;assert.strictEqual(scr.layout.hudRpmGaugeOffsetX,9);assert(!('hudWeatherOffsetX' in scr.layout));assert.strictEqual(kept().hudWeatherOffsetX,44,'(1.7.26) whole, the features apart from the layout');
 page.modeEdit('hud','sport');settings.set('hudRpmGaugeOffsetX',0);page.modeEditEnd(true);assert.deepStrictEqual([kept().hudRpmGaugeOffsetX,kept().hudWeatherOffsetX],[0,44]);settings.set('hudRpmGaugeOffsetX',5);assert.strictEqual(kept().hudRpmGaugeOffsetX,0,'its own, also where it is as the common one was');}
console.log('bc-feature-places: ok');
