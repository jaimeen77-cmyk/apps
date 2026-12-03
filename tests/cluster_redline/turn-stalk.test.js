'use strict';
// 1.4.48 (another user's ID6.5 5 Series with an ID7 head unit): the HUD turn signal from the left stalk while the
// indicator fields send nothing; redline-lead 0.11.9 records the turn signal changes in order and looks for the
// camera's other weather service.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=path.join(__dirname,'../../apps/cluster_redline');
const {TurnSignal,stalkDirection,TAP_MS}=require(root+'/turn-signal');
// (1.4.49) 4 / 8 left, 1 / 2 right: that car's probe.txt in order (fixtures/cars/id65-g30-2026-12-02/probe-turns.txt)
assert.deepStrictEqual([0,1,2,4,8,64,65,68,5].map(stalkDirection),['off','right','right','left','left','off','right','left','both']);
// a tap: three flashes after the stalk comes back; latched: until it comes back
{const t=new TurnSignal();t.sampleStalk({operationColumnStalks:4},1000);assert.strictEqual(t.read(1100).indicator,'left');t.sampleStalk({operationColumnStalks:0},1200);
 assert.strictEqual(t.read(1000+TAP_MS-100).indicator,'left','a tap: three flashes');assert.strictEqual(t.read(1000+TAP_MS+100).indicator,'off');
 t.sampleStalk({operationColumnStalks:2},5000);assert.strictEqual(t.read(12000).indicator,'right','latched: until it comes back');t.sampleStalk({operationColumnStalks:0},12100);assert.strictEqual(t.read(12200).indicator,'off');
 t.sampleStalk({operationColumnStalks:64},13000);assert.strictEqual(t.read(13100).indicator,'off','the BC button is not a turn signal');
 const r=t.read(5000+100);assert(r.lit,'flashing from the stalk press');}
// (1.4.50, helper 0.12.0) the helper's Indicators first: the hazards too; the stalk when the helper sends none
{const {helperDirection}=require(root+'/turn-signal');assert.deepStrictEqual(['0000000001','0101020001','0102000002','0103010001','zz',null].map(helperDirection),['off','left','right','both',null,null]);
 const t=new TurnSignal();t.sampleStalk({operationColumnStalks:2},0);assert.strictEqual(t.read(10).indicator,'right','the stalk alone');
 t.sampleHelper('0101020001',20);assert.strictEqual(t.read(30).indicator,'left','the helper over the stalk');
 t.sampleHelper('0103020001',40);assert.strictEqual(t.read(50).indicator,'both','the hazards');
 t.sampleHelper('0000000001',60);t.sampleStalk({operationColumnStalks:0},61);assert.strictEqual(t.read(70).indicator,'off');
 t.sampleHelper(null,80);t.sampleStalk({operationColumnStalks:8},90);assert.strictEqual(t.read(100).indicator,'left','helper gone: the stalk again');
 const w=fs.readFileSync(root+'/worker.js','utf8');assert(w.includes("config.hudTurnSignals === 'on' && turnSignal.received === 0;")&&w.includes('if (turnOn) cmd.turn = true;'));
 const L=require('../../native/redline-lead/redline-lead');assert.deepStrictEqual(L.TURN_SPECS,['0x5532:1:1:1:0x8001:f']);L.state.turn.on=true;L.onTurnLine('ev 0x5532 0x8001 0103020001');assert.strictEqual(L.state.turn.hex,'0103020001');L.onTurnLine('ev 0x5532 0x8002 ff');assert.strictEqual(L.state.turn.rx,1,'only Indicators');}
// with the indicator fields coming (the user's car) the stalk is not used
{const t=new TurnSignal();t.sample({controlIndicateDirection:0,activeFunctionIndicateDirection:0},0);t.sampleStalk({operationColumnStalks:1},100);assert.strictEqual(t.read(200).indicator,'off');}
// the worker subscribes the stalk with the light module's fields; the screen says where the direction came from
{const w=fs.readFileSync(root+'/worker.js','utf8');assert(w.includes('IndicatorSteeringColumn: (v) => turnSignal.sampleStalk(v, mono()),')&&w.includes('cfg.fields.IndicatorSteeringColumn'));
 assert(fs.readFileSync(root+'/settings-ui.js','utf8').includes("'from the stalk'"));}
// the helper's explore: the weather service looked for, the turn signal changes in order
{const {Explore}=require('../../native/redline-lead/explore');const os=require('os');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'stalk-'));
 const cat={interfaces:[{name:'de.bmw.body.Light',serviceId:0x5532,version:{major:1},instances:{'1':1},fields:{Indicators:{event:{id:0x8001,groups:[1]}},IndicatorSteeringColumn:{event:{id:0x8005,groups:[5]}},LampExterior:{event:{id:0x8002,groups:[2]}}}},
  {name:'de.bmw.environmentalmodel.environmentalconditions.BlockageAndWeatherFrontCameraMain',serviceId:0xd103,version:{major:1},instances:{'1':1},events:{blockageAndWeatherFrontcameraMain:{id:0x8001,groups:[1]}}}]};
 fs.writeFileSync(path.join(tmp,'cat.json'),JSON.stringify(cat));const e=new Explore(path.join(tmp,'cat.json'),path.join(tmp,'none'));const sp=e.start();
 assert(sp.includes('0xd103:1:1:1:0x8001'),'the weather service: '+sp.join(' '));assert(sp.includes('0x5532:1:1:1:0x8001:f')&&sp.includes('0x5532:1:1:5:0x8005:f'));
 e.line('ev 0x5532 0x8005 00',1000);e.line('ev 0x5532 0x8005 01',1500);e.line('ev 0x5532 0x8001 0101020001',1600);e.line('ev 0x5532 0x8002 aa',1700);e.line('ev 0x5532 0x8002 bb',1800);e.line('ev 0x5532 0x8005 01',1900);e.line('ev 0x5532 0x8005 00',2500);
 const txt=e.text();assert(/turn signal changes in order/.test(txt));assert(/\+0\.50s IndicatorSteeringColumn 01/.test(txt)&&/\+0\.60s Indicators 0101020001/.test(txt)&&/\+1\.50s IndicatorSteeringColumn 00/.test(txt),txt.slice(txt.indexOf('## turn')));
 assert(!/LampExterior aa/.test(txt.slice(txt.indexOf('## turn'),txt.indexOf('## brake'))),'only the turn signal members');}
// (0.12.1) probe.txt starts with the helper's own subscriptions
{const L=require('../../native/redline-lead/redline-lead');L.state.avail['0xd024']=true;L.state.lane.rx=3;L.state.lane.data={lines:[1,2]};const t=L.mainText(Date.now());
 assert(/lane lines  0xd024 offered yes · received 3 · lines 2/.test(t)&&/front camera objects .* 0xf139 offered \?/.test(t)&&/parking radar  not asked/.test(t),t);assert(!/lat|lon/.test(t),'no position');}
console.log('turn stalk ok');
