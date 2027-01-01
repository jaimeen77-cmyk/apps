'use strict';
// (1.6.43, the user) Report a problem (QR log collection): report.txt in the app's data folder, which the lead-car helper's
// page (/report) gives in one zip with the warning recording. Nothing is sent by the app. Only what is listed here goes in:
// no position, destination, route, driver name, contact or song.
const fs=require('fs'),path=require('path'),NAME='report.txt';
const SYMPTOMS=[['blank','Nothing shows'],['wrong','A value is wrong'],['alert','An alert does not come'],['closed','The app closes'],['slow','Slow or jerky'],['other','Something else']];
const EV=/^nav (event|guide) /;
/** The report's text. o: {symptom, version, schema values diff {key: value}, live: the background app's status, dir}. */
function text(o,now){
 const s=o.live||{},x=s.navShare||{},out=['HUD Redline report · '+new Date(now).toISOString(),'symptom: '+o.symptom,'app '+(o.version||'?')+' · helper '+(x.version||x.state||'?')+' · node '+process.version,'renderer: '+[s.rendererBackend,s.rendererTargets,s.smallHud&&'small HUD 480x240'].filter(Boolean).join(' · '),''];
 const add=(t,v)=>{if(v!==undefined&&v!==null)out.push(t+': '+JSON.stringify(v));};
 out.push('## now');['reason','mode','modeRaw','modeGuess','rpm','gear','shift','engineStopped','layerState','targetState','targetHolder','targetReason','errors','driving','transitions','modeAgeMs','rpmAgeMs'].forEach(k=>add(k,s[k]));
 ['hud','cluster'].forEach(d=>{const v=s.outputs&&s.outputs[d];if(v)add(d,{requested:v.requested,reason:v.reason,layerState:v.layerState,targetState:v.targetState,targetHolder:v.targetHolder,failure:v.recovery?{state:v.recovery.state,op:v.recovery.op,reason:v.recovery.reason,tries:v.recovery.attempts}:undefined,small:v.small});});
 ['headway','departure','laneLines','pdc','tpms','ice','battery','dpf','warmUp','acc'].forEach(k=>add(k,s[k]));
 add('pictures',s.pictures);
 // (1.7.78) who has pictures at the renderer, whose memory every app shares: its own list, names of apps and sizes only
 {let st='';try{st=(o.fs||fs).readFileSync('/run/cluster-render/status.txt','utf8');}catch(e){}const l=st.split('\n').filter(x=>/^(asset|canvas|layer|scene) \d+ /.test(x));if(l.length){const by={};l.forEach(x=>{const m=/ of (\S+)/.exec(x);if(m){const k=m[1]+' '+x.split(' ')[0];by[k]=(by[k]||0)+1;}});out.push('','## pictures at the renderer');add('count',by);l.filter(x=>!/ of cluster-redline /.test(x)).slice(0,80).forEach(x=>out.push(x.slice(0,200)));}}
 const a=s.auxiliary;if(a){out.push('','## values received');(a.sources||[]).forEach(e=>out.push(e.field+': '+(e.available?'offered':'not offered')+(e.wanted?' · wanted':'')+' · '+e.received+(e.error?' · '+e.error:'')));add('not in this car',a.missingOptional);}
 if(s.collection)add('subscribed',s.collection.fields);
 out.push('','## settings changed from the default');Object.keys(o.changed||{}).sort().forEach(k=>out.push(k+' = '+JSON.stringify(o.changed[k]).slice(0,300)));
 out.push('','## the app\'s events');
 let ev='';try{ev=fs.readFileSync(path.join(o.dir,require('./app-log').EVENTS||'redline-events.log'),'utf8');}catch(e){}
 // the route's events name distances to the destination: left out
 ev.split('\n').filter(l=>l&&!EV.test(l.replace(/^\S+\s+/,''))&&!/\bnav (event|guide) /.test(l)).slice(-120).forEach(l=>out.push(l.slice(0,300)));
 return out.join('\n')+'\n';
}
function write(o,now){const t=text(o,now),p=path.join(o.dir,NAME),tmp=p+'.part';fs.writeFileSync(tmp,t);fs.renameSync(tmp,p);return Buffer.byteLength(t);}
module.exports={NAME,SYMPTOMS,text,write};
