'use strict';
// 1.6.80 (the user): a drive mode set to a favourite. In that mode the display is drawn as the favourite has it; the settings stay.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const D=require(root+'/display-config'),{settings,screenSettings,DEFAULTS}=require(root+'/policy'),MF=require(root+'/mode-fav'),{demand}=require(root+'/data-demand'),presence=require(root+'/preview-presence');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const vals={};spec.settings.forEach(s=>{vals[s.key]=s.default;});
const store={schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},page=new SettingsPage(store,()=>{},'test');
const scr=()=>page.draw(new Canvas(1600,520),null,{}).targets,tap=id=>{const t=scr().find(t=>t.id===id);assert(t,'no '+id);t.act();};
const setup=o=>JSON.stringify(Object.assign({sport:{out:'stock'},comfort:{out:'stock'},eco:{out:'stock'},other:{out:'comfort'}},o)),out=(d,g)=>JSON.parse(vals[d+'ModeSetup'])[g].out;
// no favourite: said so, nothing chosen
const M=require('./screens-menu'),favOf=(d,g)=>{M.open(page,d,'mode-'+g);tap('out-fav');};const was=vals.hudModeSetup;favOf('hud','sport');assert.strictEqual(vals.hudModeSetup,was);assert(page.modeNote);
// favourites 1 (Redline, its own Sport screen, the weather), 2 (stock HUD with the headway), 4 (the cluster's Standard)
const reg=(n,o)=>{const back=Object.assign({},vals);Object.assign(vals,o);assert(page.registerFavorite(n));for(const k of Object.keys(vals))if(!/^favorite/.test(k)){if(k in back)vals[k]=back[k];else delete vals[k];}};
// (as registered before 1.6.122: everything set then, the drive modes too)
const old=(n,o)=>{vals['favorite'+n]=JSON.stringify({version:1,savedAt:Date.now(),values:o});};
old(1,{hudDesign:'rl-standard',hudWeather:'always',hudWeatherOffsetX:-60,hudHeadwayCorrection:-2,navColor:'green',hudModeSetup:setup({sport:{out:'redline',screen:{design:'rl-gg',layout:{hudRpmGaugeOffsetX:40}}},comfort:{out:'redline'}})});
old(2,{hudHeadway:'simple',hudModeSetup:setup({})});
old(4,{clusterDesign:'rl-standard',clusterModeSetup:setup({comfort:{out:'redline'}})});
// the button goes round the slots with something in them: 1, 2, 4, 1
const seen=[];for(let i=0;i<4;i++){favOf('hud','sport');seen.push(out('hud','sport'));}assert.deepStrictEqual(seen,['fav1','fav2','fav4','fav1']);
favOf('hud','comfort');favOf('hud','comfort');assert.strictEqual(out('hud','comfort'),'fav2');for(const t of scr())assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520);
{const ts=scr();ts.forEach((a,i)=>ts.slice(i+1).forEach(b=>assert(!D.overlaps(a,b),a.id+' '+b.id)));assert(ts.some(t=>t.id==='out-fav'));}
assert(page.modeFavText(1,'hud','sport').length>5&&page.modeFavText(1,'hud','sport')!==page.modeFavText(2,'hud','sport'));
M.open(page,'hud','mode-eco');tap('out-redline');vals.clusterModeSetup=setup({sport:{out:'fav4'},comfort:{out:'fav4'}});
// the background app
let get=0;const mf=new MF.ModeFav({get:k=>{get++;return vals[k];},schema:()=>spec.settings,settings}),KEYS=Object.keys(DEFAULTS),raw=()=>{const r={};KEYS.forEach(k=>{r[k]=vals[k];});return r;};
let R=raw(),B=settings(R);const before=JSON.stringify(vals);
const s1=mf.use(R,B,'SPORT');assert.deepStrictEqual(mf.now,{hud:1,cluster:4});assert.strictEqual(s1.hudWeather,'always');assert.strictEqual(s1.hudWeatherOffsetX,-60);assert(D.rpmOutput(s1,'Hud','SPORT'));
assert.strictEqual(screenSettings(s1,'hud','SPORT').hudDesign,'rl-gg','its own Sport screen');assert.strictEqual(screenSettings(s1,'hud','SPORT').hudRpmGaugeOffsetX,40);assert(!D.rpmOutput(s1,'Cluster','SPORT'),'the cluster stock there');
assert.strictEqual(s1.navColor,settings({navColor:'green'}).navColor);assert.strictEqual(s1.hudHeadwayCorrection,B.hudHeadwayCorrection,'the car\'s own values stay');assert(demand(s1,'SPORT').aux.has('gforce'),'what it needs is read');
assert.strictEqual(mf.use(R,B,'SPORT_PLUS'),s1,'the same object in the same group');assert.strictEqual(mf.use(R,B,null),s1,'the mode not heard for a moment');
const c1=mf.use(R,B,'COMFORT');assert.strictEqual(c1.hudHeadway,'simple');assert.strictEqual(c1.hudWeather,B.hudWeather);assert(!D.rpmOutput(c1,'Hud','COMFORT'),'stock, as the favourite has it');assert(D.rpmOutput(c1,'Cluster','COMFORT'));assert.strictEqual(c1.clusterDesign,'rl-standard');
assert.strictEqual(mf.use(R,B,'ADAPTIVE').hudHeadway,'simple','the other modes follow Comfort');
const e1=mf.use(R,B,'ECO_PRO');assert.deepStrictEqual(mf.now,{hud:0,cluster:0});assert.strictEqual(e1.hudWeather,B.hudWeather);assert.strictEqual(e1.hudDesign,B.hudDesign);assert(D.rpmOutput(e1,'Hud','ECO_PRO'));
assert.strictEqual(mf.use(R,B,'SPORT'),s1,'kept');assert.strictEqual(JSON.stringify(vals),before,'nothing written');
// the drive mode is read even when nothing else needs it (else it would never change again)
assert(demand(mf.use(R,B,'COMFORT'),'COMFORT').fields.has('de.bmw.infotainment.drivingexcitement.FES.statusFESVehicleDynamicSwitchHMI'));
// registered again: at once; the slot empty: the car's own display
{const keep=vals.favorite1,v=JSON.parse(keep);v.values.hudWeather='change';vals.favorite1=JSON.stringify(v);assert.strictEqual(mf.use(R,B,'SPORT').hudWeather,'change');vals.favorite1='';const x=mf.use(R,B,'SPORT');assert(!D.rpmOutput(x,'Hud','SPORT'));assert.strictEqual(x.hudWeather,B.hudWeather);vals.favorite1=keep;}
// while a HUD part is being placed: what is set, not the favourite
{const fresh=presence.fresh;presence.fresh=()=>true;const r=Object.assign({},R,{layoutPreview:'hud:Weather@'+Date.now()+'~on'}),b=settings(r),x=mf.use(r,b,'SPORT');assert.strictEqual(x.hudWeatherOffsetX,b.hudWeatherOffsetX);assert.deepStrictEqual(mf.now,{hud:0,cluster:4});presence.fresh=fresh;}
// (1.6.110) a phone's calls, KakaoTalk and texts: as the favourite has them; one registered before leaves them as they are set
{const L=['linkTel','linkKakao','linkSms'],of=c=>L.map(k=>c[k]),keep=[vals.favorite1,vals.favorite2],use=(o,m)=>{const r=Object.assign({},R,{hudMsg:'on'},o);return mf.use(r,settings(r),m);};
 vals.favorite1=vals.favorite2='';reg(1,{hudDesign:'rl-standard',linkTel:'off',linkKakao:'off',linkSms:'off',linkBattery:'off'});reg(2,{linkKakao:'off'});assert.deepStrictEqual(L.map(k=>JSON.parse(vals.favorite2).values[k]),['on','off','on'],'on is written down too');
 assert.deepStrictEqual(of(use({},'SPORT')),['off','off','off']);assert.deepStrictEqual(of(use({linkTel:'off'},'COMFORT')),['on','off','on']);assert.deepStrictEqual(of(use({},'ECO_PRO')),['on','on','on'],'no favourite: as set');
 assert.strictEqual(use({},'SPORT').linkBattery,'on','the rest of Phone link is common');assert.strictEqual(use({},'SPORT').hudMsg,'on');
 const old=JSON.parse(vals.favorite1);L.forEach(k=>{delete old.values[k];});vals.favorite1=JSON.stringify(old);
 assert.deepStrictEqual(of(use({},'SPORT')),['on','on','on'],'an old one: as set');assert.deepStrictEqual(of(use({linkSms:'off'},'SPORT')),['on','on','off']);
 // loaded: an old one leaves them, a new one sets them; what Check settings says
 const row=n=>{const cv=new Canvas(1600,520),said=[],text=cv.text;cv.text=function(s){said.push(String(s));return text.apply(this,arguments);};page.favIndex=n;page.drawFavoriteView(cv,[]);return said;},{tr}=require(root+'/strings'),all=Object.assign({},vals);
 assert(row(1).includes(tr('As set now')));assert(row(2).includes(tr('Text')+' · '+tr('Call'))||row(2).includes(tr('Call')+' · '+tr('Text')));
 vals.linkSms='off';page.lastFavLoad=0;page.loadFavorite(1);assert.strictEqual(vals.linkSms,'off');page.lastFavLoad=0;page.loadFavorite(2);assert.deepStrictEqual(of(vals),['on','off','on']);
 // (1.7.10) all settings back to default, and a driver's setup: as the other features
 page.resetAll(1e12);page.resetAll(1e12+10);assert.deepStrictEqual(of(vals),['on','on','on']);assert(L.every(k=>require(root+'/settings-ui').driverKeys(spec.settings).includes(k)));
 Object.keys(vals).forEach(k=>{delete vals[k];});Object.assign(vals,all,{favorite1:keep[0],favorite2:keep[1]});page.lastFavLoad=0;page.favTry=null;page.favMessage=null;}
