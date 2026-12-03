'use strict';
// redline-lead 0.13.2 / Cluster Redline 1.5.7 (the user): the app's memory every second with its command, kept by the helper
// every 10 s for an hour with the highest values and each restart of the app's process (closed or crashed), in probe.txt.
const assert=require('assert'),fs=require('fs'),path=require('path');
const {MemoryLog,STEP_MS,KEEP}=require('../../native/redline-lead/memory');
const proc={'/proc/meminfo':{MemAvailable:300*1024*1024},'/proc/111/status':{VmRSS:150*1024*1024},'/proc/222/status':{VmRSS:90*1024*1024}};
const m=new MemoryLog((f,k)=>proc[f]?proc[f][k]:null),MB=1048576;
let t=1e12;
for(let i=0;i<30;i++){m.app({pid:111,rss:(140+i)*MB,heap:(30+i)*MB,ext:20*MB},t);t+=1000;}
assert.strictEqual(m.samples.length,3,'one sample every '+STEP_MS+' ms');assert.strictEqual(m.samples[0].vm,150*MB);assert.strictEqual(m.samples[0].free,300*MB);
m.app({pid:222,rss:100*MB,heap:20*MB,ext:10*MB},t+20000);
assert.strictEqual(m.restarts.length,1);assert.strictEqual(m.restarts[0].before.rss,169*MB,'the last report before the restart');
const txt=m.text(t+21000);assert(/app restarts.*\n  \d\d:\d\d:\d\d pid 111 -> 222; its last report .*rss 169\.0/.test(txt),txt);assert(/highest: app rss 160\.0/.test(txt),txt);
assert(/head unit free 300\.0 MB/.test(txt));assert(/no report for/.test(m.text(t+120000)),'a silent app is said');
for(let i=0;i<KEEP+50;i++){t+=STEP_MS;m.app({pid:222,rss:MB,heap:MB,ext:MB},t);}assert.strictEqual(m.samples.length,KEEP,'an hour kept');
m.app(null,t);m.app({pid:'x'},t);   // nothing breaks
// the helper takes it from the command; probe.txt starts with it; the app sends it
const L=require('../../native/redline-lead/redline-lead');L.command(JSON.stringify({t:'cmd',mem:{pid:333,rss:5*MB,heap:MB,ext:MB}}));assert.strictEqual(L.memory.pid,333);
assert(/cmd\.mem = \{ pid: process\.pid, rss: m\.rss, heap: m\.heapUsed, ext: m\.external \}/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')));
const comp=JSON.parse(fs.readFileSync(path.join(__dirname,'../../native/redline-lead/component.json'),'utf8'));assert(comp.files.some(f=>f.path==='memory.js'),'installed');
// (1.5.10 / 0.13.5) the app's own log, read by the app (its id as installed can differ: here cluster_redline7) and sent;
// the helper lists the folder's .log files and shows what was sent (0.13.3-0.13.4 read an old cluster_redline.log)
{const os=require('os'),{appLog}=require('../../native/redline-lead/memory'),{read}=require('../../apps/cluster_redline/app-log'),d=fs.mkdtempSync(path.join(os.tmpdir(),'applog-'));
 fs.writeFileSync(path.join(d,'cluster_redline.log'),'2026-11-29T10:00:00.000Z INFO old\n');
 fs.writeFileSync(path.join(d,'cluster_redline7.log'),'2026-12-03T13:05:00.000Z INFO started\n2026-12-03T13:05:03.100Z WARN settings save: x\n2026-12-03T13:05:03.200Z FATAL uncaught: TypeError: boom\n    at draw (settings-ui.js:1:2)\n    at render (app.js:3:4)\n2026-12-03T13:29:30.000Z WARN event loop blocked 4200 ms (rss 180 MB)\n2026-12-03T13:29:31.000Z WARN signal SIGTERM (rss 180 MB): closing\n2026-12-03T13:29:31.100Z INFO exit code 143 rss=180MB\n');
 const sent=read(d,'cluster_redline7',path.join(d,'cluster_redline7.log'));   // (1.5.15) the file given: the app's run log in RAM by defaultassert.strictEqual(sent.file,'cluster_redline7.log');assert.strictEqual(sent.fatal.length,1);assert(/at draw/.test(sent.fatal[0][1]));
 assert(sent.ends.some(l=>/event loop blocked 4200/.test(l))&&sent.ends.some(l=>/signal SIGTERM/.test(l))&&sent.ends.some(l=>/exit code 143/.test(l)));assert(sent.issues.some(l=>/settings save/.test(l)));assert(sent.last.length>=6);
 const t=appLog(d,JSON.parse(JSON.stringify(sent)),Date.now());
 assert(/log files: .*cluster_redline\.log 0 KB.*cluster_redline7\.log \d+ KB/.test(t),t);assert(/file: cluster_redline7\.log/.test(t));assert(/crashes \(FATAL\): 1/.test(t)&&/FATAL uncaught: TypeError: boom\n    \s*at draw/.test(t),t);
 assert(/exit code 143/.test(t)&&/the last 25 lines:\n  2026/.test(t));assert(/no log sent by the app yet/.test(appLog(d,null)));assert(/not known yet/.test(appLog(null,null)));
 const L=require('../../native/redline-lead/redline-lead');L.command(JSON.stringify({t:'cmd',appLog:{file:'x.log',last:['a']}}));assert.strictEqual(L.memory.sentLog.file,'x.log','the helper keeps what the app sent');
 const w=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');assert(/cmd\.appLog = require\('\.\/app-log'\)\.read\(ctx\.dataDir, ctx\.spec && ctx\.spec\.id\)/.test(w),'the app sends it');
 const main=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');assert(/event loop blocked/.test(main)&&/'SIGTERM'/.test(main),'the app writes them');
 // (1.5.15) to RAM: ctx.log writes nothing (quiet()), so the run log is the app's own file in /tmp
 assert(/R\.line\('WARN', 'event loop blocked/.test(main)&&/R\.install\(/.test(main),'the app writes them to the run log');
 const R=require('../../apps/cluster_redline/run-log');assert(/^\/tmp\/redline-run-\d+\.log$/.test(R.FILE));
 if(fs.existsSync('/tmp')){const before=fs.existsSync(R.FILE)?fs.readFileSync(R.FILE,'utf8'):null;R.line('INFO','start: test');const now=read(null,null);assert(now.ends.some(l=>/start: test/.test(l)),'read back');
  if(before===null)fs.unlinkSync(R.FILE);else fs.writeFileSync(R.FILE,before);}}
// (0.13.10) the old process's last 30 reports a second apart before a restart, and the pictures held
{const {MemoryLog}=require('../../native/redline-lead/memory'),m=new MemoryLog(()=>null);let t=1e12;
 for(let i=0;i<40;i++){t+=1000;m.app({pid:7,rss:(150+i)*MB,heap:MB,ext:MB,pic:3*MB,pool:2*MB},t);}t+=1000;m.app({pid:8,rss:100*MB,heap:MB,ext:MB},t);
 assert.strictEqual(m.restarts[0].recent.length,30);const tx=m.text(t);assert(/before \S+, pid 7, rss MB a second apart from \S+ \(heap \/ buffers at the end 1\.0 \/ 1\.0\): 160 161 .* 189/.test(tx),tx);
 assert(/pictures 3\.0 \+ kept 2\.0/.test(tx),'the pictures in the samples');
 assert(/cmd\.mem\.pic = pic; cmd\.mem\.pool = pool/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')),'the app sends them');}
// (0.13.5) the app's memory cgroup (its limit, highest, out-of-memory kills): from /proc/<pid>/cgroup under a cgroup root
{const os=require('os'),{cgroupOf,MemoryLog}=require('../../native/redline-lead/memory'),root=fs.mkdtempSync(path.join(os.tmpdir(),'cg-'));
 const line=fs.readFileSync('/proc/self/cgroup','utf8').split('\n').map(l=>l.split(':')).find(p=>p.length>=3&&p[1].split(',').indexOf('memory')>=0)||fs.readFileSync('/proc/self/cgroup','utf8').split('\n').map(l=>l.split(':')).find(p=>p[0]==='0');
 if(line){const v1=line[1]!=='',d=path.join(root,v1?'memory':'',line[2]);fs.mkdirSync(d,{recursive:true});
  if(v1)fs.writeFileSync(path.join(d,'memory.stat'),'total_rss '+(235*1048576)+'\ntotal_cache '+(600*1048576)+'\ntotal_shmem '+(520*1048576)+'\ntotal_mapped_file 0\ntotal_inactive_file 0\n');else fs.writeFileSync(path.join(d,'memory.stat'),'anon '+(235*1048576)+'\nfile '+(600*1048576)+'\nshmem '+(520*1048576)+'\ninactive_file 0\n');
  if(v1){fs.writeFileSync(path.join(d,'memory.limit_in_bytes'),String(230*1048576));fs.writeFileSync(path.join(d,'memory.usage_in_bytes'),String(200*1048576));fs.writeFileSync(path.join(d,'memory.max_usage_in_bytes'),String(229*1048576));fs.writeFileSync(path.join(d,'memory.failcnt'),'12');fs.writeFileSync(path.join(d,'memory.oom_control'),'oom_kill_disable 0\nunder_oom 0\noom_kill 4\n');}
  else{fs.writeFileSync(path.join(d,'memory.max'),String(230*1048576));fs.writeFileSync(path.join(d,'memory.current'),String(200*1048576));fs.writeFileSync(path.join(d,'memory.peak'),String(229*1048576));fs.writeFileSync(path.join(d,'memory.events'),'low 0\nhigh 0\nmax 9\noom 4\noom_kill 4\n');}
  const c=cgroupOf(process.pid,root);assert.strictEqual(c.limit,230*1048576);assert.strictEqual(c.oom,4);assert.strictEqual(c.peak,229*1048576);
  const m=new MemoryLog(()=>null);m.kernel=false;m.app({pid:process.pid,rss:200*1048576,heap:1,ext:1},1e12);m.cgroup=c;const t=m.text(1e12+1000);
  assert(/memory limit \(cgroup v[12] .*\): limit 230\.0 · now 200\.0 · highest 229\.0 · out-of-memory kills 4/.test(t),t);assert(/what it holds \(memory\.stat\): processes \((rss|anon)\) 235\.0 · (file cache|files) 600\.0 · of it RAM-disk \/ shared 520\.0/.test(t),t);}}
// (0.13.6) QR log collection no longer starts the catalog-wide explore: only on the app's request
{const lead=fs.readFileSync(path.join(__dirname,'../../native/redline-lead/redline-lead.js'),'utf8');assert(/probe\.on = true; startProbeChild\(\); explore\.reset\(\); if \(exploreWanted\) startExplore\(\);/.test(lead),'explore only when asked');
 assert(!/explore:\s*true/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')),'the app does not ask for it now');}
// (0.13.7) who uses the shared cgroup: its processes with their sizes and apps
{const {cgroupOf,cgroupProcs,MemoryLog}=require('../../native/redline-lead/memory');const c=cgroupOf(process.pid);
 if(c){const ps=cgroupProcs(c);assert(ps.some(p=>p.pid===process.pid),'this process listed');assert(ps.every(p=>p.rss>0&&typeof p.app==='string'));
  const m=new MemoryLog();m.kernel=false;m.app({pid:process.pid,rss:1,heap:1,ext:1},1e12);assert(/who uses it .*\n .* MB  pid \d+ .*\n/.test(m.text(1e12+1)),'shown');}}
// (0.13.9 / 1.5.13) the heap by space and the journal line in probe.txt
{const {MemoryLog}=require('../../native/redline-lead/memory');const m=new MemoryLog(()=>null);m.kernel=false;m.app({pid:process.pid,rss:1,heap:1,ext:1,node:'v12.0.0',spaces:[['new',1048576,4194304],['old',30*1048576,40*1048576]]},1e12);m.journal=['2026-12-03T16:05:29 oapcontroller[1]: killing cluster_redline: rss limit'];
 const t=m.text(1e12+1);assert(/JS heap by space \(Node v12\.0\.0; used \/ reserved MB\): new 1\.0\/4\.0 · old 30\.0\/40\.0/.test(t),t);assert(/system journal about this app .*\n  2026-12-03T16:05:29 oapcontroller\[1\]: killing cluster_redline/.test(t),t);
 assert(/cmd\.mem\.spaces = require\('v8'\)\.getHeapSpaceStatistics\(\)/.test(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8')));}
console.log('PASS: memory log: the app reports, the helper keeps 10 s samples for an hour, the highest values, the app restarts with its last report; probe.txt shows them');
