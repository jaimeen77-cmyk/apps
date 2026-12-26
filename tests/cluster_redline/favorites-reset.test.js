'use strict';
// 1.4.55 (the user): Favorites -> All settings: default. Two presses within 4 s set everything a favourite keeps back to its
// default; the favourites, layout slots and records stay; the Korean edition leaves the cluster stock (as a fresh install).
// Usage: node favorites-reset.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const S=require(root+'/strings'),{SettingsPage}=require(root+'/settings-ui'),{settings}=require(root+'/policy'),D=require(root+'/display-config');
const spec=require(root+'/kit/app-spec.json');
function page(saved){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,saved);let writes=0;
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>{writes++;Object.assign(v,o);}};const p=new SettingsPage(st,()=>{},'');p.tab=4;return {p,v,writes:()=>writes};}
const lang=S.language,run=(l,fn)=>{S.language=()=>l;try{fn();}finally{S.language=lang;}};
const changed={hudDesign:'rl-standard',sportHudOutput:'off',driverProfiles:'on',hudLayoutSlot1:'{"version":1,"values":{}}',clusterLayoutSlot2:'{"version":1,"values":{}}'};
for(let n=1;n<=5;n++)changed['favorite'+n]=JSON.stringify({version:1,savedAt:n,values:{hudDesign:'rl-standard',hudWeatherOffsetX:n*10,shiftRpm:6000+n*100}});
const kept=v=>Object.keys(changed).filter(k=>/^favorite|LayoutSlot|^driverProfiles$/.test(k)).forEach(k=>assert.strictEqual(v[k],changed[k],k+' kept'));
run('en',()=>{
 const {p,v,writes}=page(Object.assign({},changed));
 // the controller reaches it: the item after Favorite 5's three buttons
 p.focus=19;p.move(1);assert.strictEqual(p.focus,20);p.move(1);p.move(1);assert.strictEqual(p.focus,22,'(1.6.43) after Export and Import settings');p.move(1);assert.strictEqual(p.focus,0,'wraps');p.focus=22;
 p.activate();assert.strictEqual(v.hudDesign,'rl-standard','first press: only asks');assert.strictEqual(writes(),0);
 p.activate();assert.strictEqual(writes(),1,'second press: one write');
 assert.notStrictEqual(v.hudDesign,'rl-standard');assert.strictEqual(v.sportHudOutput,spec.settings.find(s=>s.key==='sportHudOutput').default,'back to default');
 kept(v);
 // a favourite still loads after the reset
 p.lastFavLoad=0;assert(p.loadFavorite(3));assert.deepStrictEqual([v.hudDesign,v.hudWeatherOffsetX],['rl-standard',30],'favourite 3 loads');assert.strictEqual(v.shiftRpm,spec.settings.find(s=>s.key==='shiftRpm').default,'(1.6.122) the HUD only');kept(v);
 assert(!D.rpmOutput(settings(v),'Cluster','SPORT'),'(1.6.122) the cluster stays as the reset left it');
 // armed only for 4 s
 const q=page(Object.assign({},changed));q.p.resetAll(1000);q.p.resetAll(6000);assert.strictEqual(q.writes(),0,'second press too late: asks again');
});
run('ko',()=>{
 const {p,v}=page(Object.assign({},changed,{sportClusterOutput:'redline'}));p.resetAll(1000);p.resetAll(2000);kept(v);
 assert(['SPORT','COMFORT','ECO_PRO'].every(m=>!D.rpmOutput(settings(v),'Cluster',m)),'Korean: the cluster stock, as a fresh install');
});
console.log('PASS: Favorites -> All settings: default: reachable with the controller, two presses within 4 s, every favourite key back to default in one write, favourites and slots kept; Korean leaves the cluster stock');
