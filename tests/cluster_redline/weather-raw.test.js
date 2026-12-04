'use strict';
// 1.4.28 (the user: weather from what the head unit has): the car's weather recognition (RecognitionWeather of
// de.bmw.environmentalmodel.environmentalconditions.Weather, in the car's service list) is read and shown as received
// (QR log collection), with every different value counted, and written with each frame of the warning recording.
// Usage: node weather-raw.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {WeatherRecognition,IFACE,FIELD}=require(root+'/weather-recognition'),{RoadLog}=require(root+'/road-log'),{SettingsPage}=require(root+'/settings-ui');
const spec=require(root+'/kit/app-spec.json');
assert.strictEqual(IFACE,'de.bmw.environmentalmodel.environmentalconditions.Weather');assert.strictEqual(FIELD,'RecognitionWeather');
// the app asks for it, optional (a car without it builds and runs as before)
{const app=JSON.parse(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/app.json'),'utf8')),s=app.signals[IFACE];assert(s&&s._optional&&s.RecognitionWeather==='rs','declared, optional');}
// the values as they come, each different one counted (at most 8)
{const w=new WeatherRecognition();w.sample({weather:'DRY',quality:3},0);w.sample({weather:'DRY',quality:3},100);w.sample({weather:'RAIN',quality:2},200);
 const s=w.status();assert.strictEqual(s.received,3);assert.strictEqual(s.raw,'{"weather":"RAIN","quality":2}');assert.deepStrictEqual(s.values,{'{"weather":"DRY","quality":3}':2,'{"weather":"RAIN","quality":2}':1});
 for(let i=0;i<20;i++)w.sample({n:i},300+i);assert(Object.keys(w.status().values).length<=8,'at most 8 kept');
 w.sample({long:'x'.repeat(500)},1000);assert(w.status().raw.length<=201,'a long value cut');}
// the screen (QR log collection): each state, the value as received
{const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 const line=w=>page.weatherStatus.call(Object.assign(Object.create(page),{liveState:{weather:w}}));
 assert(/(not in this car's software|이 차 소프트웨어에 없음)/.test(line({state:'not_installed'})));
 assert(/instance 1/.test(line({state:'error',error:'no instance 1'})),'the error text');
 assert(/(not offered by the car|차가 제공 안 함)/.test(line({state:'subscribed',available:false,received:0})));
 const got=line({state:'subscribed',received:12,raw:'{"weather":"RAIN"}',values:{'{"weather":"DRY"}':10,'{"weather":"RAIN"}':2}});assert(/12/.test(got)&&/weather:RAIN/.test(got)&&/2 /.test(got),'received, the value, 2 values: '+got);}
// the warning recording writes it
{const files={};const fsx={statSync:f=>{if(!(f in files))throw new Error('none');return {size:files[f].length};},appendFileSync:(f,t)=>{files[f]=(files[f]||'')+t;},renameSync(){},unlinkSync(){}};
 const log=new RoadLog({fs:fsx,dir:'/d',clock:()=>0});log.frame({light:{at:1000,data:{id:63,arrow:15,dir:15,color:15,status:15}}},30,{wx:['subscribed',4,'{"weather":"RAIN"}']});log.miss();
 const ls=files['/d/road-alerts.log'].trim().split('\n').map(l=>JSON.parse(l));assert(/wx: \[weather recognition/.test(ls[0].keys));assert.deepStrictEqual(ls[1].wx,['subscribed',4,'{"weather":"RAIN"}']);}
// the worker subscribes to it and hands its state to the screen and the recording
{const src=fs.readFileSync(root+'/worker.js','utf8');assert(/signals\.watch\(WX\.IFACE/.test(src)&&/weather: Object\.assign\(\{ state:/.test(src)&&/wx: weather\.raw \?/.test(src));}
// (1.5.27, the user) the weather screen: what the car sends now, small under the camera line (the helper's bytes read)
{const values={};spec.settings.forEach((x)=>values[x.key]=x.default);const p=new SettingsPage({schema:spec.settings,get:(k)=>values[k],set:(k,v)=>{values[k]=v;}},null,'t');
 p.liveState={parkDistance:{helper:{child:'running',values:{RecognitionWeather:{n:42,hex:'ff0000'}}}}};const t=p.weatherRaw();assert(/ff 00 00/.test(t)&&/rain|비/i.test(t)&&/42/.test(t),t);
 p.liveState={weather:{received:3,raw:'{"x":1}'}};assert(/x:1/.test(p.weatherRaw())&&/3$/.test(p.weatherRaw()));p.liveState=null;assert(p.weatherRaw().length>0);
 const said=[];p.open='weather';const {Canvas}=require(root+'/kit/canvas'),cv=new Canvas(1600,520),old=cv.text.bind(cv);cv.text=(t,...r)=>{said.push(String(t));return old(t,...r);};p.draw(cv,'',null);assert(said.some((t)=>t===p.weatherRaw()),'on the weather screen');}
console.log('PASS: the car\'s weather recognition: declared optional, read as received (each different value counted), on the QR log screen in each state, in the warning recording, under the weather screen\'s camera line');
