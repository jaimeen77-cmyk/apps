'use strict';
// 1.5.32 (the user: the RPM gauges move in jerks): the rpm drawn eases towards the rpm the car sent (70 ms), from where it
// was drawn when the new value came, so a gauge moves at every frame; the shift light and the checks use the rpm as sent;
// the first value, a jump of more than 3000, an engine stopped and no rpm are drawn at once.
// Usage: node rpm-ease.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Policy,settings}=require(root+'/policy');
const p=new Policy();p.rpmSample(2000,0);assert.strictEqual(p.shownRpm(0),2000,'the first value at once');
p.rpmSample(3000,100);const a=p.shownRpm(100),b=p.shownRpm(150),c=p.shownRpm(200),d=p.shownRpm(400);
assert.strictEqual(a,2000,'from where it was when the value came');assert(b>2000&&b<c&&c<d,'eases up: '+[a,b,c,d]);assert(d>=2940,'there in a few frames (30 rpm steps since 1.7.40): '+d);
p.rpmSample(7500,500);assert.strictEqual(p.shownRpm(500),7500,'a jump over 3000: at once');
p.rpmSample(800,550);p.shownRpm(560);p.rpmSample(0,570);assert.strictEqual(p.shownRpm(570),0,'the engine stopped: at once');
p.rpmSample(null,600);assert.strictEqual(p.shownRpm(600),null);
// the shift light from the rpm as sent
const q=new Policy(),cfg=settings({displayMode:'all',engineProfile:'petrol'});q.modeSample&&q.modeSample('SPORT',0);q.rpmSample(1000,0);q.shownRpm(0);q.rpmSample(3500,10);
const e=q.evaluate(10,true,cfg,true);assert(e.rpm<3500,'drawn rpm still easing: '+e.rpm);assert.strictEqual(e.engineStopped,false);
// while a gauge is on its way: drawn 30 times a second, then the usual 20
{const m=new Policy();m.rpmSample(2000,0);m.shownRpm(0);assert.strictEqual(m.rpmMoving(),false);m.rpmSample(3000,10);m.shownRpm(10);assert.strictEqual(m.rpmMoving(),true);m.shownRpm(2000);assert.strictEqual(m.rpmMoving(),false,'there');
 const w=require('fs').readFileSync(path.join(root,'worker.js'),'utf8');assert(/if \(boostRpm && controller\.policy\.rpmMoving\(\)\) fr = Math\.max\(fr, config\.rpmFrameRate \|\| MOVING_FPS\);/.test(w)&&/\['rl-arnav', 'rl-eco', 'rl-fuel', 'rl-music', 'rl-tyres', 'rl-compass'\]\.indexOf\(sc\.hudDesign\) >= 0 \|\| sc\.hudDesign !== 'own' && sc\.hudRpmGaugeHidden\)/.test(w)&&/const MOVING_FPS = 20, IDLE_FPS = 5;/.test(w));}
console.log('PASS: the rpm drawn eases between the car\'s values; the checks use the values as sent');

// (1.5.73, the user: 26 % CPU standing still) the idle rpm wandering by +-25: the rpm drawn holds (no repaint), no 30 fps
{const P=require(path.join(root,'policy')).Policy,p=new P();let t=0,ch=0,last=null,mv=0;p.rpmSample(750,0);p.shownRpm(0);
 const w=[0,12,-10,20,-25,5,-18,24,-6,15];for(let i=0;i<200;i++){t+=50;if(i%2===0)p.rpmSample(750+w[(i/2)%w.length],t);const v=p.shownRpm(t);if(v!==last)ch++;last=v;if(p.rpmMoving())mv++;}
 /* (1.7.40, the user) 30 rpm steps by default: a wandering of 25 either way draws now and then, most frames still not at 20 */assert(ch<=20,'idle: the rpm drawn mostly holds ('+ch+' changes in 200 frames)');assert(mv<=20,'idle: seldom 20 fps ('+mv+')');
 /* the 60 rpm step of Hidden settings holds it as before */{const q=new P();q.rpmStep=60;let u=0,c=0,l=null,m=0;q.rpmSample(750,0);q.shownRpm(0);for(let i=0;i<200;i++){u+=50;if(i%2===0)q.rpmSample(750+w[(i/2)%w.length],u);const v=q.shownRpm(u);if(v!==l)c++;l=v;if(q.rpmMoving())m++;}assert(c<=1&&m===0,'60 rpm steps: idle holds ('+c+', '+m+')');}
 p.rpmSample(3000,t);t+=1000;assert.strictEqual(p.shownRpm(t),3000,'a real change still reaches the value');}
// (1.5.73, the user: 28 % CPU with the engine off, only the music) the engine off, nothing shown, the settings closed: 5 frames a second
{const w=require('fs').readFileSync(path.join(root,'worker.js'),'utf8');assert(/const MOVING_FPS = 20, IDLE_FPS = 5;/.test(w)&&/if \(idleNow\) fr = Math\.min\(fr, IDLE_FPS\);/.test(w)&&/idleNow = !\(controller\.policy\.rpm > 0 && [^;]*\.requested\)\) && !previewPresence\.fresh\(\);/.test(w),'idle rate');}
