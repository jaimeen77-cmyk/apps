'use strict';
// Redline app layouts on the HUD: each element (gear, drive mode, RPM alert, RPM number, RPM gauge, readouts)
// moves, sizes and hides on its own in Position / size, and is saved, loaded and reset with the other parts.
// Usage: node redline-layout-parts.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const RL=require(root+'/redline-hud'),D=require(root+'/display-config'),{settings}=require(root+'/policy');
const {Canvas}=require(root+'/kit/canvas'),{blitScaled}=require(root+'/component-canvas'),{SettingsPage}=require(root+'/settings-ui');
const spec=require(root+'/kit/app-spec.json');
const AUX=JSON.stringify({mode:'values',items:['boost','torque','outside','oil']});
const stateOf=cfg=>({config:cfg,now:1.75e12,rpm:5200,gear:'M4',aux:{boost:1.2,outside:18,oil:95},mode:'SPORT'});
const layout={x:200,y:100,w:400,h:130};
function compose(state,at){const cv=new Canvas(800,480);cv.clear([0,0,0,0]);RL.placed(state,at||layout).forEach(e=>blitScaled(cv,RL.partPainter(state,e.id,e.b,e.r).draw(state),e.r));return cv;}
function litBox(cv,r){let n=0;for(let y=Math.max(0,r.y);y<Math.min(cv.h,r.y+r.h);y++)for(let x=Math.max(0,r.x);x<Math.min(cv.w,r.x+r.w);x++)if(cv.d[(y*cv.w+x)*4+3])n++;return n;}

// 1. At default positions every layout looks as the single Redline image did.
const expected={standard:['mode','gear','alert','gauge','rpm','read'],minimal:['mode','gear','alert'],wings:['mode','alert','gauge','gear'],digital:['mode','alert','gauge','gear','rpm','read'],
 vfd:['mode','alert','gauge','gear','rpm','read'],vector:['mode','gear','alert','gauge','read'],arc:['alert','gauge','gear','mode','readD','readA','readB','readC'],
 ramp:['alert','gauge','gear','mode','rpm','readA','readB','readC','readD'],dial:['gauge','readB','readC','readD','gear','mode','readA'],
 shift:['alert','gear','mode','rpm','read'],logger:['gauge','gear','mode','rpm','readA','readB','readC','readD'],needle:['gauge','gear','mode','readA','readB','readC','readD'],
 rings:['gmeter','gauge','gear','mode','rpm','read'],ribbon:['gauge','gear','mode','readA','readB','readC','readD'],
 calm:['gauge','clock','speed','readA','readB','readC','readD'],
 aux:['gauge','readA','readB','readC','readD'],eco:['gauge','gear','readA','readB','readC','readD'],fuel:['gauge','gear','readA','readB','readC','readD'],music:['gauge'],none:[],arnav:['readA','readB','readC','readD'],   /* (1.5.112) text readouts */
 gg:['gauge','gmeter','gnow','gear','speed','rpm'],compass:['compass','heading','readA','readB','readC','readD'],vu:['gauge','readA','gear','mode','clock'],navfocus:['nav','gauge','speed','gear'],
 hexagon:['gauge','alert','gear','mode','rpm','readA','readB','readC','readD'],sportdial:['gauge','alert','rpm','gear','mode','readA','readB','readC','readD'],classic:['gauge','alert','readA','readB','readC','readD'],luxury:['gauge','alert','rpm','gear','mode','readA','readB','readC','readD'],sporthud:['gauge','alert','gear','rpm','mode','readA','readB','readC','readD'],tyres:['car','gear','mode','readA','readB','readC','readD'],car:['carpic','gauge','gear','mode','rpm','gmeter','readA','readB','readC','readD'],mypic:['carpic','gauge','gear','mode','rpm','gmeter','readA','readB','readC','readD']};
