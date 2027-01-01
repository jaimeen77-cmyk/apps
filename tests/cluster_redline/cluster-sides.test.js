'use strict';
// (1.7.88, the user) the cluster's side lanes: common + own, at the bottom of the lane look's screen, out of Car settings.
const assert=require('assert'),path=require('path'),root=process.argv[2],J=path.join(root,'source/javascript/'),R=(f)=>require(J+f);
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),D=R('display-config'),BC=R('bc-follow'),P=R('policy'),S=R('strings'),spec=R('kit/app-spec.json'),M=require('./screens-menu'),schema=spec.settings;
const LANES={design:'rl-lanes',layout:{},look:'8bit'};
function car(){const v={},L=[];schema.forEach((s)=>{v[s.key]=s.default;});Object.assign(v,{decoSeen:'on',clusterMenu:'on',clusterDesign:'rl-lanes',bcHmi:'ID7',
  clusterModeSetup:JSON.stringify({sport:{out:'redline',screen:LANES},comfort:{out:'redline',screen:LANES},eco:{out:'bc'},other:{out:'comfort'}}),
  bcPages:JSON.stringify({ID7:{trip:Object.assign({kind:'redline'},LANES),torque:Object.assign({kind:'redline'},LANES)}})});
 const st={schema,get:(k)=>v[k],set:(k,x)=>{if(v[k]===x)return;v[k]=x;L.forEach((f)=>f(k,x));},setMany:(c)=>Object.keys(c).forEach((k)=>st.set(k,c[k])),onChange:(f)=>L.push(f)},p=new SettingsPage(st,()=>{},'1');
 BC.setNow({cluster:false,hud:false});const f=p.bcFollow=new BC.BcFollow({settings:st,signals:{loadConfig:()=>null},apply:M.apply(p)});f.editing=(d)=>p.bcEdit&&p.bcEdit.display===d?p.bcEdit.snap||{}:null;
 const c={v,p,f,st};c.draw=()=>{const cv=new Canvas(1600,520);p.draw(cv,'',{});return cv.targets;};c.tap=(id)=>{const t=c.draw().find((q)=>q.id===id);assert(t,id);(t.act||t.run)();};c.label=(id)=>c.draw().find((t)=>t.id===id).label;
 c.open=(w)=>{p.open=null;p.deco=null;M.open(p,'cluster',w);c.tap('deco-lanelook');assert.strictEqual(p.open,'laneLook');};c.back=()=>{p.back();assert.strictEqual(p.open,'deco');};
 c.screen=(g)=>D.modeSetup(p.config(),'cluster')[g].screen;c.mode=(g)=>D.sidesOn(Object.assign({},p.config(),D.screenValues(c.screen(g),'cluster')));
 c.page=(k)=>{f.here(k);return D.sidesOn(p.config());};return c;}
const on=S.tr('Side lanes')+': '+S.tr('On'),off=S.tr('Side lanes')+': '+S.tr('Off');
{ // the common ones from a mode: every screen that follows, none made its own
 const c=car();c.open('mode-sport');assert.strictEqual(c.label('lanelook-sides'),on);assert.strictEqual(c.label('lanelook-scope'),S.tr('Applies to: all modes common'));
 c.tap('lanelook-sides');assert.strictEqual(c.label('lanelook-sides'),off);c.back();assert.strictEqual(c.v.clusterLaneSides,'off');assert(!c.screen('sport').sides);assert(!c.mode('sport')&&!c.mode('comfort'));
 // Back in the screen's menu, twice: taken back
 c.p.decoBack();assert(c.p.deco,'asked first');c.p.decoBack();assert.notStrictEqual(c.v.clusterLaneSides,'off');}
{ // a mode of its own: kept with it, the common ones and the other mode stay
 const c=car();c.open('mode-sport');c.tap('lanelook-scope');assert.strictEqual(c.label('lanelook-scope'),S.tr('Applies to: this screen only'));assert.strictEqual(c.label('lanelook-sides'),on,'as it was');c.tap('lanelook-sides');c.back();
 assert.strictEqual(c.screen('sport').sides,'off');assert.strictEqual(c.screen('sport').look,'8bit');assert.notStrictEqual(c.v.clusterLaneSides,'off');assert(!c.v.clusterLaneSidesOwn,'the common screen has none');assert(!c.mode('sport')&&c.mode('comfort'));
 c.open('mode-sport');assert.strictEqual(c.label('lanelook-sides'),off);c.tap('lanelook-scope');assert.strictEqual(c.label('lanelook-sides'),on,'the common ones again');c.back();assert(!c.screen('sport').sides&&c.mode('sport'));}
{ // a BC page of its own, as the presses go through the pages and out of BC mode
 const c=car();c.open('page-trip');c.tap('lanelook-scope');c.tap('lanelook-sides');c.back();assert.strictEqual(JSON.parse(c.v.bcPages).ID7.trip.sides,'off');
 BC.setNow({cluster:true,hud:false});assert.strictEqual(c.page('trip'),false);assert.strictEqual(c.page('torque'),true);assert.strictEqual(c.page('trip'),false);
 // the common ones changed meanwhile: the page that follows
 c.st.set('clusterLaneSides','off');assert.strictEqual(c.page('torque'),false);c.st.set('clusterLaneSides','on');c.page('trip');
 BC.setNow({cluster:false,hud:false});assert(!c.v.clusterLaneSidesOwn,'left behind');assert(D.sidesOn(c.p.config()));assert.strictEqual(JSON.parse(c.v.bcPages).ID7.trip.sides,'off');assert(!JSON.parse(c.v.bcPages).ID7.torque.sides);}
{ // in BC mode since a version before: what it kept says nothing of it
 const c=car();BC.setNow({cluster:true,hud:false});const k=JSON.parse(c.v.bcCommon);delete k.cluster.clusterLaneSidesOwn;c.st.set('bcCommon',JSON.stringify(k));c.st.set('clusterLaneSidesOwn','off');BC.setNow({cluster:false,hud:false});assert(!c.v.clusterLaneSidesOwn);}
{const c=car();c.p.selectTab(0);c.p.sub='cgHud';assert(!c.p.keys().includes('clusterLaneSides'));}
console.log('cluster-sides: ok');
