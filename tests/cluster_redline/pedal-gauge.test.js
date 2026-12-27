'use strict';
// 1.5.44 (the user: the BMW fuel economy gauge as a HUD layout; the car sends no km/L): the Pedal gauge layout (rl-eco, HUD
// only). The accelerator pedal and the recuperation from the helper's probe (root) as the user's car sent them
// (economy.log, 2026-12-05); the gear its own element; the worker asks for the probe while the layout is up.
// Usage: node pedal-gauge.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const EG=require(root+'/economy-gauge'),RL=require(root+'/redline-hud'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
// the car's bytes: at rest 0, 0x3c6 = 24.2 %, 0x75f = 47.2 %, invalid at the start
assert.strictEqual(EG.pedalOf('2bfb001000f07fcf'),0);assert.strictEqual(EG.pedalOf('dbf3c61302047ecf'),24.2);assert.strictEqual(EG.pedalOf('e0f25f175ef77fcf'),47.2);
assert.strictEqual(EG.pedalOf('ffffffffffffffff'),null);assert.strictEqual(EG.pedalOf(''),null);assert.strictEqual(EG.pedalOf(null),null);
assert.strictEqual(EG.recupOf('0a'),true);assert.strictEqual(EG.recupOf('00'),false);assert.strictEqual(EG.recupOf('0f'),null);
// from the probe: the pedal while fresh, the recuperation's last value
{const v={AngleAcceleratorPedal:{hex:'dbf3c61302047ecf',at:1000},statusPowerRelativRecuperation:{hex:'0a',at:10}};
 assert.deepStrictEqual(EG.ecoOf({values:v},1500),{pedal:24.2,recup:true});
 assert.deepStrictEqual(EG.ecoOf({values:v},1000+EG.PEDAL_STALE_MS+1),{pedal:null,recup:true},'an old pedal: none');
 assert.strictEqual(EG.ecoOf(null,0),null);assert.strictEqual(EG.ecoOf({values:{}},0),null);}
// the layout: HUD only, gauge + gear, a saved cluster one falls back
{const cfg=settings({hudDesign:'rl-eco'});assert.strictEqual(RL.style(cfg,'hud'),'eco');
 assert.deepStrictEqual(RL.elements(cfg,'hud').map(e=>e.key),['RlGauge','RlGear','RlReadA','RlReadB']);
 assert(RL.stylesFor('hud',cfg).includes('eco'));assert(!RL.stylesFor('cluster',cfg).includes('eco'),'not on the cluster');
 assert.strictEqual(settings({clusterDesign:'rl-eco'}).clusterDesign,'own');
 // the picture follows the pedal and the recuperation (and the gauge's key with them)
 const st=eco=>({config:cfg,rpm:1500,gear:'D3',aux:{eco},renderRpm:true}),pic=eco=>Buffer.from(RL.drawSized(st(eco),400,176).d);
 assert(!pic({pedal:10,recup:false}).equals(pic({pedal:60,recup:false})),'the bar moves');
 assert(!pic({pedal:0,recup:false}).equals(pic({pedal:0,recup:true})),'the charging segment lights');
 const k=RL.keys(st({pedal:10,recup:false}),'hud')('gauge');assert.notStrictEqual(k,RL.keys(st({pedal:11,recup:false}),'hud')('gauge'));
 assert.strictEqual(RL.keys(st({pedal:10,recup:false}),'hud')('gear'),RL.keys(st({pedal:50,recup:false}),'hud')('gear'),'the gear does not follow the pedal');
 // the gear hidden: only the gauge is placed
 const face=require(root+'/layout').placement(cfg,'hud',require(root+'/hud-draw')),c2=settings({hudDesign:'rl-eco',hudRlGearHidden:true});
 assert.deepStrictEqual(RL.placed({config:c2,rpm:0,gear:'D3',aux:{}},RL.rect(c2,face,'hud'),'hud',face).map(e=>e.key),['RlGauge','RlReadA','RlReadB'],'the gear hidden: the gauge and the readouts');
 assert(D.partsFor('hud',cfg).some(p=>p.key==='RlGear'),'the gear in Position / size');}
