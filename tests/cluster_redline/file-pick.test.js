'use strict';
// 1.7.92 / helper 0.15.75 (the user: "merge the download screens: choose the report and the other files"): one phone page for the
// problem report and the logs, what is ticked in one zip, closed while neither screen asks for it. Usage: node file-pick.test.js <built stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http'),cp=require('child_process'),lead=path.join(__dirname,'../../native/redline-lead');
const {Share}=require(lead+'/share'),PICK=require(lead+'/pick'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'pick-'));
const comp=JSON.parse(fs.readFileSync(lead+'/component.json','utf8'));assert(comp.files.some(f=>f.path==='pick.js'),'installed with the helper');
(async()=>{
 const share=new Share(()=>{},{read:()=>Buffer.from('services')});share.dir=dir;share.logs=false;
 const server=http.createServer((q,r)=>share.serve(q,r));await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 const get=(u,method)=>new Promise((res,rej)=>{http.request({port,path:u,method:method||'GET',agent:false},r=>{const b=[];r.on('data',d=>b.push(d));r.on('end',()=>res({code:r.statusCode,h:r.headers,b:Buffer.concat(b),t:Buffer.concat(b).toString()}));}).on('error',rej).end();});
 const unzip=b=>{const z=path.join(dir,'z.zip');fs.writeFileSync(z,b);const o=cp.execFileSync('python3',['-I','-c','import zipfile,sys,json;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(json.dumps({n:z.read(n).decode() for n in z.namelist()}))',z]).toString();fs.unlinkSync(z);return JSON.parse(o);};
 try{
  fs.writeFileSync(path.join(dir,'report.txt'),'the report');fs.writeFileSync(path.join(dir,'nav-capture.log'),'new');fs.writeFileSync(path.join(dir,'nav-capture.log.1'),'older');fs.writeFileSync(path.join(dir,'settings.json'),'private');
  // closed: no file named, none given
  for(const u of ['/','/report']){const r=await get(u);assert.strictEqual(r.code,200);assert(/꺼져 있습니다/.test(r.t)&&!/checkbox/.test(r.t),u);}
  assert.strictEqual((await get('/pick?f=report.txt&f=nav-capture.log')).code,302);assert.strictEqual((await get('/nav-capture.log')).code,404);
  // either screen opens the same page, with the report ticked
  const pages=[];for(const k of ['logs','report']){share.logs=share.report=false;share[k]=true;pages.push((await get(k==='logs'?'/':'/report')).t);
   const r=await get('/pick?f=report.txt&f=nav-capture.log&f=services.txt');assert.strictEqual(r.code,200);assert(/redline-files-\d{4}-\d{4}\.zip/.test(r.h['content-disposition']));
   assert.deepStrictEqual(unzip(r.b),{'report.txt':'the report','services.txt':'services','nav-capture.log':'new','nav-capture.log.1':'older'},k);}
  assert.strictEqual(pages[0],pages[1]);assert(/value="report\.txt" checked/.test(pages[0])&&/value="nav-capture\.log">/.test(pages[0])&&/value="services\.txt">/.test(pages[0]));assert(!/value="(ar|power|economy|message)\.log"/.test(pages[0]),'only the logs there are');assert(!/probe\.txt/.test(pages[0]));
  // the report alone keeps its name and has nothing else in it
  {const r=await get('/pick?f=report.txt');assert(/redline-report-\d{4}-\d{4}\.zip/.test(r.h['content-disposition']));assert.deepStrictEqual(unzip(r.b),{'report.txt':'the report'});}
  // nothing but the page's own names
  for(const u of ['/pick','/pick?f=','/pick?f=settings.json','/pick?f=..%2Fsettings.json','/pick?f=../report.txt','/pick?f=nav-capture.log.1','/pick?f=ar.log'])assert.strictEqual((await get(u)).code,302,u);assert.strictEqual((await get('/pick?f=report.txt','POST')).code,405);
  // no report yet: said how to make one
  fs.unlinkSync(path.join(dir,'report.txt'));{const t=(await get('/')).t;assert(/신고 파일 묶기/.test(t)&&!/report\.txt/.test(t));}
  share.probeText=()=>'probe';assert.deepStrictEqual(unzip((await get('/pick?f=probe.txt')).b),{'probe.txt':'probe'});
  // a link out of the folder is not followed
  fs.symlinkSync('/etc/hostname',path.join(dir,'report.txt'));assert.strictEqual((await get('/pick?f=report.txt')).code,302);
 }finally{server.close();fs.rmSync(dir,{recursive:true,force:true});}
 console.log('PASS: one phone page for the report and the logs: chosen files in one zip, closed unless asked, no other file');
})().catch(e=>{console.error(e);process.exit(1);});
