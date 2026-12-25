'use strict';
// 1.6.89 (the user: "in the BC mode screens too"): the M mark's button on the layout step of a BC page's (and a drive mode's) own
// screen, its part on that screen's Position / size step, kept for that page only and shown only while the page is.
const assert=require('assert'),path=require('path');if(!process.argv[2]){console.log('SKIP: bc-m-mark needs a built stage');process.exit(0);}
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),BC=require(root+'/bc-follow'),D=require(root+'/display-config'),{settings:norm}=require(root+'/policy'),spec=require(root+'/kit/app-spec.json');
const signals={loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})};
for(const d of ['hud','cluster']){
 const N=d==='hud'?'Hud':'Cluster',pk=BC.PAGES_KEY[d],mk=d+'RlMarkHidden',v={},L=[];spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{clusterMenu:'on',['all'+N+'Output']:'bc',['sport'+N+'Output']:'redline',bcHmi:'ID7',bcPages:'',bcHudPages:'',bcIndex:0,[d+'Design']:'rl-standard'});
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.forEach(f=>f(k,x));},onChange:f=>L.push(f)};BC.setNow({cluster:false,hud:false});
 const page=new SettingsPage(st,()=>{},'t'),f=page.bcFollow=new BC.BcFollow({settings:st,signals,clock:()=>0,apply:(values,dd)=>{const o=Object.assign({},values);delete o[dd+'Design'];page.setValues(Object.assign(values[dd+'Design']?page.designSwitch(values[dd+'Design'],dd):{},o));}});
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},find=id=>scr().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,d+': no '+id);(t.run||t.act)();},on=()=>D.markOn(norm(v),d),kept=p=>JSON.parse(v[pk]).ID7[p].layout[mk];
 const edit=(p,design,mark)=>{page.selectTab(d==='hud'?1:2);page.focus=page.keys().indexOf('bcFollow');page.activate();tap('bc-'+p+'-edit');assert.strictEqual(page.open,'rlDesign');if(mark!==on())tap('rl-mmark');assert.strictEqual(on(),mark);assert.strictEqual(page.open,'rlDesign');tap('rl-'+design);page.choose(2);assert.strictEqual(page.open,'layout');};
 // on: a part of the page's Position / size, moved there; Done keeps it for that page
 edit('trip','arc',true);assert(page.layoutParts().some(p=>p.key==='RlMark'));page.layoutPart=0;page.selectLayoutPart(page.layoutParts().findIndex(p=>p.key==='RlMark'));tap('right');tap('done');assert.strictEqual(page.open,'bc');
 assert.strictEqual(kept('trip'),false,'shown on that page');assert.strictEqual(JSON.parse(v[pk]).ID7.trip.layout[d+'RlMarkOffsetX'],10);
 // another page without it: kept as off, said so even though never pressed there; Back changes nothing
 edit('media','dial',false);assert(!page.layoutParts().some(p=>p.key==='RlMark'));tap('done');assert.strictEqual(kept('media'),true);
 {const was=JSON.stringify(v[pk]);page.selectTab(d==='hud'?1:2);page.focus=page.keys().indexOf('bcFollow');page.activate();tap('bc-trip-edit');assert(on(),'set up again: as the page has it');tap('rl-mmark');page.back();assert.strictEqual(JSON.stringify(v[pk]),was,'cancelled');assert(!on(),'the settings as before');}
 page.back();
 // driving: each page its own, a page with none kept as the common screen, and off again as BC mode ends
 for(const common of [undefined,true,false]){BC.setNow({cluster:false,hud:false});if(common===undefined)delete v[mk];else v[mk]=common;v.bcCommon='';BC.setNow({cluster:d==='cluster',hud:d==='hud'});
  f.here('trip');assert(on(),'trip: shown');f.here('media');assert(!on(),'media: not');f.here('trip');f.here('torque');if((BC.pagesOf(v[pk],'ID7',d).torque||{}).kind==='redline')assert.strictEqual(on(),common===false,'no setup of its own: the common screen\'s');
  f.here('trip');BC.setNow({cluster:false,hud:false});assert.strictEqual(on(),common===false,'back to the common screen');}
 // a drive mode's own screen: the same button and part
 {v[mk]=true;page.selectTab(d==='hud'?1:2);page.modeEdit(d,'sport');tap('rl-mmark');tap('rl-arc');page.choose(2);assert(page.layoutParts().some(p=>p.key==='RlMark'));tap('done');const s=JSON.parse(v[d+'ModeSetup']).sport.screen;assert.strictEqual(s.layout[mk],false);assert(!on(),'the common screen as it was');assert.strictEqual(D.screenValues(s,d)[mk],false);}
 f.stop();}
console.log('PASS: the M mark on the BC mode screens and the drive modes\' own: its button, its Position / size part, each page its own, the common screen back as it was');
