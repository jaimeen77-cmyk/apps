'use strict';
// 1.4.54 (the user, Korean edition): the cluster settings are a hidden menu (three presses on HUD, settings-ui.test.js), a
// fresh install leaves the cluster as the car shows it in every drive mode, and the HUD has no Animation layout (Korea's rule
// against showing video while driving). An update keeps what was saved; the English edition is as before.
// Usage: node korean-cluster-hidden.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const S=require(root+'/strings'),{migrate}=require(root+'/migrate'),D=require(root+'/display-config'),{settings}=require(root+'/policy'),RL=require(root+'/redline-hud');
const spec=require(root+'/kit/app-spec.json');
function store(saved){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,saved||{});return {v,get:k=>v[k],set:(k,x)=>{v[k]=x;}};}
const lang=S.language,run=(l,fn)=>{S.language=()=>l;try{fn();}finally{S.language=lang;}};
run('ko',()=>{
 // a fresh install (nothing saved): the cluster stock in every drive mode
 const f=store();migrate(f,{});const c=settings(f.v);
 assert.deepStrictEqual(['sport','comfort','eco','other'].map(g=>D.modeSetup(c,'cluster')[g].out),['stock','stock','stock','comfort'],'fresh: the cluster stock (other modes follow Comfort)');
 assert(['SPORT','COMFORT','ECO_PRO'].every(m=>!D.rpmOutput(c,'Cluster',m)),'fresh: no Redline on the cluster in any mode');
 // an update: the saved cluster setting kept
 const u=store({sportClusterOutput:'redline',_outputsV:1,_displaySettingsV:2,_layoutV3:1,_visibilityV4:1});migrate(u,{sportClusterOutput:'redline',_outputsV:1});
 assert.strictEqual(u.v.sportClusterOutput,'redline','update: kept');assert(D.rpmOutput(settings(u.v),'Cluster','SPORT'));
 // the HUD: no Animation; a saved one falls back to the own design; the cluster keeps it
 // (1.5.10) Hidden settings -> Animation layout covers the cluster too: off (the default), neither offers it, a saved one shows the own design
 assert(!RL.stylesFor('hud').includes('car')&&!RL.stylesFor('cluster').includes('car'));
 assert.strictEqual(settings({hudDesign:'rl-car'}).hudDesign,'own');assert.strictEqual(settings({clusterDesign:'rl-car'}).clusterDesign,'own');
 assert(RL.stylesFor('cluster',{hudAnimation:'on'}).includes('car'));assert.strictEqual(settings({clusterDesign:'rl-car',hudAnimation:'on'}).clusterDesign,'rl-car');
 // (1.5.0) Hidden settings -> HUD Animation layout: On offers it again and keeps a saved one
 assert(RL.stylesFor('hud',{hudAnimation:'on'}).includes('car'));assert.strictEqual(settings({hudDesign:'rl-car',hudAnimation:'on'}).hudDesign,'rl-car');
 assert.strictEqual(settings({}).hudAnimation,'off','off by default');assert.strictEqual(settings({}).driveLock,'on');assert.strictEqual(settings({}).clusterMenu,'off');
});
run('en',()=>{
 // (1.5.59, the user: the English edition as the Korean one) stock cluster on a fresh install, Animation a hidden setting
 const f=store();migrate(f,{});assert(!D.rpmOutput(settings(f.v),'Cluster','SPORT'),'English fresh install: the cluster stock');
 assert(!RL.stylesFor('hud').includes('car'),'English: no Animation unless Hidden settings turn it on');assert.strictEqual(settings({hudDesign:'rl-car'}).hudDesign,'own');
 assert(RL.stylesFor('hud',{hudAnimation:'on'}).includes('car'));
});
console.log('PASS: Korean edition: a fresh install leaves the cluster stock in every mode, an update keeps its setting, no Animation on the HUD (a saved one falls back); English the same (1.5.59)');
