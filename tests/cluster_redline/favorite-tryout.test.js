'use strict';
// 1.5.6 (the user): Favorites -> Load: the first press shows the favourite on the HUD (its settings and the layout preview),
// a second press keeps it; another favourite shows that one; another button, Back, another tab or leaving restore the
// settings before. No whole-screen pictures in the settings process any more (they took ~47 MB: the app was closed in use).
// Usage: node favorite-tryout.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),fs=require('fs'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
const spec=require(root+'/kit/app-spec.json');
function page(){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{hudDesign:'rl-standard',shiftRpm:5000});
 v.favorite1=JSON.stringify({version:1,savedAt:1,values:{hudDesign:'rl-aux',shiftRpm:6000}});v.favorite2=JSON.stringify({version:1,savedAt:2,values:{hudDesign:'rl-gg'}});
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};const p=new SettingsPage(st,()=>{},'t');p.selectTab(4);return {p,v};}
{const {p,v}=page();
 p.favAction(1,1);assert.strictEqual(v.hudDesign,'rl-aux','shown at once');assert.strictEqual(v.shiftRpm,6000);const pv=D.layoutPreview(settings(v));assert(pv&&pv.display==='hud','on the HUD: '+v.layoutPreview);
 assert.strictEqual(pv.mode,'on','(1.5.8) the features switched on show with samples (weather at its place)');assert(D.previewShows(pv,true,()=>false)&&!D.previewShows(pv,false,()=>false));
 p.favAction(2,1);assert.strictEqual(v.hudDesign,'rl-gg','another favourite shown');
 p.back();assert.strictEqual(v.hudDesign,'rl-standard','Back: the settings before');assert.strictEqual(v.shiftRpm,5000);assert.strictEqual(v.layoutPreview,'');}
{const {p,v}=page();p.focus=1;p.activate();assert.strictEqual(v.hudDesign,'rl-aux');p.activate();assert.strictEqual(v.hudDesign,'rl-aux','the second press keeps it');assert.strictEqual(v.layoutPreview,'');
 p.selectTab(0);assert.strictEqual(v.hudDesign,'rl-aux','kept after leaving the tab');}
{const {p,v}=page();p.favAction(1,1);p.selectTab(0);assert.strictEqual(v.hudDesign,'rl-standard','another tab: restored');
 const q=page();q.p.favAction(1,1);q.p.leave();assert.strictEqual(q.v.hudDesign,'rl-standard','left: restored');
 const r=page();r.p.favAction(1,1);r.p.favAction(1,0);assert.strictEqual(r.v.hudDesign,'rl-standard','another button: restored first');}
// (1.5.8) the try-out shows the drive mode's own screen: two favourites that differ only there look different
{const {Outputs}=require(root+'/outputs');const painter={W:800,H:353,draw:()=>({d:Buffer.alloc(64)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};
 const client=new (require('events').EventEmitter)();Object.assign(client,{ready:true,targets:'map:1088x480,hud:800x480',n:0,image(){return ++this.n;},pixels(){},showWhenSent(){},set(){},drop(){},close(){}});
 const out=new Outputs(client,Object.assign({},painter,{W:1088,H:480}),painter);out.policy.modeSample(1,0);out.policy.rpmSample(3000,1000);
 const setup=JSON.stringify({sport:{out:'redline',screen:{design:'rl-vfd'}},comfort:{out:'redline',screen:{design:'rl-vfd'}},eco:{out:'redline',screen:{design:'rl-vfd'}},other:{out:'comfort'}});
 const raw={hudDesign:'rl-standard',hudModeSetup:setup,sportHudOutput:'redline',layoutPreview:'hud:Screen@'+Date.now()};out.tick(1000,raw);
 assert.strictEqual(out.displayCfg.hud.local.hudDesign,'rl-vfd','the drive mode\'s own screen, not the common one');
 out.tick(1100,Object.assign({},raw,{layoutPreview:'hud:Design@'+Date.now()}));assert.strictEqual(out.displayCfg.hud.local.hudDesign,'rl-standard','the layout list still shows the common design');}
assert(!/hud-compose/.test(fs.readFileSync(path.join(root,'settings-ui.js'),'utf8')),'the settings screen does not load the HUD painter');
console.log('PASS: favourite try-out: Load once shows it on the HUD, twice keeps it; Back / tab / leaving / another button restore; no whole-screen painters in the settings process');
