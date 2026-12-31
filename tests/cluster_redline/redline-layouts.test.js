'use strict';
// The Classic dial is a clock (Korean time): one fixed time, so a cached draw and a full draw see the same second.
Date.now=()=>Date.UTC(2026,10,14,1,8,37);
// Redline app HUD layouts (appsKOR apps/redline, MIT) as Cluster Redline HUD designs.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Canvas}=require(root+'/kit/canvas'),{getLanguage,t}=require(root+'/kit/i18n'),spec=require(root+'/kit/app-spec.json');
const RL=require(root+'/redline-hud'),HUD=require(root+'/hud-compose'),D=require(root+'/display-config'),K=require(root+'/render-state'),{settings}=require(root+'/policy'),{placement}=require(root+'/layout'),face=require(root+'/hud-draw');
const {SettingsPage}=require(root+'/settings-ui');
const alpha=(im,x0,y0,x1,y1)=>{let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(im.d[(y*im.w+x)*4+3])n++;return n;};
assert.strictEqual(RL.STYLES.length,32,'Redline app layouts and Cluster Redline\'s own (1.6.44: Route & standstill; 1.4.20: Compass; 1.4.54: Readouts only; 1.5.44: Pedal gauge; 1.5.46: Fuel economy gauge; 1.5.53: Music; 1.5.60: AR navigation)');
assert.deepStrictEqual(RL.CLUSTER_ONLY,['sportdial','vu','navfocus','guide','lanes']);/* (1.5.39) Classic dial and Tyres & trip on the HUD too */assert.deepStrictEqual(RL.GAUGE_LAYOUTS,['standard','digital','vfd','vector','ramp','shift','logger','ribbon','hexagon','classic','sporthud','sportdial','tyres','car','aux']);{const ko=require(root+'/strings').language()==='ko';assert.strictEqual(RL.stylesFor('hud').length,ko?23:24,'the HUD offers 23 (1.5.60: AR navigation) (1.5.53: Music) (1.5.46: Fuel economy gauge) (1.4.20: Compass; 1.4.54: Readouts only; 1.5.26: VFD glow, Vector arcade, Luxury arc out; 1.5.39: Classic dial, Tyres & trip in; 1.5.44: Pedal gauge), the Korean edition 19: no Animation (1.4.54)');
 // (1.5.26, the user) taken out: not offered, a saved one back to the app's own face
 ['vfd','vector','luxury'].forEach((s)=>{assert(!RL.stylesFor('hud').includes(s)&&!RL.stylesFor('cluster').includes(s),s);assert.strictEqual(settings({hudDesign:'rl-'+s}).hudDesign,'own');assert.strictEqual(settings({clusterDesign:'rl-'+s}).clusterDesign,'own');});
 ['vu','navfocus','gg'].forEach((s)=>{assert(!RL.stylesFor('cluster').includes(s),s);assert.strictEqual(settings({clusterDesign:'rl-'+s}).clusterDesign,'own');assert.strictEqual(RL.style({clusterDesign:'rl-'+s},'cluster'),null);});
 assert(RL.stylesFor('hud').includes('gg'),'G-G trail stays on the HUD');assert.strictEqual(RL.stylesFor('hud').includes('car'),!ko);}assert.deepStrictEqual(RL.HUD_ONLY,['sporthud','eco','fuel','arnav','none']);assert(!RL.stylesFor('cluster').includes('sporthud'));assert.strictEqual(settings({clusterDesign:'rl-sporthud'}).clusterDesign,'own');assert.strictEqual(settings({hudDesign:'rl-sporthud'}).hudDesign,'rl-sporthud');assert.strictEqual(settings({hudDesign:'rl-sportdial'}).hudDesign,'own','cluster-only on the HUD: back to the default design');assert.strictEqual(settings({hudDesign:'rl-classic'}).hudDesign,'rl-classic','1.5.39: Classic dial on the HUD too');assert.strictEqual(settings({clusterDesign:'rl-classic'}).clusterDesign,'rl-classic');assert(!RL.STYLES.includes('minimal')&&!RL.STYLES.includes('wings'));assert.strictEqual(settings({hudDesign:'rl-minimal',clusterDesign:'rl-wings'}).hudDesign,'own','a removed layout falls back to the own design');
