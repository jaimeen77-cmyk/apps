'use strict';
// 1.6.84 (a cafe comment, the user's mock-up): Basic -> HUD position / size -> HUD arrangement, the layout's parts and the
// features in one screen. One at a time as it opens; a button shows the features on, one those off too; First place.
const assert=require('assert'),path=require('path'),stage=process.argv[2];if(!stage){console.log('SKIP: hud-arrange needs a built stage');process.exit(0);}
const js=path.join(path.resolve(stage),'source/javascript'),D=require(path.join(js,'display-config')),{SettingsPage}=require(path.join(js,'settings-ui')),{Canvas}=require(path.join(js,'kit/canvas')),O=require(path.join(js,'outputs')),M=require('./screens-menu'),spec=require(path.join(js,'kit/app-spec.json'));
function make(more){const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{hudDesign:'rl-standard',hudHeadway:'simple',hudWeather:'always',hudTurnSignals:'off',hudMusic:'off'},more);
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'test');
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},find=id=>scr().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,'no '+id);t.act();};
 page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();tap('place-layout');
 const id=k=>{const c=page.arrangeChips(page.config());return c.face.concat(c.feat).find(x=>x.p.key===k).id;};
 return {v,page,scr,find,tap,id};}
{const o=make(),{v,page,find,tap,id}=o;
 assert.strictEqual(v.layoutPreview||'','','nothing selected: nothing shown');
 assert(find(id('RlGear'))&&find(id('Headway'))&&find(id('Weather')),'both groups in one screen');assert.strictEqual(o.scr().filter(t=>/^part\d/.test(t.id)).length,25,'every feature listed (the turn zoom map since 1.7.46, the engine warm-up in the danger alerts since 1.7.11), the AR layout\'s parts not');tap(id('Music'));assert(page.layoutSelected.has('Music'),'one switched off can be selected');tap('up');tap('size-plus0');assert(/Switched off/.test(page.layoutNote.text));assert(!v.hudMusicOffsetY&&(v.hudMusicScale===undefined||v.hudMusicScale===D.defaults.hudMusicScale),'but not moved');
 tap('toggle-Hidden');assert.strictEqual(v.hudMusic,'on','switched on here');tap('up');assert(v.hudMusicOffsetY<0);tap('down');tap('toggle-Hidden');assert.strictEqual(v.hudMusic,'off');assert.strictEqual(page.layoutSelected.size,0);assert(!v.layoutPreview,'and off the HUD');
 assert(!find('presets'),'no Save / load');
 // one at a time
 tap(id('Weather'));assert(/^hud:Weather@\d+$/.test(v.layoutPreview),v.layoutPreview);
 const pv=()=>D.layoutPreview({layoutPreview:v.layoutPreview});assert(!D.previewShows(pv(),true,p=>p==='Headway')&&D.previewShows(pv(),true,p=>p==='Weather'),'only the one selected');
 tap('right');assert.strictEqual(v.hudWeatherOffsetX,10);tap('left');tap('size-plus0');
 // the features on together, the selected one kept
 tap('show-on');assert(/^hud:Weather@\d+~boxon$/.test(v.layoutPreview),v.layoutPreview);assert(D.previewShows(pv(),true,p=>p==='Weather')&&!D.previewShows(pv(),true,p=>p==='Headway'),'only the selected one as it is, the others outlines');assert.strictEqual(require(path.join(js,'policy')).settings({layoutPreview:v.layoutPreview}).layoutPreview,v.layoutPreview,'the worker reads it');
 // from a feature to a layout part and back: alone, the show button stays
 tap(id('RlGear'));assert.deepStrictEqual([...page.layoutSelected],['RlGear']);assert(/^hud:RlGear@\d+~boxon$/.test(v.layoutPreview),v.layoutPreview);tap('right');assert.strictEqual(v.hudRlGearOffsetX,10);assert.strictEqual(v.hudWeatherOffsetX,0,'the weather stays');
 // (the user) the look of the others: a button each, outlines unless chosen; dimmed and showing nothing until the features are shown
 tap('look-dim');assert(/~dimon$/.test(v.layoutPreview));assert(D.previewShows(pv(),true,p=>p==='Headway')&&!D.previewShows(pv(),false,()=>false));assert.strictEqual(D.faintPart(pv()),'RlGear');tap('look-dim');assert(/~dimon$/.test(v.layoutPreview));tap('show-on');assert(!/~/.test(v.layoutPreview));tap('look-box');assert(!/~/.test(v.layoutPreview),'dimmed: nothing');tap('show-on');assert(/~dimon$/.test(v.layoutPreview),'the look chosen is kept');tap('look-box');assert(/~boxon$/.test(v.layoutPreview));
 // a feature off, opened from its own screen: movable there
 page.placeMode='off';page.openLayout('features','Music');tap('show-on');tap('toggle-Hidden');tap('up');assert(v.hudMusicOffsetY<0);assert(o.scr().every(t=>t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520),'inside the screen');
 const T=o.scr().filter(t=>!/^tab/.test(t.id));T.forEach((a,i)=>T.slice(i+1).forEach(b=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'no button over another: '+a.id+' '+b.id)));
 // pressed again: one at a time; the one selected stays listed though off
 tap('show-on');assert(/^hud:Music@\d+$/.test(v.layoutPreview),v.layoutPreview);
 // the controller: the cursor stays on the button pressed
 const at=()=>{o.scr();return page.layoutActions.findIndex(t=>t.id==='show-on');};page.choice=at();page.press();assert.strictEqual(page.choice,at());page.press();assert.strictEqual(page.choice,at());
 page.choice=page.layoutActions.findIndex(t=>t.id===id('RlRpm'));page.press();assert.deepStrictEqual([...page.layoutSelected],['RlRpm']);assert.strictEqual(page.layoutActions[page.choice].id,id('RlRpm'));
 // First place: twice; only what is selected
 v.hudHeadwayOffsetX=50;v.hudWeatherOffsetX=60;v.hudWeatherScale=130;v.hudWeatherScaleX=120;tap(id('Weather'));tap('first-place');assert.strictEqual(v.hudWeatherOffsetX,60,'the first press asks');tap('first-place');
 assert.deepStrictEqual([v.hudWeatherOffsetX,v.hudWeatherScale,v.hudWeatherScaleX,v.hudHeadwayOffsetX],[D.defaults.hudWeatherOffsetX,D.defaults.hudWeatherScale,D.defaults.hudWeatherScaleX,50]);
 tap(id('Headway'));tap('first-place');tap(id('Weather'));tap('first-place');assert.strictEqual(v.hudHeadwayOffsetX,50,'another selection asks again');tap(id('Weather'));
 // Whole layout: its elements too, the features not
 v.hudRlModeHidden=true;tap(id('RpmGauge'));tap('first-place');tap('first-place');assert.strictEqual(v.hudRlGearOffsetX,0);assert.strictEqual(v.hudRlModeHidden,true,'hidden stays hidden');assert.strictEqual(v.hudHeadwayOffsetX,50);
 // Turn feature on / off switches the feature itself off; on again as it was set
 v.hudHeadway='detail';tap(id('Headway'));tap('toggle-Hidden');assert.strictEqual(v.hudHeadway,'off');assert(!v.hudHeadwayHidden);tap(id('Headway'));tap('toggle-Hidden');assert.strictEqual(v.hudHeadway,'detail');
 // Back: the menu, no preview; opened again one at a time
 tap('show-on');page.back();assert.strictEqual(page.open,'place');assert.strictEqual(v.layoutPreview,'');tap('place-layout');assert.strictEqual(page.placeMode,'off');}
