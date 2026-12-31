'use strict';
// 1.4.13 (the user): Size or Move pressed and nothing changed: the reason in red at the bottom of the Position / size
// screen; the Cluster tab has no ACC row (the cluster cannot give way to ACC) and says so in yellow.
const assert=require('assert'),fs=require('fs'),path=require('path');
const stage=process.argv[2];if(!stage){console.log('SKIP: adjust-notes needs a built stage');process.exit(0);}
const js=path.join(stage,'source/javascript');
const {Canvas}=require(path.join(js,'kit/canvas'));const {SettingsPage}=require(path.join(js,'settings-ui'));const D=require(path.join(js,'display-config'));
const spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8'));
function open(design){const v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});v.hudDesign=design;v.hudRlCalmSpeedHidden=false;   // (1.7.80) the Calm clock's speed is off until switched on
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>v[k]=x,setMany:o=>Object.assign(v,o),onChange(){}},()=>{},spec.version);page.selectTab(0);page.openPlace('hud');return {v,page};}
const texts=(page)=>{const out=[],cv=new Canvas(1600,520),t=cv.text.bind(cv);cv.text=(s,x,y,size,col,o)=>{out.push({s:String(s),col});return t(s,x,y,size,col,o);};page.draw(cv);return out;};
// Size up to the limit: then the red note
{const {v,page}=open(require(path.join(js,'redline-hud')).stylesFor('hud').includes('car')?'rl-car':'rl-calm');const i=page.layoutParts().findIndex(p=>p.key==='RlSpeed');page.layoutPart=i;page.layoutSelected=new Set(['RlSpeed']);
 for(let n=0;n<60;n++)page.adjust(2,1);assert(page.layoutNote,'a note once Size does nothing');
 const red=texts(page).filter(x=>x.col==='#ff4a3a');assert(red.length===1&&/커지지 않음|Not larger/.test(red[0].s),'red: why not larger: '+JSON.stringify(red));
 page.adjust(2,-1);assert.strictEqual(page.layoutNote,null,'a change clears it');
 for(let n=0;n<60;n++)page.adjust(2,-1);assert(/작아지지 않음|Not smaller/.test(tr(page)),'smallest');}
function tr(page){return texts(page).filter(x=>x.col==='#ff4a3a').map(x=>x.s).join(' ');}
// Move to the edge: the red note
{const {page}=open(require(path.join(js,'redline-hud')).stylesFor('hud').includes('car')?'rl-car':'rl-calm');const i=page.layoutParts().findIndex(p=>p.key==='RlSpeed');page.layoutPart=i;page.layoutSelected=new Set(['RlSpeed']);
 for(let n=0;n<200;n++)page.adjust(0,-1);assert(/움직이지 않음|Not moved/.test(tr(page)),'edge: '+tr(page));}
// the Cluster tab: no ACC row; the yellow note
{const v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>v[k]=x,onChange(){}},()=>{},spec.version);page.selectTab(2);
 assert(!page.keys().includes('clusterYieldAcc'),'no ACC row on the Cluster tab');
 assert(texts(page).some(x=>x.col==='#ffd84a'&&/ACC에 양보할 수 없습니다|cannot give way to ACC/.test(x.s)),'the yellow note');}
console.log('PASS: Position / size says in red why Size or Move did nothing (largest, smallest, edge); the Cluster tab has no ACC row and says why in yellow');
