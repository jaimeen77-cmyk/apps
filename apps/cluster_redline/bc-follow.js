'use strict';
// Follow the BC button (1.3.40): each stock BC page of the cluster gets its own Redline cluster screen (its auxiliary
// values and its design), or Waze / the stock map (the Redline cluster steps aside), or no change, or is left out.
// The car does not say which BC page shows (the cluster's own selection, KombiIF.statusKombiSelection, only sends
// "no value" on this car: BC button check, 2026-11-22), so the pages are followed by counting the presses: the left
// stalk's switches (Light.IndicatorSteeringColumn) have bit 64 while BC is held, and each press moves to the next page
// in the cluster's own order (as the user photographed it). The page reached is kept, so the next drive starts there;
// "This page now" on the settings screen puts them back in step if the stock page was changed another way.
// A change made by hand on the Cluster tab stays until BC is pressed again. A page set up on the settings screen keeps
// its positions and sizes too (1.3.41); the defaults change only the design, its auxiliary values and the alert style. The BC button's signal is the one chyiz's
// idrive7-cluster-metrics reads (GPL; facts only, no code taken).
const LIGHT='de.bmw.body.Light',STALK=['IndicatorSteeringColumn','IndicatorSteeringColumnComplete'],BC_BIT=64,DEBOUNCE_MS=220;
// The stock BC pages in the order a BC press goes through them (key, label)
const PAGES={
 ID7:[['none','No display'],['efficiency','Efficiency · consumption'],['trip','Trip data'],['torque','Torque · power'],['gmeter','G-meter'],['media','Current media']],
 ID8:[['compact','Reduced view'],['trip','Trip data'],['assist','Driver assistance view'],['preview','Route preview'],['map','Map'],['gmeter','G-meter'],['media','Media · radio'],['ar','Augmented reality view']]
};
const gauges=(items)=>JSON.stringify({mode:'gauges',items}),values=(items)=>JSON.stringify({mode:'values',items});
// The defaults (1.3.48, the user's list): a design, its alert style for the 'Jam' designs (the default design's top
// alert bar / circle beside the gear), its auxiliary values
const S={
 needle:{kind:'redline',design:'rl-needle',aux:values(['avgSpeed','outside'])},
 trip:{kind:'redline',design:'rl-tyres',aux:values(['outside','batteryVoltage','avgSpeed','economy'])},
 tripHud:{kind:'redline',design:'own',alert:'bar',aux:values(['outside','batteryVoltage','avgSpeed','economy'])},   // no Tyres & trip on the HUD
 rings:{kind:'redline',design:'rl-rings',aux:gauges(['boost','oil'])},
 jamPower:{kind:'redline',design:'own',alert:'bar',aux:gauges(['power','torque'])},
 clock:{kind:'redline',design:'own',alert:'bar',aux:gauges(['clock'])},
 // current media (1.3.56): the Animation layout (the car, or on the cluster your GIFs) with the clock
 anim:{kind:'redline',design:'rl-car',aux:gauges(['clock'])},
 keep:{kind:'keep'},yield:{kind:'yield'}
};
const DEFAULT_PAGES={
 cluster:{
  ID7:{none:S.yield,efficiency:S.needle,trip:S.trip,torque:S.rings,gmeter:S.jamPower,media:S.anim},
  ID8:{compact:S.needle,trip:S.trip,assist:S.keep,preview:S.keep,map:S.yield,gmeter:S.jamPower,media:S.anim,ar:S.keep}},
 hud:{
  ID7:{none:S.keep,efficiency:S.needle,trip:S.tripHud,torque:S.rings,gmeter:S.jamPower,media:S.anim},
  ID8:{compact:S.needle,trip:S.tripHud,assist:S.keep,preview:S.keep,map:S.keep,gmeter:S.jamPower,media:S.anim,ar:S.keep}}
};
// Waze / the stock map: the cluster only. Left out (skip, until 1.3.47) is gone: the stock cluster still shows such a
// page, so leaving it out put the count out of step; a saved one counts as No change.
const KINDS={cluster:['redline','yield','keep'],hud:['redline','keep','common']};   // (1.7.88, the user) common: the page follows the display's common screen; what is made on it is kept beside
const DISPLAYS=['cluster','hud'],PAGES_KEY={cluster:'bcPages',hud:'bcHudPages'},NAME={cluster:'Cluster',hud:'Hud'};
const hmiOf=(get)=>get('bcHmi')==='ID8'?'ID8':'ID7';
// BC mode (1.3.42 the cluster, 1.3.48 the HUD): chosen in the tab's RPM rows (Sport mode / All modes: BC mode). The
// worker says each frame which displays are in BC mode in the drive mode now (setNow({cluster, hud})); the presses are
// counted whenever the app runs, and a page's screen is applied to a display only while it is in BC mode.
const shared={now:{cluster:false,hud:false},listeners:[],told:false};
function setNow(on){const next=typeof on==='object'&&on?{cluster:!!on.cluster,hud:!!on.hud}:{cluster:!!on,hud:false};
 // (1.6.94) the first word after a start: a display not in BC mode that was in it when the app stopped gets its common screen back
 const first=!shared.told&&shared.listeners.length>0;if(first)shared.told=true;
 const changed=DISPLAYS.filter(d=>next[d]!==shared.now[d]||first&&!next[d]);if(!changed.length)return;shared.now=next;
 shared.listeners.slice().forEach(f=>{try{f(changed.filter(d=>next[d]),changed.filter(d=>!next[d]));}catch(e){}});}