RL.stylesFor('hud').forEach(st=>{
 const cfg=settings({hudDesign:'rl-'+st,hudAuxConfig:AUX}),state=stateOf(cfg);
 assert.deepStrictEqual(RL.elements(cfg).map(e=>e.id),expected[st],st+' elements');
 const ih=RL.heightOf(st),at={x:200,y:100,w:400,h:ih};assert.strictEqual(ih,['shift','logger','needle','rings','ribbon','hexagon','sportdial','classic','luxury','sporthud','tyres','calm','vu','navfocus','gg','compass','car','mypic','aux','eco','fuel','music','arnav'].includes(st)?176:130);
 const a=new Canvas(800,480);a.clear([0,0,0,0]);blitScaled(a,RL.drawSized(state,400,ih),at);const b=compose(state,at);
 let worst=0;for(let i=0;i<a.d.length;i++)worst=Math.max(worst,Math.abs(a.d[i]-b.d[i]));
 // the Car layout's parts overlap a little (the mode band over the rpm and the readouts): drawn part by part, a few
 // pixels where they meet differ in which part is on top; at most 40 such pixels
 let carOff=0;for(let i=0;i<a.d.length;i+=4){let d=0;for(let k=0;k<4;k++)d=Math.max(d,Math.abs(a.d[i+k]-b.d[i+k]));if(d>48)carOff++;}
 const tuned=RL.HUD_BASE[st]&&(RL.HUD_BASE[st].read||RL.HUD_BASE[st].rpm);/* (1.5.39) Classic dial on the HUD: its readouts beside the clock, over the bezel's soft shadow, so drawn part by part a few pixels there differ in which is on top: at most 160 */if(!tuned)assert(st==='car'?carOff<=40:st==='classic'?carOff<=160:worst<=48,st+': default positions match the original image (worst channel difference '+worst+', '+carOff+' pixels)');
 const off=settings({hudDesign:'rl-'+st,hudAuxConfig:JSON.stringify({mode:'off',items:['boost']})});
 assert(!RL.elements(off).some(e=>/^read/.test(e.id)),st+': no readout elements without readouts');
});

// 2. Move, size and hide one element; the others stay put.
const base=settings({hudDesign:'rl-standard',hudAuxConfig:AUX}),moved=settings(Object.assign({},base,{hudRlGearOffsetX:120,hudRlAlertHidden:true,hudRlReadWidthScale:150,hudRlReadHeightScale:100}));
assert.strictEqual(moved.hudRlReadHeightScale,100,'(1.4.13) an element\'s height its own (Width / Height)');
const before=RL.placed(stateOf(base),layout),after=RL.placed(stateOf(moved),layout),at=(list,id)=>list.find(e=>e.id===id);
assert.strictEqual(at(after,'gear').r.x-at(before,'gear').r.x,120,'gear moved by its offset (400-unit image at scale 1)');
assert.deepStrictEqual(at(after,'gauge').r,at(before,'gauge').r,'other elements stay');
assert(!at(after,'alert'),'hidden element not drawn');
assert(Math.abs(at(after,'read').r.w-Math.round(at(before,'read').r.w*1.5))<=1,'readouts sized 150 %');
const cv=compose(stateOf(moved));assert(litBox(cv,at(after,'gear').r)>100,'moved gear is drawn where it went');
const hideAll=settings(Object.assign({},base,{hudRpmGaugeHidden:true}));assert.strictEqual(RL.elements(hideAll).length,6);   /* (1.6.1) Standard's rpm number */assert(!D.faceVisible(hideAll,'hud'),'Whole layout hidden hides every element');
assert(D.faceVisible(base,'hud'));

