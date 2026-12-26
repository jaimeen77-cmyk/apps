'use strict';
// 1.5.8 (the user: are all the HUD features' places kept in a favourite?): every HUD / navigation part's position, size and
// hidden flag, and every HUD / cluster / navigation option, changed, registered, set back, then loaded (two presses):
// all come back, but the ones meant to stay out (Hidden settings, removed features, logs and checks).
// Usage: node favorites-roundtrip.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json'),P=require(root+'/policy');
const OUT=['hudRoadAlerts','hudAnimation','clusterMenu','driveLock','hudTrafficMode','hudNavThen','hudThenOffsetX','hudThenOffsetY','hudThenScale','navProbeLog','navShare','navLog','navProbeReset95','layoutPreview'];
const keys=[...new Set(spec.settings.map(s=>s.key).concat(Object.keys(P.DEFAULTS)))];
const def=k=>{const d=spec.settings.find(s=>s.key===k);return d&&d.default!==undefined?d.default:P.DEFAULTS[k];};
const isPos=k=>/(OffsetX|OffsetY|Scale|ScaleX|ScaleY|WidthScale|HeightScale|Hidden)$/.test(k);
const alt=(k,i)=>{const s=spec.settings.find(x=>x.key===k),d=def(k);
 if(isPos(k))return typeof d==='boolean'?!d:/Scale/.test(k)?(d||100)+5+(i%3)*5:(d||0)+10+(i%7);
 if(s&&s.options&&s.options.length>1)return s.options.map(o=>o[0]).find(o=>o!==d);
 if(typeof d==='boolean')return !d;if(typeof d==='number')return d+1;if(d==='on'||d==='off')return d==='on'?'off':'on';return undefined;};
const v={};keys.forEach(k=>{v[k]=def(k);});const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};
const p=new SettingsPage(st,()=>{},'t');p.selectTab(4);let clock=1e12;const now=Date.now;Date.now=()=>clock;
try{
 const A={};keys.filter(k=>/^(hud|nav|cluster)/.test(k)).forEach((k,i)=>{const a=alt(k,i);if(a!==undefined)A[k]=a;});
 assert(Object.keys(A).length>250,'checked '+Object.keys(A).length);
 Object.assign(v,A);p.registerFavorite(1);clock+=5000;Object.keys(A).forEach(k=>{v[k]=def(k);});
 p.favAction(1,1);clock+=2000;p.favAction(1,1);
 // (1.6.122, the user) only the HUD's look comes back: the cluster, the drive modes and what fits the car stay as they are
 const MF=require(root+'/mode-fav'),look=k=>MF.mine('hud',k),bad=Object.keys(A).filter(k=>look(k)&&v[k]!==A[k]&&!OUT.includes(k)),more=Object.keys(A).filter(k=>!look(k)&&v[k]!==def(k));
 assert(Object.keys(A).filter(look).length>150);assert.deepStrictEqual(more,[],'loaded though not the HUD\'s look: '+more.join(' '));
 assert.deepStrictEqual(bad,[],'not kept in a favourite: '+bad.join(' '));
 console.log('PASS: a favourite keeps '+Object.keys(A).filter(k=>look(k)&&!OUT.includes(k)).length+' HUD / navigation settings (every part\'s place, size, hidden flag and every option); the cluster, the drive modes, the car\'s own values, Hidden settings and checks stay out');
}finally{Date.now=now;}
