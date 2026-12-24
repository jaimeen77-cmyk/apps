'use strict';
// 1.6.84 (a cafe comment, the user's mock-up): Basic -> HUD position / size -> HUD arrangement, the layout's parts and the
// features in one screen. One at a time as it opens; a button shows the features on, one those off too; First place.
const assert=require('assert'),path=require('path'),stage=process.argv[2];if(!stage){console.log('SKIP: hud-arrange needs a built stage');process.exit(0);}
const js=path.join(path.resolve(stage),'source/javascript'),D=require(path.join(js,'display-config')),{SettingsPage}=require(path.join(js,'settings-ui')),{Canvas}=require(path.join(js,'kit/canvas')),O=require(path.join(js,'outputs')),spec=require(path.join(js,'kit/app-spec.json'));
function make(more){const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});Object.assign(v,{hudDesign:'rl-standard',hudHeadway:'simple',hudWeather:'always',hudTurnSignals:'off',hudMusic:'off'},more);
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'test');
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},find=id=>scr().find(t=>t.id===id),tap=id=>{const t=find(id);assert(t,'no '+id);t.act();};
 page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();tap('place-layout');
 const all=page.arrangeChips(Object.assign({},page.config()));const id=k=>{const was=page.placeMode;page.placeMode='all';const c=page.arrangeChips(page.config());page.placeMode=was;return c.face.concat(c.feat).find(x=>x.p.key===k).id;};void all;
 return {v,page,scr,find,tap,id};}
{const o=make(),{v,page,find,tap,id}=o;
 assert.strictEqual(v.layoutPreview||'','','nothing selected: nothing shown');
 assert(find(id('RlGear'))&&find(id('Headway'))&&find(id('Weather')),'both groups in one screen');assert(!find(id('Music'))&&!find(id('Turn')),'a feature off: not listed');
 assert(!find('presets'),'no Save / load');
 // one at a time
 tap(id('Weather'));assert(/^hud:Weather@\d+$/.test(v.layoutPreview),v.layoutPreview);
 const pv=()=>D.layoutPreview({layoutPreview:v.layoutPreview});assert(!D.previewShows(pv(),true,p=>p==='Headway')&&D.previewShows(pv(),true,p=>p==='Weather'),'only the one selected');
 tap('right');assert.strictEqual(v.hudWeatherOffsetX,10);tap('left');tap('size-plus0');
 // the features on together, the selected one kept
 tap('show-on');assert(/^hud:Weather@\d+~on$/.test(v.layoutPreview),v.layoutPreview);assert(D.previewShows(pv(),true,p=>p==='Headway')&&!D.previewShows(pv(),false,p=>p==='Music'));
 // from a feature to a layout part and back: alone, the show button stays
 tap(id('RlGear'));assert.deepStrictEqual([...page.layoutSelected],['RlGear']);assert(/^hud:RlGear@\d+~on$/.test(v.layoutPreview),v.layoutPreview);tap('right');assert.strictEqual(v.hudRlGearOffsetX,10);assert.strictEqual(v.hudWeatherOffsetX,0,'the weather stays');
 // those off too: listed, movable
 tap('show-off');assert(/~all$/.test(v.layoutPreview));tap(id('Music'));tap('up');assert(v.hudMusicOffsetY<0);assert(o.scr().every(t=>t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520),'inside the screen');
 const T=o.scr().filter(t=>!/^tab/.test(t.id));T.forEach((a,i)=>T.slice(i+1).forEach(b=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,'no button over another: '+a.id+' '+b.id)));
 // pressed again: one at a time; the one selected stays listed though off
 tap('show-off');assert(/^hud:Music@\d+$/.test(v.layoutPreview),v.layoutPreview);assert(find(id('Music')));
 // the controller: the cursor stays on the button pressed though the list grows
 const at=()=>{o.scr();return page.layoutActions.findIndex(t=>t.id==='show-off');};page.choice=at();page.press();assert.strictEqual(page.choice,at());page.press();assert.strictEqual(page.choice,at());
 page.choice=page.layoutActions.findIndex(t=>t.id===id('RlRpm'));page.press();assert.deepStrictEqual([...page.layoutSelected],['RlRpm']);assert.strictEqual(page.layoutActions[page.choice].id,id('RlRpm'));
 // First place: twice; only what is selected
 v.hudHeadwayOffsetX=50;v.hudWeatherOffsetX=60;v.hudWeatherScale=130;v.hudWeatherScaleX=120;tap(id('Weather'));tap('first-place');assert.strictEqual(v.hudWeatherOffsetX,60,'the first press asks');tap('first-place');
 assert.deepStrictEqual([v.hudWeatherOffsetX,v.hudWeatherScale,v.hudWeatherScaleX,v.hudHeadwayOffsetX],[D.defaults.hudWeatherOffsetX,D.defaults.hudWeatherScale,D.defaults.hudWeatherScaleX,50]);
 tap(id('Headway'));tap('first-place');tap(id('Weather'));tap('first-place');assert.strictEqual(v.hudHeadwayOffsetX,50,'another selection asks again');tap(id('Weather'));
 // Whole layout: its elements too, the features not
 v.hudRlModeHidden=true;tap(id('RpmGauge'));tap('first-place');tap('first-place');assert.strictEqual(v.hudRlGearOffsetX,0);assert.strictEqual(v.hudRlModeHidden,true,'hidden stays hidden');assert.strictEqual(v.hudHeadwayOffsetX,0+50);
 // Back: the menu, no preview; opened again one at a time
 tap('show-on');page.back();assert.strictEqual(page.open,'place');assert.strictEqual(v.layoutPreview,'');tap('place-layout');assert.strictEqual(page.placeMode,'off');}
// the turn signals together: each side's own move too
{const o=make({hudTurnSignals:'on',hudTurnOffsetX:20,hudTurnLeftOffsetX:-30});o.tap(o.id('Turn'));o.tap('first-place');o.tap('first-place');assert.deepStrictEqual([o.v.hudTurnOffsetX,o.v.hudTurnLeftOffsetX],[0,0]);}
// the weather at the HUD's edge: held there, the way back answers at once (it had no place of its own in the settings screen)
{const o=make();o.tap(o.id('Weather'));for(let i=0;i<90;i++)o.page.adjust(0,-1);const x=()=>D.weatherRect(o.page.config()).x,a=x();assert.strictEqual(a,D.HUD_VIEW.x);o.page.adjust(0,1);assert(x()>a);}
// a navigation part being placed with the features on: the layout shows too, whatever the drive mode shows
{const src=O.previewConfig({hudNavHidden:true},'hud',{tab:'nav',part:'Direction',mode:'on'});assert.strictEqual(src.hudNavHidden,false);assert(/pv\.tab!=='nav'\|\|pv\.mode==='on'/.test(String(O.Outputs)));}
// a drive mode's own screen: its layout alone, as before
{const o=make();o.page.leave();o.page.modeEdit('hud','sport');o.page.bcLayout();assert(!o.page.arranging());assert(!o.find('show-on')&&o.find('presets'));o.page.modeEditEnd(false);}
console.log('PASS: HUD arrangement: layout and features in one screen, the show buttons, First place');
