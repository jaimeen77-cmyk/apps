'use strict';
// 1.8.13 (the user: the CPU and the memory, without losing anything): a display is drawn again when what it shows changes,
// not when a readout moved less than that; the parking radar keeps its car and sectors; memory that jumps is collected at once.
const assert=require('assert'),path=require('path');
const J=path.join(path.resolve(process.argv[2]),'source/javascript')+'/',P=require(J+'policy'),H=require(J+'hud-compose'),C=require(J+'draw'),R=require(J+'redline-hud');
const pic=cv=>Buffer.from(Buffer.from(cv.d.buffer,cv.d.byteOffset,cv.d.byteLength));
const SETS=[['boost','oil'],['torque','power','coolant','outside'],['economy','batteryVoltage'],['gforce','clock']];
let kept=0,drawn=0;
for(const d of ['hud','cluster'])for(const st of R.STYLES)for(const mode of ['gauges','values'])for(const old of [true,false]){const items=SETS[(R.STYLES.indexOf(st)+(mode==='values'?1:0)+(old?2:0))%4],mod=d==='hud'?H:C;
 const cfg=P.settings({appEnabled:true,allHudOutput:'redline',allClusterOutput:'redline',[d+'Design']:'rl-'+st,[d+'RlOldHidden']:old,[d+'AuxConfig']:JSON.stringify({mode,items})});
 if(cfg[d+'Design']!=='rl-'+st)continue;
 const state=f=>({config:cfg,mode:'COMFORT',rpm:1800,gear:'D5',renderRpm:true,torqueNm:180+f*9,powerPS:60+f*3,aux:{speedNow:60,oil:95+f*3,coolant:88+f*2,outside:8+f,gforce:0.2+f*0.1,clock:'20:12',boost:0.4+f*0.05,batteryVoltage:14.1+f*0.06,economy:12+f},now:1000});
 const key=s=>d==='hud'?H.key(s):require(J+'render-state').key(s,d);let k0=null,p0=null;
 for(const f of [0,0.001,0.002,0.9]){const s=state(f),k=key(s);if(k===k0){kept++;assert(pic(mod.draw(s)).equals(p0),[d,st,mode,old,f,'the same key, another picture'].join(' '));}else{drawn++;k0=k;p0=pic(mod.draw(s));}}
 // every shown change is drawn: the values as text, on each layout that shows them
 const a=state(0),b=state(8);if(!pic(mod.draw(a)).equals(pic(mod.draw(b))))assert.notStrictEqual(key(a),key(b),[d,st,mode,old,'a change not drawn'].join(' '));}
assert(kept>drawn,'most small moves repaint nothing: '+kept+' kept, '+drawn+' drawn');
// AR navigation with text readouts: a new number is drawn, by the retained picture too; the revs and no readouts repaint nothing
{const mk=mode=>P.settings({appEnabled:true,allHudOutput:'redline',hudDesign:'rl-arnav',hudAuxConfig:JSON.stringify({mode,items:['oil','boost']})}),cfg=mk('values'),cache=H.createCache(),s=(oil,rpm,c)=>({config:c||cfg,mode:'COMFORT',rpm:rpm||1800,gear:'D5',renderRpm:true,aux:{oil,boost:0.4},now:1});
 const a=pic(H.draw(Object.assign(s(90),{renderCache:cache}))),b=pic(H.draw(Object.assign(s(95),{renderCache:cache})));assert(!a.equals(b)&&b.equals(pic(H.draw(s(95)))),'the new number');
 assert.notStrictEqual(H.key(s(90)),H.key(s(95)));assert.strictEqual(H.key(s(90)),H.key(s(90.3)));assert.strictEqual(H.key(s(90)),H.key(s(90,4000)));assert.strictEqual(H.key(s(90,0,mk('gauges'))),H.key(s(95,0,mk('gauges'))),'gauges: none are drawn there');}
