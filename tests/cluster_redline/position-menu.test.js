'use strict';
// 1.3.109 (the user): every Position / size in one place, Basic → HUD position / size / Cluster position / size.
// A preview at the top (off / every screen set / every screen), the layout, and (HUD) HUD features: the turn signals,
// blind spot, door, headway, 0-100 and the navigation in one screen. The M mark is added on the layout picker.
const assert=require('assert'),path=require('path'),D=require('../../apps/cluster_redline/display-config');
// the preview marker
// (1.4.1 fix) through the settings' normalisation too, as the worker and the outputs read it (1.3.109-1.4.0 dropped it)
{const {settings}=require('../../apps/cluster_redline/policy'),at=Date.now();
 for(const v of ['hud:@'+at+'~on','hud:@'+at+'~all','hud:Turn@'+at+'~all','nav:Text@'+at+'~on','hud:Turn@'+at,'cluster:@'+at+'~all']){const c=settings({layoutPreview:v});assert.strictEqual(c.layoutPreview,v,'kept: '+v);assert(D.layoutPreview(c,at),'read: '+v);}
 for(const v of ['hud:@'+at,'hud:Turn@'+at+'~x','map:Turn@'+at])assert.strictEqual(settings({layoutPreview:v}).layoutPreview,'','dropped: '+v);}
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
 const vals={};spec.settings.forEach(x=>{vals[x.key]=x.default;});vals.hudDesign='rl-standard';vals.clusterMenu='on';const M=require('./screens-menu');
 const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},()=>{},'test');
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets||[];},tap=id=>{const t=scr().find(t=>t.id===id);assert(t,'no '+id);(t.run||t.act)();};
 assert.deepStrictEqual(GROUPS[0].slice(-3),['hudAlerts','hudPlace','qrLogs'],'(1.7.9) the cluster\'s on its own tab, (1.7.88) QR log collection last');[1,2,3].forEach(i=>assert(!GROUPS[i].includes('layout'),'no Position / size row on tab '+i));
 page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();assert.strictEqual(page.open,'place');assert(!vals.layoutPreview,'no preview until asked');assert(!scr().some(t=>/^place-(on|off|all|features)$/.test(t.id)),'(1.6.84) one row, its previews on its own screen');
 // HUD features: all the parts, the preview kept while moving one
 tap('place-layout');assert.strictEqual(page.open,'layout');tap('show-on');tap('look-dim');assert(/^hud:@\d+~dimon$/.test(vals.layoutPreview),'(1.6.84) shown with nothing selected: '+vals.layoutPreview);tap('part0');tap('part0');assert.strictEqual(page.layoutParts().length,27,'with the turn zoom map (1.7.46), KakaoTalk, texts and calls (1.7.10), the distance to destination (1.6.15), the lane lines apart (1.5.95), the traffic light (1.4.1), the stock ACC area (1.4.8), the weather (1.4.32), the danger alerts with the engine warm-up (1.7.11), the music line (1.5.53), the AR navigation and its dong name (1.5.62, 1.5.64) and the parking radar (1.4.45), without Next turn (1.4.6)');assert.strictEqual(page.layoutSelected.size,0,'(1.6.16, the user) nothing selected on opening');page.selectLayoutPart(0,true);assert(/^hud:Turn@\d+~dimon$/.test(vals.layoutPreview),vals.layoutPreview);
 const i=page.layoutParts().findIndex(p=>p.key==='Headway');page.selectLayoutPart(i,true);page.adjust(0,1);assert.strictEqual(vals.hudHeadwayOffsetX,10);
 const j=page.layoutParts().findIndex(p=>p.key==='Text');page.selectLayoutPart(j,true);assert(/^nav:Text@/.test(vals.layoutPreview),'a navigation part is previewed as navigation');page.adjust(1,1);assert.strictEqual(vals.hudTextOffsetY,D.defaults.hudTextOffsetY+10);
 for(const t of scr())assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520,'inside the screen');
 page.back();assert.strictEqual(page.open,'place');assert.strictEqual(vals.layoutPreview,'','(1.6.84) back in the menu the preview ends');
 tap('place-layout');assert(page.layoutParts().some(p=>p.key==='RlGear'),'the HUD layout: the chosen design\'s parts');assert(!scr().some(t=>t.id==='toggle-MMark'),'the M mark is no longer here');
 page.back();page.back();assert.strictEqual(page.open,null);assert.strictEqual(vals.layoutPreview,'','Back to Basic ends the preview');
 // leaving the settings screen ends it too
 page.focus=page.keys().indexOf('hudPlace');page.activate();tap('place-layout');tap('show-on');page.leave();assert.strictEqual(vals.layoutPreview,'');assert.strictEqual(page.open,null);
 // the cluster menu: the layout only
 M.open(page,'cluster','mode-sport');tap('deco-place');assert.strictEqual(page.display(),'cluster');assert(!page.layoutParts().some(p=>p.key==='Headway'));page.back();page.back();assert.strictEqual(page.open,null);
 // the layout picker
 const design0=()=>M.step(page,'design','hud','mode-common');design0();
 // (1.6.89, the user) the M mark's button: off at first, stays on with another layout, the controller's last stop
 {const label=()=>scr().find(t=>t.id==='rl-mmark'),design=vals.hudDesign,D2=require(path.join(dir,'display-config'));assert(label());assert(!D2.markOn(page.config(),'hud'));tap('rl-mmark');assert.strictEqual(vals.hudRlMarkHidden,false);assert.strictEqual(page.open,'rlDesign','still on the picker');
  vals.hudRlMarkOffsetX=30;tap('rl-arc');assert.strictEqual(vals.hudDesign,'rl-arc');assert.strictEqual(vals.hudRlMarkHidden,false,'stays on');assert.strictEqual(vals.hudRlMarkOffsetX,0,'its place is the layout\'s own');design0();tap('rl-'+design.slice(3));assert.strictEqual(vals.hudRlMarkOffsetX,30);design0();
  tap('rl-jam-bar');assert.strictEqual(vals.hudDesign,'own');assert(D2.partsFor('hud',page.config()).some(p=>p.key==='Mark'));design0();
  page.choice=0;page.move(-1);page.press();assert.strictEqual(vals.hudRlOldHidden,false,'(1.7.90) the earlier look is the last stop');page.press();assert.strictEqual(vals.hudRlOldHidden,true);page.move(-1);page.press();assert.strictEqual(vals.hudRlNixieHidden,false,'(1.6.105) the nixie digits before it');assert.strictEqual(page.open,'rlDesign');page.press();assert.strictEqual(vals.hudRlNixieHidden,true);page.move(-1);page.press();assert.strictEqual(vals.hudRlMarkHidden,true,'off with the controller');assert.strictEqual(page.open,'rlDesign');page.press();assert(D2.markOn(page.config(),'hud'));tap('rl-mmark');tap('rl-'+design.slice(3));page.back();}
 

 // (1.3.109) sizes 50-150 % (1.4.13: 50-200 %); a larger size that would leave the HUD is not taken (one part, or the parts together)
 {const v2={};spec.settings.forEach(x=>{v2[x.key]=x.default;});v2.hudDesign='rl-standard';
  const pg=new SettingsPage({schema:spec.settings,get:k=>v2[k],set:(k,v)=>{v2[k]=v;},onChange(){}},()=>{},'test');pg.selectTab(0);
  pg.openLayout('features','Headway');for(let n=0;n<40;n++)pg.adjust(2,1);assert(v2.hudHeadwayScale<=200,'at most 200 %: '+v2.hudHeadwayScale);
  for(let n=0;n<40;n++)pg.adjust(2,-1);assert.strictEqual(v2.hudHeadwayScale,50,'at least 50 %');
  // vehicle alerts at the left edge: no larger size that would pass it
  pg.openLayout('features','CarAlert');for(let n=0;n<80;n++)pg.adjust(0,-1);const x0=v2.hudCarAlertOffsetX,s0=v2.hudCarAlertSize;
  const raw=()=>D.unclamped(()=>D.navRect(pg.config(),'CarAlert')),past=q=>{const V=D.HUD_VIEW;return Math.max(0,V.x-q.x)+Math.max(0,V.y-q.y)+Math.max(0,q.x+q.w-V.x-V.w)+Math.max(0,q.y+q.h-V.y-V.h);},o0=past(raw());assert.strictEqual(D.navRect(pg.config(),'CarAlert').x,D.HUD_VIEW.x,'held at the edge');
  for(let n=0;n<20;n++)pg.adjust(2,1);assert(past(raw())<=o0+0.5,'no larger size past the edge');assert(v2.hudCarAlertSize>(s0||100),'(1.5.67) at the edge it grows inwards');
  pg.adjust(0,1);pg.adjust(0,1);pg.adjust(0,1);pg.adjust(2,1);assert(past(raw())<=0.5,'moved in, it grows only while it fits');void x0;
  pg.adjust(2,-1);assert(v2.hudCarAlertSize>=50,'smaller always works');
  // both turn signals together: the pair stops growing when one of them would leave
  pg.openLayout('features','Turn');for(let n=0;n<60;n++)pg.adjust(0,-1);for(let n=0;n<20;n++)pg.adjust(2,1);
  {const sc=v2.hudTurnScale;pg.adjust(2,1);assert.strictEqual(v2.hudTurnScale,sc,'the pair held at the edge does not grow');}
  // a size set before outside 50-200 (1.5.67: one at the HUD's edge grows inwards) only moves back towards it
  v2.hudDoorScale=200;pg.openLayout('features','Door');pg.adjust(2,1);assert.strictEqual(pg.config().hudDoorScale,200,'no larger than 200 %');pg.adjust(2,-1);assert.strictEqual(pg.config().hudDoorScale,195,'smaller works');
  // a Redline layout element near the HUD's edge
  pg.openLayout('hud','RlGear');for(let n=0;n<60;n++)pg.adjust(0,-1);const gp=pg.layoutParts().find(p=>p.key==='RlGear'),gpast=()=>{const r=pg.rawRects(pg.config(),gp);return r.rects.reduce((n,q)=>n+Math.max(0,r.area.x-q.x)+Math.max(0,q.x+q.w-r.area.x-r.area.w),0);},g0=gpast(),gs=pg.config().hudRlGearWidthScale;
  for(let n=0;n<20;n++)pg.adjust(2,1);assert(gpast()<=g0+0.5,'the element does not grow past the HUD\'s edge');assert.strictEqual(pg.config().hudRlGearWidthScale,gs,'held at the edge it does not grow');
  const gw=pg.config().hudRlGearWidthScale||100;assert(gw>=50&&gw<=200);}

 // (1.3.109) one Size row everywhere: a single part of the default design keeps its shape too
 {const v3={};spec.settings.forEach(x=>{v3[x.key]=x.default;});v3.hudDesign='own';
  const pg=new SettingsPage({schema:spec.settings,get:k=>v3[k],set:(k,v)=>{v3[k]=v;},onChange(){}},()=>{},'test');pg.selectTab(0);pg.openLayout('hud','Gear');
  const ids=(()=>{const cv=new Canvas(1600,520);pg.draw(cv,'',{});return (cv.targets||[]).map(t=>t.id);})();assert(ids.includes('size-plus0')&&!ids.includes('size-plus1'),'one Size row: '+ids.filter(i=>/^size/.test(i)));
  pg.adjust(2,1);assert.deepStrictEqual([v3.hudGearWidthScale,v3.hudGearHeightScale],[105,105],'width and height together');
  // the tick beside Size: Width or Height alone (the 30 % limit kept), All again
  const tapId=id=>{const cv=new Canvas(1600,520);pg.draw(cv,'',{});const x=cv.targets.find(t=>t.id===id);assert(x,'no '+id);(x.run||x.act)();};
  tapId('axis-w');pg.adjust(2,1);assert.deepStrictEqual([v3.hudGearWidthScale,v3.hudGearHeightScale],[110,105],'width only');
  tapId('axis-h');pg.adjust(2,-1);assert.deepStrictEqual([v3.hudGearWidthScale,v3.hudGearHeightScale],[110,100],'height only');
  for(let n=0;n<20;n++)pg.adjust(2,-1);assert(v3.hudGearWidthScale/v3.hudGearHeightScale<=1.3+1e-9,'30 % at most');
  {v3.hudGearWidthScale=130;v3.hudGearHeightScale=100;tapId('axis-w');pg.adjust(2,1);assert.strictEqual(v3.hudGearWidthScale,130,'not past 30 %');pg.adjust(2,-1);assert.strictEqual(v3.hudGearWidthScale,125,'it only shrinks');}
  tapId('axis-both');const w0=v3.hudGearWidthScale;pg.adjust(2,1);assert(v3.hudGearWidthScale>w0&&v3.hudGearHeightScale>0);
  pg.back();pg.openPlace(null);assert.strictEqual(pg.sizeAxis,'both','Whole size again when a screen opens');
  pg.back();pg.openLayout('features','Door');const f=(()=>{const cv=new Canvas(1600,520);pg.draw(cv,'',{});return cv.targets.map(t=>t.id);})();assert(f.includes('axis-w')&&f.includes('axis-h'),'(1.4.15) HUD features: Whole size / Width / Height too');
  // Width stretches the door sign's place round its middle, drawn at its whole-size shape; 70-145 %, at most 30 % apart
  {const r0=D.doorRect(pg.config());tapId('axis-w');pg.adjust(2,1);assert.strictEqual(v3.hudDoorScaleX,105);
   const r1=D.doorRect(pg.config());assert(r1.w>r0.w&&r1.h===r0.h&&Math.abs((r1.x+r1.w/2)-(r0.x+r0.w/2))<=1,'wider round its middle');assert.strictEqual(r1.iw,r0.w,'drawn at its whole-size width');
   for(let n=0;n<20;n++)pg.adjust(2,1);assert(v3.hudDoorScaleX<=130,'at most 30 % wider than tall: '+v3.hudDoorScaleX);assert(pg.layoutNote,'and says why');
   tapId('axis-h');pg.adjust(2,-1);assert.strictEqual(pg.config().hudDoorScaleY,100,'not narrower than 30 % apart');}}
 // the lamp screens have no Position / size button
 page.back();page.selectTab(0);['door','turn','headway','launch'].forEach(o=>{page.open=o;assert(!scr().some(t=>/-layout$/.test(t.id||'')),o+': no Position / size button');});
}
console.log('PASS: Position / size in Basic (HUD / Cluster), preview off / set / all ending with the screen, HUD features in one screen, M mark on the picker');
