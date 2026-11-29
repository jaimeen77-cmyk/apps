'use strict';
// 1.4.11 (the user's bug): Sport with the common screen (Jam top alert), Comfort with BC mode (a BC page's screen set on
// the common screen), Sport again: the common screen as it was on the HUD and on the cluster, also after a restart.
const assert=require('assert');
const {BcFollow,setNow,commonKeys}=require('../../apps/cluster_redline/bc-follow');
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
(async()=>{
 setNow({cluster:false,hud:false});
 const values={hudModeSetup:'',clusterModeSetup:'',allHudOutput:'bc',sportHudOutput:'redline',allClusterOutput:'bc',sportClusterOutput:'redline',bcHmi:'ID7',bcPages:'',bcHudPages:'',bcStart:'last',bcIndex:1,bcCluster:'',bcCommon:'',
  hudDesign:'own',hudAlertStyle:'bar',hudAuxConfig:'{"mode":"gauges","items":["boost","torque"]}',hudGearOffsetX:12,
  clusterDesign:'own',clusterAlertStyle:'bar',clusterAuxConfig:'{"mode":"gauges","items":["boost","torque"]}',clusterRlLayouts:'{}'};
 const L=[],settings={get:k=>values[k],set:(k,v)=>{values[k]=v;L.forEach(f=>f(k,v));},onChange:f=>L.push(f)};
 const signals={loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:()=>Promise.resolve({shutdown(){}})};
 // main.js's apply: the page's values set on the common screen
 const apply=(v)=>Object.keys(v).forEach(k=>settings.set(k,v[k]));
 assert(commonKeys('hud',settings).includes('hudGearOffsetX')&&commonKeys('hud',settings).includes('hudDesign')&&!commonKeys('hud',settings).some(k=>/^cluster/.test(k)));
 assert(!commonKeys('hud',settings).some(k=>/^hud(Nav|Turn|Headway|Light|Launch|Door|Acc)/.test(k)),'only the design screen, never the HUD features');
 let f=new BcFollow({settings,signals,apply});await flush();
 const before=JSON.stringify([values.hudDesign,values.hudAlertStyle,values.hudAuxConfig,values.hudGearOffsetX,values.clusterDesign,values.clusterAlertStyle,values.clusterAuxConfig]);
 // Comfort: BC mode on both, page "efficiency": rl-needle
 setNow({cluster:true,hud:true});
 assert.strictEqual(values.hudDesign,'rl-needle','BC page on the HUD');assert.strictEqual(values.clusterDesign,'rl-needle','BC page on the cluster');
 values.hudGearOffsetX=40;   // a BC page's own place
 // Sport again: the common screen back
 setNow({cluster:false,hud:false});
 assert.strictEqual(JSON.stringify([values.hudDesign,values.hudAlertStyle,values.hudAuxConfig,values.hudGearOffsetX,values.clusterDesign,values.clusterAlertStyle,values.clusterAuxConfig]),before,'Sport: the common screen as it was');
 assert.strictEqual(values.bcCommon,'{}','nothing kept once back');
 // a restart in Comfort: what was kept on going in stays the one put back
 setNow({cluster:true,hud:true});f.stop();
 const kept=values.bcCommon;setNow({cluster:false,hud:false});   // a new process: nobody listening yet, not in BC mode
 f=new BcFollow({settings,signals,apply});await flush();
 setNow({cluster:true,hud:true});   // its first frame, still in Comfort
 assert.strictEqual(values.bcCommon,kept,'a restart in BC mode keeps the first');
 setNow({cluster:false,hud:false});
 assert.strictEqual(values.hudDesign,'own');assert.strictEqual(values.hudAlertStyle,'bar');assert.strictEqual(values.clusterDesign,'own');
 f.stop();
 console.log('PASS: BC mode: the common screen kept going in and put back leaving it (HUD and cluster, also after a restart)');
})().catch(e=>{console.error(e);process.exitCode=1;});
