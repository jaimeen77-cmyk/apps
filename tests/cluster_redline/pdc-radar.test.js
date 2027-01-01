'use strict';
// 1.4.45 / redline-lead 0.11.8 (the user: the parking radar on the HUD, in the middle; the parts under it hidden; its own
// Position / size and on / off): when it shows (R, kept while parking back and forth, ended by P, speed or nothing near),
// the helper's distances, its place and its picture.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=path.join(__dirname,'../../apps/cluster_redline'),stage=process.argv[2];
const {PdcRadar,nearest,QUIET_MS,FAST_MS}=require(root+'/pdc-radar'),D=require(root+'/display-config');
const L=require('../../native/redline-lead/redline-lead');
// the helper: front / rear from 0x3532 group 2, sides from FASuS group 1
assert.deepStrictEqual(L.PDC_SPECS,['0x3532:1:1:2:0x8003,0x8004:f','0xb50e:1:1:1:0x8022,0x8023:f']);
assert.deepStrictEqual(L.decodePdc('0x3532','0x8004',Buffer.from('64fdfd7a5afdfd7a','hex')),{key:'rear',gaps:[100,253,253,122,90,253,253,122]});
assert.deepStrictEqual(L.decodePdc('0xb50e','0x8023',Buffer.from('42fefefefe46','hex')),{key:'right',gaps:[66,254,254,254,254,70]});
assert.strictEqual(L.decodePdc('0xb50e','0x8022',Buffer.from('42fe','hex')),null,'too short');
assert.strictEqual(L.decodePdc('0xb50e','0x8002',Buffer.from('000000000000','hex')),null,'not a radar field');
const F=253,E=254,far={front:[F,F,F,F,F,F,F,F],rear:[F,F,F,F,F,F,F,F],left:[F,E,E,E,E,F],right:[F,E,E,E,E,F]};
const near=(cm)=>Object.assign({},far,{rear:[F,F,F,cm,F,F,F,F]});
assert.strictEqual(nearest({front:[F,E,255,90],rear:[60]}),60);
// a parking: R shows it at once; D back and forth keeps it; P ends it
{const r=new PdcRadar();let t=0;const step=(g,v,p,ms)=>{for(let e=t+ms;t<e;t+=100){r.fromHelper(p,t);r.tick(t,g,v);}};
 step('D3',30,near(60),3000);assert.strictEqual(r.view(t,'D3'),null,'without R: never (a car close ahead in a jam)');
 step('R',3,near(95),1000);const a=r.view(t,'R');assert(a&&a.gear==='R'&&a.m===95&&a.data,'R: shown');
 step('D1',3,Object.assign({},far,{front:[F,F,60,F,F,F,F,F]}),4000);assert(r.view(t,'D1')&&r.view(t,'D1').gear==='D','going forward while parking: kept');
 step('R',2,near(35),2000);assert.strictEqual(r.view(t,'R').m,35);
 step('P',0,near(35),200);assert.strictEqual(r.view(t,'P'),null,'P: ended');assert(!r.session);}
// leaving the car park: above 10 km/h for 3 s
{const r=new PdcRadar();let t=0;const step=(g,v,p,ms)=>{for(let e=t+ms;t<e;t+=100){r.fromHelper(p,t);r.tick(t,g,v);}};
 step('R',3,near(80),1000);step('D2',8,near(80),2000);assert(r.view(t,'D2'),'8 km/h: kept');step('D3',12,near(120),FAST_MS-300);assert(r.view(t,'D3'),'not yet');step('D3',20,near(120),600);assert.strictEqual(r.view(t,'D3'),null,'gone');}
// nothing near: in R hidden after 10 s and back when something comes; out of R the parking ends
{const r=new PdcRadar();let t=0;const step=(g,v,p,ms)=>{for(let e=t+ms;t<e;t+=100){r.fromHelper(p,t);r.tick(t,g,v);}};
 step('R',2,far,1000);assert(r.view(t,'R'),'R in an open place: shown at first');step('R',2,far,QUIET_MS);assert.strictEqual(r.view(t,'R'),null,'10 s with nothing: hidden');
 step('R',2,near(70),300);assert(r.view(t,'R'),'something near again: back');step('D1',3,far,QUIET_MS+200);assert.strictEqual(r.view(t,'D1'),null);assert(!r.session,'out of R: ended');}
