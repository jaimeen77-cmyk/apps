'use strict';
// 1.3.107 (the user): the HUD's parts stay on the HUD and look right untouched.
//  - navigation, vehicle alerts and the door picture stop at the HUD's edge (800 x 480) however far moved or enlarged,
//    and the Position / size editor stores no move past it (the first press back moves it);
//  - the lead car in the lane picture is drawn to our own car's scale: right behind us a little smaller than ours,
//    smaller the further it is.
// Optional argument: a built stage, for the editor and the lane picture.
const assert=require('assert'),path=require('path'),D=require('../../apps/cluster_redline/display-config'),{settings}=require('../../apps/cluster_redline/policy');
const V=D.HUD_VIEW,inside=(r,t)=>assert(r.x>=V.x&&r.y>=V.y&&r.x+r.w<=V.x+V.w&&r.y+r.h<=V.y+V.h,t+' in the HUD view: '+JSON.stringify(r));
for(const [x,y] of [[-1000,-1000],[1000,1000],[1000,-1000],[-1000,1000]]){
 const cfg=settings({hudNavOffsetX:x,hudNavOffsetY:y,hudTextOffsetX:x,hudTextOffsetY:y,hudLanesOffsetX:x,hudLanesOffsetY:y,hudThenOffsetX:x,hudThenOffsetY:y,hudCarAlertOffsetX:x,hudCarAlertOffsetY:y,hudDoorOffsetX:x,hudDoorOffsetY:y,navUniformScale:200,hudCarAlertScale:200,hudDoorScale:200});
 D.NAV_LAYOUT_PARTS.forEach(p=>inside(D.navRect(cfg,p.key),p.key));inside(D.doorRect(cfg),'door');
}
{const c=settings({});assert.deepStrictEqual(D.navRect(c,'Direction'),D.onHud(D.navRect(c,'Direction')),'the defaults unchanged');}
// (1.4.2) every HUD part's default place inside the windscreen's view, as it is (not pulled in)
{const c=settings({});const rs=D.unclamped(()=>[D.headwayRect(c),D.laneRect(c),D.lightRect(c),D.launchRect(c),D.doorRect(c),D.turnRect(c,'left'),D.turnRect(c,'right'),D.blindRect(c,'left'),D.blindRect(c,'right')].concat(D.NAV_LAYOUT_PARTS.map(p=>D.navRect(c,p.key))));
 rs.forEach((r,i)=>inside(r,'default '+i));}
if(process.argv[2]){
 const dir=path.join(path.resolve(process.argv[2]),'source/javascript');
 const {SettingsPage}=require(path.join(dir,'settings-ui')),spec=require(path.join(dir,'kit/app-spec.json'));
 const vals={};spec.settings.forEach(x=>{vals[x.key]=x.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},()=>{},'test');
 page.selectTab(3);page.openLayout();
 const i=page.layoutParts().findIndex(p=>p.key==='CarAlert');page.selectLayoutPart(i,true);
 for(let n=0;n<80;n++)page.adjust(0,-1);
 const atEdge=vals.hudCarAlertOffsetX,r=D.navRect(page.config(),'CarAlert');assert.strictEqual(r.x,D.HUD_VIEW.x,'held at the left edge (1.4.2: of the HUD view)');
 assert(atEdge>-1000,'no move past the edge stored: '+atEdge);
 page.adjust(0,1);assert(D.navRect(page.config(),'CarAlert').x>0,'the first press back moves it');
 page.back();
 // (1.4.5) the default design (Jam top line / circle) drawn inside the windscreen's view (its alert line was at y 75)
 {const H=require(path.join(dir,'hud-compose')),V=D.HUD_VIEW;for(const st of ['bar','circle']){const cv=H.draw({config:settings({appEnabled:true,allHudOutput:'redline',hudAlertStyle:st}),mode:'SPORT',rpm:6800,gear:'D4',renderRpm:true,shift:true,flash:true,aux:{boost:0.5,oil:96},torqueNm:250,powerPS:180});
  let y0=1e9,y1=0,x0=1e9,x1=0;for(let y=0;y<cv.h;y++)for(let x=0;x<cv.w;x++)if(cv.d[(y*cv.w+x)*4+3]>20){y0=Math.min(y0,y);y1=Math.max(y1,y);x0=Math.min(x0,x);x1=Math.max(x1,x);}
  assert(y0>=V.y&&y1<=V.y+V.h&&x0>=V.x&&x1<=V.x+V.w,st+': drawn '+[x0,y0,x1,y1]+' inside the view');}}
 // the lane picture's lead car
 const LL=require(path.join(dir,'lane-lines'));
 const lane={left:{y:1.6,type:'dashed',color:'white',margin:0.65},right:{y:-1.6,type:'solid',color:'white',margin:0.65},levels:{left:'ok',right:'ok'}};
 // our car: 1.9 m at 0.66 seen from CAR_D; a 1.85 m car right behind us (gap 0) a little narrower, then smaller each metre
 const own=1.9*454/(-1.6+20)*0.66,w=g=>LL.vehW(1.85,-1.6+4.7+g);
 assert(w(0)<own&&w(0)>own*0.75,'right behind us a little smaller than ours: '+w(0).toFixed(1)+' / '+own.toFixed(1));
 assert(w(1)<w(0)&&w(5)<w(1)&&w(25)<w(5),'smaller the further it is');
 [1,5,12,25].forEach(g=>{const im=LL.draw(Object.assign({},lane,{lead:{gap:g,closing:0,level:'ok',type:3}}),112,84);assert(im&&im.w===112,'draws at '+g+' m');});
}
console.log('PASS: HUD navigation / vehicle alerts / door stay on the HUD, no stored overshoot, the lead car to our car\'s scale');
