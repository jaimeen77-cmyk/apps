'use strict';
// redline-lead 0.9.0: services.txt, the car's SOME/IP interface descriptions for the QR page (read only).
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),http=require('http');
const {Services,scan,text,names}=require('../../native/redline-lead/services'),{Share}=require('../../native/redline-lead/share');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'svc-'));
const put=(app,f,o)=>{const d=path.join(root,app,'someipInterfaces');fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,f),typeof o==='string'?o:JSON.stringify(o));};
put('oap_12203','de_bmw_chassis_SteeringAngle.json',{name:'SteeringAngle',serviceId:30002,version:{major:1,minor:2},fields:{ActualSteeringAngleDriver:{}},events:{},methods:{}});
put('oap_12231','de_bmw_chassis_SteeringAngle.json',{name:'SteeringAngle',serviceId:30002,version:{major:1,minor:2},fields:{ActualSteeringAngleDriver:{}}});
put('oap_12247','de_bmw_environmentalmodel_TrafficLightRecognitionFrontCameraLegacy.json',{name:'de.bmw.environmentalmodel.TrafficLightRecognitionFrontCameraLegacy',serviceId:54582,events:{RecognitionTrafficLightCamera:{eventId:32769}}});
put('oap_12247','broken.json','{not json');
put('oap_12247','notes.txt','ignored');
fs.mkdirSync(path.join(root,'other'),{recursive:true});
// a symlink is never followed
const secret=path.join(root,'secret.json');fs.writeFileSync(secret,JSON.stringify({name:'de.bmw.Secret',serviceId:1}));
fs.symlinkSync(secret,path.join(root,'oap_12247','someipInterfaces','link.json'));
const r=scan(root);
assert.strictEqual(r.services.length,2,'one entry an interface, its apps merged');
const st=r.services.find(s=>s.id===30002);assert.strictEqual(st.name,'de.bmw.chassis.SteeringAngle','the file name gives the full name');assert.deepStrictEqual(st.apps,['oap_12203','oap_12231']);assert.strictEqual(st.version,'1.2');
const tl=r.services.find(s=>s.id===54582);assert.deepStrictEqual(tl.events,['RecognitionTrafficLightCamera 0x8001']);
assert.strictEqual(r.bad,2,'the broken file and the refused link counted, not read');assert(!r.services.some(s=>/Secret/.test(s.name)),'no symlink followed');
const t=text(r,0);assert(/de\.bmw\.chassis\.SteeringAngle  0x7532  v1\.2  \[oap_12203, oap_12231\]/.test(t)&&/fields: ActualSteeringAngleDriver/.test(t),t);
assert.deepStrictEqual(names([{name:'a',methodId:2},{x:1}]),['a 0x0002']);
assert.strictEqual(scan(path.join(root,'none')).services.length,0,'no folder: an empty list');
// cached for a minute
let now=1000;const sv=new Services(root,()=>now);const a=sv.read();put('oap_12203','de_bmw_x_New.json',{name:'New',serviceId:9});assert.strictEqual(sv.read(),a);now+=61000;assert(/de\.bmw\.x\.New/.test(sv.read().toString()));
// the page serves it, and it goes into the archive
(async()=>{
 const share=new Share(()=>{},sv);const res=[];
 const call=(u)=>new Promise((ok)=>{const q={method:'GET',url:u},out={code:0,body:Buffer.alloc(0),h:{}};const rr={writeHead:(c,h)=>{out.code=c;out.h=h||{};},end:(b)=>{if(b)out.body=Buffer.from(b);ok(out);}};share.serve(q,rr);});
 const s1=await call('/services.txt');assert.strictEqual(s1.code,200);assert(/SteeringAngle/.test(s1.body.toString()));
 const all=await call('/redline-logs.tar.gz');assert.strictEqual(all.code,200,'the archive has services.txt even with no logs');
 const tar=require('zlib').gunzipSync(all.body);assert.strictEqual(tar.slice(0,12).toString().replace(/\0.*$/,''),'services.txt');
 const page=await call('/');assert(/services\.txt/.test(page.body.toString()));
 void http;void res;
 fs.rmSync(root,{recursive:true,force:true});
 console.log('PASS: redline-lead 0.9.0 services.txt: one line an interface, apps merged, no symlink followed, cached, served and archived');
})().catch(e=>{console.error(e);process.exitCode=1;});
