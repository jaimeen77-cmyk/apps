'use strict';
// 1.4.18 (the user: a compass only, style B "북동 47°"): the heading from the helper's position, kept standing still,
// lost with no position; its part in HUD features, off by default; its picture drawn when the build is given.
const assert=require('assert'),path=require('path');
const {Compass,point,NAMES,LOST_MS}=require('../../apps/cluster_redline/compass'),D=require('../../apps/cluster_redline/display-config');
assert.deepStrictEqual([0,44,46,90,180,270,337,359].map(point),[0,1,1,2,4,6,7,0]);
assert.strictEqual(NAMES.ko[point(47)],'북동');
const dl=m=>m/110540,lat=37.5,lon=127.0,dx=m=>m/(111320*Math.cos(lat*Math.PI/180));
{const c=new Compass();assert.strictEqual(c.view(0).h,null,'nothing yet');
 c.position({lat,lon,at:1},0);c.position({lat:lat+dl(5),lon,at:2},1000);assert.strictEqual(c.view(1000).h,null,'5 m is not enough');
 c.position({lat:lat+dl(20),lon,at:3},2000);assert.strictEqual(c.view(2000).h,0,'north');
 c.position({lat:lat+dl(20),lon,at:4},10000);c.position({lat:lat+dl(20),lon,at:5},25000);assert.strictEqual(c.view(25000).h,0,'kept standing still');
 c.position({lat:lat+dl(34),lon:lon+dx(14),at:6},26000);assert.strictEqual(c.view(26000).h,45,'north-east');
 c.position({lat:lat+dl(34),lon:lon+dx(14),at:6},27000);assert.strictEqual(c.fixAt,26000,'the same fix twice is one');
 assert.strictEqual(c.view(26000+LOST_MS+1).h,null,'no position for 20 s: not known');
 c.position({lat:lat+dl(34),lon:lon-dx(30),at:7},60000);assert.strictEqual(c.view(60000).h,null,'starts again after a loss');}
{const c=new Compass();c.position({lat,lon,at:1,valid:false},0);assert.strictEqual(c.fixAt,null,'an invalid fix is not taken');
 c.position({lat,lon,at:1},0);c.position({lat:lat-dl(30),lon,at:2},1000);assert.strictEqual(c.view(1000).h,180,'south');}
// its place: off by default, right of the middle, inside the HUD; sized and stretched like the other features
{const c={};D.normalize({},c);assert.strictEqual(c.hudCompass,'off');const r=D.compassRect(c);assert(r.x>=0&&r.y>=0&&r.x+r.w<=800&&r.y+r.h<=480,JSON.stringify(r));
 const o={};D.normalize({hudCompass:'on',hudCompassScale:150,hudCompassScaleX:120},o);const g=D.compassRect(o);assert.strictEqual(o.hudCompass,'on');assert.strictEqual(g.ih,51);assert(g.w>g.iw,'stretched');
 assert(D.COMPASS_PARTS.length===1&&D.LAMP_KEY.test('hudCompassOffsetX'));}
// the picture (with a build: node compass.test.js <stage>)
{const stage=process.argv[2];if(stage){const js=path.join(stage,'source/javascript'),draw=require(path.join(js,'compass-draw'));
 const lit=im=>{let n=0;for(let i=3;i<im.d.length;i+=4)if(im.d[i]>0)n++;return n;};
 const a=draw.drawSized({h:47},110,34),b=draw.drawSized({h:null},165,51);assert(lit(a)>500&&lit(b)>1000,'drawn');assert.notStrictEqual(draw.key({h:47}),draw.key({h:null}));}}
console.log('compass ok');