// (1.7.71) the stock ACC area on the common screen, and opened from its own screen
{const o=make();Object.assign(o.v,{hudAccOffsetX:-116,hudAccOffsetY:28,hudAccScale:100});o.page.accReturn=true;o.tap(o.id('Acc'));const x=o.v.hudAccOffsetX,z=o.v.hudAccScale;o.tap('left');assert(o.v.hudAccOffsetX<x);o.tap('size-plus0');assert(o.v.hudAccScale>z);o.page.placeMode='off';o.page.openLayout('features','Acc');const y=o.v.hudAccOffsetY;o.tap('up');assert(o.v.hudAccOffsetY<y);}
// the turn signals together: each side's own move too
{const o=make({hudTurnSignals:'on',hudTurnOffsetX:20,hudTurnLeftOffsetX:-30});o.tap(o.id('Turn'));o.tap('first-place');o.tap('first-place');assert.deepStrictEqual([o.v.hudTurnOffsetX,o.v.hudTurnLeftOffsetX],[0,0]);}
// the weather at the HUD's edge: held there, the way back answers at once (it had no place of its own in the settings screen)
{const o=make();o.tap(o.id('Weather'));for(let i=0;i<90;i++)o.page.adjust(0,-1);const x=()=>D.weatherRect(o.page.config()).x,a=x();assert.strictEqual(a,D.HUD_VIEW.x);o.page.adjust(0,1);assert(x()>a);}
// a navigation part being placed with the features on: the layout shows too, whatever the drive mode shows
{const src=O.previewConfig({hudNavHidden:true},'hud',{tab:'nav',part:'Direction',mode:'on'});assert.strictEqual(src.hudNavHidden,false);assert(/pv\.tab!=='nav'\|\|pv\.mode\)/.test(String(O.Outputs)));}
// what is not selected: an outline with its name (arrange-boxes.js); the picture holds the selected part alone
{const B=require(path.join(js,'arrange-boxes')),compose=require(path.join(js,'hud-compose')),{settings}=require(path.join(js,'policy'));
 const base={hudDesign:'rl-standard',hudHeadway:'simple',hudWeather:'always',hudTurnSignals:'on',hudMusic:'off',hudTrafficLight:'on'},cfg=settings(base),on=(part,mode,tab)=>({display:'hud',tab:tab||'hud',part,mode:mode||'boxon'});
 const keys=(c,p)=>B.boxes(c,p).map(b=>b.name+(b.sel?'*':'')),n=k=>B.boxes(cfg,on(k)).filter(b=>b.sel).length;
 assert.strictEqual(n('Weather'),1);assert.strictEqual(n('Turn'),2,'both turn signals framed');assert.strictEqual(n('RlGear'),1);assert.strictEqual(n(''),0,'nothing selected: outlines only');
 assert(B.boxes(cfg,on('RpmGauge')).every(b=>!b.sel)&&B.boxes(cfg,on('RpmGauge')).length<B.boxes(cfg,on('')).length,'Whole layout: no outline over its elements');
 assert.strictEqual(B.boxes(settings(Object.assign({},base,{hudWeatherHidden:true})),on('')).length,B.boxes(cfg,on('')).length-1,'a hidden one has none');
 assert.strictEqual(B.boxes(settings(Object.assign({},base,{hudRlGearHidden:true})),on('RlGear')).filter(b=>b.sel).length,1,'a hidden one being placed is framed');void keys;
 // drawn inside each outline: only the selected element
 const ink=(im,r)=>{let k=0;for(let y=Math.max(0,r.y|0);y<Math.min(480,r.y+r.h);y++)for(let x=Math.max(0,r.x|0);x<Math.min(800,r.x+r.w);x++)if(im.d[(y*800+x)*4+3]>40)k++;return k;};
 const shot=(part,tab)=>{const p=on(part,'boxon',tab),c=O.previewConfig(cfg,'hud',p);return compose.draw({config:c,rpm:4200,gear:'D4',mode:'SPORT',aux:{},navigation:tab==='nav'?O.sampleNavigation():null,only:O.onlyPart(c,p)});};
 const at=k=>{const b=B.boxes(cfg,on(k)).find(x=>x.sel);return b.r;},gear=at('RlGear'),gauge=at('RlGauge'),dir=at('Direction');
 let im=shot('RlGear');assert(ink(im,gear)>100&&ink(im,gauge)===0,'the gear alone, where its outline was');
 im=shot('RlGauge');assert(ink(im,gauge)>1000&&ink(im,at('RlRpm'))===0);im=shot('Weather');assert.strictEqual(ink(im,{x:0,y:0,w:800,h:480}),0,'a feature selected: no layout drawn');
 im=shot('Direction','nav');assert(ink(im,dir)>100&&ink(im,at('Lanes'))===0&&ink(im,gauge)===0,'the arrow alone');im=shot('RpmGauge');assert(ink(im,gear)>100&&ink(im,gauge)>1000,'Whole layout: all of it');
 assert.strictEqual(O.onlyPart({},on('RlGear','on')),null,'the other previews draw everything, as before');
 // the picture is sent once, again only when something moved, and given back at the end
 const log=[],o=new B.ArrangeBoxes({image:x=>{log.push('image');return 1;},pixels:()=>log.push('px'),set:()=>log.push('set'),drop:()=>log.push('drop')});
 o.tick(cfg,on('Weather'));o.tick(cfg,on('Weather'));o.tick(settings(base),on('Weather'));assert.deepStrictEqual(log,['image','px','set'],'drawn once');
 o.tick(settings(Object.assign({},base,{hudWeatherOffsetX:-40})),on('Weather'));assert.strictEqual(log.filter(x=>x==='px').length,2);o.tick(cfg,on('Weather','on'));assert.strictEqual(log[log.length-1],'drop','given back with any other preview');
 // the default design too
 const own=settings(Object.assign({},base,{hudDesign:'own'})),pc=O.previewConfig(own,'hud',on('Weather'));assert(pc.hudRpmGaugeHidden&&pc.hudGearHidden);assert(!O.previewConfig(own,'hud',on('Gear')).hudRpmGaugeHidden);}