// no favourite in the setup: the very same settings
{const r=Object.assign({},R,{hudModeSetup:setup({}),clusterModeSetup:''}),b=settings(r);assert.strictEqual(mf.use(r,b,'SPORT'),b);}
// loading one keeps which mode uses which; registering leaves that out (and never refers to itself)
page.loadFavorite(1);assert.strictEqual(vals.hudDesign,'rl-standard');assert.strictEqual(out('hud','sport'),'fav1');assert.strictEqual(out('hud','comfort'),'fav2');assert.strictEqual(out('hud','eco'),'redline','(1.6.122) the drive modes stay');assert.strictEqual(out('cluster','comfort'),'fav4');
page.favArmed={n:1,at:Date.now()};assert(page.registerFavorite(1));const again=JSON.parse(vals.favorite1).values;assert(!/fav\d/.test(again.hudModeSetup+again.clusterModeSetup));assert.strictEqual(JSON.parse(again.hudModeSetup).comfort.out,'redline','(1.6.122) it always shows its look');assert.strictEqual(JSON.parse(again.hudModeSetup).sport.out,'redline');
// (1.7.89) the cluster's screen has the button no more; the tab's line says a favourite is in use
vals.clusterMenu='on';M.open(page,'cluster','mode-eco');assert(!scr().some(t=>t.id==='out-fav'));
page.liveState={modeFav:{hud:1,cluster:0},outputs:{hud:{requested:true,targetState:'shown'}}};const l1=page.hudStatus();page.liveState.modeFav.hud=0;assert.notStrictEqual(l1,page.hudStatus());assert(/ 1 /.test(l1));
// the background app itself, with a renderer that only counts: Sport, Comfort, Eco, and Sport again
(async()=>{
 const vm=require('vm'),fs=require('fs'),{EventEmitter}=require('events');let time=0,timer=null;const feeds={},errs=[];
 const fav=v=>JSON.stringify({version:1,savedAt:1,values:v}),conf={};spec.settings.forEach(x=>{conf[x.key]=x.default;});
 Object.assign(conf,{appEnabled:true,hudDesign:'own',favorite1:fav({hudDesign:'rl-standard',hudWeather:'always',hudModeSetup:setup({sport:{out:'redline'}})}),favorite2:fav({hudHeadway:'simple',hudModeSetup:setup({})}),
  hudModeSetup:setup({sport:{out:'fav1'},comfort:{out:'fav2'},eco:{out:'redline'}}),clusterModeSetup:setup({})});const start=JSON.stringify(conf);
 class C extends EventEmitter{constructor(){super();this.ready=false;this.connected=true;this.backend='id7';this.targets='map:1088x480,hud:800x480';this.next=0;this.quarantine='';this.layers=new Map();this.changes=0;}
  connect(){this.ready=true;this.emit('ready');}image(){this.changes++;return ++this.next;}pixels(){this.changes++;return true;}set(){this.changes++;}uniform(){}transform(){}drop(){}close(){}showWhenSent(){return true;}contendWhenSent(){return true;}canPaint(){return true;}frameBytes(){return 0;}status(){}}
 const box={module:{exports:{}},require:n=>{if(n==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){},existsSync:()=>false,mkdirSync(){}};
   if(n==='path')return path;if(n==='./cluster_render_client')return {ClusterRender:C};if(n==='./kit/readonly-diag')return {ReadOnlyDiag:class{constructor(){return {ready:true,init(){return Promise.resolve(this);},wake(){},read(){return Promise.resolve([0x62,0xD3,0x47,0,0]);}};}}};return require(root+'/'+n.slice(2));},
  process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){}},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},setInterval:()=>1,clearInterval(){},console:{log(){},warn(){},error(){},info(){}},Buffer};
 vm.runInNewContext(fs.readFileSync(root+'/worker.js','utf8'),box,{filename:'worker.js'});
 const w=box.module.exports.start({dataDir:'/data',app:new EventEmitter(),settings:{schema:spec.settings,get:k=>conf[k],set(k){if(!/^_/.test(k))errs.push('set '+k);}},log:{warn(m){errs.push(String(m));},info(){}},
  signals:{hasNative:()=>true,loadConfig:()=>({fields:{}}),call:()=>Promise.resolve(null),watch:(i,n,h)=>{feeds[i]=Object.assign(feeds[i]||{},h);return Promise.resolve({available:true,shutdown(){}});}}});
 const feed=(i,f,v)=>{const h=feeds[i]&&feeds[i][f];if(h)h(v);};let at=0;
 const run=async(mode,ms)=>{for(const end=at+ms;at<end;at+=50){time=at;feed('de.bmw.infotainment.drivingexcitement.FES','statusFESVehicleDynamicSwitchHMI',{actualValueModeDrivingExperience:mode});feed('de.bmw.infotainment.vehicle.CDS','statusEngineSpeed2',{actualValueRPMEngineCrankshaft:6000});
   const fn=timer;timer=null;if(fn)fn();for(let i=0;i<4;i++)await Promise.resolve();}return w.status();};
 let s=await run(1,3000);assert.deepStrictEqual([s.modeFav.hud,s.config.hudDesign,s.config.hudWeather,!!s.outputs.hud.requested],[1,'rl-standard','always',true],'Sport: favourite 1');
 s=await run(4,2000);assert.deepStrictEqual([s.modeFav.hud,!!s.outputs.hud.requested],[2,false],'Comfort: favourite 2, stock');assert.strictEqual(s.config.hudHeadway,'simple');assert.strictEqual(s.config.hudWeather,'off');
 s=await run(1,2500);assert.deepStrictEqual([s.modeFav.hud,s.config.hudDesign,!!s.outputs.hud.requested],[1,'rl-standard',true],'Sport again');
 s=await run(7,2000);assert.deepStrictEqual([s.modeFav.hud,s.config.hudDesign,!!s.outputs.hud.requested],[0,'own',true],'Eco: the settings as they are');
 // (1.7.94) the turn zoom map calibrated in a mode on the stock display, and in one with a size of its own: on the HUD all the same
 {const real=Date.now();assert.strictEqual(s.zoomMap.size,'small');conf.zoomMapCalUntil=real+1e6;s=await run(4,3000);assert.strictEqual(s.modeFav.hud,2);assert(!['covered','off'].includes(s.zoomMap.reason),s.zoomMap.reason);conf.zoomMapCalUntil=0;s=await run(4,3000);assert.strictEqual(s.zoomMap.reason,'off');delete conf.zoomMapCalUntil;}
 assert.strictEqual(JSON.stringify(conf),start);assert.deepStrictEqual(Array.from(s.errors||[]).filter(e=>!/^optional /.test(e)),[]);assert.deepStrictEqual(errs.filter(e=>/^set (hud|cluster)/.test(e)),[]);w.stop&&w.stop();
 console.log('PASS: a drive mode set to a favourite: the HUD and the cluster, the settings left as they are');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
