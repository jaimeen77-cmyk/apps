'use strict';
// 1.5.97, helper 0.14.8 (the user, probe-8): the song's time only in the Music layout's key, 20 frames a second while the
// rpm moves, and the frame's CPU by part (B-0: work-meter laps, 'fp:' parts) in probe.txt.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=process.argv[2]?path.join(process.argv[2],'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const RS=require(root+'/render-state'),{settings}=require(root+'/policy'),W=require(root+'/work-meter');

// the song's time repaints only the Music layout
{const song=(pos)=>({title:'a',artist:'b',source:'s',playing:true,time:{pos,dur:200000}});
 const st=(design,pos)=>({config:settings({hudDesign:design}),rpm:2000,gear:'D3',renderRpm:true,mode:'SPORT',aux:{music:song(pos)}});
 for(const d of ['rl-eco','rl-fuel','rl-compass','rl-arnav'])assert.strictEqual(RS.key(st(d,1000),'hud'),RS.key(st(d,2000),'hud'),d+': the song time not in the key');
 assert.notStrictEqual(RS.key(st('rl-music',1000),'hud'),RS.key(st('rl-music',2000),'hud'),'the Music layout follows the song');}

// 20 frames a second while the rpm moves
{const w=fs.readFileSync(root+'/worker.js','utf8');assert(/const MOVING_FPS = 20, IDLE_FPS = 5;/.test(w));
 // the frame's laps, only while the probe log is on
 assert(/fp = WM_\(\)\.laps\(RW_\(\)\.isOn\(\)\)/.test(w)&&/WM_ = \(\) => wm_ \|\| \(wm_ = require\('\.\/work-meter'\)\), RW_ = \(\) => rw_ \|\| \(rw_ = require\('\.\/repaint-why'\)\)/.test(w));   // (1.5.105) looked up once
 const n=(w.match(/^            fp\('[a-z]+'\);$/mg)||[]).length;assert(n>=10,'laps '+n);}

// work-meter laps
{W.take();const off=W.laps(false);off('x');assert(!W.take().parts.some(p=>/^fp:/.test(p[0])),'off: nothing');
 const on=W.laps(true);on('a');on('b');on('a');const p=W.take().parts;
 assert.strictEqual(p.find(x=>x[0]==='fp:a')[2],2);assert.strictEqual(p.find(x=>x[0]==='fp:b')[2],1);}

// probe.txt (helper 0.14.8): each sample's five most, all of them over the minute, kept out of the CPU parts
{const {MemoryLog}=require(path.join(__dirname,'../../native/redline-lead/memory'));const m=new MemoryLog();m.cgroups=false;m.kernel=false;
 for(let i=0;i<=21;i++)m.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',100,15],['paint',10,2],['fp:lanes',40,15],['fp:screens',30,15],['fp:aux',5,15]]}},1e12+i*1000);
 const t=m.text(1e12+22000);
 assert(/frame by part: lanes 4% screens 3% aux 0\.5%/.test(t),t);
 assert(/the frame by part \(app 1\.5\.97.*\): lanes 4\.0% \(2\.67 ms\) · screens 3\.0% \(2\.00 ms\) · aux 0\.5% \(0\.33 ms\)/.test(t),t);
 assert(!/by part \(\d+ s.*fp:/.test(t)&&!/ fp:/.test(t),'not among the CPU parts');}
console.log('frame-parts ok');
