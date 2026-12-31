'use strict';
// (1.7.72) Feature settings: a drive mode's and a BC page's own details, set in the car and kept with that screen alone.
const assert=require('assert'),path=require('path'),J=path.resolve(process.argv[2],'source/javascript'),R=f=>require(path.join(J,f)),M=require('./screens-menu');
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),BC=R('bc-follow'),BF=R('bc-features'),D=R('display-config'),spec=R('kit/app-spec.json'),same=assert.deepStrictEqual;
const RED={sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'bc'},other:{out:'comfort'}};
function car(o){const v={},L=[];spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{hudDesign:'rl-standard',bcHmi:'ID7',bcIndex:0,decoSeen:'on',hudModeSetup:JSON.stringify(RED)},o);
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{if(v[k]===x)return;v[k]=x;L.forEach(f=>f(k,x));},setMany:c=>Object.keys(c).forEach(k=>st.set(k,c[k])),onChange:f=>L.push(f)},p=new SettingsPage(st,()=>{},'t');
 BC.setNow({cluster:false,hud:false});const f=p.bcFollow=new BC.BcFollow({settings:st,signals:{loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})},apply:M.apply(p)});f.editing=d=>p.bcEdit&&p.bcEdit.display===d?p.bcEdit.snap||{}:null;
 const c={v,p,live:{},targets:()=>{const cv=new Canvas(1600,520);p.draw(cv,'',c.live);return cv.targets;}};c.ids=()=>c.targets().map(t=>t.id);
 c.tap=id=>{const t=c.targets().find(x=>x.id===id);assert(t,'no '+id+' in '+c.ids().join(' '));(t.act||t.run)();};c.list=()=>c.ids().filter(i=>/^feat-/.test(i));return c;}
const own=(c,w)=>w==='mode-comfort'?JSON.parse(c.v.hudModeSetup).comfort.screen.features.v:JSON.parse(c.v.bcHudPages).ID7.trip.features.v;

for(const w of ['mode-comfort','page-trip']){
 const c=car({hudIce:'on'}),keys=new Set(c.p.featKeys());M.open(c.p,'hud',w);
 const before={};keys.forEach(k=>{before[k]=c.p.commonRaw('hud')(k);});
 // every feature of the list opens its screen, and Back comes to the list with the cursor on it; no place button there
 c.tap('deco-detail');same(c.p.open,'featList');const list=c.list();same(list.length,20,'all but the DPF of a diesel');
 list.forEach((id,i)=>{c.tap(id);same(c.p.open,id.slice(5));assert(!c.ids().some(x=>/-place$/.test(x)),id);c.p.back();same([c.p.open,c.p.choice],['featList',i],id);});
 c.p.back();same([c.p.open,!!c.p.bcEdit],['deco',false]);if(w==='mode-comfort')same(JSON.parse(c.v.hudModeSetup).comfort.screen,undefined,'looked at only: nothing kept');
 // set there: kept with this screen, the common ones as they were
 c.tap('deco-detail');c.tap('feat-ice');c.tap('ice-hudIce-5');c.p.back();c.tap('feat-headway');c.tap('headwaycolor-white');c.p.back();c.tap('feat-laneLines');c.tap('lanes-more');c.p.back();same(c.p.open,'laneLines');c.p.back();c.tap('under-hudDangerHides');c.p.back();
 const v=own(c,w);same([v.hudIceTemp,v.hudHeadwayColor,v.hudDangerHides],[5,'white','off'],w);
 keys.forEach(k=>{if(before[k]!==undefined)same(c.v[k],before[k],w+' common '+k);});
 // a later change of the common screen does not reach it; what is one for the car is changed from here too
 c.p.settings.set('hudIceTemp',2);M.open(c.p,'hud',w);same(M.shown(c.p).hudIceTemp,5);
 c.tap('deco-detail');c.tap('feat-ice');c.tap('soundIce-on');c.p.back();c.p.back();same(c.v.soundIce,'on');same(own(c,w).soundIce,undefined);
 // left by another tab, from a feature's screen: kept, as each step is
 c.tap('deco-detail');c.tap('feat-ice');c.tap('ice-hudIce-4');c.p.selectTab(0);same([!!c.p.bcEdit,own(c,w).hudIceTemp,c.v.hudIceTemp],[false,4,2]);
 // taken back by Back on the menu, pressed twice
 M.open(c.p,'hud',w);const text=c.v.hudModeSetup+c.v.bcHudPages;c.tap('deco-detail');c.tap('feat-ice');c.tap('ice-hudIce-1');c.p.back();c.p.back();c.tap('back');c.tap('back');same(c.v.hudModeSetup+c.v.bcHudPages,text);
}
// what the screens change that is not the screen's own is said on them (settings-deco.js SHARED, SOUNDS), and only that
{const c=car({hudMsg:'on'}),keys=new Set(c.p.featKeys());c.live.diesel=true;M.open(c.p,'hud','mode-sport');c.tap('deco-detail');const list=c.list();same(list.length,21,'the DPF too on a diesel');const wide={};
 list.forEach(id=>{c.tap(id);c.ids().filter(x=>!/^tab|^back$/.test(x)).forEach(a=>{const was=Object.assign({},c.v),t=c.targets().find(x=>x.id===a);if(t)(t.act||t.run)();Object.keys(c.v).forEach(k=>{if(c.v[k]!==was[k]&&!keys.has(k)&&!/^(gongTest|msgTest|planClear|msgPage|dpfPage)|^layoutPreview$/.test(k))(wide[id.slice(5)]=wide[id.slice(5)]||{})[k.replace(/Id$/,'')]=1;});while(c.p.open!==id.slice(5))c.p.back();});c.p.back();});
 same(Object.fromEntries(Object.entries(wide).map(([k,v])=>[k,Object.keys(v).sort()])),{headway:['hudHeadwayCorrection','hudHeadwayGapUnit'],music:['musicUsbMore'],msg:['hudMsg','linkBattery','linkWeather'],hudCutin:['soundCutin'],hudVru:['soundVru'],door:['soundDoor'],tpms:['soundTpms'],ice:['soundIce'],rest:['soundRest'],battery:['soundBattery']});}
// the common screen and the cluster have no such button; the menu's buttons do not lie on each other, with Back to before too
{const c=car({clusterMenu:'on'});M.open(c.p,'hud','mode-common');assert(!c.ids().includes('deco-detail'));
 c.v.hudModeSetup=JSON.stringify(Object.assign({},RED,{comfort:{out:'redline',was:{out:'redline'},screen:{design:'rl-calm',from:'x',features:{v:{},set:4,left:'limits'}}}}));M.open(c.p,'hud','mode-comfort');
 const t=c.targets().filter(x=>!/^tab/.test(x.id));assert(['deco-phone','deco-before','deco-detail'].every(i=>t.some(x=>x.id===i)));t.forEach((a,i)=>t.slice(i+1).forEach(b=>assert(a.x>=b.x+b.w||b.x>=a.x+a.w||a.y>=b.y+b.h||b.y>=a.y+a.h,a.id+' on '+b.id)));}
console.log('PASS mode-details');
