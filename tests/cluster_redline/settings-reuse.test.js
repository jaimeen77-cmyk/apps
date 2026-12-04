'use strict';
// 1.4.0 (CPU check, 2026-11-29): normalised settings are reused. The outputs' hudExclusive (1.3.98) made the controller
// normalise the whole settings again twice per display every frame; the worker normalised them every frame.
const assert=require('assert'),fs=require('fs'),path=require('path'),{settings,unchanged}=require('../../apps/cluster_redline/policy');
const cfg=settings({appEnabled:true,hudDesign:'rl-arc'});
for(const ex of [true,false]){const copy=Object.assign({},cfg,{displayMode:'all',displayTarget:'hud',hudExclusive:ex});
 assert(unchanged(copy),'hudExclusive '+ex+' keeps the normalised copy');const out=settings(copy);assert.strictEqual(out.hudExclusive,ex,'and is passed on');assert.strictEqual(out.hudDesign,'rl-arc');}
assert(!unchanged(Object.assign({},cfg,{hudExclusive:'yes'})),'an odd value is normalised');
assert(!unchanged(Object.assign({},cfg,{hudDesign:'rl-ramp'})),'a real change is normalised');
assert(!unchanged(Object.assign({},cfg,{somethingNew:1})),'an unknown key is normalised');
// the worker reads the settings every frame but normalises them only on a change
const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
assert(/if \(!same\) \{[^\n]*\n\s*config = settings\(raw\); lastRaw = raw; \}/.test(src),'the worker normalises only on a change');
console.log('PASS: settings reused: hudExclusive no longer forces a full normalisation; the worker normalises only on a change');