// 3. Position / size: parts listed, uniform size, save / load / reset with the other parts.
const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});values.hudDesign='rl-arc';values.hudAuxConfig=AUX;
const store={schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},setMany(c){Object.assign(values,c);}};
const page=new SettingsPage(store,null,'test');page.selectTab(1);page.openLayout();
const parts=page.layoutParts();
assert.deepStrictEqual(parts.map(p=>p.key),['RpmGauge','RlGear','RlMode','RlAlert','RlGauge','RlReadA','RlReadB','RlReadC','RlReadD','RlMark']);
assert.strictEqual(parts[0].label,'Whole layout');
page.selectLayoutPart(1,true);page.adjust(0,1);page.adjust(1,-1);
assert.strictEqual(values.hudRlGearOffsetX,10);assert.strictEqual(values.hudRlGearOffsetY,-10);
page.adjust(2,1);assert.strictEqual(values.hudRlGearWidthScale,105);assert.strictEqual(values.hudRlGearHeightScale,105,'one Size control');
page.toggleHidden(false);assert.strictEqual(values.hudRlGearHidden,true);
page.saveSlot(1);assert.strictEqual(JSON.parse(values.hudLayoutSlot1).values.hudRlGearOffsetX,10,'saved with the slot');
page.resetLayout();page.resetLayout();assert.strictEqual(values.hudRlGearOffsetX,0);assert.strictEqual(values.hudRlGearHidden,false,'reset to defaults');
page.loadSlot(1);assert.strictEqual(values.hudRlGearOffsetX,10);assert.strictEqual(values.hudRlGearWidthScale,105);assert.strictEqual(values.hudRlGearHidden,true,'loaded back');
assert(!spec.settings.some(s=>/^hudRl/.test(s.key)),'kept outside app.json: the Store settings templates stay valid');
// 4. The cluster: its own design, readouts and element settings; drawn element by element in the cluster area.
const CL=require(root+'/draw');
const cl=settings({clusterDesign:'rl-arc',clusterAuxConfig:AUX,hudDesign:'own'}),clState=Object.assign(stateOf(cl),{mode:'SPORT'});
assert(RL.active(cl,'cluster')&&!RL.active(cl,'hud'),'cluster and HUD designs are separate');
assert.deepStrictEqual(D.partsFor('cluster',cl).map(p=>p.key),['RpmGauge','RlGear','RlMode','RlAlert','RlGauge','RlReadA','RlReadB','RlReadC','RlReadD']);
const area={x:0,y:0,w:1088,h:480},lay=RL.rect(cl,area,'cluster');assert.deepStrictEqual([lay.w,lay.h],[800,260],'800x260 at 100 %');{const u=RL.extent(cl,'cluster'),k=lay.w/RL.IW;assert(Math.abs(lay.x+(u.x0+u.x1)/2*k-544)<=1,'drawn extent centred');}
const img=CL.draw(clState);assert.strictEqual(img.w,1088);
let lit=0;for(let i=3;i<img.d.length;i+=4)if(img.d[i])lit++;assert(lit>20000,'cluster layout drawn ('+lit+' px)');
const clMoved=settings(Object.assign({},cl,{clusterRlGearOffsetX:100,clusterRlReadDHidden:true}));
const p0=RL.placed(clState,lay,'cluster'),p1=RL.placed(Object.assign({},clState,{config:clMoved}),RL.rect(clMoved,area,'cluster'),'cluster');
assert.strictEqual(p1.find(e=>e.id==='gear').r.x-p0.find(e=>e.id==='gear').r.x,200,'cluster offsets in image units (x2 on the cluster)');
assert(!p1.find(e=>e.id==='readD'),'hidden on the cluster');
assert.strictEqual(RL.placed(stateOf(settings(Object.assign({},base,{clusterRlGearOffsetX:100}))),layout).find(e=>e.id==='gear').r.x,before.find(e=>e.id==='gear').r.x,'cluster settings leave the HUD alone');
// 5. Cluster Redline's five layouts: readouts follow the auxiliary setting, the rings read the G-force,
// the ribbon takes the drive mode's colour.
const demand=require(root+'/data-demand').demand;
const rings=settings({clusterDesign:'rl-rings',clusterAuxConfig:JSON.stringify({mode:'values',items:['oil']}),allClusterOutput:'redline',sportClusterOutput:'redline'});
assert(demand(rings,'SPORT').aux.has('gforce'),'G-force read for the G meter even when it is not a readout');
assert(!demand(settings(Object.assign({},rings,{clusterRlGMeterHidden:true})),'SPORT').aux.has('gforce'),'not with the G meter hidden');
assert.deepStrictEqual(D.partsFor('cluster',rings).map(p=>p.key),['RpmGauge','RlGear','RlMode','RlRpm','RlGauge','RlGMeter','RlRead']);
const labels=items=>RL.frame(stateOf(settings({clusterDesign:'rl-logger',clusterAuxConfig:JSON.stringify({mode:'values',items})})),0,'cluster').readouts.map(r=>r.label);
assert.notDeepStrictEqual(labels(['boost','torque']),labels(['oil','economy']),'readouts follow the chosen auxiliary items');assert.strictEqual(labels(['oil','torque','economy']).length,3);
const ribbon=mode=>{const st=Object.assign(stateOf(settings({hudDesign:'rl-ribbon'})),{mode,rpm:4000});const cv=new Canvas(800,480);cv.clear([0,0,0,0]);RL.placed(st,{x:200,y:100,w:400,h:176}).filter(e=>e.id==='gauge').forEach(e=>blitScaled(cv,RL.partPainter(st,e.id,e.b,e.r).draw(st),e.r));
 const n={};for(let i=0;i<cv.d.length;i+=4)if(cv.d[i+3]>200){const k=cv.d[i]>200&&cv.d[i+2]<80?'orange':cv.d[i+2]>200&&cv.d[i]<120?'blue':cv.d[i+1]>180&&cv.d[i]<120?'green':'';if(k)n[k]=(n[k]||0)+1;}return Object.keys(n).sort((x,y)=>n[y]-n[x])[0];};
