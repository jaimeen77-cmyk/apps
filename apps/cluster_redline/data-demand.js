'use strict';
const D=require('./display-config'),{SOURCES,auxOf}=require('./aux-info'),{PROJECTED}=require('./projection-config');
const G='de.bmw.infotainment.navigation.guiding.Guidance',F='de.bmw.infotainment.drivingexcitement.FES',C='de.bmw.infotainment.vehicle.CDS',V='de.bmw.infrastructure.VehicleInformation';
// eDrive: the car recognised as one (hv-battery.js, 1.6.113); the eDrive vehicle type says so too
function demand(base,mode,eDrive,noMode){
 // each face as it draws in this drive mode (1.3.84: a mode's own screen); the mode not known: the common screens
 const per={hud:mode===null?base:require('./policy').screenSettings(base,'hud',mode),cluster:mode===null?base:require('./policy').screenSettings(base,'cluster',mode)};
 const cfg=new Proxy(base,{get:(t,k)=>typeof k==='string'&&/^hud/.test(k)?per.hud[k]:typeof k==='string'&&/^cluster/.test(k)?per.cluster[k]:t[k]});
 const fields=new Set(),aux=new Set(),nav=D.navVisible(cfg,mode),enabled=cfg.appEnabled;
 const faces=['hud','cluster'].filter(d=>enabled&&D.faceVisible(cfg,d)&&(mode===null?D.rpmOutputPossible(cfg,d==='hud'?'Hud':'Cluster'):D.rpmOutput(cfg,d==='hud'?'Hud':'Cluster',mode)||D.bcModeNow(cfg,mode,d==='hud'?'Hud':'Cluster')));
 faces.forEach(d=>D.visibleMetrics(cfg,d).forEach(k=>aux.add(k)));
 // The G-force + RPM rings layout's G meter reads the G-force whatever the readouts are.
 faces.forEach(d=>{if(cfg[d+'Design']==='rl-classic'&&!cfg[d+'RpmGaugeHidden']&&!cfg[d+'RlTempHidden'])aux.add('oil');});
 faces.forEach(d=>{if(cfg[d+'Design']==='rl-rings'&&!cfg[d+'RpmGaugeHidden']&&!cfg[d+'RlGMeterHidden'])aux.add('gforce');});
 // The Car layout: its car picture follows the G (car-meter.js), and its small G meter shows it.
 faces.forEach(d=>{if(cfg[d+'Design']==='rl-gg'&&!cfg[d+'RpmGaugeHidden']&&!cfg[d+'RlGMeterHidden'])aux.add('gforce');});   // (G-G trail, 1.3.72)
 faces.forEach(d=>{if(cfg[d+'Design']==='rl-car'&&!cfg[d+'RpmGaugeHidden']&&(!cfg[d+'RlCarPicHidden']||!cfg[d+'RlGMeterHidden']))aux.add('gforce');});
 // (its GIFs on the cluster, my-picture.js, follow the gear and speed and, for the turns, the same sideways G)
 // the blind spot warning reads the mirror lamps (and the gearbox oil readout its unit, 1.3.106) only while the engine runs: it needs the engine speed
 // (1.6.92) an eDrive car driving on electricity (electric-drive.js): the engine speed (0) and our speed tell that it is driven,
 // for the blind spot, the danger alerts, the battery voltage and the trip summary
 const laneFace=faces.includes('cluster')&&cfg.clusterDesign==='rl-lanes'&&!cfg.clusterRpmGaugeHidden;   // the cluster's Lane lines (cluster-lanes.js)
 const ed=cfg.engineProfile==='hybrid'||eDrive===true,drives=enabled&&(cfg.hudTurnBlindSpot==='on'||cfg.hudLaneLines==='on'&&cfg.hudLaneSides==='on'||laneFace&&D.sidesOn(cfg)||['hudTpms','hudIce','hudIceCold','hudRest','hudBattery'].some(k=>cfg[k]==='on')||cfg.greetBye==='summary'||aux.has('batteryVoltage')),electric=ed&&drives;
 const rpmFace=faces.some(d=>D.faceRpmNeeded(cfg,d)),rpmAsked=electric||rpmFace||aux.has('batteryVoltage')||aux.has('hvCharge')||aux.has('gearbox')||aux.has('dpfSoot')||aux.has('dpfKm')||enabled&&cfg.hudDpf==='on'&&D.isDiesel()||enabled&&cfg.hudTurnBlindSpot==='on'||enabled&&cfg.hudLaneLines==='on'&&cfg.hudLaneSides==='on'||laneFace&&D.sidesOn(cfg),torque=aux.has('torque')||aux.has('power'),gear=faces.some(d=>!cfg[d+'GearHidden'])||aux.has('gear');
 // (1.5.60) the AR navigation layout: the yaw rate (how far the car has turned), the speed, the guidance
 const arNav=faces.includes('hud')&&cfg.hudDesign==='rl-arnav'&&!cfg.hudRpmGaugeHidden;if(arNav){aux.add('yaw');aux.add('steer');}
 // (1.6.44) the cluster's Route & standstill (guide-face.js): the guidance whatever the HUD's navigation is set to, and our speed
 const guide=faces.includes('cluster')&&cfg.clusterDesign==='rl-guide'&&!cfg.clusterRpmGaugeHidden;
 // (1.7.46) the turn zoom map: the phone's turn and its distance, whatever the HUD's navigation is set to
 const zoom=enabled&&cfg.hudZoomMap==='on'&&!cfg.hudZoomMapHidden;
 const navAny=enabled&&(zoom||nav.direction||nav.text||nav.lanes||cfg.arTurnCheck==='on'||arNav||guide),turns=enabled&&(zoom||nav.direction||nav.text||cfg.arTurnCheck==='on'||arNav||guide);
 const navPotential=enabled&&cfg.hudNavigationEnabled&&cfg.navDisplayMode!=='stock'&&D.NAV_PARTS.some(p=>p.key!=='Then'&&!cfg[p.prefix+'Hidden']);
 const modeNeeded=navPotential||enabled&&/"fav|"features"|"over"|"waze"|"map"/.test((base.hudModeSetup||'')+(base.clusterModeSetup||''))||enabled&&['hud','cluster'].some(d=>D.faceVisible(cfg,d)&&D.rpmOutputPossible(cfg,d==='hud'?'Hud':'Cluster'));
 // (1.7.14) some of the HUD's drive modes on the stock display, some not: the mode says whether the features show
 const hudOuts=D.MODE_GROUPS.map(g=>D.modeSetup(base,'hud')[g].out),stockSome=enabled&&hudOuts.includes('stock')&&hudOuts.some(o=>o!=='stock'&&o!=='comfort');
 // (1.7.98) the drive mode not known: the engine speed tells whether the car runs (policy.js guessMode)
 const rpm=rpmAsked||noMode===true&&(modeNeeded||stockSome);
 const add=(i,f)=>fields.add(i+(f?'.'+f:''));
 if(modeNeeded||stockSome)add(F,'statusFESVehicleDynamicSwitchHMI');if(rpm)add(C,'statusEngineSpeed2');if(torque)add(F,'statusActualValueTorque2');
 // (1.4.45) the parking radar: the gear (R / P) and the speed, whatever the layouts show
 const pdc=enabled&&cfg.hudPdc==='on'&&!cfg.hudPdcHidden;
 // (1.6.93) the electric power's value check (electric-check.js)
 // (1.6.113) and the electric power the rpm bar shows while driving on electricity (electric-power.js)
 if(ed&&(rpmFace||enabled&&cfg.electricCheck==='on'))add('de.bmw.infotainment.drivingexcitement.Efficiencytainment2','statusPowerRelativHybrid');
 // (1.7.45) our speed with it: what the battery gives a standing car is not the motor's (hv-power.js)
 if(electric||ed&&(rpmFace||enabled&&cfg.electricCheck==='on'))add('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2');
 // (1.7.80) the Calm clock's speed asks for it itself: it was empty with every feature that reads our speed off
 const calm=faces.some(d=>cfg[d+'Design']==='rl-calm'&&!cfg[d+'RpmGaugeHidden']&&!D.partHidden(cfg,d,'RlSpeed'));
 if(arNav||guide||laneFace||calm)add('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2');
 // (1.6.42, an ID 6.5 driver's road-alerts.log: speed null on every line, the vehicle alerts off) the lead-car headway
 // (its time gap and the moving-off alert's standing) reads our speed too: asked for whenever it is on, not only with
 // the vehicle alerts, the AR layout or the 0-100 screen
 if(enabled&&cfg.hudHeadway&&cfg.hudHeadway!=='off')add('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2');
 // (1.6.63) the lane picture too: which way a car beside us goes, the bend, the line warning from 30 km/h
 if(enabled&&(cfg.hudLaneLines==='on'||cfg.hudCutin!=='off'||cfg.hudVru!=='off'))add('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2');
 // (1.6.59) the goodbye's trip summary (trip-meter.js) counts the distance, the average and the top speed from our speed:
 // asked for itself, not only with the vehicle alerts or the headway (a driver's summary had the time and 0 for the rest)
 if(enabled&&cfg.greetBye==='summary')add('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2');
 if(gear||pdc){add(V,'statusGearboxDrive');add(V,'DataPowerTrain2');add('de.bmw.infotainment.misc.MDrive','dataDisplayGearbox');}
 // The Tyres & trip layout's car reads the tyre temperatures and pressures.
 faces.forEach(d=>{if(cfg[d+'Design']==='rl-tyres'&&!cfg[d+'RlCarHidden'])aux.add('tyres');});
 // (1.4.33 fix) the HUD weather badge's outside temperature: asked here, where the subscriptions are made (1.4.32 asked
 // for it after them, so it came only while a face showed the outside temperature)
 if(enabled&&cfg.hudWeather&&cfg.hudWeather!=='off')aux.add('outside');
 // (1.6.6) engine warm-up: the oil temperature (the readouts' slow source)
 if(enabled&&cfg.hudWarm==='on')aux.add('oil');
 // (1.6.7) the tyre pressure alert: the TPMS pressures (the Tyres & trip layout's)
 if(enabled&&cfg.hudTpms==='on')aux.add('tyres');
 // (1.6.8) the ice warning: the outside temperature; cold tyres: the TPMS temperatures
 if(enabled&&cfg.hudIce==='on')aux.add('outside');
 if(enabled&&cfg.hudIceCold==='on')aux.add('tyres');
 // (1.6.8) the low battery: the battery charge (the readouts' Battery charge)
 if(enabled&&cfg.hudBattery==='on')aux.add('batteryCharge');
 // (1.5.60) the AR turn check: the yaw rate, and the guidance as for the HUD arrow (ar-turn-check.js)
 const arCheck=enabled&&cfg.arTurnCheck==='on';if(arCheck){aux.add('yaw');aux.add('steer');}
 SOURCES.forEach(s=>{if(Object.keys(s.members).some(k=>aux.has(auxOf(k))))add(s.iface,s.field);});
 // Cluster yields to route guidance: watch the guidance state while the cluster face is shown.
 const yieldNav=enabled&&(cfg.clusterYieldGuidance!=='off'||/"waze":"on"/.test(base.clusterModeSetup||'')||/"bc"/.test(base.clusterModeSetup||'')&&/"map":"on"/.test(base.bcPages||''))&&faces.includes('cluster');
 // Yield also follows the phone's own guidance flags (Waze over CarPlay / Android Auto), not only the guidance channel.
 if(yieldNav&&!navAny){add(G,'guidanceState');add(G,'guidingProvider');Object.keys(PROJECTED).forEach(p=>['projectedGuidanceActive','projectedGuidanceMetadataAvailable'].forEach(f=>add(PROJECTED[p].iface,f)));}
 if(navAny){add(G,'guidanceState');add(G,'guidingProvider');Object.keys(PROJECTED).forEach(p=>['projectedGuidanceActive','projectedGuidanceMetadataAvailable'].forEach(f=>add(PROJECTED[p].iface,f)));}
 // HUD turn signals: the light module's two indicator fields, whenever the arrows are switched on (they show with
 // the stock HUD too, so no RPM face or navigation is needed).
 const turnSignals=enabled&&cfg.hudTurnSignals==='on'&&!cfg.hudTurnHidden;
 if(turnSignals){add('de.bmw.body.Light','StatusFunctionsIndicators');add('de.bmw.body.Light','StatusFunctionsIndicators2');add('de.bmw.body.Light','IndicatorSteeringColumn');}   // (1.4.48) the stalk too
 // Vehicle alerts: the car's route events (speeding, school zones, speed cameras) by query, whenever they are on.
 const carAlerts=enabled&&cfg.hudCarAlerts!=='off'&&!cfg.hudCarAlertHidden;
 // Speeding and children signs: the vehicle speed and the camera's sign recognition (traffic-signs.js);
 // speed cameras: the navigation's route events by query.
 if(carAlerts&&(D.alertHas(cfg.hudCarAlerts,'speed')||D.alertHas(cfg.hudCarAlerts,'school')))require('./traffic-signs').FIELDS.forEach(([i,f])=>add(i,f));
 // (1.3.105) the 0-100 screen: the vehicle speed and the longitudinal acceleration (CDS2)
 if(enabled&&cfg.hudLaunch==='on'&&!cfg.hudLaunchHidden){add('de.bmw.infotainment.vehicle.Vehicle2','statusCarSpeed2');SOURCES.forEach(s=>{if(Object.keys(s.members).includes('gLong'))add(s.iface,s.field);});}
 if(carAlerts&&D.alertHas(cfg.hudCarAlerts,'camera'))add('de.bmw.infotainment.navigation.guiding.GuidanceEventList');
 // (1.6.61) the navigation capture (nav-cam-log.js): who guides, the route events and the car's own HUD views, whatever is shown
 if(enabled&&cfg.phoneCapture==='on'){add(G,'guidanceState');add(G,'guidingProvider');add(G,'conclusiveDart');Object.keys(PROJECTED).forEach(p=>['projectedGuidanceActive','projectedGuidanceMetadataAvailable'].forEach(f=>add(PROJECTED[p].iface,f)));add('de.bmw.infotainment.navigation.guiding.GuidanceEventList');add('de.bmw.infotainment.navigation.guiding.GuidanceRenderedContent');}
 // the door-open HUD warning: the door switches, whenever it is on (also standing still)
 const doorAlert=enabled&&cfg.hudDoorAlert!=='off';if(doorAlert)add('de.bmw.body.DoorsWindowsRoofMirrors','CentralLockingSystemAndPanelStatus');
 if(turns){add(G,'conclusiveDart');add('de.bmw.infotainment.navigation.guiding.GuidanceEventList');add('de.bmw.infotainment.navigation.guiding.GuidanceRenderedContent');}
 return {fields,aux,electric:ed&&rpmFace,asks:drives||rpmFace||aux.has('hvCharge'),rpm,torque,gear,mode:modeNeeded||stockSome,nav:navAny,turns,guide,laneFace,zoom,turnSignals,carAlerts,doorAlert,lanes:enabled&&nav.lanes,parts:nav};
}
module.exports={demand};
