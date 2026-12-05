'use strict';
// 1.5.50 / helper 0.13.18 (the user: the music on the HUD): what is playing read by the helper's probe as root, before the
// display is built: the HMI's media state, the media player's item, the radio station; each change in probe.txt with the
// text found in its bytes.
// Usage: node music-probe.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const repo=path.join(__dirname,'../..'),PR=require(path.join(repo,'native/redline-lead/probe'));
// subscribed from the car's descriptions (an app folder describing them)
const d=fs.mkdtempSync(path.join(os.tmpdir(),'oap-'));
function put(app,iface,sid,fields){const dir=path.join(d,app,'someipInterfaces');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,iface.replace(/\./g,'_')+'.json'),JSON.stringify({name:iface.split('.').pop(),serviceId:sid,version:{major:1,minor:0},fields}));}
put('oap_1','de.bmw.infotainment.hmi.hmimediastate.HmiMediaState',0xb07d,{playerMetadata:{event:{id:0x8001,groups:[1]}},trackProgress:{event:{id:0x8002,groups:[1]}}});
put('oap_1','de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer',0xb042,{currentItemMetadata:{event:{id:0x8010,groups:[2]}}});
put('oap_1','de.bmw.infotainment.tuner.fmamdab.tunerfmamdab.TunerFmAmDab',0xb034,{currentStationFmDab:{event:{id:0x8005,groups:[1]}}});
try{
 const r=PR.specs(d),by=(f)=>r.list.find((s)=>s.field===f);
 assert.strictEqual(by('playerMetadata').spec,'0xb07d:1:1:1:0x8001:f');assert.strictEqual(by('currentItemMetadata').spec,'0xb042:1:1:2:0x8010:f');
 assert(by('trackProgress')&&by('currentStationFmDab'));
 const names=PR.TARGETS.reduce((a,[,fs])=>a.concat(fs),[]);assert.strictEqual(new Set(names).size,names.length,'each probed field name once');
 // the text in the bytes: UTF-8 runs, UTF-16 BE (Korean)
 assert.strictEqual(PR.textOf(Buffer.from('\x00\x05Hello\x00\x09IU 좋은 날','utf8').toString('hex')),'utf8: Hello / IU 좋은 날');
 assert(/utf16be: 아이유 - 좋은 날/.test(PR.textOf('0006'+Buffer.from('아이유 - 좋은 날','utf16le').swap16().toString('hex'))));
 assert.strictEqual(PR.textOf('0a00ff12'),'');assert.strictEqual(PR.textOf(null),'');
 // each change kept whole (long titles), in order, in probe.txt
 const p=new PR.Probe(d);p.start(1);const long=Buffer.from('x'.repeat(10)+'Artist — A long song title '.repeat(10),'utf8').toString('hex');
 p.line('ev 0xb07d 0x8001 '+long,1000);p.line('ev 0xb07d 0x8001 '+long,2000);p.line('ev 0xb034 0x8005 '+Buffer.from('KBS 2FM').toString('hex'),3000);
 assert.strictEqual(p.status().values.playerMetadata.hex,long.slice(0,PR.LONG.playerMetadata*2),'kept long');assert.strictEqual(p.media.length,2,'each change once');
 const t=p.text(4000);assert(/## music changes in order/.test(t));assert(/playerMetadata [0-9a-f]+\n    utf8: .*Artist/.test(t));assert(/currentStationFmDab .*\n    utf8: KBS 2FM/.test(t));
 for(let i=0;i<100;i++)p.line('ev 0xb07d 0x8002 '+i.toString(16).padStart(4,'0'),5000+i);assert(p.media.length<=60,'bounded');
}finally{fs.rmSync(d,{recursive:true,force:true});}
console.log('PASS: music value check: what is playing read as root, each change with its text in probe.txt');
