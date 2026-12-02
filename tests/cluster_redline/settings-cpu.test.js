'use strict';
// 1.4.44 (the user: check the CPU after many updates): settings already normalised are not copied or checked again
// each frame (five times a frame: ~1 ms on the host); a change is still normalised.
const assert=require('assert');
const {settings}=require('../../apps/cluster_redline/policy');
const c=settings({});assert.strictEqual(settings(c),c,'a result is used as it is');
const o=Object.assign({},c,{displayMode:'all',displayTarget:'hud',hudExclusive:true});const s=settings(o);
assert.strictEqual(s,o,'a copy with the outputs\' own values is taken as it is');assert.strictEqual(s.displayMode,'all');assert.strictEqual(settings(s),s);
const bad=Object.assign({},c,{hudHeadway:'nonsense'});const n=settings(bad);assert.notStrictEqual(n,bad,'any other change is normalised');assert.strictEqual(n.hudHeadway,c.hudHeadway);
const keys=Object.keys(c).length;assert(keys>400,'many settings: '+keys);
let t=process.hrtime();for(let i=0;i<2000;i++)settings(c);t=process.hrtime(t);assert(t[0]*1e3+t[1]/1e6<200,'cheap: '+(t[0]*1e3+t[1]/1e6).toFixed(1)+' ms for 2000');
console.log('settings cpu ok');
