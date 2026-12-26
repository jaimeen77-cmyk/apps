'use strict';
// 1.6.89 (the user: "in the BC mode screens too"): the M mark's button on the layout step of a BC page's (and a drive mode's) own
// screen, its part on that screen's Position / size step, kept for that page only and shown only while the page is.
const assert=require('assert'),path=require('path');if(!process.argv[2]){console.log('SKIP: bc-m-mark needs a built stage');process.exit(0);}
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),BC=require(root+'/bc-follow'),D=require(root+'/display-config'),{settings:norm}=require(root+'/policy'),spec=require(root+'/kit/app-spec.json'),M=require('./screens-menu');
const signals={loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})};
for(const d of ['hud','cluster']){
 const N=d==='hud'?'Hud':'Cluster',pk=BC.PAGES_KEY[d],mk=d+'RlMarkHidden',v={},L=[];spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{clusterMenu:'on',['all'+N+'Output']:'bc',['sport'+N+'Output']:'redline',bcHmi:'ID7',bcPages:'',bcHudPages:'',bcIndex:0,[d+'Design']:'rl-standard'});
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.forEach(f=>f(k,x));},onChange:f=>L.push(f)};BC.setNow({cluster:false,hud:false});
 const page=new SettingsPage(st,()=>{},'t'),f=page.bcFollow=new BC.BcFollow({settings:st,signals,clock:()=>0,apply:(values,dd)=>{const o=Object.assign({},values);delete o[dd+'Design'];page.setValues(Object.assign(values[dd+'Design']?page.designSwitch(values[dd+'Design'],dd):{},o));}});
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},find=id=>scr().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,d+': no '+id);(t.run||t.act)();},on=()=>D.markOn(norm(v),d),kept=p=>JSON.parse(v[pk]).ID7[p].layout[mk];
 const edit=(p,design,mark)=>{M.step(page,'design',d,'page-'+p);if(mark!==on())tap('rl-mmark');assert.strictEqual(on(),mark);assert.strictEqual(page.open,'rlDesign');tap('rl-'+design);M.step(page,'aux');page.choose(2);M.step(page,'place');};
 // on: a part of the page's Position / size, moved there; Done keeps it for that page
 edit('trip','arc',true);assert(page.layoutParts().some(p=>p.key==='RlMark'));page.layoutPart=0;page.selectLayoutPart(page.layoutParts().findIndex(p=>p.key==='RlMark'));tap('right');tap('done');assert.strictEqual(page.open,'deco');
 assert.strictEqual(kept('trip'),false,'shown on that page');assert.strictEqual(JSON.parse(v[pk]).ID7.trip.layout[d+'RlMarkOffsetX'],10);
 // another page without it: kept as off, said so even though never pressed there; Back in the menu, twice, takes it back
 edit('media','dial',false);assert.strictEqual(page.layoutParts().some(p=>p.key==='RlMark'),d==='hud','(1.7.11) in the HUD arrangement also while off');tap('done');assert.strictEqual(kept('media'),true);
 {const was=JSON.stringify(v[pk]);M.step(page,'design',d,'page-trip');assert(on(),'set up again: as the page has it');tap('rl-mmark');page.back();assert.strictEqual(page.open,'deco');page.back();page.back();assert.strictEqual(JSON.stringify(v[pk]),was,'cancelled');assert(!on(),'the settings as before');}
 page.back();
 // driving: each page its own, a page with none kept as the common screen, and off again as BC mode ends
 for(const common of [undefined,true,false]){BC.setNow({cluster:false,hud:false});if(common===undefined)delete v[mk];else v[mk]=common;v.bcCommon='';BC.setNow({cluster:d==='cluster',hud:d==='hud'});
  f.here('trip');assert(on(),'trip: shown');f.here('media');assert(!on(),'media: not');f.here('trip');f.here('torque');if((BC.pagesOf(v[pk],'ID7',d).torque||{}).kind==='redline')assert.strictEqual(on(),common===false,'no setup of its own: the common screen\'s');
  f.here('trip');BC.setNow({cluster:false,hud:false});assert.strictEqual(on(),common===false,'back to the common screen');}
 // updated while in BC mode: the common screen kept by a version before says nothing of the mark: it was off, and set up again so too
 {BC.setNow({cluster:false,hud:false});delete v[mk];v.bcCommon=JSON.stringify({[d]:{[d+'Design']:'rl-standard'}});v[mk]=false;f.restore(d);assert(!on(),'kept by 1.6.88: off on the common screen');}
 // favourites while a page with the mark shows, the common screen's never pressed (undefined), kept by a version before (old), or off
 for(const common of ['undefined','old','off']){const start=()=>{BC.setNow({cluster:false,hud:false});v.bcCommon='';page.open=null;v[d+'Design']='rl-standard';if(common==='off')v[mk]=true;else delete v[mk];
   BC.setNow({cluster:d==='cluster',hud:d==='hud'});f.here('trip');assert(on());if(common==='old'){const all=JSON.parse(v.bcCommon);delete all[d][mk];v.bcCommon=JSON.stringify(all);}};
  start();v.favorite1='';page.registerFavorite(1);assert.notStrictEqual(JSON.parse(v.favorite1).values[mk],false,d+' '+common+': the page\'s mark is not in the favourite');
  start();v.favorite2=JSON.stringify({version:1,savedAt:1,values:{[d+'Design']:'rl-dial',[mk]:false,['all'+N+'Output']:'bc',['sport'+N+'Output']:'redline'}});page.lastFavLoad=0;page.loadFavorite(2);BC.setNow({cluster:false,hud:false});
  if(d==='hud'){assert.strictEqual(v[d+'Design'],'rl-dial');assert(on(),d+' '+common+': the favourite\'s mark is there as BC mode ends');}else assert.strictEqual(v[d+'Design'],'rl-standard','(1.6.122) a favourite does not load the cluster');v.favorite1=v.favorite2='';}
 // a drive mode's own screen: the same button and part
 {v[mk]=true;M.step(page,'design',d,'mode-sport');tap('rl-mmark');tap('rl-arc');M.step(page,'aux');page.choose(2);M.step(page,'place');assert(page.layoutParts().some(p=>p.key==='RlMark'));tap('done');const s=JSON.parse(v[d+'ModeSetup']).sport,m=d==='hud'?page.modeOwn().lay(v,s.over):D.screenValues(s.screen,d);assert(!on(),'the common screen as it was');assert.strictEqual(m[mk],false);assert.strictEqual(m[d+'Design'],'rl-arc');}
 f.stop();}
