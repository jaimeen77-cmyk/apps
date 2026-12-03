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
// (0.13.3) the app's own log: its crashes in full, the last errors / warnings
{const os=require('os'),{appLog}=require('../../native/redline-lead/memory'),d=fs.mkdtempSync(path.join(os.tmpdir(),'applog-'));
 fs.writeFileSync(path.join(d,'cluster_redline.log'),'2026-12-03T13:05:00.000Z INFO started\n2026-12-03T13:05:03.100Z WARN settings save: x\n2026-12-03T13:05:03.200Z FATAL uncaught: TypeError: boom\n    at draw (settings-ui.js:1:2)\n    at render (app.js:3:4)\n2026-12-03T13:05:14.000Z INFO started\n');
 const t=appLog(d);assert(/crashes \(FATAL\): 1/.test(t)&&/FATAL uncaught: TypeError: boom\n    \s*at draw \(settings-ui\.js:1:2\)\n    \s*at render/.test(t),t);assert(/WARN settings save: x/.test(t));
 assert(/not known yet/.test(appLog(null)));
 // (0.13.4) the files found, how the app ended, blocked moments, signals, the last lines (the user's restarts had no error)
 fs.appendFileSync(path.join(d,'cluster_redline.log'),'2026-12-03T13:29:30.000Z WARN event loop blocked 4200 ms (rss 180 MB)\n2026-12-03T13:29:31.000Z WARN signal SIGTERM (rss 180 MB): closing\n2026-12-03T13:29:31.100Z INFO exit code 143 rss=180MB\n');
 const u=appLog(d);assert(/files: cluster_redline\.log \d+ KB/.test(u),u);assert(/event loop blocked 4200 ms/.test(u)&&/signal SIGTERM/.test(u)&&/exit code 143/.test(u));assert(/the last 25 lines:/.test(u));
 assert(/files: none found/.test(appLog(fs.mkdtempSync(path.join(os.tmpdir(),'applog-')))),'no log: said');
 const main=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8');assert(/event loop blocked/.test(main)&&/'SIGTERM'/.test(main),'the app writes them');}
console.log('PASS: memory log: the app reports, the helper keeps 10 s samples for an hour, the highest values, the app restarts with its last report; probe.txt shows them');
