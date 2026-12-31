'use strict';
// 1.5.46 (the user's picture and photo of the car's own gauge): the Fuel economy gauge layout (rl-fuel, HUD only). The live
// km/L from the injection counter (CDS2 statusInjectionVolume, root) and the speed; the trip average Ø (KombiIF
// statusBordcomputerAverage: 35 = 3.5 km/L as the user's cluster showed) a white line across the bar; 99.9 while the fuel
// is cut, -- standing. The bytes as the user's car sent them (economy.log, 2026-12-05).
// Usage: node fuel-gauge.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const EG=require(root+'/economy-gauge'),RL=require(root+'/redline-hud'),{settings}=require(root+'/policy');
// the bytes
assert.strictEqual(EG.counterOf('114a64'),0x114a);assert.strictEqual(EG.counterOf('ffff64'),null);assert.strictEqual(EG.counterOf(''),null);
assert.strictEqual(EG.averageOf('00350023003500230104'),3.5);assert.strictEqual(EG.averageOf('00350000003500000104'),null);
assert(Math.abs(EG.averageOf('0035007d0035007d0101')-8)<1e-9,'l/100 km turned into km/L');
// the user's drive, a second apart: the counter's rate x 0.0036 l/h, km/L = km/h / (l/h)
function run(seq,speeds){const f=new EG.Fuel();let out=null;seq.forEach((h,i)=>{out=f.read({values:{statusInjectionVolume:{n:i+1,hex:h,at:1000+i*1000}}},1000+i*1000+100,speeds[i]);});return out;}
// 33:55 -> 33:57 at 20.6 km/h, pedal 35 %: 889f 8d0d 94a6 (about 2,000 a second, 7.2 l/h)
{const r=run(['889f64','8d0d64','94a664'],[10.3,14.4,20.6]),lph=((0x94a6-0x889f))/2*0.0036;
 assert(Math.abs(r.kml-20.6/lph)<1e-9,'km/L '+r.kml);assert(!r.cut&&!r.stand);}
// the counter wraps (34:47 fc71 -> 34:48 03d5)
{const r=run(['f92964','fc7164','03d564'],[13.3,16.5,21.6]);assert(Math.abs(r.lph-((0x10000-0xf929+0x03d5)/2*0.0036))<1e-9,'wrapped');}
// standing (35:19, 0 km/h): --; the fuel cut (no counting while rolling): 99.9
assert.strictEqual(run(['3bf064','3cf064','3dcd64'],[0,0,0]).stand,true);
{const r=run(['500064','500564','500a64'],[60,60,60]);assert.strictEqual(r.cut,true);assert.strictEqual(r.kml,99.9);}
// 1.5.48 (the user: a full gauge when the engine is off, by the key or by auto start-stop): 99.9, the bar full, standing too
{const f=new EG.Fuel();['500064','500164','500264'].forEach((h,i)=>f.read({values:{statusInjectionVolume:{n:i+1,hex:h,at:i*1000}}},i*1000,0,false));
 const r=f.read({values:{statusInjectionVolume:{n:3,hex:'500264',at:2000}}},2100,0,false);assert.strictEqual(r.cut,true);assert.strictEqual(r.kml,99.9);assert.strictEqual(r.stand,false);
 const v=EG.fuelOf({values:{statusBordcomputerAverage:{n:1,hex:'00350023003500230104',at:0}}},0,null,new EG.Fuel(),false);assert.strictEqual(v.cut,true);assert.strictEqual(v.stand,false);
 assert.strictEqual(run(['3bf064','3cf064','3dcd64'],[0,0,0]).stand,true,'the engine running, standing: --');}
// one value only, or an old one: nothing yet
assert.strictEqual(run(['500064'],[60]),null);
{const f=new EG.Fuel();f.read({values:{statusInjectionVolume:{n:1,hex:'500064',at:0}}},0,50);f.read({values:{statusInjectionVolume:{n:2,hex:'510064',at:1000}}},1000,50);
 assert(f.read({values:{statusInjectionVolume:{n:2,hex:'510064',at:1000}}},1500,50));assert.strictEqual(f.read({values:{statusInjectionVolume:{n:2,hex:'510064',at:1000}}},1000+4000,50),null,'stale');}
// for the layout: the pedal gauge's values, the live km/L and the average
{const f=new EG.Fuel(),p=(n,h,at)=>({values:{statusInjectionVolume:{n,hex:h,at},statusBordcomputerAverage:{n:1,hex:'00350023003500230104',at:0},statusPowerRelativRecuperation:{n:1,hex:'0a',at:0}}});
 EG.fuelOf(p(1,'4ad464',1000),1000,13.9,f);const v=EG.fuelOf(p(2,'4bcb64',2000),2000,13.1,f);
 assert.strictEqual(v.avg,3.5);assert.strictEqual(v.recup,true);assert(v.kml>14&&v.kml<15,'coasting at 13 km/h: '+v.kml);
 assert.strictEqual(EG.fuelOf(null,0,0,f),null);}