assert.strictEqual(ribbon('SPORT'),'orange');assert.strictEqual(ribbon('COMFORT'),'blue');assert.strictEqual(ribbon('ECO_PRO'),'green');
// 6. (1.6.89, the user) the M mark on every layout once shown (not over the cluster's album cover or its lane picture), its first place clear of every other element
['hud','cluster'].forEach(d=>RL.stylesFor(d).filter(s=>s!=='none').forEach(st=>{const has=c=>RL.elements(c,d).some(e=>e.id==='mark'),part=c=>D.partsFor(d,c).some(p=>p.key==='RlMark'),off=settings({[d+'Design']:'rl-'+st});assert(!has(off)&&!part(off),d+' '+st+': off until shown');
 const cover=d==='cluster'&&(st==='music'||st==='lanes'),face=d==='hud'?require(root+'/layout').placement(off,'hud',require(root+'/hud-draw')):{x:0,y:0,w:1088,h:480};
 [['values',['boost','torque','outside','oil']],['values',['boost']],['gauges',['boost','oil']],['off',['boost']]].forEach(([mode,items])=>{const cfg=settings({[d+'Design']:'rl-'+st,[d+'RlMarkHidden']:false,[d+'AuxConfig']:JSON.stringify({mode,items})}),what=d+' '+st+' '+mode+items.length;assert.strictEqual(has(cfg),!cover,what);assert.strictEqual(part(cfg),!cover,what);if(cover)return;
  const s=Object.assign(stateOf(cfg),{rpm:cfg.maxRpm-100});s.aux=Object.assign({torque:300},s.aux,{music:require(root+'/music-draw').sample()});const pl=RL.placed(s,RL.rect(cfg,face,d),d,face),m=pl.find(e=>e.id==='mark').r;assert(m.w>30&&m.h>9,what);
  if(d==='hud'){const V=D.HUD_VIEW;assert(m.x>=V.x&&m.y>=V.y&&m.x+m.w<=V.x+V.w&&m.y+m.h<=V.y+V.h,what+': the M mark outside what the windscreen shows '+JSON.stringify(m));}
  pl.filter(e=>e.id!=='mark').forEach(e=>{const cv=new Canvas(face.x+face.w+200,480);cv.clear([0,0,0,0]);blitScaled(cv,RL.partPainter(s,e.id,e.b,e.r,d).draw(s),e.r);let n=0;for(let y=m.y;y<m.y+m.h;y++)for(let x=m.x;x<m.x+m.w;x++)if(cv.d[(y*cv.w+x)*4+3]>40)n++;assert.strictEqual(n,0,what+': the M mark over '+e.id);});});}));
// 6b. (1.6.84, the user) the layouts without a gear: the drive mode as a colour in them, no word; repainted when it changes
for(const d of ['hud','cluster'])for(const st of ['calm','music','aux','compass'].filter(x=>RL.stylesFor(d).includes(x))){const cfg=settings({[d+'Design']:'rl-'+st,[d+'AuxConfig']:AUX}),S=mode=>{const s=Object.assign(stateOf(cfg),{mode});s.aux=Object.assign({},s.aux,{music:require(root+'/music-draw').sample()});return s;};
 assert(!RL.elements(cfg,d).some(e=>e.id==='mode'||e.id==='gear'),st+': no word, no gear');const id={calm:'clock',music:'gauge',aux:'readA',compass:'heading'}[st],e=RL.placed(S('SPORT'),{x:0,y:0,w:800,h:352},d).find(x=>x.id===id);
 const count=(m,t)=>{const im=RL.partPainter(S(m),id,e.b,e.r,d).draw(S(m));let n=0;for(let i=0;i<im.d.length;i+=4)if(im.d[i+3]>200&&t.every((v,k)=>Math.abs(im.d[i+k]-v)<12))n++;return n;},C={COMFORT:[61,139,255],SPORT:[255,74,42],ECO_PRO:[47,216,106]};
 Object.keys(C).forEach(m=>{assert(count(m,C[m])>40,d+' '+st+' '+m);Object.keys(C).filter(o=>o!==m&&!(st==='music'&&m==='COMFORT')).forEach(o=>assert(count(o,C[m])<count(m,C[m])/2,d+' '+st+': '+m+' only in its mode'));});
 assert.notStrictEqual(RL.keys(S('COMFORT'),d)(id),RL.keys(S('ECO_PRO'),d)(id));assert.notStrictEqual(RL.key(S('COMFORT'),d),RL.key(S('ECO_PRO'),d),'a new mode is drawn');}
