'use strict';
// helper 0.14.21 (app 1.6.27, the user: "B, and the ones not found 3 at a time"): the known media player instances always
// stay (0.14.19/0.14.20's single source undone: a switch took over 10 s); the others are looked at 3 at a time, 8 s each,
// once nothing has played for 3 s (10 s after the probe's start), once until something plays again; one playing ends
// the look, one with a song is kept and known, the rest end with their values forgotten.
const assert=require('assert'),path=require('path'),os=require('os'),fs=require('fs'),repo=path.join(__dirname,'../..');
process.env.REDLINE_USB_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'oap-')),'usb-instance.json');
const L=require(path.join(repo,'native/redline-lead/redline-lead'));
const str=(k,s)=>{const t=Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(s,'utf16le').swap16(),Buffer.from([0,0])]),b=Buffer.alloc(4);b.writeUInt32BE(t.length);const v=Buffer.concat([b,t]),h=Buffer.alloc(9);h[0]=k;h.writeUInt32BE(v.length,1);h.writeUInt32BE(2,5);return Buffer.concat([h,v]);};
const item=(o)=>{const body=Buffer.concat([str(3,o.title),str(5,o.artist)]),l=Buffer.alloc(4);l.writeUInt32BE(body.length);return Buffer.concat([l,body]).toString('hex');};
const S=L.multiState,M=L.multiChildren(),V=L.probe.values,ended=[],started=[];const kid=(inst)=>({inst,sid:'0xb042',stdin:{end(){ended.push(inst);}},kill(){}});
L._setMultiStart((sid,i)=>{started.push(i);M.push(kid(i));});
const others=[3,4,5,7,33,34,40];
const reset=(T)=>{M.length=0;ended.length=0;started.length=0;Object.keys(V).forEach(k=>delete V[k]);S.pruned.clear();others.forEach(i=>S.pruned.add('0xb042/'+i));S.round=null;S.looked=false;S.startAt=T;S.playAt=0;S.scanAt=null;S.hmi=null;S.hmiAt=null;
 L.multiKnown.clear();[2,10,41].forEach(i=>L.multiKnown.add(i));M.push(kid(2),kid(10),kid(41));};
const insts=()=>M.map(c=>c.inst).sort((a,b)=>a-b);
L.probe.on=true;
// playing on a known source: nothing more started, and the known ones all stay (a switch is instant)
{const T=1e6;reset(T);V['currentItemMetadata@41']={hex:item({title:'Hype Boy',artist:'NewJeans'}),at:T};V['playerState@41']={hex:'01',at:T};
 for(let t=T;t<=T+60000;t+=1000)L.multiTick(t);assert.deepStrictEqual(insts(),[2,10,41],'the known ones stay');assert.deepStrictEqual(started,[]);
 V['playerState@41']={hex:'00',at:T};V['currentItemMetadata@2']={hex:item({title:'USB',artist:'u'}),at:T+61000};V['playerState@2']={hex:'01',at:T+61000};
 for(let t=T+61000;t<=T+90000;t+=1000)L.multiTick(t);assert.deepStrictEqual(started,[],'another known source: nothing looked for');}
// nothing playing: not before 10 s from the start, then 3 at a time
{const T=2e6;reset(T);L.multiTick(T+9999);assert.strictEqual(S.round,null,'not before 10 s');
 L.multiTick(T+10000);assert.deepStrictEqual(started,[3,4,5],'3 first');assert.deepStrictEqual(insts(),[2,3,4,5,10,41]);
 V['playerState@4']={hex:'00',at:T};L.multiTick(T+17999);assert.deepStrictEqual(started,[3,4,5],'8 s each');
 L.multiTick(T+18000);assert.deepStrictEqual(started,[3,4,5,7,33,34]);assert.deepStrictEqual(ended.sort((a,b)=>a-b),[3,4,5]);assert(!V['playerState@4'],'their values forgotten');
 assert.deepStrictEqual(insts(),[2,7,10,33,34,41],'never more than 3 more');
 V['currentItemMetadata@7']={hex:item({title:'Stored',artist:'MGU'}),at:T+20000};L.multiTick(T+26000);assert.deepStrictEqual(started,[3,4,5,7,33,34,40]);
 assert(L.multiKnown.has(7),'a song: kept and known');assert.deepStrictEqual(insts(),[2,7,10,40,41]);
 L.multiTick(T+34000);assert.strictEqual(S.round,null,'the look ended');assert.deepStrictEqual(insts(),[2,7,10,41]);
 assert.deepStrictEqual(Array.from(S.pruned).map(k=>+k.split('/')[1]).sort((a,b)=>a-b),[3,4,5,33,34,40]);
 L.multiTick(T+100000);assert.strictEqual(S.round,null,'once until something plays');
 V['playerState@41']={hex:'01',at:T};L.multiTick(T+101000);assert(!S.looked);delete V['playerState@41'];L.multiTick(T+102000);L.multiTick(T+104000);assert(S.round,'quiet again: looked again');}
// one playing ends the look at once
{const T=3e6;reset(T);L.multiTick(T+10000);V['currentItemMetadata@5']={hex:item({title:'BT',artist:'b'}),at:T+11000};V['playerState@5']={hex:'01',at:T+11000};
 L.multiTick(T+11000);assert.strictEqual(S.round,null);assert.deepStrictEqual(insts(),[2,5,10,41]);assert(L.multiKnown.has(5));assert.deepStrictEqual(started,[3,4,5]);}
// the centre-box USB opened during a look: its instances are not ended by the look, nor looked at again
{const T=4e6;reset(T);L.multiTick(T+10000);assert.deepStrictEqual(started,[3,4,5]);
 L.multiKnown.add(3);L.multiKnown.add(33);S.pruned.delete('0xb042/33');M.push(kid(33));   /* what usbOpen does */
 L.multiTick(T+18000);assert(M.some(c=>c.inst===3)&&M.some(c=>c.inst===33),'the USB readers stay');assert(!ended.includes(3));assert.deepStrictEqual(started,[3,4,5,7,34,40],'33 not looked at');}
L.probe.on=false;
console.log('PASS: helper 0.14.21: the known media player sources always read, the others looked at 3 at a time when nothing plays');
process.exit(0);
