'use strict';
// 1.5.33 (probe-16: Object.keys / sort / charCodeAt 2-3 % of the app's CPU with Android Auto and Waze on): a display's own
// settings in its frame key are written out once per settings object, not at every frame. The key is the same as before.
// Usage: node render-key.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const R=require(root+'/render-state'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
// the key as 1.5.32 made it (1.8.13: a Redline layout without the default design's readouts, which it does not draw)
function oldKey(s,d){const c=s.config,face=s.renderRpm!==false,values=[];
 if(face){const config={};Object.keys(c).sort().forEach(k=>{if(k.indexOf(d)===0&&!(d==='hud'&&/^hud(?:Nav|Text|Lanes|Navigation)/.test(k)))config[k]=c[k];});values.push(config);
  D.partsFor(d,c).forEach(p=>{if(!c[d+p.key+'Hidden']&&!(c[d+'Design']!=='own'&&/^(RlRead[A-D]|Aux(Left|Right))$/.test(p.key)))values.push(R.partKey(s,d,p.key));});if(c[d+'Design']&&c[d+'Design']!=='own')values.push(['redline',require(root+'/redline-hud').key(s,d)]);}
 if(d==='hud')D.NAV_PARTS.forEach(p=>{const n=R.navKey(s,p.key);if(n)values.push([p.key,n,D.navRect(c,p.key)]);});
 if(d==='hud'&&s.avoid)values.push(['avoid',s.avoid.x,s.avoid.y,s.avoid.w,s.avoid.h]);return JSON.stringify(values);}
for(const raw of [{hudDesign:'rl-standard',clusterDesign:'own'},{hudDesign:'own',clusterDesign:'rl-car',hudAnimation:'on'},{hudDesign:'rl-digital',navDisplayMode:'all'}])
 for(const extra of [{},{renderRpm:false},{avoid:{x:1,y:2,w:3,h:4}},{navigation:{visible:true,maneuver:'RIGHT',distanceText:'300 m',description:'Road'}}]){
  const s=Object.assign({config:settings(raw),rpm:3100,gear:'4',speed:70,aux:{oil:90,boost:0.4},renderRpm:true,indicator:'off'},extra);
  // (1.5.100) the settings are a short token in the key now: with it put back as their text, the key is as before
  for(const d of ['hud','cluster'])assert.strictEqual(R.key(s,d).replace(/"\\u0000cfg\d+"/,()=>R.configKey(s.config,d)),oldKey(s,d),JSON.stringify(raw)+' '+JSON.stringify(extra)+' '+d);}
// (1.5.100) the same settings in a new settings object: the same token, so no repaint; and the key is short
{const s=c=>({config:c,rpm:3000,gear:'3',renderRpm:true});const a=R.key(s(settings({hudDesign:'rl-standard'})),'hud'),b=R.key(s(settings({hudDesign:'rl-standard'})),'hud');
 assert.strictEqual(a,b);assert(a.length<2500,'key length '+a.length);}
// a changed setting (a new settings object) gives a new key
{const a=settings({hudDesign:'rl-standard'}),b=settings({hudDesign:'rl-standard',hudRlGaugeOffsetX:10}),s=c=>({config:c,rpm:3000,gear:'3',renderRpm:true});assert.notStrictEqual(R.key(s(a),'hud'),R.key(s(b),'hud'));}
// fast
{const s={config:settings({hudDesign:'rl-standard'}),rpm:3000,gear:'3',renderRpm:true};let t=process.hrtime();for(let i=0;i<2000;i++){s.rpm=2000+i;R.key(s,'hud');R.key(s,'cluster');}t=process.hrtime(t);
 assert(t[0]*1e3+t[1]/1e6<500,'2000 frames of keys: '+(t[0]*1e3+t[1]/1e6).toFixed(0)+' ms');}
console.log('PASS: the frame key as before, its settings part written once per settings object (a short token since 1.5.100)');
