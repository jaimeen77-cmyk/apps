'use strict';
// (1.7.88) HUD display setting's first screen: what the marks mean, the name of a screen taken over from the phone, and "edited"
// once it is changed in the car.
const assert=require('assert'),path=require('path'),root=process.argv[2],J=path.join(root,'source/javascript/'),R=(f)=>require(J+f);
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),P=R('policy'),D=R('display-config'),BC=R('bc-follow'),PS=R('phone-screens'),CAR=R('settings-car'),S=R('strings'),spec=R('kit/app-spec.json'),M=require('./screens-menu');
const schema=spec.settings,KEYS=PS.keys(schema,P.DEFAULTS),dof=(k)=>{const s=schema.find((x)=>x.key===k);return s&&s.default!==undefined?s.default:P.DEFAULTS[k];};
const MADE=Object.assign(PS.valuesOf(KEYS,()=>undefined,dof),{hudDesign:'rl-calm',hudWeather:'always'});
function car(name){
 const v={};schema.forEach((s)=>{v[s.key]=s.default;});Object.assign(v,{decoSeen:'on',hudDesign:'rl-standard',bcHmi:'ID7',hudModeSetup:JSON.stringify({sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'bc'},other:{out:'comfort'}})});const L=[];
 const st={schema,get:(k)=>v[k],set:(k,x)=>{if(v[k]===x)return;v[k]=x;L.forEach((f)=>f(k,x));},setMany:(c)=>Object.keys(c).forEach((k)=>st.set(k,c[k])),onChange:(f)=>L.push(f)},p=new SettingsPage(st,()=>{},'1');
 const c={v,p,st,said:[]},live={smallHud:false,phoneScreens:{on:true,list:PS.checkList([{id:'a',name,small:false,savedAt:1,values:MADE}],KEYS,dof,PS.choicesOf(schema))}};
 c.draw=()=>{const cv=new Canvas(1600,520),text=cv.text;c.said=[];cv.text=function(s,x,y,z,col){c.said.push({s:String(s),x,y,col});return text.apply(this,arguments);};p.draw(cv,'',live);return cv;};
 c.tap=(id)=>{const t=c.draw().targets.find((q)=>q.id===id);assert(t,id);(t.act||t.run)();};
 c.home=()=>{p.selectTab(1);c.draw();return c.said;};c.has=(s)=>c.home().some((q)=>q.s===s);
 c.take=(w)=>{M.open(p,'hud',w);c.tap('deco-phone');c.tap('phone-0');c.tap('back');};return c;}
const tr=S.tr,mod=' · '+tr('edited');
{ // the legend: each mark once at the top right, right of the HUD's state
 const c=car('야간'),said=c.home();for(const s of ['Follows the common one','Kept for that screen'])assert(said.some((q)=>q.s===tr(s)&&q.y===154&&q.x>1000),s);assert(!said.some((q)=>q.s===tr('Common + own')),'(1.7.91) no row at the bottom');assert(said.some((q)=>q.s===tr('Give way to ACC and the 0-100 screen: choose a screen, then Feature settings')));
 const at=said.find((q)=>q.s===tr('Same as common'));assert(at);assert.notStrictEqual(CAR.MARKS.common[1],CAR.MARKS.both[1]);
 c.p.selectTab(2);c.draw();assert(!c.said.some((q)=>q.s===tr('Follows the common one')),'not on the cluster');}
for(const w of ['mode-sport','page-efficiency','mode-common']){const c=car('야간');assert(!c.has('야간'));c.take(w);assert(c.has('야간'),w);assert(!c.has(mod),w+': as it came');
 const kept=()=>w==='mode-sport'?JSON.parse(c.v.hudModeSetup).sport:w==='page-efficiency'?JSON.parse(c.v.bcHudPages).ID7.efficiency:null;
 // opened and left as it was: still as it came
 if(kept()){M.step(c.p,'place','hud',w);c.p.bcSave();assert(!c.has(mod),w+': only looked at');assert(!kept().mod);}
 // the stock ACC area is the car's: moving it changes no screen
 const change=(k,x)=>{if(kept()){M.step(c.p,'place','hud',w);c.st.set(k,x);c.p.bcSave();}else c.st.set(k,x);};
 change('hudAccOffsetX',(c.v.hudAccOffsetX||0)+8);assert(!c.has(mod),w+': the stock ACC area');
 change('hudWeather','off');assert(c.has('야간')&&c.has(mod),w+': edited');if(kept())assert.strictEqual(kept().mod,true);
 // taken over again: as it came
 c.take(w);assert(c.has('야간')&&!c.has(mod),w+': again');}
{ // a long name keeps room for "edited"
 const c=car('비 오는 날 밤 고속도로용 화면 최종 버전');c.take('page-efficiency');M.step(c.p,'place','hud','page-efficiency');c.st.set('hudWeather','off');c.p.bcSave();const said=c.home(),i=said.findIndex((q)=>q.s===mod);
 assert(i>0&&/^비 오는.*…$/.test(said[i-1].s),said[i-1]&&said[i-1].s);}
console.log('screen-names: ok');
