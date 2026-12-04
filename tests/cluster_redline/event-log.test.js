'use strict';
// (1.5.36) what the app did before a restart, for the probe's last lines: drive modes, the menu covered, presses, layers,
// trims, with the rss each second after; a repeat within a second folds in; and the log file write check
const assert=require('assert'),path=require('path'),fs=require('fs'),os=require('os');
const root=process.argv[2]?path.join(path.resolve(process.argv[2]),'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const E=require(root+'/event-log');
E.reset();const t=Date.parse('2026-12-04T14:58:42Z');E.note('menu covered',t);E.note('menu covered',t+300);E.note('mode COMFORT>SPORT',t+2000);
E.step();E.step();let x=E.text();assert.strictEqual(x.length,2);assert(/^14:58:42 menu covered x2 · rss \d+ > \d+ \d+$/.test(x[0]),x[0]);assert(/^14:58:44 mode COMFORT>SPORT/.test(x[1]));
for(let i=0;i<30;i++)E.note('menu press '+i,t+5000+i*2000);assert.strictEqual(E.text().length,E.KEEP,'only the last ones kept');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ev-')),f=path.join(dir,'cluster_redline.log');assert(/write ok$/.test(E.checkFile(f)));assert(/log check/.test(fs.readFileSync(f,'utf8')));
assert(/^log file /.test(E.text()[0]),'the check line first');
E.reset();assert(/write failed/.test(E.checkFile(path.join(dir,'no','such','x.log'))));
// the hooks: a press, a covered menu, a mode change, a setting, a layer dropped / made, a trim
const src=n=>{const m=n==='main.js'&&!fs.existsSync(path.join(root,n))?'app.js':n;return fs.readFileSync(path.join(root,m),'utf8');};
assert(/event-log'\)\.note\('menu press'\)/.test(src('main.js'))&&/menu covered/.test(src('main.js'))&&/event-log'\)\.step\(\)/.test(src('main.js'))&&/pools trimmed/.test(src('main.js')));
assert(/'mode '\+/.test(src('worker.js'))&&/note\('setting '/.test(src('worker.js'))&&/EV\.text\(\)/.test(src('worker.js')));
assert(/layer dropped/.test(src('controller.js'))&&/layer made/.test(src('controller.js')));
E.reset();console.log('event-log ok');