// warnings by colour at the same number: cold oil at 69.6 and 70.0 both read 70
{const cfg=P.settings({appEnabled:true,allHudOutput:'redline',hudDesign:'rl-ramp',hudAuxConfig:JSON.stringify({mode:'values',items:['oil']})}),s=v=>({config:cfg,mode:'COMFORT',rpm:1800,gear:'D5',renderRpm:true,aux:{oil:v},now:1});assert.notStrictEqual(H.key(s(69.6)),H.key(s(70.1)),'the colour changes, the number does not');assert.strictEqual(H.key(s(80.1)),H.key(s(80.2)));}
// the probe log's name for a readout that changed
{const W=require(J+'repaint-why'),cfg=P.settings({appEnabled:true,allHudOutput:'redline',hudDesign:'rl-ramp',hudAuxConfig:JSON.stringify({mode:'values',items:['oil']})}),s=(v,m)=>H.key({config:cfg,mode:m||'COMFORT',rpm:1800,gear:'D5',renderRpm:true,aux:{oil:v},now:1});const w=W.why(s(80),s(90));assert(w.includes('readouts')&&!w.includes('mode'),String(w));assert(!W.why(s(80),s(80,'SPORT')).includes('clock'));}
// the parking radar: with what it kept, the same picture as drawn anew
{const D=require(J+'pdc-draw'),far=[253,253,253,253,253,253];for(const [w,h] of [[240,264],[300,330],[151,166]]){const hold={};let n=7;const rnd=()=>{n=(n*48271)%2147483647;return n/2147483647;};
  for(let i=0;i<60;i++){const near=30+Math.floor(rnd()*6)*(i%3?1:25),v={front:[253,253,near,90,80,254,253,253],rear:[253,120,60+(i>>3)*9,253,near,253,253,253],left:i%20>14?[40,253,253,253,253,70]:far,right:far,m:near,gear:'RDN'[i%3],glow:i%2===1};
   assert(pic(D.drawSized(v,w,h,hold)).equals(pic(D.drawSized(v,w,h))),'radar '+w+' '+i);}}}
// (1.8.16) the sectors' shapes worked out once: any colours after any others, the same picture; let go when it hides
{const D=require(J+'pdc-draw');let n=3;const rnd=()=>(n=n*48271%2147483647)/2147483647,pick=k=>Array.from({length:k},()=>[253,254,30,55,70,90,120,149,200][Math.floor(rnd()*9)]);
 for(const [w,h] of [[240,264],[151,166],[300,200]]){const hold={};let size=0;for(let i=0;i<60;i++){const v={front:pick(8),rear:pick(8),left:pick(6),right:pick(6),gear:'RDN'[i%3],glow:i%2===1},near=[].concat(v.front,v.rear,v.left,v.right).filter(x=>x<253);v.m=near.length?Math.min(...near):null;
   assert(pic(D.drawSized(v,w,h,hold)).equals(pic(D.drawSized(v,w,h))),'sectors '+w+' '+i);}
  size=hold.marks.size;assert(size>100&&size<500,'a bounded number of shapes: '+size);}
 const {PdcOverlay}=require(J+'pdc-overlay'),o=new PdcOverlay({image:()=>1,pixels(){},set(){},drop(){}}),c=P.settings({hudPdc:'on'});o.tick(D.SAMPLE,c);assert(o.layer.marks.size>0);o.tick(null,c);assert(!o.layer.marks&&!o.layer.body,'let go');o.tick(D.SAMPLE,c);assert(o.layer.visible);}
// memory: a jump over the line is collected at once, a slow rise waits as before
{const aw=require(J+'alloc-watch'),MB=1048576;let gcs=0;const V8={setFlagsFromString(){}},VM={runInNewContext:()=>()=>{gcs++;}};let t=1e7;
 const idle=rss=>aw.idle(t,false,V8,VM,rss*MB);idle(214);const n0=gcs;
 for(let i=0;i<20;i++){t+=2000;idle(214+i*0.1);}assert.strictEqual(gcs,n0,'2 MB in 40 s: the 60 s rule');
 t+=2000;idle(227);assert.strictEqual(gcs,n0+1,'11 MB in 2 s: at once');t+=2000;idle(240);assert.strictEqual(gcs,n0+1,'not again within 5 s');
 t+=2000;idle(241);t+=2000;idle(252);assert.strictEqual(gcs,n0+2,'still rising: again');assert(aw.jumps()>=2);
 t+=1e6;idle(150);const n1=gcs;t+=2000;idle(175);assert.strictEqual(gcs,n1,'under 200 MB: nothing to hurry for');}
console.log('quiet repaints: ok ('+kept+' kept, '+drawn+' drawn)');
