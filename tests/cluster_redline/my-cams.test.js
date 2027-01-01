'use strict';
// 1.7.5 / redline-lead 0.15.29: a speed camera file of the driver's own. The helper's /cams page takes it only while the
// app asks, keeps a small checked copy on this car and gives it to nobody; the app fills its public list up with it.
// Every camera here is made up (no real list).
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const repo=path.resolve(__dirname,'../..'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const CAMS=require(path.join(repo,'native/redline-lead/cams')),{Share}=require(path.join(repo,'native/redline-lead/share')),{zip}=require(path.join(repo,'native/redline-lead/setup'));
const SC=require(path.join(repo,'apps/cluster_redline/speed-cams'));
const turned=s=>Buffer.from(s,'latin1').map(c=>255-c),dl=m=>m/110540,lat0=36,lon0=128,dx=m=>m/(111320*Math.cos(lat0*Math.PI/180));
const text=rows=>rows.length+' '+rows.map(r=>r[0].toFixed(5)+' '+r[1].toFixed(5)+' '+r.slice(2).join(' ')).join(' ');
const far=Array.from({length:40},(_,i)=>[37+i*0.01,127.5,i%2?'S':'T',60,(i*9)%360]);
// the app's list: a = known to face north, b = not known, c = not known with both ways beside it, d = faces north
const list=[[lat0,lon0,60,0,1],[lat0+dl(2000),lon0,50,16,0],[lat0+dl(4000),lon0,50,0,0],[lat0+dl(6000),lon0,80,0,1]];
const mk=l=>{const b=Buffer.alloc(l.length*13);l.forEach((c,i)=>{const o=i*13;b.writeInt32LE(Math.round(c[0]*1e6),o);b.writeInt32LE(Math.round(c[1]*1e6),o+4);b[o+8]=c[2];b[o+9]=c[3];b[o+12]=c[4];});return {date:'x',record:13,b64:b.toString('base64')};};
const mine=[[lat0+dl(20),lon0,'T',60,2],            // a again: not added
 [lat0+dl(10),lon0+dx(12),'T',60,181],              // a's place, the other way: added
 [lat0+dl(2005),lon0,'S',50,90],                    // b: its way filled in
 [lat0+dl(4005),lon0,'S',50,0],[lat0+dl(3995),lon0,'S',50,180],   // c: both ways, stays not known
 [lat0+dl(8000),lon0,'T',70,0],                     // new
 [lat0+dl(9000),lon0,'C',0,0],[lat0+dl(9100),lon0,'A',100,0],[lat0+dl(12000),lon0,'B',100,0]].concat(far);
const file=turned(text(mine)),keep=(dir,b)=>new Promise(res=>CAMS.save(dir,b,res));
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'my-cams-')),kept=path.join(dir,CAMS.NAME);
 // ---- reading: turned over or plain, .bin or zip, with its date; anything else refused and what was there stays
 assert.strictEqual(CAMS.convert(file,0).count,mine.length-1,'the kind without a limit is left out');
 assert.strictEqual(CAMS.convert(Buffer.from(text(mine)),0).count,mine.length-1,'plain text');
 assert.deepStrictEqual(await keep(dir,zip([{name:'x/speedcam.bin',data:file},{name:'x/speedcam.ini',data:Buffer.from('20261201\r\n')}],Date.now())),{ok:true,count:mine.length-1,date:20261201});
 const before=fs.readFileSync(kept);assert(before.length===16+(mine.length-1)*12);assert.strictEqual(fs.statSync(kept).mode&0o777,0o600);
 for(const [b,why] of [[Buffer.from('<html>'),'not_cams'],[Buffer.alloc(0),'not_cams'],[turned('5 1 2 3'),'not_cams'],[file.slice(0,file.length-200),'not_cams'],[turned(text(far.map(r=>[12,12].concat(r.slice(2))))),'not_cams'],
  [zip([{name:'other.bin',data:file}],Date.now()),'not_cams'],[Buffer.alloc(CAMS.MAX_BYTES+1),'too_large'],[zip([{name:'speedcam.bin',data:Buffer.alloc(13*1024*1024,206)}],Date.now()),'too_large']])assert.strictEqual((await keep(dir,b)).error,why);
 {const z=zip([{name:'speedcam.bin',data:file}],Date.now());z.fill(255,45,80);assert((await keep(dir,z)).error,'a broken zip');}
 assert(fs.readFileSync(kept).equals(before),'a file that is no good changes nothing');assert(!fs.readdirSync(dir).some(n=>/part$/.test(n)));
 {const v=path.join(dir,'victim');fs.writeFileSync(v,'keep');fs.unlinkSync(kept);fs.symlinkSync(v,kept);assert((await keep(dir,file)).ok);assert.strictEqual(fs.readFileSync(v,'utf8'),'keep','not written through a link');assert(fs.lstatSync(kept).isFile());fs.unlinkSync(v);}
 // ---- the page: closed unless asked, and nothing gives the file out again
 const share=new Share(()=>{});share.dir=dir;share.logs=true;const server=http.createServer((q,r)=>share.serve(q,r));await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const req=(method,p,body)=>new Promise((res,rej)=>{const q=http.request({host:'127.0.0.1',port:server.address().port,method,path:p,agent:false},r=>{const l=[];r.on('data',d=>l.push(d));r.on('end',()=>res({code:r.statusCode,b:Buffer.concat(l)}));});q.on('error',rej);q.end(body);});
 try{
  assert(/QR/.test((await req('GET','/cams')).b.toString())&&!/type="file"/.test((await req('GET','/cams')).b.toString()));assert.strictEqual((await req('POST','/cams/upload',file)).code,403);
  share.cams=true;const page=(await req('GET','/cams')).b.toString();assert(/type="file"/.test(page)&&/이 차에만 저장/.test(page));
  let r=await req('POST','/cams/upload',file);assert.strictEqual(r.code,200);assert.strictEqual(JSON.parse(r.b).count,mine.length-1);assert.strictEqual(share.camsBusy,false);
  assert.strictEqual((await req('POST','/cams/upload',Buffer.from('no'))).code,400);assert.strictEqual((await req('POST','/cams/upload',Buffer.alloc(CAMS.MAX_BYTES+9))).code,413);assert.strictEqual((await req('POST','/cams/upload',file)).code,200,'free again after each');
  share.gif=share.setup=share.report=true;const raw=fs.readFileSync(kept).slice(16,28);
  for(const u of ['/my-cams.bin','/cams/my-cams.bin','/cams/file','/cams/upload','/gif/file?n=my-cams.bin','/setup/file','/report/file'])assert.strictEqual((await req('GET',u)).code,404,u);
  for(const u of ['/','/redline-logs.tar.gz']){r=await req('GET',u);const b=u==='/'?r.b:r.code===200?require('zlib').gunzipSync(r.b):Buffer.alloc(0);assert(b.indexOf(raw)<0&&b.indexOf('my-cams')<0,u);}
  fs.writeFileSync(path.join(dir,'report.txt'),'x');r=await req('GET','/report/file');assert.strictEqual(r.code,200);assert(r.b.indexOf('my-cams')<0,'not in the problem report');
  assert(JSON.stringify(share.status()).indexOf('my-cams')<0);
 }finally{server.close();}
 {const s=new Share(()=>{});s.server={close(){}};const d='/var/opt/public/oap/oap_1/data';s.sync(true,{share:true,dir:d,cams:true});assert.strictEqual(s.cams,true);assert.strictEqual(s.status().cams,true);s.sync(true,{share:true,dir:d});assert.strictEqual(s.cams,false);s.server=null;}
 // ---- (1.7.6, helper 0.15.30) from the paired phone app: sealed both ways, no screen open; another key, an old one again, too much: refused
 {const M=require(path.join(repo,'native/redline-lead/messages')),C=require('crypto'),d=fs.mkdtempSync(path.join(os.tmpdir(),'my-cams-')),m=new M.Messages(()=>{});m.sync(true,d,false,true);
  const body=(h,b,k)=>{const iv=C.randomBytes(12),c=C.createCipheriv('aes-256-gcm',k||m.key,iv);return Buffer.concat([iv,c.update(Buffer.concat([Buffer.from(JSON.stringify(h)+'\n'),b||Buffer.alloc(0)])),c.final(),c.getAuthTag()]);};
  const srv=http.createServer((q,r)=>m.serve(q,r,q.url.slice(1)));await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const post=b=>new Promise((res,rej)=>{const q=http.request({host:'127.0.0.1',port:srv.address().port,method:'POST',path:'/msg/cams',agent:false},r=>{let s='';r.on('data',x=>{s+=x;});r.on('end',()=>{const o=JSON.parse(s);let a=null;if(o.r){const e=Buffer.from(o.r,'base64'),c=C.createDecipheriv('aes-256-gcm',m.key,e.slice(0,12));c.setAuthTag(e.slice(-16));a=JSON.parse(Buffer.concat([c.update(e.slice(12,-16)),c.final()]));}res([r.statusCode,a||o.error]);});});q.on('error',rej);q.end(b);});
  try{
   assert.deepStrictEqual(await post(body({id:'1',cams:'ask'})),[200,{for:'1',now:null,public:null}]);
   const good=body({id:'2',cams:'put'},zip([{name:'speedcam.bin',data:file},{name:'speedcam.ini',data:Buffer.from('20261201')}],Date.now()));
   assert.deepStrictEqual(await post(good),[200,{for:'2',ok:true,count:mine.length-1,date:20261201}]);const b=fs.readFileSync(path.join(d,CAMS.NAME));
   assert.deepStrictEqual(await post(body({id:'3',cams:'ask'})),[200,{for:'3',now:{count:mine.length-1,date:20261201},public:null}]);
   assert.deepStrictEqual(await post(good),[403,'again']);assert.deepStrictEqual(await post(body({id:'4',cams:'put'},Buffer.from('no'))),[200,{for:'4',error:'not_cams'}]);
   assert.deepStrictEqual(await post(body({id:'5',cams:'put'},file,C.randomBytes(32))),[403,'key']);assert.deepStrictEqual(await post(Buffer.from('x')),[403,'key']);assert.deepStrictEqual(await post(Buffer.from(M.seal(m.key,{id:'6',app:'sms',who:'a',text:'b'}),'base64')),[403,'key'],'a message is no file');
   assert.deepStrictEqual(await post(Buffer.alloc(CAMS.MAX_BYTES+2000)),[413,'too_large']);assert(fs.readFileSync(path.join(d,CAMS.NAME)).equals(b),'refused: what was there stays');
   m.camsBusy=true;assert.deepStrictEqual(await post(body({id:'7',cams:'ask'})),[409,'busy']);m.camsBusy=false;
   assert.strictEqual(M.open(m.key,body({id:'8',cams:'put'},file).toString('base64')),null,'a file is no message');
   m.sync(false);assert.strictEqual((await post(good))[0],403);
  }finally{srv.close();fs.rmSync(d,{recursive:true,force:true});}}
 // ---- filling the list up
 const m=SC.readMine(fs.readFileSync(kept)),base=SC.load(mk(list));assert(m&&m.n===mine.length-1);assert.strictEqual(SC.readMine(Buffer.alloc(40)),null);assert.strictEqual(SC.readMine(fs.readFileSync(kept).slice(0,-1)),null);
 for(const most of [undefined,1]){const g=new SC.Merge(base,m);let t=null,n=0;while(!(t=g.step(most)))assert(++n<1000);
  assert.deepStrictEqual(t.mine,{count:m.n,date:0,added:4+far.length,filled:1});assert.strictEqual(t.n,list.length+4+far.length);
  for(const k of ['lat','lon','limit','flags','len'])assert.deepStrictEqual(Array.from(t[k].slice(0,list.length)),Array.from(base[k]),'the list\'s own '+k+' as it is');
  assert.deepStrictEqual(Array.from(t.way.slice(0,4)),[1,121+30,0,1],'filled in as likely; both ways beside it: not known');
  const at=[...t.lat].findIndex((v,i)=>i>=4&&Math.abs(v-(lat0+dl(10)))<1e-5);assert(at>=4&&t.way[at]===1+60);assert.strictEqual([...t.flags].filter((f,i)=>i>=4&&f&SC.F.START).length,1);}
 // ---- (1.7.32, helper 0.15.49) the public list's CSV: known by itself, kept beside the other, the list brought up to it
 {const d=fs.mkdtempSync(path.join(os.tmpdir(),'my-cams-')),P=path.join(d,CAMS.PUBLIC),name=['위도','경도','설치장소','단속구분','제한속도','단속구간위치구분','과속단속구간길이','보호구역구분','데이터기준일자'];
  const cp={'위도':'c0a7b5b5','경도':'b0e6b5b5','설치장소':'bcb3c4a1c0e5bcd2','단속구분':'b4dcbcd3b1b8bad0','제한속도':'c1a6c7d1bcd3b5b5','단속구간위치구분':'b4dcbcd3b1b8b0a3c0a7c4a1b1b8bad0','과속단속구간길이':'b0fabcd3b4dcbcd3b1b8b0a3b1e6c0cc','보호구역구분':'bab8c8a3b1b8bfaab1b8bad0','데이터기준일자':'b5a5c0ccc5cdb1e2c1d8c0cfc0da'};
  // the app's list for this: 0 stays, 1 its limit changed, 2 gone, 3 moved onto its road (the public list has it 200 m off), 4 a section's start not in the file, 5 gone but another 60 m on; and many far ones in both
  const many=Array.from({length:CAMS.MIN_PUBLIC},(_,i)=>[34+(i%200)*0.004,126.5+Math.floor(i/200)*0.004,60,0,0]),own=[[lat0,lon0,60,0,1],[lat0+dl(1000),lon0,60,0,31],[lat0+dl(2000),lon0,50,0,1],[lat0+dl(3000),lon0,50,16,121],[lat0+dl(4000),lon0,100,4,1],[lat0+dl(5000),lon0,80,0,61]];
  const app=mk(own.concat(many)),mv=Buffer.alloc(16);[lat0+dl(3000),lon0,lat0+dl(3000),lon0+dx(200)].forEach((v,i)=>mv.writeInt32LE(Math.round(v*1e6),i*4));app.moved=mv.toString('base64');app.date='2026-11-23';
  const row=(la,lo,limit,o)=>[la.toFixed(7),lo.toFixed(7),'"a, ""b"""',(o&&o.k)||'1',limit,(o&&o.s)||'',(o&&o.l)||'',(o&&o.z)||'',(o&&o.d)||'2027-05-20'].join(',');
  const rows=[row(lat0+dl(5),lon0,60),row(lat0+dl(1000),lon0,50),row(lat0+dl(3000),lon0+dx(200),50,{k:'2'}),row(lat0+dl(5060),lon0,80),row(lat0+dl(9000),lon0,30,{z:'2',k:'01'}),row(lat0+dl(9500),lon0,110,{k:'99',s:'1',l:'12500'}),row(lat0+dl(9500),lon0+dx(900),40,{k:'4'}),row(lat0+dl(9600),lon0,0)].concat(many.map(c=>row(c[0],c[1],60,{d:'2027-01-02'}))),n=rows.length-2;
  const csv=(enc,r)=>Buffer.concat([enc==='utf8'?Buffer.from('\ufeff'+name.join(',')):Buffer.concat(name.map((x,i)=>Buffer.concat([Buffer.from(i?',':''),Buffer.from(cp[x],'hex')]))),Buffer.from('\r\n'+r.join('\r\n')+'\r\n')]);
  assert((await keep(d,file)).ok);const before=fs.readFileSync(path.join(d,CAMS.NAME)),yes={ok:true,count:n,date:20270520,public:true};
  assert.deepStrictEqual(await keep(d,csv('cp949',rows)),yes);const bin=fs.readFileSync(P);assert.strictEqual(fs.statSync(P).mode&0o777,0o600);fs.unlinkSync(P);
  assert.deepStrictEqual(await keep(d,csv('utf8',rows)),yes);assert(fs.readFileSync(P).equals(bin),'the same either way');assert.deepStrictEqual(await keep(d,zip([{name:'x/list.csv',data:csv('cp949',rows)}],Date.now())),yes);
  assert(fs.readFileSync(path.join(d,CAMS.NAME)).equals(before),'the other file stays');assert.deepStrictEqual(CAMS.info(d,CAMS.PUBLIC),{count:n,date:20270520});assert.strictEqual(CAMS.info(d).count,mine.length-1);
  for(const [b,why] of [[csv('cp949',rows.slice(0,900)),'not_all'],[csv('cp949',[]),'not_cams'],[Buffer.from('<?xml version="1.0"?><a/>'),'not_csv'],[Buffer.from('[{"LATITUDE":"37"}]'),'not_csv'],[Buffer.from([0xd0,0xcf,0x11,0xe0,0xa1]),'not_csv'],[Buffer.from('a,b\n1,2\n'),'not_cams'],[zip([{name:'a.csv',data:Buffer.from('a,b\n')}],Date.now()),'not_cams']])assert.strictEqual((await keep(d,b)).error,why);
  assert(fs.readFileSync(P).equals(bin),'refused: what was there stays');
  const list=SC.load(app),p=SC.readPublic(bin);assert.strictEqual(SC.readPublic(before),null);assert.strictEqual(SC.readMine(bin),null);
  for(const most of [undefined,7000]){const g=new SC.Update(list,p);let t=null;while(!(t=g.step(most)));
   const at=(m,x)=>[...t.lat].findIndex((v,i)=>Math.abs(v-(lat0+dl(m)))<3e-6&&Math.abs(t.lon[i]-(lon0+dx(x||0)))<3e-6),is=(m,x)=>{const i=at(m,x);return i<0?null:[t.limit[i],t.flags[i],t.len[i],t.way[i]];};
   assert.deepStrictEqual(t.pub,{count:n,date:20270520,added:3,gone:2,changed:1});assert.strictEqual(t.n,own.length+many.length+1);assert.strictEqual([...t.cells.values()].reduce((a,c)=>a+c.length,0),t.n);
   assert.deepStrictEqual([is(0),is(1000),is(2000),is(3000),is(3000,200),is(4000),is(5000),is(5060),is(9000),is(9500),is(9500,900)],[[60,0,0,1],[50,0,0,31],null,[50,16,0,121],null,[100,4,0,1],null,[80,0,0,181],[30,1,0,0],[110,4,12500,0],null]);}
  // both files in use, each let go by itself; an older public list is not used
  const run=sc=>{for(let i=0;i<1200;i++)sc.tick(run.t+=100,72);return sc.status();};run.t=0;const sc=new SC.SpeedCams(app);sc.dir=d;let s=run(sc);assert.strictEqual(s.pub.gone,2);assert.strictEqual(s.mine.count,mine.length-1);assert.strictEqual(s.reading,false);const both=s.cameras;assert(both>own.length+many.length+1);
  fs.unlinkSync(path.join(d,CAMS.NAME));s=run(sc);assert.strictEqual(s.mine,null);assert.strictEqual(s.cameras,own.length+many.length+1);const old=Buffer.from(bin);old.writeUInt32LE(20260101,8);fs.writeFileSync(P,old);s=run(sc);assert.deepStrictEqual([s.pub,s.pubOld,s.cameras],[null,{count:n,date:20260101},own.length+many.length]);
  fs.unlinkSync(P);s=run(sc);assert.deepStrictEqual([s.pub,s.pubOld,s.cameras],[null,null,own.length+many.length]);fs.rmSync(d,{recursive:true,force:true});}
 // the list the app ships names the public place of each camera it moved
 {const D=require(path.join(repo,'apps/cluster_redline/speed-cams-data')),t=SC.load(D),m=Buffer.from(D.moved,'base64'),at=new Set([...t.lat].map((v,i)=>Math.round(v*1e6)+'|'+Math.round(t.lon[i]*1e6)));let hit=0;for(let i=0;i<m.length;i+=16)if(at.has(m.readInt32LE(i)+'|'+m.readInt32LE(i+4)))hit++;assert(m.length/16>400&&hit>m.length/16*0.9,hit+' of '+m.length/16);}
 assert.strictEqual(base.n,4);assert(!base.mine);assert([...base.cells.values()].reduce((a,c)=>a+c.length,0)===4,'the list itself is untouched');
 // driving: the added camera shows, not for the other way; gone again with the file
 const drive=(sc,from,dir_,t0)=>{let seen=null;for(let s=0;s<=30;s++){sc.position({lat:lat0+dl(from+dir_*s*20),lon:lon0,at:t0+s},t0+s*1000);const v=sc.tick(t0+s*1000,72);if(v&&v.camera.limit===70)seen=v;}return seen;};
 {const sc=new SC.SpeedCams(mk(list));assert.strictEqual(drive(sc,7600,1,0),null,'the list alone');sc.reset();sc.dir=dir;for(let i=0;i<80;i++)sc.tick(100000+i*100,72);assert.strictEqual(sc.status().mine.added,4+far.length);assert.strictEqual(sc.status().reading,false);
  assert(drive(sc,7600,1,200000),'the added one ahead');sc.reset();assert.strictEqual(drive(sc,8400,-1,300000),null,'not for the other way');sc.reset();
  sc.position({lat:lat0+dl(7700),lon:lon0,at:1},400000);sc.position({lat:lat0+dl(7720),lon:lon0,at:2},401000);assert(sc.tick(401000,72));fs.unlinkSync(kept);sc.position({lat:lat0+dl(7740),lon:lon0,at:3},407000);assert.strictEqual(sc.tick(407000,72),null,'deleted while followed: let go, no crash');assert.strictEqual(sc.status().mine,null);assert.strictEqual(sc.status().cameras,4);}
 // ---- (1.7.33) FineVu's data that comes with the app: fills the app's own list up; the driver's own file takes its place, and it is back after
 {const D=require(path.join(repo,'apps/cluster_redline/fine-cams-data')),b=SC.readMine(Buffer.from(D.b64,'base64'));assert(b&&b.n===D.count&&D.source==='파인뷰');assert(/출처: 파인뷰/.test(fs.readFileSync(path.join(repo,'apps/cluster_redline/fine-cams-data.js'),'utf8').slice(0,200)));
  const run=sc=>{for(let i=0;i<300;i++)sc.tick(run.t+=100,72);return sc.status();};run.t=0;const alone=SC.load().n;let sc=new SC.SpeedCams(),s=run(sc);
  assert.strictEqual(s.fine.count,D.count);assert(s.fine.added>10000&&s.fine.filled>2000);assert.strictEqual(s.mine,null);assert.strictEqual(s.cameras,alone+s.fine.added,'without a data folder too');const all=s.cameras;
  const d=fs.mkdtempSync(path.join(os.tmpdir(),'my-cams-'));sc=new SC.SpeedCams();sc.dir=d;assert.strictEqual(run(sc).cameras,all);assert((await keep(d,file)).ok);s=run(sc);assert.strictEqual(s.fine,null);assert.strictEqual(s.mine.count,mine.length-1);
  fs.unlinkSync(path.join(d,CAMS.NAME));s=run(sc);assert.strictEqual(s.mine,null);assert.strictEqual(s.cameras,all);
  const small=mk(list),add={app:true,n:1,date:0,at:()=>[lat0+dl(8000),lon0,70,0,0]};sc=new SC.SpeedCams(small,add);assert.strictEqual(run(sc).cameras,5);sc.reset();assert(drive(sc,7600,1,900000),'one of it alerts');fs.rmSync(d,{recursive:true,force:true});}
 // ---- (1.7.103) a file older than the app's data is deleted and the app's data used; one sent from that day on stays
 {const D=require(path.join(repo,'apps/cluster_redline/fine-cams-data')),dd=Number(String(D.date||D.received).replace(/-/g,'')),at0=Date.parse(String(D.date||D.received)+'T00:00:00+09:00'),f=(date,at)=>({count:1,date,at});
  assert.deepStrictEqual([f(0,at0-1),f(0,at0),f(20261201,at0+9e8),f(dd,at0),f(0,0),f(20261201,0)].map(x=>SC.older(x,dd)),[true,false,true,false,false,true]);assert.strictEqual(SC.older(f(20261201,1),0),false,'nothing to go by');assert.strictEqual(SC.older(null,dd),false);
  const run=sc=>{for(let i=0;i<300;i++)sc.tick(run.t+=100,72);return sc.status();};run.t=0;const d=fs.mkdtempSync(path.join(os.tmpdir(),'my-cams-')),P=path.join(d,CAMS.NAME),put=async when=>{assert((await keep(d,file)).ok);fs.utimesSync(P,when/1000,when/1000);};
  await put(at0-86400000);const sc=new SC.SpeedCams();sc.dir=d;let s=run(sc);assert(!fs.existsSync(P),'deleted');assert.strictEqual(s.mine,null);assert.strictEqual(s.fine.count,D.count);assert.deepStrictEqual(s.mineOld,{count:mine.length-1,date:0});const all=s.cameras;
  await put(at0+1000);s=run(sc);assert(fs.existsSync(P),'a later one stays');assert.strictEqual(s.mine.count,mine.length-1);assert.strictEqual(s.mineOld,null);
  {const un=fs.unlinkSync;await put(at0-86400000);fs.unlinkSync=()=>{throw new Error('EROFS');};try{s=run(sc);}finally{fs.unlinkSync=un;}assert(fs.existsSync(P));assert.strictEqual(s.mine,null,'not used either where it cannot be deleted');assert.strictEqual(s.cameras,all);}
  fs.rmSync(d,{recursive:true,force:true});}
 // ---- the screens: drawn, nothing cut or overlapping; the QR closes by itself when the file has come; delete asks twice
 const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json'),V={};spec.settings.forEach(s=>{V[s.key]=s.default;});V.hudCarCams='db';
 const p=new SettingsPage({schema:spec.settings,get:k=>V[k],set:(k,v)=>{V[k]=v;},onChange(){}},null,spec.version);p.dataDir=dir;let said=[];
 const draw=live=>{const cv=new Canvas(1600,520),t0=cv.text;said=[];cv.text=function(v,x,y,z,c,o){const w=cv.textWidth(String(v),z,o||{}),l=o&&o.align==='center'?x-w/2:o&&o.align==='right'?x-w:x;said.push([String(v),l,y,w,z]);assert(l>=0&&l+w<=1600&&y<=518,'off the screen: '+v);return t0.apply(cv,arguments);};p.draw(cv,'',live||{});
  const T=cv.targets.filter(a=>!/^tab/.test(a.id));T.forEach((a,i)=>T.slice(i+1).forEach(b=>assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id)));
  said.filter(s=>s[2]>140).forEach((a,i,l)=>l.slice(i+1).forEach(b=>assert(!(a[1]<b[1]+b[3]&&b[1]<a[1]+a[3]&&Math.abs(a[2]-b[2])<Math.min(a[4],b[4])*0.8),'text over text: '+a[0]+' / '+b[0])));return cv;};
 const has=re=>said.some(s=>re.test(s[0])),press=id=>p.layoutActions.find(a=>a.id===id).act(),live=(o,l)=>({navShare:Object.assign({state:'connected',listening:true,urls:[{url:'http://192.168.10.1:18889/'}]},o),vehicleAlerts:{list:l}});
 p.carGo('cgNav','hudCarCams');p.activate();p.open='carCamsFile';draw(live({},{mineOld:{count:1,date:0}}));assert(has(/오래되어|older than/));p.open='carCams';draw();assert(has(/파인뷰/),'the source is named');assert.deepStrictEqual(p.layoutActions.map(a=>a.id),['cams-db','cams-quiet','cams-nav','cams-file']);
 press('cams-quiet');assert.strictEqual(V.hudCarCams,'quiet');assert.strictEqual(p.open,'carCams');press('cams-file');assert.strictEqual(p.open,'carCamsQr');assert(V.camPageUntil>Date.now()+29*60000);
 draw(live({cams:true}));assert(has(/18889\/cams$/));draw(live({}));assert(has(/0\.15\.49/)&&!has(/18889\/cams/),'an older helper is named');draw({});
 assert((await keep(dir,file)).ok);draw(live({cams:true}));assert.strictEqual(p.open,'carCamsFile','it has come');assert.strictEqual(V.camPageUntil,0);
 draw(live({},{mine:{count:m.n,date:0,added:10113,filled:4300}}));assert(has(/\+10,113 .*4,300$/));p.back();assert.strictEqual(p.open,'carCams');draw();V.hudCarCams='nav';draw();press('cams-file');draw();
 V.hudCarCams='db';{const P=path.join(dir,CAMS.PUBLIC),b=Buffer.alloc(28);b.write('RPUB');b[4]=1;b.writeUInt32LE(20270520,8);b.writeUInt32LE(1,12);fs.writeFileSync(P,b);const q={count:1,date:20270520};draw(live({},{mine:{count:m.n,date:0,added:11599,filled:2756},pub:Object.assign({added:1412,gone:1095,changed:138},q)}));assert(has(/\+1,412 .*-1,095 .*138$/)&&has(/\+11,599/));draw(live({},{pubOld:q}));assert(has(/최신|newer/));p.back();draw();press('cams-file');draw();}
 press('cams-delete');assert(fs.existsSync(kept));draw();press('cams-delete');assert(!fs.existsSync(kept)&&!fs.existsSync(path.join(dir,CAMS.PUBLIC)));draw();p.back();assert(!p.open);
 {const T=require(root+'/setup-transfer');assert(!T.exportable||!T.exportable('camPageUntil'));}
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('PASS: a speed camera file of the driver\'s own: read, refused, kept on the car, merged, screens');
})().catch(e=>{console.error(e);process.exit(1);});
