'use strict';
// 1.5.6 / 1.5.9 (the user): Favorites -> Load sets the favourite at once (1.5.9: one press; 1.5.6-1.5.8's first press
// only showed it and leaving put the settings back) and shows it on the HUD while the Favorites screen is open. No whole-screen pictures in the settings process any more (they took ~47 MB: the app was closed in use).
// Usage: node favorite-tryout.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),fs=require('fs'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
const spec=require(root+'/kit/app-spec.json');
function page(){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{hudDesign:'rl-standard',shiftRpm:5000});
 v.favorite1=JSON.stringify({version:1,savedAt:1,values:{hudDesign:'rl-aux',shiftRpm:6000}});v.favorite2=JSON.stringify({version:1,savedAt:2,values:{hudDesign:'rl-gg'}});
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};const p=new SettingsPage(st,()=>{},'t');p.selectTab(4);return {p,v};}
{const {p,v}=page();
 p.favAction(1,1);assert.strictEqual(v.hudDesign,'rl-aux','(1.5.9) one press loads it');assert.strictEqual(v.shiftRpm,5000,'(1.6.120) the HUD\'s look only: the car\'s own values stay');const pv=D.layoutPreview(settings(v));assert(pv&&pv.display==='hud','and shows it on the HUD: '+v.layoutPreview);
 assert.strictEqual(pv.mode,'on','the features switched on show with samples (weather at its place)');assert(D.previewShows(pv,true,()=>false)&&!D.previewShows(pv,false,()=>false));
 p.favAction(2,1);assert.strictEqual(v.hudDesign,'rl-gg','another favourite loaded');assert.strictEqual(v.shiftRpm,5000);
 p.back();assert.strictEqual(v.hudDesign,'rl-gg','Back: stays loaded');assert.strictEqual(v.layoutPreview,'','the HUD preview ends');}
{const {p,v}=page();p.focus=1;p.activate();assert.strictEqual(v.hudDesign,'rl-aux','the controller: one press');p.selectTab(0);assert.strictEqual(v.hudDesign,'rl-aux','kept after leaving the tab');assert.strictEqual(v.layoutPreview,'');
 const q=page();q.p.favAction(1,1);q.p.leave();assert.strictEqual(q.v.hudDesign,'rl-aux','left the screen: kept');assert.strictEqual(q.v.layoutPreview,'');}
// the user's case: favourite 1 with the cluster's auxiliary values and the weather moved, favourite 2 loaded, then 1 (one press each)
{const {p,v}=page();Object.assign(v,{clusterAuxConfig:JSON.stringify({mode:'values',items:['oil','coolant']}),hudWeatherOffsetX:-80,hudWeatherOffsetY:-30});p.registerFavorite(3);
 p.favAction(2,1);assert.strictEqual(v.hudWeatherOffsetX,spec.settings.find(s=>s.key==='hudWeatherOffsetX')?spec.settings.find(s=>s.key==='hudWeatherOffsetX').default:v.hudWeatherOffsetX,'defaults for what it does not list');p.selectTab(0);p.selectTab(4);p.favAction(3,1);p.selectTab(0);
 assert.strictEqual(v.clusterAuxConfig,JSON.stringify({mode:'values',items:['oil','coolant']}),'(1.6.120) the cluster stays');assert.deepStrictEqual([v.hudWeatherOffsetX,v.hudWeatherOffsetY],[-80,-30],'the weather\'s place back');}
// (1.5.9, the user: the cluster's auxiliary values not kept) the cluster in BC mode shows its page's screen and keeps its own
// aside (bcCommon): a favourite registers the cluster's own screen, and a load puts the favourite's there (it comes back as
// BC mode ends)
{const {p,v}=page();const own=JSON.stringify({mode:'values',items:['oil','coolant']}),pageAux=JSON.stringify({mode:'off',items:[]});
 Object.assign(v,{clusterDesign:'rl-classic',clusterAuxConfig:pageAux,bcCommon:JSON.stringify({cluster:{clusterDesign:'rl-standard',clusterAuxConfig:own}})});
 p.registerFavorite(4);const f4=JSON.parse(v.favorite4).values;assert.strictEqual(f4.clusterAuxConfig,own,'registered: the cluster\'s own auxiliary values, not the BC page\'s');assert.notStrictEqual(f4.clusterDesign,'rl-classic','its own design, not the page\'s');
 v.favorite5=JSON.stringify({version:1,savedAt:5,values:{clusterDesign:'rl-arc',clusterAuxConfig:JSON.stringify({mode:'gauges',items:['boost','oil']})}});
 p.favAction(5,1);const kept=JSON.parse(v.bcCommon).cluster;assert.strictEqual(kept.clusterDesign,'rl-standard','(1.6.120) a load leaves the cluster');
 p.favAction(4,1);assert.strictEqual(JSON.parse(v.bcCommon).cluster.clusterAuxConfig,own);}
// (1.5.8) the try-out shows the drive mode's own screen: two favourites that differ only there look different
{const {Outputs}=require(root+'/outputs');const painter={W:800,H:353,draw:()=>({d:Buffer.alloc(64)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})};
 const client=new (require('events').EventEmitter)();Object.assign(client,{ready:true,targets:'map:1088x480,hud:800x480',n:0,image(){return ++this.n;},pixels(){},showWhenSent(){},set(){},drop(){},close(){}});
 const out=new Outputs(client,Object.assign({},painter,{W:1088,H:480}),painter);out.policy.modeSample(1,0);out.policy.rpmSample(3000,1000);
 const setup=JSON.stringify({sport:{out:'redline',screen:{design:'rl-digital'}},comfort:{out:'redline',screen:{design:'rl-digital'}},eco:{out:'redline',screen:{design:'rl-digital'}},other:{out:'comfort'}});
 const raw={hudDesign:'rl-standard',hudModeSetup:setup,sportHudOutput:'redline',layoutPreview:'hud:Screen@'+Date.now()};out.tick(1000,raw);
 assert.strictEqual(out.displayCfg.hud.local.hudDesign,'rl-digital','the drive mode\'s own screen, not the common one');
 out.tick(1100,Object.assign({},raw,{layoutPreview:'hud:Design@'+Date.now()}));assert.strictEqual(out.displayCfg.hud.local.hudDesign,'rl-standard','the layout list still shows the common design');}
assert(!/hud-compose/.test(fs.readFileSync(path.join(root,'settings-ui.js'),'utf8')),'the settings screen does not load the HUD painter');
console.log('PASS: favourite Load: one press loads it and shows it on the HUD while the screen is open (the drive mode\'s screen, features with samples); leaving keeps it; no whole-screen painters in the settings process');
