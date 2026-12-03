'use strict';
// 1.5.2 (the user): in the layout list a press shows the layout on the HUD / cluster itself (the layout preview, whatever the
// drive mode shows); a second press on it selects it (then its auxiliary values, as before); Back, another tab or leaving
// put the layout there before back, with its saved positions.
// Usage: node layout-tryout.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),D=require(root+'/display-config'),{settings}=require(root+'/policy'),RL=require(root+'/redline-hud');
const spec=require(root+'/kit/app-spec.json');
function page(saved){const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,saved||{});const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)};
 const p=new SettingsPage(st,()=>{},spec.version);p.selectTab(1);p.open='rlDesign';return {p,v};}
const idx=(p,st)=>{const list=['jam-bar','jam-circle'].concat(RL.stylesFor(p.display(),p.config()));const i=list.indexOf(st);assert(i>=0,st);return i;};
{const {p,v}=page({hudDesign:'rl-standard',hudRpmGaugeOffsetX:40});
 p.pickLayout(idx(p,'aux'));assert.strictEqual(v.hudDesign,'rl-aux','shown at once');assert.strictEqual(p.open,'rlDesign','not selected yet');
 const pv=D.layoutPreview(settings(v));assert(pv&&pv.display==='hud'&&pv.part==='Design','the HUD preview: '+v.layoutPreview);
 p.pickLayout(idx(p,'digital'));assert.strictEqual(v.hudDesign,'rl-digital','another one shown');
 p.back();assert.strictEqual(v.hudDesign,'rl-standard','Back: the one before');assert.strictEqual(v.hudRpmGaugeOffsetX,40,'with its positions');assert.strictEqual(v.layoutPreview,'');}
{const {p,v}=page({hudDesign:'rl-standard'});
 p.choice=idx(p,'aux');p.press();assert.strictEqual(v.hudDesign,'rl-aux');assert.strictEqual(p.open,'rlDesign');
 p.press();assert.strictEqual(p.open,'auxMode','the second press (controller) selects it');assert.strictEqual(v.hudDesign,'rl-aux');assert.strictEqual(v.layoutPreview,'');
 p.back();assert.strictEqual(p.open,'rlDesign');p.back();assert.strictEqual(v.hudDesign,'rl-aux','selected: kept after Back');}
{const {p,v}=page({hudDesign:'own',hudAlertStyle:'bar'});p.pickLayout(idx(p,'jam-circle'));assert.strictEqual(v.hudAlertStyle,'circle');p.selectTab(0);assert.strictEqual(v.hudAlertStyle,'bar','another tab: back');
 const q=page({hudDesign:'own'});q.p.pickLayout(idx(q.p,'vfd'));q.p.leave();assert.strictEqual(q.v.hudDesign,'own','left the screen: back');assert.strictEqual(q.v.layoutPreview,'');}
// the cluster too; touch goes through the try-out
{const {p,v}=page({clusterDesign:'rl-standard'});p.selectTab(2);p.open='rlDesign';const cv=p.draw(new Canvas(1600,520));const t=cv.targets.find(r=>r.id==='rl-luxury');t.act();
 assert.strictEqual(v.clusterDesign,'rl-luxury');assert(/^cluster:Design@/.test(v.layoutPreview));assert.strictEqual(D.layoutPreview(settings(v)).display,'cluster');t.act();assert.strictEqual(p.open,'auxMode');}
console.log('PASS: layout try-out: a press shows the layout on the HUD / cluster (preview), a second press selects it; Back, another tab or leaving restore the one before with its positions');
