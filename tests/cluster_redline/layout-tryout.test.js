'use strict';
// 1.5.2 (the user): in the layout list a press showed the layout on the HUD / cluster (a try-out); a second press selected it.
// 1.5.19 (the user: the app keeps closing, take features out to fix it): the try-out is gone. A press selects the layout
// at once (then its auxiliary values, as before 1.5.2), and no layout preview is set.
// Usage: node layout-tryout.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),D=require(root+'/display-config'),{settings}=require(root+'/policy'),RL=require(root+'/redline-hud');
const spec=require(root+'/kit/app-spec.json');
function page(saved){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,saved||{});const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};
 const p=new SettingsPage(st,()=>{},spec.version);p.selectTab(1);p.open='rlDesign';return {p,v};}
const idx=(p,st)=>{const list=['jam-bar','jam-circle'].concat(RL.stylesFor(p.display(),p.config()));const i=list.indexOf(st);assert(i>=0,st);return i;};
{const {p,v}=page({hudDesign:'rl-standard'});
 p.pickLayout(idx(p,'aux'));assert.strictEqual(v.hudDesign,'rl-aux','selected at once');assert.strictEqual(p.open,'auxMode','one press selects');assert(!v.layoutPreview,'no preview: '+v.layoutPreview);
 p.back();p.back();assert.strictEqual(v.hudDesign,'rl-aux','kept after Back');}
{const {p,v}=page({hudDesign:'rl-standard'});p.choice=idx(p,'digital');p.press();assert.strictEqual(v.hudDesign,'rl-digital');assert.strictEqual(p.open,'auxMode','the controller: one press selects');assert(!v.layoutPreview);}
{const {p,v}=page({hudDesign:'own',hudAlertStyle:'bar'});p.pickLayout(idx(p,'jam-circle'));assert.strictEqual(v.hudAlertStyle,'circle');p.selectTab(0);assert.strictEqual(v.hudAlertStyle,'circle','kept on another tab');assert(!v.layoutPreview);}
// the cluster too, by touch; no try-out hint on the list
{const {p,v}=page({clusterDesign:'rl-standard'});p.selectTab(2);p.open='rlDesign';const cv=p.draw(new Canvas(1600,520));const t=cv.targets.find(r=>r.id==='rl-luxury');t.act();
 assert.strictEqual(v.clusterDesign,'rl-luxury');assert(!v.layoutPreview);assert.notStrictEqual(p.open,'rlDesign','selected');
 assert.strictEqual(typeof p.tryLayout,'undefined');assert.strictEqual(typeof p.endTry,'undefined');}
console.log('PASS: layout list: a press selects the layout at once (the 1.5.2 try-out on the HUD / cluster is gone), no layout preview');
