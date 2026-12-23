'use strict';
// 1.6.59, value check: the car's own camera events against the public list (cam-check.js), in road-alerts.log
const assert=require('assert'),{CamCheck}=require('../../apps/cluster_redline/cam-check'),{decode,VehicleAlerts}=require('../../apps/cluster_redline/vehicle-alerts');
const lat0=37.5,lon0=127,dl=m=>m/110540;
const mk=rows=>{const b=Buffer.alloc(rows.length*13);rows.forEach((r,k)=>{b.writeInt32LE(Math.round(r[0]*1e6),k*13);b.writeInt32LE(Math.round(r[1]*1e6),k*13+4);b[k*13+8]=r[2];b[k*13+9]=0;b[k*13+12]=r[3];});return {b64:b.toString('base64'),record:13,count:rows.length};};
const reply=(m,limit)=>({GuidanceEventListError:0,viewContent:[{eventsInView:m===null?[]:[{speedCamera:{formattedDistance:{rawDistance:m,unit:'METER',distance:String(m)},speedCameraInfo:{type:3,streetName:'secret road',latitude:37.123456},speedLimitAssistInfo:{value:{reason:{speedLimitInfo:{speedLimit:limit,speedUnit:'KM_P_H',speedingInfo:'SPEED_OKAY'}}}}}}]}]});
// north: a certain camera facing our way at 600 m (told of from 400 m), one facing the other way at 1400 m (not told of), one of unknown way at 2200 m
const data=mk([[lat0+dl(600),lon0,60,1],[lat0+dl(1400),lon0,50,1+60],[lat0+dl(2200),lon0,30,0]]);
const drive=nav=>{const lines=[],c=new CamCheck(o=>lines.push(o),data),a={state:'ready',types:['INCLUDE_SPEED_CAMERA'],error:null,replies:0,last:null,at:null};
 for(let s=0;s<130;s++){const at=s*1000,y=s*20,d=600-y;a.last=nav?decode(reply(d>0&&d<=400?d:null,60)):decode(reply(null));a.at=at;a.replies++;c.tick(at,{lat:lat0+dl(y),lon:lon0,at},a,72,'BMW');}
 return {lines,c};};
{const {lines}=drive(true),by=k=>lines.filter(l=>l.stage===k),L=by('list');
 assert(lines.every(l=>l.why==='cam'));assert.strictEqual(L.length,3,JSON.stringify(L));
 assert(L[0].sure==='certain'&&L[0].off<=3&&L[0].limit===60&&L[0].hit>=18&&L[0].hit<=L[0].seen&&L[0].mates===0&&L[0].guide==='BMW',JSON.stringify(L[0]));
 assert(L[1].sure==='certain'&&L[1].off>=177&&L[1].hit===0&&L[1].seen>30,'the other way: passed, not told of '+JSON.stringify(L[1]));
 assert(L[2].sure==='no'&&L[2].off===null&&L[2].hit===0);
 const n=by('nav');assert(n.length===1&&n[0].from===400&&n[0].to<=20&&n[0].list===true&&n[0].limit===60,JSON.stringify(n));
 const raw=by('raw');assert(raw.length===2&&/rawDistance/.test(raw[0].item)&&/"type":3/.test(raw[0].item));
 assert(!/secret|37\.|127\./.test(JSON.stringify(lines)),'no position, no name');
 const st=by('state');assert(st.length>=1&&st[st.length-1].position===true&&st.length<6,'the state on a change only: '+st.length);}
{const {lines}=drive(false);assert(!lines.some(l=>l.stage==='nav')&&lines.filter(l=>l.stage==='list').every(l=>l.hit===0),'nothing sent: seen in the lines');}
{const lines=[],c=new CamCheck(o=>lines.push(o),data);c.tick(0,null,new VehicleAlerts(()=>0,()=>{}),null,null);assert(lines.length===1&&lines[0].position===false&&lines[0].state==='off','no position, no reading: said so');c.lines=3000;c.stateKey=null;c.tick(1,null,new VehicleAlerts(()=>0,()=>{}),null,null);assert.strictEqual(lines.length,1,'an end to the lines');}
// the worker: recording on with the alerts off reads the navigation, shows nothing
const w=require('fs').readFileSync(require('path').join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8');
assert(/vehicleAlerts\.tick\(at, routeAlertsOn \|\| camCheckOn\)/.test(w)&&/routeAlerts = routeAlertsOn \?/.test(w)&&/camOn \|\| camCheckOn \|\| listOn \|\| compassOn\) cmd\.position = true/.test(w));
console.log('PASS: camera check: list cameras passed, the car\'s own events, nothing like a place in the log');
