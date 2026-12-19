'use strict';
// helper 0.14.19 (app 1.6.24, the user: "5 redline-someip"; only the source playing read): MULTI_CHOOSE_MS after the
// media player's instances were started only the source of the song stays (playing first; none playing: the one kept
// already; else the newest song), the others end with their values forgotten; with no song anywhere all stay; the kept
// source quiet for 3 s (0.14.20; was 20 s): the others looked at again, once until it plays again.
const assert=require('assert'),path=require('path'),os=require('os'),fs=require('fs'),repo=path.join(__dirname,'../..');
process.env.REDLINE_USB_FILE=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'oap-')),'usb-instance.json');
const L=require(path.join(repo,'native/redline-lead/redline-lead'));
const str=(k,s)=>{const t=Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(s,'utf16le').swap16(),Buffer.from([0,0])]),b=Buffer.alloc(4);b.writeUInt32BE(t.length);const v=Buffer.concat([b,t]),h=Buffer.alloc(9);h[0]=k;h.writeUInt32BE(v.length,1);h.writeUInt32BE(2,5);return Buffer.concat([h,v]);};
const item=(o)=>{const body=Buffer.concat([str(3,o.title),str(5,o.artist)]),l=Buffer.alloc(4);l.writeUInt32BE(body.length);return Buffer.concat([l,body]).toString('hex');};
const S=L.multiState,M=L.multiChildren(),V=L.probe.values,ended=[];const kid=(inst)=>({inst,sid:'0xb042',stdin:{end(){ended.push(inst);}},kill(){}});
L.probe.multiSpecs=()=>[];   // a look starts nothing here (it would spawn redline-someip)
const reset=(T,keep)=>{M.length=0;ended.length=0;Object.keys(V).forEach(k=>delete V[k]);S.pruned.clear();S.keep=keep===undefined?null:keep;S.lookAt=T;S.keepPlayAt=null;S.idleLooked=false;S.scanAt=null;S.hmi=null;S.hmiAt=null;};
L.probe.on=true;
// the source playing kept, after 10 s
{const T=1e6;reset(T);M.push(kid(2),kid(10),kid(41));V['currentItemMetadata@2']={hex:item({title:'Old',artist:'USB'}),at:T+500};V['currentItemMetadata@41']={hex:item({title:'Hype Boy',artist:'NewJeans'}),at:T};V['playerState@41']={hex:'01',at:T};V['playerState@2']={hex:'00',at:T};
 L.multiTick(T+9999);assert.strictEqual(M.length,3,'not before 10 s');
 L.multiTick(T+10000);assert.deepStrictEqual(M.map(c=>c.inst),[41],'only the source playing');assert.deepStrictEqual(ended.sort(),[10,2].sort());
 assert(S.pruned.has('0xb042/2')&&S.pruned.has('0xb042/10'));assert(!V['currentItemMetadata@2']&&!V['playerState@2'],'their values forgotten');assert.strictEqual(S.keep,41);
 // playing on: nothing more; quiet 20 s: looked at again, once
 L.multiTick(T+20000);assert.strictEqual(S.pruned.size,2);V['playerState@41']={hex:'00',at:T+21000};
 L.multiTick(T+21000);L.multiTick(T+22999);assert.strictEqual(S.pruned.size,2,'quiet under 3 s (0.14.20)');
 L.multiTick(T+23000);assert.strictEqual(S.pruned.size,0,'quiet 3 s: the others looked at again');assert(S.idleLooked);
 S.pruned.add('0xb042/2');L.multiTick(T+200000);assert.strictEqual(S.pruned.size,1,'once until it plays again');
 V['playerState@41']={hex:'01',at:T+200001};L.multiTick(T+200001);assert(!S.idleLooked,'playing again');}
// none playing: the kept one stays though another sends its last song as new
{const T=2e6;reset(T,41);M.push(kid(2),kid(41));V['currentItemMetadata@41']={hex:item({title:'Paused',artist:'A'}),at:T-50000};V['currentItemMetadata@2']={hex:item({title:'Stale',artist:'B'}),at:T+1000};
 L.multiTick(T+10000);assert.deepStrictEqual(M.map(c=>c.inst),[41]);}
// none kept yet, none playing: the newest song
{const T=3e6;reset(T);M.push(kid(2),kid(10));V['currentItemMetadata@2']={hex:item({title:'A',artist:'a'}),at:T};V['currentItemMetadata@10']={hex:item({title:'B',artist:'b'}),at:T+5};
 L.multiTick(T+10000);assert.deepStrictEqual(M.map(c=>c.inst),[10]);}
// the probe's own instance 1 playing: the others end
{const T=4e6;reset(T);M.push(kid(2),kid(41));V.currentItemMetadata={hex:item({title:'Radio',artist:'R'}),at:T};V.playerState={hex:'01',at:T};
 L.multiTick(T+10000);assert.deepStrictEqual(M.map(c=>c.inst),[]);assert.strictEqual(S.keep,1);}
// no song anywhere: all stay (until one comes)
{const T=5e6;reset(T);M.push(kid(2),kid(10),kid(41));L.multiTick(T+30000);assert.strictEqual(M.length,3,'no song: all kept');
 V['currentItemMetadata@10']={hex:item({title:'C',artist:'c'}),at:T+31000};V['playerState@10']={hex:'01',at:T+31000};L.multiTick(T+31000);assert.deepStrictEqual(M.map(c=>c.inst),[10],'then only its source');}
L.probe.on=false;delete L.probe.multiSpecs;
console.log('PASS: helper 0.14.19: only the media player source playing read, the others looked at again on another song or a quiet source');
process.exit(0);
