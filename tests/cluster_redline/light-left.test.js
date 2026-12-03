'use strict';
// 1.4.23 (the user's drives, 2026-12-01): the camera's arrow 1 came with red + the green left arrow (standing, then moving
// off left) and with green + the left arrow; 0 with the plain green while waiting to turn left; 4 for a moment from the
// next lane's light. The HUD light shows the left arrow (the Korean four-lamp light) for arrow 1 held 0.3 s.
// Usage: node light-left.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {TrafficLight,LEFT_ARROW,HOLD_MS}=require(root+'/traffic-light'),L=require(root+'/light-draw');
assert.strictEqual(LEFT_ARROW,1);
const feed=(t,from,ms,d,step)=>{let n=from;for(;n<from+ms;n+=step||120)t.sample(n,d);return n;};
// red + the left arrow, the junction's other light in between: shown
{const t=new TrafficLight();let n=0;for(let i=0;i<20;i++){t.sample(n,{id:0,arrow:1,dir:0,color:0,status:0});n+=120;t.sample(n,{id:7,arrow:0,dir:0,color:2,status:0});n+=120;}
 assert.deepStrictEqual(t.view(n),{colour:t.colour(n),go:false,left:true},'red + left arrow: the arrow shown');
 const last=n-240;assert(t.left(last+HOLD_MS-50),'held through a moment');assert(!t.left(last+HOLD_MS+50),'then gone');}
// the plain green while waiting to turn left: no arrow
{const t=new TrafficLight();const n=feed(t,0,15000,{id:12,arrow:0,dir:0,color:2,status:0});assert.strictEqual(t.view(n).left,false);}
// arrow 4 for a moment (another lane's light): not taken; arrow 1 once only: not taken (0.3 s first)
{const t=new TrafficLight();[0,300,600].forEach(n=>t.sample(n,{id:5,arrow:4,dir:1,color:0,status:0}));assert(!t.left(700));
 t.sample(1000,{id:3,arrow:1,dir:0,color:2,status:0});assert(!t.left(1000),'one sample: not yet');t.sample(1400,{id:3,arrow:1,dir:0,color:2,status:0});assert(t.left(1400),'0.3 s: shown');}
// no light (63) carries 15s: never an arrow
{const t=new TrafficLight();feed(t,0,3000,{id:63,arrow:15,dir:15,color:15,status:15});assert(!t.left(3000));}
// the picture: four lamps with the arrow, three without; a new picture when the arrow comes
assert.notStrictEqual(L.key({colour:'red',left:true}),L.key({colour:'red'}));
const a=Buffer.from(L.drawSized({colour:'red',left:true},236,140).d),b=Buffer.from(L.drawSized({colour:'red'},236,140).d);assert(!a.equals(b));
// green pixels in the third lamp's place only with the arrow (x 61-74 of 118)
const greenAt=(v)=>{const cv=L.drawSized(v,236,140);let n=0;for(let y=20;y<70;y++)for(let x=122;x<150;x++){const i=(y*cv.w+x)*4;if(cv.d[i+1]>180&&cv.d[i]<120)n++;}return n;};
assert(greenAt({colour:'red',left:true})>40&&greenAt({colour:'red'})===0,'the arrow lamp green');
// the worker keeps the arrow with a listed light's distance and with the green light alert off
const src=require('fs').readFileSync(root+'/worker.js','utf8');assert(/left: !!\(lv && lv\.left\), m: near\.m/.test(src)&&/lv\.colour \|\| lv\.left \|\|/.test(src));
console.log('PASS: the left-turn arrow (camera arrow 1, held 0.3 s, the other lights in between) on the HUD light as a fourth lamp; not for the plain green, a moment\'s 4 or no light');
