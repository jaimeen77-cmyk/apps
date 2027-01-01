'use strict';
// Settings per driver: the head unit's current user account (personalization.SessionManager
// .currentUserAccountReference, a getter, read every 5 s, as Cluster Info in appscluster_fork does) picks whose
// settings are in use. Each driver keeps the favourite-style whole setup (settings-ui favKeys, without what belongs
// to the car: vehicle preset, auto-start) in driver-profiles.json in the app's data folder:
//   - a change is kept for the driver at the time;
//   - a driver seen again gets theirs back (one write, only the keys that differ);
//   - a driver seen for the first time keeps what is set now.
// Off (the default) reads nothing. Read-only towards the car; subscribed directly (not through the worker's demand
// set), only while on.
const IFACE='de.bmw.infotainment.personalization.SessionManager',FIELD='currentUserAccountReference';
// The driver's name: personalization.UserAccount (name / firstName getters, in the package from the kit template, all
// instances), asked on the instance the account reference names. Without a name the driver's number shows, as before.
// (1.6.60, the user: greeted now by the family name alone, now by the whole name) the two were asked together and the
// first answer was taken, the later one kept for the next start. Now both are waited for (PAIR_MS after the first: a
// getter gives up after 3 s) and the fuller one is used.
// (1.6.121, the user: always the family name alone) a profile with the family name in name and the given name in firstName
// was greeted with name only: the two are put together.
const ACCOUNT='de.bmw.infotainment.personalization.UserAccount',NAME_WAIT_MS=15000,PAIR_MS=3500;
function nameOf(v){
 if(v&&typeof v==='object'&&!Array.isArray(v)){for(const k of ['value','name','firstName']){const r=nameOf(v[k]);if(r)return r;}return null;}
 if(typeof v!=='string')return null;
 const t=Array.from(v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim()).slice(0,20).join('');
 return t||null;
}
const bare=s=>s.replace(/ /g,'').toLowerCase();
// WHOLE: how whole[id] marks a name chosen from both answers; true, from 1.6.60 to 1.6.119, may be the family name alone
const WHOLE=2,hangul=s=>/^[\uac00-\ud7a3 ]+$/.test(s);
/** The one name of a driver from the answers for name and firstName: the one that holds the other, else both together
 *  (name is the family name): 홍 + 길동 = 홍길동, Hong + Gildong = Gildong Hong. */
