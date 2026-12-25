'use strict';
// (1.6.43, helper 0.14.27) the settings to a phone and back, and the problem report: the files, the helper's two pages,
// the three screens. Usage: node setup-transfer.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),zlib=require('zlib'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),repo=path.join(__dirname,'../..');
const ST=require(root+'/setup-transfer'),RP=require(root+'/report'),{DEFAULTS,settings}=require(root+'/policy'),{SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
const {Share}=require(path.join(repo,'native/redline-lead/share')),SET=require(path.join(repo,'native/redline-lead/setup'));
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'redline-setup-'));
function page(saved){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,saved);let writes=0;
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>{writes++;Object.assign(v,o);}};const p=new SettingsPage(st,()=>{},'1.6.43');p.dataDir=dir;p.tab=4;return {p,v,writes:()=>writes};}
const fav=JSON.stringify({version:1,savedAt:1,values:{hudDesign:'rl-aux'}});
const mine={hudDesign:'rl-standard',engineProfile:'diesel',hudHeadwayCorrection:15,shiftGoal:'eco',favorite2:fav,greetBrief:'off',driverProfiles:'on',_outputsV:1,launchBest:'x'};
(async()=>{
 // ---- export
 const A=page(mine);A.p.favBottom(0);assert.strictEqual(A.p.open,'setupOut');assert(A.v.setupPageUntil>Date.now());
 const text=fs.readFileSync(path.join(dir,ST.OUT),'utf8'),file=JSON.parse(text);
 Object.keys(mine).filter(k=>!/^_|launch/.test(k)).forEach(k=>assert.strictEqual(file.values[k],mine[k],k));
 const bad=Object.keys(file.values).filter(k=>/^_|Until$|[a-z]At$|^appEnabled$|^launchBest|^launchRuns|[nN]ame|Lat$|Lon$|myPicIds|^bc(Index|Common|Cluster)$|navShare|roadLog$/.test(k));assert.deepStrictEqual(bad,[],'nothing of the run, the place or names');
 assert(!('favorite1' in file.values),'an empty favourite is not written');
 A.p.back();assert.strictEqual(A.p.open,null);assert.strictEqual(A.v.setupPageUntil,0,'left: the page closes');assert.strictEqual(A.p.focus,20);
 // ---- the file checked
 const keys=ST.keys(spec.settings,DEFAULTS),def=k=>A.p.setupDefault(k);
 assert.strictEqual(ST.parse('{',keys,def).error,'not_setup');assert.strictEqual(ST.parse('{"kind":"x","values":{}}',keys,def).error,'not_setup');
 const odd=ST.parse(JSON.stringify({kind:ST.KIND,values:{hudDesign:5,appEnabled:false,nope:1,__proto__x:1,favorite1:'{broken',favorite3:fav,engineProfile:'m'}}),keys,def);assert.deepStrictEqual(odd.values,{favorite3:fav,engineProfile:'m'},'unknown keys and wrong kinds left out');
 // ---- import: overwrite, the car's own kept
 fs.writeFileSync(path.join(dir,ST.IN),text);
 const B=page({hudDesign:'rl-gg',engineProfile:'petrol',hudHeadwayCorrection:0,favorite1:fav,sportHudOutput:'off',appEnabled:true});B.p.favBottom(1);assert.strictEqual(B.p.open,'setupIn');
 assert(B.p.setupApply('over'));assert.strictEqual(B.writes(),1,'one write');assert.strictEqual(B.v.hudDesign,'rl-standard');assert.strictEqual(B.v.shiftGoal,'eco');assert.strictEqual(B.v.favorite2,fav);assert.strictEqual(B.v.favorite1,fav,'not in the file: stays');
 assert.strictEqual(B.v.engineProfile,'petrol','this car\'s own');assert.strictEqual(B.v.hudHeadwayCorrection,0);assert.strictEqual(B.v.appEnabled,true);assert.strictEqual(B.v._outputsV,undefined);
 assert.strictEqual(B.p.setupApply('over'),false,'the same again: nothing to change');
 // ---- undo
 assert(B.p.setupApply('undo'));assert.strictEqual(B.v.hudDesign,'rl-gg');assert.strictEqual(B.v.sportHudOutput,'off');assert(!B.v.favorite2,'the favourite it brought is gone');assert.strictEqual(B.v.favorite1,fav);assert.strictEqual(settings(B.v).shiftGoal,'accel');
 assert.strictEqual(B.p.setupApply('undo'),false,'once');
 // ---- wipe: two presses, the favourites too, the car's own values from the file when asked
 B.p.setupKeepCar=false;assert.strictEqual(B.p.setupApply('wipe'),false);assert.strictEqual(B.v.hudDesign,'rl-gg','the first press only asks');assert(B.p.setupApply('wipe'));
 assert.strictEqual(B.v.favorite1,'');assert.strictEqual(B.v.engineProfile,'diesel');assert.strictEqual(B.v.hudHeadwayCorrection,15);
 // the exact setup: exporting now gives the same values
 assert.deepStrictEqual(B.p.setupNow().values,file.values,'delete all then import: the other car\'s setup exactly');
 // no folder for Undo: nothing is changed
 {const C=page({hudDesign:'rl-gg'});const w=ST.write;ST.write=()=>{throw new Error('ENOSPC');};try{assert.strictEqual(C.p.setupApply('over'),false);assert.strictEqual(C.v.hudDesign,'rl-gg');}finally{ST.write=w;}}

 // ---- report
 const R=page(mine);R.v.navShare='on';R.p.open='qrLogs';R.p.openReport();assert.strictEqual(R.p.makeReport(),false,'a symptom first');
 fs.writeFileSync(path.join(dir,'redline-events.log'),'2026-12-01T00:00:00Z nav event 0x1 (to destination 12.3 km)\n2026-12-01T00:00:01Z nav guide x\n2026-12-01T00:00:02Z HUD: shown\n');
 R.p.reportSymptom='blank';R.p.liveState={rpm:900,gear:'P',position:{lat:37.5,lon:127.0},driver:{name:'Hong'},music:{title:'Song'},navShare:{state:'connected',version:'0.14.27',position:{map:{lat:37.5}}},auxiliary:{sources:[{field:'x',available:true,received:3}]}};
 assert(R.p.makeReport());const rep=fs.readFileSync(path.join(dir,RP.NAME),'utf8');
 ['symptom: blank','helper 0.14.27','engineProfile = "diesel"','x: offered · 3','HUD: shown'].forEach(x=>assert(rep.includes(x),x));const bare=rep.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g,'');['37.5','Hong','Song','destination','nav guide'].forEach(x=>assert(!bare.includes(x),'not in a report: '+x));   // (a time can end in :37.5)

 // ---- the helper's pages
 class Sub extends EventEmitter{}
 const share=new Share(()=>{});share.dir=dir;share.on=true;
 const req=(method,u,body)=>new Promise((res,rej)=>{const q=http.request({port,method,path:u,agent:false},r=>{const b=[];r.on('data',d=>b.push(d));r.on('end',()=>res({code:r.statusCode,h:r.headers,b:Buffer.concat(b)}));});q.on('error',rej);q.end(body);});
 const server=http.createServer((q,r)=>share.serve(q,r));await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 try{
  for(const u of ['/setup/file','/report/file'])assert.strictEqual((await req('GET',u)).code,403,u+' while its screen is closed');assert.strictEqual((await req('POST','/setup/upload',text)).code,403);
  share.setup=true;let r=await req('GET','/setup');assert(/내려받기/.test(r.b.toString()));r=await req('GET','/setup/file');assert.strictEqual(r.b.toString(),text);assert(/attachment; filename="redline-setup-\d{4}\.json"/.test(r.h['content-disposition']));
  assert.strictEqual((await req('GET','/report/file')).code,403,'the report stays closed');
  fs.unlinkSync(path.join(dir,ST.IN));assert.strictEqual((await req('POST','/setup/upload','hello')).code,400);assert.strictEqual((await req('POST','/setup/upload',Buffer.alloc(600*1024,32))).code,413);assert(!fs.existsSync(path.join(dir,ST.IN)));
  assert.strictEqual((await req('POST','/setup/upload',text)).code,200);assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dir,ST.IN),'utf8')),file);
  // through a link: the link is replaced, what it points at is not written
  const victim=path.join(dir,'victim');fs.writeFileSync(victim,'keep');fs.unlinkSync(path.join(dir,ST.IN));fs.symlinkSync(victim,path.join(dir,ST.IN));assert.strictEqual((await req('POST','/setup/upload',text)).code,200);assert.strictEqual(fs.readFileSync(victim,'utf8'),'keep');assert(fs.lstatSync(path.join(dir,ST.IN)).isFile());
  assert.strictEqual((await req('GET','/setup/../settings.json')).code,404);
  share.setup=false;share.report=true;r=await req('GET','/report/file');assert.strictEqual(r.code,200);assert(/redline-report-\d{4}-\d{4}\.zip/.test(r.h['content-disposition']));
  // the zip opens: python checks the CRC too
  const z=path.join(dir,'r.zip');fs.writeFileSync(z,r.b);const out=require('child_process').execFileSync('python3',['-I','-c','import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(z.namelist());print(z.read("report.txt").decode())',z]).toString();assert(/report\.txt/.test(out)&&out.includes('symptom: blank'));
 }finally{server.close();}
 share.sync(false);

 // ---- the screens: drawn, nothing cut, back
 const calls=[],draw=(p,id)=>{const cv=new Canvas(1600,520),text0=cv.text;calls.length=0;cv.text=function(v,x,y,z,c,o){const w=cv.textWidth(String(v),z,o||{}),l=o&&o.align==='center'?x-w/2:o&&o.align==='right'?x-w:x;calls.push(String(v));assert(l>=0&&l+w<=1600&&y<=518,id+' off the screen: '+v);return text0.apply(this,arguments);};p.draw(cv,null,p.live||null);return cv;};
 const st=what=>({navShare:Object.assign({state:'connected',listening:true,urls:[{url:'http://192.168.10.1:18889/'}],setup:false,report:false},what)});
 {const p=page(mine).p;p.live=st({setup:true});draw(p,'fav');p.favBottom(0);draw(p,'out');assert(calls.some(v=>/18889\/setup$/.test(v)),'the QR\'s address');p.back();p.favBottom(1);draw(p,'in');assert(p.layoutActions.some(t=>t.id==='setup-over'));p.layoutActions.find(t=>t.id==='setup-keep').act();assert.strictEqual(p.setupKeepCar,false);p.back();
  p.open='qrLogs';draw(p,'qr');p.layoutActions.find(t=>t.id==='qrlog-report').act();assert.strictEqual(p.open,'report');p.live=st({report:true});draw(p,'rep');assert(!calls.some(v=>/18889\/report/.test(v)),'no QR before the file');
  p.layoutActions.find(t=>t.id==='report-alert').act();p.layoutActions.find(t=>t.id==='report-make').act();draw(p,'rep2');assert(calls.some(v=>/18889\/report$/.test(v)));p.back();assert.strictEqual(p.open,'qrLogs');assert.strictEqual(p.settings.get('reportPageUntil'),0);
  p.open='report';p.live={navShare:{state:'connected',listening:true,urls:[{url:'http://1.2.3.4:18889/'}]}};draw(p,'old');assert(calls.some(v=>/0\.14\.27/.test(v)),'an older helper is named');}
 fs.rmSync(dir,{recursive:true,force:true});
 console.log('PASS: settings export / import (overwrite, delete all, undo, this car\'s values), problem report, the helper\'s pages closed unless asked');
})().catch(e=>{console.error(e);process.exit(1);});