// (1.4.11, the user's bug) a BC page's screen is set on the display's common screen; what the common screen was is
// kept (bcCommon, the car's state) as a display goes into BC mode and put back as it leaves (Sport with the common
// screen, Comfort with BC mode, Sport again: the common screen as it was, not the BC page's)
const COMMON=/^(hud|cluster)(Design|AuxConfig|AlertStyle|RlLayouts|(RpmGauge|Gear|Alert|AuxLeft|AuxRight|RpmValue|Mark|MarkTop|MarkBottom|Aux|Rl[A-Za-z]+)(OffsetX|OffsetY|WidthScale|HeightScale|Hidden|LineHidden))$/;
// every position / size / shown setting of a display, as the settings screen keeps for a page (settings-ui bcLayoutKeys)
function layoutKeys(d,settings){const D=require('./display-config'),keys=new Set(Object.keys(D.defaults));(settings.schema||[]).forEach(x=>keys.add(x.key));
 return Array.from(keys).filter(k=>k.indexOf(d)===0&&D.layoutKey(k));}   // (1.5.14) not the HUD features'
// (1.6.94) whatever a page can carry is kept, the whole layout's place and size (hudOffsetX...) and the places
// each design keeps (RlLayouts, which has no default elsewhere) too: they stayed on the common screen
// what is set up of the screens beside them: each BC page, each drive mode
const SETUPS=['bcPages','bcHudPages','hudModeSetup','clusterModeSetup'],NO_SCHEMA=[],keyCache=new WeakMap();
function known(settings){const schema=settings.schema||NO_SCHEMA;let c=keyCache.get(schema);if(c)return c;
 const D=require('./display-config'),defaults=Object.assign({hudRlLayouts:'{}',clusterRlLayouts:'{}'},D.defaults);schema.forEach(x=>{if(x.default!==undefined||!(x.key in defaults))defaults[x.key]=x.default;});
 c={defaults};DISPLAYS.forEach(d=>{c[d]=Object.keys(defaults).filter(k=>k.indexOf(d)===0&&(k==='clusterMusicLook'||k==='clusterLaneLook'||k==='clusterLaneSidesOwn'||COMMON.test(k)||D.layoutKey(k))).concat(d==='hud'?['musicLook']:[]);});
 c.screen=new Set(c.hud.concat(c.cluster,SETUPS));keyCache.set(schema,c);return c;}
