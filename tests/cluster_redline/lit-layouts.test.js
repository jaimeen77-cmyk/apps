'use strict';
// (1.7.60) The eight layouts of rl-hud-new.js and Arc in the shaded look (lit.js): the letters as large as the M shift lights'
// on the HUD (the user), every part inside the box measured for it (a tile cuts off the rest), nothing kept once they are not
// drawn, the tyres' values shown at once, the nixie figures still there. Argument: a built stage (dist/cluster_redline).
const assert=require('assert'),path=require('path');
let now=1e6,timers=[];const realNow=Date.now;Date.now=()=>now;
const st=global.setTimeout,ct=global.clearTimeout;global.setTimeout=(fn,ms)=>{const t={fn,at:now+ms,unref(){}};timers.push(t);return t;};global.clearTimeout=t=>{timers=timers.filter(x=>x!==t);};
const pass=ms=>{const end=now+ms;for(;;){const t=timers.filter(x=>x.at<=end).sort((a,b)=>a.at-b.at)[0];if(!t)break;timers=timers.filter(x=>x!==t);now=t.at;t.fn();}now=end;};
const stage=process.argv[2];if(!stage){console.log('lit-layouts: needs a built stage');process.exit(0);}
const js=n=>require(path.join(path.resolve(stage),'source/javascript',n));
const {Canvas}=js('kit/canvas'),DRAW=js('rl-hud-draw'),LIT=js('lit'),RL=js('redline-hud'),{settings}=js('policy'),{placement}=js('layout'),face=js('hud-draw');
const NEW=['logger','needle','rings','sporthud','tyres','gg','eco','fuel'],ALL=NEW.concat('arc'),FINE=['standard','digital','dial','ribbon','hexagon','classic','compass'];   // (1.7.84) FINE: rl-hud-fine.js, the HUD's only
const AUX={mode:'values',items:['oil','torque','boost','outside']},cfgOf=(s,o)=>settings(Object.assign({hudDesign:'rl-'+s,clusterDesign:'rl-'+s,redlineRpm:6000,maxRpm:7000,hudAuxConfig:AUX,clusterAuxConfig:AUX},o));
const stateOf=(cfg,o)=>Object.assign({config:cfg,rpm:4650,gear:'S4',mode:'SPORT',shift:false,flash:false,torqueNm:380,powerPS:250,now,aux:{oil:96,outside:-12,boost:0.82,gLat:0.5,gLong:-0.4,gforce:0.64,speedNow:87,tyreTemp:{FL:8,FR:41,RL:83},tyrePressure:{FL:2.3,FR:2.4,RL:2.4},eco:{pedal:42,kml:13.8,avg:11.6}}},o);
// the letters on the HUD, in its pixels: M shift lights' name and value there, and the eight's at least 0.95 of them
{const sizes=s=>{const cfg=cfgOf(s),v=stateOf(cfg),f=placement(cfg,'hud',face),r=RL.rect(cfg,f,'hud'),out={},t0=Canvas.prototype.text;LIT.release();let id;
  Canvas.prototype.text=function(t,x,y,size){(out[id]=out[id]||[]).push(size);return t0.apply(this,arguments);};
  try{RL.placed(v,r,'hud',f).forEach(e=>{id=e.id;RL.partPainter(v,e.id,e.b,e.r,'hud').draw(v);});}finally{Canvas.prototype.text=t0;}return out;};
 const m=sizes('shift').read,name=Math.min.apply(null,m),value=Math.max.apply(null,m);assert(name>15&&value>28,'M shift lights: '+name+', '+value);
 NEW.filter(s=>s!=='gg').forEach(s=>{const o=sizes(s),reads=Object.keys(o).filter(k=>/^read/.test(k));assert(reads.length,s);
  reads.forEach(k=>assert(Math.max.apply(null,o[k])>=value*0.94,s+' '+k+': value '+Math.max.apply(null,o[k]).toFixed(1)+' of '+value.toFixed(1)));
  assert(Math.max.apply(null,[].concat.apply([],reads.map(k=>o[k].filter(z=>z<value*0.8))))>=name*0.94,s+': names');
  Object.keys(o).forEach(k=>{const z=Math.min.apply(null,o[k]);assert(z>=10,s+' '+k+': nothing tiny, '+z.toFixed(1));});});}
// each part inside its own box, whatever it shows
const K=2,odd=[{rpm:0,gear:'P',mode:'COMFORT'},{rpm:900},{rpm:4650},{rpm:6300,shift:true,flash:true,gear:'M7'},{rpm:7000,shift:true,flash:true},{rpm:6980,shift:true,flash:false}];
for(const d of ['hud','cluster'])for(const s of ALL.concat(d==='hud'?FINE:'sportdial').filter(x=>RL.stylesFor(d).includes(x)))for(const mode of FINE.includes(s)||s==='sportdial'?['values','gauges']:['values'])for(const aux of [{pedal:42,kml:13.8,avg:11.6},{pedal:100,recup:true,cut:true,kml:99.9,avg:58}])for(const o of odd){
 const cfg=cfgOf(s,{hudAuxConfig:Object.assign({},AUX,{mode}),clusterAuxConfig:Object.assign({},AUX,{mode})}),v=stateOf(cfg,o);v.aux=Object.assign({},v.aux,{heading:{deg:aux.recup?305:315},eco:aux,gLat:aux.recup?-1.4:1.3,gLong:aux.recup?1.4:-0.9});
 RL.elements(cfg,d).forEach(e=>{const b=RL.bounds(v,e.id,d),f=RL.frame(v,0,d);f.only=e.id;const cv=new Canvas(440*K,200*K);cv.clear([0,0,0,0]);DRAW.drawLayer(DRAW.scaled(cv,K,20*K,20*K),f);
  let out=0,where='';for(let y=0;y<cv.h;y++)for(let x=0;x<cv.w;x++)if(cv.d[(y*cv.w+x)*4+3]>40){const X=x/K-20,Y=y/K-20;if(X<b.x-1||X>b.x+b.w+1||Y<b.y-1||Y>b.y+b.h+1){out++;where=X+','+Y;}}
  assert(out<=2,[d,s,e.id,JSON.stringify(o)].join(' ')+': '+out+' pixels outside its box, last '+where+' '+JSON.stringify(b));});}
