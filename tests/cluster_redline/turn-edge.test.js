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
// the flash applied by a timer of its own at each edge: only the overlay layers' opacity, not a whole frame; the turn
// signal is always on its own overlay layers (never painted into the HUD picture)
const w=fs.readFileSync(path.join(root,'worker.js'),'utf8');assert(/turnSignal\.nextIn\(mono\(\), turnEdgeArgs\.config\.hudTurnStyle === 'chevron3'\)/.test(w)&&/turnOverlay\.tick\(now, turnEdgeArgs\.config, turnSignal\.read\(now\), turnEdgeArgs\.preview\)/.test(w)&&/armTurnEdge\(\); \}/.test(w),'an edge timer of its own');
assert(/turnInLayer=false;/.test(fs.readFileSync(path.join(root,'outputs.js'),'utf8')),'always the overlay layers');
// the overlay: a flash is an opacity change only (no pixels again)
{const {TurnOverlay}=require(root+'/turn-overlay'),{settings}=require(root+'/policy'),ev=[];let n=0;const client={image:()=>++n,pixels:(r)=>ev.push(['pixels',r]),set:(r,o)=>ev.push(['set',r,o]),drop:()=>{}};
 const o=new TurnOverlay(client),cfg=settings({hudTurnSignals:'on'});o.tick(0,cfg,{indicator:'left',lit:true,step:1});const px=ev.filter(e=>e[0]==='pixels').length;
 o.tick(340,cfg,{indicator:'left',lit:false,step:2});o.tick(640,cfg,{indicator:'left',lit:true,step:1});
 assert.strictEqual(ev.filter(e=>e[0]==='pixels').length,px,'no pixels again for a flash');assert(ev.some(e=>e[0]==='set'&&e[2].opacity===0)&&ev.filter(e=>e[0]==='set'&&e[2].opacity===1).length>=2,'opacity flips');}
console.log('PASS: the turn signal on its own layers, flipped at its own on / off by a timer of its own');