function fuller(name,first){
 if(!name||!first)return name||first||null;
 const n=bare(name),f=bare(first);if(n.indexOf(f)>=0)return name;if(f.indexOf(n)>=0)return first;
 return hangul(name)&&hangul(first)?name+first:first+' '+name;
}
// bcIndex / bcCluster: the BC page in step now and what it asks of the cluster (the car's state, not a driver's)
const SAVE_MS=1000,CAR_KEYS=['engineProfile','autoStart','driverProfiles','bcIndex','bcCluster','bcClusterMap','bcCommon'];
const BC=require('./bc-follow');
function idOf(v){
 if(typeof v==='string'||typeof v==='number')return String(v)||null;
 if(v&&typeof v==='object'){for(const k of ['value',FIELD,'id','reference']){const r=idOf(v[k]);if(r)return r;}}
 return null;
}
class DriverProfiles{
 // o: { settings, signals, log, fs, file, keys: () => [setting keys], changed: () => void }
 constructor(o){
  this.settings=o.settings;this.signals=o.signals;this.log=o.log||{warn(){},info(){}};this.fs=o.fs;this.file=o.file;this.keysOf=o.keys;this.changed=o.changed||(()=>{});this.greet=o.greet||null;this.applied=o.applied||null;this.active=o.active||null;this.before=o.before||null;this.greetFor=null;this.greetChange=false;
  this.profiles={};this.order=[];this.names={};this.whole={};this.pairTimer=null;this.nameSub=null;this.nameState=null;this.current=null;this.sub=null;this.state='off';this.error=null;this.applying=false;this.reads=0;this.last=null;this.older=null;
  try{const d=JSON.parse(this.fs.readFileSync(this.file,'utf8'));if(d&&typeof d==='object'){this.profiles=d.profiles||{};this.order=Array.isArray(d.order)?d.order:Object.keys(this.profiles);this.names=d.names&&typeof d.names==='object'?d.names:{};this.whole=d.whole&&typeof d.whole==='object'?d.whole:{};this.last=typeof d.last==='string'?d.last:null;}}catch(e){}
  this.findOlder();
  this.migrate();
  this.settings.onChange((k,v)=>{
   if(k==='driverProfiles'){this.sync();return;}
   if(this.applying||!this.on()||!this.current)return;
   // (1.6.94) a display in BC mode: the driver's own is the common screen kept, never the page shown over it
   if(k==='bcCommon'){this.takeKept(this.current,BC.keptOf(this.settings));return;}
   if(!this.keySet().has(k)||this.isKept(k))return;
   // (1.5.9) a favourite or a BC page changes hundreds of keys at once: the profile file is written once, a moment later
   this.profiles[this.current]=Object.assign(this.profiles[this.current]||this.snapshot(),{[k]:v});this.saveSoon();
  });
  this.sync();
 }
 on(){return this.settings.get('driverProfiles')==='on';}
 // Keys added to the per-driver set later (1.3.15: the favourites, shared until then): every driver kept before
 // starts with the shared value they all had, then each keeps their own.
 migrate(){
  if(!Object.keys(this.profiles).length)return;
  let changed=false;const keys=this.keys();
  Object.keys(this.profiles).forEach(id=>{const p=this.profiles[id];if(!p||typeof p!=='object')return;
   keys.forEach(k=>{if(!(k in p)){const v=this.own(k);if(v!==undefined){p[k]=v;changed=true;}}});});
  if(changed)this.save();
 }
 // Never throws: a broken key list means nothing is kept per driver, not an app that cannot start.
 keys(){let list=[];try{list=this.keysOf()||[];}catch(e){this.log.warn('driver profiles: '+e);}return list.filter(k=>CAR_KEYS.indexOf(k)<0);}
 snapshot(){const o={};this.keys().forEach(k=>{const v=this.own(k);if(v!==undefined)o[k]=v;});return o;}
 // (1.6.94) The common screens BC mode keeps aside, once per stored text; a setting's value on the common screen.
 // Of a display whose BC page or drive-mode screen is being set up, the settings before it.
 kept(){const raw=this.settings.get('bcCommon')||'',edit=this.settings.get('bcEditBefore')||'';if(!this._kept||this._kept.raw!==raw||this._kept.edit!==edit){const all=BC.keptOf(this.settings),e=BC.editBefore(this.settings);if(e&&!all[e.display])all[e.display]=e.snap;this._kept={raw,edit,values:Object.assign({},all.hud,all.cluster)};}return this._kept.values;}
 isKept(k){return k in this.kept();}
 own(k){const v=this.kept();return k in v?v[k]:BC.valueOf(this.settings,k);}   // (never changed: said so, else the next driver's change became theirs too)
 takeKept(id,all){const p=this.profiles[id]=this.profiles[id]||this.snapshot(),keys=this.keySet();let changed=false;
  ['hud','cluster'].forEach(d=>{const v=all[d]||{};Object.keys(v).forEach(k=>{if(keys.has(k)&&p[k]!==v[k]){p[k]=v[k];changed=true;}});});if(changed)this.saveSoon();}
 // A file from before 1.6.94 has the BC page shown in the last driver's settings, and does not say who that was: the ones
 // whose settings are nearest to those set now. The common screen kept is put into theirs once the driver is known (sample).
 findOlder(){if(this.last||!this.on())return;const all=BC.keptOf(this.settings),ds=['hud','cluster'].filter(d=>all[d]&&typeof all[d]==='object');if(!ds.length)return;
  const other={};Object.keys(this.profiles).forEach(id=>{const p=this.profiles[id]||{};other[id]=0;ds.forEach(d=>Object.keys(all[d]).forEach(k=>{if(k in p&&p[k]!==this.settings.get(k))other[id]++;}));});
  const ids=Object.keys(other),least=Math.min.apply(null,ids.map(id=>other[id]));this.older={all,ids:ids.filter(id=>other[id]===least)};}
 // (1.5.9) the key list once per schema (it was built for every key changed: ~500 keys, a quadratic dedupe)
 keySet(){if(!this._keySet)this._keySet=new Set(this.keys());return this._keySet;}
 saveSoon(){if(this.saveTimer)return;this.saveTimer=setTimeout(()=>{this.saveTimer=null;this.save();},SAVE_MS);if(this.saveTimer.unref)this.saveTimer.unref();}
 save(){if(this.saveTimer){clearTimeout(this.saveTimer);this.saveTimer=null;}try{this.fs.writeFileSync(this.file,JSON.stringify({profiles:this.profiles,order:this.order,names:this.names,whole:this.whole,last:this.last||undefined}));}catch(e){this.log.warn('driver profiles: '+e);}}
 // Start or stop reading the current driver as the setting says.
 sync(){
  if(this.active)try{this.active(this.on());}catch(e){}
  if(!this.on()){if(this.sub){try{this.sub.shutdown();}catch(e){}this.sub=null;}this.dropName();this.current=null;this.older=null;if(this.last){this.last=null;this.saveSoon();}this.state='off';this.changed();return;}
  if(this.sub||this.state==='subscribing')return;
  if(!this.signals||typeof this.signals.watch!=='function'||(typeof this.signals.hasNative==='function'&&!this.signals.hasNative())){this.state='unavailable';this.changed();return;}
  this.state='subscribing';
  Promise.resolve().then(()=>this.signals.watch(IFACE,IFACE,{[FIELD]:v=>this.sample(v)},this.log,{pollMs:5000})).then(s=>{
   if(!this.on()){try{s.shutdown();}catch(e){}this.state='off';return;}
   this.sub=s;this.error=s&&s.error?String(s.error):null;this.state=this.error?'error':'waiting';this.changed();
  },e=>{this.error=String(e&&e.message||e);this.state='error';this.changed();});
 }
 sample(v){
  this.reads++;const id=idOf(v);if(!id||!this.on())return;
  this.state='ready';if(id===this.current)return;
  if(this.older){const o=this.older,who=o.ids.indexOf(id)>=0?id:o.ids.length===1?o.ids[0]:null;this.older=null;if(who){this.takeKept(who,o.all);this.last=who;}}
  // (1.6.94) the driver leaving keeps their BC pages; the same driver as before a restart: BC mode goes on as it was
  if(this.current!==null&&this.before)try{this.before();}catch(e){this.log.warn('driver profiles: '+e);}
  const same=this.current===null&&id===this.last;if(this.last!==id){this.last=id;this.saveSoon();}
  this.greetChange=this.current!==null;this.current=id;if(this.order.indexOf(id)<0)this.order.push(id);
  // a driver recognised (at the start or a change): hello on the HUD, with their name once it is known
  this.greetFor=id;this.askName(id);if(this.names[id]&&this.whole[id]===WHOLE)this.hello(id);
  const saved=this.profiles[id];
  // (1.5.14) a driver saved before keeps their vehicle alerts size, on its new scale
  if(saved&&saved.hudCarAlertSize===undefined){const v=require('./display-config').alertSize(saved);if(v!==undefined)saved.hudCarAlertSize=v;}
  if(!saved){this.profiles[id]=this.snapshot();this.save();this.log.info('driver profile: first seen, current settings kept');this.changed();return;}
  const changes={};Object.keys(saved).forEach(k=>{if(this.keySet().has(k)&&saved[k]!==undefined&&!BC.isAt(this.settings,k,saved[k])&&!(same&&this.isKept(k)))changes[k]=saved[k];});
  // (1.6.94) their own common screens, also where BC mode keeps them: the driver's before went into theirs as BC mode ended
  if(!same){const own=BC.forDriver(this.settings,saved,k=>this.keySet().has(k));Object.keys(own).forEach(k=>{if(k==='bcCommon'?this.settings.get(k)!==own[k]:!BC.isAt(this.settings,k,own[k]))changes[k]=own[k];});}
  if(Object.keys(changes).length){this.applying=true;
   try{if(typeof this.settings.setMany==='function')this.settings.setMany(changes);else Object.keys(changes).forEach(k=>this.settings.set(k,changes[k]));}finally{this.applying=false;}
   // BC mode (1.3.47): the stock BC page in step keeps its own cluster screen over the driver's design
   if(this.applied)try{this.applied();}catch(e){}}
  this.log.info('driver profile: their settings');this.changed();
 }
 // Hello once per recognised driver, with the name if known by now; change: another driver was in use before.
 hello(id){if(this.greetFor!==id)return;this.greetFor=null;if(this.greet)try{this.greet(this.names[id]||null,this.greetChange);}catch(e){}}
 // Ask the driver's name on their account instance; kept in driver-profiles.json, refreshed each time they come back.
 // whole[id]: the kept name was chosen from both answers (WHOLE); one kept by an older version is not greeted with until read again.
 askName(id){
  this.dropName();this.nameState='reading';const token={},got={};this.nameToken=token;
  const done=()=>{
   if(this.nameToken!==token)return;
   const both='name' in got&&'firstName' in got,kept=this.names[id];let n=fuller(got.name,got.firstName);
   // only one has a name: a kept name that holds it, or that was chosen from both while only firstName came, stays
   if(!(got.name&&got.firstName)&&n&&kept&&(bare(kept).indexOf(bare(n))>=0||this.whole[id]===WHOLE&&!got.name))n=kept;
   this.nameToken=null;this.dropName(true);
   if(!n){this.nameState='unreadable';this.hello(id);this.changed();return;}
   this.nameState='ready';
   if(kept!==n||both&&this.whole[id]!==WHOLE){this.names[id]=n;if(both)this.whole[id]=WHOLE;this.save();}
   this.hello(id);this.changed();};
  // both have a name: done; else PAIR_MS more from the first that has one (an empty one may still be filled)
  const take=k=>v=>{if(this.nameToken!==token)return;const n=nameOf(v);if(n||!got[k])got[k]=n;
   if(got.name&&got.firstName)done();
   else if(n&&!this.pairTimer){this.pairTimer=setTimeout(done,PAIR_MS);if(this.pairTimer.unref)this.pairTimer.unref();}};
  Promise.resolve().then(()=>this.signals.watch(ACCOUNT,id,{name:take('name'),firstName:take('firstName')},this.log,{})).then(s=>{
   if(this.nameToken!==token){try{s.shutdown();}catch(e){}return;}
   this.nameSub=s;if(s&&s.error){this.nameState='unreadable';this.dropName(true);this.hello(id);this.changed();}
  },()=>{if(this.nameToken===token){this.nameState='unreadable';this.hello(id);this.changed();}});
  this.nameTimer=setTimeout(()=>{if(this.nameToken===token&&this.nameState==='reading'){this.nameState='unreadable';this.dropName(true);this.hello(id);this.changed();}},NAME_WAIT_MS);
  if(this.nameTimer&&this.nameTimer.unref)this.nameTimer.unref();
 }
 dropName(keepState){if(this.nameSub){try{this.nameSub.shutdown();}catch(e){}this.nameSub=null;}if(this.nameTimer){clearTimeout(this.nameTimer);this.nameTimer=null;}if(this.pairTimer){clearTimeout(this.pairTimer);this.pairTimer=null;}if(!keepState){this.nameToken=null;this.nameState=null;}}
 /** For the settings screen: { state, driver: 1-based number in the order first seen, or null, drivers, name }. */
 status(){return {state:this.state,driver:this.current?this.order.indexOf(this.current)+1:null,drivers:this.order.length,error:this.error,name:this.current&&this.names[this.current]||null,nameState:this.nameState};}
 stop(){if(this.saveTimer)this.save();if(this.sub){try{this.sub.shutdown();}catch(e){}this.sub=null;}this.dropName();}
}
module.exports={DriverProfiles,IFACE,FIELD,ACCOUNT,idOf,nameOf,fuller,PAIR_MS,CAR_KEYS};