assert.strictEqual(settings({}).hudDesign,'own');assert.strictEqual(settings({hudDesign:'rl-fivedial',clusterDesign:'rl-fivedial'}).clusterDesign,'own','a removed layout falls back to the own design');assert.strictEqual(settings({hudDesign:'rl-nope'}).hudDesign,'own');
assert.deepStrictEqual(RL.gearOf('M3'),{gear:3,stage:'D',mode:'M'});assert.deepStrictEqual(RL.gearOf('P'),{gear:0,stage:'P',mode:null});assert.strictEqual(RL.gearOf('--').gear,null);
const base={renderRpm:true,rpm:5900,gear:'M3',shift:false,flash:false,torqueNm:380,powerPS:260,mode:'SPORT',aux:{boost:1.05,oil:96,outside:18,clock:'23:00'}};
const own=HUD.draw(Object.assign({},base,{config:settings({})}));
const images={};
for(const st of RL.stylesFor('hud').filter(s=>s!=='none')){   // (1.7.13) no layout: no-layout.test.js
 const cfg=settings({hudDesign:'rl-'+st,hudAuxConfig:JSON.stringify({mode:'gauges',items:['boost','clock']})}),state=Object.assign({},base,{config:cfg});
 const hf=placement(cfg,'hud',face),r=RL.rect(cfg,hf,'hud'),sa=RL.safe(hf,'hud');
 assert(Math.abs(r.h/r.w-RL.heightOf(st)/400)<0.01,st+': a layout keeps its shape');
 // (1.5.60) AR navigation's arrow is drawn under its layout on purpose (ar-nav-layout.test.js): not counted below
 // (1.3.107) every layout the same drawn height as Standard's, at most 400 px wide, its middle on Standard's line
 // (1.5.62) AR navigation draws nothing of its own in its rectangle (the arrow has its own place and size): not measured
 // (1.7.15) nor the Pedal gauge: the Fuel economy gauge's size and place (pedal-gauge.test.js)
 if(st!=='arnav'&&st!=='eco'){const u=RL.extent(cfg,'hud'),k=r.w/RL.IW,dh=(u.y1-u.y0)*k,dw=(u.x1-u.x0)*k,cy=r.y+(u.y0+u.y1)/2*k,cx=r.x+(u.x0+u.x1)/2*k;
  // (1.7.60, the user: letters as large as the M shift lights') these eight are taller, from the same top edge down to y 238
  if(['logger','needle','rings','sporthud','tyres','gg','fuel'].includes(st))assert(dh>=136&&dh<=141&&dw<=404&&r.y+u.y0*k>=97&&r.y+u.y1*k<=239&&Math.abs(cx-400)<=2,st+': '+Math.round(dw)+' x '+Math.round(dh)+' drawn from '+(r.y+u.y0*k));else{
  assert(dh>=118&&dh<=126&&dw<=401,st+': '+Math.round(dw)+' x '+Math.round(dh)+' drawn, like Standard');assert(Math.abs(cy-162)<=2&&Math.abs(cx-400)<=2,st+': in the middle, on one line (1.4.3: 5 px lower)');}}
 if(st!=='arnav'){const u=RL.extent(cfg,'hud'),k=r.w/RL.IW;const down=((RL.HUD_BASE[st]||{}).y||0)*hf.h/240;assert(r.x+u.x0*k>=sa.x-1&&r.y+u.y0*k>=sa.y-1&&r.x+u.x1*k<=sa.x+sa.w+1&&r.y+u.y1*k<=sa.y+sa.h+down+1,st+' starts in the default design area, lowered by its tuned default');}
 const direct=HUD.draw(state),cached=HUD.draw(Object.assign({},state,{renderCache:HUD.createCache()}));
 if(st!=='arnav')assert(alpha(direct,r.x,r.y,r.x+r.w,r.y+r.h)>800,st+' draws its layout');
 if(!((RL.HUD_BASE[st]||{}).read)&&st!=='arnav')assert.strictEqual(alpha(direct,0,0,800,480),alpha(direct,r.x,r.y,r.x+r.w,r.y+r.h),st+' draws nothing outside its rectangle (no RPM face)');
 {let diff=0;for(let i=3;i<direct.d.length;i+=4)if((direct.d[i]>0)!==(cached.d[i]>0)||Math.abs(direct.d[i]-cached.d[i])>8)diff++;assert(diff<=direct.w*direct.h*0.001,st+': cached and direct paths agree ('+diff+' px)');}
 assert(!Buffer.from(direct.d).equals(Buffer.from(own.d)));images[st]=Buffer.from(direct.d);
 // rpm, gear and the shift flash change the picture and its cache key
 const hi=Object.assign({},state,{rpm:6900,shift:true,flash:true});assert.notStrictEqual(K.key(hi,'hud'),K.key(state,'hud'));
 if(st!=='compass'&&st!=='tyres'&&st!=='eco'&&st!=='fuel'&&st!=='music'&&st!=='arnav'){const on=x=>st==='calm'?Object.assign({},x,{config:Object.assign({},x.config,{hudRlCalmGaugeHidden:false})}):x;/* (1.7.80) the Calm clock's rpm bar is off until switched on */assert(!Buffer.from(HUD.draw(on(hi)).d).equals(images[st]),st);if(st==='calm')assert(Buffer.from(HUD.draw(hi).d).equals(images[st]),'off: no revs');}   /* 1.5.39: Tyres & trip shows no RPM, as on the cluster; 1.5.44: nor the Pedal gauge */   // (1.4.20) Compass shows no revs: the heading and the readouts only
 assert.strictEqual(alpha(HUD.draw(Object.assign({},state,{config:settings({hudDesign:'rl-'+st,hudRpmGaugeHidden:true})})),0,0,800,480),0,'hidden RPM gauge hides the layout');
}
// (My design is on the cluster only since 1.3.50: not among the HUD's images)
assert(!images.mypic,'My design: not on the HUD');
assert.strictEqual(new Set(Object.entries(images).filter(([k])=>k!=='mypic').map(([,b])=>b.toString('base64'))).size,RL.stylesFor('hud').length-1,'every layout distinct');
// Position / size moves and scales the layout through the RPM gauge part.
const moved=settings({hudDesign:'rl-standard',hudRpmGaugeOffsetX:40,hudRpmGaugeOffsetY:20,hudRpmGaugeWidthScale:150}),r0=RL.rect(settings({hudDesign:'rl-standard'}),placement(settings({}),'hud',face)),r1=RL.rect(moved,placement(moved,'hud',face));
{const f=placement(moved,'hud',face),u=RL.extent(moved,'hud'),k=r1.w/RL.IW;assert(r1.w>r0.w&&r1.x!==r0.x,'larger and moved');assert(r1.y+u.y1*k<=480+1&&r1.x+u.x1*k<=800+1,'but kept on the HUD picture');}
assert.deepStrictEqual(D.partsFor('hud',settings({hudDesign:'rl-arc'})).map(p=>p.key),['RpmGauge','RlGear','RlMode','RlAlert','RlGauge','RlReadA','RlReadB'],'Whole layout, then each element (default readouts: two)');
// Navigation and lanes stay alongside a layout.
const nav={visible:true,maneuverVisible:true,kind:'intersection',maneuver:'RIGHT',distanceText:'300 m',description:'강남대로',lanes:{visible:true,lanes:[{directions:['STRAIGHT_ON'],other:[],highlighted:true}]}};
const withNav=HUD.draw(Object.assign({},base,{config:settings({hudDesign:'rl-dial'}),navigation:nav}));assert(alpha(withNav,0,250,800,480)>500);
// Readouts follow the selected auxiliary items (clock only in gauges mode).
assert.deepStrictEqual(RL.readouts(Object.assign({},base,{config:settings({hudAuxConfig:JSON.stringify({mode:'gauges',items:['boost','clock']})})})).map(r=>r.value),['1.05','23:00']);
assert.deepStrictEqual(RL.readouts(Object.assign({},base,{config:settings({hudAuxConfig:JSON.stringify({mode:'off',items:['boost']})})})),[]);
// Settings: Design -> Redline app layouts -> pick; Cluster Redline designs switch back; screens are Korean.
const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});
const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},setMany(c){Object.assign(values,c);}},null,'1.2.5');
const english=[];const draw=()=>{const cv=new Canvas(1600,520),text=cv.text;cv.text=function(v,x,y,z,c,o){const shown=o&&o.literal?String(v):t(v);if(/[A-Za-z]{4,}/.test(shown.replace(/\b(Map on cluster|HUD|RPM|Redline|appsKOR|MIT|VFD|Map|M3|M4|M5|F80|G80|E60)\b/g,'')))english.push(shown);return text.apply(this,arguments);};page.draw(cv);};
const M=require('./screens-menu'),pic=(d)=>M.step(page,'design',d,d==='hud'?'mode-common':'mode-sport');pic('hud');draw();
page.choose(2+RL.stylesFor('hud').indexOf('arc'));assert.strictEqual(values.hudDesign,'rl-arc');{const cv=new Canvas(1600,520);page.draw(cv);assert(/F80/.test(cv.targets.find(t=>t.id==='deco-design').label),'its name on the button');}page.decoLeave();
page.openLayout();assert.deepStrictEqual(page.layoutParts().map(p=>p.key),['RpmGauge','RlGear','RlMode','RlAlert','RlGauge','RlReadA','RlReadB','RlMark'],'1.7.11: the M mark also while it is off');draw();page.back();
pic('hud');page.choose(1);page.decoLeave();assert.strictEqual(values.hudDesign,'own');assert.strictEqual(values.hudAlertStyle,'circle');
pic('cluster');draw();page.choose(2+RL.stylesFor('cluster').indexOf('ramp'));draw();assert.strictEqual(M.shown(page).clusterDesign,'rl-ramp','the cluster offers the Redline layouts too');assert.strictEqual(values.hudDesign,'own','HUD and cluster designs are separate');
page.decoLeave();pic('cluster');page.choose(0);assert.strictEqual(M.shown(page).clusterDesign,'own');assert.strictEqual(M.shown(page).clusterAlertStyle,'bar');page.decoLeave();
const song=require(root+'/music-draw').sample().title;   // the sample song's own title (on two lines) is no label
if(getLanguage()==='ko')assert.deepStrictEqual(english.filter(v=>!song.includes(v)),[],'untranslated labels');
console.log('PASS: nine Redline app layouts (HUD, and cluster picker) drawn 1:1 at HUD size with live rpm/gear/shift, aux readouts, navigation alongside, Position / size, settings picker');