// (1.7.15, the user) as large as the Fuel economy gauge and at its place: the bar, the gear and the readouts, also moved and sized, on both HUDs
for(const small of [false,true]){D.setSmallHud(small);for(const o of [{},{hudRpmGaugeWidthScale:120},{hudRpmGaugeOffsetX:-60,hudRpmGaugeOffsetY:30},{hudAuxConfig:JSON.stringify({mode:'gauges',items:['boost','oil']})}]){
 const at=(des)=>{const c=settings(Object.assign({hudDesign:des},o)),s={config:c,rpm:0,gear:'D3',aux:{}},f=require(root+'/layout').placement(c,'hud',require(root+'/hud-draw')),r=RL.rect(c,f,'hud');return [r,RL.placed(s,r,'hud',f).filter(e=>e.id==='gear'||/^read/.test(e.id)).map(e=>[e.id,e.r])];};
 const e=at('rl-eco'),f=at('rl-fuel');assert.deepStrictEqual(e[0],f[0],JSON.stringify(o));assert.deepStrictEqual(e[1].map(x=>[x[0],x[1].x,x[1].w,x[1].h]),f[1].map(x=>[x[0],x[1].x,x[1].w,x[1].h]));e[1].forEach((x,i)=>assert(Math.abs(x[1].y-f[1][i][1].y)<=1,x[0]));}}D.setSmallHud(false);
// the worker: the probe while the layout is up, the values handed to it
{const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
 assert(/live && ecoFaces\.length > 0 \? \['eco'\]/.test(src),'the probe asked for (1.5.69: its own fields)');assert(/controller\.aux\.eco = /.test(src));}
console.log('PASS: Pedal gauge layout: pedal and recuperation from the helper, HUD only, the gear its own element');
// (1.5.70, the user: the gauges' CPU) no repaint for an rpm change on the Pedal / Fuel economy / Music layouts (they draw no
// rpm); the limiter (shift flash), the gear and the pedal still change the key; no 30 fps boost for them
{const RS=require(root+'/render-state');for(const des of ['rl-eco','rl-fuel','rl-music']){const cfg=settings({hudDesign:des});
 const st=(o)=>Object.assign({renderRpm:true,rpm:2400,gear:'D3',mode:'COMFORT',config:cfg,navigation:null,aux:{eco:{pedal:38,recup:false,kml:18.3,avg:10.8}}},o||{}),k0=RS.key(st(),'hud');
 assert.strictEqual(RS.key(st({rpm:3100}),'hud'),k0,des+': rpm alone');assert.notStrictEqual(RS.key(st({gear:'D4'}),'hud'),k0,des+': gear');
 assert.notStrictEqual(RS.key(st({rpm:cfg.maxRpm}),'hud'),k0,des+': the limiter');
 if(des!=='rl-music')assert.notStrictEqual(RS.key(st({aux:{eco:{pedal:45,recup:false,kml:18.3,avg:10.8}}}),'hud'),k0,des+': the pedal');}
 const s2=settings({hudDesign:'rl-standard'}),b=(o)=>RS.key(Object.assign({renderRpm:true,rpm:2400,gear:'D3',mode:'COMFORT',config:s2,navigation:null,aux:{}},o||{}),'hud');assert.notStrictEqual(b({rpm:3100}),b(),'other layouts: the rpm still');
 assert(/\['rl-arnav', 'rl-eco', 'rl-fuel', 'rl-music', 'rl-tyres', 'rl-compass'\]\.indexOf/.test(fs.readFileSync(path.join(root,'worker.js'),'utf8')),'no 30 fps boost for them');}
// (1.5.73, the user: no RPM gauge on the screen) the Tyres and Compass layouts draw no rpm; a Redline layout switched off
// (RPM gauge row hidden) draws nothing: the rpm changes none of their keys
{const RS=require(root+'/render-state'),k=(cfg,r)=>RS.key({renderRpm:true,rpm:r,gear:'D3',mode:'COMFORT',config:cfg,navigation:null,aux:{}},'hud');
 for(const cfg of [settings({hudDesign:'rl-tyres'}),settings({hudDesign:'rl-compass'}),settings({hudDesign:'rl-standard',hudRpmGaugeHidden:true})])assert.strictEqual(k(cfg,1400),k(cfg,4400),cfg.hudDesign+': rpm alone');
 assert.notStrictEqual(k(settings({hudDesign:'rl-standard'}),1400),k(settings({hudDesign:'rl-standard'}),4400),'shown: the rpm still');}
