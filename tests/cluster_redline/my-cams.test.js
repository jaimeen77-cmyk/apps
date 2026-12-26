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
   assert.deepStrictEqual(await post(body({id:'1',cams:'ask'})),[200,{for:'1',now:null}]);
   const good=body({id:'2',cams:'put'},zip([{name:'speedcam.bin',data:file},{name:'speedcam.ini',data:Buffer.from('20261201')}],Date.now()));
   assert.deepStrictEqual(await post(good),[200,{for:'2',ok:true,count:mine.length-1,date:20261201}]);const b=fs.readFileSync(path.join(d,CAMS.NAME));
   assert.deepStrictEqual(await post(body({id:'3',cams:'ask'})),[200,{for:'3',now:{count:mine.length-1,date:20261201}}]);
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
 assert.strictEqual(base.n,4);assert(!base.mine);assert([...base.cells.values()].reduce((a,c)=>a+c.length,0)===4,'the list itself is untouched');
 // driving: the added camera shows, not for the other way; gone again with the file
 const drive=(sc,from,dir_,t0)=>{let seen=null;for(let s=0;s<=30;s++){sc.position({lat:lat0+dl(from+dir_*s*20),lon:lon0,at:t0+s},t0+s*1000);const v=sc.tick(t0+s*1000,72);if(v&&v.camera.limit===70)seen=v;}return seen;};
 {const sc=new SC.SpeedCams(mk(list));assert.strictEqual(drive(sc,7600,1,0),null,'the list alone');sc.reset();sc.dir=dir;for(let i=0;i<80;i++)sc.tick(100000+i*100,72);assert.strictEqual(sc.status().mine.added,4+far.length);assert.strictEqual(sc.status().reading,false);
  assert(drive(sc,7600,1,200000),'the added one ahead');sc.reset();assert.strictEqual(drive(sc,8400,-1,300000),null,'not for the other way');sc.reset();
  sc.position({lat:lat0+dl(7700),lon:lon0,at:1},400000);sc.position({lat:lat0+dl(7720),lon:lon0,at:2},401000);assert(sc.tick(401000,72));fs.unlinkSync(kept);sc.position({lat:lat0+dl(7740),lon:lon0,at:3},407000);assert.strictEqual(sc.tick(407000,72),null,'deleted while followed: let go, no crash');assert.strictEqual(sc.status().mine,null);assert.strictEqual(sc.status().cameras,4);}
 // ---- the screens: drawn, nothing cut or overlapping; the QR closes by itself when the file has come; delete asks twice
 const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json'),V={};spec.settings.forEach(s=>{V[s.key]=s.default;});V.hudCarCams='db';
 const p=new SettingsPage({schema:spec.settings,get:k=>V[k],set:(k,v)=>{V[k]=v;},onChange(){}},null,spec.version);p.dataDir=dir;let said=[];
 const draw=live=>{const cv=new Canvas(1600,520),t0=cv.text;said=[];cv.text=function(v,x,y,z,c,o){const w=cv.textWidth(String(v),z,o||{}),l=o&&o.align==='center'?x-w/2:o&&o.align==='right'?x-w:x;said.push([String(v),l,y,w,z]);assert(l>=0&&l+w<=1600&&y<=518,'off the screen: '+v);return t0.apply(cv,arguments);};p.draw(cv,'',live||{});
  const T=cv.targets.filter(a=>!/^tab/.test(a.id));T.forEach((a,i)=>T.slice(i+1).forEach(b=>assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id)));
  said.filter(s=>s[2]>140).forEach((a,i,l)=>l.slice(i+1).forEach(b=>assert(!(a[1]<b[1]+b[3]&&b[1]<a[1]+a[3]&&Math.abs(a[2]-b[2])<Math.min(a[4],b[4])*0.8),'text over text: '+a[0]+' / '+b[0])));return cv;};
 const has=re=>said.some(s=>re.test(s[0])),press=id=>p.layoutActions.find(a=>a.id===id).act(),live=(o,l)=>({navShare:Object.assign({state:'connected',listening:true,urls:[{url:'http://192.168.10.1:18889/'}]},o),vehicleAlerts:{list:l}});
 p.selectTab(3);p.focus=p.keys().indexOf('hudCarCams');p.activate();assert.strictEqual(p.open,'carCams');draw();assert.deepStrictEqual(p.layoutActions.map(a=>a.id),['cams-db','cams-quiet','cams-nav','cams-file']);
 press('cams-quiet');assert.strictEqual(V.hudCarCams,'quiet');assert.strictEqual(p.open,'carCams');press('cams-file');assert.strictEqual(p.open,'carCamsQr');assert(V.camPageUntil>Date.now()+29*60000);
 draw(live({cams:true}));assert(has(/18889\/cams$/));draw(live({}));assert(has(/0\.15\.29/)&&!has(/18889\/cams/),'an older helper is named');draw({});
 assert((await keep(dir,file)).ok);draw(live({cams:true}));assert.strictEqual(p.open,'carCamsFile','it has come');assert.strictEqual(V.camPageUntil,0);
 draw(live({},{mine:{count:m.n,date:0,added:10113,filled:4300}}));assert(has(/^\+10,113$/)&&has(/^4,300$/));p.back();assert.strictEqual(p.open,'carCams');draw();V.hudCarCams='nav';draw();press('cams-file');draw();
 press('cams-delete');assert(fs.existsSync(kept));draw();press('cams-delete');assert(!fs.existsSync(kept));draw();p.back();assert(!p.open);
 {const T=require(root+'/setup-transfer');assert(!T.exportable||!T.exportable('camPageUntil'));}
 // no company is named on the screens or the page
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('PASS: a speed camera file of the driver\'s own: read, refused, kept on the car, merged, screens');
})().catch(e=>{console.error(e);process.exit(1);});
