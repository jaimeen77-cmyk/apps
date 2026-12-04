'use strict';
// 1.5.31 (probe-14: screenOk 12 % of the app's CPU, 1.5.30 having copied every screen's layout at each call): the drive-mode
// setup is built once per text (and the older output rows) and shared; modeSave changes its own copy; auxConfig reads a
// text once and gives a copy each time.
// Usage: node mode-cache.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const D=require(root+'/display-config');
const lay={};for(let i=0;i<200;i++)lay['hudX'+i+'OffsetX']=i;
const cfg={hudModeSetup:JSON.stringify({sport:{out:'redline',screen:{design:'own',layout:lay}},comfort:{out:'bc'}})};
const a=D.modeSetup(cfg,'hud');assert.strictEqual(D.modeSetup(cfg,'hud'),a,'built once, shared');assert.strictEqual(a.sport.out,'redline');assert.strictEqual(a.comfort.out,'bc');
assert.strictEqual(D.modeEntry(cfg,'hud','SPORT_PLUS').screen.layout.hudX5OffsetX,5);
// a new text, or another older row, builds it again
const b=D.modeSetup({hudModeSetup:JSON.stringify({sport:{out:'stock'}})},'hud');assert.notStrictEqual(b,a);assert.strictEqual(b.sport.out,'stock');
assert.strictEqual(D.modeSetup({},'hud').sport.out,'stock');assert.strictEqual(D.modeSetup({allHudOutput:'redline'},'hud').comfort.out,'redline','the older rows count');
// a copy to change
const c=D.modeSetupCopy(cfg,'hud');c.sport.out='bc';c.sport.screen.layout.hudX5OffsetX=99;assert.strictEqual(D.modeSetup(cfg,'hud').sport.out,'redline');assert.strictEqual(D.modeSetup(cfg,'hud').sport.screen.layout.hudX5OffsetX,5);
// fast: 40000 lookups well under a second (1.5.30: ~3 s on a PC)
let t=process.hrtime();for(let i=0;i<20000;i++){D.modeEntry(cfg,'hud','SPORT');D.modeEntry(cfg,'hud','COMFORT');}t=process.hrtime(t);assert(t[0]*1e3+t[1]/1e6<1000,'40000 lookups: '+(t[0]*1e3+t[1]/1e6).toFixed(0)+' ms');
// auxConfig: the same answer, a copy each time
const s='{"mode":"values","items":["oil","boost"]}',x=D.auxConfig(s);x.items.push('gear');assert.deepStrictEqual(D.auxConfig(s),{mode:'values',items:['oil','boost']});
assert.deepStrictEqual(D.auxConfig('nonsense'),{mode:'gauges',items:['boost','torque']});
console.log('PASS: the drive-mode setup built once per text and shared (a copy to change); auxConfig read once');
