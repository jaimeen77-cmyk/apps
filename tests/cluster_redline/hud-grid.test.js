'use strict';
// 1.4.2: QR log collection → HUD grid (to photograph where the windscreen cuts the HUD picture off), and the HUD lamps'
// Lane lines row showing On / Off (it showed "Check required").
const assert=require('assert'),path=require('path'),D=require('../../apps/cluster_redline/display-config'),{settings}=require('../../apps/cluster_redline/policy');
{const at=Date.now(),c=settings({layoutPreview:'hud:Grid@'+at});assert.strictEqual(c.layoutPreview,'hud:Grid@'+at,'the grid marker survives the normalisation');const pv=D.layoutPreview(c,at);assert(pv&&pv.display==='hud'&&pv.part==='Grid');}
if(process.argv[2]){
 const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage}=require(path.join(dir,'settings-ui')),{Canvas}=require(path.join(dir,'kit/canvas')),spec=require(path.join(dir,'kit/app-spec.json'));
 const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'test');
 const tap=id=>{const cv=new Canvas(1600,520);p.draw(cv,'',{});const t=cv.targets.find(t=>t.id===id);assert(t,'no '+id);for(const r of cv.targets)assert(r.x>=0&&r.y>=0&&r.x+r.w<=1600&&r.y+r.h<=520);(t.run||t.act)();};
 p.selectTab(0);p.focus=p.keys().indexOf('qrLogs');p.activate();assert.strictEqual(p.open,'qrLogs');
 tap('qrlog-grid');assert(/^hud:Grid@\d+$/.test(v.layoutPreview),'the grid asked: '+v.layoutPreview);tap('qrlog-grid');assert.strictEqual(v.layoutPreview,'','and let go');
 tap('qrlog-grid');p.back();assert.strictEqual(v.layoutPreview,'','Back ends it');assert.strictEqual(p.open,null);
 p.focus=p.keys().indexOf('qrLogs');p.activate();tap('qrlog-grid');p.leave();assert.strictEqual(v.layoutPreview,'','leaving the screen ends it');
 // the grid's picture: lines and numbers
 const G=require(path.join(dir,'grid-overlay'));const im=G.drawGrid();let n=0;for(let i=3;i<im.d.length;i+=4)if(im.d[i])n++;assert(n>20000&&im.w===800&&im.h===480,'drawn: '+n);
 const calls=[];const o=new G.GridOverlay({image:x=>{calls.push('image');return 1;},pixels:()=>calls.push('pixels'),set:(r,x)=>calls.push('set '+x.visible),drop(){calls.push('drop');}});o.tick(true);o.tick(true);o.tick(false);o.tick(false);
 // (1.4.47) hidden, its layer is given back (800 x 480 of the renderer's shared pixel memory); shown again, a new one
 assert.deepStrictEqual(calls,['image','pixels','set true','drop'],'drawn once, shown, given back');
 o.tick(true);assert.deepStrictEqual(calls.slice(4),['image','pixels','set true'],'shown again: a new layer');
 // HUD lamps → Lane lines: On / Off
 p.selectTab(0);p.focus=p.keys().indexOf('hudLamps');p.activate();const it=p.itemOf('hudLaneLines');
 v.hudLaneLines='off';assert.strictEqual(p.value(it,p.config()),require(path.join(dir,'strings')).tr('Off'));v.hudLaneLines='on';assert.strictEqual(p.value(it,p.config()),require(path.join(dir,'strings')).tr('Basic'));
}
console.log('PASS: HUD grid from QR log collection (shown while asked, ended by Back / leaving), Lane lines row On / Off');
