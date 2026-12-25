'use strict';
// 1.6.84 (a cafe comment, the user's mock-up): Basic -> HUD position / size -> HUD arrangement, the layout's parts and the
// features in one screen. One at a time as it opens; a button shows the features on, one those off too; First place.
const assert=require('assert'),path=require('path'),stage=process.argv[2];if(!stage){console.log('SKIP: hud-arrange needs a built stage');process.exit(0);}
const js=path.join(path.resolve(stage),'source/javascript'),D=require(path.join(js,'display-config')),{SettingsPage}=require(path.join(js,'settings-ui')),{Canvas}=require(path.join(js,'kit/canvas')),O=require(path.join(js,'outputs')),spec=require(path.join(js,'kit/app-spec.json'));
function make(more){const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{hudDesign:'rl-standard',hudHeadway:'simple',hudWeather:'always',hudTurnSignals:'off',hudMusic:'off'},more);
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'test');
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},find=id=>scr().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,'no '+id);t.act();};
 page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();tap('place-layout');
 const id=k=>{const c=page.arrangeChips(page.config());return c.face.concat(c.feat).find(x=>x.p.key===k).id;};
 return {v,page,scr,find,tap,id};}
{const o=make(),{v,page,find,tap,id}=o;
 assert.strictEqual(v.layoutPreview||'','','nothing selected: nothing shown');
 assert(find(id('RlGear'))&&find(id('Headway'))&&find(id('Weather')),'both groups in one screen');assert.strictEqual(o.scr().filter(t=>/^part\d/.test(t.id)).length,27,'every feature listed');tap(id('Music'));assert(page.layoutSelected.has('Music'),'one switched off can be selected');tap('up');tap('size-plus0');assert(/Switched off/.test(page.layoutNote.text));assert(!v.hudMusicOffsetY&&(v.hudMusicScale===undefined||v.hudMusicScale===D.defaults.hudMusicScale),'but not moved');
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
 // the look of the others: a button each, which shows them too; pressed again it stays
 tap('look-dim');assert(/~dimon$/.test(v.layoutPreview));assert(D.previewShows(pv(),true,p=>p==='Headway')&&!D.previewShows(pv(),false,()=>false));assert.strictEqual(D.faintPart(pv()),'RlGear');tap('look-dim');assert(/~dimon$/.test(v.layoutPreview));tap('show-on');assert(!/~/.test(v.layoutPreview));tap('look-dim');tap('look-box');assert(/~boxon$/.test(v.layoutPreview));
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
{const B=require(path.join(js,'arrange-boxes'));B.FEATURE_PARTS.forEach(p=>{const o=make({hudDesign:p.kind==='arnav'?'rl-arnav':'rl-standard'}),{v,page,tap,id}=o,on=()=>B.partOn(page.config(),p),press=()=>{if(!page.layoutSelected.has(p.key))tap(id(p.key));tap('toggle-Hidden');};
 if(!on()){press();assert(on(),p.key+' switched on');}
 const was=JSON.stringify(page.config());press();assert(!on(),p.key+' off');assert.strictEqual(page.layoutSelected.size,0);press();assert(on(),p.key+' on again');
 const a=JSON.parse(was),b=JSON.parse(JSON.stringify(page.config()));['layoutPreview','arrangeWas'].forEach(k=>{delete a[k];delete b[k];});assert.deepStrictEqual(b,a,p.key+': as it was');});
 // the turn signals: one side off leaves the other; the danger alerts: only those that were on come back
 {const o=make({hudTurnSignals:'on'});o.tap(o.id('TurnLeft'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudTurnSignals,'on');assert.strictEqual(o.v.hudTurnLeftHidden,true);assert(!o.v.hudTurnRightHidden);}
 {const o=make({hudIce:'on'});o.tap(o.id('Danger'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudIce,'off');o.tap(o.id('Danger'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudIce,'on');assert.notStrictEqual(o.v.hudRest,'on');}
 // the AR layout's own part with another layout: says so
 {const o=make(),p=B.FEATURE_PARTS.find(x=>x.kind==='arnav');o.tap(o.id(p.key));o.tap('toggle-Hidden');assert(/AR navigation/.test(o.page.layoutNote.text));}
 // a layout part: its Hidden, as before
 {const o=make();o.tap(o.id('RlGear'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudRlGearHidden,true);o.tap(o.id('RlGear'));o.tap('toggle-Hidden');assert.strictEqual(o.v.hudRlGearHidden,false);}}
// a drive mode's own screen: its layout alone, as before
{const o=make();o.page.leave();o.page.modeEdit('hud','sport');o.page.bcLayout();assert(!o.page.arranging());assert(!o.find('show-on')&&o.find('presets'));o.page.modeEditEnd(false);}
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
console.log('PASS: HUD arrangement: layout and features in one screen, the show buttons, First place');
