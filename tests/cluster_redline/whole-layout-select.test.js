'use strict';
// 1.4.10 (the user's bug): HUD Animation layout, Position / size, Drive mode tapped: Size did not grow it but moved it.
// Whole layout is selected on opening and a tapped element was added to it, so Size grew the whole layout about its
// centre (every element shifted) and Move moved the element twice. A Redline layout's Whole layout and its elements
// are now never selected together; the elements still select together, and so do the default design's parts.
// Usage: node whole-layout-select.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),RL=require(root+'/redline-hud');
const {settings,screenSettings}=require(root+'/policy'),spec=require(root+'/kit/app-spec.json');
function open(d,design,mode){
 const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});values[d+'Design']=design;
 values[d+'ModeSetup']=JSON.stringify({sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'redline'},other:{out:'comfort'}});
 const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},setMany(c){Object.assign(values,c);},onChange(){}},null,'test');
 page.selectTab(d==='hud'?1:2);if(mode)page.modeEdit(d,'sport');page.openLayout();
 const tap=(id)=>{const t=page.draw(new Canvas(1600,520)).targets.find(x=>x.id===id||/^part\d/.test(id)&&x.id===id.replace('part','partL'));assert(t,'no '+id);t.run();};
 return {values,page,tap,at:(key)=>page.layoutParts().findIndex(p=>p.key===key)};
}
const changed=(a,b)=>Object.keys(b).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])&&!/layoutPreview|ModeSetup/.test(k)).sort();
for(const d of ['hud','cluster'])for(const mode of [false,true])for(const st of ['car','standard','arc']){
 if(!RL.stylesFor(d).includes(st))continue;   // (1.4.54) Korean edition: no Animation on the HUD
 const tag=d+' rl-'+st+(mode?' (drive mode\'s own screen)':'');
 let o=open(d,'rl-'+st,mode);
 assert.deepStrictEqual([...o.page.layoutSelected],[],tag+': (1.6.16, the user) nothing selected on opening');o.tap('part'+o.at('RpmGauge'));
 assert.deepStrictEqual([...o.page.layoutSelected],['RpmGauge'],tag+': Whole layout once tapped');
 // the tapped element alone: Size grows it in place, Move moves it one step
 o.tap('part'+o.at('RlMode'));assert.deepStrictEqual([...o.page.layoutSelected],['RlMode'],tag+': Drive mode alone, not added to Whole layout');
 let v=Object.assign({},o.values);o.tap('size-plus0');
 assert.deepStrictEqual(changed(v,o.values),[d+'RlModeHeightScale',d+'RlModeWidthScale'],tag+': Size changes Drive mode only');
 assert.strictEqual(o.values[d+'RlModeWidthScale'],105);assert.strictEqual(o.values[d+'RlModeOffsetX']||0,0,tag+': and does not move it');
 v=Object.assign({},o.values);o.tap('right');
 assert.deepStrictEqual(changed(v,o.values),[d+'RlModeOffsetX'],tag+': Move moves Drive mode only');assert.strictEqual(o.values[d+'RlModeOffsetX'],10);
 // the picture: the element grew about its own centre, the rest stayed
 const cfg=settings(Object.assign({},o.values,{appEnabled:true})),c0=settings(Object.assign({},o.values,{[d+'RlModeWidthScale']:100,[d+'RlModeHeightScale']:100,[d+'RlModeOffsetX']:0}));
 const face=d==='hud'?require(root+'/layout').placement(cfg,'hud',require(root+'/hud-draw')):{x:0,y:0,w:1088,h:480};
 const placed=(c)=>RL.placed({config:c,rpm:5200,gear:'M4',aux:{},renderRpm:true},RL.rect(c,face,d),d,face);
 const a=placed(c0),b=placed(cfg),m0=a.find(e=>e.id==='mode').r,m1=b.find(e=>e.id==='mode').r;
 assert(m1.w>m0.w&&m1.h>m0.h,tag+': Drive mode drawn bigger');
 a.filter(e=>e.id!=='mode').forEach(e=>assert.deepStrictEqual(b.find(x=>x.id===e.id).r,e.r,tag+': '+e.id+' stays'));
 // another element joins Drive mode; Whole layout then selects alone again (and back to an element alone)
 o.tap('part'+o.at('RlGear'));assert.deepStrictEqual([...o.page.layoutSelected].sort(),['RlGear','RlMode'],tag+': the elements select together');
 o.tap('part0');assert.deepStrictEqual([...o.page.layoutSelected],['RpmGauge'],tag+': Whole layout alone');
 o.tap('part0');assert.strictEqual(o.page.layoutSelected.size,0,tag+': Whole layout tapped again: off, as before');
 o.tap('part'+o.at('RlGear'));o.tap('part0');o.tap('part'+o.at('RlGear'));assert.deepStrictEqual([...o.page.layoutSelected],['RlGear'],tag+': an element after Whole layout: alone');
 // a drive mode's own screen keeps what was set, and draws it in that mode
 if(mode){const want={[d+'RlModeWidthScale']:105,[d+'RlModeOffsetX']:10};o.page.modeEditEnd(true);
  const raw=Object.assign({},o.values,{appEnabled:true}),PF=new (require(root+'/bc-features').PageFeatures)({schema:()=>spec.settings,defaults:require(root+'/policy').DEFAULTS,settings}),sc=screenSettings(PF.use(raw,settings(raw),'SPORT').base,d,'SPORT');Object.keys(want).forEach(k=>assert.strictEqual(sc[k],want[k],tag+': '+k+' in Sport'));
  assert.strictEqual(o.values[d+'RlModeWidthScale'],100,tag+': the common screen unchanged');}
}
// the default design: its parts are separate parts (no Whole layout), selected together as before
{const o=open('hud','own',false);assert(!o.page.layoutParts().some(p=>p.uniform));assert.strictEqual(o.page.layoutSelected.size,0);o.tap('part0');o.tap('part1');assert.strictEqual(o.page.layoutSelected.size,2,'own design: RPM gauge and gear together');
 const v=Object.assign({},o.values);o.tap('right');assert.deepStrictEqual(changed(v,o.values),['hudGearOffsetX','hudRpmGaugeOffsetX']);}
console.log('PASS: Redline layouts: an element tapped in Position / size is selected alone (not with Whole layout), so Size grows it in place and Move moves it one step; elements select together, Whole layout alone; the same in a drive mode\'s own screen; the default design\'s parts select together as before');
