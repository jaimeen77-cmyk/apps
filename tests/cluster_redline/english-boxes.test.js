'use strict';
// (1.6.49) The Latin fonts keep an empty box where the arrow (and a few other signs) would be: no English settings screen draws one.
// Every screen in English, as the English package shows it, and in Korean; curly quotes of a song as straight ones.
// Usage: node english-boxes.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript'),repo=path.join(__dirname,'../..');
const lang=process.argv[3];
if(!lang){for(const l of ['en','ko'])require('child_process').execFileSync('node',[__filename,process.argv[2],l],{stdio:'inherit'});
 const L=require(root+'/lyrics');assert.deepStrictEqual(L.parse('[00:01.00]Don\u2019t say \u201cno\u201d').map(l=>l[1]),['Don\'t say "no"']);assert.strictEqual(L.plain(null),null);
 console.log('PASS: no empty boxes on the settings screens, English and Korean; curly quotes straight');process.exit(0);}
if(lang==='en'){const i=require(root+'/kit/i18n');i.getLanguage=()=>'en';i.t=v=>String(v);}
const fonts=require(root+'/kit/fonts'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');if(lang==='en')spec.settings=JSON.parse(fs.readFileSync(path.join(repo,'apps/cluster_redline/app.json'),'utf8')).settings;
const {SettingsPage}=require(root+'/settings-ui'),{tr}=require(root+'/strings');
const pic=(f,cp)=>{const g=f.glyphs[cp];if(!g||!g[2]||!g[3])return null;let o=g[2]+'x'+g[3]+':';for(let y=0;y<g[3];y++)o+=Buffer.from(f.alpha.subarray((g[1]+y)*f.atlasW+g[0],(g[1]+y)*f.atlasW+g[0]+g[2])).toString('hex');return o;};
const boxes=new Map(),boxOf=f=>{if(!boxes.has(f)){const count={},s=new Set();Object.keys(f.glyphs).forEach(k=>{const p=pic(f,k);if(p)(count[p]=count[p]||[]).push(+k);});Object.keys(count).forEach(p=>{if(count[p].length>=4&&count[p].some(c=>c>=0x2190&&c<=0x2193))count[p].forEach(c=>s.add(c));});boxes.set(f,s);}return boxes.get(f);};
if(lang==='en')assert(boxOf(fonts.get('label',24,'A')).has(0x2192),'the fonts still have the box (else this test can go)');
const bad=new Set(),look=(v,where)=>{const s=String(v),f=fonts.get('label',24,s),b=boxOf(f);for(const c of s)if(b.has(c.codePointAt(0)))bad.add(where+': '+s);};
let screens=0;const src=fs.readFileSync(root+'/settings-ui.js','utf8'),opens=[null].concat(Array.from(new Set((src.match(/open==='[A-Za-z]+'/g)||[]).map(x=>x.slice(8,-1)))));
const lives=[{headway:{}},{headway:{fineSeen:true},lyrics:{net:'unrouted'}}];
for(const tab of [0,1,2,3,4])for(const open of opens)for(const live of lives){const v={};spec.settings.forEach(s=>v[s.key]=s.default);v.clusterMenu='on';const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set(){},setMany(){}},null,'x');p.selectTab(tab);p.open=open;
 const cv=new Canvas(1600,520),text=cv.text;cv.text=function(s){look(s,tab+'/'+open);return 0;};cv.textWidth=()=>10;try{p.draw(cv,'',live);screens++;}catch(e){if(process.env.SHOW)console.log(tab,open,e.message);}void text;}
assert(screens>150,'screens drawn: '+screens);
if(lang==='en')Object.keys(require(root+'/strings').KO).forEach(k=>look(tr(k),'text'));
assert.deepStrictEqual(Array.from(bad),[],lang+': an empty box is drawn');
