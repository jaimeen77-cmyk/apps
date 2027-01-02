'use strict';
// The HUD greeting (settings per driver), when the engine starts: the worker reports the engine (RPM) each frame,
// the settings host (driver-profiles.js, in main.js, same process) reports the driver it recognises. A start counts
// when the engine had been off at least RESTART_MS (10 minutes) (so auto start-stop restarts are not greeted) or is the first
// since the app started. A driver change is greeted at once only while the engine runs (1.3.30: the head unit wakes
// when a door opens and the key's driver replaces the account it woke with; that is not a start, the engine start is). An eDrive (plug-in hybrid) car may
// start without its engine: there the driver's recognition at the app's start is the start.
// A shorter stop counts too when a door was opened while the engine was off (1.3.28: someone got out or in, as at a
// petrol station; auto start-stop restarts keep the doors shut).
// The greeting waits up to NAME_WAIT_MS for the driver to be recognised (the engine may start first), then shows for
// SHOW_MS as soon as the HUD or the cluster can take it; dropped if that does not happen within WAIT_MS (1.3.28: 3
// minutes, was 1: the renderer can come up late after the head unit wakes).
// status() keeps what happened last (shown, a restart after a stop of 1 to 10 minutes not greeted, no display ready),
// for the settings screen; auto start-stop restarts at the lights (under a minute) are not noted, so they do not hide it.
// (1.4.19, the user: greeted again moving off after a long red light, a goodbye now and then at the lights) a restart
// after a stop under 10 minutes is auto start-stop (was 3), and the goodbye needs P within 2 s of the engine stopping (was 5)
// (1.8.1, the user: greeted again when auto start-stop started the engine; "a car with Comfort goes by carOn, the others the way
// of now") while carOn is known the hello comes once each time the car is switched on (carOn off -> on), at its first engine
// start: neither the length of a stop nor a door counts, carOn stays on through auto start-stop. That it was said is kept in the app's data folder
// (MARK), so an app started again meanwhile does not say it again; it goes with carOn off, and does not count after another
// boot of the head unit or MARK_MS. Without Comfort, with it lost during the stop, or saying off at the engine start (a car
// where its carOn never comes on): by the engine and the doors, as above.
const fs=require('fs'),path=require('path'),MARK='greeted.json',MARK_MS=43200000;
const SHOW_MS=5000,WAIT_MS=180000,BYE_WAIT_MS=8000,PARK_MS=2000,NOTE_STOP_MS=60000,NAME_WAIT_MS=15000,RESTART_MS=600000,RUNNING_RPM=400;
// (1.5.111, the user: "the goodbye with carOn") with IterioDev's Comfort installed, the goodbye comes when its carOn (the
// car's power state, comfort-power.js) goes from on to off: the user's power.log showed it on through an auto start-stop
// stop and off 5.5 s after the engine at the switch-off. While carOn is known the engine / P goodbye below is not used;
// without Comfort (or with it not answering) the goodbye is the engine's, as before.
const s={hello:true,bye:true,enabled:false,hybrid:false,known:false,name:null,running:false,lastRunAt:null,pending:null,showing:null,doorOff:false,last:null,stopAt:null,byeDone:true,power:null,gap:false,greeted:false,brief:false};
let file=null;
const boot=()=>{try{return fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();}catch(e){return '';}};
/** The app's data folder (the worker, at its start): whether this switch-on was greeted before the app started. */
function setDir(dir){
 file=dir?path.join(dir,MARK):null;if(!file||s.lastRunAt!==null)return;
 try{const o=JSON.parse(fs.readFileSync(file,'utf8'));s.greeted=typeof o.at==='number'&&Math.abs(Date.now()-o.at)<MARK_MS&&o.boot===boot();}catch(e){/* none */}
}
/** This switch-on's engine start is done with (on), or the car is off (written and deleted once each). */
function mark(on){
 if(s.greeted===on)return;s.greeted=on;if(!file)return;
 try{if(on)fs.writeFileSync(file,JSON.stringify({at:Date.now(),boot:boot()}));else fs.unlinkSync(file);}catch(e){/* only this run knows */}
}
function note(what){s.last={what,wall:Date.now()};}
const now0=t=>typeof t==='number'?t:Date.now();
function queue(t,bye){s.pending={at:t,bye:!!bye};s.showing=null;}
/** Settings per driver on / off (no greeting while off). */
function setEnabled(on){s.enabled=!!on;if(!on){s.pending=null;s.showing=null;s.known=false;s.name=null;}}
function setHybrid(on){s.hybrid=!!on;}
/** The greeting and the goodbye each on / off (Basic → Settings per driver; 1.3.34). */
function setOptions(hello,bye){s.hello=hello!==false;s.bye=bye!==false;if(!s.hello&&s.pending&&!s.pending.bye)s.pending=null;if(!s.bye&&s.pending&&s.pending.bye)s.pending=null;}
// (1.6.43, the user) the briefing (briefing.js) under the hello, not the goodbye. Its values may come a little after the
// words: then the greeting stays until they have shown SHOW_MS, 8 s in all at most
const BRIEF_MAX_MS=8000;
function setBrief(on){s.brief=!!on;}
/** The briefing's values are asked for only from the hello waiting until it is over. */
function wantsBrief(){return s.enabled&&s.brief&&!!(s.pending&&!s.pending.bye||s.showing&&!s.showing.bye&&!s.showing.noBrief);}
/** The worker: the briefing is under the words now. */
function briefed(now){const g=s.showing;if(!g||g.bye||g.briefed)return;g.briefed=true;g.until=Math.max(g.until,Math.min(now0(now)+SHOW_MS,g.until-SHOW_MS+BRIEF_MAX_MS));}
/** (1.6.73) the phone's schedule is under the words now (phone-plan.js): the greeting its longest, 8 s, to read it. */
function planned(){const g=s.showing;if(!g||g.bye||g.planned||g.noBrief)return;g.planned=g.briefed=true;g.until=Math.max(g.until,g.end-SHOW_MS+BRIEF_MAX_MS);}
/** Driving off: no briefing, the greeting its usual time. */
function moving(){const g=s.showing;if(!g||g.bye||g.noBrief)return;g.noBrief=true;if(g.briefed)g.until=Math.min(g.until,g.end);}
/** A driver recognised: name (or null); change: another driver was in use before (not the first since the app started). */
function driver(name,change,now){
 const t=now0(now);s.known=true;s.name=typeof name==='string'&&name?name:null;
 if(!s.enabled)return;
 if(s.hello&&(change&&s.running||s.hybrid))queue(t);
}
// The goodbye (1.3.29): the engine switched off in P (or put in P within PARK_MS, 2 s, of stopping) is the end of the drive;
// an auto start-stop stop (in D, held on the brake) is not. Shown at once, for SHOW_MS; dropped after BYE_WAIT_MS
// (the HUD goes dark with the ignition, the cluster a little later).
/** The engine each frame: rpm (null when unknown), whether that reading is fresh, and the gear ('P', 'D', ...). */
function engine(rpm,fresh,now,gear){
 const t=now0(now),running=!!fresh&&typeof rpm==='number'&&rpm>=RUNNING_RPM;
 if(running&&!s.running&&s.enabled&&!s.hybrid){
  // by carOn where it is known since the stop (or the app was started again in a switch-on it had greeted), else by the stop
  const byPower=s.power===true&&!s.gap||s.lastRunAt===null&&s.greeted,long=s.lastRunAt!==null&&t-s.lastRunAt>=NOTE_STOP_MS;
  if(byPower?!s.greeted:s.lastRunAt===null||t-s.lastRunAt>=RESTART_MS||s.doorOff){if(s.hello)queue(t);}else if(long)note(byPower?'autostop':'restart');
 }
 if(running&&s.power===true){s.gap=false;if(s.enabled&&!s.hybrid)mark(true);}
 if(!running&&s.running){s.stopAt=t;s.byeDone=false;}
 if(!running&&!s.byeDone&&s.enabled&&!s.hybrid&&s.stopAt!==null){
  if(t-s.stopAt>PARK_MS||s.power!==null)s.byeDone=true;else if(gear==='P'){s.byeDone=true;if(s.bye)queue(t,true);}
 }
 if(running){s.lastRunAt=t;s.doorOff=false;s.byeDone=true;}
 s.running=running;
}
/** Comfort's carOn each frame: true / false, or null while it is not known (no Comfort, not connected). */
function power(on,now){
 const t=now0(now),v=typeof on==='boolean'?on:null;
 if(v===false&&s.power===true&&s.enabled&&s.bye)queue(t,true);
 if(v===false){s.gap=false;mark(false);}else if(v===null&&s.power!==null)s.gap=true;   // gap: not known for a while, it may have gone off unseen
 s.power=v;
}
/** The worker opens Comfort's socket for the hello and the goodbye only while one may come. */
function wantsPower(){return s.enabled&&(s.bye||s.hello);}
/** Any door open now (the door-open warning's door switches): while the engine is off, the next start is greeted. */
function door(open){if(open&&!s.running)s.doorOff=true;}
/** What to show now ({ name } or null); ready: the HUD overlay can be drawn. */
function read(ready,now){
 const t=now0(now);
 if(s.pending&&t-s.pending.at>(s.pending.bye?BYE_WAIT_MS:WAIT_MS)){note(s.pending.bye?'bye_not_ready':'not_ready');s.pending=null;}
 if(s.pending&&ready&&(s.pending.bye||s.known||t-s.pending.at>=NAME_WAIT_MS)){s.showing={name:s.name,bye:s.pending.bye,until:t+SHOW_MS,end:t+SHOW_MS};note(s.pending.bye?'bye':'shown');s.pending=null;}
 if(s.showing&&t>=s.showing.until)s.showing=null;
 return s.showing?(s.showing.bye?{name:s.showing.name,bye:true}:s.brief&&!s.showing.noBrief?{name:s.showing.name,brief:true}:{name:s.showing.name}):null;
}
/** The worker reads the engine speed for the greeting while it is on. */
function wantsEngine(){return s.enabled&&!s.hybrid;}
/** For the settings screen: { last: { what: 'shown' | 'restart' | 'autostop' | 'not_ready' | 'bye' | 'bye_not_ready', wall: Date.now() then } | null, waiting }. */
function status(){return {last:s.last,waiting:!!s.pending};}
function reset(){file=null;Object.assign(s,{hello:true,bye:true,enabled:false,hybrid:false,known:false,name:null,running:false,lastRunAt:null,pending:null,showing:null,doorOff:false,last:null,stopAt:null,byeDone:true,power:null,gap:false,greeted:false,brief:false});}
module.exports={setDir,setBrief,wantsBrief,briefed,planned,moving,setEnabled,setHybrid,setOptions,driver,engine,power,wantsPower,door,read,status,wantsEngine,reset,SHOW_MS,BYE_WAIT_MS,PARK_MS,WAIT_MS,NAME_WAIT_MS,RESTART_MS};