// the layout: HUD only, its own elements, the picture follows the values
{const cfg=settings({hudDesign:'rl-fuel'});assert.strictEqual(RL.style(cfg,'hud'),'fuel');
 assert.deepStrictEqual(RL.elements(cfg,'hud').map(e=>e.key),['RlGauge','RlGear','RlReadA','RlReadB']);
 assert(!RL.stylesFor('cluster',cfg).includes('fuel'));assert.strictEqual(settings({clusterDesign:'rl-fuel'}).clusterDesign,'own');
 const st=eco=>({config:cfg,rpm:1500,gear:'D3',aux:{eco},renderRpm:true}),pic=eco=>Buffer.from(RL.drawSized(st(eco),400,176).d);
 const a={kml:5,avg:3.5,recup:false};
 assert(!pic(a).equals(pic(Object.assign({},a,{kml:20}))),'the bar moves');
 assert(!pic(a).equals(pic(Object.assign({},a,{avg:12}))),'the average line moves');
 assert(!pic(a).equals(pic(Object.assign({},a,{cut:true}))),'the fuel cut');
 assert(!pic(a).equals(pic(Object.assign({},a,{recup:true}))),'charging');
 assert.notStrictEqual(RL.keys(st(a),'hud')('gauge'),RL.keys(st(Object.assign({},a,{kml:5.1})),'hud')('gauge'));
 // the numbers drawn: the live one, 99.9 cut, -- standing, the average next to its line
 const texts=eco=>{require(root+'/lit').release();const out=[],{Canvas}=require(root+'/kit/canvas'),t0=Canvas.prototype.text;Canvas.prototype.text=function(s){out.push(String(s));return t0.apply(this,arguments);};try{RL.drawSized(st(eco),400,176);}finally{Canvas.prototype.text=t0;}return out;};
 assert(texts(a).includes('5.0')&&texts(a).includes('3.5'));assert(texts({cut:true,kml:99.9,avg:3.5}).includes('99.9'));assert(texts({stand:true,avg:3.5}).includes('--'));}
// 1.5.47 (the user's photo: the line showed, the Ø number above the bar was cut off on the HUD): the gauge's room takes in
// the number above the bar even before an average comes, so the layout is fitted with it
{const c=settings({hudDesign:'rl-fuel'}),g=RL.bounds({config:c,rpm:0,gear:'--',aux:{}},'gauge','hud'),e=RL.bounds({config:settings({hudDesign:'rl-eco'}),rpm:0,gear:'--',aux:{}},'gauge','hud');
 assert(g.y<e.y-20,'room above the bar: '+g.y+' vs '+e.y);}
// the worker: the probe asked for while it is up, the speed handed over
{const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
 assert(/c\[d\+'Design'\]==='rl-fuel'/.test(src));assert(/EG\.fuelOf\(probeLive, Date\.now\(\), kmh, fuelFlow, running\)/.test(src));}
// (1.6.53) the bar glides to a new value, at most ten steps a second, then rests; the number at once
{const g=new EG.BarGlide(),out=[];assert.strictEqual(g.step({kml:10},0),10,'the first value at once');for(let at=50;at<=3000;at+=50)out.push(g.step({kml:30},at));
 for(let i=1;i<out.length;i++)assert(out[i]>=out[i-1]&&out[i]-out[i-1]<=8,'little by little, one way');assert(out[5]>12&&out[5]<25);assert.strictEqual(out[out.length-1],30,'gets there');assert(new Set(out).size>=8,'in many steps');
 const ch=out.filter((v,i)=>i&&v!==out[i-1]).length;assert(ch<=20);assert(out.slice(-20).every(v=>v===30),'rests: no more repaints');
 assert.strictEqual(g.step({kml:null,stand:true},3100),0);const up=g.step({kml:20},3200);assert(up>0&&up<20,'from standing it rises');let v;for(let at=3300;at<6000;at+=100)v=g.step({cut:true,kml:99.9},at);assert.strictEqual(v,60,'full while the fuel is cut');
 assert.strictEqual(g.step(null,6100),null);assert.strictEqual(g.step({kml:5},6200),5,'after a gap at once');
 const c=settings({hudDesign:'rl-fuel'}),s=(kml,bar)=>({config:c,rpm:1500,gear:'D3',aux:{eco:{kml,bar,avg:10}}});assert.notStrictEqual(RL.key(s(20,10),'hud'),RL.key(s(20,12),'hud'),'each step repaints');
 const a=RL.drawSized(s(20,10),400,176).d,b=RL.drawSized(s(20,20),400,176).d,p=RL.drawSized(s(20,undefined),400,176).d;assert(!Buffer.from(a).equals(Buffer.from(b)));assert(Buffer.from(b).equals(Buffer.from(p)),'no glide value (a preview): the number\'s own');
 const e=settings({hudDesign:'rl-eco'});assert.strictEqual(RL.key(Object.assign(s(20,10),{config:e}),'hud'),RL.key(Object.assign(s(20,12),{config:e}),'hud'),'the Pedal gauge is not repainted by it');}
console.log('PASS: Fuel economy gauge: the live km/L from the injection counter, the trip average line, 99.9 cut, -- standing');
