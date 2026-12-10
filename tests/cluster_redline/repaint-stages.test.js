'use strict';
// 1.5.100, helper 0.14.9 (the user: is the drawing optimized on the car?): a repaint by stage ('rp:' parts) and the
// drawing's hot functions' V8 status in probe.txt, only while the probe log is on.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=process.argv[2]?path.join(process.argv[2],'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const W=require(root+'/work-meter'),OW=require(root+'/opt-watch');

// the controller's stages, laps only while the probe log is on
{const c=fs.readFileSync(root+'/controller.js','utf8');
 assert(/laps\(require\('\.\/repaint-why'\)\.isOn\(\), 'rp:'\)/.test(c));
 for(const s of ['draw','compare','send','copy'])assert(c.indexOf("rp('"+s+"')")>=0,s);}

// laps with a prefix
{W.take();const on=W.laps(true,'rp:');on('draw');on('copy');const p=W.take().parts;
 assert(p.find(x=>x[0]==='rp:draw')&&p.find(x=>x[0]==='rp:copy'));assert(!p.some(x=>/^fp:/.test(x[0])));}

// the hot list and the drawing modules' count
{assert(OW.HOT.has('kit/canvas.js Canvas._blit')&&OW.HOT.has('retained-scene.js blend')&&OW.HOT.has('controller.js copyRegions'));
 const hot=function hotDraw(a){return a+1;};OW.add('retained-scene.js blend',hot);for(let i=0;i<10;i++)hot(i);
 OW.poll(1e15);const t=OW.take();
 if(t&&!t.error){assert(Array.isArray(t.hot)&&t.hot.some(x=>x[0]==='retained-scene.js blend'&&typeof x[1]==='number'),JSON.stringify(t.hot));
  assert(Array.isArray(t.drawing)&&t.drawing.length===2);}}

// probe.txt: the stages with ms each, the hot functions' state, kept out of the CPU parts
{const {MemoryLog}=require(path.join(__dirname,'../../native/redline-lead/memory'));const m=new MemoryLog();m.cgroups=false;m.kernel=false;
 for(let i=0;i<=21;i++)m.app({pid:process.pid,rss:1e8,heap:5e7,ext:1e7,opt:{fns:900,optimized:40,polls:5,top:[],hot:[['kit/canvas.js Canvas._blit',1|16|32,1,0],['fast-convex.js convex',1|64,0,0],['retained-scene.js blend',1|2|64,0,0]],drawing:[50,12]},
  work:{cpu:150,parts:[['frame',100,15],['paint',40,2],['rp:draw',30,2],['rp:compare',4,2],['rp:send',2,2],['rp:copy',1,2]]}},1e12+i*1000);
 const t=m.text(1e12+22000);
 assert(/a repaint by stage \(app 1\.5\.100.*\): draw 3\.0% \(15\.00 ms\) · compare 0\.4% \(2\.00 ms\) · send 0\.2% \(1\.00 ms\) · copy 0\.1% \(0\.50 ms\)/.test(t),t);
 assert(/12 of 50 optimized\): kit\/canvas\.js Canvas\._blit optimized \(1x optimized, 0x lost\) · fast-convex\.js convex interpreter · retained-scene\.js blend never optimized/.test(t),t);
 assert(!/ rp:/.test(t),'not among the CPU parts');}
console.log('repaint-stages ok');