// (1.7.85) Sport dial (sport-dial.js): its face and rim follow the revs and the drive mode, go dark between two flashes, its marks stay clear
{const cfg=cfgOf('sportdial'),at=(o,id,sel)=>{const v=stateOf(cfg,o),f=RL.frame(v,0,'cluster');f.only=id;f.sel=sel;const c=new Canvas(1088,480);c.clear([0,0,0,0]);DRAW.drawLayer(DRAW.scaled(c,2.72,0,0),f);return (deg,r)=>{const i=(Math.round(240-r*Math.cos(deg*Math.PI/180))*1088+Math.round(544+r*Math.sin(deg*Math.PI/180)))*4;return Array.from(c.d.slice(i,i+4));};};
 const half={rpm:3500},a=at(half,'alert');assert(a(-60,188)[3]>200,'lit up to the revs');assert.strictEqual(a(60,188)[3],0,'and no further');assert.strictEqual(at({rpm:0},'alert')(-100,188)[3],0,'engine off: nothing lit');
 const g=at(half,'gauge','live');assert(g(-60,178)[3]>90&&g(60,178)[3]===0,'the face too');assert(at({rpm:6400,shift:true,flash:true},'alert')(120,188)[3]>200,'all of it at the change point');assert.strictEqual(at({rpm:6400,shift:true,flash:false},'alert')(-60,188)[3],0,'dark between two flashes');
 const face=m=>at({mode:m},'gauge','face')(6,166),red=face('SPORT'),blue=face('COMFORT');assert(red[0]>red[2]*3&&blue[2]>blue[0]*3,'the drive mode colours the face: '+red+' / '+blue);
 assert.notStrictEqual(RL.keys(stateOf(cfg,{rpm:3000}),'cluster')('gauge'),RL.keys(stateOf(cfg,half),'cluster')('gauge'));assert.strictEqual(RL.keys(stateOf(cfg,{rpm:3000}),'cluster')('gear'),RL.keys(stateOf(cfg,half),'cluster')('gear'),'the gear waits for the gear');LIT.release();timers=[];}
// Arc stays where it was: the boxes the flat drawing of 1.7.59 had
{const cfg=cfgOf('arc');assert.deepStrictEqual(['alert','gauge','gear'].map(id=>{const b=RL.bounds(stateOf(cfg),id,'hud');return [b.x,b.y,b.w,b.h];}),[[34,2,331,57],[38,24,323,61],[183,70,33,73]],'measured as before 1.7.60');}
// a tyre's new value is drawn at once, a change nobody sees is not
{const cfg=cfgOf('tyres'),k=(t,p)=>{const v=stateOf(cfg);v.aux=Object.assign({},v.aux,{tyreTemp:{FL:t},tyrePressure:{FL:p}});return [RL.keys(v,'hud')('car'),RL.key(v,'hud')];};
 assert.notStrictEqual(k(20,2.3)[0],k(21,2.3)[0]);assert.notStrictEqual(k(20,2.3)[1],k(20,2.4)[1]);assert.deepStrictEqual(k(20,2.3),k(20.2,2.301));}
// nixie figures on the white gear and rpm, as on the other layouts
{const N=js('nixie'),d0=N.draw,seen=[];N.draw=function(cv,t){seen.push(t);return d0.apply(this,arguments);};try{NEW.forEach(s=>{seen.length=0;const cfg=cfgOf(s,{hudRlNixieHidden:false}),v=stateOf(cfg),f=placement(cfg,'hud',face);RL.placed(v,RL.rect(cfg,f,'hud'),'hud',f).forEach(e=>RL.partPainter(v,e.id,e.b,e.r,'hud').draw(v));assert(seen.includes('4'),s+': the gear, '+seen);});}finally{N.draw=d0;}}
// let go a minute after the last picture, kept while drawn, the same when it comes back
{const cfg=cfgOf('rings'),v=stateOf(cfg),draw=()=>RL.drawSized(v,800,352);const a=Buffer.from(draw().d);assert(LIT.size()>0);for(let i=0;i<5;i++){pass(LIT.IDLE*0.6);draw();}assert(LIT.size()>0,'kept while drawn');
 pass(LIT.IDLE*2);assert.strictEqual(LIT.size(),0,'let go');assert.strictEqual(timers.length,0,'and no timer left');assert(a.equals(Buffer.from(draw().d)),'the same picture');pass(LIT.IDLE*2);
 RL.drawSized(stateOf(cfgOf('music')),800,260);assert.strictEqual(LIT.size(),0,'another design makes none');assert.strictEqual(timers.length,0);}
global.setTimeout=st;global.clearTimeout=ct;Date.now=realNow;console.log('lit-layouts: ok');
