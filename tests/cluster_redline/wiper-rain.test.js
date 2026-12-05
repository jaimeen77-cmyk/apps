'use strict';
// 1.5.42 / helper 0.13.15 (the user's probe.txt in the rain, 2026-12-05: the camera said clear, the wipers went 0e -> 0d
// for each wipe): the helper reads the wipers as root and counts each wipe; the HUD weather badge shows rain after
// 3 wipes within a minute (at least 5 s apart), for 2 minutes after the last. Also: bcDataAll read for the coming fuel
// economy gauge, and the app's log read when the kit keeps it as a folder (EISDIR).
// Usage: node wiper-rain.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const repo=path.join(__dirname,'../..'),PR=require(path.join(repo,'native/redline-lead/probe'));
const WH=require(root+'/weather-hud'),EC=require(root+'/economy-check'),AL=require(root+'/app-log');
// the helper: the wipers and bcDataAll subscribed (the car's catalog numbers when no app describes them)
{const r=PR.specs(path.join(os.tmpdir(),'no-oap-here'));
 const w=r.list.find((s)=>s.field==='wiper');assert(w,'wiper subscribed: '+r.missing.join(', '));assert.strictEqual(w.spec,'0x5531:1:1:1:0x8001:f');
 assert.strictEqual(r.list.find((s)=>s.field==='rainSensorWiperSpeed').spec,'0x5531:1:1:3:0x8003:f');
 assert.strictEqual(r.list.find((s)=>s.field==='bcDataAll').spec,'0xb048:1:1:1:0x8001:f');
 const p=new PR.Probe(path.join(os.tmpdir(),'no-oap-here'));p.start(1);
 // the car's sequence: rest, a wipe, rest, another (the app reads once a second, so the counter keeps every one)
 ['0e','0d','0e','0d','0e','0e'].forEach((h,i)=>p.line('ev 0x5531 0x8001 '+h,10+i));
 assert.strictEqual(p.status().values.wiper.wipes,2,'two wipes counted');assert.strictEqual(p.status().values.wiper.hex,'0e');
 // bcDataAll kept long (a list of the trip computer's resets), the others at 64 bytes
 p.line('ev 0xb048 0x8001 '+'ab'.repeat(300),20);assert.strictEqual(p.status().values.bcDataAll.hex.length,600,'bcDataAll whole');
 p.line('ev 0x5531 0x8003 '+'00'.repeat(100),21);assert.strictEqual(p.status().values.rainSensorWiperSpeed.hex.length,PR.MAX_BYTES*2);}
// the app: the user's drive (auto, a light rain: wipes at 81.6, 95.4, 103.9, 115.7 s, each 0d for 1.2 s), read once a second
function drive(starts,until,hold){const h=new WH.WeatherHud();let count=0;const out=[];
 for(let t=0;t<=until;t+=1000){const on=starts.some((s)=>t>=s&&t<s+(hold||1200));const started=starts.filter((s)=>s<=t).length;
  // the helper's counter goes up as a wipe starts, though the app may read the 0e after it
  count=started;h.wiper(on?'0d':'0e',count,t);out.push([t,h.view(t,'always',8)]);}
 return {h,out};}
{const s=[81600,95400,103900,115700],{h,out}=drive(s,240000);
 const at=(t)=>out.find((x)=>x[0]===t)[1];
 assert.strictEqual(at(96000),null,'two wipes: not yet');
 assert.deepStrictEqual(at(104000),{kind:'rain',intensity:null,temp:8,alert:true,wiper:true},'the third: rain, with the alert');
 assert.strictEqual(at(130000).alert,false,'the alert for a few seconds');assert.strictEqual(at(230000).kind,'rain','still rain 2 min after the last wipe');
 assert.strictEqual(at(240000),null,'2 minutes without a wipe: gone');
 assert.strictEqual(h.status(240000).wiper.wipes,4);}
// the washer: wipes in a row (held 3.5 s) and the drip wipe 9 s later: no rain
{const {out}=drive([10000,19000],60000,3500);assert(out.every((x)=>x[1]===null),'the washer is not rain');}
// fast wipers (0d held for a minute): rain
{const {out}=drive([5000],70000,60000);assert.strictEqual(out.find((x)=>x[0]===16000)[1].kind,'rain');}
// the camera's snow stays; its clear gives way to the wipers'; the badge off: nothing
{const h=new WH.WeatherHud();h.sample({kind:'snow',intensity:2},0);h.sample({kind:'snow',intensity:2},4000);[0,6000,12000].forEach((t,i)=>h.wiper('0d',i+1,4000+t));
 assert.strictEqual(h.view(16000,'always',null).kind,'snow');assert.strictEqual(h.view(16000,'off',null),null);
 const c=new WH.WeatherHud();c.sample({kind:'clear',intensity:0},0);c.sample({kind:'clear',intensity:0},4000);[0,6000,12000].forEach((t,i)=>c.wiper('0d',i+1,4000+t));
 assert.strictEqual(c.view(16000,'always',null).kind,'rain');assert.strictEqual(c.view(16000,'change',null).kind,'rain','the alert in When it changes');
 c.wiper(null,0,17000);assert.strictEqual(c.status(17000).wiper.recent,3,'no value: nothing changes');}
