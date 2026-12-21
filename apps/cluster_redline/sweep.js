'use strict';
// (1.6.30, the user) The start-up sweep: at an engine start the RPM faces (HUD and cluster, whichever of ours shows an rpm
// gauge) run their gauge up to the top in 0.5 s and back down to the engine's rpm by 1.5 s, once, the first time each face
// is seen after the start (after the driver greeting, which has the displays to itself first). Only the drawn rpm moves.
// A start: the engine running (400 rpm) after it was off 10 minutes or more, or the first run within 90 s of the app's
// start (the unit woke with the car); a worker restart mid-drive (later) does not sweep. A face not seen within 30 s of
// the start does not sweep (it was hidden by the stock content, or another mode's face).
const RESTART_MS=600000,APP_MS=90000,ARM_MS=30000,UP_MS=500,RUN_MS=1500,RUNNING=400;
const loaded=Date.now(),s={running:false,lastRunAt:null,armedAt:null,id:0,appAt:null};
/** The engine each frame (the policy's rpm, null when unknown). */
function engine(rpm,now){const running=typeof rpm==='number'&&rpm>=RUNNING;if(s.appAt===null)s.appAt=now;
 if(running&&!s.running&&(s.lastRunAt===null?now-s.appAt<APP_MS&&Date.now()-loaded<APP_MS+5000:now-s.lastRunAt>=RESTART_MS)){s.armedAt=now;s.id++;}
 if(running)s.lastRunAt=now;s.running=running;}
/** The rpm to draw for this face now (null: the engine's own). face: an object of its own (the controller) kept between
 * frames; shown: the face's picture is on the display now; top: the gauge's top; real: the engine's rpm. */
function value(face,now,shown,top,real){
 if(!s.id||face.sweepId===s.id&&!face.sweepAt)return null;
 if(face.sweepId!==s.id){if(!shown||s.armedAt===null||now-s.armedAt>ARM_MS)return null;face.sweepId=s.id;face.sweepAt=now;}
 const t=now-face.sweepAt;if(t<0||t>=RUN_MS){face.sweepAt=0;return null;}
 const r=typeof real==='number'?real:0;
 if(t<UP_MS){const k=t/UP_MS;return Math.round(r+(top-r)*(1-(1-k)*(1-k)));}
 const k=(t-UP_MS)/(RUN_MS-UP_MS);return Math.round(top+(r-top)*k*k*(3-2*k));
}
function reset(){Object.assign(s,{running:false,lastRunAt:null,armedAt:null,id:0,appAt:null});}
module.exports={engine,value,reset,RUN_MS,UP_MS,ARM_MS,RESTART_MS};
