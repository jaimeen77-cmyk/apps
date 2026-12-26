'use strict';
// Entry-only migration; never writes a BMW setting.
function previous(store,old){
 old=old||{};
 if(old.autoStart===undefined)store.set('autoStart',old.appEnabled!==undefined?old.appEnabled===true:old.autoSport!==false);
 if(old.appEnabled===undefined&&old.autoSport===false)store.set('appEnabled',false);
 if(old.renderer==='software')store.set('renderer','auto');
 if(store.get('_outputsV')!==1){
  ['sport','all'].forEach(mode=>{
   const hud=mode+'HudOutput',cluster=mode+'ClusterOutput';
   if(old[hud]===undefined)store.set(hud,old.displayTarget==='hud'?'redline':'stock');
   if(old[cluster]===undefined)store.set(cluster,old.displayTarget===undefined||['map','panel'].includes(old.displayTarget)?'redline':'stock');
  });
  if(typeof old.widgetScale==='number')['clusterWidthScale','clusterHeightScale'].forEach(k=>{if(old[k]===undefined)store.set(k,old.widgetScale);});
  store.set('_outputsV',1);
 }
 // Apply the requested right-hand NAV position once, then keep user edits.
 if(store.get('_navRightV')!==1){store.set('hudNavOffsetX',280);store.set('hudTextOffsetX',280);store.set('_navRightV',1);}
 if(store.get('_displaySettingsV')===2)return;
 // Former all-mode choices were inactive while Sport was selected. Do not
 // unexpectedly enable those old defaults across Comfort/Eco after upgrading.
 if(old.displayMode!=='all'){store.set('allHudOutput','stock');store.set('allClusterOutput','stock');}
 store.set('hudAlertStyle','circle');store.set('clusterAlertStyle','circle');
 ['hud','cluster'].forEach(d=>{if(old[d+'AuxConfig']===undefined)store.set(d+'AuxConfig',JSON.stringify({mode:'gauges',items:['boost','torque']}));});
 store.set('navUniformScale',typeof old.hudNavWidthScale==='number'?old.hudNavWidthScale:100);
 const navY=typeof old.hudNavOffsetY==='number'&&isFinite(old.hudNavOffsetY)?old.hudNavOffsetY:0;
 if(navY<60)store.set('hudNavOffsetY',60);
 if(old.hudTextOffsetY===undefined)store.set('hudTextOffsetY',Math.max(0,navY-60));
 store.set('displaySettingsRevision',2);store.set('_displaySettingsV',2);
}
function migrate(store,old){
 old=old||{};const fresh=!Object.keys(old).length;previous(store,old);if(store.get('_layoutV3')!==1){
 ['hud','cluster'].forEach(d=>['Left','Right'].forEach(side=>['OffsetX','OffsetY','WidthScale','HeightScale'].forEach(s=>{
  const key=d+'Aux'+side+s,legacy=old[d+'Aux'+s];
  if(old[key]===undefined){const value=typeof legacy==='number'&&isFinite(legacy)?legacy:/Scale/.test(s)?100:0;store.set(key,d==='cluster'&&s==='OffsetY'&&value===0?50:value);}
 })));
 [['hudNavOffsetX',210],['hudNavOffsetY',30],['hudNavWidthScale',70],['hudNavHeightScale',70],['navUniformScale',70],['hudTextOffsetX',180],['hudTextOffsetY',10],['hudTextScale',65]].forEach(v=>store.set(v[0],v[1]));
 store.set('displaySettingsRevision',3);store.set('_layoutV3',1);
 }
 if(store.get('_visibilityV4')!==1){
  const scale=Number(store.get('navUniformScale'))||70;
  [['hudLanesOffsetX',store.get('hudNavOffsetX')],['hudLanesOffsetY',(Number(store.get('hudNavOffsetY'))||0)+Math.round(112*scale/100)+7],['hudLanesScale',scale],['hudAuxTextOffsetY',10]].forEach(v=>{if(old[v[0]]===undefined)store.set(v[0],v[1]);});
  store.set('displaySettingsRevision',4);store.set('_visibilityV4',1);
 }
 // (1.4.54, Korean edition) a fresh install (no settings saved yet) leaves the cluster as the car shows it in every drive mode: the cluster
 // settings are a hidden menu now (three presses on the HUD tab), so nothing turns them on unasked. Settings already
 // saved (an update) are left as they are.
 // (1.5.14) the vehicle alerts' size on its new scale (display-config alertSize): what was set, three times
 if(store.get('hudCarAlertSize')===undefined){const v=require('./display-config').alertSize({hudCarAlertScale:store.get('hudCarAlertScale')});if(v!==undefined)store.set('hudCarAlertSize',v);}
 // (1.5.95, the user) the lane lines' own place and size: once, where they were (the headway badge's, until 1.5.94)
 if(store.get('_laneOwnV')!==1){if(!fresh){const D=require('./display-config'),cfg={};['hudHeadwayScale','hudHeadwayScaleX','hudHeadwayScaleY','hudHeadwayOffsetX','hudHeadwayOffsetY','hudLaneLines','hudLaneSides'].forEach(k=>{const v=store.get(k);if(v!==undefined)cfg[k]=v;});
  const v=D.laneFromHeadway(require('./policy').settings(cfg));Object.keys(v).forEach(k=>store.set(k,v[k]));}store.set('_laneOwnV',1);}
 // (1.5.112) AR navigation now shows text readouts: once, an AR HUD keeps showing none (a text choice left from another layout is not shown unasked)
 if(store.get('_arAuxV')!==1){if(!fresh&&store.get('hudDesign')==='rl-arnav'){let m=null;try{m=JSON.parse(store.get('hudAuxConfig')||'null');}catch(e){}if(m&&m.mode==='values')store.set('hudAuxConfig',JSON.stringify({mode:'off',items:[]}));}store.set('_arAuxV',1);}
 if(fresh){   // (1.5.59) both editions
  store.set('sportClusterOutput','stock');store.set('allClusterOutput','stock');store.set('clusterModeSetup','');
  store.set('_setupHelper','new');}   // (1.6.111) the first setup helper opens by itself, once (main.js)
}
module.exports={migrate};
