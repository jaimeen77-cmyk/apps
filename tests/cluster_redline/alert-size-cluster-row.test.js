'use strict';
// 1.5.14 (the user): the vehicle alerts (speed signs) were too large at the smallest size, 50 %: that look is now 150 % and
// it goes down to 50 % (a third); sizes set before come along (settings, a favourite, a driver's). And with the cluster
// hidden (Korean edition, Cluster settings menu off) Basic no longer offers Cluster position / size.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const S=require(root+'/strings'),D=require(root+'/display-config'),{settings}=require(root+'/policy'),{migrate}=require(root+'/migrate');
const {SettingsPage}=require(root+'/settings-ui');const spec=require(root+'/kit/app-spec.json');
// the size: 150 % is what 50 % was
{const was=settings({hudCarAlertScale:50}),now=settings({});assert.strictEqual(now.hudCarAlertSize,150,'the default: 150 %');
 assert.deepStrictEqual(D.navRect(now,'CarAlert'),D.navRect(was,'CarAlert'),'150 % draws as the old 50 %');
 const r=D.navRect(now,'CarAlert');assert.strictEqual(r.w,230);assert.strictEqual(r.h,75);
 const s=D.navRect(settings({hudCarAlertSize:50}),'CarAlert');assert(Math.abs(s.w-77)<=1&&Math.abs(s.h-25)<=1,'50 %: a third');
 assert.strictEqual(settings({hudCarAlertScale:80}).hudCarAlertSize,240,'a size set before, on the new scale');
 assert.strictEqual(settings({hudCarAlertScale:80,hudCarAlertSize:100}).hudCarAlertSize,100,'the new one wins');
 assert.strictEqual(settings({hudCarAlertSize:5}).hudCarAlertSize,50);}
// migration: the saved old size written on the new scale once
{const v={};spec.settings.forEach(s=>v[s.key]=s.default);v.hudCarAlertScale=70;const st={get:k=>v[k],set:(k,x)=>{v[k]=x;}};migrate(st,{x:1});assert.strictEqual(v.hudCarAlertSize,210);
 v.hudCarAlertSize=95;migrate(st,{x:1});assert.strictEqual(v.hudCarAlertSize,95,'once');}
function page(extra){const v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});Object.assign(v,extra||{});
 const settings={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange:()=>{}};return {v,pg:new SettingsPage(settings,()=>{},spec.version)};}
// Position / size: from 150 % down to 50 %, a press 5 %
{const {v,pg}=page();pg.openLayout('features','CarAlert');assert.strictEqual(v.hudCarAlertSize,150);
 for(let n=0;n<40;n++)pg.adjust(2,-1);assert.strictEqual(v.hudCarAlertSize,50,'down to 50 %');pg.adjust(2,-1);assert.strictEqual(v.hudCarAlertSize,50,'not under');}
// a favourite saved before (the old key only) loads its size on the new scale
{const {pg}=page();assert.strictEqual(pg.favValues({values:{hudCarAlertScale:60}}).hudCarAlertSize,180);assert.strictEqual(pg.favValues({values:{}}).hudCarAlertSize,150);}
// the cluster's Position / size row
const lang=S.language,run=(l,fn)=>{S.language=()=>l;try{fn();}finally{S.language=lang;}};
run('ko',()=>{let {pg}=page({clusterMenu:'off'});pg.tab=0;assert(!pg.keys().includes('clusterPlace'),'cluster hidden: no Cluster position / size');assert(pg.keys().includes('hudPlace'));
 ({pg}=page({clusterMenu:'on'}));pg.tab=0;assert(pg.keys().includes('clusterPlace'),'Cluster settings menu on: offered');});
run('en',()=>{const {pg}=page();pg.tab=0;assert(pg.keys().includes('clusterPlace'),'English: as before');});
console.log('alert-size-cluster-row: ok');
