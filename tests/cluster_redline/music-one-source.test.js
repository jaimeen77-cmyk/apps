'use strict';
// helper 0.14.22 (app 1.6.28, the user: "only Android Auto, CarPlay and USB were to be read; no more unless the centre-box
// USB is on"; probe-2: 3, 4 and 5 opened while the USB played): only the known media player instances (2, 10, 41) are
// read; nothing else is opened, neither when nothing plays nor when the HMI's song changes; the centre-box USB setting
// still opens its instances (music-probe.test.js).
const assert=require('assert'),path=require('path'),os=require('os'),fs=require('fs'),repo=path.join(__dirname,'../..');
process.env.REDLINE_USB_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'oap-')),'usb-instance.json');
const L=require(path.join(repo,'native/redline-lead/redline-lead'));
const S=L.multiState,M=L.multiChildren(),V=L.probe.values,started=[];const kid=(inst)=>({inst,sid:'0xb042',stdin:{end(){}},kill(){}});
L.probe.multiSpecs=()=>[3,4,5,7,33,34,40].map(i=>({inst:i,specs:['0xb042:'+i+':2:1:0x800a:f']}));
L.probe.on=true;M.length=0;M.push(kid(2),kid(10),kid(41));S.pruned.clear();
// the av lines of the others: not opened, only noted
[3,4,5,7,33,34,40].forEach(i=>L.startMultiFor('0xb042',i));assert.deepStrictEqual(M.map(c=>c.inst),[2,10,41],'the others not opened');assert.strictEqual(S.pruned.size,7);
// nothing playing for long, then playing and paused again: nothing more opened
for(let t=1e6;t<=1e6+120000;t+=1000)L.multiTick(t);assert.deepStrictEqual(M.map(c=>c.inst),[2,10,41],'nothing playing: nothing opened');
V['playerState@2']={hex:'01',at:1};L.multiTick(1.2e6);V['playerState@2']={hex:'00',at:2};for(let t=1.2e6;t<=1.3e6;t+=1000)L.multiTick(t);assert.deepStrictEqual(M.map(c=>c.inst),[2,10,41],'paused: nothing opened');
// the HMI's song changed elsewhere: nothing opened either
S.hmi=null;S.hmiAt=null;V.playerMetadata={hex:'aa',at:1};L.multiTick(2e6);V.playerMetadata={hex:'bb',at:2};L.multiTick(2e6+1000);L.multiTick(2e6+7000);assert.deepStrictEqual(M.map(c=>c.inst),[2,10,41],'the HMI: nothing opened');
assert(!/function multiLook|const MULTI_BATCH/.test(fs.readFileSync(path.join(repo,'native/redline-lead/redline-lead.js'),'utf8')),'no look left');
L.probe.on=false;delete L.probe.multiSpecs;
console.log('PASS: helper 0.14.22: only USB, CarPlay and Android Auto read; no other media player source opened unless the centre-box USB is on');
process.exit(0);
