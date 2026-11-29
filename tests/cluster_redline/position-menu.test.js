'use strict';
// 1.3.109 (the user): every Position / size in one place, Basic → HUD position / size / Cluster position / size.
// A preview at the top (off / every screen set / every screen), the layout, and (HUD) HUD features: the turn signals,
// blind spot, door, headway, 0-100 and the navigation in one screen. The M mark is added on the layout picker.
const assert=require('assert'),path=require('path'),D=require('../../apps/cluster_redline/display-config');
// the preview marker
{const at=Date.now();
 assert.deepStrictEqual(D.layoutPreview({layoutPreview:'hud:@'+at+'~on'},at),{display:'hud',tab:'hud',part:'',mode:'on'});
 assert.strictEqual(D.layoutPreview({layoutPreview:'hud:@'+at},at),null,'no part and no mode: nothing');
 assert.strictEqual(D.layoutPreview({layoutPreview:'nav:Lanes@'+at+'~all'},at).mode,'all');
 const on={display:'hud',part:'',mode:'on'},all={display:'hud',part:'',mode:'all'},part={display:'hud',part:'Door',mode:null},m=(p)=>p==='Door';
 assert(D.previewShows(on,true,m)&&!D.previewShows(on,false,m),'on: only what is switched on');
 assert(D.previewShows(all,false,m),'all: everything');assert(D.previewShows(part,false,m),'the part being moved');assert(!D.previewShows(null,true,m));
 assert(!D.previewShows({display:'cluster',part:'',mode:'all'},true,m),'the cluster menu shows no HUD feature');}
if(process.argv[2]){
 const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage,GROUPS}=require(path.join(dir,'settings-ui')),{Canvas}=require(path.join(dir,'kit/canvas')),spec=require(path.join(dir,'kit/app-spec.json'));
 const vals={};spec.settings.forEach(x=>{vals[x.key]=x.default;});vals.hudDesign='rl-standard';
 const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},()=>{},'test');
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets||[];},tap=id=>{const t=scr().find(t=>t.id===id);assert(t,'no '+id);(t.run||t.act)();};
 assert.deepStrictEqual(GROUPS[0].slice(-2),['hudPlace','clusterPlace']);[1,2,3].forEach(i=>assert(!GROUPS[i].includes('layout'),'no Position / size row on tab '+i));
 page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();assert.strictEqual(page.open,'place');assert(!vals.layoutPreview,'no preview until asked');
 tap('place-on');assert(/^hud:@\d+~on$/.test(vals.layoutPreview),vals.layoutPreview);tap('place-all');assert(/~all$/.test(vals.layoutPreview));
 // HUD features: fourteen parts, the preview kept while moving one
 tap('place-features');assert.strictEqual(page.open,'layout');assert.strictEqual(page.layoutParts().length,14);assert(/^hud:Turn@\d+~all$/.test(vals.layoutPreview),vals.layoutPreview);
 const i=page.layoutParts().findIndex(p=>p.key==='Headway');page.selectLayoutPart(i,true);page.adjust(0,1);assert.strictEqual(vals.hudHeadwayOffsetX,10);
 const j=page.layoutParts().findIndex(p=>p.key==='Text');page.selectLayoutPart(j,true);assert(/^nav:Text@/.test(vals.layoutPreview),'a navigation part is previewed as navigation');page.adjust(1,1);assert.strictEqual(vals.hudTextOffsetY,D.defaults.hudTextOffsetY+10);
 for(const t of scr())assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520,'inside the screen');
 page.back();assert.strictEqual(page.open,'place');assert(/~all$/.test(vals.layoutPreview),'the menu keeps its preview');
 tap('place-layout');assert(page.layoutParts().some(p=>p.key==='RlGear'),'the HUD layout: the chosen design\'s parts');assert(!scr().some(t=>t.id==='toggle-MMark'),'the M mark is no longer here');
 page.back();page.back();assert.strictEqual(page.open,null);assert.strictEqual(vals.layoutPreview,'','Back to Basic ends the preview');
 // leaving the settings screen ends it too
 page.focus=page.keys().indexOf('hudPlace');page.activate();tap('place-on');page.leave();assert.strictEqual(vals.layoutPreview,'');assert.strictEqual(page.open,null);
 // the cluster menu: the layout only
 page.focus=page.keys().indexOf('clusterPlace');page.activate();assert(!scr().some(t=>t.id==='place-features'));tap('place-layout');assert.strictEqual(page.display(),'cluster');page.back();page.back();
 // the M mark on the layout picker
 page.selectTab(1);page.focus=page.keys().indexOf('design');page.activate();assert.strictEqual(page.open,'rlDesign');const before=!!page.config().hudRlMarkHidden;tap('rl-mmark');assert.strictEqual(!!page.config().hudRlMarkHidden,!before,'the M mark switched on the picker');tap('rl-mmark');assert.strictEqual(!!page.config().hudRlMarkHidden,before);
 // the lamp screens have no Position / size button
 page.back();page.selectTab(0);['door','turn','headway','launch'].forEach(o=>{page.open=o;assert(!scr().some(t=>/-layout$/.test(t.id||'')),o+': no Position / size button');});
}
console.log('PASS: Position / size in Basic (HUD / Cluster), preview off / set / all ending with the screen, HUD features in one screen, M mark on the picker');
