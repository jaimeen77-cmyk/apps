'use strict';
// 1.6.119 (a cafe user): every drive mode set to the stock display, yet the HUD tab said "Redline shown". The line names the
// drive mode, tells the guidance alone from the Redline screen, and loading a favourite says when it changes the drive modes.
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
// a favourite made with the Redline app in the modes, loaded over the stock display: said; the same modes: just loaded
vals.hudModeSetup=setup({sport:{out:'redline'},comfort:{out:'redline'}});assert(page.registerFavorite(1));
const load=how=>{page.lastFavLoad=0;page.favMessage=null;page[how](1);const m=page.favMessage.text;page.endFavTry();return m;};
for(const how of ['tryFavorite','loadFavorite']){
 vals.hudModeSetup=setup({});assert.strictEqual(load(how),tr('Loaded, drive-mode display too'),how);assert.strictEqual(D.modeSetup(page.config(),'hud').comfort.out,'redline');
 vals.hudDesign=vals.hudDesign==='rl-calm'?'rl-standard':'rl-calm';assert.strictEqual(load(how),tr('Loaded'),how);
}
console.log('PASS: the HUD status line: the drive mode, the guidance alone, the stock display; a favourite that changes the drive modes');process.exit(0);
