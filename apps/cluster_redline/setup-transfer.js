'use strict';
// (1.6.43, the user) The settings to a phone and back (into another car, or after installing the app again). Two files in the
// app's data folder, which the lead-car helper's page (/setup, native/redline-lead/setup.js) gives and takes:
//   setup-out.json  the settings now, written as the export screen opens
//   setup-in.json   the file the phone sent, checked here again before any of it is used
//   setup-undo.json what they were just before an import
// Never in the file: the drivers and their names, the car's position, logs, records, the GIFs, the checks' switches,
// the phone's weather (it sends the car's rounded place out: chosen in each car).
const fs=require('fs'),path=require('path');
const OUT='setup-out.json',IN='setup-in.json',UNDO='setup-undo.json',KIND='hud-redline-setup',MAX=512*1024,MAX_TEXT=200000;   // (1.6.99) was 20000: the setups of five BC pages were longer, and left out without a word
const SKIP=/^_|(At|Until|Share|Check|Log)$|^(appEnabled|autoStart|layoutPreview|displaySettingsRevision|renderer|frameRate|shiftRpm|shiftCap|gongTestId|launchBest|launchRuns|bcIndex|bcCluster|bcClusterMap|bcCommon|myPicIds|navProbeReset95|linkWeather)$/;
// what was set for the car the app is in (kept on an import unless asked)
const CAR=['engineProfile','hudHeadwayCorrection','hudHeadwayGapUnit'];
const OWN=/^favorite\d$|LayoutSlot\d$/;
/** The keys of a whole setup, from the schema, the defaults and the saved favourites / slots. */
function keys(schema,DEFAULTS){const own=[];for(let n=1;n<=5;n++)own.push('favorite'+n);['hud','cluster','nav'].forEach(d=>{for(let i=1;i<=3;i++)own.push(d+'LayoutSlot'+i);});
 return Array.from(new Set(schema.map(s=>s.key).concat(Object.keys(DEFAULTS),['driverProfiles'],own))).filter(k=>!SKIP.test(k));}
/** The file's object. get: a setting's value; a saved favourite or slot only when there is one. */
function pack(list,get,defaultOf,version,now){const values={};list.forEach(k=>{const v=get(k),d=defaultOf(k),x=v!==undefined?v:d;if(x!==undefined&&!(OWN.test(k)&&!x))values[k]=x;});
 return {kind:KIND,app:version,savedAt:new Date(now).toISOString(),values};}
/** {app, savedAt, values} of a file's text with only the keys and kinds of value this app has, or {error}. */
function parse(text,list,defaultOf){
 let v=null;try{v=JSON.parse(text);}catch(e){return {error:'not_setup'};}
 if(!v||v.kind!==KIND||!v.values||typeof v.values!=='object')return {error:'not_setup'};
 const values={},allowed=new Set(list);
 Object.keys(v.values).forEach(k=>{if(!allowed.has(k))return;const x=v.values[k],d=defaultOf(k),t=OWN.test(k)||k==='driverProfiles'?'string':typeof d;
  if(t==='undefined'||typeof x!==t||t==='number'&&!isFinite(x)||t==='string'&&x.length>MAX_TEXT||t==='object')return;
  if(OWN.test(k))try{const o=JSON.parse(x);if(!o||typeof o!=='object')return;}catch(e){return;}
  values[k]=x;});
 if(!Object.keys(values).length)return {error:'empty'};
 return {app:String(v.app||'?').slice(0,16),savedAt:String(v.savedAt||'').slice(0,10),values};
}
/** What the settings become: the file's values, over the defaults with nothing saved when wipe; the car's own kept with keepCar. */
function target(file,list,defaultOf,wipe,keepCar){const out={};
 if(wipe)list.forEach(k=>{const d=OWN.test(k)?'':k==='driverProfiles'?'off':defaultOf(k);if(d!==undefined)out[k]=d;});
 Object.assign(out,file.values);if(keepCar)CAR.forEach(k=>{delete out[k];});return out;}
function write(dir,name,obj){const p=path.join(dir,name),tmp=p+'.part';fs.writeFileSync(tmp,JSON.stringify(obj));fs.renameSync(tmp,p);}
function read(dir,name){try{const p=path.join(dir,name),st=fs.lstatSync(p);if(!st.isFile()||st.size>MAX)return null;return fs.readFileSync(p,'utf8');}catch(e){return null;}}
function stamp(dir,name){try{const st=fs.lstatSync(path.join(dir,name));return st.isFile()?st.mtime.getTime()+':'+st.size:null;}catch(e){return null;}}
function remove(dir,name){try{fs.unlinkSync(path.join(dir,name));}catch(e){}}
module.exports={OUT,IN,UNDO,KIND,CAR,OWN,keys,pack,parse,target,write,read,stamp,remove};
