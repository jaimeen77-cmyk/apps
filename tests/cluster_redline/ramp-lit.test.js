'use strict';
// (1.7.57) Ramp's shaded look: the band blue at first, then white, yellow, red; its parts measured as before; what it keeps
// is let go when Ramp is no longer drawn, and never made by another design. Argument: a built stage (dist/cluster_redline).
const assert=require('assert'),path=require('path');
let now=1e6,timers=[];const realNow=Date.now;Date.now=()=>now;
const st=global.setTimeout,ct=global.clearTimeout;global.setTimeout=(fn,ms)=>{const t={fn,at:now+ms,unref(){}};timers.push(t);return t;};global.clearTimeout=t=>{timers=timers.filter(x=>x!==t);};
const pass=ms=>{const end=now+ms;for(;;){const t=timers.filter(x=>x.at<=end).sort((a,b)=>a.at-b.at)[0];if(!t)break;timers=timers.filter(x=>x!==t);now=t.at;t.fn();}now=end;};
const stage=process.argv[2];if(!stage){console.log('ramp-lit: needs a built stage');process.exit(0);}
const js=n=>require(path.join(path.resolve(stage),'source/javascript',n));
const {Canvas}=js('kit/canvas'),DRAW=js('rl-hud-draw'),LIT=js('ramp-lit'),RL=js('redline-hud'),{settings}=js('policy');
const K=2,frame=(rpm,o)=>Object.assign({d:{rpm,gear:3,stage:'D'},mode:'M',shift:6500,redline:6500,max:8000,blink:true,cue:{from:4500,yellow:5300,red:6100,at:6600,shift:false,limiter:false},readouts:[],opts:{style:'ramp',lights:true,gear:true,rpm:true,bar:true}},o);
const draw=(rpm,o)=>{const cv=new Canvas(400*K,130*K);cv.clear([0,0,0,0]);DRAW.drawLayer(DRAW.scaled(cv,K,0,0),frame(rpm,o));return cv;};
const at=(cv,x,y)=>{const i=(Math.round(y*400/582*K)*cv.w+Math.round(x*400/582*K))*4;return [...cv.d.slice(i,i+4)];};   // (x, y in the photo's pixels)
{const c=draw(7900),low=at(c,58,104),mid=at(c,270,55),amber=at(c,395,55),red=at(c,500,55);
 assert(low[2]>low[0]+30&&low[2]>200,'slightly blue at first '+low);assert(Math.abs(mid[0]-mid[2])<40&&mid[0]>180,'white in the middle '+mid);
 assert(amber[0]>220&&amber[2]<120&&amber[1]>140,'yellow before the redline '+amber);assert(red[0]>200&&red[1]<90,'red past it '+red);
 const off=at(draw(1200),270,55);assert(off[3]>0&&off[3]<100,'glass ahead of the revs '+off);
 const cue=Object.assign(frame(0).cue,{shift:true});assert(at(draw(6700,{cue}),58,104)[0]>200&&at(draw(6700,{cue}),58,104)[2]<90,'all red at the shift point');
 assert(at(draw(6700,{cue,blink:false}),58,104)[2]>200,'and back between the flashes');}
// every part stays where the earlier drawing was: the box measured for it, and the 2.5 px its line always went past it
{const cfg=settings({hudDesign:'rl-ramp'}),s={config:cfg,rpm:7900,gear:'M8',mode:4,aux:{}};
 assert.deepStrictEqual(['alert','gauge','gear','rpm'].map(id=>{const b=RL.bounds(s,id,'hud');return [b.x,b.y,b.w,b.h];}),[[102,8,275,20],[11,28,362,72],[80,61,37,31],[37,90,121,34]],'measured as before 1.7.57');
 for(const only of ['alert','gauge','gear','rpm'])for(const rpm of [900,4000,7900]){const b=RL.bounds(s,only,'hud'),cv=draw(rpm,{only});
  for(let y=0;y<cv.h;y++)for(let x=0;x<cv.w;x++)if(cv.d[(y*cv.w+x)*4+3]>8&&(x/K<b.x-3||x/K>b.x+b.w+3||y/K<b.y-3||y/K>b.y+b.h+3))assert.fail(only+' at '+rpm+' outside its box: '+x/K+','+y/K);}}
// let go a minute after the last picture, kept while drawn
{assert(LIT.size()>0,'kept while it is drawn');for(let i=0;i<5;i++){pass(LIT.IDLE*0.6);draw(3000);}assert(LIT.size()>0,'not while it is still drawn');
 pass(LIT.IDLE*2);assert.strictEqual(LIT.size(),0,'nothing kept once it is not');assert.strictEqual(timers.length,0,'and no timer left');
 const o=frame(3000);o.opts.style='standard';const cv=new Canvas(800,260);DRAW.drawLayer(DRAW.scaled(cv,K,0,0),o);assert.strictEqual(LIT.size(),0,'another design makes none');assert.strictEqual(timers.length,0);
 const a=Buffer.from(draw(3000).d);pass(LIT.IDLE*2);assert(a.equals(Buffer.from(draw(3000).d)),'the same picture when it comes back');}
global.setTimeout=st;global.clearTimeout=ct;Date.now=realNow;console.log('ramp-lit: ok');
