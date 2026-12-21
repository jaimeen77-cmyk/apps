'use strict';
// 1.6.41: why the moving-off alert does not arm, into road-alerts.log (an ID 6.5 driver: an hour with Warning recording on, no file)
const assert=require('assert'),fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..','apps','cluster_redline');
const {LeadDeparture,DepartProbe}=require(path.join(root,'lead-departure.js'));
// a stop with no car read: one 'recording', then 'stood, not armed' 3 s into the stop, once
{const d=new LeadDeparture(),p=new DepartProbe(),out=[];
 for(let t=0;t<=8000;t+=100){d.tick(t,0,'D',null,'quick');const w=p.step(t,d,d.status(t),{v:0,gap:null});if(w)out.push([t,w]);}
 assert.deepStrictEqual(out.map(x=>x[1]),['recording','stood, not armed']);assert(out[1][0]>=3000);
 // drive off and stop again: noted again
 for(let t=8100;t<=9000;t+=100){d.tick(t,20,'D',null,'quick');p.step(t,d,d.status(t),{v:20,gap:null});}
 const again=[];for(let t=9100;t<=14000;t+=100){d.tick(t,0,'D',null,'quick');const w=p.step(t,d,d.status(t),{v:0,gap:null});if(w)again.push(w);}
 assert.deepStrictEqual(again,['stood, not armed']);}
// armed (a car within 20 m): no 'stood, not armed'
{const d=new LeadDeparture(),p=new DepartProbe(),out=[];
 for(let t=0;t<=6000;t+=100){d.tick(t,0,'D',4,'quick');const w=p.step(t,d,d.status(t),{v:0,gap:4});if(w)out.push(w);}
 assert.deepStrictEqual(out,['recording']);}
// a car within 20 m with no speed: 'no speed', at most every 30 s
{const d=new LeadDeparture(),p=new DepartProbe(),out=[];
 for(let t=0;t<=65000;t+=500){d.tick(t,null,'D',6,'quick');const w=p.step(t,d,d.status(t),{v:null,gap:6});if(w)out.push(w);}
 assert.deepStrictEqual(out,['recording','no speed','no speed','no speed']);}
// the worker writes them while Warning recording is on, with the speed, the gap and the radar as sent
{const s=fs.readFileSync(path.join(root,'worker.js'),'utf8');
 assert(/depProbe\.step\(at, departure, ds/.test(s)&&/helperRadar: hm && hm\.radar/.test(s)&&/speedAge:/.test(s),'the notes carry what the alert reads');
 assert(/depProbe\.started = false/.test(s),'turned off and on: noted again');}
console.log('PASS: moving-off alert probe: recording, stood not armed (once a stop), no speed (every 30 s), in road-alerts.log');