// the most parts there can be, the mark among them: no button of Position / size over another
{const v={},RL=require(root+'/redline-hud');spec.settings.forEach(x=>{v[x.key]=x.default;});
 for(const d of ['cluster','hud'])for(const design of ['own','jam','anim'].concat(RL.stylesFor(d,{hudAnimation:'on'}).map(x=>'rl-'+x)))for(const n of [1,2,3,4])for(const mark of [true,false]){
  Object.assign(v,{clusterMenu:'on',hudAnimation:'on',[d+'Design']:design,[d+'RlMarkHidden']:!mark,[d+'AuxConfig']:JSON.stringify({mode:'values',items:['boost','torque','outside','oil'].slice(0,n)})});
  const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},()=>{},'t');page.selectTab(d==='hud'?1:2);page.openLayout();
  const cv=new Canvas(1600,520);page.draw(cv,'',{});const t=cv.targets.filter(x=>/^part|^presets$/.test(x.id)),what=[d,design,n,mark].join(' ');if(d==='cluster')assert(t.length>2,what);
  t.forEach((a,i)=>{assert(a.x+a.w<=1600,what+': '+a.id+' off the screen');t.slice(i+1).forEach(b=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,what+': '+a.id+' over '+b.id));});}}
console.log('PASS: the M mark on the BC mode screens and the drive modes\' own: its button, its Position / size part, each page its own, the common screen back as it was');
