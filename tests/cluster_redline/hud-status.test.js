'use strict';
// 1.6.122 (a cafe user): every drive mode set to the stock display, yet the HUD tab said "Redline shown". The line names the
// drive mode, tells the guidance alone from the Redline screen. A favourite holds the HUD's look as it was seen when registered, not the HUD display setting window.
const assert=require('assert'),path=require('path'),{EventEmitter}=require('events'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Outputs}=require(root+'/outputs'),D=require(root+'/display-config'),{settings}=require(root+'/policy'),{tr}=require(root+'/strings');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
class Client extends EventEmitter{constructor(){super();this.ready=true;this.targets='map:1088x480,hud:800x480';this.next=0;}image(){return ++this.next;}pixels(){}showWhenSent(){}set(){}drop(){}close(){}}
const painter=(W,H)=>({W,H,draw:()=>({d:Buffer.alloc(64)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})});
const vals={};spec.settings.forEach(s=>{vals[s.key]=s.default;});vals.appEnabled=true;
const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},()=>{},'test');
const setup=o=>JSON.stringify(Object.assign({sport:{out:'stock'},comfort:{out:'stock'},eco:{out:'stock'},other:{out:'comfort'}},o));
let t=1000;const out=new Outputs(new Client(),painter(1088,480),painter(800,353));
function line(mode,guided){
 out.navigation=guided?{visible:true,maneuverVisible:true,maneuver:'RIGHT',distanceText:'300 m'}:{visible:false};let s;
 for(let i=0;i<30;i++){t+=100;out.policy.modeSample(mode,t);out.policy.rpmSample(2000,t);out.hud.targetStates={hud:{state:'shown',holder:'app'}};s=out.tick(t,settings(vals));}
 page.liveState={outputs:JSON.parse(JSON.stringify(s.outputs))};return page.hudStatus();
}
const NAV=tr('stock display, only the guidance is Redline (Navigation display)'),STOCK=tr('stock display in this drive mode (setting)'),SHOWN=tr('Redline shown');
vals.hudModeSetup=setup({});
for(const [mode,label] of [['SPORT','Sport'],['COMFORT','Comfort'],['ECO_PRO','Eco'],['ADAPTIVE','Adaptive'],['OFFROAD_GRIP','Other modes']]){
 assert.strictEqual(line(mode,false),tr('HUD now')+': '+tr(label)+' · '+STOCK);
 assert.strictEqual(line(mode,true),tr('HUD now')+': '+tr(label)+' · '+NAV);
}
vals.navDisplayMode='stock';assert(line('COMFORT',true).endsWith(STOCK),'the guidance stock too');vals.navDisplayMode='all';
vals.hudModeSetup=setup({other:{out:'redline'}});
for(const guided of [false,true])assert.strictEqual(line('ADAPTIVE',guided),tr('HUD now')+': '+tr('Adaptive')+' · '+SHOWN);
assert(line('COMFORT',false).endsWith(STOCK));
// the whole line fits its place on the HUD tab
vals.hudModeSetup=setup({});line('ADAPTIVE',true);{const cv=new Canvas(1600,520),said=[],text=cv.text;cv.text=function(s){said.push(String(s));return text.apply(this,arguments);};page.selectTab(1);page.draw(cv,null,page.liveState);assert(said.some(s=>s.endsWith(NAV)),'not cut');}
// (the user: a favourite without the HUD's and the cluster's setting windows) loaded over modes set to the stock display: they stay so, and it says where it went
vals.hudModeSetup=setup({sport:{out:'redline'},comfort:{out:'redline'}});vals.hudDesign='rl-standard';vals.engineProfile='m';assert(page.registerFavorite(1));
const load=how=>{page.lastFavLoad=0;page.favMessage=null;page[how](1);const m=page.favMessage.text;page.endFavTry();return m;};
for(const how of ['tryFavorite','loadFavorite']){
 const other=()=>{vals.hudDesign='rl-gg';},stock=setup({});
 other();vals.hudModeSetup=stock;vals.engineProfile='diesel';vals.clusterDesign='rl-arc';vals.hudHideWaze='always';vals.bcHmi='ID8';line('COMFORT',false);assert.strictEqual(load(how),tr('Loaded into the common screen'),how+': Comfort shows the stock display');
 assert.strictEqual(vals.hudModeSetup,stock,'the drive modes stay as set');assert.strictEqual(vals.hudDesign,'rl-standard');assert.deepStrictEqual([vals.clusterDesign,vals.hudHideWaze,vals.bcHmi],['rl-arc','always','ID8'],'and the rest of that window, and the cluster');assert.strictEqual(vals.engineProfile,'m','the vehicle settings come');
 other();vals.hudModeSetup=setup({comfort:{out:'redline'}});line('COMFORT',false);assert.strictEqual(load(how),tr('Loaded'),how);
}
// registered: what the HUD shows then. The mode's own screen, the mode's favourite, or on the stock display the common screen
{const look=n=>page.favValues(page.favorite(n)),reg=n=>{vals['favorite'+n]='';assert(page.registerFavorite(n));const f=look(n);assert(D.MODE_GROUPS.every(g=>D.modeSetup({hudModeSetup:f.hudModeSetup},'hud')[g].out==='redline'),'shows its look in every mode');assert.strictEqual(JSON.parse(vals['favorite'+n]).values.hudHideWaze,undefined);return f;};
 vals.hudDesign='rl-gg';vals.hudRpmGaugeOffsetX=0;vals.hudWeather='always';vals.hudModeSetup=setup({sport:{out:'redline',screen:{design:'rl-dial',layout:{hudRpmGaugeOffsetX:33}}},eco:{out:'fav1'}});
 line('SPORT',false);let f=reg(2);assert.deepStrictEqual([f.hudDesign,f.hudRpmGaugeOffsetX,f.hudWeather],['rl-dial',33,'always']);
 line('ECO_PRO',false);f=reg(3);assert.strictEqual(f.hudDesign,look(1).hudDesign,'the favourite in use');
 line('COMFORT',false);f=reg(4);assert.deepStrictEqual([f.hudDesign,f.hudRpmGaugeOffsetX],['rl-gg',0]);
 // one registered before 1.6.122 holds everything: without the window, with its own screen for the mode now
 vals.favorite5=JSON.stringify({version:1,savedAt:1,values:{hudDesign:'rl-arc',engineProfile:'m',hudHideWaze:'off',hudModeSetup:setup({comfort:{out:'redline',screen:{design:'rl-calm'}}})}});
 const modes=vals.hudModeSetup;page.lastFavLoad=0;page.loadFavorite(5);assert.deepStrictEqual([vals.hudDesign,vals.engineProfile,vals.hudModeSetup],['rl-calm','m',modes]);}
console.log('PASS: the HUD status line: the drive mode, the guidance alone, the stock display; a favourite leaves the HUD display setting window and the cluster');process.exit(0);