// the worker gives the helper's wiper to the badge
{const src=fs.readFileSync(path.join(repo,'apps/cluster_redline/worker.js'),'utf8');assert(/weatherHud\.wiper\(wp\.hex, wp\.wipes, at\)/.test(src));}
// 1.5.43 / helper 0.13.16: more places for the km/L, in the app's check and the helper's probe
['consumptionHistoryFull','counterDistanceCoasting','dataRangeCalculation','Range','DataPowerTrain2','statusRangeTankStatus','InformationVehicleDrive'].forEach((f)=>{
 assert(EC.CANDIDATES.some((c)=>c.name===f),f+' in the check');assert(PR.TARGETS.some(([,fs])=>fs.indexOf(f)>=0),f+' probed');});
{const names=PR.TARGETS.reduce((a,[,fs])=>a.concat(fs),[]);assert.strictEqual(new Set(names).size,names.length,'each probed field name once (the values are kept by name)');
 const ids=EC.CANDIDATES.map((c)=>c.id);assert.strictEqual(new Set(ids).size,ids.length);}
// the Fuel economy check: the trip computer too
assert(EC.CANDIDATES.some((c)=>c.id==='trip'&&c.name==='bcDataAll'));
// the app's log as a folder: its newest two files read, no write tried
{const d=fs.mkdtempSync(path.join(os.tmpdir(),'applog-')),f=path.join(d,'cluster_redline.log');fs.mkdirSync(f);
 fs.writeFileSync(path.join(f,'a.log'),'2026-12-01T00:00:00 INFO old\n');fs.writeFileSync(path.join(f,'b.log'),'2026-12-05T00:00:00 WARN rain\n');
 fs.utimesSync(path.join(f,'a.log'),new Date(1000000),new Date(1000000));AL._reset();const r=AL.read(d,'cluster_redline');
 assert.strictEqual(r.file,'cluster_redline.log/b.log');assert(r.issues.some((l)=>/WARN rain/.test(l)));assert(/log is a folder: 2 files/.test(r.last[r.last.length-1]));
 assert.deepStrictEqual(fs.readdirSync(f).sort(),['a.log','b.log'],'nothing written');fs.rmSync(d,{recursive:true,force:true});}
// the Weather screen: the Wipers line
{const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),sp=require(root+'/kit/app-spec.json');
 const v={};sp.settings.forEach((s)=>v[s.key]=s.default);const page=new SettingsPage({schema:sp.settings,get:(k)=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');
 const texts=[],t0=Canvas.prototype.text;Canvas.prototype.text=function(s){texts.push(String(s));return t0.apply(this,arguments);};
 try{page.selectTab(0);page.open='weather';page.draw(new Canvas(1600,520),null,{weatherHud:{kind:'rain',wiper:{hex:'0e',count:4,wipes:4,recent:3,lastAge:2000,rain:true}}});}finally{Canvas.prototype.text=t0;}
 assert(texts.some((x)=>/(Wipers|와이퍼).*(3)/.test(x)),'the wipers line: '+texts.filter((x)=>/ip|와이퍼/.test(x)).join(' | '));}
// the check's screen: 16 fields in two columns, none past the wiper button
{const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),sp=require(root+'/kit/app-spec.json');
 const v={};sp.settings.forEach((s)=>v[s.key]=s.default);v.economyCheck='on';const page=new SettingsPage({schema:sp.settings,get:(k)=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');
 const at=[],t0=Canvas.prototype.text;Canvas.prototype.text=function(s,x,y){at.push([String(s),x,y]);return t0.apply(this,arguments);};
 const e=new EC.EconomyCheck(null,null,()=>0,null);e.on=true;
 try{page.selectTab(0);page.open='economy';page.draw(new Canvas(1600,520),null,{economyCheck:e.status(0)});}finally{Canvas.prototype.text=t0;}
 const rows=at.filter(([s])=>/·/.test(s)&&EC.CANDIDATES.some((c)=>s.indexOf(c.name)>=0));assert.strictEqual(rows.length,EC.CANDIDATES.length,'every field shown');
 assert(rows.every(([,,y])=>y<=440),'above the helper line and the wiper button');assert(rows.some(([,x])=>x>=800),'a second column');}
console.log('PASS: rain from the wipers, bcDataAll, the app log folder');
