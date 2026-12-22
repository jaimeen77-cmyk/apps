'use strict';
// 1.6.47 (the user: "it works, but not in BC mode"): the Music layout's look (with or without lyrics) chosen while a BC page or a
// drive mode's own screen is set up, kept with it and shown with it; the common screen keeps its own.
const assert=require('assert'),path=require('path');
const root=path.join(process.argv[2],'source/javascript'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json'),{settings,screenSettings}=require(root+'/policy'),{Canvas}=require(root+'/kit/canvas'),D=require(root+'/display-config'),BC=require(root+'/bc-follow');
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
(async()=>{for(const d of ['hud','cluster']){
 BC.setNow({cluster:false,hud:false});const C=d==='hud'?'Hud':'Cluster',LOOK=D.LOOK_KEY[d],plain=d==='hud'?'title':'fill',pk=BC.PAGES_KEY[d];
 const v=Object.assign({},D.defaults);spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{bcHmi:'ID7',bcIndex:5,['all'+C+'Output']:'bc',['sport'+C+'Output']:'redline',[d+'Design']:'own'});
 const L=[],st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.forEach(f=>f(k,x));},onChange:f=>L.push(f)};
 const p=new SettingsPage(st,null,'x'),f=new BC.BcFollow({settings:st,signals:{loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})},apply:x=>Object.keys(x).forEach(k=>st.set(k,x[k]))});await flush();p.bcFollow=f;p.display=()=>d;p.selectTab(1);
 const targets=()=>{const cv=new Canvas(1600,520);p.draw(cv,null,null);return (cv.targets||[]).concat(p.layoutActions||[]);},tap=id=>{const b=targets().find(x=>x.id===id);assert(b,d+' '+id+' on '+p.open);(b.act||b.action||b.run).call(p);};
 const edit=page=>{p.bcEdit={hmi:'ID7',page,display:d,snap:p.bcSnap(d)};p.open='rlDesign';p.choice=0;};
 // the BC page's setup: Music, its look, Next, Position / size, Done
 edit('media');tap('rl-music');assert.strictEqual(p.open,'lyrics');tap('look-cover');tap('next');assert.strictEqual(p.open,'layout');tap('done');
 assert.strictEqual(BC.pagesOf(v[pk],'ID7',d).media.look,'cover');
 edit('trip');tap('rl-music');tap('look-'+plain);tap('next');tap('done');assert.strictEqual(BC.pagesOf(v[pk],'ID7',d).trip.look,plain);
 edit('gmeter');tap('rl-standard');assert.strictEqual(p.open,'auxMode');p.back();   // cancelled
 // another layout keeps no look
 assert(!('look' in D.lookOf({design:'rl-standard',look:'cover'})));
 // driving: the common screen, the page with lyrics, the page without, and back
 st.set(d+'Design','own');st.set(LOOK,plain);BC.setNow({hud:d==='hud',cluster:d==='cluster'});
 const on=()=>{const c=settings(v);return [c[d+'Design'],c[LOOK],c['lyrics'+C]].join();};
 assert.strictEqual(on(),'rl-music,cover,true','the BC page: with its lyrics');f.here('trip');assert.strictEqual(on(),'rl-music,'+plain+',false');f.here('media');assert.strictEqual(on(),'rl-music,cover,true');
 // chosen on the ordinary screen while the page shows: kept for the page
 p.open='lyrics';tap(d==='hud'?'look-big':'look-words');f.here('trip');f.here('media');assert.strictEqual(on(),'rl-music,'+(d==='hud'?'big':'words')+',true');
 BC.setNow({cluster:false,hud:false});assert.strictEqual(on(),'own,'+plain+',false','the common screen as it was');BC.setNow({hud:d==='hud',cluster:d==='cluster'});assert.strictEqual(on(),'rl-music,'+(d==='hud'?'big':'words')+',true','kept for the next time');BC.setNow({cluster:false,hud:false});f.stop();
 // a page kept before 1.6.47 (no look of its own): the common screen's
 {const all=JSON.parse(v[pk]);delete all.ID7.media.look;v[pk]=JSON.stringify(all);v.bcCommon='';v[LOOK]='cover';const g=new BC.BcFollow({settings:st,signals:{loadConfig:()=>null},apply:x=>Object.keys(x).forEach(k=>st.set(k,x[k]))});BC.setNow({hud:d==='hud',cluster:d==='cluster'});g.here('trip');g.here('media');assert.strictEqual(on(),'rl-music,cover,true');BC.setNow({cluster:false,hud:false});g.stop();}
 // a drive mode's own screen
 v[d+'Design']='own';v[LOOK]=plain;v[d+'ModeSetup']=JSON.stringify({sport:{out:'redline'},comfort:{out:'redline'}});p.modeEdit(d,'comfort');tap('rl-music');tap('look-cover');tap('next');tap('done');assert.strictEqual(on(),'own,'+plain+',false','the common screen put back');
 const cfg=settings(v);assert.strictEqual(screenSettings(cfg,d,'COMFORT')['lyrics'+C],true);assert.strictEqual(screenSettings(cfg,d,'COMFORT')[LOOK],'cover');assert.strictEqual(screenSettings(cfg,d,'SPORT')['lyrics'+C],false);
}
console.log('PASS: the Music look with a BC page and with a drive mode\'s own screen, HUD and cluster');
})().catch(e=>{console.error(e);process.exitCode=1;});