// every feature: off and on again by the one button, only its own settings changed
{const B=require(path.join(js,'arrange-boxes'));B.FEATURE_PARTS.filter(p=>p.kind!=='arnav').forEach(p=>{const o=make({hudDesign:p.kind==='arnav'?'rl-arnav':'rl-standard'}),{v,page,tap,id}=o,on=()=>B.partOn(page.config(),p),press=()=>{if(!page.layoutSelected.has(p.key))tap(id(p.key));tap('toggle-Hidden');};
 if(!on()){press();assert(on(),p.key+' switched on');}
 const was=JSON.stringify(page.config());press();assert(!on(),p.key+' off');assert.strictEqual(page.layoutSelected.size,0);press();assert(on(),p.key+' on again');
 const a=JSON.parse(was),b=JSON.parse(JSON.stringify(page.config()));['layoutPreview','arrangeWas'].forEach(k=>{delete a[k];delete b[k];});assert.deepStrictEqual(b,a,p.key+': as it was');});
 // the turn signals: one side off leaves the other; the danger alerts: only those that were on come back
 {const o=make({hudTurnSignals:'on'});o.tap(o.id('TurnLeft'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudTurnSignals,'on');assert.strictEqual(o.v.hudTurnLeftHidden,true);assert(!o.v.hudTurnRightHidden);}
 {const o=make({hudIce:'on'});o.tap(o.id('Danger'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudIce,'off');o.tap(o.id('Danger'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudIce,'on');assert.notStrictEqual(o.v.hudRest,'on');}
 // (the user) AR navigation is a layout: in the layout's row, only with that layout; a layout itself has no on / off, (1.7.80) its parts have
 {const o=make({hudDesign:'rl-arnav'}),c=o.page.arrangeChips(o.page.config());assert(c.face.some(x=>x.p.key==='ArNav')&&c.face.some(x=>x.p.key==='ArPlace')&&!c.feat.some(x=>x.p.kind==='arnav'));
  o.tap(o.id('ArNav'));assert(!o.find('toggle-Hidden'));o.tap('right');assert.strictEqual(o.v.hudArNavOffsetX,10,'moved as any part');o.tap(o.id('RpmGauge'));assert(!o.find('toggle-Hidden'));o.tap(o.id('ArPlace'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudArPlaceHidden,true);o.tap(o.id('ArPlace'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudArPlaceHidden,false,'and back');}
 {const o=make(),c=o.page.arrangeChips(o.page.config());assert(!c.face.concat(c.feat).some(x=>x.p.kind==='arnav'),'not with another layout');o.tap(o.id('RpmGauge'));assert(!o.find('toggle-Hidden'));o.v.hudRpmGaugeHidden=true;o.tap('toggle-Hidden');assert.strictEqual(o.v.hudRpmGaugeHidden,false,'one hidden before comes back');}
 // (the user) the button always there, dimmed with nothing or the whole layout selected; (1.7.4) the same on a BC page's own screen, whose features are its own
 {const o=make();assert(o.find('toggle-dim')&&!o.find('toggle-Hidden'));o.tap(o.id('RpmGauge'));const u=JSON.stringify(o.v);o.tap('toggle-dim');assert.strictEqual(JSON.stringify(o.v),u,'dimmed: nothing');o.tap(o.id('Weather'));assert(o.find('toggle-Hidden')&&!o.find('toggle-dim'));}
 for(const [design,part,key] of [['rl-standard','RlGear','hudRlGearHidden'],['rl-arnav','ArPlace','hudArPlaceHidden']]){const o=make({hudDesign:design}),{page,v}=o;page.leave();page.selectTab(1);M.step(page,'place','hud','page-trip');v.hudDesign=design;
  assert(o.find('toggle-dim'));o.tap(o.id(part));o.tap('toggle-Hidden');assert.strictEqual(v[key],true);o.tap(o.id(part));o.tap('toggle-Hidden');assert.strictEqual(v[key],false,'and back');o.tap(o.id('Weather'));assert(o.find('toggle-Hidden'));}
 // (the user) every design has Whole layout first in the row
 for(const [design,first] of [['own','part-all'],['rl-hexagon','partL0'],['rl-arnav','partL0']]){const o=make({hudDesign:design}),row=o.scr().filter(t=>/^part(-all|L)/.test(t.id)).sort((a,b)=>a.y-b.y||a.x-b.x);assert.strictEqual(row[0].id,first);if(design==='own'){o.tap('part-all');o.tap('right');assert.strictEqual(o.v.hudGearOffsetX,10);assert.strictEqual(o.v.hudRpmGaugeOffsetX,10);}}
 // (1.7.80, the user: "on and off for the layouts' parts too, all of them") a layout's part: off leaves the HUD, on again as it was
 {const o=make();o.tap(o.id('RlGear'));o.tap('right');o.tap('toggle-Hidden');assert.strictEqual(o.v.hudRlGearHidden,true);assert.strictEqual(o.page.layoutSelected.size,0);o.tap(o.id('RlGear'));o.tap('right');assert.strictEqual(o.v.hudRlGearOffsetX,10,'off: not moved');o.tap('toggle-Hidden');assert.strictEqual(o.v.hudRlGearHidden,false);assert.strictEqual(o.v.hudRlGearOffsetX,10);}
 // (1.6.89, the user) the M mark a part of the layout's row once shown, the last one, moved and sized, (1.7.11) switched on and off here
 for(const design of ['rl-standard','own','rl-arnav']){const of=make({hudDesign:design,hudMarkHidden:false});{const key=design==='own'?'Mark':'RlMark',m=()=>of.page.arrangeChips(of.page.config()).face.filter(c=>!c.kind).pop();assert.strictEqual(m().p.key,key,'(1.7.11) there while it is off');of.tap(m().id);of.tap('right');assert(!of.v['hud'+key+'OffsetX'],'off: not moved');of.tap('toggle-Hidden');assert.strictEqual(of.v.hudRlMarkHidden,false,'switched on here');of.tap('right');assert.strictEqual(of.v['hud'+key+'OffsetX'],10);of.tap('toggle-Hidden');assert.strictEqual(of.v.hudRlMarkHidden,true,'and off');if(design==='own'){of.tap('part-all');assert(!of.page.layoutSelected.has(key),'the whole layout without it');}}
  
  const o=make({hudDesign:design,hudRlMarkHidden:false}),key=design==='own'?'Mark':'RlMark',c=o.page.arrangeChips(o.page.config()).face.filter(c=>!c.kind).pop();assert.strictEqual(c.p.key,key);assert.strictEqual(c.p.label,'M mark');o.tap(c.id);o.tap('right');assert.strictEqual(o.v['hud'+key+'OffsetX'],10);assert(o.find('toggle-Hidden'));o.tap('first-place');o.tap('first-place');assert.strictEqual(o.v['hud'+key+'OffsetX'],0);assert.strictEqual(o.v.hudRlMarkHidden,false,'still shown');}
 // (the user) as many readout buttons as text readouts chosen, on the default design too; moved and brought back on their own
 for(const design of ['rl-standard','rl-arc','own'])for(const n of [1,2,3,4]){const o=make({hudDesign:design,hudAuxConfig:JSON.stringify({mode:'values',items:['boost','torque','oil','coolant'].slice(0,n)})}),face=o.page.arrangeChips(o.page.config()).face,own=face.filter(c=>/^Readout \d$/.test(c.p.label));
  if(o.page.config().hudDesign!==design)continue;if(n>1||design!=='rl-standard')assert.deepStrictEqual(own.map(c=>c.p.label),[1,2,3,4].slice(0,n).map(i=>'Readout '+i),design+' '+n);
  if(n===4&&design==='own'){o.tap(o.id('RlReadD'));o.tap('right');assert.strictEqual(o.v.hudRlReadDOffsetX,10);assert(o.find('toggle-Hidden'));o.v.hudAuxRightHidden=true;o.tap('toggle-Hidden');assert.strictEqual(o.v.hudAuxRightHidden,false,'hidden with its side before: back');o.v.hudAuxRightOffsetX=40;o.tap('first-place');o.tap('first-place');assert.strictEqual(o.v.hudRlReadDOffsetX,0);assert.strictEqual(o.v.hudAuxRightOffsetX,0);}}
 // (the user) each layout its own parts: AR navigation has the AR ones and the readouts chosen
 {const keys=(m,n)=>{const o=make({hudDesign:'rl-arnav',hudAuxConfig:JSON.stringify({mode:m,items:['boost','torque','oil'].slice(0,n)})});return o.page.arrangeChips(o.page.config()).face.map(c=>c.p.key);};
  assert.deepStrictEqual(keys('values',2),['RpmGauge','RlReadA','RlReadB','RlMark','ArNav','ArPlace']);assert.deepStrictEqual(keys('off',2),['RpmGauge','RlMark','ArNav','ArPlace']);}
 // each button says what is drawn (the user: the clock's says Clock, the compass's Compass)
 {const RL=require(path.join(js,'redline-hud')),names=(d,s)=>{const c=make({[d+'Design']:'rl-'+s}).page.config();assert.strictEqual(c[d+'Design'],'rl-'+s);const m={};D.partsFor(d,c).forEach(x=>{m[x.key]=x.label;});return m;};
  for(const [s,k,l] of [['classic','RlGauge','Clock'],['calm','RlClock','Clock'],['calm','RlGauge','RPM alert'],['compass','RlCompass','Compass'],['eco','RlGauge','Pedal gauge'],['fuel','RlGauge','Fuel economy gauge'],['music','RlGauge','Music'],['aux','RlGauge','RPM alert'],['gg','RlGMeter','G-G trail'],['standard','RlGauge','RPM gauge'],['standard','RlMode','Gearbox mode'],['tyres','RlMode','Drive mode']])assert.strictEqual(names('hud',s)[k],l,s+' '+k);
  assert.strictEqual(names('cluster','classic').RlGauge,'Clock');
  // no two buttons of a layout with one name
  for(const d of ['hud','cluster'])RL.stylesFor(d).forEach(s=>{const c=make({[d+'Design']:'rl-'+s}).page.config();const l=D.partsFor(d,c).map(x=>x.label);assert.strictEqual(new Set(l).size,l.length,d+' '+s+': '+l);assert(l.every(Boolean));});
  const o=make({hudDesign:'own',hudAuxConfig:JSON.stringify({mode:'off',items:[]})});assert(!o.page.arrangeChips(o.page.config()).face.some(c=>/^Aux/.test(c.p.key)),'the default design with no readouts');}
 // a BC page keeps the AR parts' places as its own
 {const o=make({hudDesign:'rl-arnav'}),{page,v}=o;page.leave();v.bcHudPages=JSON.stringify({ID7:{trip:{kind:'redline',design:'rl-arnav'}}});M.step(page,'place','hud','page-trip');o.tap(o.id('ArNav'));o.tap('right');o.tap('size-plus0');o.tap('done');
  const l=JSON.parse(v.bcHudPages).ID7.trip.layout;assert.strictEqual(l.hudArNavOffsetX,10);assert(l.hudArNavScale>100);assert(!v.hudArNavOffsetX&&(v.hudArNavScale||100)===100,'(1.6.94) and not on the common screen');
  M.step(page,'place','hud','page-trip');assert.strictEqual(v.hudArNavOffsetX,10);o.tap(o.id('ArNav'));o.tap('right');o.tap('back');assert.strictEqual(v.hudArNavOffsetX,0,'Back: as before');assert.strictEqual(page.open,'deco');}}
// (the user) the readouts are 1 to 4: the layouts that draw them as one group have each one's own place too
{const RL=require(path.join(js,'redline-hud')),B=require(path.join(js,'arrange-boxes')),compose=require(path.join(js,'hud-compose')),{settings}=require(path.join(js,'policy')),aux=JSON.stringify({mode:'values',items:['boost','torque','oil','coolant']});
 const st={rpm:4200,gear:'D4',mode:'SPORT',aux:{}},draw=(c,m)=>compose.draw(Object.assign({config:c},st,m)).d;
 for(const design of ['rl-standard','rl-digital','rl-vfd','rl-vector','rl-shift','rl-rings']){
  const o=make({hudDesign:design,hudAuxConfig:aux}),cfg=o.page.config(),K=['RlReadA','RlReadB','RlReadC','RlReadD'];if(cfg.hudDesign!==design){assert(design!=='rl-standard');continue;}   // (not offered on the HUD any more)
  const at=(c,k)=>o.page.rlRect(c,{key:k});
  assert.deepStrictEqual(o.page.arrangeChips(cfg).face.map(c=>c.p.key).filter(k=>/^RlRead/.test(k)),['RlRead'].concat(K),design);
  // untouched: the one group as before; as four tiles nearly the same picture
  const whole=draw(cfg),four=draw(Object.assign({},cfg,{hudRlReadSplit:true}));let n=0,ink=0;for(let i=3;i<whole.length;i+=4){ink+=whole[i];n+=Math.abs(whole[i]-four[i]);}assert(n/ink<0.12,design+': where they were '+n/ink);
  o.tap(o.id('RlReadB'));o.tap('up');o.tap('size-plus0');assert.strictEqual(o.v.hudRlReadBOffsetY,-10);const c2=o.page.config();
  ['RlReadA','RlReadC','RlReadD'].forEach(k=>assert.deepStrictEqual(at(c2,k),at(cfg,k),design+': the others stay'));assert(at(c2,'RlReadB').w>at(cfg,'RlReadB').w);
  // all of them: together, never along with one of them
  o.tap(o.id('RlRead'));assert.deepStrictEqual([...o.page.layoutSelected],['RlRead']);const w=at(c2,'RlReadD');o.tap('left');assert(at(o.page.config(),'RlReadD').x<w.x,design+': the group takes them along');o.tap(o.id('RlReadC'));assert.deepStrictEqual([...o.page.layoutSelected],['RlReadC']);
  // one hidden, the others stay; off with the group
  o.v.hudRlReadCHidden=true;const c3=settings(o.v),ids=c=>RL.placed({config:c,rpm:0,gear:'--',aux:{}},RL.rect(c,{x:0,y:0,w:800,h:480},'hud'),'hud',{x:0,y:0,w:800,h:480}).map(e=>e.id).filter(i=>/^read/.test(i));
  assert.deepStrictEqual(ids(c3),['readA','readB','readD']);assert.deepStrictEqual(ids(Object.assign({},c3,{hudRlReadHidden:true})),[]);
  // being placed: it alone is drawn / framed
  const pv={display:'hud',tab:'hud',part:'RlReadA',mode:'boxon'};assert.strictEqual(B.boxes(cfg,pv).filter(b=>b.sel).length,1);assert.strictEqual(B.boxes(c3,Object.assign({},pv,{part:'RlRead'})).filter(b=>b.sel).length,3);
  const pc=O.previewConfig(cfg,'hud',pv),one=draw(pc,{only:'RlReadA'}),all=draw(O.previewConfig(cfg,'hud',Object.assign({},pv,{part:'RlRead'})),{only:'RlRead'}),sum=d=>{let t=0;for(let i=3;i<d.length;i+=4)t+=d[i];return t;};assert(sum(one)>0&&sum(one)<sum(all)*0.5,design+': one alone');}}
// (the user) a HUD that follows the BC pages: the layout is placed on their screen, said here
{const o=make({allHudOutput:'bc'}),texts=()=>{const l=[],cv=new Canvas(1600,520),t=cv.text.bind(cv);cv.text=(x,...a)=>{l.push(String(x));return t(x,...a);};o.page.draw(cv,'',{});return l.join('|');},MENU=[/With BC mode|BC 모드를 쓸 때/,/has its own, the others have these|저장한 화면은 따로 쓰고/,/for each BC page|BC 페이지마다 따로/];
 o.page.back();assert.strictEqual(o.page.open,'place');assert(MENU.every(r=>r.test(texts())),'on the menu already: features once here, layouts for each page');const kept=o.v.allHudOutput;o.v.allHudOutput='redline';assert(!MENU.some(r=>r.test(texts())));o.v.allHudOutput=kept;o.tap('place-layout');
 assert(/BC mode: place|BC 모드를 쓰면/.test(texts()));o.tap(o.id('Weather'));assert(!/BC mode: place|BC 모드를 쓰면/.test(texts()),'a feature is common');const p=make();p.scr();assert(!require(path.join(js,'bc-follow')).bcOf(k=>p.page.config()[k],'hud'));}
// (the user) a BC page's and a drive mode's own layout: the same buttons as HUD arrangement, (1.7.4) its features too, kept for it alone
for(const kind of ['bc','mode'])for(const design of ['rl-standard','own','rl-arnav']){const o=make({hudDesign:design,hudWeatherOffsetX:30}),{page,v,find,tap,id}=o;page.leave();v.bcHudPages=JSON.stringify({ID7:{trip:{kind:'redline',design}}});M.step(page,'place','hud',kind==='mode'?'mode-sport':'page-trip');
 assert(!find('feat-take'));tap(id('Weather'));tap('toggle-Hidden');const off=v.hudWeather;assert(find('feat-take'),'not as in the menus: they can be taken');const t=o.scr();for(const k of ['show-on','look-dim','look-box','first-place','back','done'])assert(t.some(x=>x.id===k),kind+' '+k);assert(!t.some(x=>x.id==='presets'));assert(t.filter(x=>/^part\d/.test(x.id)).length>10,'the features');
 t.filter(x=>!/^tab/.test(x.id)).forEach((a,i,T)=>{assert(a.x>=0&&a.y>=0&&a.x+a.w<=1600&&a.y+a.h<=520);T.slice(i+1).forEach(b=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' '+b.id));});
 const k=design==='rl-standard'?'RlGear':'RpmGauge';if(!page.layoutSelected.has(k))tap(id(k));tap('show-on');assert(/~boxon$/.test(v.layoutPreview));tap('look-dim');assert(/~dimon$/.test(v.layoutPreview));tap('right');assert.strictEqual(v['hud'+k+'OffsetX'],10);
 tap('first-place');tap('first-place');assert.strictEqual(v['hud'+k+'OffsetX'],0);assert.strictEqual(v.hudWeatherOffsetX,30,'the features stay');tap('right');tap('done');
 assert.strictEqual(page.open,'deco');assert.strictEqual(v.layoutPreview,'');assert.strictEqual(page.bcEdit,null);assert.strictEqual(page.placeMode,'off');
 const kept=kind==='bc'?JSON.parse(v.bcHudPages).ID7.trip:JSON.parse(v.hudModeSetup).sport.screen;assert.notStrictEqual(v.hudWeather,off,'the common one is as before');assert.strictEqual(page.featKeys().includes('hudWeather')&&require(path.join(js,'bc-features')).unpack(kept.features,['hudWeather'],()=>require(path.join(js,'policy')).DEFAULTS.hudWeather).hudWeather,off);
 assert.strictEqual(kept.layout['hud'+k+'OffsetX'],10,'kept for the page or the mode');}
// Faint: the picture's other tiles at 35 %, the selected one whole; the overlays by their layers' opacity, nothing drawn again
{const B=require(path.join(js,'arrange-boxes')),compose=require(path.join(js,'hud-compose')),{settings}=require(path.join(js,'policy')),cache=compose.createCache();
 for(const design of ['rl-standard','own']){const cfg=settings({hudDesign:design}),keys=design==='own'?['Gear','RpmValue']:['RlGear','RlRpm'];
  const shot=part=>Buffer.from(compose.draw({config:cfg,rpm:4200,gear:'D4',mode:'SPORT',aux:{},navigation:O.sampleNavigation(),faint:part,renderCache:cache}).d);
  const full=shot(null),sums=(im)=>{let n=0;for(let i=3;i<im.length;i+=4)n+=im[i];return n;},all=sums(full),none=sums(shot('Headway'));
  assert(Math.abs(none/all-D.FAINT)<(design==='own'?0.08:0.03),design+': a feature selected, the picture faint: '+none/all);
  keys.concat(['Direction']).forEach(k=>{const s=sums(shot(k));assert(s>none&&s<all,design+' '+k+': one part whole');});
  if(design!=='own')assert(sums(shot('RpmGauge'))>none*1.8,'Whole layout: all its parts');
  assert(full.equals(shot(null)),design+': and back as it was');}
 const log=[],c=B.faintClient({image:o=>{log.push(['image',o.opacity]);return log.length;},set:(r,o)=>log.push(['set',r,o]),pixels:()=>log.push(['px']),drop(){}}),r=c.image({visible:true});
 c.pixels(r);c.faint(true);c.faint(true);assert.deepStrictEqual(log.slice(2),[['set',1,{opacity:D.FAINT}]],'once, no pixels');c.set(r,{opacity:0});assert.deepStrictEqual(log[3],['set',1,{opacity:0}]);c.set(r,{x:5});assert.deepStrictEqual(log[4],['set',1,{x:5}]);
 c.set(r,{opacity:1});c.faint(false);assert.deepStrictEqual(log[log.length-1],['set',1,{opacity:1}]);}
// (1.6.86, the user) only what is selected is strong, one at a time too: all of the selected ones in the marker, everything else faint
{const o=make({hudWeather:'always',hudHeadway:'simple'}),{settings}=require(path.join(js,'policy')),pv=()=>D.layoutPreview(settings(o.v)),one=p=>q=>q===p;o.tap(o.id('Weather'));assert(/^hud:Weather@\d+$/.test(o.v.layoutPreview));assert.strictEqual(D.faintPart(pv()),'Weather');
 o.tap(o.id('Headway'));assert.deepStrictEqual(D.partsOf(pv()).sort(),['Headway','Weather'],o.v.layoutPreview);assert(D.previewShows(pv(),true,one('Weather'))&&D.previewShows(pv(),true,one('Headway'))&&!D.previewShows(pv(),true,one('Music')));
 o.tap(o.id('Direction'));assert(/^nav:Direction\+/.test(o.v.layoutPreview),'its sample route: '+o.v.layoutPreview);assert.strictEqual(D.partsOf(pv()).length,3);
 for(const s of ['hud:Screen@5~on','hud:Design@5~on','hud:Grid@5','cluster:RlGear@5','hud:@5~on','hud:Weather@5~all',''])assert.strictEqual(D.faintPart(D.layoutPreview({layoutPreview:s},6)),null,s);assert.strictEqual(settings({layoutPreview:'hud:A+@5'}).layoutPreview,'');
 const {boxes}=require(path.join(js,'arrange-boxes'));assert.strictEqual(boxes(settings({hudWeather:'always',hudHeadway:'simple'}),{display:'hud',part:'Weather',also:['Headway'],mode:'boxon'}).filter(b=>b.sel).length,2);
 const compose=require(path.join(js,'hud-compose')),cfg=settings({hudDesign:'rl-standard'}),cache=compose.createCache(),sum=part=>{const d=compose.draw({config:cfg,rpm:4200,gear:'D4',mode:'SPORT',aux:{},faint:part,renderCache:cache}).d;let n=0;for(let i=3;i<d.length;i+=4)n+=d[i];return n;},a=sum('RlGear'),b=sum('RlRpm'),ab=sum('RlGear+RlRpm'),no=sum('Weather');assert(Math.abs((ab-no)-(a-no)-(b-no))<no*0.02,'two whole');}
console.log('PASS: HUD arrangement: layout and features in one screen, the show buttons, First place');
