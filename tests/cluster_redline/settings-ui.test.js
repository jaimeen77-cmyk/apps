'use strict';
const assert=require('assert'),path=require('path'),fs=require('fs');
const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage,TABS}=require(dir+'/settings-ui'),{Canvas}=require(dir+'/kit/canvas'),{t}=require(dir+'/kit/i18n'),spec=require(dir+'/kit/app-spec.json');
const values={};spec.settings.forEach(s=>values[s.key]=s.default);const store={schema:spec.settings,get:k=>values[k],set:(k,v)=>values[k]=v},page=new SettingsPage(store,null,'test');
const labels=[],text=Canvas.prototype.text;Canvas.prototype.text=function(v){labels.push(t(v));return text.apply(this,arguments);};
try{
 // (1.4.54) Korean edition: the cluster tab is a hidden menu until three presses on HUD within 2 s; English shows it as before
 {const ko=require(dir+'/strings').language()==='ko',p=new SettingsPage(store,null,'test'),cv=p.draw(new Canvas(1600,520));
  assert.strictEqual(cv.tabRects.length,ko?4:5,'cluster tab hidden in Korean');assert.strictEqual(cv.targets.some(r=>r.id==='tab2'),!ko);
  if(ko){p.tapCluster();assert.strictEqual(p.tab,0,'the CLUSTER bar button does nothing while hidden');
   p.tapTab(2);assert.strictEqual(p.tab,3,'the third visible tab is NAV while hidden');
   p.tapHud(1000);p.tapHud(1500);p.tapHud(1800);assert.strictEqual(p.tab,1,'(1.5.0) HUD presses no longer open it');assert(!p.visibleTabs().includes(2));
   // (1.5.0) Hidden settings (three presses on Basic) -> Cluster settings menu: On
   p.tapBasic(9000);p.tapBasic(9300);p.tapBasic(9600);assert.strictEqual(p.tab,5);p.move(4);p.activate();assert.strictEqual(store.get('clusterMenu'),'on');p.tapCluster();assert.strictEqual(p.tab,2,'three presses open the cluster settings');
   const c2=p.draw(new Canvas(1600,520));assert.strictEqual(c2.tabRects.length,6,'all five and Hidden settings');assert(c2.targets.some(r=>r.id==='tab2'));
   p.tapTab(3);assert.strictEqual(p.tab,3,'then the tabs are all there');p.tapCluster();assert.strictEqual(p.tab,2,'and the bar button works');}}
 for(let i=0;i<4;i++){
  page.selectTab(i);const cv=page.draw(new Canvas(1600,520));assert.strictEqual(cv.tabRects.length,page.visibleTabs().length);for(const r of cv.targets)assert(r.x>=0&&r.y>=0&&r.x+r.w<=1600&&r.y+r.h<=520);
  const full=new Canvas(1600,520);full.chrome={};page.draw(full);assert.strictEqual(full.chrome.tabs.tabs.length,page.visibleTabs().length);
 }
 // 1.3.84: the drive-mode display screen replaces the Sport / All modes rows: a group's output, written for every group
 const M=require('./screens-menu');M.open(page,'hud','mode-sport');{const cv=page.draw(new Canvas(1600,520));cv.targets.find(t=>t.id==='out-redline').run();}
 assert.strictEqual(JSON.parse(values.hudModeSetup).sport.out,'redline');assert.deepStrictEqual(Object.keys(JSON.parse(values.hudModeSetup)),['sport','comfort','eco','other']);page.back();
 M.step(page,'design','hud','mode-common');page.draw(new Canvas(1600,520));page.choose(1);page.draw(new Canvas(1600,520));page.decoLeave();assert.strictEqual(values.hudAlertStyle,'circle');
 M.step(page,'design','cluster','mode-sport');page.draw(new Canvas(1600,520));page.choose(0);page.draw(new Canvas(1600,520));assert.strictEqual(M.shown(page).clusterAlertStyle,'bar');page.decoLeave();
 if(require(dir+'/kit/locale.json').language==='ko'){
  const atlas=require(dir+'/kit/fonts/korean.json').sizes[0].glyphs;
  for(const label of labels)for(const ch of label)if(/[가-힣]/.test(ch))assert(atlas[ch.charCodeAt(0)],'missing Korean glyph '+ch);
  for(const key of TABS)assert.notStrictEqual(key==='Favorites'?require(dir+'/strings').tr(key):t(key),key);
 }
 console.log('PASS: bilingual four-tab settings, tap bounds, native chrome tabs, per-display output/style persistence and Korean glyph coverage');
}finally{Canvas.prototype.text=text;}
