'use strict';
// 1.4.53 / redline-lead 0.13.0: GIFs from a phone for My GIFs. The helper's page (share.js + gifs.js) takes GIFs only
// while the app asks ({gif: true}), keeps them in <data>/phone-gifs/ (safe names, GIFs only, the limits), lists them
// with the scenes using them, serves and deletes them; the logs stay closed without {logs: true}. The app lists them
// first in My GIFs ('phone:<name>'), copies them like the GIF player's, and the settings screens draw (QR, thumbnails).
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),repo=path.resolve(__dirname,'../..'),fx=path.join(__dirname,'fixtures');
const G=require(path.join(repo,'native/redline-lead/gifs')),{Share}=require(path.join(repo,'native/redline-lead/share'));
const gif=fs.readFileSync(path.join(fx,'pattern-64x36.gif')),big=fs.readFileSync(path.join(fx,'big-640x360-60f.gif'));

// names and checks
assert.strictEqual(G.safeName('My Car!.GIF'),'My_Car_.gif');assert.strictEqual(G.safeName('../../etc/passwd'),'passwd.gif');
assert.strictEqual(G.safeName('..'),null);assert.strictEqual(G.safeName('드리프트.gif'),'드리프트.gif');assert.strictEqual(G.safeName('%2e%2e%2fx.gif'),'x.gif');
assert.deepStrictEqual(G.gifInfo(gif),{w:64,h:36});assert.strictEqual(G.refuse(Buffer.from('not a gif at all')),'not_gif');
{const b=Buffer.from(gif);b.writeUInt16LE(641,6);assert.strictEqual(G.refuse(b),'too_big');}
assert.strictEqual(G.refuse(Buffer.concat([gif,Buffer.alloc(G.MAX_BYTES)])),'too_large');assert.strictEqual(G.refuse(big),null,'640 x 360: fine');

