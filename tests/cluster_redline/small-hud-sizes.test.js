'use strict';
// 1.6.79: the smaller HUD's parts up to 400 %, and its suggested arrangement (position / size menu), for every car; the usual HUD's largest sizes unchanged.
const assert=require('assert'),path=require('path'),base=process.argv[2]?path.join(path.resolve(process.argv[2]),'source/javascript'):path.join(__dirname,'../../apps/cluster_redline');
const D=require(path.join(base,'display-config')),S=require(path.join(base,'small-hud')),{settings}=require(path.join(base,'policy'));
const big={hudHeadwayScale:400,hudWeatherScale:900,hudTurnScale:400,hudMsgScale:400,navUniformScale:400,hudGearWidthScale:400,hudGearHeightScale:400,clusterGearWidthScale:400,clusterGearHeightScale:400};
{const c=settings(big);assert.deepStrictEqual([c.hudHeadwayScale,c.hudWeatherScale,c.hudTurnScale,c.hudGearWidthScale,c.clusterGearWidthScale],[200,200,300,200,200],'the usual HUD: as before');}
D.setSmallHud(true);
{const c=settings(big);assert.deepStrictEqual([c.hudHeadwayScale,c.hudWeatherScale,c.hudTurnScale,c.hudMsgScale,c.navUniformScale,c.hudGearWidthScale,c.clusterGearWidthScale],[400,400,400,400,400,400,200],'the small HUD to 400, the cluster not');}
// the arrangement: inside the view, nothing of the four over another (the alerts hide what is under them), nor over the navigation
const V=D.HUD_VIEW,inV=r=>r.x>=V.x&&r.y>=V.y&&r.x+r.w<=V.x+V.w&&r.y+r.h<=V.y+V.h,mode=o=>JSON.stringify({sport:{out:o},comfort:{out:o},eco:{out:o},other:{out:'comfort'}});let n=0;
for(const small of [true,false])for(const rpm of [false,true])for(const nav of [false,true])for(const h of ['off','simple'])for(const l of ['off','on'])for(const w of ['off','always'])for(const start of [{},{hudHeadwayScale:350,hudHeadwayScaleX:120,hudWeatherOffsetX:-300,hudCarAlertSize:300}]){
 D.setSmallHud(small);const most=small?200:130,raw=Object.assign({hudModeSetup:mode(rpm?'redline':'stock'),hudNavigationEnabled:nav,hudHeadway:h,hudTrafficLight:l,hudWeather:w},start),c0=settings(raw);assert.strictEqual(S.rpmOnHud(c0),rpm);
 assert.strictEqual(c0.hudWeather,w);const v=S.arrange(c0),c=settings(Object.assign({},raw,v));Object.keys(v).forEach(k=>assert.strictEqual(c[k],v[k],k));
 const on=['headway','light','weather'].filter(k=>S.PARTS[k].on(c)),rs=on.map(k=>S.PARTS[k].rect(c)),a=S.PARTS.alert.rect(c);rs.concat([a]).forEach(r=>assert(inV(r),JSON.stringify([raw,r])));
 rs.forEach((r,i)=>rs.slice(i+1).forEach(q=>assert(!D.overlaps(r,q),JSON.stringify([raw,r,q]))));if(rpm)assert.strictEqual(v.hudCarAlertSize,most);else rs.concat([a]).forEach(r=>{assert(r.y+r.h<=305,'above the car\'s own speed');assert(!D.overlaps(r,D.ACC_AREA),'off the car\'s own cruise control');});on.forEach(k=>assert(c[S.PARTS[k].scale]<=most));
 if(nav)['Direction','Text','Lanes'].forEach(k=>rs.concat([a]).forEach(r=>assert(!D.overlaps(r,D.navRect(c,k)),k+JSON.stringify([raw,r,D.navRect(c,k)]))));
 if(rpm)rs.forEach(r=>assert(small?r.x>=681:r.y>=267,'below the RPM screen; on the small HUD right of it'));if(small)rs.concat([a]).forEach(r=>assert(r.x>=105,'right of the small HUD\'s own limit sign'));on.forEach(k=>assert(c[S.PARTS[k].scale]>=(small&&rpm&&k==='weather'?90:100)));n++;}
