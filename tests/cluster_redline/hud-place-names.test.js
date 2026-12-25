'use strict';
// 1.6.89: HUD position / size in Basic: every name is inside its button, in English and Korean, with the M mark (one more in the
// row) and without.
const assert=require('assert'),path=require('path');if(!process.argv[2]){console.log('SKIP: hud-place-names needs a built stage');process.exit(0);}
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),bad=new Set();
for(const lang of ['en','ko']){Object.keys(require.cache).forEach(k=>{if(k.startsWith(root))delete require.cache[k];});
 const i18n=require(root+'/kit/i18n');i18n.getLanguage=()=>lang;if(lang==='en')i18n.t=v=>String(v==null?'':v);
 const {SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),RL=require(root+'/redline-hud'),spec=require(root+'/kit/app-spec.json'),v={};
 spec.settings.forEach(x=>{v[x.key]=x.default;});v.hudAnimation='on';const names=new Set(),page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},()=>{},'t'),plain=page.button;let on=false;
 page.button=function(cv,t,label,x,y,w){if(on&&y<260){names.add(label);if(cv.textWidth(label,18)>w)bad.add([lang,v.hudDesign,v.hudRlMarkHidden?'':'M',label,w].join(' '));}return plain.apply(this,arguments);};
 for(const st of RL.stylesFor('hud',{hudAnimation:'on'}))for(const mark of [true,false]){Object.assign(v,{hudDesign:'rl-'+st,hudRlMarkHidden:!mark,hudAuxConfig:JSON.stringify({mode:'values',items:['boost','torque','outside','oil']})});
  on=false;page.open=null;page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();const cv=new Canvas(1600,520);page.draw(cv,'',{});const go=cv.targets.find(t=>t.id==='place-layout');assert(go,st+': place-layout');(go.run||go.act)();on=true;page.draw(new Canvas(1600,520),'',{});}
 assert(names.has(lang==='en'?'M mark':'M 마크')&&names.has(lang==='en'?'Gearbox mode':'변속 모드'),lang+': '+[...names].join());}
assert.deepStrictEqual([...bad],[]);
console.log('PASS: HUD position / size: every name inside its button, English and Korean, with the M mark and without');