const req=(port,method,p,body)=>new Promise((res,rej)=>{const q=http.request({host:'127.0.0.1',port,method,path:p,agent:false},(r)=>{const parts=[];r.on('data',d=>parts.push(d));r.on('end',()=>res({code:r.statusCode,type:r.headers['content-type'],body:Buffer.concat(parts)}));});q.on('error',rej);if(body)q.write(body);q.end();});
(async()=>{
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'phone-gifs-'));
 const share=new Share(()=>{});share.dir=data;share.logs=false;share.gif=false;
 const server=http.createServer((q,r)=>share.serve(q,r));await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 try{
  // closed: the page says where to open it, uploads refused, the logs closed too
  let r=await req(port,'GET','/gif');assert.strictEqual(r.code,200);assert(/휴대폰으로 올리기/.test(r.body.toString()),'how to open it');assert(/href="\/"/.test(r.body.toString()),'the Logs tab');
  r=await req(port,'POST','/gif/upload?n=a.gif',gif);assert.strictEqual(r.code,403);assert(!fs.existsSync(path.join(data,'phone-gifs')));
  r=await req(port,'GET','/nav-probe.log');assert.strictEqual(r.code,404,'no logs without logs: true');
  r=await req(port,'GET','/');assert(/QR 로그 수집이 꺼져/.test(r.body.toString())&&/href="\/gif"/.test(r.body.toString()),'the logs page: off, with the My GIFs tab');
  // open: upload, list (with the scenes using it), serve, refuse, delete
  share.gif=true;share.used={drive:'phone:car.gif',stop:'phone:car.gif',reverse:'gp-1'};
  r=await req(port,'GET','/gif');assert(/type="file"/.test(r.body.toString())&&/multiple/.test(r.body.toString()),'the upload page');
  r=await req(port,'POST','/gif/upload?n='+encodeURIComponent('car.gif'),gif);assert.strictEqual(r.code,200);assert.deepStrictEqual(JSON.parse(r.body),{ok:true,name:'car.gif'});
  r=await req(port,'POST','/gif/upload?n=big.gif',big);assert.strictEqual(r.code,200);
  r=await req(port,'POST','/gif/upload?n=x.gif',Buffer.from('<html>'));assert.deepStrictEqual(JSON.parse(r.body),{error:'not_gif'});
  r=await req(port,'POST','/gif/upload?n=huge.gif',Buffer.concat([gif,Buffer.alloc(G.MAX_BYTES)]));assert.strictEqual(r.code,413);
  r=await req(port,'POST','/gif/upload?n=..%2F..%2Fevil.gif',gif);assert.deepStrictEqual(JSON.parse(r.body),{ok:true,name:'evil.gif'},'kept inside the folder');
  assert(!fs.existsSync(path.join(data,'..','evil.gif')));
  r=await req(port,'GET','/gif/list');const v=JSON.parse(r.body);
  assert.deepStrictEqual(v.files.map(f=>f.name).sort(),['big.gif','car.gif','evil.gif']);assert.deepStrictEqual(v.used,{'car.gif':['drive','stop']});
  assert.deepStrictEqual(v.files.find(f=>f.name==='car.gif').w,64);
  r=await req(port,'GET','/gif/file?n=car.gif');assert.strictEqual(r.type,'image/gif');assert(r.body.equals(gif));
  r=await req(port,'GET','/gif/file?n=..%2Fx');assert.strictEqual(r.code,404);
  assert.strictEqual(share.status().gif.count,3);assert.strictEqual(share.status().logs,false);
  r=await req(port,'POST','/gif/delete?n=evil.gif');assert.strictEqual(r.code,200);assert(!fs.existsSync(path.join(data,'phone-gifs','evil.gif')));
  r=await req(port,'POST','/gif/delete?n=..%2Fphone-gifs');assert.strictEqual(r.code,404);
  // a link planted in the folder is not followed
  try{fs.symlinkSync('/etc/hostname',path.join(data,'phone-gifs','link.gif'));r=await req(port,'GET','/gif/file?n=link.gif');assert.strictEqual(r.code,404,'a link: not served');}catch(e){if(e.code!=='EPERM')throw e;}
  try{fs.unlinkSync(path.join(data,'phone-gifs','link.gif'));}catch(e){}
  // the command: logs only with QR log collection, gif only with the QR screen, the scenes in use
  share.sync=Share.prototype.sync;
  {const s2=new Share(()=>{});s2.server={close(){}};s2.sync(true,{share:true,dir:'/var/opt/public/oap/oap_1/data',logs:false,gif:true,gifUsed:{drive:'phone:a.gif'}});
   assert.strictEqual(s2.logs,false);assert.strictEqual(s2.gif,true);assert.deepStrictEqual(s2.used,{drive:'phone:a.gif'});
   s2.sync(true,{share:true,dir:'/var/opt/public/oap/oap_1/data'});assert.strictEqual(s2.logs,true,'an older app: the logs as before');assert.strictEqual(s2.gif,false);s2.server=null;}

  // the app: phone GIFs first ('phone:<name>'), copied from the folder; a deleted one reported missing
  const MPS=require(root+'/my-picture-source'),MP=require(root+'/my-picture');
  const list=MPS.phoneList(data);assert.deepStrictEqual(list.map(f=>f.id).sort(),['phone:big.gif','phone:car.gif']);assert(list.every(f=>f.phone));
  assert.deepStrictEqual([list.find(f=>f.name==='big.gif').width,list.find(f=>f.name==='big.gif').height],[640,360]);
  const all=await new Promise(res=>MPS.listAll(data,(e,f)=>res({e,f})));assert(all.f.length>=2&&all.f.slice(0,2).every(f=>f.phone),'phone GIFs first, even with the GIF player not running');
  fs.mkdirSync(path.join(data,'my-pictures'));
  let out=await new Promise(res=>MPS.fetchChosen(data,{drive:'phone:big.gif',stop:'phone:car.gif',reverse:'phone:gone.gif'},res));
  assert(out.drive.ok&&out.stop.ok,'copied from the phone folder');assert.deepStrictEqual([out.drive.w,out.drive.h],[320,180]);assert.deepStrictEqual(out.reverse,{error:'missing'});
  assert.strictEqual(MPS.phoneFile(data,'phone:../x.gif'),null);
  // the settings screens: My GIFs (phone rows, thumbnails, the QR button) and its QR screen
  const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),D=require(root+'/display-config');
  const spec=JSON.parse(fs.readFileSync(root+'/kit/app-spec.json','utf8')),vals={};spec.settings.forEach(s=>vals[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(vals[k]===undefined)vals[k]=D.defaults[k];});
  vals.myPicIds=JSON.stringify({drive:'phone:big.gif',stop:'phone:car.gif'});
  const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,x)=>{vals[k]=x;},setMany:o=>Object.assign(vals,o),onChange(){}},()=>{},'test');page.dataDir=data;
  MP.setDir(data);MP.scan(0,true);page.open='myPic';page.myPic={state:'ready',files:list};
  const texts=[];const cv=new Canvas(1600,520),t0=cv.text;cv.text=function(s){texts.push(String(s));return t0.apply(this,arguments);};page.draw(cv,'',{});
  assert(texts.some(s=>/big\.gif/.test(s)),'a phone GIF in its row');
  const tg=cv.targets||page.layoutActions;const ids=page.layoutActions.map(a=>a.id);assert(ids.includes('mypic-phone')&&ids.includes('mypic-fetch')&&!ids.includes('mypic-next'));
  page.layoutActions.forEach((a,i)=>page.layoutActions.slice(i+1).forEach(b=>assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id)));void tg;
  {let lit=0;for(let y=192;y<228;y++)for(let x=1050;x<1116;x++){const p=(y*1600+x)*4;if(cv.d[p]+cv.d[p+1]+cv.d[p+2]>120)lit++;}assert(lit>100,'the drive row\'s thumbnail drawn');}
  const before=Date.now();page.layoutActions.find(a=>a.id==='mypic-phone').act();assert.strictEqual(page.open,'myPicQr');assert(vals.gifPageUntil>=before+29*60000,'open for 30 minutes');
  const live={navShare:{state:'connected',listening:true,urls:[{iface:'wlan_bridge',url:'http://192.168.1.1:18889/'}],gif:{on:true,count:2,bytes:300000}}};
  const t2=[];const cv2=new Canvas(1600,520),t1=cv2.text;cv2.text=function(s){t2.push(String(s));return t1.apply(this,arguments);};page.draw(cv2,'',live);
  assert(t2.some(s=>s===':18889/gif'),'the GIF page\'s address');assert(t2.some(s=>/(min left|분 남음)/.test(s)));
  {let black=0;for(let y=120;y<300;y++)for(let x=1200;x<1400;x++)if(cv2.d[(y*1600+x)*4]<40)black++;assert(black>1000,'a QR drawn');}
  page.layoutActions.find(a=>a.id==='mypicqr-close').act();assert.strictEqual(vals.gifPageUntil,0);assert.strictEqual(page.open,'myPic');
  page.open='myPicQr';page.back();assert.strictEqual(page.open,'myPic','Back: to My GIFs');
  // the worker asks for the page while it is open, the logs only with QR log collection, the scenes it uses
  const wsrc=fs.readFileSync(root+'/worker.js','utf8');['config.gifPageUntil > Date.now()','cmd.share = shareOn || pageOn','cmd.logs = shareOn','cmd.gif = gifOn','cmd.gifUsed = ids'].forEach(x=>assert(wsrc.includes(x),x));
  console.log('PASS: phone GIFs: only while asked, GIFs only, safe names and limits, list / serve / delete, logs kept closed, listed first and copied in My GIFs, QR screen and thumbnails');
 }finally{server.close();}
})().catch(e=>{console.error(e);process.exit(1);});