// no helper values: still shown in R (dark), marked without data
{const r=new PdcRadar();r.tick(0,'R',0);const v=r.view(0,'R');assert(v&&!v.data&&v.m===null);}
// its place: the HUD's middle, on by default; sized and stretched like the other features
{const c={};D.normalize({},c);assert.strictEqual(c.hudPdc,'off','off by default');const g=D.pdcRect(c);assert.deepStrictEqual([g.x+g.w/2,g.y+g.h/2],[400,240]);
 const o={};D.normalize({hudPdc:'on',hudPdcScale:150,hudPdcScaleX:120,hudPdcOffsetX:-40},o);const h=D.pdcRect(o);assert.strictEqual(o.hudPdc,'on');assert.strictEqual(h.ih,396);assert(h.w>h.iw,'stretched');assert.strictEqual(Math.round(h.x+h.w/2),360);
 assert(D.PDC_PARTS.length===1&&D.STRETCH.includes('hudPdc')&&D.LAMP_KEY.test('hudPdcOffsetX'));}
// the worker: asks the helper, hides what is under it (overlays and, through the painter, the Redline HUD's parts)
{const w=fs.readFileSync(root+'/worker.js','utf8'),h=fs.readFileSync(root+'/hud-compose.js','utf8'),k=fs.readFileSync(root+'/render-state.js','utf8');
 assert(w.includes('if (pdcOn) cmd.pdc = true;')&&w.includes("const pdcOn = live && config.appEnabled && config.hudPdc === 'on';")&&w.includes("controller.pdcAvoid = pdcUp && config.hudPdcClear !== 'off' ? D.pdcRect(config) : null;")&&/accOver = \(r, self, noAlert\) => [^\n]*pdcAvoid/.test(w));
 assert(/\.filter\(n=>!under\(n\.r\)/.test(h)&&h.includes('if(under(r))return;')&&k.includes("values.push(['avoid'"));}
// the picture (with a build)
if(stage){const js=path.join(stage,'source/javascript'),draw=require(path.join(js,'pdc-draw'));const lit=(im)=>{let n=0;for(let i=3;i<im.d.length;i+=4)if(im.d[i]>0)n++;return n;};
 const a=draw.drawSized(draw.SAMPLE,200,220),b=draw.drawSized(Object.assign({},draw.SAMPLE,{gear:'D'}),300,330);assert(lit(a)>5000&&lit(b)>10000,'drawn');
 assert.notStrictEqual(draw.key(draw.SAMPLE),draw.key(Object.assign({},draw.SAMPLE,{rear:[F,F,F,F,F,F,F,F]})));
 // the right rear corner lit (byte 5: the right half's sector 1) is drawn right of the car, not in the middle
 const im=draw.drawSized(Object.assign({},draw.SAMPLE,{rear:[F,F,F,F,30,F,F,F],left:[F,E,E,E,E,F],right:[F,E,E,E,E,F],m:30}),300,330),off=draw.drawSized(Object.assign({},draw.SAMPLE,{rear:[F,F,F,F,F,F,F,F],left:[F,E,E,E,E,F],right:[F,E,E,E,E,F],m:null}),300,330);let xs=0,n=0;   // (off: 1.7.84, the car's own red lamps)
 for(let y=0;y<300;y++)for(let x=0;x<300;x++){const i=(y*300+x)*4;if(im.d[i]>200&&im.d[i+1]<80&&im.d[i+2]<80&&im.d[i+3]>200&&im.d[i+1]!==off.d[i+1]&&y>200&&y<290){xs+=x;n++;}}
 assert(n>20&&xs/n>185,'right corner: x '+(n?Math.round(xs/n):'-'));}
console.log('pdc radar ok');
