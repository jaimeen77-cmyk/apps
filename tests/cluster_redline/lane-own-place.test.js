'use strict';
// 1.5.95 (the user: making the headway badge larger made the lane lines larger too): the lane lines have their own
// place and size (HUD position / size -> HUD features -> Lane lines), set once from the headway badge's on the update.
const assert=require('assert'),path=require('path');
const root=process.argv[2]?path.join(process.argv[2],'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const D=require(root+'/display-config'),{settings}=require(root+'/policy'),{migrate}=require(root+'/migrate');

// the headway badge's size and place no longer move the lane picture
{const a=D.laneRect(settings({hudLaneLines:'on'})),b=D.laneRect(settings({hudLaneLines:'on',hudHeadwayScale:150,hudHeadwayOffsetX:40,hudHeadwayOffsetY:30,hudHeadwayScaleX:130}));
 assert.deepStrictEqual(b,a,'the headway badge alone changed');
 assert.deepStrictEqual(a,{x:344,y:150,w:112,h:84},'the default place as before');}
// its own size and place: a larger one grows upwards (its bottom kept), round the same middle
{const a=D.laneRect(settings({hudLaneLines:'on'})),b=D.laneRect(settings({hudLaneLines:'on',hudLaneLinesScale:150}));
 assert.strictEqual(b.w,168);assert.strictEqual(b.h,126);assert.strictEqual(b.y+b.h,a.y+a.h,'grows upwards');assert.strictEqual(b.x+b.w/2,a.x+a.w/2,'round the same middle');
 const c=D.laneRect(settings({hudLaneLines:'on',hudLaneLinesOffsetX:-30,hudLaneLinesOffsetY:20}));assert.strictEqual(c.x,a.x-30);assert.strictEqual(c.y,a.y+20);
 const s=settings({hudLaneLinesScale:999,hudLaneLinesOffsetX:'x',hudLaneLinesHidden:true});assert.strictEqual(s.hudLaneLinesScale,200);assert.strictEqual(s.hudLaneLinesOffsetX,0);assert.strictEqual(s.hudLaneLinesHidden,true);
 assert(D.STRETCH.includes('hudLaneLines'),'its own width / height');}

// the update: where 1.5.94 drew it (tied to the headway badge), within a pixel
function old(cfg){const h0=D.headwayRect(cfg),s=(cfg.hudHeadwayScale||100)/100,w=Math.round((cfg.hudLaneLines==='on'&&cfg.hudLaneSides==='on'?200:112)*s),h=Math.round(84*s),sy=(cfg.hudHeadwayScaleY||100)/100;
 return D.grown(cfg,'hudHeadway',{x:Math.round(h0.x+(h0.w-w)/2),y:Math.round(h0.y-h*sy-4+(h*sy-h)/2),w,h});}
for(const sc of [50,100,150,200])for(const sx of [70,100,145])for(const oy of [-120,0,60])for(const sides of ['on','off']){
 const raw={hudLaneLines:'on',hudLaneSides:sides,hudHeadwayScale:sc,hudHeadwayScaleX:sx,hudHeadwayScaleY:100,hudHeadwayOffsetX:-50,hudHeadwayOffsetY:oy};
 const v={};Object.keys(raw).forEach(k=>{v[k]=raw[k];});v._outputsV=1;v._navRightV=1;v._displaySettingsV=2;v._layoutV3=1;v._visibilityV4=1;
 const store={get:k=>v[k],set:(k,x)=>{v[k]=x;}};migrate(store,Object.assign({},raw));
 assert.strictEqual(v._laneOwnV,1);const o=old(settings(raw)),n=D.laneRect(settings(v));
 ['x','y','w','h'].forEach(k=>assert(Math.abs(o[k]-n[k])<=1,JSON.stringify({raw,o,n})));
 // once only: the headway badge made larger afterwards leaves the lane picture
 v.hudHeadwayScale=200;migrate(store,Object.assign({},v));assert.deepStrictEqual(D.laneRect(settings(v)),n,'set once');}
// a fresh install: the defaults
{const v={},store={get:k=>v[k],set:(k,x)=>{v[k]=x;}};migrate(store,{});assert.strictEqual(v._laneOwnV,1);assert.strictEqual(v.hudLaneLinesScale,undefined);}

// HUD features: Lane lines beside Lead-car headway, each its own rect; Hide selected hides the lane picture alone
{const stage=process.argv[2];if(stage){const js=path.join(stage,'source/javascript'),fs=require('fs');
 const {SettingsPage}=require(path.join(js,'settings-ui')),spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8'));
 const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});Object.assign(v,{hudLaneLines:'on',hudHeadway:'detail'});
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:o=>Object.assign(v,o)},null,spec.version);
 page.openLayout('features','LaneLines');const parts=page.layoutParts(),i=parts.findIndex(p=>p.key==='LaneLines');
 assert.strictEqual(parts[i-1].key,'Headway','beside the headway');
 page.adjust(0,1);assert.strictEqual(v.hudLaneLinesOffsetX,10);assert.notStrictEqual(v.hudHeadwayOffsetX,10,'the headway stays');
 page.adjust(2,1);assert.strictEqual(v.hudLaneLinesScale,105);assert.strictEqual(v.hudHeadwayScale===undefined?100:v.hudHeadwayScale,100);}}

// the lane overlay: its own Hide selected (not in the preview)
{const {LaneOverlay}=require(root+'/lane-lines');let n=0;const client={image:()=>++n,set(){},pixels(){},drop(){}};
 const O=new LaneOverlay(client),val={left:{y:1.6,type:'dashed',color:'white',margin:0.7},right:{y:-1.6,type:'dashed',color:'white',margin:0.7},levels:{left:'ok',right:'ok'}};
 assert.strictEqual(O.tick(val,settings({hudLaneLines:'on',hudLaneLinesHidden:true}),false,null),false,'hidden');
 assert.strictEqual(O.tick(val,settings({hudLaneLines:'on',hudLaneLinesHidden:true}),true,null),true,'the preview shows it');}
console.log('lane-own-place ok');
