'use strict';
// 1.3.100: the warning recording (road-log.js) and QR log collection (redline-lead 0.8.0 share.js): a warning writes 5 s
// before and 3 s after, a miss the last 20 s, nothing kept while off; 1.5 MB parts (at most 3 MB); Delete logs; the
// helper gives only the two logs of an app's data folder, never a symlink, and both together as a tar.gz.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),zlib=require('zlib');
const {RoadLog,PART_BYTES}=require('../../apps/cluster_redline/road-log');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'roadlog-'));
const msg=t=>({cam:{at:t,objects:[{id:7,type:3,x:20,y:3.1,mv:2}]},lane:{data:{lines:[{y:1.6,angle:0.2},{y:-1.7,angle:0.1}]}}});
// (1.6.38) a line of its own: the moving-off alert's steps
{const d2=fs.mkdtempSync(path.join(os.tmpdir(),'roadlog-note-')),r=new RoadLog({dir:d2,version:'t'});r.note({why:'depart',stage:'armed',nearest:4.5,raw:{gap:18,unit:4}});
 const l=JSON.parse(fs.readFileSync(path.join(d2,'road-alerts.log'),'utf8').trim());assert.strictEqual(l.why,'depart');assert.strictEqual(l.stage,'armed');assert.strictEqual(l.app,'t');assert.strictEqual(l.raw.unit,4);assert(typeof l.at==='string');
 assert.strictEqual(r.clear(),1,'Delete logs takes it');}
{const r=new RoadLog({dir,version:'t'});for(let t=0;t<=30000;t+=100){r.frame(msg(t),40);if(t===20000)r.warned({kind:'cutin',id:7},t);}
 const L=fs.readFileSync(path.join(dir,'road-alerts.log'),'utf8').trim().split('\n'),h=JSON.parse(L[0]);
 assert.strictEqual(h.why,'cutin');assert.strictEqual(h.frames,81,'5 s before + 3 s after at 10 a second: '+h.frames);assert.strictEqual(JSON.parse(L[1]).t,-5000);
 assert.deepStrictEqual(JSON.parse(L[1]).o,[[7,3,20,3.1,2]]);assert(!/lat|lon/.test(L.join('')),'no position');
 assert(r.miss());const M=fs.readFileSync(path.join(dir,'road-alerts.log'),'utf8').trim().split('\n');const mh=JSON.parse(M[82]);assert.strictEqual(mh.why,'miss');assert.strictEqual(mh.frames,201,'the last 20 s');
 r.stop();assert.strictEqual(r.frames.length,0,'off: nothing kept');
 // parts: past 1.5 MB the file becomes .1
 fs.writeFileSync(path.join(dir,'road-alerts.log'),'x'.repeat(PART_BYTES-100));for(let t=40000;t<=70000;t+=100)r.frame(msg(t),40);r.miss();
 assert(fs.existsSync(path.join(dir,'road-alerts.log.1'))&&fs.statSync(path.join(dir,'road-alerts.log')).size<PART_BYTES,'a new part');
 fs.writeFileSync(path.join(dir,'nav-probe.log'),'n');assert(r.clear(['nav-probe.log'])>=3);assert(!fs.existsSync(path.join(dir,'road-alerts.log'))&&!fs.existsSync(path.join(dir,'nav-probe.log')),'Delete logs');}
{const S=require('../../native/redline-lead/share');
 assert.strictEqual(S.folderOf({dir:'/var/opt/public/oap/oap_12211/data'}),'/var/opt/public/oap/oap_12211/data');
 ['/etc','/var/opt/public/oap/oap_1/data/..','/var/opt/public/oap/oap_1/data/x'].forEach(d=>assert.strictEqual(S.folderOf({dir:d}),null,d));
 assert.strictEqual(S.folderOf({file:'/var/opt/public/oap/oap_3/data/nav-probe.log'}),'/var/opt/public/oap/oap_3/data','0.5.0 form');
 assert.deepStrictEqual(S.FILES,['nav-probe.log','road-alerts.log','economy.log','ar.log','power.log','nav-capture.log','message.log','phone-check.log'],'0.15.0: message.log, 0.13.14: economy.log, 0.13.24: ar.log, 0.14.13: power.log, 0.14.23: nav-capture.log');assert(S.ALLOWED.test('/var/opt/public/oap/oap_3/data/economy.log')&&!S.ALLOWED.test('/var/opt/public/oap/oap_3/data/other.log'));
 fs.writeFileSync(path.join(dir,'secret'),'s');fs.symlinkSync(path.join(dir,'secret'),path.join(dir,'road-alerts.log'));
 assert.strictEqual(S.readPlain(path.join(dir,'road-alerts.log')),null,'a symlink is not followed');
 const sh=new S.Share();sh.dir=dir;fs.writeFileSync(path.join(dir,'nav-probe.log.1'),'old\n');fs.writeFileSync(path.join(dir,'nav-probe.log'),'new\n');
 assert.strictEqual(String(sh.read('nav-probe.log')),'old\nnew\n','the older part first');assert.strictEqual(sh.read('road-alerts.log'),null);assert.strictEqual(sh.read('secret'),null);
 // 0.14.29 (the user): every older part is its own download, on the page and in the archive; Delete logs takes them all
 const put=(n,x)=>fs.writeFileSync(path.join(dir,n),x),get=(u,m)=>{const o={};sh.serve({url:'/'+u,method:m||'GET'},{writeHead(c,h){o.code=c;o.head=h||{};},end(b){o.body=b;}});return o;};
 put('nav-capture.log','n0\n');['1','2','10'].forEach(i=>put('nav-capture.log.'+i,'n'+i+'\n'));put('nav-capture.log.bak','x');put('secret.log.1','x');fs.symlinkSync(path.join(dir,'secret.log.1'),path.join(dir,'nav-capture.log.3'));
 assert.deepStrictEqual(sh.parts()['nav-capture.log'].map(p=>p.file),['nav-capture.log','nav-capture.log.1','nav-capture.log.2','nav-capture.log.10']);assert.strictEqual(sh.sizes()['nav-capture.log'],13);assert.strictEqual(String(sh.read('nav-capture.log')),'n10\nn2\nn1\nn0\n');
 [['nav-capture.log','n0\n'],['nav-capture.log.1','n1\n'],['nav-capture.log.10','n10\n']].forEach(([u,x])=>{const o=get(u);assert.strictEqual(String(o.body),x);assert(o.head['Content-Disposition'].includes('"'+u+'"'));});
 ['nav-capture.log.3','nav-capture.log.4','nav-capture.log.bak','secret.log.1','nav-capture.log.0','../x.log.1'].forEach(u=>assert.strictEqual(get(u).code,404,u));
 // (1.7.92) one row a log on the page, its older parts in the zip with it
 {const h=String(get('').body);assert.strictEqual(h.split('value="nav-capture.log"').length,2);assert(!h.includes('nav-probe.log')&&!h.includes('nav-capture.log.')&&!h.includes('secret'));
  const z=get('pick?f=nav-capture.log').body.toString('latin1');['nav-capture.log','nav-capture.log.1','nav-capture.log.2','nav-capture.log.10'].forEach(u=>assert(z.includes(u+'PK'),u));assert(!z.includes('log.3')&&!z.includes('log.bak')&&!z.includes('secret'));
  const a=zlib.gunzipSync(get('redline-logs.tar.gz').body).toString('latin1');['nav-capture.log.1','nav-capture.log.2','nav-capture.log.10','nav-probe.log.1'].forEach(u=>assert(a.includes(u+'\0'),u));}
 {const d3=fs.mkdtempSync(path.join(os.tmpdir(),'roadlog-clear-'));['road-alerts.log','road-alerts.log.1','nav-capture.log','nav-capture.log.1','nav-capture.log.4','nav-capture.log.12','nav-capture.log.bak','keep.log.1'].forEach(n=>fs.writeFileSync(path.join(d3,n),'x'));
  new RoadLog({dir:d3}).clear(['nav-capture.log']);assert.deepStrictEqual(fs.readdirSync(d3).sort(),['keep.log.1','nav-capture.log.bak']);}
 // 1.6.104 (the user): Delete logs deletes every log the helper's page can give, whatever is still on the screen
 {const lead=path.join(__dirname,'../../native/redline-lead/share.js'),w=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8'),given=/const FILES = \[([^\]]*)\]/.exec(fs.readFileSync(lead,'utf8'))[1].match(/[a-z-]+\.log/g),others=/roadLog\.clear\(\[([^\]]*)\]\)/.exec(w)[1].match(/[a-z-]+\.(log|txt)/g);
  assert(given.includes('road-alerts.log')&&given.includes('message.log'));const d4=fs.mkdtempSync(path.join(os.tmpdir(),'roadlog-all-'));given.forEach(n=>['','.1','.2'].forEach(p=>fs.writeFileSync(path.join(d4,n+p),'x')));fs.writeFileSync(path.join(d4,'driver-profiles.json'),'{}');
  new RoadLog({dir:d4}).clear(others);assert.deepStrictEqual(fs.readdirSync(d4),['driver-profiles.json']);fs.rmSync(d4,{recursive:true,force:true});}
 const t=S.tar([{name:'nav-probe.log',data:sh.read('nav-probe.log')}]);assert.strictEqual(t.length%512,0);assert.strictEqual(t.toString('ascii',257,262),'ustar');assert(zlib.gunzipSync(zlib.gzipSync(t)).equals(t));}
fs.rmSync(dir,{recursive:true,force:true});
console.log('PASS: warning recording (5 s + 3 s, a miss 20 s, no position, 1.5 MB parts, Delete logs); helper 0.8.0 share: two logs of an app folder only, no symlink, older part first, tar.gz');
