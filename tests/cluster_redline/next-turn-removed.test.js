'use strict';
// 1.4.6: Next turn (1.3.35 / 1.3.43) taken out, the phones never having sent the turn after the next one: no part in
// Position / size, no switch in Navigation display, nothing painted, and the route's event list no longer read for it
// under BMW's own guidance.
const assert=require('assert'),fs=require('fs'),path=require('path'),D=require('../../apps/cluster_redline/display-config'),{settings}=require('../../apps/cluster_redline/policy');
assert(!D.NAV_PARTS.some(p=>p.key==='Then')&&!D.NAV_LAYOUT_PARTS.some(p=>p.key==='Then'),'no Next turn part');
assert.strictEqual(settings({hudNavThen:'on'}).hudNavThen,'off','always off');
const src=n=>fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline',n),'utf8');
assert(/routeEvents\.tick\(at,routeKey\);/.test(src('worker.js')),'the event list for the phones\' and (1.6.39) the car navigation\'s turn');assert(/const thenTurn=null;/.test(src('worker.js')));
assert(!/paintNav\('Then'/.test(src('hud-compose.js')),'not painted');
if(process.argv[2]){const dir=path.join(path.resolve(process.argv[2]),'source/javascript'),{SettingsPage}=require(path.join(dir,'settings-ui')),{Canvas}=require(path.join(dir,'kit/canvas')),spec=require(path.join(dir,'kit/app-spec.json'));
 const v={};spec.settings.forEach(x=>{v[x.key]=x.default;});const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}},()=>{},'t');p.selectTab(3);
 p.open='navMode';const cv=new Canvas(1600,520);p.draw(cv,'',{});assert(!cv.targets.some(t=>/^navthen-/.test(t.id||'')),'no switch in Navigation display');
 assert(!/Next turn|다음 안내/.test(p.value(p.itemOf('navDisplayMode'),p.config())),'not named in the row');
 p.open=null;p.selectTab(0);p.openLayout('features');assert(!p.layoutParts().some(x=>x.key==='Then'),'not in HUD features');}
console.log('PASS: Next turn taken out: no part, no switch, not painted, not read');