function commonKeys(d,settings){return known(settings)[d].slice();}
// a display in BC mode in some drive mode (1.3.84: the drive-mode setup, else the older rows)
const bcOf=(get,d)=>{const D=require('./display-config'),c={};['sport','all'].forEach(m=>{c[m+NAME[d]+'Output']=get(m+NAME[d]+'Output');});c[d+'ModeSetup']=get(d+'ModeSetup');
 const all=D.modeSetup(c,d);return D.MODE_GROUPS.some(g=>all[g].out==='bc');};
const anyBc=(get)=>DISPLAYS.some(d=>bcOf(get,d));
function parse(text,fallback){try{const v=JSON.parse(text||'');return v&&typeof v==='object'?v:fallback;}catch(e){return fallback;}}
/** Every page's setup for a head unit and a display ('cluster' when not given): the saved one, else the default. */
function pagesOf(text,hmi,display){const d=display==='hud'?'hud':'cluster',saved=parse(text,{})[hmi]||{};const out={};PAGES[hmi].forEach(([k])=>{const s=saved[k];
 out[k]=s&&s.kind==='skip'?S.keep:s&&KINDS[d].includes(s.kind)?s:DEFAULT_PAGES[d][hmi][k]||S.keep;});return out;}
/** The pages a BC press goes through, in the cluster's order (every page since 1.3.48). */
function cycleOf(text,hmi){return PAGES[hmi].map(([k])=>k);}
// The common screens kept (bcCommon). (1.6.89) One that says nothing of the M mark (never pressed there, or kept by a
// version before) had it off: said here for everyone who reads it, so that a page's mark is never taken for its own.
// (1.6.105) the nixie digits' switch the same
function commonOf(text){const all=parse(text,{}),SW=require('./display-config').SWITCHES;['hud','cluster'].forEach(d=>{const v=all[d];if(v&&typeof v==='object')SW[d].forEach(k=>{if(v[k]===undefined)v[k]=true;});});return all;}
/** The common screens kept, whole. (1.6.94) A version before left out a setting never changed: it was at its default. */
function keptOf(settings){const all=commonOf(settings.get('bcCommon')),c=known(settings);
 DISPLAYS.forEach(d=>{const v=all[d];if(v&&typeof v==='object')c[d].forEach(k=>{if(v[k]===undefined&&(COMMON.test(k)||k==='clusterLaneSidesOwn')&&!/RlLayouts$/.test(k)&&c.defaults[k]!==undefined)v[k]=c.defaults[k];});});return all;}
/** (1.6.94) A screen is being set up on the settings screen: the settings before it (bcEditBefore: {display, snap}) are stored
 *  too, so that an app stopped in the middle does not start with the page on the common screen. */
function editBefore(settings){const v=parse(settings.get('bcEditBefore'),null);return v&&DISPLAYS.indexOf(v.display)>=0&&v.snap&&typeof v.snap==='object'?v:null;}
/** The app's start (main.js, before the drivers are read): a setup left open is cancelled. */
function recover(settings){const e=editBefore(settings);if(!e){if(settings.get('bcEditBefore'))settings.set('bcEditBefore','');return;}
 const ch={bcEditBefore:''};Object.keys(e.snap).forEach(k=>{if(!isAt(settings,k,e.snap[k]))ch[k]=e.snap[k];});shared.recovered=e.display;
 if(typeof settings.setMany==='function')settings.setMany(ch);else Object.keys(ch).forEach(k=>settings.set(k,ch[k]));}
/** (1.6.94) Another driver's settings (saved) coming in: their own common screens, and what BC mode keeps from now on: theirs
 *  for a display in BC mode now, nothing else. has(k): a setting kept per driver; one never changed is at its default. */
