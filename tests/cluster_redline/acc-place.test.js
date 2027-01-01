'use strict';
// (1.7.86, the user) the stock ACC's place and size are the car's: moved from Car settings alone. Give way to ACC and the 0-100
// screen are switched for the common screen, a drive mode or a BC page, in its Features on / off; the common one on the first screen too, which says so.
const assert=require('assert'),path=require('path'),root=process.argv[2],J=path.join(root,'source/javascript/'),R=(f)=>require(J+f);
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),D=R('display-config'),S=R('strings'),spec=R('kit/app-spec.json'),M=require('./screens-menu'),schema=spec.settings;
function car(){const v={},L=[];schema.forEach((s)=>{v[s.key]=s.default;});Object.assign(v,{decoSeen:'on',hudDesign:'rl-standard',bcHmi:'ID7',hudModeSetup:JSON.stringify({sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'bc'},other:{out:'comfort'}})});
 const st={schema,get:(k)=>v[k],set:(k,x)=>{if(v[k]===x)return;v[k]=x;L.forEach((f)=>f(k,x));},setMany:(c)=>Object.keys(c).forEach((k)=>st.set(k,c[k])),onChange:(f)=>L.push(f)},p=new SettingsPage(st,()=>{},'1'),c={v,p,st,said:[]};
 c.draw=()=>{const cv=new Canvas(1600,520),text=cv.text;c.said=[];cv.text=function(s){c.said.push(String(s));return text.apply(this,arguments);};p.draw(cv,'',{acc:{asked:true,helper:'connected',on:false,raw:'00 00 00'}});return cv;};
 c.tap=(id)=>{const t=c.draw().targets.find((q)=>q.id===id);assert(t,id);(t.act||t.run)();};c.chip=(name)=>{const t=c.draw().targets.find((q)=>/^part/.test(q.id)&&q.label===S.tr(name));return t&&t.id;};return c;}
const PLACE=['hudAccOffsetX','hudAccOffsetY','hudAccScale','hudAccScaleX','hudAccScaleY'],at=(v)=>JSON.stringify(PLACE.map((k)=>v[k]===undefined?D.defaults[k]:v[k]));
{const c=car();M.step(c.p,'place','hud','mode-sport');c.tap(c.chip('0-100 screen'));c.tap('toggle-Hidden');c.p.bcSave();const was=at(c.v),sport=c.v.hudModeSetup;
 // the first screen's row: the common ones, whatever a mode of its own has; the area only through Car settings
 const first=(key)=>{c.p.open=null;c.p.selectTab(1);c.p.activate(c.p.keys().indexOf(key));};
 c.p.selectTab(1);c.draw();assert(c.said.includes(S.tr('0-100 screen')+': '+S.tr('Off')));assert(c.said.includes(S.tr('Common + own')));assert(c.said.includes(S.tr('Here for all modes common; a screen of its own, in its Features on / off')));
 first('hudLaunch');c.tap('launch-on');first('hudYieldAcc');c.tap('accHud-off');assert.strictEqual(c.v.hudLaunch,'on');assert.strictEqual(c.v.hudYieldAcc,'off');assert.strictEqual(c.v.hudModeSetup,sport);
 assert(!c.draw().targets.some((t)=>t.id==='accHud-place'));assert.strictEqual(at(c.v),was);}
for(const w of ['mode-common','mode-sport','page-efficiency']){const c=car(),was=at(c.v);M.step(c.p,'place','hud',w);
 assert(!c.chip('Stock ACC area'),w);c.tap(c.chip('Give way to ACC'));for(const id of ['up','left','right','down'])c.tap(id);c.tap('first-place');c.tap('first-place');
 assert(!c.draw().targets.some((t)=>/^(size-|axis-)/.test(t.id)),w+': no size');assert.strictEqual(at(c.v),was,w+': stays');
 c.p.layoutNote=null;c.draw();assert(c.said.some((s)=>s.includes(S.tr('ACC now'))&&s.includes('00 00 00')),w+': what the car says');
 // with another part selected too: neither is moved without a word
 c.tap('toggle-Hidden');assert.strictEqual(c.v.hudYieldAcc,'off',w);c.tap(c.chip('0-100 screen'));c.tap('toggle-Hidden');assert.strictEqual(c.v.hudLaunch,'on',w);assert.strictEqual(at(c.v),was,w+': switched, not moved');
 c.p.bcSave();const get=()=>w==='mode-sport'?JSON.parse(c.v.hudModeSetup).sport.screen:w==='page-efficiency'?JSON.parse(c.v.bcHudPages).ID7.efficiency:null,s=get();
 if(s){assert.strictEqual(s.features.v.hudYieldAcc,'off');assert.strictEqual(s.features.v.hudLaunch,'on');assert.notStrictEqual(c.v.hudYieldAcc,'off',w+': the common one stays');assert.notStrictEqual(c.v.hudLaunch,'on');}
 else{assert.strictEqual(c.v.hudYieldAcc,'off');assert.strictEqual(c.v.hudLaunch,'on');}}
{const c=car(),was=at(c.v);c.p.carGo('cgHud','carAcc');c.p.activate();const id=c.chip('Stock ACC area');assert(id);if(!c.p.layoutSelected.has('Acc'))c.tap(id);c.tap('left');c.tap('size-plus0');assert.notStrictEqual(at(c.v),was);
 // left and opened from the HUD tab: shut again
 c.p.selectTab(1);const now=at(c.v);M.step(c.p,'place','hud','mode-common');c.tap(c.chip('Give way to ACC'));c.tap('left');assert.strictEqual(at(c.v),now);}
console.log('acc-place: ok');
