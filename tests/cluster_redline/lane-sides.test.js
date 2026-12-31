'use strict';
// 1.4.46 (the user): the lane picture's side lanes: chosen with the lane lines on (Lane lines → Off / On / Side lanes),
// the picture wider round the same middle, the front camera's road users in the lanes beside ours, a car in the blind spot
// beside us (90 % of ours) with an amber / red shadow, and the blind spot sound also with them on.
const assert=require('assert'),path=require('path'),fs=require('fs');
const root=path.join(__dirname,'../../apps/cluster_redline'),stage=process.argv[2];
const D=require(root+'/display-config'),{demand}=require(root+'/data-demand'),{settings}=require(root+'/policy');
// the setting and the place: off by default; with the lane lines on, wider (200 against 112) round the same middle
{const c={};D.normalize({},c);assert.strictEqual(c.hudLaneSides,'off');
 const a=D.laneRect(settings({hudLaneLines:'on'})),b=D.laneRect(settings({hudLaneLines:'on',hudLaneSides:'on'})),o=D.laneRect(settings({hudLaneLines:'off',hudLaneSides:'on'}));
 assert.strictEqual(a.w,112);assert.strictEqual(b.w,200);assert.strictEqual(o.w,112,'side lanes need the lane lines on');assert(Math.abs((a.x+a.w/2)-(b.x+b.w/2))<=1,'same middle');}
// the blind spot is read for them (it needs the engine speed)
{const off=demand(settings({appEnabled:true,hudLaneLines:'on'}),'COMFORT'),on=demand(settings({appEnabled:true,hudLaneLines:'on',hudLaneSides:'on'}),'COMFORT');assert(on.rpm,'engine speed read with the side lanes');void off;}
// the worker: the side lanes fed (camera objects beside us, the blind spot level), the blind spot read and its sound with them
{const w=fs.readFileSync(root+'/worker.js','utf8');
 assert(w.includes("const sidesHud = lanesOn && config.hudLaneSides === 'on', sidesFace = laneFaceOn && config.clusterLaneSides !== 'off', sidesOn = sidesHud || sidesFace;")&&w.includes('blindSpot.tick(at, (blindOn || sidesOn) && driveOn);')&&w.includes('const bs = blindOn || sidesOn ? blindSpot.read(at) : null'));
 assert(w.includes("return { wide: true, cut: laneOpposite.cut(), others, blind: { left: lvl('left'), right: lvl('right') } };"));}
if(stage){const js=path.join(stage,'source/javascript'),L=require(path.join(js,'lane-lines'));
 const base={left:{y:1.7,type:'dashed',color:'white',margin:0.75},right:{y:-1.05,type:'dashed',color:'white',margin:0.6},levels:{left:'ok',right:'ok'},surface:'dark',lead:{gap:28,level:'ok',type:3}};
 const red=(im,x0,x1)=>{let n=0;for(let y=0;y<im.h;y++)for(let x=x0;x<x1;x++){const i=(y*im.w+x)*4;if(im.d[i]>200&&im.d[i+1]<90&&im.d[i+2]<90&&im.d[i+3]>60)n++;}return n;};
 const plain=L.draw(base,112,84),wide=L.draw(Object.assign({},base,{wide:true,others:[{x:12,y:3.4,type:3}],blind:{left:2,right:0}}),200,84);
 assert.strictEqual(plain.w,112);assert.strictEqual(wide.w,200);
 assert(red(wide,0,70)>red(wide,130,200)+40,'the red shadow on the left: '+red(wide,0,70)+' / '+red(wide,130,200));
 const lit=(im)=>{let n=0;for(let i=3;i<im.d.length;i+=4)if(im.d[i]>0)n++;return n;};assert(lit(wide)>lit(plain)*1.4,'the side lanes drawn');
 // the grid reaches further ahead (1.4.46) and the picture stays the same size without the side lanes
 const {SettingsPage}=require(path.join(js,'settings-ui')),spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8')),v={};spec.settings.forEach(s=>v[s.key]=s.default);Object.keys(D.defaults).forEach(k=>{if(v[k]===undefined)v[k]=D.defaults[k];});
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>v[k]=x,setMany:o=>Object.assign(v,o),onChange(){}},()=>{},spec.version);
 const {Canvas}=require(path.join(js,'kit/canvas'));page.selectTab(0);page.activate(page.keys().indexOf('hudLamps'));page.activate(page.keys().indexOf('hudLaneLines'));
 const tap=(id)=>{const r=page.draw(new Canvas(1600,520),'',{});const t=(page.layoutActions||[]).find(x=>x.id===id);assert(t,'button '+id);t.act();void r;};
 v.hudLaneLines='off';tap('lanes-sides');assert.strictEqual(v.hudLaneSides,'off','dimmed while the lane lines are off');
 tap('lanes-basic');tap('lanes-sides');assert.strictEqual(v.hudLaneSides,'on');tap('lanes-sides');assert.strictEqual(v.hudLaneSides,'off','pressed again: off');}
console.log('lane sides ok');