function forDriver(settings,saved,has){
 const all=keptOf(settings),were=Object.keys(all).length>0,out={},c=known(settings),get=k=>out[k]!==undefined?out[k]:saved[k]!==undefined?saved[k]:settings.get(k);
 DISPLAYS.forEach(d=>{const own={};c[d].forEach(k=>{let x=has(k)?saved[k]:all[d]?all[d][k]:settings.get(k);if(x===undefined)x=c.defaults[k];if(x!==undefined)own[k]=x;});
  SETUPS.forEach(k=>{if(has(k))out[k]=saved[k]!==undefined?saved[k]:c.defaults[k];});
  Object.assign(out,own);if(shared.now[d]&&bcOf(get,d))all[d]=own;else delete all[d];});
 if(were||Object.keys(all).length)out.bcCommon=JSON.stringify(all);return out;}
/** A setting; one of the screens' never set: its default. */
// (1.7.9) a Redline part's height never set is its width, as the HUD draws it: kept as the default, a screen came back squashed
const widthKey=k=>/^(hud|cluster)Rl[A-Za-z]+HeightScale$/.test(k)?k.replace('HeightScale','WidthScale'):null;
function valueOf(settings,k){const v=settings.get(k);if(v!==undefined)return v;const c=known(settings);if(!c.screen.has(k))return undefined;return widthKey(k)?valueOf(settings,widthKey(k)):c.defaults[k];}
function isAt(settings,k,x){return valueOf(settings,k)===x;}
class BcFollow {
 // o: { settings, signals, log, apply: (values) => void (sets the cluster's design, keeping each design's layout), changed, clock }
 constructor(o){
  this.settings=o.settings;this.signals=o.signals;this.log=o.log||{warn(){},info(){}};this.apply=o.apply;this.changed=o.changed||(()=>{});this.clock=o.clock||Date.now;
  this.sub=null;this.state='off';this.error=null;this.token=0;this.held=false;this.lastPress=-Infinity;this.presses=0;
  this.settings.onChange((k)=>{if(/^(sport|all)(Cluster|Hud)Output$/.test(k)||/ModeSetup$/.test(k)||k==='bcHmi')this.sync(true);
   // a page that follows the common screen: what is changed of it shows at once
   if(k==='bcCommon')this.follow();});
  this.onNow=(ds,off)=>{(off||[]).forEach(d=>this.restore(d));if(ds&&ds.length){ds.forEach(d=>this.keep(d));this.show();}};shared.listeners.push(this.onNow);
  // (1.6.94) started over: what a display still shows is of the page before, not the first one's (restore)
  this.stale={};if(shared.recovered)this.stale[shared.recovered]=true;if(this.get('bcStart')==='first'){if(Number(this.get('bcIndex')))this.stale.hud=this.stale.cluster=true;this.settings.set('bcIndex',0);}
  this.sync(true);
 }
 get(k){return this.settings.get(k);}
 on(){return anyBc((k)=>this.get(k));}
 bcOn(d){return bcOf((k)=>this.get(k),d);}
 // start or stop reading the stalk; first: apply the page in step now (the app's start, following switched on)
 sync(first){
  // the presses are counted whenever the app runs (1.3.45), BC mode or not: a page changed while no row was in BC
  // mode would otherwise put the count out of step once BC mode is chosen; only the screens wait for BC mode
  if(!this.bcOn('cluster'))['bcCluster','bcClusterMap'].forEach(k=>{if(this.get(k))this.settings.set(k,'');});
  if(!this.on())this.changed();
  else if(first)this.show();
  if(this.sub||this.state==='subscribing'||this.state==='not_installed')return;
  let cfg=null;try{cfg=this.signals.loadConfig(LIGHT);}catch(e){}
  const fields=cfg&&cfg.fields?STALK.filter(f=>cfg.fields[f]):[];
  if(!fields.length){this.state='not_installed';this.changed();return;}
  const token=++this.token,h={};fields.forEach(f=>{h[f]=(v)=>{if(token===this.token)this.stalk(v);};});this.state='subscribing';
  Promise.resolve().then(()=>this.signals.watch(LIGHT,'1',h,this.log,{})).then((s)=>{
   if(token!==this.token){try{s.shutdown();}catch(e){}return;}
   this.sub=s;this.error=s&&s.error?String(s.error):null;this.state=this.error?'error':'reading';this.changed();
  },(e)=>{if(token===this.token){this.error=String(e&&e.message||e).slice(0,120);this.state='error';this.changed();}});
 }
 /** The stalk's switches: BC (bit 64) pressed = one step, once per press. */
 stalk(v){
  const r=v&&typeof v==='object'?v.operationColumnStalks:v;if(typeof r!=='number'||!isFinite(r)||r===255)return;
  const down=(r&BC_BIT)!==0,now=this.clock();
  if(down&&!this.held&&now-this.lastPress>=DEBOUNCE_MS){this.lastPress=now;this.press();}
  this.held=down;
 }
 press(){
  const cycle=cycleOf(this.get('bcPages'),hmiOf(k=>this.get(k)));if(!cycle.length)return;
  const i=Math.max(0,Math.min(cycle.length-1,Number(this.get('bcIndex'))||0));this.presses++;
  this.settings.set('bcIndex',(i+1)%cycle.length);this.show();this.changed();
 }
 /** Put the pages back in step: the stock BC shows page (key) now. */
 here(page){const cycle=cycleOf(this.get('bcPages'),hmiOf(k=>this.get(k))),i=cycle.indexOf(page);if(i<0)return;this.settings.set('bcIndex',i);this.show();this.changed();}
 /** The page in step now (key), or null. */
 current(){const cycle=cycleOf(this.get('bcPages'),hmiOf(k=>this.get(k)));if(!cycle.length)return null;return cycle[Math.max(0,Math.min(cycle.length-1,Number(this.get('bcIndex'))||0))];}
 // the page's screen on each display in BC mode now: its design / auxiliary values / alert style / positions, or (the
 // cluster) Waze / the stock map, or nothing changed; only: that display alone. A display whose screen is being set up on
 // the settings screen is left alone (1.6.94: a BC press put the next page's screen into the setup); it shows when that ends
 show(only){
  const hmi=hmiOf(k=>this.get(k)),page=this.current();
  const cs=page&&this.bcOn('cluster')?pagesOf(this.get('bcPages'),hmi,'cluster')[page]:S.keep,cluster=!this.bcOn('cluster')?'':cs.kind==='yield'?'yield':cs.kind==='redline'?'redline':'';
  const map=this.bcOn('cluster')&&(cs.map==='on'||cs.map==='off')?cs.map:'';if((this.get('bcClusterMap')||'')!==map)this.settings.set('bcClusterMap',map);   // (1.7.89)
  if((this.get('bcCluster')||'')!==cluster)this.settings.set('bcCluster',cluster);
  if(!page)return;
  DISPLAYS.forEach(d=>{
   if(only&&d!==only||!this.nowOn(d)||this.edited(d))return;this.put(d,pagesOf(this.get(PAGES_KEY[d]),hmi,d)[page]);
  });
 }
 /** The display is in BC mode now. */
 nowOn(d){return this.bcOn(d)&&shared.now[d];}
 // the settings as they were before the setup open for that display on the settings screen (main.js), or null
 edited(d){return this.editing?this.editing(d):null;}
 // the HUD's page now follows the common screen: that as it is kept, set again
 follow(){const page=this.current();if(!page)return;DISPLAYS.forEach(d=>{if(!this.nowOn(d)||this.edited(d))return;const s=pagesOf(this.get(PAGES_KEY[d]),hmiOf(k=>this.get(k)),d)[page];if(s.kind==='common')this.put(d,s);});}
 /** A page's screen set on a display. */
 put(d,setup){if(setup&&setup.kind==='common'){const v=this.saved()[d],ch={};if(!v)return;this.stale[d]=false;Object.keys(v).forEach(k=>{if(!isAt(this.settings,k,v[k]))ch[k]=v[k];});
   if(typeof this.settings.setMany==='function')this.settings.setMany(ch);else Object.keys(ch).forEach(k=>this.settings.set(k,ch[k]));return;}
   if(!setup||setup.kind!=='redline')return;
   this.stale[d]=false;const kept=this.saved()[d],was=kept||{};
   const v={};if(setup.design)v[d+'Design']=setup.design;if(setup.aux)v[d+'AuxConfig']=setup.aux;if(setup.alert)v[d+'AlertStyle']=setup.alert;
   // (1.6.47) the Music layout's look: the page's own, else the common screen's
   if(setup.design==='rl-music'||setup.design==='rl-lanes'){const D=require('./display-config'),lk=D.lookKey(d,setup.design),look=D.lookOf(setup).look||was[lk];if(look)v[lk]=look;}
   if(d==='cluster'){const own=require('./display-config').lookOf(setup).sides||'';if((this.get('clusterLaneSidesOwn')||'')!==own)v.clusterLaneSidesOwn=own;}   // (1.7.88) its own side lanes, else the common ones
   // a page set up with its own positions and sizes (1.3.41): those too, after the design's own layout
   if(setup.layout&&typeof setup.layout==='object')Object.keys(setup.layout).forEach(k=>{if(k.indexOf(d)===0&&require('./display-config').layoutKey(k))v[k]=setup.layout[k];});   // (1.3.103) never the HUD lamps' or the navigation's places
   // (1.6.84) a page set up before the AR layout's places were a page's own: the common screen's
   if(setup.design==='rl-arnav'){const D=require('./display-config');Object.keys(was).forEach(k=>{if(D.AR_KEY.test(k)&&v[k]===undefined)v[k]=was[k];});}
   // (1.6.89) the M mark: the page's own switch; a page that has none kept, the common screen's, never the page's before it
   require('./display-config').SWITCHES[d].forEach(mk=>{const own=v[mk]!==undefined?v[mk]:require('./display-config').CALM_KEYS.includes(mk)?true:kept?kept[mk]:this.get(mk);if((own!==false)!==(this.get(mk)!==false))v[mk]=own!==false;});
   if(Object.keys(v).length)try{this.apply(v,d);}catch(e){this.log.warn('bc follow: '+e);}
 }
 /** (1.6.47) a look chosen on the settings screen while the display shows a BC page with the Music layout: kept for that page. */
 setLook(d,look){const page=this.current();if(!page||!this.bcOn(d)||!shared.now[d])return;const hmi=hmiOf(k=>this.get(k)),pk=PAGES_KEY[d],setup=pagesOf(this.get(pk),hmi,d)[page];
  if(setup&&setup.kind==='common'){const kept=this.saved(),D=require('./display-config');if(kept[d]){kept[d][D.lookKey(d,this.get(d+'Design'))]=look;this.settings.set('bcCommon',JSON.stringify(kept));}return;}
  if(!setup||setup.kind!=='redline'||setup.design!=='rl-music'&&setup.design!=='rl-lanes')return;const all=parse(this.get(pk),{});all[hmi]=all[hmi]||{};all[hmi][page]=Object.assign({},setup,{look});this.settings.set(pk,JSON.stringify(all));}
 saved(){return keptOf(this.settings);}
 /** The display's common screen, kept as it goes into BC mode (once: a restart in BC mode keeps the first). */
 keep(d){const all=this.saved();if(all[d])return;const v={},c=known(this.settings),was=this.edited(d)||{};
  // (1.6.94) a setting never changed is kept as its default (left out, the page's place stayed); while a page or a mode's
  // own screen is being set up, the settings before it
  const from={schema:this.settings.schema,get:k=>k in was?was[k]:this.get(k)};c[d].forEach(k=>{const x=valueOf(from,k);if(x!==undefined)v[k]=x;});
  all[d]=v;this.settings.set('bcCommon',JSON.stringify(all));}
 /** Back to the common screen kept, as the display leaves BC mode. */
 // (1.4.12, the user's bug: changes made in BC mode were gone after Sport and Comfort again) before the common screen
 // comes back: a page being set up on the settings screen is finished and saved there (beforeLeave, main.js); else
 // what the display shows now (changed by hand in BC mode, or the page as it was) is kept for the page in step
 keepPage(d){const page=this.current();if(!page)return;const hmi=hmiOf(k=>this.get(k)),pk=PAGES_KEY[d],setup=pagesOf(this.get(pk),hmi,d)[page];
  if(!setup||setup.kind!=='redline')return;
  const layout={};commonKeys(d,this.settings).concat(layoutKeys(d,this.settings)).forEach(k=>{if((/(OffsetX|OffsetY|WidthScale|HeightScale|Hidden)$/.test(k)||require('./display-config').AR_KEY.test(k))&&layout[k]===undefined){const x=this.get(k);if(x!==undefined)layout[k]=x;}});
  const next={kind:'redline',design:this.get(d+'Design')||'own',aux:this.get(d+'AuxConfig'),alert:this.get(d+'AlertStyle'),layout};Object.assign(next,require('./display-config').lookOf({design:next.design,look:this.get(require('./display-config').lookKey(d,next.design)),sides:this.get('clusterLaneSidesOwn')}));
  if(setup.map)next.map=setup.map;if(setup.features)next.features=setup.features;   // (1.6.99) its own features stay (bc-features.js)
  const all=parse(this.get(pk),{});all[hmi]=all[hmi]||{};
  if(JSON.stringify(all[hmi][page])===JSON.stringify(next))return;
  all[hmi][page]=next;this.settings.set(pk,JSON.stringify(all));}
 // (1.6.94) another driver: what is being set up is finished, and what each BC page shows kept, for the driver leaving
 driverLeaves(){DISPLAYS.forEach(d=>{let edited=false;try{edited=!!(this.beforeLeave&&this.beforeLeave(d));}catch(e){this.log.warn('bc follow: '+e);}if(!edited&&this.saved()[d]&&this.nowOn(d))this.keepPage(d);});}
 restore(d){if(!this.saved()[d])return;let edited=false;try{edited=!!(this.beforeLeave&&this.beforeLeave(d));}catch(e){this.log.warn('bc follow: '+e);}
  if(!edited&&!this.stale[d])this.keepPage(d);
  const all=this.saved(),v=all[d];if(!v)return;delete all[d];
  const set=(k,x)=>{if(!isAt(this.settings,k,x))this.settings.set(k,x);};
  if(typeof this.settings.setMany==='function'){const ch={};Object.keys(v).forEach(k=>{if(!isAt(this.settings,k,v[k]))ch[k]=v[k];});ch.bcCommon=JSON.stringify(all);this.settings.setMany(ch);}
  else{Object.keys(v).forEach(k=>set(k,v[k]));this.settings.set('bcCommon',JSON.stringify(all));}
  this.changed();}
 status(){return {state:this.state,error:this.error,presses:this.presses,page:this.current()};}
 stop(){this.token++;if(this.sub)try{this.sub.shutdown();}catch(e){}this.sub=null;const i=shared.listeners.indexOf(this.onNow);if(i>=0)shared.listeners.splice(i,1);}
}
module.exports={keptOf,forDriver,editBefore,recover,valueOf,isAt,commonOf,commonKeys,setNow,anyBc,bcOf,BcFollow,PAGES,DEFAULT_PAGES,KINDS,PAGES_KEY,DISPLAYS,pagesOf,cycleOf,parse,LIGHT,BC_BIT};
