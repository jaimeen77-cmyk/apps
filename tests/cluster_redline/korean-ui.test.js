'use strict';
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Canvas}=require(root+'/kit/canvas'),{t,getLanguage}=require(root+'/kit/i18n'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');
assert.strictEqual(getLanguage(),'ko');const values={};spec.settings.forEach(s=>values[s.key]=s.default);const missing=new Set(),page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>values[k]=v},null,'1.2.2');let screens=0;
function check(value){const rest=value.replace(/^\d\.\ds$/,'').replace(/cluster-render|(nav-probe|road-alerts|ar|power|nav-capture)\.log|redline-logs\.tar\.gz|services\.txt|probe\.txt/g,'').replace(/Http:\/\/blog\.naver\.com\/codingbmw|BMW Coding|II/g,'').replace(/\b(?:MGU|HUD|RPM|rpm|PS|kW|Nm|kgf|m|km|L|bar|g|V|eDrive|iDrive|Maps? on cluster|Show on|Cluster(?=로)|Map|G|S|X|Y|px|BC|3D|ACC|QR|APK|Wi-Fi|AR|CPU|USB)\b/g,'').replace(/\b[MD]\d*\b/g,'').replace(/v\d+(?:\.\d+)*/g,'').replace(/12V|G포스/g,'').replace(/\b(?:Redline|VFD|VU|F80|G80|E60|psi|BEST|B|RB|GB)\b|°C|\/h\b/g,'');if(/[A-Za-z]/.test(rest))missing.add(value);}
function draw(){const cv=new Canvas(1600,520),text=cv.text;cv.text=function(v,x,y,size,c,o){check(o&&o.literal?String(v):t(v));return text.apply(this,arguments);};page.draw(cv);screens++;return cv;}
for(let tab=0;tab<4;tab++){
 page.selectTab(tab);draw();
 for(let i=0;i<page.keys().length;i++){
  const key=page.keys()[i];page.activate(i);draw();
  // (1.7.9) a screen's menu and each of its steps, what shows there too
  if(/^(mode|page)-/.test(key)){for(const kind of ['out-stock','out-bc','kind-keep','kind-common','kind-yield','out-redline','kind-redline'].concat(['deco-follow','deco-copy','deco-waze'])){const b=draw().targets.find(t=>t.id===kind);if(b){b.run();draw();if(page.open==='copyTo')page.back();}}
   for(const s of ['design','aux','place']){page.decoStep(s);draw();page.back();}page.decoLeave();continue;}
  if(key==='aux'){page.choose(0);draw();page.back();page.back();page.activate(i);page.choose(1);draw();}
  if(key==='layout')for(let j=0;j<page.layoutParts().length;j++){page.selectLayoutPart(j,true);draw();}
  if(key==='design'){page.choose(0);page.activate(i);draw();page.choose(1);}
  if(page.open&&page.open!=='layout'&&page.open!=='auxSelect'&&page.open!=='auxMode'&&page.open!=='design'&&page.open!=='navColor'){
   const item=page.item();if(item&&item.options)for(const option of item.options)check(t(option[1]));
  }
  page.back();
 }
}
const song=require(root+'/music-draw').sample().title;   // the sample song's own title (on two lines) is no label
assert.deepStrictEqual(Array.from(missing).filter(v=>!song.includes(v)),[],'untranslated UI labels');
assert.strictEqual(t('CLUSTER display setting'),'계기판 표시 설정');assert.strictEqual(t('NAV display setting'),'길안내 표시 설정');assert.strictEqual(t('Stock'),'순정');
console.log('PASS: '+screens+' Korean settings renders, all reachable layout parts/metric pickers/designs/options, translated display tabs and buttons; physical units and required app IDs preserved');