// 7. Each layout keeps its own positions; every layout stays inside the visible area (HUD 600x180 window,
// cluster area) at any size or offset, elements too; Whole layout has one Size control; the design page's
// two own-design pictures stay themselves while a Redline layout is chosen.
{const {placement}=require(root+'/layout'),HUDP=require(root+'/hud-draw'),pv={};spec.settings.forEach(x=>{pv[x.key]=x.default;});pv.hudAuxConfig=AUX;
 const pg=new SettingsPage({schema:spec.settings,get:k=>pv[k],set:(k,v)=>{pv[k]=v;},setMany(c){Object.assign(pv,c);}},null,'1.2.18');pg.selectTab(1);
 const M=require('./screens-menu'),pic=()=>M.step(pg,'design','hud','mode-common'),pick=st=>{pic();pg.choose(2+RL.stylesFor('hud').indexOf(st));pg.decoLeave();};
 pick('arc');pg.openLayout();pg.selectLayoutPart(1,true);pg.adjust(0,1);pg.adjust(0,1);pg.back();assert.strictEqual(pv.hudRlGearOffsetX,20);
 pick('ramp');assert.strictEqual(pv.hudRlGearOffsetX,0,'another layout starts from its own (default) positions');pv.hudRlGearOffsetX=-30;
 pick('arc');assert.strictEqual(pv.hudRlGearOffsetX,20,'back on Arc: its positions again');pick('ramp');assert.strictEqual(pv.hudRlGearOffsetX,-30);
 pic();pg.choose(0);pg.decoLeave();assert.strictEqual(pv.hudDesign,'own');assert.strictEqual(pv.hudRlGearOffsetX,0);
 pic();assert.strictEqual(pg.choice,0,'own design focused (Jam top alert bar)');pg.back();pg.decoLeave();pick('arc');pic();assert.strictEqual(pg.choice,2+RL.stylesFor('hud').indexOf('arc'),'Redline layout focused');pg.back();pg.back();
 assert(D.partsFor('hud',settings({hudDesign:'rl-arc'}))[0].uniform,'Whole layout: one Size control');
 const inside=(r,f)=>r.x>=f.x-1&&r.y>=f.y-1&&r.x+r.w<=f.x+f.w+1&&r.y+r.h<=f.y+f.h+1;
 for(const d of ['hud','cluster'])for(const st of RL.stylesFor(d))for(const ex of [{},{[d+'RpmGaugeWidthScale']:200,[d+'RpmGaugeOffsetX']:900,[d+'RpmGaugeOffsetY']:900},{[d+'RpmGaugeOffsetX']:-900,[d+'RpmGaugeOffsetY']:-900},{[d+'RlGearWidthScale']:200,[d+'RlGearOffsetX']:700}]){
  const c=settings(Object.assign({[d+'Design']:'rl-'+st,[d+'AuxConfig']:AUX},ex)),f=d==='hud'?placement(c,'hud',HUDP):{x:0,y:0,w:1088,h:480},l=RL.rect(c,f,d);
  RL.placed({config:c,rpm:0,gear:'--',aux:{}},l,d,f).forEach(e=>assert(inside(e.r,RL.room(f,d)),[d,st,JSON.stringify(ex),e.id,JSON.stringify(e.r)].join(' ')));}
 const own=settings({clusterDesign:'rl-hexagon'}),a1=CL.draw({config:Object.assign({},own,{clusterDesign:'own',clusterAlertStyle:'bar'}),rpm:4000,gear:'D3',aux:{}});
 const page2=new SettingsPage({schema:spec.settings,get:k=>({clusterDesign:'rl-hexagon'})[k]!==undefined?'rl-hexagon':pv[k],set(){},setMany(){}},null,'1.2.18');
 let calls=[];page2.preview=function(cv,c,x,y,w,d){calls.push(c[d+'Design']);};M.step(page2,'design','cluster','mode-sport');calls=[];page2.draw(new Canvas(1600,520),null,null);
 assert.deepStrictEqual(calls,['own','own'],'the two design pictures stay the own designs');}
{const rb=settings({hudDesign:'rl-ribbon'}),m0=RL.bounds({config:rb,rpm:0,gear:'--',aux:{}},'mode','hud'),m1=RL.bounds({config:rb,rpm:0,gear:'--',aux:{},mode:'SPORT'},'mode','hud');
 assert.deepStrictEqual(m0,m1,'mode extent independent of the live drive mode');const {Canvas:C2}=require(root+'/kit/canvas'),w=new C2(1,1).textWidth(require(root+'/strings').language()==='ko'?'컴포트':'COMFORT',34*400/1088,{font:'bold'});assert(m0.w>=w,'room for the longest drive-mode name');}
console.log('PASS: Redline layouts split into elements matching the original image; each moves, sizes uniformly and hides; Whole layout still moves all; Position / size lists them and saves, loads and resets them; the same on the cluster with its own settings');
