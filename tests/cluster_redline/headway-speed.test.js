'use strict';
// 1.6.42: the lead-car headway asks for our speed themselves (an ID 6.5 driver: the vehicle alerts off,
// so no speed came, and the moving-off alert never took the car as standing: speed null on every road-alerts.log line)
const assert=require('assert'),path=require('path');
const root=path.join(__dirname,'..','..','apps','cluster_redline');
const {demand}=require(path.join(root,'data-demand.js')),spec=require(path.join(root,'app.json'));
const base={};spec.settings.forEach(s=>{base[s.key]=s.default;});
const SPEED='de.bmw.infotainment.vehicle.Vehicle2.statusCarSpeed2';
const with_=(o)=>demand(Object.assign({},base,{appEnabled:true,hudCutin:'off',hudVru:'off',hudCarAlerts:'off',hudLaunch:'off',hudDoorAlert:'off',hudHeadway:'off'},o),null).fields.has(SPEED);
assert.strictEqual(with_({}),false,'nothing that reads the speed: not asked');
assert.strictEqual(with_({hudHeadway:'simple'}),true,'the headway (and its moving-off alert) asks for the speed');
assert.strictEqual(with_({hudHeadway:'detailed'}),true);
assert.strictEqual(with_({hudDoorAlert:'on'}),false,'the door alert alone does not (the vehicle alerts off stay without the speed)');
assert.strictEqual(with_({hudHeadway:'simple',appEnabled:false}),false,'the app off: not asked');
console.log('PASS: headway asks for the vehicle speed without the vehicle alerts');
