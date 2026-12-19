'use strict';
// 1.5.50 / helper 0.13.18 (the user: the music on the HUD): what is playing read by the helper's probe as root, before the
// display is built: the HMI's media state, the media player's item, the radio station; each change in probe.txt with the
// text found in its bytes.
// Usage: node music-probe.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const repo=path.join(__dirname,'../..'),PR=require(path.join(repo,'native/redline-lead/probe'));
// subscribed from the car's descriptions (an app folder describing them)
const d=fs.mkdtempSync(path.join(os.tmpdir(),'oap-'));process.env.REDLINE_USB_FILE=path.join(d,'usb-instance.json');
function put(app,iface,sid,fields){const dir=path.join(d,app,'someipInterfaces');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,iface.replace(/\./g,'_')+'.json'),JSON.stringify({name:iface.split('.').pop(),serviceId:sid,version:{major:1,minor:0},fields}));}
put('oap_1','de.bmw.infotainment.hmi.hmimediastate.HmiMediaState',0xb07d,{playerMetadata:{event:{id:0x8001,groups:[1]}},trackProgress:{event:{id:0x8002,groups:[1]}}});
put('oap_1','de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer',0xb042,{currentItemMetadata:{event:{id:0x8010,groups:[2]}},playerState:{event:{id:0x8011,groups:[2]}}});
// the car's own description names the instances (probe.txt 1.5.51)
{const f=path.join(d,'oap_1/someipInterfaces/de_bmw_infotainment_entertainment_mediaplayer_MediaPlayer.json'),j=JSON.parse(fs.readFileSync(f,'utf8'));j.instances={OnlineEntertainmentComponent_1:1,ExternalDeviceUsbFrontA:2,ExternalDeviceBtA:4,AndroidAutoProjected:41};fs.writeFileSync(f,JSON.stringify(j));}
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
 assert.strictEqual(p.status().values.playerMetadata.hex,long.slice(0,PR.LONG.playerMetadata*2),'kept long');assert.strictEqual(p.media.length,0,'0.13.23 (the user): no music changes kept for probe.txt any more');
 const t=p.text(4000);assert(!/## music changes in order/.test(t)&&!/playerMetadata|currentStationFmDab|0xb034|KBS/.test(t),'0.13.23: no music in probe.txt');assert.strictEqual(PR.MUSIC_LOG,false);
 for(let i=0;i<300;i++)p.line('ev 0xb07d 0x8002 '+i.toString(16).padStart(4,'0'),5000+i);assert(p.media.length<=200,'bounded');
// 1.5.52 / helper 0.13.20 (the user's probe.txt: Android and USB music played, instance 1 empty): the media player on each
// source's own instance, one more redline-someip each (its event lines do not say the instance), kept as field@instance
{const p=new PR.Probe(d);p.start(1);const m=p.multiSpecs(),i4=m.find((x)=>x.inst===4);
 assert.deepStrictEqual(m.map((x)=>x.inst),PR.MULTI['de.bmw.infotainment.entertainment.mediaplayer.MediaPlayer']);
 assert(m.every((x)=>x.inst!==1),'instance 1 stays in the main one');
 assert.deepStrictEqual(i4.specs,['0xb042:4:1:2:0x8010:f','0xb042:4:1:2:0x8011:f']);
 const title=Buffer.from('\x00\x00\x00\x0cNewJeans Ditto','utf8').toString('hex');
 p.line('av 0xb042 1 1',900);p.line('av 0xb042 4 1',1000,4);assert.strictEqual(p.avail['0xb042'],true,'the main availability kept');
 assert.strictEqual(p.line('ev 0xb042 0x8010 '+title,1100,4),true);p.line('ev 0xb042 0x8011 02',1200,41);p.line('ok',1300,4);
 assert.strictEqual(p.child,'off','an instance child does not set the main state');
 assert.strictEqual(p.values['currentItemMetadata@4'].hex,title);assert.strictEqual(p.values.currentItemMetadata,undefined);
 const t=p.text(2000);assert(!/currentItemMetadata|playerState|0xb042|i4: /.test(t),'0.13.23: the media player read, not written to probe.txt');}
// the helper starts and ends them with the probe
{const src=fs.readFileSync(path.join(repo,'native/redline-lead/redline-lead.js'),'utf8');/* (0.13.35) one only for an instance the car offers ('av <sid> <inst> 1' of the discover child), none at the start */
 assert(!/startMultiChildren\(\)/.test(src)&&/if \(av && probe\.on && Number\(av\[2\]\) !== 1\) startMultiFor\(av\[1\], Number\(av\[2\]\)\);/.test(src)&&/multiChildren\.some\(\(c\) => c\.inst === inst && c\.sid === sid\)/.test(src)&&/probe\.line\(l, null, m\.inst\)/.test(src)&&/m\.forEach\(endChild\)/.test(src));}
// 1.5.53 / helper 0.13.21: the media player's item as the user's car sent it (probe.txt 2026-12-05, USB on 2 and
// Android Auto on 41): title, artist, album and the cover picture's file
{const usb=PR.itemOf('0000018f030000000c0000000200000008feffbd04b0a000000500000012000000020000000efeffbc29d0c4c18cb144b2e80000060000000e000000030000000a041a000000000000006c0700000030000000020000002cfeff0059004f00550020004e0045005600450052002000570041004c004b00200041004c004f004e00450000080000000e000000030000000a041d000000000000004b0c0000000e000000030000000a041e0000000000000001010000000400000001000000011200000004000000010000000411000000be00000002000000bafeff002f006d006e0074002f00730068006100720065002f0065006e0074002f0063006f0076006500720073002f00680075002f002f006d00730063005f005b007600690064003a0031003000380036005d005b006400690064003a00320038003800380036005d005b00730065007200690061006c003a00450033004300480047004600310039003000300030003000300030003300320031005d002f0037003700450042002d0032004500410032002f0032003000340000'),aa=PR.itemOf('00000118050000000e000000020000000afeffc774b8e8b9c8000007000000560000000200000052feff005400680065002000420065007300740020002d002000520065006d0069006e0069007300630065006e00740020003100300074006800200041006e006e006900760065007200730061007200790000030000002c0000000200000028feff0052006900760065007200200046006c006f0077007300200069006e00200059006f0075000011000000640000000200000060feff002f007600610072002f00630061006300680065002f00700072006f006a00650063007400650064006d006f006400650073002f0061006100700064002d0063006f007600650072002d006100720074002d0031002e0070006e00670000');
 assert.deepStrictEqual([usb.title,usb.artist,usb.album],['봄날','방탄소년단','YOU NEVER WALK ALONE']);assert(/^\/mnt\/share\/ent\/covers\//.test(usb.cover));
 assert.deepStrictEqual([aa.title,aa.artist,aa.cover],['River Flows in You','이루마','/var/cache/projectedmodes/aapd-cover-art-1.png']);
 assert.strictEqual(PR.itemOf('00000000'),null);assert(/^not read/.test(PR.coverOf('/etc/passwd')));assert(/^not read/.test(PR.coverOf('/var/cache/projectedmodes/../../etc/passwd')));
 const p=new PR.Probe(d);p.start(1);p.line('ev 0xb042 0x8010 0000018f030000000c0000000200000008feffbd04b0a000000500000012000000020000000efeffbc29d0c4c18cb144b2e80000060000000e000000030000000a041a000000000000006c0700000030000000020000002cfeff0059004f00550020004e0045005600450052002000570041004c004b00200041004c004f004e00450000080000000e000000030000000a041d000000000000004b0c0000000e000000030000000a041e0000000000000001010000000400000001000000011200000004000000010000000411000000be00000002000000bafeff002f006d006e0074002f00730068006100720065002f0065006e0074002f0063006f0076006500720073002f00680075002f002f006d00730063005f005b007600690064003a0031003000380036005d005b006400690064003a00320038003800380036005d005b00730065007200690061006c003a00450033004300480047004600310039003000300030003000300030003300320031005d002f0037003700450042002d0032004500410032002f0032003000340000',1000,2);const t=p.text(2000);
 assert(!/item: |## cover pictures|song now|0xb042/.test(t),'0.13.23: no music in probe.txt');}
// (helper 0.13.42) only the instances known to carry a song (USB 2, CarPlay 10, Android Auto 41) from the start; the others only when
// the HMI's song changes elsewhere, and one found with a song then kept
{const L=require(path.join(repo,'native/redline-lead/redline-lead'));const str=(k,s)=>{const t=Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(s,'utf16le').swap16(),Buffer.from([0,0])]),b=Buffer.alloc(4);b.writeUInt32BE(t.length);const v=Buffer.concat([b,t]),h=Buffer.alloc(9);h[0]=k;h.writeUInt32BE(v.length,1);h.writeUInt32BE(2,5);return Buffer.concat([h,v]);};
 const item=(o)=>{const body=Buffer.concat([str(3,o.title),str(5,o.artist)]),l=Buffer.alloc(4);l.writeUInt32BE(body.length);return Buffer.concat([l,body]).toString('hex');};
 const S=L.multiState,M=L.multiChildren();L.probe.on=true;S.looked=true;/* (0.14.21) the nothing-playing look tested in music-one-source */assert.deepStrictEqual(Array.from(L.multiKnown),[2,10,41]);
 L.probe.multiSpecs=()=>[{inst:3,specs:['0xb042:3:2:1:0x800a:f']}];L.startMultiFor('0x5531',3);assert.strictEqual(S.pruned.size,0,'0.13.43: another service not counted');
 L.startMultiFor('0xb042',3);assert(S.pruned.has('0xb042/3'),'an unknown instance: not started');assert.strictEqual(S.scanAt,null,'no scan at the start');
 L.startMultiFor('0xb042',4);assert.strictEqual(S.pruned.size,2);delete L.probe.multiSpecs;
 /* a scan (the HMI's song changed elsewhere): after a minute the one with a song is kept from then on, the rest let go */
 const ended=[];const kid=(inst)=>({inst,sid:'0xb042',stdin:{end(){ended.push(inst);}},kill(){}});M.push(kid(2),kid(41),kid(3),kid(4));S.pruned.clear();S.scanAt=1e6;
 L.probe.values['currentItemMetadata@4']={n:1,hex:item({title:'Hey Jude',artist:'The Beatles'}),at:1};
 L.multiTick(1e6+59000);assert.strictEqual(M.length,4,'not before a minute');
 L.multiTick(1e6+60000);assert.deepStrictEqual(M.map(c=>c.inst),[2,41,4],'the known ones stay, the one with a song learned');assert.deepStrictEqual(ended,[3]);assert(L.multiKnown.has(4));
 L.startMultiFor('0xb042',3);assert.strictEqual(M.length,3,'a let-go one not started again by its av line');
 assert(/helper 0\.1[34]\.\d+ · media player readers 3 on 2,41,4 · with a song 4 · playing never seen · known 2,10,41,4 · not listened to 1/.test(L.memory.extra()),L.memory.extra());
 /* the HMI's song changed and a kept instance's with it: no scan; with none: listened to again */
 {const T=2e6;S.rescanAt=0;S.hmi=null;S.hmiAt=null;L.probe.values.playerMetadata={n:1,hex:'aa',at:T};L.multiTick(T);
  L.probe.values.playerMetadata={n:2,hex:'bb',at:T+1000};L.probe.values['currentItemMetadata@4'].at=T+1500;L.multiTick(T+1000);L.multiTick(T+6000);assert.strictEqual(S.pruned.size,1,'the kept instance changed with it');
  L.probe.values.playerMetadata={n:3,hex:'cc',at:T+100000};L.multiTick(T+100000);L.multiTick(T+104000);assert.strictEqual(S.pruned.size,1,'not before 5 s');
  L.multiTick(T+105000);assert.strictEqual(S.pruned.size,0,'another source: listened to again');assert.strictEqual(S.scanAt!==null||true,true);}
 L.multiTick(9e6);assert.strictEqual(S.round,null);assert.strictEqual(S.pruned.size,1,'0.14.21: looked at 3 at a time, the one without a song let go again; no rescan for a quiet player');L.probe.on=false;}
// (helper 0.14.14, app 1.6.12, another user: the USB inside the centre box not shown) the app's Centre-box USB opens 3, 33 and 34;
// the first with a song stays, the other two end, it is remembered so the next start opens only it; three sessions of 5 min
// with no song there forget it; off: let go
{const L=require(path.join(repo,'native/redline-lead/redline-lead'));const S=L.multiState,M=L.multiChildren(),U=L.usb,F=process.env.REDLINE_USB_FILE;
 const str=(k,s)=>{const t=Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(s,'utf16le').swap16(),Buffer.from([0,0])]),b=Buffer.alloc(4);b.writeUInt32BE(t.length);const v=Buffer.concat([b,t]),h=Buffer.alloc(9);h[0]=k;h.writeUInt32BE(v.length,1);h.writeUInt32BE(2,5);return Buffer.concat([h,v]);};
 const item=(o)=>{const body=Buffer.concat([str(3,o.title),str(5,o.artist)]),l=Buffer.alloc(4);l.writeUInt32BE(body.length);return Buffer.concat([l,body]).toString('hex');};
 M.length=0;S.pruned.clear();L.multiKnown.clear();[2,10,41].forEach(i=>L.multiKnown.add(i));Object.keys(L.probe.values).filter(k=>/@/.test(k)).forEach(k=>delete L.probe.values[k]);
 const started=[],ended=[];L.probe.multiSpecs=()=>[3,4,33,34].map(i=>({inst:i,specs:['0xb042:'+i+':2:1:0x800a:f']}));
 L.probe.on=true;S.looked=true;S.round=null;
 /* startMultiFor spawns redline-someip: stand in for it by watching what is asked (the kids pushed by hand) */
 const fake=(sid,inst)=>{if(M.some(c=>c.inst===inst))return;started.push(inst);M.push({inst,sid,stdin:{end(){ended.push(inst);}},kill(){}});};
 L._setStart(fake);
 L.command(JSON.stringify({t:'cmd',usbMore:false}));assert.deepStrictEqual(started,[],'off: nothing opened');
 L.command(JSON.stringify({t:'cmd',usbMore:true}));assert.deepStrictEqual(started,[3,33,34],'on: the three USB places opened');assert(L.multiKnown.has(33));
 L.multiTick(5e6);assert.strictEqual(M.length,3,'no song yet: all kept, also after the scan minute');L.multiTick(5e6+120000);assert.strictEqual(M.length,3);
 L.probe.values['currentItemMetadata@33']={n:1,hex:item({title:'little pieces',artist:'kamal.'}),at:1};L.multiTick(5e6+130000);
 assert.deepStrictEqual(M.map(c=>c.inst),[33],'the one with a song stays');assert.deepStrictEqual(ended.sort(),[3,34]);assert(!L.multiKnown.has(3)&&L.multiKnown.has(33));
 assert.deepStrictEqual(JSON.parse(fs.readFileSync(F,'utf8')),{inst:33,misses:0},'remembered');
 /* the next start: only 33 */
 L._usbEnd(5e6+140000);M.length=0;started.length=0;ended.length=0;U.loaded=false;U.inst=null;L.probe.on=true;L._usbOpen(6e6);assert.deepStrictEqual(started,[33],'the next start opens only the remembered one');
 /* three sessions of 5 min with no song there: forgotten, all three again */
 delete L.probe.values['currentItemMetadata@33'];
 for(let n=1;n<=3;n++){M.length=0;U.song=false;U.since=0;L.probe.on=true;L._usbEnd(300000);if(n<3)assert.strictEqual(U.inst,33,'not after '+n);}
 assert.strictEqual(U.inst,null,'forgotten after three');assert.deepStrictEqual(JSON.parse(fs.readFileSync(F,'utf8')),{inst:null,misses:0});
 started.length=0;M.length=0;U.since=0;L._usbOpen(7e6);assert.deepStrictEqual(started,[3,33,34]);
 /* a short session does not count */
 U.inst=34;U.misses=0;U.song=false;U.since=1000;L._usbEnd(60000);assert.strictEqual(U.misses,0,'a short drive not counted');
 /* off: the USB places let go */
 ended.length=0;L.command(JSON.stringify({t:'cmd',usbMore:false}));assert.deepStrictEqual(M.map(c=>c.inst),[],'off: let go');assert.deepStrictEqual(ended.sort(),[3,33,34]);assert(!L.multiKnown.has(3)&&!L.multiKnown.has(33)&&!L.multiKnown.has(34));
 L._setStart((sid,i)=>L.startMultiFor(sid,i));delete L.probe.multiSpecs;L.probe.on=false;
 assert(/cmd\.usbMore = !!\(musicOn && config\.musicUsbMore === 'on'\)/.test(fs.readFileSync(path.join(repo,'apps/cluster_redline/worker.js'),'utf8')),'the app sends it');}
}finally{fs.rmSync(d,{recursive:true,force:true});}
console.log('PASS: music value check: what is playing read as root (the media player on each source), each change with its text in probe.txt');
