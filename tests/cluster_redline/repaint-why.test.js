'use strict';
// 1.5.96, helper 0.14.7 (the user: the CPU while driving is what to fix): each repaint counted by what in the frame
// changed (repaint-why.js), while the probe log is on, and shown in probe.txt.
const assert=require('assert'),path=require('path');
const root=process.argv[2]?path.join(process.argv[2],'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const RW=require(root+'/repaint-why'),RS=require(root+'/render-state'),{settings}=require(root+'/policy');
const W=require(root+'/work-meter');

// what changed, from render-state's keys
const st=(o)=>Object.assign({config:settings({hudDesign:'rl-arnav'}),rpm:2000,gear:'D3',renderRpm:true,mode:'SPORT',aux:{}},o);
{const cfg=settings({}),a=RS.key(st({config:cfg,rpm:2000}),'hud'),b=RS.key(st({config:cfg,rpm:2500}),'hud');
 const w=RW.why(a,b);assert(w.length>=1&&w.every(x=>typeof x==='string'),JSON.stringify(w));assert(!w.includes('other'),'the key is read: '+JSON.stringify(w));
 assert.deepStrictEqual(RW.why(null,b),['first']);assert.deepStrictEqual(RW.why(b,b),['same key']);
 const c=RS.key(st({config:settings({hudNavColor:'red',navColor:'red'}),rpm:2000}),'hud');assert(RW.why(a,c).length>=1);}
// the Redline layout's values by name
{const x=JSON.stringify([{a:1},['redline',JSON.stringify(['m',false,{rpm:2000,gear:'3',stage:'D'},0,6500,7000,{},true,[],'S',null,null,40,'c',null,null,null,null,null])]]);
 const y=JSON.stringify([{a:1},['redline',JSON.stringify(['m',false,{rpm:2100,gear:'3',stage:'D'},0,6500,7000,{},true,[],'S',null,null,41,'c',null,null,null,null,null])]]);
 assert.deepStrictEqual(RW.why(x,y),['rpm','speed']);
 const z=JSON.stringify([{a:2},['redline',JSON.stringify(['m',false,{rpm:2000,gear:'3',stage:'D'},0,6500,7000,{},true,[],'S',null,null,40,'c',null,null,null,{pedal:3,kml:10},null])],['ar','k']]);
 assert.deepStrictEqual(RW.why(x,z),['settings','eco','ar shown']);
 const e1=JSON.stringify([['redline',JSON.stringify(['m',false,{},0,0,0,{},true,[],'S',null,null,40,'c',null,null,null,{pedal:3,kml:10},{title:'a',time:{pos:1000}}])]]),
  e2=JSON.stringify([['redline',JSON.stringify(['m',false,{},0,0,0,{},true,[],'S',null,null,40,'c',null,null,null,{pedal:4,kml:10},{title:'a',time:{pos:2000}}])]]);
 assert.deepStrictEqual(RW.why(e1,e2),['eco.pedal','music.time']);
 assert.deepStrictEqual(RW.why(JSON.stringify([['Direction',1]]),JSON.stringify([['Direction',2],['Text',1]])),['Direction','Text shown']);
 assert.deepStrictEqual(RW.why('a|b','a|c'),['other'],'another painter\'s key');
 // (1.5.100) the settings as a token
 assert.deepStrictEqual(RW.why(JSON.stringify(['\u0000cfg1',['ar',1]]),JSON.stringify(['\u0000cfg2',['ar',1]])),['settings']);}
// counted only while on, as work-meter 'why:' parts with no time
{W.take();RW.setOn(false);RW.note('hud','["x"]','["y"]');assert(!W.take().parts.some(p=>/^why:/.test(p[0])),'off: nothing');
 RW.setOn(true);RW.note('hud',null,'[]');RW.note('hud',null,'[]');const p=W.take().parts.find(p=>p[0]==='why:hud first');assert(p&&p[1]===0&&p[2]===2,JSON.stringify(p));RW.setOn(false);}
// the controller counts its repaints with it
{const src=require('fs').readFileSync(root+'/controller.js','utf8');assert(/RW\.note\(hud \? 'hud' : 'cluster', this\.paintKey, paintKey\)/.test(src));}

// probe.txt (helper 0.14.7): in each sample and over the minute, kept out of the CPU parts
{const {MemoryLog}=require(path.join(__dirname,'../../native/redline-lead/memory'));const m=new MemoryLog();m.cgroups=false;m.kernel=false;
 for(let i=0;i<=10;i++)m.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',30,20],['paint',10,8],['why:hud rpm',0,6],['why:hud speed',0,1],['why:cluster first',0,1]]}},1e12+i*1000);
 for(let i=11;i<=21;i++)m.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,work:{cpu:150,parts:[['frame',30,20],['why:hud rpm',0,6]]}},1e12+i*1000);
 const t=m.text(1e12+22000);
 assert(/repainted for: hud rpm 6\/s/.test(t),t);
 assert(/what made the displays repaint \(app 1\.5\.96.*\): hud rpm 6\/s · hud speed 0\.\d\/s/.test(t),t);
 assert(!/frame \d+% .*why:/.test(t)&&!/by part .*why:/.test(t),'not among the CPU parts');}
console.log('repaint-why ok');
