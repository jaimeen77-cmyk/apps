'use strict';
// 1.5.98 (probe-9): the settings read only when one changed (B-1), and the live km/L at most twice a second.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=process.argv[2]?path.join(process.argv[2],'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const w=fs.readFileSync(root+'/worker.js','utf8');
// B-1: onChange marks them, read then and every 2 s; demand and the faces only for a new config or drive mode
assert(/ctx\.settings\.onChange\(\(\) => \{ settingsDirty = true; \}\)/.test(w),'onChange');
assert(/if \(!settingsHeard \|\| settingsDirty \|\| at - settingsReadAt >= 2000\)/.test(w),'read when changed');
assert(/if\(!derived\|\|derived\.config!==config\|\|derived\.mode!==modeNow\|\|derived\.eDrive!==eDrive\|\|derived\.noMode!==controller\.policy\.modeMissing\)/.test(w),'derived once');
assert(/collection=Object\.assign\(\{\},derived\.demand,\{fields:new Set\(derived\.demand\.fields\)\}\)/.test(w),'a copy each frame');
assert(!/collection=demand\(config,controller\.policy\.mode\)/.test(w),'not each frame');
// (c) km/L
const EG=require(root+'/economy-gauge');assert.strictEqual(EG.KML_EVERY_MS,500);
assert(/at - kmlHold\.at < EG\.KML_EVERY_MS\) eco\.kml = kmlHold\.v/.test(w));
// the hold, as worker.js runs it
{let kmlHold=null;const step=(kml,at)=>{const eco={kml};const k=typeof eco.kml==='number'?Math.round(eco.kml*10)/10:null;
  if(k!==null&&kmlHold&&kmlHold.k!==null&&k!==kmlHold.k&&at-kmlHold.at<EG.KML_EVERY_MS)eco.kml=kmlHold.v;
  else if(!kmlHold||k!==kmlHold.k)kmlHold={k,v:eco.kml,at};return eco.kml;};
 const src=w.slice(w.indexOf('if (eco) { const k'),w.indexOf('} else kmlHold = null;'));
 assert(/const k = typeof eco\.kml === 'number' \? Math\.round\(eco\.kml \* 10\) \/ 10 : null;/.test(src));
 assert.strictEqual(step(12.3,0),12.3);assert.strictEqual(step(12.8,100),12.3);assert.strictEqual(step(13.1,400),12.3);
 assert.strictEqual(step(13.1,520),13.1);assert.strictEqual(step(null,560),null);assert.strictEqual(step(9.9,580),9.9);}
console.log('settings-once ok');
