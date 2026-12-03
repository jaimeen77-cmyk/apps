'use strict';
// 1.4.21 (the user: can the camera's traffic light tell left / right turn arrows?): what the camera sends besides the
// colour is kept and shown (the arrow / direction now, every pair seen with how often), and the warning recording (QR log
// collection) writes it with each frame, with the traffic light alone too, and the ACC's bytes beside it.
// Usage: node light-raw.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {TrafficLight}=require(root+'/traffic-light'),{RoadLog}=require(root+'/road-log');
// the raw fields and the pairs seen (none for "no light", ID 63)
{const t=new TrafficLight();t.sample(0,{id:63,color:15,arrow:0,dir:0});assert.strictEqual(t.status(0).raw,null,'no light: nothing kept');
 for(let i=0;i<5;i++)t.sample(i*70,{id:3,color:0,arrow:0,dir:0,status:1});t.sample(400,{id:4,color:2,arrow:1,dir:2,status:1});
 const s=t.status(400);assert.deepStrictEqual(s.raw,{id:4,arrow:1,dir:2,color:2,status:1});assert.deepStrictEqual(s.values,{'0/0':5,'1/2':1},'a moment\'s arrow kept');
 for(let a=0;a<40;a++)t.sample(500+a,{id:3,color:0,arrow:a,dir:9});assert(Object.keys(t.status(600).values).length<=16,'at most 16 pairs');}
// the warning recording: the light in each frame, a frame of the light alone, the ACC's bytes
{const files={};const fs={statSync:f=>{if(!(f in files))throw new Error('none');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},renameSync(){},unlinkSync(){}};
 const log=new RoadLog({fs,dir:'/d',clock:()=>0});
 for(let i=0;i<20;i++)log.frame({light:{at:1000+i*70,data:{id:3,arrow:i>10?1:0,dir:i>10?2:0,color:2,status:1}}},10,{acc:'00 00 00'});
 assert.strictEqual(log.frames.length,20,'the traffic light alone: its frames kept');
 log.frame({cam:{at:5000,objects:[{id:1,type:3,x:20,y:0}]},light:{at:5000,data:{id:3,arrow:0,dir:0,color:0,status:1}}},0);
 assert(log.miss(),'Save a miss');const lines=files['/d/road-alerts.log'].trim().split('\n').map(l=>JSON.parse(l));
 assert(/tl: \[id, arrow, direction, colour, status\]/.test(lines[0].keys),'the header names the fields');
 assert.deepStrictEqual(lines[1].tl,[3,0,0,2,1]);assert.strictEqual(lines[1].acc,'00 00 00');assert(lines.some(l=>l.tl&&l.tl[1]===1&&l.tl[2]===2),'the arrow written');
 const last=lines[lines.length-1];assert.deepStrictEqual(last.o,[[1,3,20,0]]);assert.deepStrictEqual(last.tl,[3,0,0,0,1]);assert.strictEqual(last.acc,undefined,'no ACC bytes: none written');}
// the worker records with the traffic light on (not only with the lane lines), the ACC's bytes beside
assert(/if \(\(roadOn \|\| lightOn\) && config\.roadLog === 'on'\) \{ roadLog\.frame\(laneLines\.helper\.last, speedKmh, \{[^}]*acc: accLive/.test(require('fs').readFileSync(root+'/worker.js','utf8')));
console.log('PASS: the camera\'s traffic light: arrow / direction now and every pair seen; written with each frame of the warning recording (the light alone too) with the ACC\'s bytes');