assert.strictEqual(n,128);
if(process.argv[2]){
 // the HUD grid: all the small HUD shows (x 36-444 of 480), the usual HUD's 800 x 480 as before; made again when the HUD's size changes
 {const {GridOverlay}=require(path.join(base,'grid-overlay')),made=[],px=[],drops=[],g=new GridOverlay({image:o=>{made.push(o);return made.length;},pixels:(r,n,b)=>px.push(b.length),set(){},drop:r=>drops.push(r)});
  D.setSmallHud(true);g.tick(true);const m=S.place(made[0]);assert(m.x<=36&&m.x+m.w>=444,JSON.stringify(m));assert.strictEqual(px[0],made[0].iw*480*4);D.setSmallHud(false);g.tick(true);assert.deepStrictEqual(drops,[1]);assert.deepStrictEqual([made[1].x,made[1].w,made[1].iw,px[1]],[0,800,800,800*480*4]);g.close();}
 const {SettingsPage}=require(path.join(base,'settings-ui')),{Canvas}=require(path.join(base,'kit/canvas')),spec=require(path.join(base,'kit/app-spec.json')),vals={};spec.settings.forEach(x=>{vals[x.key]=x.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;},onChange(){}},()=>{},'test');let small=false;
 const scr=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{smallHud:small});return cv.targets||[];},tap=id=>{const t=scr().find(t=>t.id===id);assert(t,'no '+id);(t.run||t.act)();};
 page.selectTab(0);page.focus=page.keys().indexOf('hudPlace');page.activate();tap('place-arrange');assert.strictEqual(vals.hudHeadwayScale,130,'the usual HUD: 130 %');tap('place-arrange');assert.strictEqual(vals.hudHeadwayScale,D.defaults.hudHeadwayScale);page.placeMode='off';page.setPreview(false);
 small=true;vals.hudHeadway='simple';vals.hudHeadwayOffsetX=30;const before=JSON.stringify(vals);tap('place-arrange');assert.strictEqual(vals.hudHeadwayScale,200);assert(/~on$/.test(vals.layoutPreview),'shown on the HUD at once');
 assert.deepStrictEqual(page.arrangeOverlaps(page.config()),[]);for(const t of scr())assert(t.x>=0&&t.y>=0&&t.x+t.w<=1600&&t.y+t.h<=520);
 const nav0=vals.hudNavigationEnabled;vals.hudNavigationEnabled=false;vals.hudTurnSignals='on';vals.hudWeather='always';const put=[vals.hudWeatherOffsetX,vals.hudWeatherOffsetY];{const t=D.turnRect(page.config(),'left'),w=D.weatherRect(page.config());vals.hudWeatherOffsetX+=t.x-w.x;vals.hudWeatherOffsetY+=t.y-w.y;}assert.deepStrictEqual(page.arrangeOverlaps(page.config()),['Turn signals','Weather'],'what still overlaps is named, both of them');[vals.hudWeatherOffsetX,vals.hudWeatherOffsetY]=put;vals.hudNavigationEnabled=nav0;vals.hudTurnSignals=JSON.parse(before).hudTurnSignals;vals.hudWeather=JSON.parse(before).hudWeather;
 tap('place-arrange');const back=JSON.parse(before);['hudHeadwayScale','hudHeadwayOffsetX','hudHeadwayOffsetY','hudLightScale','hudLightOffsetX','hudCarAlertSize'].forEach(k=>assert.strictEqual(vals[k],back[k]===undefined?D.defaults[k]:back[k],k));
 // Size + goes on past 200 there, and stops at 200 on the usual HUD
 page.openLayout('features','Headway');const grow=()=>{for(let i=0;i<90;i++)page.adjust(2,1);return vals.hudHeadwayScale;};vals.hudHeadwayScale=100;vals.hudHeadwayOffsetX=0;scr();assert.strictEqual(grow(),400);
 small=false;scr();vals.hudHeadwayScale=100;assert.strictEqual(grow(),200);
}
D.setSmallHud(false);assert.deepStrictEqual(D.HUD_VIEW,{x:119,y:100,w:562,h:280},'the usual view back');
console.log('PASS: the smaller HUD: parts up to 400 %, the suggested arrangement without overlaps, undone; the usual HUD as before');
