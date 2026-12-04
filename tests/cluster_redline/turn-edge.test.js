'use strict';
// 1.5.32 (the user: the HUD turn signal stutters): the background app drew the flash on its own 50 ms beat, so each on /
// off came up to 50 ms late and unevenly; the next frame is now moved up to the flash's next edge (and the <<< >>> steps).
// Usage: node turn-edge.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),fs=require('fs'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {TurnSignal}=require(root+'/turn-signal');
const s=new TurnSignal();assert.strictEqual(s.nextIn(0),null,'off: no edge');
s.sample({controlIndicateDirection:'DAUER_BLINKEN_LINKS_EIN'},1000);   // the flash started 40 ms before (960)
for(let now=1000;now<4000;now+=7){const e=s.nextIn(now);assert(e>0&&e<=638,'an edge within a cycle: '+e);
 const a=s.read(now).lit,b=s.read(now+e-1).lit,c=s.read(now+e+1).lit;assert.strictEqual(a,b,'no change before the edge at '+now);assert.notStrictEqual(b,c,'a change just after it at '+now);}
{const e=s.nextIn(1000,true);assert(e<s.nextIn(1000),'the <<< >>> steps: an earlier edge');}
s.sample({controlIndicateDirection:'BLINKEN_AUS'},5000);assert.strictEqual(s.nextIn(5000),null);
const w=fs.readFileSync(path.join(root,'worker.js'),'utf8');assert(/turnSignal\.nextIn\(mono\(\), config\.hudTurnStyle === 'chevron3'\)/.test(w)&&/if \(e !== null && e \+ 2 < wait\) wait = Math\.max\(1, e \+ 2\);/.test(w),'the next frame moved up to the edge');
console.log('PASS: the turn signal drawn at its own on / off, not on the 50 ms beat');
