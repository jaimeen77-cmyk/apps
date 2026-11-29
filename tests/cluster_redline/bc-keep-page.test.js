'use strict';
// 1.4.12 (the user's bug): changes made in BC mode stay with the BC page through Sport and Comfort again:
// a page being set up on the settings screen when Sport comes is finished and saved there; a screen changed by hand
// in BC mode is kept for the page in step; Sport shows the common screen.
const assert=require('assert'),fs=require('fs'),path=require('path');
const stage=process.argv[2];if(!stage){console.log('SKIP: bc-keep-page needs a built stage');process.exit(0);}
const js=path.join(stage,'source/javascript');
const {SettingsPage}=require(path.join(js,'settings-ui'));const BC=require(path.join(js,'bc-follow'));const D=require(path.join(js,'display-config'));
const spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8'));
// main.js's wiring, as it is there
const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');assert(/bcFollow\.beforeLeave = /.test(src),'main.js finishes a page being set up');
function setup(){
 const v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});
 v.allClusterOutput='bc';v.sportClusterOutput='redline';v.clusterModeSetup='';v.bcIndex=2;   // ID7 page 'trip'
 const L=[],settings={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.forEach(f=>f(k,x));},onChange:f=>L.push(f)};
 const page=new SettingsPage(settings,()=>{},spec.version);
 const signals={loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})};
 const f=new BC.BcFollow({settings,signals,apply:(values,d)=>{const r=Object.assign({},values);delete r[d+'Design'];page.setValues(Object.assign(values[d+'Design']?page.designSwitch(values[d+'Design'],d):{},r));}});
 page.bcFollow=f;
 f.beforeLeave=(d)=>{const e=page.bcEdit;if(!e||(e.display==='hud'?'hud':'cluster')!==d)return false;if(page.open==='layout'){page.setPreview(false);page.placeDisplay=null;}page.bcSave();return true;};
 return {v,page,f,settings};
}
const sport=()=>BC.setNow({cluster:false,hud:false}),comfort=()=>BC.setNow({cluster:true,hud:false});
// a page being set up when Sport comes
{sport();const {v,page,f,settings}=setup();comfort();assert.strictEqual(v.clusterDesign,'rl-tyres','Comfort: the trip page');
 page.selectTab(2);page.bcEdit={hmi:'ID7',page:'trip',display:'cluster'};page.setValues(page.designSwitch('rl-needle','cluster'));page.bcLayout();settings.set('clusterRlGearOffsetX',33);
 sport();assert.strictEqual(v.clusterDesign,'own','Sport: the common screen');assert.strictEqual(v.clusterRlGearOffsetX,0);assert.strictEqual(page.bcEdit,null,'the setup finished');
 comfort();assert.strictEqual(v.clusterDesign,'rl-needle','Comfort again: the page as it was set up');assert.strictEqual(v.clusterRlGearOffsetX,33,'with its places');
 f.stop();}
// a screen changed by hand in BC mode
{sport();const {v,page,f}=setup();comfort();
 page.setValues(page.designSwitch('rl-rings','cluster'));page.setValues({clusterAuxConfig:JSON.stringify({mode:'gauges',items:['oil','boost']})});
 sport();assert.strictEqual(v.clusterDesign,'own');
 comfort();assert.strictEqual(v.clusterDesign,'rl-rings','the hand change kept for the page');assert.strictEqual(v.clusterAuxConfig,JSON.stringify({mode:'gauges',items:['oil','boost']}));
 // a page set to No change is left alone
 const all=BC.parse(v.bcPages,{});all.ID7.trip={kind:'keep'};v.bcPages=JSON.stringify(all);sport();assert.deepStrictEqual(BC.parse(v.bcPages,{}).ID7.trip,{kind:'keep'},'No change stays No change');
 f.stop();}
sport();
console.log('PASS: BC mode: a page being set up is saved when Sport comes; a hand change in BC mode is kept for its page; Sport shows the common screen');
