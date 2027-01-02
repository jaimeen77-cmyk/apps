'use strict';
// Live-only background work in the same OAP process as the settings UI.
// MainApp owns its autostart/restart lifecycle; no root service is installed.
const fs = require('fs');
const path = require('path');
const { ClusterRender } = require('./cluster_render_client');
const { Outputs } = require('./outputs');
const painter = require('./draw');
const hudPainter = require('./hud-compose');
const { settings, DEFAULTS, screenSettings } = require('./policy');
const renderer = require('./renderer');
const gear = require('./gear');
const guidance = require('./guidance');
const {NativeNavigation} = require('./native-navigation');
const {AuxInfo,SOURCES,auxOf}=require('./aux-info');
const D=require('./display-config'),{navAllowed,auxConfig,rpmOutput,clockText,sportMode,carMeterFaces,wazeYield}=D;
const {BatteryVoltage}=require('./battery-voltage');
const {PROJECTED} = require('./projection-config');
const {HudGuidance,INTERFACE:HUD_GUIDANCE,INSTANCE:HUD_INSTANCE,METHODS:HUD_METHODS,CHANGED:HUD_CHANGED}=require('./hud-guidance');
const {RouteEvents,gapText,INTERFACE:ROUTE_EVENTS,INSTANCE:ROUTE_INSTANCE,METHODS:ROUTE_METHODS}=require('./route-events');
const {LaneGuidance,INTERFACE:LANE_INTERFACE,INSTANCE:LANE_INSTANCE,FIELD:LANE_FIELD}=require('./lane-guidance');
const {DemandSignals}=require('./demand-signals');
const {demand}=require('./data-demand');
const CDS = 'de.bmw.infotainment.vehicle.CDS';
const FES = 'de.bmw.infotainment.drivingexcitement.FES';
const MODE_FIELD = 'statusFESVehicleDynamicSwitchHMI';
const VEHICLE_INFO = 'de.bmw.infrastructure.VehicleInformation';
const MDRIVE = 'de.bmw.infotainment.misc.MDrive';
const LIGHT = 'de.bmw.body.Light';
const {TurnSignal} = require('./turn-signal');
const {TurnOverlay} = require('./turn-overlay');
const {VehicleAlerts,cameraOf,SAMPLE:ALERT_SAMPLE} = require('./vehicle-alerts');
const {AlertOverlay} = require('./alert-overlay');
const {GreetingOverlay} = require('./greeting-overlay');
const DOOR = require('./door-alert');
const BADGE_BOX = require('./badge-box');   // (1.6.11) the alert badges' box on / off
const EVENING = require('./evening');   // (1.6.29) Evening mode: the colour added after sunset
const {LeadVehicle, corrected} = require('./lead-vehicle');
const {Position} = require('./position');
const {HeadwayOverlay} = require('./headway-overlay');
const {LaneLines, LaneOverlay} = require('./lane-lines');
const {LeadDeparture} = require('./lead-departure');
const {BlindSpot} = require('./blind-spot');
const {GearboxTemp} = require('./gearbox-temp');
const {BlindSpotOverlay} = require('./blind-spot-overlay');
const driverGreeting = require('./driver-greeting');
const powerCheck = require('./power-check');
const comfortPower = new (require('./comfort-power').ComfortPower)();   // (1.5.111) the goodbye by Comfort's carOn   // (1.5.110) the power-off value check (power.log, helper 0.14.13)
const {TrafficSigns,FIELDS:TRAFFIC_FIELDS} = require('./traffic-signs');
const {live:trafficLive} = require('./traffic-live');
const previewPresence = require('./preview-presence');
// (1.5.105, the user: the CPU; probe-2: Module._findPath in the profile) the modules the frame uses, looked up once (not each frame)
let wm_ = null, rw_ = null, bcf_ = null; const WM_ = () => wm_ || (wm_ = require('./work-meter')), RW_ = () => rw_ || (rw_ = require('./repaint-why')), BCF_ = () => bcf_ || (bcf_ = require('./bc-follow'));
function mono() { const p = process.hrtime(); return p[0] * 1000 + p[1] / 1000000; }
function supportedRenderer() { return renderer.inspect(undefined, fs).compatible; }
function start(ctx) {
    let latest = null;
    const collectors=new DemandSignals(ctx.signals),log = ctx.log, signals = collectors.signals;
    // (1.6.43) the HUD overlays draw through hudClient: all of them hidden while the greeting / briefing shows (overlay-hold.js)
    const client = require('./small-hud').fit(new ClusterRender('cluster-redline')), overlayHold = require('./overlay-hold').holdable(client), hudClient = overlayHold.client, controller = new Outputs(client, painter, hudPainter);
    // (1.6.84) each HUD feature's own client, its layers faint while the arrange screen has another part selected
    const faintClients = [], faintable = (own) => { const c = require('./arrange-boxes').faintClient(hudClient); faintClients.push({ c, own }); return c; };
    const faintTick = (pv) => { const part = D.faintPart(pv), sel = D.partsOf(pv), v = carSpeed.at !== null && mono() - carSpeed.at <= 2000 ? carSpeed.v : 0;
        // the Outline look has only the outlines of the others; faint on the move, a warning must not be gone
        const k = pv && pv.mode === 'boxon' && !(v >= 5) ? 0 : D.FAINT; faintClients.forEach((f) => f.c.faint(part !== null && !sel.some((p) => f.own.test(p)), k)); };
    const gearbox = new gear.GearState(), navigation = new guidance.GuidanceState(), maneuvers = new NativeNavigation();
    const auxSetup={},auxInfo=new AuxInfo(),auxSubs=[],batteryVoltage=new BatteryVoltage(signals,log,mono),gearboxTemp=new GearboxTemp(signals,log),hvBattery=new (require('./hv-battery').HvBattery)(signals,log,ctx.dataDir),electricPower=new (require('./electric-power').ElectricPower)(),hvPower=new (require('./hv-power').HvPower)(signals,log),dpf=new (require('./dpf').Dpf)(signals,log,ctx.dataDir);
    const projectionSubs={},projectionFields={},projectionPending={},projectionLastPoll={},projectionEpoch={},projectionEvents={};
    let navGuideLine = '';   // (1.6.39) the last 'nav guide' line noted
    const navigationFields = [], lastNavigationValues = {}, navigationEventRevisions = {}, navigationSeenAt = {}, navigationReadState = {};
    function refreshProjection(provider){
        const sub=projectionSubs[provider],available=!!(sub&&sub.available&&!sub.error),before=maneuvers.projectedStatus(mono())[provider].available;
        if(before!==available){projectionEpoch[provider]=(projectionEpoch[provider]||0)+1;if(!Object.prototype.hasOwnProperty.call(PROJECTED,maneuvers.provider)||maneuvers.provider===provider)navigationRevision++;}
        maneuvers.projectionAvailability(provider,available,mono());
    }
    function navigationSample(field,value,readState) {
        if(stopped)return;
        Object.keys(PROJECTED).forEach(refreshProjection);
        navigationSeenAt[field]=mono();navigationReadState[field]=readState||'received';
        if(field!=='conclusiveDart' && lastNavigationValues[field]!==value){navigationRevision++;lastNavigationValues[field]=value;}
        if(field===guidance.FIELD)navigation.sample(value,mono());
        if(field==='conclusiveDart')navCamLog.dart(value);   // (1.6.62) only while the navigation capture is on
        maneuvers.sample(field,value,mono());
        protectGuidance();
    }
    // (1.6.39) the guides whose turn is read from the route's event list: the phones, and the car's own navigation (NONE)
    function listProvider(p){return Object.prototype.hasOwnProperty.call(PROJECTED,p)||p==='NONE';}
    function protectGuidance() {
        const now=mono(),m=maneuvers.read(now,true);
        const key=m.active&&m.known?navigationRevision+':'+m.provider:null;
        const routeKey=collection.turns&&listProvider(m.provider)?key:null;
        const laneKey=collection.lanes&&m.active&&m.known&&m.provider==='CAR_PLAY'?key:null,ownLaneKey=collection.lanes&&m.active&&m.known&&m.provider==='NONE'?key:null;
        lanes.context(laneKey);ownLanes.context(ownLaneKey);
        if((navigation.read(now,true).blocked||m.needsStock)&&!m.visible&&!routeEvents.read(now,routeKey)&&!hudGuidance.read(now,collection.turns?key:null)&&!lanes.read(now,laneKey))controller.hud.yieldGuidance();
    }
    function projectionSample(provider,field,value) {
        if(stopped)return;
        refreshProjection(provider);
        if(field==='projectedGuidanceActive') {
            const last=projectionEvents[provider].value;
            if(last!==value){projectionEpoch[provider]++;projectionEvents[provider].value=value;if(!Object.prototype.hasOwnProperty.call(PROJECTED,maneuvers.provider)||maneuvers.provider===provider)navigationRevision++;}
        }
        maneuvers.projectionSample(provider,field,value,mono());protectGuidance();
    }
    let lastYieldAt = -Infinity;
    const SETTING_KEYS = Object.keys(DEFAULTS).filter((k) => k !== 'frameRate');let lastRaw = null;
    // (1.5.98, B-1; probe-9: 'settings' 2.8 ms a frame in every layout, standing too) the settings read again only when one
    // changed (the kit's onChange), and once every 2 s in case a change came another way; the data asked for and the
    // layouts' faces worked out again only when the settings or the drive mode changed
    let settingsDirty = true, settingsReadAt = -Infinity, settingsHeard = false, derived = null, collectionKey = null, kmlHold = null;
    try { if (ctx.settings && typeof ctx.settings.onChange === 'function') { ctx.settings.onChange(() => { settingsDirty = true; }); settingsHeard = true; } } catch (e) {}
    // (1.6.80) a drive mode set to a favourite: the settings for the mode now (mode-fav.js)
    const modeFav = new (require('./mode-fav').ModeFav)({ get: (k) => ctx.settings.get(k), schema: () => ctx.settings.schema || require('./kit/app-spec.json').settings, settings });
    // (1.6.99) a BC page of the HUD with its own features: the settings while it shows (bc-features.js)
    const { Editing, editedDisplay } = require('./mode-fav'), editing = new Editing({ settings });   // (1.7.22) a screen being set up shows, over the mode's own (bcEditBefore is not one of DEFAULTS: read by itself)
    const pageFeatures = new (require('./bc-features').PageFeatures)({ schema: () => ctx.settings.schema || require('./kit/app-spec.json').settings, defaults: DEFAULTS, settings });
    let stockMode = null, stockOnly = false, smallSeen = false, baseConfig = null, config = settings(),collection=demand(config,null), lastStatus = -Infinity, stopped = false, timer;
    let guidanceSub, lastGuidancePoll = -Infinity, guidancePending = false, navigationRevision = 0, nativeStatus = null;
    let rendererInfo = renderer.inspect(undefined, fs), lastRendererCheck = -Infinity, connectionStarted = false, gearSub, fesSub, programSub;
    const hudGuidance=new HudGuidance(mono,(proxy,method,args,timeout)=>signals.call(proxy,method,args,timeout));
    const routeEvents=new RouteEvents(mono,(proxy,method,args,timeout)=>signals.call(proxy,method,args,timeout));
    // (1.5.22, the user) the received turns (nav-probe, 1.3.43) are no longer kept nor recorded; its old file goes
    if(ctx.dataDir)try{fs.unlink(path.join(ctx.dataDir,'nav-probe.log'),()=>{});}catch(e){}
    const laneCheck=new (require('./lane-check').LaneCheck)(),lanes=new LaneGuidance(mono,v=>laneCheck.sample('phone',v)),ownLanes=new LaneGuidance(mono,v=>laneCheck.sample('car',v));   // the phone's (CarPlay); (1.6.113) the car's own navigation's
    const traffic=new TrafficSigns(),trafficSubs=[];let carSpeed={v:null,at:null};   // (carSpeed: the Car layout's own copy of the speed)
    // My picture's GIFs go in <data>/my-pictures/ (made here, so tools/my-pictures.js finds it; my-picture.js loads with the layout)
    if(ctx.dataDir){try{fs.mkdirSync(path.join(ctx.dataDir,'my-pictures'));}catch(e){}}
    // the HUD headway badge (lead-vehicle.js): made once the manifest's instances can be read, below
    let lead=null,position=null;const headwayOverlay=new HeadwayOverlay(faintable(/^Headway$/)),launchOverlay=new (require('./launch-overlay').LaunchOverlay)(faintable(/^Launch$/)),launchTimer=new (require('./launch-timer').LaunchTimer)(config.launchBest);let launchSpeedAt=null,launchBestCfg=config.launchBest;
    // the HUD lane lines (lane-lines.js, 1.3.77): from the root helper, only while on
    const laneLines=new LaneLines(mono),laneOverlay=new LaneOverlay(faintable(/^LaneLines$/)),laneBend=new (require('./lane-bend').LaneBend)(),laneOpposite=new (require('./lane-opposite').LaneOpposite)(),guideFace=new (require('./guide-face').GuideFace)(),clusterLanes=new (require('./cluster-lanes').ClusterLanes)(),departure=new LeadDeparture(),depProbe=new (require('./lead-departure').DepartProbe)();let departureOn=false,guideSeen={light:null,lead:null,going:false},depLogged=null;
    // (1.3.95) the nav-probe.log for a phone, through the root helper's page (its own connection, not the car ahead's)
    // (1.6.6) engine warm-up: its state (warm-hud.js WarmUp: the oil under the warm temperature), its badge
    const WARM=require('./warm-hud'),warmUp=new WARM.WarmUp();let warmNow=null;
    // (1.6.7) the tyre pressure alert (tpms-hud.js): a tyre under the limit set, its badge
    const TPMS=require('./tpms-hud'),tpmsAlert=new TPMS.TpmsAlert();let tpmsNow=null;
    // (1.6.8) the ice warning and cold tyres (ice-hud.js): the outside temperature and the TPMS temperatures, one badge
    const ICE=require('./ice-hud'),iceAlert=new ICE.IceAlert();let iceNow=null;
    // (1.6.8) the rest and the low battery (danger-hud.js); the four danger alerts in one place, in turn every 2 s
    const tripMeter=new (require('./trip-meter').TripMeter)();
    const DANGER=require('./danger-hud'),restAlert=new DANGER.RestAlert(),batteryAlert=new DANGER.BatteryAlert(),dpfAlert=new (require('./dpf').DpfAlert)(),dangerOverlay=new DANGER.DangerOverlay(faintable(/^Danger$/));let restNow=null,batteryNow=null,dpfNow=null,dangerAt=null,dangerHeld=0,dangerPlace=null,dangerNew=new DANGER.Newest(),alertPlace=null;
    const arrangeBoxes=new (require('./arrange-boxes').ArrangeBoxes)(hudClient);
    const accOverlay=new (require('./acc-overlay').AccOverlay)(faintable(/^Acc$/)),gridOverlay=new (require('./grid-overlay').GridOverlay)(hudClient),trafficLight=new (require('./traffic-light').TrafficLight)(),trafficLights=new (require('./traffic-lights').TrafficLights)(),lightOverlay=new (require('./light-overlay').LightOverlay)(faintable(/^Light$/));let accHudAt=-Infinity;let accLive=null;
    driverGreeting.setDir(ctx.dataDir);   // (1.8.1)
    const shareHelper=new (require('./lead-helper').LeadHelper)(null,mono);let arrowHold=null,thenTurn=null;const destTrack=new (require('./nav-dest').DestTrack)(),D_DEST=require('./nav-dest'),oddSeen=new Set();let appLogAt=-Infinity,shareCmdAt=-Infinity,accSeenAt=-Infinity,camAlert=null;const speedCams=new (require('./speed-cams').SpeedCams)(),roadAlerts=new (require('./road-alerts').RoadAlerts)(),roadLog=new (require('./road-log').RoadLog)({dir:ctx.dataDir||null,version:(ctx.spec&&ctx.spec.version)||''});let logStamps=null;const ACC_HOLD_MS=2000,ARROW_HOLD_MS=3000;
    // (1.4.1) a HUD part over the stock ACC's place (display-config ACC_AREA) while the ACC shows
    // (1.4.8) a HUD part over the stock ACC's area (set by the user, display-config accRect) while the ACC shows
    // (1.4.45) and the parking radar's place while it shows (controller.pdcAvoid, set below each frame)
    // (1.7.2, the user) an open door's and a danger alert's too, when set so; self: not under itself. A door comes before a danger alert
    // noAlert: whatever a vehicle alert covers (the danger alerts make room for it themselves)
    // (1.7.71, the user: "everything that touches it is hidden, only the alerts, the danger alerts, the parking radar and an open door stay") the ACC's place while it shows, not
    // while the HUD is being arranged: the features here, the layout's parts, the guidance and the turn signals in hud-compose.js (controller.accAvoid)
    const underAcc = (r) => !!controller.accAvoid && !!r && D.overlaps(r, controller.accAvoid);
    const accOver = (r, self, noAlert) => !!r && (self !== 'Danger' && underAcc(r) || !!controller.pdcAvoid && D.overlaps(r, controller.pdcAvoid) || (controller.overAvoid || []).some((o) => o.key !== self && D.overlaps(r, o.r)) || alertOver(r, noAlert));
    // (1.6.4, the user) while a vehicle alert shows, the HUD features under its badge are left out (not the turn signals or the blind spot)
    // (1.6.65) a phone's messages (phone-message.js): the box, its layer, the place it takes now (the features under it hidden)
    const PM = require('./phone-message'), msgBox = new PM.MessageBox((o) => shareHelper.send(o)), msgCall = new PM.CallBox((o) => shareHelper.send(o)), msgOverlay = new PM.MessageOverlay(hudClient); const phonePlan = new (require('./phone-plan').Plan)(ctx.dataDir), phoneLink = new (require('./phone-link').Link)(); const PS = require('./phone-screens'), psSchema = ctx.spec && ctx.spec.settings || [], psDefault = (k) => { const d = psSchema.find((s) => s.key === k); return d && d.default !== undefined ? d.default : DEFAULTS[k]; }, phoneScreens = new PS.PhoneScreens((o) => shareHelper.send(o), PS.keys(psSchema, DEFAULTS), psDefault, PS.choicesOf(psSchema), ctx.spec && ctx.spec.version || ''); let planStamp = null, msgSaid = 'nothing', msgAvoid = null, urgent = false, msgTest = null, msgHoldAt = -Infinity, msgHeld = false, linkAt = -Infinity;
    shareHelper.onEvent = (m) => { if (!config || config.hudMsg !== 'on') return; if (m.t === 'screens') phoneScreens.event(m); else if (m.t === 'lyrics') lyricsWay.event(m); else if (m.t === 'plan') { if (config.greetPlan !== 'off') phonePlan.set(m.days, Date.now(), mono()); } else if (m.t === 'link') { phoneLink.set(m, typeof m.at === 'number' ? Math.min(m.at, Date.now()) : Date.now()); if (config.linkWeather !== 'on') phoneLink.clearWeather(); } else if (m.t === 'msg') { if (config[m.app === 'kakao' ? 'linkKakao' : 'linkSms'] !== 'off') msgBox.add(m, mono()); } else if (m.t === 'call') { if (config.linkTel !== 'off' || m.call !== 'ring') msgCall.set(m, mono()); } else if (m.t === 'replied') { msgCall.replied(m, mono()); msgBox.replied(m, mono()); } else if (m.press) (msgCall.takes() ? msgCall : msgBox).press(mono()); else if (m.up) { msgCall.release(Number(m.ms) || 0, mono()); msgBox.release(Number(m.ms) || 0, mono()); } else if (typeof m.steps === 'number') (msgCall.takes() ? msgCall : msgBox).turn(config.hudMsgFlip === 'on' ? -m.steps : m.steps, mono()); };
    const alertOver = (r, noAlert) => !!r && (!noAlert && !!controller.alertAvoid && D.overlaps(r, controller.alertAvoid) || !!msgAvoid && D.overlaps(r, msgAvoid));
    const pdcRadar = new (require('./pdc-radar').PdcRadar)(), pdcOverlay = new (require('./pdc-overlay').PdcOverlay)(faintable(/^Pdc$/)); let pdcView = null, pdcUp = false, dangerUp = false, roadUp = false, coverUp = false, msgUnder = false, offNow = {};
    const navCamLog=new (require('./nav-cam-log').NavCamLog)(mono,(proxy,method,args,timeout)=>signals.call(proxy,method,args,timeout)),navCamReply=(types,reply,d,error)=>{const f=speedCams.fix,h=speedCams.heading;navCamLog.reply(types,reply,d,error,f&&mono()-f.t<5000?{lat:f.lat,lon:f.lon,heading:h===null?null:Math.round(h)}:null);};   // (1.6.61; 1.6.106 the car's place near a camera of its own)
    // (1.6.62) what the car draws on the HUD itself, as it says so: once for each proxy (demand-signals.js
    // opens a new one behind the same sub), only when the navigation capture is on
    let drawnProxy=null;const drawnWatch=()=>{const s=hudGuidance.sub;if(!s||s.available!==true||s.error||!s.proxy||drawnProxy===s.proxy||typeof signals.on!=='function')return;drawnProxy=s.proxy;
        try{const cfg=signals.loadConfig(HUD_GUIDANCE);if(!(cfg.events&&cfg.events[HUD_CHANGED]||cfg.broadcasts&&cfg.broadcasts[HUD_CHANGED])){navCamLog.note('hud drawn','not offered');return;}
            Promise.resolve(signals.on(s.proxy,HUD_CHANGED,v=>{if(!stopped)navCamLog.drawn(v);},log)).catch(e=>navCamLog.note('hud drawn','error: '+String(e&&e.message||e).slice(0,100)));}catch(e){navCamLog.note('hud drawn','error: '+String(e&&e.message||e).slice(0,100));}};
    const vehicleAlerts=new VehicleAlerts(mono,(proxy,method,args,timeout)=>signals.call(proxy,method,args,timeout)),alertOverlay=new AlertOverlay(faintable(/^CarAlert$/)),greetingOverlay=new GreetingOverlay(client),clusterGreeting=new GreetingOverlay(client,'map'),zoomMap=new (require('./zoom-map').ZoomMap)({client,layers:faintable(/^ZoomMap$/),pictures:ctx.mapPictures,note:(t)=>{if(config.probeLog==='on'&&ctx.dataDir)try{require('./app-log').note(ctx.dataDir,t);}catch(e){}}}),othersOff=new (require('./others-off').OthersOff)(client,controller.hud,zoomMap),doors=new DOOR.DoorState(),doorOverlay=new DOOR.DoorOverlay(faintable(/^Door$/)),blindSpot=new BlindSpot(signals,log),electricDrive=new (require('./electric-drive').ElectricDrive)(),EC=require('./electric-check'),electricCheck=new EC.ElectricCheck(),blindSpotOverlay=new BlindSpotOverlay(faintable(/^(Turn|Blind)/));let doorSub=null,doorState='not_installed',greetingNow=null;
    let musicPausedAt=null;const MUSIC_PAUSE_MS=2000;   /* (1.6.19) the cluster's pause sign */
    /* (1.6.27, the user: the cluster's Music a second late on a new song) while a new cover's pixels are on their way the
       last one stays (not the note square) for at most COVER_WAIT_MS; with the probe log on, each new song's times go to the
       events log: the cover's pixels after the title, the cluster's drawing */
    let coverWait={seq:null,at:0},songMark=null;const COVER_WAIT_MS=1500;
    const EG=require('./economy-gauge'),fuelFlow=new EG.Fuel(),fuelBar=new EG.BarGlide(),WX=require('./weather-recognition'),weather=new WX.WeatherRecognition();const PD=require('./park-distance'),parkDistance=new PD.ParkDistance();const arTurn=new (require('./ar-turn-check').ArTurnCheck)();const AR=require('./ar-nav'),arNav=new AR.ArNav();let arPhase=0;let arDistKey=null,arDistAt=null;let probeLive=null;let musicCover=null,musicCoverSeq=-1,musicNow=null,musicSampleV=null;const musicSample=()=>musicSampleV||(musicSampleV=require('./music-draw').sample());let lyrics=null,lyricsStamps=null,lyricsPhone=false;const lyricsWay=new (require('./lyrics-net').PhoneWay)((o)=>shareHelper.send(o));/* (1.7.38) over the phone app */const musicOverlay=new (require('./music-overlay').MusicOverlay)(faintable(/^Music$/));const gong=new (require('./gong').Gong)(signals,log,mono);let gongStamps=null;const soundAlerts=new (require('./sound-alerts').SoundAlerts)(gong);const hourChime=new (require('./hour-chime').HourChime)();let hourNow={colour:false,sound:false};let lightGoNow=false;const WH=require('./weather-hud'),weatherHud=new WH.WeatherHud(),weatherOverlay=new (require('./weather-overlay').WeatherOverlay)(faintable(/^Weather$/));let wxHelperAt=null;let weatherSub=null,weatherState='not_installed',weatherError=null;let compassLive=null;const compass=new (require('./compass-heading').CompassHeading)(),turnSignal=new TurnSignal(),turnOverlay=new TurnOverlay(faintable(/^(Turn|Blind)/));let lightSub=null,lightSeenAvailable=false,lightState='not_installed';
    const subs = [], errors = [];
    function keep(s) { if (stopped) s.shutdown(); else subs.push(s); }
    const reportError = (name, e) => { const s = (name + ': ' + e).slice(0, 320); if (errors.indexOf(s) < 0) { errors.push(s); if (errors.length > 8) errors.shift(); } };   // kept for the settings screen, not logged
    const live = signals && typeof signals.hasNative === 'function' && signals.hasNative();
    if (!live) reportError('someip', 'live native binding unavailable; cluster output disabled');
    client.on('ready', () => {
        // Controller validates the selected target's exact ID7 geometry. It
        // never falls back to another target when the selected one is missing.
        if (client.backend !== 'id7' || !supportedRenderer()) {
            controller.hide(); controller.refused = true;
            reportError('cluster-render', 'unsupported backend or version; display disabled');
        }
    });
    if (live) {
        // Share one optional proxy per interface; polling belongs to this worker.
        const auxGroups={};SOURCES.forEach(source=>{(auxGroups[source.iface]||(auxGroups[source.iface]=[])).push(source);});
        Object.keys(auxGroups).forEach(iface=>{
            try{
                const cfg=signals.loadConfig(iface),handlers={},entries=[];
                auxGroups[iface].forEach(source=>{
                    const f=cfg.fields&&cfg.fields[source.field];
                    // Why a field is or is not read, for the settings check line and the status file.
                    auxSetup[source.field]={iface:iface.split('.').pop(),state:!cfg.fields?'no_fields':!f?'field_missing':'ok',fieldKeys:f&&typeof f==='object'?Object.keys(f).slice(0,6):[],configFields:cfg.fields?Object.keys(cfg.fields).slice(0,6):[]};
                    // A subscribed source (the exterior temperature) is set up whenever the installed config has the
                    // field, whatever its getter / notifier entries are named, as the eDrive app subscribes blindly.
                    if(!f||!source.subscribe&&!f.getter&&!f.notifier){if(f)auxSetup[source.field].state='no_access';return;}
                    // A notifier-only field cannot be polled, and the exterior temperature is read from its
                    // notifications whenever the car sends them, as the eDrive app does (some cars' getter answers
                    // with no usable value): keep the last notified value while the interface is available.
                    const notifyOnly=!f.getter||!!(source.subscribe&&f.notifier),kept=notifyOnly&&!source.fresh?Object.assign({},source,{ttlMs:6*3600000}):source;
                    const entry={source,kept,notifyOnly,sub:null,pending:false,lastPoll:-Infinity,epoch:0,revision:0,available:false,wanted:false};entries.push(entry);
                    handlers[source.field]=value=>{if(!stopped){entry.revision++;entry.received=(entry.received||0)+1;entry.lastAt=mono();if(entry.wanted||notifyOnly){entry.lastPoll=mono();auxInfo.sample(kept,value,entry.lastPoll);}}};
                });
                if(!entries.length){reportError('optional auxiliary '+iface,'no readable field in the installed interface config');return;}
                signals.watch(iface,'1',handlers,log,{}).then(sub=>{entries.forEach(entry=>{entry.sub=sub;auxSubs.push(entry);});keep(sub);if(sub.error)reportError('optional auxiliary '+iface,sub.error);}).catch((e)=>reportError('optional auxiliary '+iface,e));
            }catch(e){auxGroups[iface].forEach(source=>{auxSetup[source.field]={iface:iface.split('.').pop(),state:'no_config',error:String(e&&e.message||e).slice(0,120)};});reportError('optional auxiliary '+iface,e&&e.message||e);}
        });
        // Re-read live getters; only the optional HUD view reader uses read-only query methods.
        signals.watch(CDS, '1', {
            statusEngineSpeed2: (v) => {
                const raw = v && v.actualValueRPMEngineCrankshaft;
                controller.policy.rpmSample(typeof raw === 'number' && raw >= 0 && raw < 65535 ? raw * 0.25 : null, mono());
            },
        }, log, { pollMs: 1000, revive: ['statusEngineSpeed2'] }).then((s) => { keep(s); if (s.error) reportError(CDS, s.error); }).catch((e) => reportError(CDS, e));
        const handlers = {};
        handlers[MODE_FIELD] = (v) => controller.policy.modeSample(v && v.actualValueModeDrivingExperience, mono());
        handlers.statusActualValueTorque2 = (v) => controller.telemetry.sample(v && v.actualValueTorqueCrankshaft, mono());
        signals.watch(FES, '1', handlers, log, { pollMs: 1000, revive: [MODE_FIELD] }).then((s) => { fesSub = s; keep(s); if (s.error) reportError(FES, s.error); }).catch((e) => reportError(FES, e));
        signals.watch(VEHICLE_INFO, '1', {
            statusGearboxDrive: (v) => gearbox.sample('gearbox', v),
            DataPowerTrain2: (v) => gearbox.sample('selection', v),
        }, log, { pollMs: 1000 }).then((s) => {
            gearSub = s; keep(s);
            if (s.error) { controller.gear = '--'; reportError('optional gear', s.error); }
        }).catch((e) => { controller.gear = '--'; reportError('optional gear', e); });
        // Some cars publish S/M only through MDrive. The Store build omits
        // this optional proxy when the car's catalog lacks the field.
        let hasProgram = false;
        try { const cfg = signals.loadConfig(MDRIVE); hasProgram = !!(cfg.fields && cfg.fields.dataDisplayGearbox); } catch (e) {}
        if (hasProgram) signals.watch(MDRIVE, '1', {
            dataDisplayGearbox: (v) => gearbox.sample('programme', v),
        }, log, { pollMs: 1000 }).then((s) => { programSub = s; keep(s); if (s.error) reportError('optional gearbox programme', s.error); }).catch((e) => reportError('optional gearbox programme', e));
        // HUD turn signals: the light module's indicator fields (notify only; read, never set). A car or build
        // without them leaves the HUD without arrows.
        let hasLight = false;
        try { const cfg = signals.loadConfig(LIGHT); hasLight = !!(cfg.fields && (cfg.fields.StatusFunctionsIndicators || cfg.fields.StatusFunctionsIndicators2 || cfg.fields.IndicatorSteeringColumn)); } catch (e) {}
        lightState = hasLight ? 'subscribing' : 'not_installed';
        // (1.4.28) the car's weather recognition, read and shown only (weather-recognition.js): what it sends is not known yet
        { let hasWx = false; try { const c = signals.loadConfig(WX.IFACE); hasWx = !!(c.fields && c.fields[WX.FIELD]); } catch (e) {}
          weatherState = hasWx ? 'subscribing' : 'not_installed';
          if (hasWx) signals.watch(WX.IFACE, '1', { [WX.FIELD]: (v) => { weather.sample(v, mono()); weatherHud.sample(WH.fromApp(v), mono()); } }, log, {}).then((s) => { weatherSub = s; keep(s); weatherState = s.error ? 'error' : 'subscribed'; if (s.error) reportError('optional weather', s.error); }).catch((e) => { weatherState = 'error'; weatherError = String(e && e.message || e).slice(0, 90); reportError('optional weather', e); }); }
        // (1.6.93) the electric power a gauge for plug-in hybrids would show, read only while its check is on (data-demand.js)
        { let has = false; try { const c = signals.loadConfig(EC.IFACE); has = !!(c.fields && c.fields[EC.FIELD]); } catch (e) {}
          electricCheck.state = has ? 'subscribing' : 'not_installed';
          if (has) signals.watch(EC.IFACE, '1', { [EC.FIELD]: (v) => { if (!stopped) { electricCheck.sample(v, carSpeed.at !== null && mono() - carSpeed.at <= 2000 ? carSpeed.v : null); electricPower.sample(v); } } }, log, {}).then((s) => { electricCheck.sub = s; keep(s); }).catch((e) => { electricCheck.state = 'error'; electricCheck.error = String(e && e.message || e).slice(0, 90); reportError('optional electric power', e); }); }
        // (1.4.37) the car's gong player, for the sound test (gong.js): its sample sets listed, nothing played until asked
        gong.start().catch((e) => reportError('optional gong', e));
        // (1.4.29) the park distance (park-distance.js), read and shown only: what it sends is not known yet
        { const watchPd = (iface, fields, put, label) => { let has = false; try { const c = signals.loadConfig(iface); fields = fields.filter((f) => c.fields && c.fields[f]); has = fields.length > 0; } catch (e) {}
              put(null, has ? 'subscribing' : 'not_installed'); if (!has) return;
              const h = {}; fields.forEach((f) => { h[f] = (v) => parkDistance.sample(f, v, mono()); });
              signals.watch(iface, '1', h, log, {}).then((s) => { put(s); keep(s); if (s.error) reportError(label, s.error); }).catch((e) => { put(null, 'error'); parkDistance.error = String(e && e.message || e).slice(0, 90); reportError(label, e); }); };
          watchPd(PD.IFACE, PD.FIELDS, (s, st) => { if (s) parkDistance.sub = s; else parkDistance.state = st; }, 'optional park distance');
          watchPd(PD.ACTIVE_IFACE, [PD.ACTIVE_FIELD].concat(PD.SIDE_FIELDS), (s, st) => { if (s) parkDistance.activeSub = s; else parkDistance.activeState = st; }, 'optional PDC status'); }
        if (hasLight) signals.watch(LIGHT, '1', {
            StatusFunctionsIndicators: (v) => turnSignal.sample(v, mono()),
            StatusFunctionsIndicators2: (v) => turnSignal.sample(v, mono()),
            // (1.4.48) the left stalk, for cars whose indicator fields send nothing (turn-signal.js)
            IndicatorSteeringColumn: (v) => turnSignal.sampleStalk(v, mono()),
        }, log, {}).then((s) => { lightSub = s; keep(s); lightState = s.error ? 'error' : 'subscribed'; if (s.error) reportError('optional turn signals', s.error); }).catch((e) => { lightState = 'error'; reportError('optional turn signals', e); });
        // Vehicle alerts: the vehicle speed and the camera's sign recognition (added at install by traffic-config.js
        // when the car's catalog has them). Events and fields notify; availability may never be reported, so a fresh
        // event counts as live (traffic-live.js).
        const here = typeof __dirname === 'string' ? __dirname : '.';
        const instanceOf = (iface) => { for (const file of [path.resolve(here, '..', 'manifest.json'), path.resolve(here, '..', '..', 'manifest.json')]) {
            try { const m = JSON.parse(fs.readFileSync(file, 'utf8')), p = m.proxies && m.proxies[iface]; if (p && p.instances) return String(p.instances).split(',')[0]; } catch (e) {} } return '1'; };
        TRAFFIC_FIELDS.forEach(([iface, field]) => {
            const entry = { iface, field, configured: false, received: 0, at: null, sub: null, error: null, wasAvailable: false, lostReceived: 0 }; trafficSubs.push(entry);
            try {
                const cfg = signals.loadConfig(iface);
                if (!(cfg.fields && cfg.fields[field] || cfg.events && cfg.events[field] || cfg.broadcasts && cfg.broadcasts[field])) return;
                entry.configured = true;
                // our speed also goes to the headway badge (its time gap), whatever the vehicle alerts do with it
                const handlers = {}; handlers[field] = (v) => { if (!stopped) { entry.received++; entry.at = mono(); traffic.sample(field, v, entry.at); if (field === TRAFFIC_FIELDS[0][1]) { if (lead) lead.sampleSpeed(v, entry.at);
                    // and to the Car layout (standing still): kept apart, as the vehicle alerts clear theirs while they are off
                    const r = v && v.speedVehicleCentreOfGravity; carSpeed = { v: typeof r === 'number' && isFinite(r) && r >= 0 && r <= 400 * 64 ? r / 64 : null, at: entry.at }; } } };
                signals.watch(iface, instanceOf(iface), handlers, log, {}).then((s) => { entry.sub = s; keep(s); }).catch((e) => { entry.error = String(e && e.message || e); });
            } catch (e) { entry.error = String(e && e.message || e); }
        });
        lead = new LeadVehicle(signals, log, instanceOf, mono);
        // (1.6.38, the user) a car that ever sent gapX keeps it: gap's 'auto' unit is then 1/8 m from the start of each drive
        try { lead.fineSeen = ctx.settings.get('_headwayGapX') === 1; } catch (e) {}
        lead.onFineSeen = () => { try { ctx.settings.set('_headwayGapX', 1); } catch (e) {} };
        // the car's GPS position (position.js, 1.3.93): read only while the Position check is on
        position = new Position(signals, log, mono);
        // The door-open HUD warning (door-alert.js): the door switches, notified on change.
        try {
            const cfg = signals.loadConfig(DOOR.IFACE);
            if (cfg.fields && cfg.fields[DOOR.FIELD]) {
                doorState = 'subscribing';
                signals.watch(DOOR.IFACE, instanceOf(DOOR.IFACE), { [DOOR.FIELD]: (v) => { if (!stopped) doors.sample(v, mono()); } }, log, {})
                    .then((s) => { doorSub = s; keep(s); doorState = s.error ? 'error' : 'subscribed'; }).catch((e) => { doorState = 'error'; reportError('optional doors', e); });
            }
        } catch (e) { /* no door status in this install: no warning */ }
        // Read the common native/projection guidance channel. Never set routes,
        // call vehicle methods, or alter the BMW HUD/menu configuration.
        try {
            const cfg=signals.loadConfig(guidance.INTERFACE);
            [guidance.FIELD,'guidingProvider','conclusiveDart'].forEach((field)=>{
                if(cfg.fields&&cfg.fields[field]&&cfg.fields[field].getter)navigationFields.push(field);
            });
        } catch(e) {}
        if(navigationFields.indexOf(guidance.FIELD)>=0) {
            const handlers={};
            navigationFields.forEach((field)=>{handlers[field]=(value)=>{navigationEventRevisions[field]=(navigationEventRevisions[field]||0)+1;navigationSample(field,value);};});
            signals.watch(guidance.INTERFACE,guidance.INSTANCE,handlers,log,{}).then((sub)=>{
                guidanceSub=sub;keep(sub);if(sub.error)reportError('optional native guidance',sub.error);
            }).catch((e)=>reportError('optional native guidance',e));
        } else reportError('optional native guidance','readable guidanceState unavailable; HUD released');
        Object.keys(PROJECTED).forEach((provider)=>{
            const definition=PROJECTED[provider],fields=[];
            projectionEpoch[provider]=0;projectionEvents[provider]={};projectionLastPoll[provider]=-Infinity;
            try {
                const cfg=signals.loadConfig(definition.iface);
                ['projectedGuidanceActive','projectedGuidanceMetadataAvailable'].forEach((field)=>{
                    if(cfg.fields&&cfg.fields[field]&&cfg.fields[field].getter)fields.push(field);
                });
            } catch(e) {}
            if(fields.indexOf('projectedGuidanceActive')<0)return;
            projectionFields[provider]=fields;
            const callbacks={};
            fields.forEach((field)=>{callbacks[field]=(value)=>{
                if(stopped)return;
                projectionEvents[provider][field]=(projectionEvents[provider][field]||0)+1;
                projectionSample(provider,field,value);
            };});
            signals.watch(definition.iface,definition.instance,callbacks,log,{}).then((sub)=>{
                projectionSubs[provider]=sub;keep(sub);
                if(!stopped){const available=sub.available===true&&!sub.error;if(maneuvers.projectedStatus(mono())[provider].available!==available&&(!Object.prototype.hasOwnProperty.call(PROJECTED,maneuvers.provider)||maneuvers.provider===provider))navigationRevision++;maneuvers.projectionAvailability(provider,available,mono());}
                if(sub.error)reportError(provider+' guidance status',sub.error);
            }).catch((e)=>reportError(provider+' guidance status',e));
        });
    }
    // Existing HUD views expose their actual associated event independently of
    // the common conclusiveDart. No view is registered or configured here.
    if(live)try {
        const cfg=signals.loadConfig(HUD_GUIDANCE);
        if(cfg.fields&&cfg.fields.registeredViews&&cfg.fields.registeredViews.getter&&
            cfg.methods&&HUD_METHODS.every(name=>cfg.methods[name])&&typeof signals.call==='function') {
            signals.watch(HUD_GUIDANCE,HUD_INSTANCE,{},log,{}).then(sub=>{keep(sub);hudGuidance.attach(sub);})
                .catch(e=>reportError('optional HUD guidance',e));
        }
    }catch(e){ /* Optional interface absent: normal stock-guidance fallback. */ }
    if(live)try {
        const cfg=signals.loadConfig(ROUTE_EVENTS);
        if(cfg.methods&&ROUTE_METHODS.every(name=>cfg.methods[name])&&typeof signals.call==='function') {
            signals.watch(ROUTE_EVENTS,ROUTE_INSTANCE,{},log,{}).then(sub=>{keep(sub);routeEvents.attach(sub);vehicleAlerts.attach(sub);})
                .catch(e=>reportError('optional route events',e));
        }
    }catch(e){ /* Optional query unavailable: retain the existing fallback. */ }
    // Lane guidance is an optional read-only CarPlay feed. Subscriptions stay
    // stable, with one bounded getter every 2s only while CarPlay NAV is on.
    if(live)try{
        const cfg=signals.loadConfig(LANE_INTERFACE);
        if(cfg.fields&&cfg.fields[LANE_FIELD]&&cfg.fields[LANE_FIELD].getter){
            const handlers={};handlers[LANE_FIELD]=value=>{if(!stopped){laneCheck.sample('phone',value);lanes.sample(value);}};
            signals.watch(LANE_INTERFACE,LANE_INSTANCE,handlers,log,{}).then(sub=>{keep(sub);lanes.attach(sub);}).catch(()=>{});
        }
    }catch(e){ /* No lane capability: existing arrows/RPM continue normally. */ }
    // (1.6.113, a 530e driver of the cafe: no lanes with the car's own navigation) the same rows on the car's own guidance
    // (added at install where the car has them, traffic-config.js), asked for only while it guides. A watch of its own, so
    // that turning it on and off leaves the guidance above alone.
    if(live)try{
        const cfg=signals.loadConfig(guidance.INTERFACE);
        if(cfg.fields&&cfg.fields[LANE_FIELD]&&cfg.fields[LANE_FIELD].getter)
            signals.watch(guidance.INTERFACE,guidance.INSTANCE,{[LANE_FIELD]:value=>{if(!stopped){laneCheck.sample('car',value);ownLanes.sample(value);}}},log,{}).then(sub=>{keep(sub);ownLanes.attach(sub);}).catch(()=>{});
    }catch(e){ /* not on this car: as before */ }
    function stop() {
        if (stopped) return;
        stopped = true; if (turnEdgeTimer) clearTimeout(turnEdgeTimer); collectors.stop(); lanes.stop(); ownLanes.stop(); batteryVoltage.stop(); hvBattery.release(); hvPower.release(); dpf.release(); clearTimeout(timer); hudGuidance.stop(); routeEvents.stop(); vehicleAlerts.stop(); alertOverlay.close(); arrangeBoxes.close(); othersOff.close(); zoomMap.close(); greetingOverlay.close(); clusterGreeting.close(); if (lead) lead.sync(false); headwayOverlay.close(); launchOverlay.close(); lightOverlay.close(); pdcOverlay.close(); weatherOverlay.close(); dangerOverlay.close(); musicOverlay.close(); msgOverlay.close(); gong.stop(); gridOverlay.close(); accOverlay.close(); laneLines.sync(false); laneOverlay.close(); shareHelper.sync(false); comfortPower.close(); doorOverlay.close(); blindSpot.release(); blindSpotOverlay.close(); turnOverlay.close(); controller.close();
        process.removeListener('exit', stop);
        if (ctx.app && ctx.app.removeListener) ctx.app.removeListener('shutdown', stop);
        subs.forEach((s) => { try { s.shutdown(); } catch (e) {} });
        latest = { at: new Date().toISOString(), reason: 'stopped', requested: false, layerState: 'hidden' };
    }
    // (1.5.32, the user: the HUD turn signal stutters; draw it right) the flash's on / off is applied at its own moment by a
    // timer of its own that only flips the overlay layers' opacity (a few bytes), not on the background app's 50 ms beat
    // after the whole frame's work
    let turnEdgeArgs = null, turnEdgeTimer = null;const MOVING_FPS = 20, IDLE_FPS = 5;/* (1.5.97, the user; probe-8: the app up to 53 % with the gauge repainted 17 times a second) 20 while the rpm moves, was 30 *//* (1.5.88, the user) 20 again with nothing shown (1.5.73: 5); (1.5.91, the user: the CPU too high) 5 again */let boostRpm = true, idleNow = false;
    // (1.5.105, the user: the CPU; probe-2 of 2026-12-10: 14 frames a second, the gauge repainted 2-3 times) nothing sent to the
    // displays for 0.6 s (no repaint, no overlay or layer change, the settings' preview closed): 7 frames a second; the
    // first change back to the usual rate (an animation, the moving rpm keep it); the turn signals have their own timer
    const STEADY_FPS = 7, STEADY_AFTER_MS = 600; let changesSeen = -1, changedAt = -Infinity, steadyNow = false;
    function armTurnEdge() {
        if (turnEdgeTimer) { clearTimeout(turnEdgeTimer); turnEdgeTimer = null; }
        if (!turnEdgeArgs || stopped) return;
        let e = null; try { e = turnSignal.nextIn(mono(), turnEdgeArgs.config.hudTurnStyle === 'chevron3'); } catch (x) { e = null; }
        if (e === null) return;
        turnEdgeTimer = setTimeout(() => { turnEdgeTimer = null; if (stopped || !turnEdgeArgs) return; const now = mono();
            try { turnOverlay.tick(now, turnEdgeArgs.config, turnSignal.read(now), turnEdgeArgs.preview); } catch (x) {} armTurnEdge(); }, Math.max(1, e + 1));
    }
    // (1.5.85) the outputs' tick, the hottest closure, watched for V8 optimizing it again and again (opt-watch.js)
    // (1.5.86, probe-9: 23 times optimized and 22 times thrown away in 8 minutes, each compile 10-48 MB of V8's compiler
    // memory and seconds of a core on its helper threads: the CPU jumps) never optimized; what it calls still is
    try { const ow = require('./opt-watch'); ow.neverOptimize('worker.js tick', tick); ow.add('worker.js tick', tick); } catch (e) {}
    // (1.5.92, probe-6: optimized and thrown away again and again in an hour, LaneOverlay.tick 72 times, bcModeNow 42,
    // the helper's data 39, the HUD's frame 37...) these too run in V8's interpreter: no compile after compile
    try { const ow = require('./opt-watch'), LL = require('./lane-lines'), DC = require('./display-config');
        [['lane-lines.js LaneOverlay.tick', LL.LaneOverlay.prototype.tick], ['lane-lines.js LaneLines.read', LL.LaneLines.prototype.read],
         ['display-config.js bcModeNow', DC.bcModeNow], ['display-config.js blindRect', DC.blindRect], ['display-config.js rpmOutput', DC.rpmOutput],
         ['redline-hud.js frame', require('./redline-hud').frame], ['policy.js screenSettings', require('./policy').screenSettings],
         ['controller.js Controller.tick', require('./controller').Controller.prototype.tick], ['render-state.js navKey', require('./render-state').navKey]]
            .forEach(([n, f]) => ow.neverOptimize(n, f)); } catch (e) {}
    function tick() {
        const at = mono(), wt = WM_().start();   // (1.5.73) its time measured (work-meter.js; CPU time since 1.5.75)
        // (1.5.97, B-0) the frame's time by part while the probe log is on (work-meter.js laps, 'fp:' parts): what the frame spends without a repaint
        let fp = () => {}; try { fp = WM_().laps(RW_().isOn()); } catch (e) {}
        try {
            if (live && at - lastRendererCheck >= 1000) {
                lastRendererCheck = at;
                try { nativeStatus = fs.readFileSync('/run/cluster-render/status.txt', 'utf8').slice(0, 24576); } catch (e) { nativeStatus = null; } rendererInfo = renderer.inspect(undefined, fs);
                if (rendererInfo.compatible && !connectionStarted) { connectionStarted = true; client.connect(); }
                else if (!rendererInfo.compatible) {
                    reportError('cluster-render', rendererInfo.reason);
                    if (connectionStarted) { controller.hide(); controller.policy.reset(); client.close(); connectionStarted = false; }
                }
            }
            // Gear fields may notify only on changes. Keep a known gear while its
            // provider remains available, and clear it on provider loss/error.
            if (gearSub && (gearSub.available === false || gearSub.error)) gearbox.clear();
            if (programSub && (programSub.available === false || programSub.error)) gearbox.programMode = null;
            controller.gear = gearbox.gear; controller.gearMode = gearbox.programMode || gearbox.mode;
            // The light module notifies on change only. Clear the direction on an error, or when a provider that was
            // available goes away; never because availability was not (yet) reported: a provider that does not report it
            // had every arrived notification wiped on the next frame. Cluster Info does not look at it either.
            if (lightSub) {
                if (lightSub.available === true) lightSeenAvailable = true;
                else if (lightSeenAvailable && lightSub.available === false) { lightSeenAvailable = false; turnSignal.clear(); }
                if (lightSub.error) turnSignal.clear();
            }
            controller.turn = turnSignal.read(at);
            if (fesSub && (fesSub.available === false || fesSub.error)) controller.telemetry.clear();
            // (1.4.0) the settings are read every frame but normalised only when one of them changed (the full
            // normalisation was a third of the loop's own time on the host, 2026-11-29)
            fp('signals');
            if (!settingsHeard || settingsDirty || at - settingsReadAt >= 2000) { settingsDirty = false; settingsReadAt = at;
                const raw = {};let same = !!lastRaw;
                for (const k of SETTING_KEYS) { const v = ctx.settings.get(k); raw[k] = v; if (same && lastRaw[k] !== v) same = false; } { const d = editedDisplay(ctx.settings.get('bcEditBefore')); raw.bcEditBefore = d ? JSON.stringify({ display: d }) : ''; if (same && lastRaw.bcEditBefore !== raw.bcEditBefore) same = false; } if (smallSeen !== !!client.smallHud) { smallSeen = !!client.smallHud; same = false; } if (D.isDiesel() !== (dpf.known || raw.engineProfile === 'diesel')) { D.setDiesel(!D.isDiesel()); same = false; }   // (1.6.79) its own largest size
                if (!same) { baseConfig = settings(raw); lastRaw = raw; } }
            if (baseConfig) { const ed = editing.use(lastRaw, baseConfig, controller.policy.mode), own = pageFeatures.use(ed.raw, ed.base, controller.policy.mode), c = modeFav.use(own.raw, own.base, controller.policy.mode); if (c !== config) { config = c; BADGE_BOX.set(config); } }
            // (1.6.29) Evening mode: the car's position when the helper already gives it (nothing asked for it), worked out once a minute
            { const hp = shareHelper.last && shareHelper.last.position, pm = hp && hp.map; if (pm && pm.valid !== false) EVENING.position(pm.lat, pm.lon); EVENING.update(Date.now(), config.appEnabled ? config.eveningMode : 'off'); }
            const before=collection,modeNow=controller.policy.mode;
            // (1.6.113) an eDrive car: recognised by its high-voltage battery (hv-battery.js), or the vehicle type set to eDrive
            const eDrive=hvBattery.known||config.engineProfile==='hybrid';controller.policy.eDrive=eDrive;
            if(!derived||derived.config!==config||derived.mode!==modeNow||derived.eDrive!==eDrive||derived.noMode!==controller.policy.modeMissing){const sc={cluster:screenSettings(config,'cluster',modeNow),hud:screenSettings(config,'hud',modeNow)},has=(faces,test)=>faces.filter(d=>[config,sc[d]].some(test(d)));
                derived={config,mode:modeNow,eDrive,noMode:controller.policy.modeMissing,sc,demand:demand(config,modeNow,eDrive,controller.policy.modeMissing),
                    // (1.4.10) the displays with the Animation layout: on the common screen, or on the drive mode's own screen (a mode set
                    // to its own Animation screen over another common design had no car frames, so its picture never showed)
                    car:['cluster','hud'].filter(d=>carMeterFaces(config).includes(d)||carMeterFaces(sc[d]).includes(d)),
                    // (1.5.44) the displays showing the Pedal gauge layout (HUD only): the helper's probe reads its pedal and recuperation
                    eco:has(['hud'],d=>c=>(c[d+'Design']==='rl-eco'||c[d+'Design']==='rl-fuel')&&!c[d+'RpmGaugeHidden']),
                    // (1.5.60) the HUD showing the AR navigation layout: its arrow follows the guidance, the yaw rate and the heading
                    ar:has(['hud'],d=>c=>c[d+'Design']==='rl-arnav'&&!c[d+'RpmGaugeHidden']),
                    // (1.5.53) the Music layout, and the music line over any layout (music-overlay.js): the song read by the helper's probe
                    music:has(['hud','cluster'],d=>c=>c[d+'Design']==='rl-music'&&!c[d+'RpmGaugeHidden']),   // (1.6.17) the cluster's too (cover-fill.js)
                    // (1.4.20) the displays with the Compass layout now (the common screen or the drive mode's own): the helper's position
                    compass:has(['cluster','hud'],d=>c=>c[d+'Design']==='rl-compass'&&!c[d+'RpmGaugeHidden'])};}
            // the lanes and the greeting add their fields to a copy; (1.5.105, the user: the CPU; probe-2: 'settings' 0.58 ms a
            // frame) the copy made again only when the demand or what they add changed, else the same one (DemandSignals.reconcile
            // then skips matching the fields again)
            const laneContext=maneuvers.read(at,!!(guidanceSub&&guidanceSub.available&&!guidanceSub.error));
            const addLane=!!(derived.demand.lanes&&laneContext.active&&laneContext.known&&laneContext.provider==='CAR_PLAY'),addOwn=!!(derived.demand.lanes&&laneContext.active&&laneContext.known&&laneContext.provider==='NONE'),addAsk=!!(live&&derived.demand.asks&&!derived.demand.rpm&&hvBattery.asking()||live&&config.appEnabled&&!derived.demand.rpm&&(dpf.asking()||D.isDiesel()&&Date.now()<config.dpfPageUntil)),addEngine=!!driverGreeting.wantsEngine(),addBrief=!!(live&&config.appEnabled&&config.greetBrief!=='off'&&driverGreeting.wantsBrief&&driverGreeting.wantsBrief());
            if(!collectionKey||collectionKey.demand!==derived.demand||collectionKey.lane!==addLane||collectionKey.own!==addOwn||collectionKey.ask!==addAsk||collectionKey.engine!==addEngine||collectionKey.brief!==addBrief){collectionKey={demand:derived.demand,lane:addLane,own:addOwn,ask:addAsk,engine:addEngine,brief:addBrief};
                collection=Object.assign({},derived.demand,{fields:new Set(derived.demand.fields)});
                // (1.6.43) the briefing's values, only from the hello waiting until the briefing is over
                if(addBrief){collection.aux=new Set(collection.aux);['outside','tyres','batteryCharge'].forEach(k=>collection.aux.add(k));SOURCES.forEach(q=>{if(Object.keys(q.members).some(k=>collection.aux.has(auxOf(k))))collection.fields.add(q.iface+(q.field?'.'+q.field:''));});}
                if(addLane)collection.fields.add(LANE_INTERFACE+'.'+LANE_FIELD);
                if(addOwn)collection.fields.add(guidance.INTERFACE+'.'+LANE_FIELD);
                if(addAsk)collection.fields.add(CDS+'.statusEngineSpeed2');
                // the greeting at engine start needs the engine speed whatever the faces show
                // and the gear (P: the engine switched off for the goodbye)
                if(addEngine){collection.fields.add(CDS+'.statusEngineSpeed2');collection.fields.add(VEHICLE_INFO+'.statusGearboxDrive');collection.fields.add(VEHICLE_INFO+'.DataPowerTrain2');}}
            const carFacesNow=derived.car,ecoFaces=derived.eco,arFaces=derived.ar,musicFaces=derived.music,compassFaces=derived.compass;
            const musicOn=live&&config.appEnabled&&(musicFaces.length>0||config.hudMusic==='on'||config.hudMusic==='change');
            if(before.rpm&&!collection.rpm){const running=controller.policy.runningSeen;controller.policy.rpmSample(null,at);controller.policy.runningSeen=running;}
            if(before.torque&&!collection.torque)controller.telemetry.clear();
            if(before.gear&&!collection.gear)gearbox.clear();
            if(before.mode&&!collection.mode)controller.policy.modeSample(null,at);
            collectors.reconcile(collection.fields,at);
            // Auxiliary values are not used by the maneuver decoder. Do not
            // compete with its reads for metrics that neither RPM face shows.
            fp('settings');
            const neededAux=collection.aux;
            auxSubs.forEach(entry=>{
                const {source,sub}=entry,available=!!(sub.available&&!sub.error);
                const wanted=Object.keys(source.members).some(key=>neededAux.has(auxOf(key)));
                if(entry.wanted!==wanted){entry.epoch++;entry.wanted=wanted;entry.lastPoll=-Infinity;if(!entry.notifyOnly)auxInfo.clearSource(source);}
                if(entry.available!==available){entry.epoch++;entry.available=available;}
                // A subscribed value (the exterior temperature) is kept across a provider gap, as eDrive keeps it.
                if(!available){if(!entry.notifyOnly)auxInfo.clearSource(source,'unavailable');return;}
                if(!wanted&&!entry.notifyOnly){auxInfo.clearSource(source);return;}
                // the Car picture follows the G: its two sources are read more often while it is shown
                const pollMs=source.carPollMs&&carFacesNow.length?source.carPollMs:source.pollMs;
                if(entry.notifyOnly||!wanted||!sub.proxy||typeof sub.proxy.getValue!=='function'||entry.pending||at-entry.lastPoll<pollMs)return;
                entry.pending=true;entry.lastPoll=at;const epoch=entry.epoch,revision=entry.revision;
                Promise.resolve().then(()=>sub.proxy.getValue(source.field,1000)).then(value=>{
                    if(!stopped&&entry.epoch===epoch&&entry.revision===revision)auxInfo.sample(source,value,mono());
                },()=>{if(!stopped&&entry.epoch===epoch&&entry.revision===revision)auxInfo.clearSource(source,'read_failed');}).then(()=>{entry.pending=false;});
            });
            const voltageWanted=live&&(neededAux.has('batteryVoltage')||collectionKey.brief);
            const engineOn=controller.policy.rpm>0&&controller.policy.rpmAt!==null&&at-controller.policy.rpmAt<=2500,auxNow=auxInfo.read(at);
            // (1.6.92) driven: the engine runs, or an eDrive car drives on electricity (electric-drive.js): for what is about the drive, not the engine
            const rpmFresh=controller.policy.rpm!==null&&controller.policy.rpmAt!==null&&at-controller.policy.rpmAt<=2500;
            const driveOn=electricDrive.tick(at,eDrive,engineOn,rpmFresh,carSpeed.at!==null&&at-carSpeed.at<=2000?carSpeed.v:null);
            // the steering wheel (degrees, + left; null not known): the app's own read, or the helper's root one (AR layout, lane picture's bend)
            const wheelNow=()=>{const ok=shareHelper.state==='connected',ha=ok&&shareHelper.last&&shareHelper.last.ar,hw=ok&&shareHelper.wheel||ha&&ha.wheel;return typeof auxNow.steer==='number'?auxNow.steer:hw&&typeof hw.hex==='string'&&typeof hw.at==='number'&&Date.now()-hw.at<=1000?AR.wheelOf(hw.hex):null;};
            // (1.6.24) Comfort moving a seat: no gateway reads of ours (its moves overshoot when the gateway is busy)
            const seatsBusy=comfortPower.seatsBusy();
            if(!seatsBusy)batteryVoltage.tick(at,voltageWanted,driveOn);
            // (1.3.106) the gearbox oil temperature: the gearbox unit (read only) while its readout shows and the engine runs, else the car's signal
            if(!seatsBusy)gearboxTemp.tick(at,live&&neededAux.has('gearbox')&&engineOn,auxNow.gearboxSignal);
            // (1.6.113) the high-voltage battery's charge; a car not known yet is asked a few times whether it has one
            if(!seatsBusy)hvBattery.tick(at,live&&config.appEnabled&&rpmFresh,!!derived.demand.asks,neededAux.has('hvCharge'));
            // (1.7.16) the diesel's particulate filter; a car whose engine unit has not said yet what it is, is asked a few times
            if(!seatsBusy)dpf.tick(at,live&&config.appEnabled&&rpmFresh,engineOn,D.isDiesel()&&(config.hudDpf==='on'||neededAux.has('dpfSoot')||neededAux.has('dpfKm')||Date.now()<config.dpfPageUntil));
            // (1.7.45) the electric motor's power from the battery unit, only while driven with the engine off (hv-power.js)
            const powerOn=live&&config.appEnabled&&eDrive&&rpmFresh&&driveOn&&(derived.demand.electric||config.electricCheck==='on');
            if(!seatsBusy)hvPower.tick(at,powerOn,carSpeed.at!==null&&at-carSpeed.at<=2000?carSpeed.v:null,engineOn);
            electricPower.power(powerOn?hvPower.read(at):null,at);
            // the rpm bar on electricity: the vehicle type says eDrive, or the car recognised as one sends its power
            if(!(electricCheck.sub&&electricCheck.sub.available&&!electricCheck.sub.error))electricPower.clear();
            controller.ev=derived.demand.electric&&rpmFresh&&controller.policy.rpm<100&&(config.engineProfile==='hybrid'||electricPower.seen||hvPower.known)?electricPower.read(at):null;
            hourNow=hourChime.tick(config,Date.now());   // (1.7.58) the clock's colour and the sound on the hour
            controller.aux=Object.assign(auxNow,{hour:hourNow.colour},{batteryVoltage:batteryVoltage.read(at),hvCharge:hvBattery.read(at),dpfSoot:dpf.read('soot',at),dpfKm:dpf.read('km',at),gearbox:gearboxTemp.read(at),night:EVENING.night(Date.now())},neededAux.has('clock')?{clock:clockText(config)}:{});
            // (1.6.116) the phone's battery, as the phone app told it last (phone-link.js); Phone link off: not known
            {const p=neededAux.has('phoneCharge')&&config.hudMsg==='on'?phoneLink.charge(Date.now()):null;auxNow.phoneCharge=p?p.p:null;auxNow.phoneCharging=!!(p&&p.charging);}
            // The Car layout's picture (car-meter.js: the car's state, held against noise, and frame) or My picture's
            // GIFs (my-picture.js: stop / drive / reverse, the folder looked at every 5 s), per display
            // the speed for Calm clock (1.3.71), Navigation focus and G-G trail (1.3.72): the vehicle speed the alerts read, whole km/h, only while that layout is on
            const scrC=screenSettings(config,'cluster',controller.policy.mode),scrH=screenSettings(config,'hud',controller.policy.mode);
            if(['rl-calm','rl-navfocus','rl-gg','rl-lanes'].includes(scrC.clusterDesign)||['rl-calm','rl-gg','rl-arnav'].includes(scrH.hudDesign))controller.aux.speedNow=carSpeed.at!==null&&at-carSpeed.at<=2000&&typeof carSpeed.v==='number'?Math.round(carSpeed.v):null;
            const carFaces=carFacesNow;
            if(carFaces.length){const CM=require('./car-meter'),MP=require('./my-picture'),stage=require('./redline-hud').gearOf(gearbox.gear).stage,g={lat:controller.aux.gLat,long:controller.aux.gLong};
                const speed=carSpeed.at!==null&&at-carSpeed.at<=2000?carSpeed.v:null;   // (a speed older than 2 s is not known)
                // the Animation layout shows your GIFs (my-picture.js) when there are any, else the car; on the HUD too
                // (1.3.59; black there is see-through)
                if(carFaces.length){if(!MP.folder()&&ctx.dataDir)MP.setDir(ctx.dataDir);MP.scan(at);}
                controller.aux.car={};carFaces.forEach(d=>{controller.aux.car[d]=MP.frameOf(d,stage,speed,at,g);});}
            fp('aux');
            const navigationAvailable = !!(guidanceSub && guidanceSub.available === true && !guidanceSub.error);
            if (!navigationAvailable) { navigationRevision++; navigation.clear(); maneuvers.clearGuidance(); }
            Object.keys(PROJECTED).forEach((provider)=>{
                const sub=projectionSubs[provider],available=!!(sub&&sub.available===true&&!sub.error);
                const before=maneuvers.projectedStatus(at)[provider].available;
                if(before!==available){projectionEpoch[provider]=(projectionEpoch[provider]||0)+1;if(!Object.prototype.hasOwnProperty.call(PROJECTED,maneuvers.provider)||maneuvers.provider===provider)navigationRevision++;}
                maneuvers.projectionAvailability(provider,available,at);
                if(!available||!sub.proxy||typeof sub.proxy.getValue!=='function'||projectionPending[provider]||at-projectionLastPoll[provider]<1000)return;
                projectionPending[provider]=true;projectionLastPoll[provider]=at;
                const epoch=projectionEpoch[provider],events=Object.assign({},projectionEvents[provider]);
                const reads=projectionFields[provider].map((field)=>Promise.resolve().then(()=>sub.proxy.getValue(field,1000))
                    .then((value)=>({field,value}),()=>({field,value:null})));
                Promise.all(reads).then((values)=>{
                    projectionPending[provider]=false;
                    if(stopped||epoch!==projectionEpoch[provider])return;
                    values.forEach((item)=>{
                        if((projectionEvents[provider][item.field]||0)===(events[item.field]||0))projectionSample(provider,item.field,item.value);
                    });
                },()=>{projectionPending[provider]=false;if(!stopped&&epoch===projectionEpoch[provider]){maneuvers.projectionAvailability(provider,false,mono());protectGuidance();}});
            });
            // Owned polling uses the existing worker timer; shutdown leaves no
            // independent interval and late reads cannot alter a stopped worker.
            if (navigationAvailable && guidanceSub.proxy && typeof guidanceSub.proxy.getValue === 'function' && !guidancePending && at - lastGuidancePoll >= 1000) {
                lastGuidancePoll = at; guidancePending = true; const revision = navigationRevision;
                const eventRevisions=Object.assign({},navigationEventRevisions);
                try {
                    const reads=navigationFields.filter(field=>collection.fields.has(guidance.INTERFACE+'.'+field)).map((field)=>Promise.resolve().then(()=>guidanceSub.proxy.getValue(field,1000))
                        .then((value)=>({field,value}),()=>({field,value:null,failed:true})));
                    Promise.all(reads).then((values)=>{
                        guidancePending=false;
                        if(stopped||revision!==navigationRevision)return;
                        // Apply identity before its maneuver; asynchronous initial
                        // reads cannot reinsert an arrow from a previous provider.
                        const identityBefore=navigationRevision;
                        const current=(item)=>(navigationEventRevisions[item.field]||0)===(eventRevisions[item.field]||0);
                        values.filter((item)=>item.field!=='conclusiveDart').forEach((item)=>{if(current(item))navigationSample(item.field,item.value,item.failed?'read_failed':'read_ok');});
                        // A getter started before a source/lifecycle change
                        // cannot introduce that source's first arrow. Repoll it.
                        if(identityBefore===navigationRevision)values.filter((item)=>item.field==='conclusiveDart').forEach((item)=>{if(current(item))navigationSample(item.field,item.value,item.failed?'read_failed':'read_ok');});
                    },()=>{guidancePending=false;if(!stopped&&revision===navigationRevision){navigation.clear();maneuvers.clear();controller.hud.yieldGuidance();}});
                } catch(e) {guidancePending=false;navigation.clear();maneuvers.clear();controller.hud.yieldGuidance();}
            }
            const navigationState=navigation.read(at,navigationAvailable);
            const commonManeuver=maneuvers.read(at,navigationAvailable);
            const hudKey=config.appEnabled&&(navAllowed(config,controller.policy.mode)||collection.guide||collection.zoom)&&commonManeuver.active&&commonManeuver.known?navigationRevision+':'+commonManeuver.provider:null;
            const laneKey=collection.lanes&&commonManeuver.provider==='CAR_PLAY'?hudKey:null,ownLaneKey=collection.lanes&&commonManeuver.provider==='NONE'?hudKey:null;
            lanes.tick(at,laneKey);ownLanes.tick(at,ownLaneKey);
            const turnKey=collection.turns?hudKey:null,routeKey=listProvider(commonManeuver.provider)?turnKey:null;
            // the route's event list: the phone's turn (routeKey) (1.4.6: no longer read for the next turn under BMW's own guidance)
            // (1.6.39, probe-3: under the car's own navigation conclusiveDart held an empty pointOfInterest, not the left turn
            // the car's HUD showed) read again under BMW's own guidance too, as the App Kit's Redline reads it for every guide;
            // BMW's own turn (conclusiveDart) still comes first when it is readable
            routeEvents.tick(at,routeKey);
            hudGuidance.tick(at,turnKey);
            const listed=routeKey?routeEvents.read(at,routeKey):null,viewed=!listed||!listed.distanceText?hudGuidance.read(at,turnKey):null;
            // (1.7.51) a turn listed without its distance: the car's own HUD view's, when it has the same turn with one
            const hudEvent=listed&&(listed.distanceText||!viewed||viewed.maneuver!==listed.maneuver||!viewed.distanceText)?listed:viewed;
            let maneuverState=!commonManeuver.visible&&hudEvent?Object.assign({},hudEvent,{provider:commonManeuver.provider}):commonManeuver;
            // (1.3.106) the user's nav-probe log (Android Auto): 38 of 45 times the arrow went away it came back within 3 s,
            // most within 1 s (the turn list read empty for a moment while the guidance went on). While still guiding, the
            // last arrow stays up to 3 s through such a gap; a new provider or the guidance ending lets it go at once.
            // Only a fresh answer that had no turn is such a gap: a reply that stopped coming (the last one over 2 s old) or a lost turn list lets the arrow go.
            const srcUp=s=>!!(s&&s.sub&&s.sub.available===true&&!s.sub.error),arrowStalled=[routeKey?routeEvents:null,hudGuidance].some(s=>s&&s.value&&s.at!==null&&at-s.at>2000)||(routeKey?!srcUp(routeEvents):false);
            if(maneuverState.visible){arrowHold={state:maneuverState,at,key:hudKey};}
            else if(arrowHold&&hudKey&&!arrowStalled&&arrowHold.key===hudKey&&commonManeuver.active&&at-arrowHold.at<=ARROW_HOLD_MS)maneuverState=Object.assign({},arrowHold.state,{held:true});
            else arrowHold=null;
            // (1.6.113) the car's own lanes only beside its turn drawn here: alone they would cover the arrow the car draws itself
            const laneData=lanes.read(at,laneKey)||(maneuverState.visible?ownLanes.read(at,ownLaneKey):null);
            const visible=collection.parts.direction&&maneuverState.visible||collection.parts.text&&maneuverState.visible&&!!maneuverState.description||collection.parts.lanes&&!!laneData;
            // Phone guidance (Waze and other CarPlay / Android Auto apps): any of the projection manager's
            // guidance flags, or the guidance channel naming the phone as the guiding provider. Some apps set
            // only the metadata flag, so either is enough. Held 8 s so a gap between reads does not flicker.
            const projected=maneuvers.projectedStatus(at);
            const phoneNow=Object.keys(projected).some((p)=>projected[p].available&&(projected[p].active===true||projected[p].metadataAvailable===true))
                ||Object.prototype.hasOwnProperty.call(PROJECTED,maneuvers.provider)&&maneuvers.fresh(maneuvers.providerAt,at);
            // As asked: whenever route guidance shows (or would show) on the HUD, the cluster is released too.
            const hudGuiding=!!(commonManeuver.active||maneuverState.visible||controller.navigation&&controller.navigation.visible);
            // (1.7.9, the user) on or off for each drive mode (display-config.js wazeYield); in a mode without it nothing is held over
            const wazeHere=wazeYield(config,controller.policy.mode),yieldNow=wazeHere&&(hudGuiding||phoneNow);
            if(yieldNow)lastYieldAt=at;
            if(!wazeHere)lastYieldAt=-Infinity;
            controller.guidanceYield=wazeHere&&(yieldNow||at-lastYieldAt<8000);
            controller.guidanceYieldDetail={hud:hudGuiding,phone:phoneNow,provider:maneuvers.provider||'',projected};
            // (1.6.15, the user) the distance to the destination (Dest part) and "Rerouting" for 3 s when the route changes
            const destGuide=hudKey&&commonManeuver.active?hudKey:null,destMiles=/\b(mi|yd|ft)$/.test(String(maneuverState.distanceText||''));
            // (1.6.117, the user) the turn after the next one under the arrow, with the car's own navigation: the phones do not
            // send it with a distance (taken out in 1.4.6 for them). It stays while the arrow is held through a gap.
            if(config.navThen==='off'||!routeKey||commonManeuver.provider!=='NONE'||!maneuverState.visible)thenTurn=null;
            else if(!maneuverState.held){const t=routeEvents.next(at,routeKey,maneuverState);thenTurn=t?Object.assign({},t,{text:gapText(t.gap,destMiles)}):null;}
            destTrack.update(at,destGuide,D_DEST.toGoOf(maneuverState.visible?maneuverState:null,laneData),maneuvers.state==='CALCULATING_ROUTE');
            const destNow=destTrack.read(at,destGuide),reroute=!!(destNow.reroute&&config.navReroute!=='off'&&collection.parts.direction),destText=destGuide&&!config.hudDestHidden?D_DEST.text(destNow.m,destMiles):null;
            controller.navigation=Object.assign({},maneuverState,{visible:!!(visible||reroute||destText&&maneuverState.visible),maneuverVisible:!!maneuverState.visible,lanes:laneData,then:thenTurn,reroute,destText});
            // (1.6.15, the user: does the phone send tunnels?) while the probe log is on, the route's events the HUD does not
            // draw (a tunnel, a toll gate...) go to the app's events log (probe.txt, errors / warnings): kind, distance, to the destination
            if(config.appEnabled&&config.probeLog==='on'&&ctx.dataDir){const odd=[].concat(maneuvers.odd?[maneuvers.odd]:[],routeKey&&routeEvents.odd||[]);
                odd.forEach(o=>{const k=o.kind+'|'+(o.toGo===null||o.toGo===undefined?'':Math.round(o.toGo/100));if(oddSeen.has(k))return;oddSeen.add(k);if(oddSeen.size>200)oddSeen.clear();
                    try{require('./app-log').note(ctx.dataDir,'nav event '+o.kind+' '+(o.dist||'-')+' (to destination '+(o.toGo===null||o.toGo===undefined?'-':Math.round(o.toGo)+' m')+') provider '+(commonManeuver.provider||'-'));}catch(e){}});}
            // (1.6.39) under the car's own navigation, with the probe log on: where the HUD's turn came from, at each change
            // (the guide, BMW's own turn or its odd event, the route list's state and turn), for probe.txt's errors / warnings
            if(config.appEnabled&&config.probeLog==='on'&&ctx.dataDir&&commonManeuver.provider==='NONE'&&commonManeuver.active){
                const ms=maneuverState,line='nav guide car navigation: turn '+(commonManeuver.visible?commonManeuver.maneuver:(commonManeuver.kind||'-'))+' · list '+(routeEvents.state||'-')+(ms&&ms.visible&&ms.source==='route_event_list'?' '+ms.maneuver:'')+' · hud '+(ms&&ms.visible?(ms.source||'turn'):'car arrow');
                if(line!==navGuideLine){navGuideLine=line;try{require('./app-log').note(ctx.dataDir,line+(ms&&ms.visible&&ms.distanceText?' '+ms.distanceText:''));}catch(e){}}}
            // (1.5.90, the user: the distance lags) when the distance shown last changed, for ar.log
            {const nv=controller.navigation,k=nv.visible&&nv.distanceText?(nv.provider||'')+'|'+nv.distanceText:null;if(k!==arDistKey){arDistKey=k;arDistAt=k?at:null;}}
            // No decoded arrow means non-contending RPM, not disabled HUD.
            // The native renderer still yields to real stock content/popups.
            controller.hudBlocked=rendererInfo.hudGuidanceSafe===false;
            controller.hudBlockReason=rendererInfo.hudGuidanceSafe===false?'hud_safety':(navigationState.active||Object.prototype.hasOwnProperty.call(PROJECTED,maneuverState.provider))&&config.hudNavigationEnabled?maneuverState.reason:navigationState.reason;
            // An open door no longer moves the cluster aside (1.3.29, user: the HUD picture is enough); doorYield stays off.
            controller.doorYield = false;
            // while the driver greeting shows, the Redline HUD face steps aside (greeting-overlay.js)
            controller.greetingHold = !!greetingNow;
            // BC mode (bc-follow.js): whether the drive mode now follows the BC button; the settings side applies its page
            fp('navigation');
            BCF_().setNow({ cluster: config.appEnabled && D.bcModeNow(config, controller.policy.mode, 'Cluster'), hud: config.appEnabled && D.bcModeNow(config, controller.policy.mode, 'Hud') });
            // (1.4.25, the user: '--' while driving; the QR log had the heading) the Compass's heading handed over before the frame
            // is drawn: 1.4.20-1.4.24 set it after the drawing, and the readouts rebuilt at the next frame's start dropped it
            // (its position is still read from the helper further down; the heading is that of the last frame)
            { const on = live && config.appEnabled && compassFaces.length > 0, hd = on ? compass.read(at) : null, pv0 = previewPresence.fresh() ? D.layoutPreview(config) : null;
              controller.aux.heading = hd || (pv0 && compassFaces.includes(pv0.display) ? { deg: 245, stale: false, sample: true } : null); }
            // (1.5.44) the Pedal gauge (economy-gauge.js): the accelerator pedal and the recuperation as the helper reads them (root);
            // a sample in the layout editor's preview before any comes
            { const on = live && config.appEnabled && ecoFaces.length > 0, pv1 = previewPresence.fresh() ? D.layoutPreview(config) : null;
              // (1.5.46) the Fuel economy gauge: the live km/L from the injection counter and the speed, the cluster's trip average
              const kmh = carSpeed.at !== null && at - carSpeed.at <= 2000 ? carSpeed.v : null, running = controller.policy.rpm > 0 && controller.policy.rpmAt !== null && at - controller.policy.rpmAt <= 2500;
              const eco = on ? EG.fuelOf(probeLive, Date.now(), kmh, fuelFlow, running) : null;
              // (1.5.98, the user; probe-9: 'hud eco.kml' up to 8 repaints a second) the live km/L shown at most twice a second
              // (its 0.1 steps; to or from '--' / cut at once)
              if (eco) { const k = typeof eco.kml === 'number' ? Math.round(eco.kml * 10) / 10 : null;
                  if (k !== null && kmlHold && kmlHold.k !== null && k !== kmlHold.k && at - kmlHold.at < EG.KML_EVERY_MS) eco.kml = kmlHold.v;
                  else if (!kmlHold || k !== kmlHold.k) kmlHold = { k, v: eco.kml, at }; } else kmlHold = null;
              { const bar = fuelBar.step(ecoFaces.length > 0 ? eco : null, at); if (eco && bar !== null) eco.bar = bar; }   // (1.6.53) the bar glides
              controller.aux.eco = eco || (pv1 && pv1.display === 'hud' && (config.hudDesign === 'rl-eco' || config.hudDesign === 'rl-fuel') ? EG.SAMPLE : null); }
            // (1.5.53, helper 0.13.22) the song now and its cover (a small RGB square sent once for each new one: the app says
            // which it has, coverSeq); a sample in the layout editor's preview
            { const mv = musicOn && probeLive && probeLive.music, pv2 = previewPresence.fresh() ? D.layoutPreview(config) : null;
              if (mv) { const plain = require('./lyrics').plain; mv.title = plain(mv.title); mv.artist = plain(mv.artist); }   // (1.6.49) curly quotes: not in the fonts
              { const sk = mv ? (mv.title || '') + '\u0001' + (mv.artist || '') : null; if (sk && (!songMark || songMark.k !== sk)) { songMark = { k: sk, at: Date.now(), coverIn: null, logged: false }; } }
              if (mv && mv.cover && mv.cover.seq !== musicCoverSeq) { const c = mv.cover; if (coverWait.seq !== c.seq) coverWait = { seq: c.seq, at };
                  if (c.data) { const rgb = Buffer.from(c.data, 'base64'); musicCover = rgb.length === c.w * c.h * 3 ? { seq: c.seq, w: c.w, h: c.h, rgb } : null; musicCoverSeq = c.seq; if (songMark && songMark.coverIn === null) songMark.coverIn = Date.now() - songMark.at; }
                  else if ((c.error || !c.kind) && at - coverWait.at >= COVER_WAIT_MS) { musicCover = null; musicCoverSeq = c.seq; } }   // (1.6.115) CarPlay names a new song's cover a second after its title: the last one stays till then, no note between
              // (1.6.19, the user) paused for more than MUSIC_PAUSE_MS (not the short stop between songs): the cluster's album
              // cover dimmed with a pause sign (cover-fill.js)
              if (mv && mv.playing === false) { if (musicPausedAt === null) musicPausedAt = at; } else musicPausedAt = null;
              musicNow = mv ? { title: mv.title, artist: mv.artist, album: mv.album, source: mv.source, playing: mv.playing, inst: mv.inst, paused: musicPausedAt !== null && at - musicPausedAt >= MUSIC_PAUSE_MS, time: require('./music-draw').timeNow(mv.time, mv.playing, Date.now()), cover: musicCover && mv.cover && (musicCover.seq === mv.cover.seq || coverWait.seq === mv.cover.seq && mv.cover.seq !== musicCoverSeq && at - coverWait.at < COVER_WAIT_MS) ? musicCover : null } : null;
              // (1.6.45) the song's lyrics on the HUD's Music layout (lyrics.js): looked for while music is read, off until switched on
              { /* (1.6.47) the drive mode's own screen has its own look */ const lh = pv2 ? config : derived.sc.hud, lc = pv2 ? config : derived.sc.cluster, on = musicOn && (lh.lyricsHud || lc.lyricsCluster) && !!ctx.dataDir, st = [config.lyricsFetchAt, config.lyricsClearAt, config.lyricsSongAt];
                if (!lyrics && (on || lyricsStamps && st[1] !== lyricsStamps[1] && ctx.dataDir)) { try { lyrics = new (require('./lyrics').Lyrics)(ctx.dataDir, new (require('./lyrics-net').LyricsNet)(ctx.dataDir, { phone: lyricsWay })); } catch (e) { /* no lyrics: the layout as before */ } }
                if (lyrics) { try { if (lyricsStamps && st[1] !== lyricsStamps[1]) lyrics.clear(); if (on && lyricsStamps && st[0] !== lyricsStamps[0]) lyrics.retry(Date.now()); if (on && lyricsStamps && st[2] !== lyricsStamps[2]) lyrics.adjust(st[2]);
                    if (on) { lyrics.tick(Date.now(), musicNow); const first = /* (1.6.48) */ !!songMark && require('./lyrics').intro(musicNow, Date.now() - songMark.at), v = lh.lyricsHud && musicNow ? !first && lyrics.view(musicNow, config.lyricsShift, lh.musicLook) || require('./lyrics').without(musicNow, lh.musicNone) : null; if (v) musicNow.lyrics = v; /* (1.6.46) */ const cl = lc.lyricsCluster && musicNow ? !first && lyrics.view(musicNow, config.lyricsShift, 'lines') || require('./lyrics').without(musicNow, lc.clusterMusicNone, true) : null; if (cl) musicNow.clusterLyrics = cl; } } catch (e) { /* no lyrics: the layout as before */ } }
                lyricsPhone = !!(on && lyrics && lyrics.net.needPhone && lyrics.net.needPhone());
                lyricsStamps = st; }
              if (config.probeLog === 'on' && ctx.dataDir) painter.onFill = (ms, pic, m) => { const sm = songMark; if (!sm || sm.logged || !m || (m.title || '') + '\u0001' + (m.artist || '') !== sm.k || !pic && sm.coverIn === null && Date.now() - sm.at < COVER_WAIT_MS) return; sm.logged = true;
                  try { require('./app-log').note(ctx.dataDir, 'music change on the cluster: drawn ' + (Date.now() - sm.at) + ' ms after the song came (cover pixels ' + (sm.coverIn === null ? 'not yet' : 'after ' + sm.coverIn + ' ms') + ', drawing ' + ms + ' ms' + (pic ? ', new picture' : '') + ')'); } catch (e) {} };
              else painter.onFill = null;
              controller.aux.music = musicNow || (pv2 && (pv2.display === 'hud' && config.hudDesign === 'rl-music' || pv2.display === 'cluster' && config.clusterDesign === 'rl-music') ? (config.lyricsHud && pv2.display === 'hud' ? Object.assign({}, musicSample(), { lyrics: require('./lyrics').sampleView(config.musicLook) }) : config.lyricsCluster && pv2.display === 'cluster' ? Object.assign({}, musicSample(), { clusterLyrics: require('./lyrics').sampleView('lines') }) : musicSample()) : null); }
            // (1.5.60) the AR navigation arrow (ar-nav.js): a sample in the layout editor's preview
            { const on = live && config.appEnabled && arFaces.length > 0, pv3 = previewPresence.fresh() ? D.layoutPreview(config) : null;
              if (on) { const ps = shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.position, pl = ps && ps.place; controller.aux.place = pl && typeof pl.dong === 'string' && typeof pl.at === 'number' && Date.now() - pl.at <= 600000 ? pl.dong.slice(0, 24) : null;   // (1.5.62) the dong name without guidance (the helper, root)
                // (1.5.63, the user's ar.log: the app's own SteeringAngle read never had a value, the helper's root one did) the
                // wheel from the helper (0.13.27) when the app has none
                const wheel = wheelNow();
                const hd = compass.read(at); arPhase = AR.phaseWhile(at, carSpeed.at !== null && at - carSpeed.at <= 300000 ? carSpeed.v : null, arPhase);   /* (1.5.66, probe-5) the car may send no speed while it stands: its last one */ controller.aux.arNav = Object.assign({ phase: arPhase }, arNav.tick(at, controller.navigation, auxNow.yaw, hd && !hd.stale ? hd.deg : null, wheel)); controller.aux.wheel = wheel; }
              else { if (arNav.lastAt !== null) arNav.reset(); controller.aux.place = pv3 && pv3.display === 'hud' && config.hudDesign === 'rl-arnav' ? (require('./strings').language() === 'ko' ? '금호동2가' : 'Geumho-dong 2-ga') : null; controller.aux.arNav = pv3 && pv3.display === 'hud' && config.hudDesign === 'rl-arnav' ? AR.SAMPLE : null; }
              // (1.5.66, the user: "the dong name does not move") while its place is set, the name shows (a sample without one), guidance or not
              controller.aux.placeAlways = !!(pv3 && pv3.display === 'hud' && config.hudDesign === 'rl-arnav'); if (controller.aux.placeAlways && !controller.aux.place) controller.aux.place = require('./strings').language() === 'ko' ? '금호동2가' : 'Geumho-dong 2-ga'; }
            fp('layouts');
            // (1.6.6) while the engine warms up: the red zone and the shift lights from the rpm advised (warm-hud.js warmView)
            warmNow = live && config.appEnabled ? warmUp.tick(config, auxNow && auxNow.oil, engineOn, at) : null;
            tpmsNow = live && config.appEnabled ? tpmsAlert.tick(config, auxNow && auxNow.tyrePressure, driveOn, at) : null;
            iceNow = live && config.appEnabled ? iceAlert.tick(config, auxNow && auxNow.outside, auxNow && auxNow.tyreTemp, driveOn, at) : null;
            restNow = live && config.appEnabled ? restAlert.tick(config, driveOn, at) : null;
            batteryNow = live && config.appEnabled ? batteryAlert.tick(config, auxNow && auxNow.batteryCharge, driveOn, at) : null;
            dpfNow = live && config.appEnabled && D.isDiesel() ? dpfAlert.tick(config, engineOn ? dpf.state(at) : null, at) : null;
            // (1.6.44, the user) the cluster's Route & standstill (guide-face.js): the guidance, the shifts, and while standing the
            // light and the car ahead (these two as the last frame read them); the settings' chosen page while it is placed
            const guideOn = live && config.appEnabled && !!collection.guide;
            // the cluster's Lane lines (cluster-lanes.js): the picture of the last frame; a sample while it is placed in the settings
            const laneFaceOn = live && config.appEnabled && !!collection.laneFace;
            { const pg = previewPresence.fresh() ? D.layoutPreview(config) : null; controller.aux.lanes = pg && pg.display === 'cluster' ? require('./cluster-lanes').sample(D.sidesOn(config)) : laneFaceOn ? clusterLanes.view : null; }
            { const pg = previewPresence.fresh() ? D.layoutPreview(config) : null, v = carSpeed.at !== null && at - carSpeed.at <= 2000 ? carSpeed.v : null;
              if (guideOn) { const face = guideFace.tick(at, { speed: v, gear: controller.gear, rpm: controller.policy.rpmAt !== null && at - controller.policy.rpmAt <= 1800 ? controller.policy.rpm : null, nav: controller.navigation, light: guideSeen.light, lead: guideSeen.lead, going: guideSeen.going, depart: config.hudHeadwayDepart !== 'off' });
                  controller.aux.guide = pg && pg.display === 'cluster' ? require('./guide-face').sample(pg.page || 'guide') : face; }
              else { if (guideFace.gear !== null || guideFace.speed !== null) guideFace.reset(); controller.aux.guide = pg && pg.display === 'cluster' ? require('./guide-face').sample(pg.page || 'guide') : null; } }
            // (1.7.14, the user: "on the stock display, hide everything") a drive mode set to the stock display: the car's own HUD alone, no
            // guidance, feature, message or greeting of ours over it; not while the settings screen previews the HUD. What is read,
            // the sounds and the cluster stay as they are. The mode not heard for a moment: the last one.
            if (controller.policy.mode) stockMode = controller.policy.mode;
            { const p = previewPresence.fresh() ? D.layoutPreview(config) : null; stockOnly = D.stockHud(config, stockMode) && !(p && p.display !== 'cluster') && !(previewPresence.fresh() && Date.now() < config.zoomMapCalUntil); }   // (1.7.94) the turn zoom map's calibration is the car's: in such a mode too
            controller.hudStock = stockOnly;
            const state = controller.tick(at, WARM.warmView(config, warmNow));
            fp('screens');
            // (1.5.69, the user) 30 frames a second only while a shown output draws the rpm: not for the AR layout's HUD alone (1.5.70: nor the Pedal / Fuel economy / Music layouts)
            // (1.5.73, the user: 28 % CPU with the engine off, only the music on) the engine off, nothing shown on either display
            // and the settings screen not open: the whole frame's work 5 times a second instead of 20 (a display asked for again
            // within 0.2 s)
            idleNow = !(controller.policy.rpm > 0 && controller.policy.rpmAt !== null && at - controller.policy.rpmAt <= 2500) && !(state && state.outputs && ['cluster', 'hud'].some((n) => state.outputs[n] && state.outputs[n].requested)) && !previewPresence.fresh();
            boostRpm = !!(state && state.outputs && ['cluster', 'hud'].some((n) => { const o = state.outputs[n]; return o && o.requested && !(n === 'hud' && ((sc) => ['rl-arnav', 'rl-eco', 'rl-fuel', 'rl-music', 'rl-tyres', 'rl-compass'].indexOf(sc.hudDesign) >= 0 || sc.hudDesign !== 'own' && sc.hudRpmGaugeHidden)(screenSettings(config, 'hud', controller.policy.mode))); }));
            // HUD turn signals: in the Redline HUD image while it is on screen, else on their own overlay layers
            // (turn-overlay.js) above the stock HUD. Only one of the two carries them at a time.
            // ('BlindAlone', 1.6.111: the first setup helper shows the blind spot signs with the turn signals off, first-setup.js marker)
            // (1.3.109) also the Position / size menu's preview of every screen set (on) or every screen (all): D.previewShows
            const pv = previewPresence.fresh() ? D.layoutPreview(config) : null;
            faintTick(pv);
            const underPdc = (rs) => !!controller.pdcAvoid && rs.some((r) => r && D.overlaps(r, controller.pdcAvoid));
            if (controller.turnPainted && controller.hudShown || underPdc([D.turnRect(config, 'left'), D.turnRect(config, 'right')])) { turnOverlay.hide(); turnEdgeArgs = null; }
            else { const tp = D.previewShows(pv, config.hudTurnSignals === 'on', (p) => /^(Turn|Blind(?!Alone))/.test(p)); const tc = controller.accAvoid ? D.accSides(config) : config; turnOverlay.tick(at, tc, controller.turn, tp); turnEdgeArgs = { config: tc, preview: tp }; }
            // Vehicle alerts (vehicle-alerts.js): the car's speeding, school zone and speed camera events, on their
            // own HUD overlay; the Position / size preview shows every alert at once.
            // Speeding and children signs from the camera's sign recognition (traffic-signs.js, as the drive logs
            // showed them); speed cameras from the navigation's route events (vehicle-alerts.js).
            const alertsOn = live && config.appEnabled && config.hudCarAlerts !== 'off' && !config.hudCarAlertHidden;
            const trafficStates = {}; trafficSubs.forEach((e) => { trafficStates[e.field] = trafficLive(e, at); });
            const trafficOk = (f) => trafficStates[f] === true;
            if (!alertsOn) traffic.clear();
            else {
                if (!trafficOk(TRAFFIC_FIELDS[0][1])) { traffic.speed = null; traffic.speedAt = null; }
                if (!trafficOk(TRAFFIC_FIELDS[1][1])) { traffic.limit = null; traffic.limitAt = null; }
                if (!trafficOk(TRAFFIC_FIELDS[2][1])) { traffic.camera = null; traffic.cameraAt = null; traffic.childAt = null; }
            }
            // (1.6.61, helper 0.14.28, the user: a log with the car's own navigation, then without it) the navigation capture:
            // who guides, the route events and the car's own HUD views, for nav-capture.log (nav-cam-log.js); read whatever is shown
            const capOn = live && config.appEnabled && config.phoneCapture === 'on' && !!ctx.dataDir;
            // (1.6.66, helper 0.15.1, the user: messages, app notifications and calls without an app on the phone?) phone-check.log
            const phoneCheckOn = live && config.appEnabled && config.phoneCheck === 'on' && !!ctx.dataDir;
            // (1.7.83, helper 0.15.72) the lane value check: nav-capture.log with the lane guidance values only (lane-check.js)
            const laneCheckOn = live && config.appEnabled && config.laneCheck === 'on' && !!ctx.dataDir;
            laneCheck.set(laneCheckOn); if (laneCheckOn) { const nv = controller.navigation || {}; laneCheck.now({ by: commonManeuver.provider || null, turn: nv.maneuverVisible ? nv.maneuver || null : null, dist: nv.maneuverVisible ? nv.distanceText || null : null }); }
            navCamLog.set(capOn); vehicleAlerts.onReply = capOn ? navCamReply : null;
            if (capOn) { navCamLog.guide(commonManeuver, maneuvers.state); navCamLog.tick(at, hudGuidance.sub); navCamLog.turns(at, routeEvents.sub); navCamLog.tunnels(at, routeEvents.sub); drawnWatch(); }
            vehicleAlerts.tick(at, capOn || alertsOn && require('./display-config').alertHas(config.hudCarAlerts, 'camera'));
            const signAlerts = alertsOn ? traffic.alerts(at, config.hudCarAlerts, trafficOk(TRAFFIC_FIELDS[2][1])) : null, routeAlerts = alertsOn ? vehicleAlerts.read(at, config.hudCarAlerts) : null;
            const carAlerts = signAlerts || routeAlerts ? { speeding: (signAlerts && signAlerts.speeding) || (routeAlerts && routeAlerts.speeding) || null,
                school: (signAlerts && signAlerts.school) || (routeAlerts && routeAlerts.school) || null, camera: routeAlerts && routeAlerts.camera || null } : null;
            // a door opened with the engine off: the next start is greeted even after a short stop (driver-greeting.js)
            driverGreeting.door(!(doorSub && doorSub.error) && doors.open.length > 0);
            // a door switch lost with its provider or an error: no stale open door on the HUD
            if (doorSub && doorSub.error || config.hudDoorAlert === 'off') doors.clear();
            // The HUD headway badge (lead-vehicle.js): the car ahead read only while it is on; the preview shows a sample.
            // (1.3.87) the car ahead is read for the badge, for the lane lines (drawn in the road) and for the departure alert
            const headwayOn = live && config.appEnabled && config.hudHeadway !== 'off' && D.inChosenModes(config, controller.policy.mode);   // (1.5.29) the lane lines' drive modes
            // (1.5.22) only in the drive modes chosen for them (display-config lanesInMode)
            const lanesOn = live && config.appEnabled && D.lanesInMode(config, controller.policy.mode);
            departureOn = headwayOn || guideOn;   // the departure alert comes with the headway badge (no setting of its own)
            if (lead) { lead.gapUnit = config.hudHeadwayGapUnit; lead.sync(headwayOn || lanesOn || guideOn || laneFaceOn); }
            if (position) position.sync(live && config.positionCheck === 'on');
            const leadNow = lead && (headwayOn || lanesOn || guideOn || laneFaceOn) ? lead.read(at) : null;
            const speedKmh = carSpeed.at !== null && at - carSpeed.at <= 2000 ? carSpeed.v : null;
            // (1.5.41) the Fuel economy check's values into economy.log, once a second while it is on
            const going = departureOn ? departure.tick(at, speedKmh, controller.gear, leadNow ? leadNow.gap : lead ? lead.frontGap(at) : null, config.hudHeadwayDepart) : false;
            // (1.6.38) the moving-off alert's steps into road-alerts.log while Warning recording is on: armed (its nearest),
            // fired, or let go unfired (we drove off, P, the speed lost), with the gap as sent and as read
            if (departureOn && config.roadLog === 'on') { const ds = departure.status(at), was = depLogged || { armed: false, fired: ds.fired, base: ds.fired },
                stage = ds.fired !== was.fired ? 'fired' : ds.armed && !was.armed ? 'armed' : !ds.armed && was.armed && ds.fired === was.base ? 'unfired' : null;
                ds.base = ds.armed && !was.armed ? ds.fired : was.base;
                if (stage) { const r = lead ? lead.raw : {}; roadLog.note({ why: 'depart', stage, level: config.hudHeadwayDepart, nearest: ds.nearest === null ? null : Math.round(ds.nearest * 100) / 100, gap: leadNow ? Math.round(leadNow.gap * 100) / 100 : null, raw: { status: r.status, gap: r.gap, gapX: r.gapX, unit: r.unit }, source: lead ? lead.source : null, v: speedKmh, gear: controller.gear || null }); }
                depLogged = ds;
                // (1.6.41) why it does not arm (lead-departure.js DepartProbe): the speed, the gap as read, the radar and camera as sent
                { const gapNow = leadNow ? leadNow.gap : null, why = depProbe.step(at, departure, ds, { v: speedKmh, gap: gapNow !== null ? gapNow : lead ? lead.frontGap(at) : null });
                  if (why) { const r = lead ? lead.raw : {}, hm = lead && lead.helper && lead.helper.last || null;
                    roadLog.note({ why: 'depart', stage: why, level: config.hudHeadwayDepart, v: speedKmh, lastV: typeof departure.lastSpeed === 'number' ? Math.round(departure.lastSpeed * 10) / 10 : null, speedAge: carSpeed.at === null ? null : at - carSpeed.at,
                      gap: gapNow === null ? null : Math.round(gapNow * 100) / 100, camGap: lead ? lead.frontGap(at) : null, source: lead ? lead.source : null, received: lead ? lead.received : null,
                      raw: { status: r.status, gap: r.gap, gapX: r.gapX, unit: r.unit, qualifier: r.qualifier }, helperRadar: hm && hm.radar || null, standing: ds.standing, nearest: ds.nearest, gear: controller.gear || null }); } }
            } else { depLogged = null; depProbe.stopNoted = false; depProbe.started = false; }
            // (1.3.95) the nav-probe.log for a phone: the helper's page open while the screen asks for it, engine on or not
            // (1.3.96) the same connection asks the helper (0.6.0) for the car's position while the Position check is on
            // (1.3.97) and whether the cruise control (ACC) shows on the cluster: the cluster then gives way (2 s after it goes)
            fp('alerts');
            {const shareOn = config.appEnabled && config.navShare === 'on' && !!ctx.dataDir, posOn = !!position && live && config.appEnabled && config.positionCheck === 'on', accCluster = live && config.appEnabled && config.clusterYieldAcc !== 'off', accHud = live && config.appEnabled && config.hudYieldAcc !== 'off', accOn = accCluster || accHud;
             // (1.4.1) the traffic light list: the car's position too
             const listOn = live && config.appEnabled && config.hudTrafficLight !== 'off';
             // (1.3.99) speed cameras from the public list: the car's position from the helper while the vehicle alerts are on
             const camOn = alertsOn && config.hudCarCams !== 'nav' || capOn;   // (1.6.61) the capture notes the public list's cameras beside the car's
             const bendOn = lanesOn && config.hudLaneLook !== 'basic';   // (1.6.63) the lane picture's road bends with the wheel (lane-bend.js), read as the AR layout's
             const arOn = live && config.appEnabled && config.arTurnCheck === 'on';   // (1.5.60) the AR turn check: the GPS heading too
             const compassOn = live && config.appEnabled && (compassFaces.length > 0 || arOn || arFaces.length > 0);
             // (1.4.29, helper 0.11.0) the weather recognition and the park distance as root, raw: while QR log collection or the warning recording is on
             // (1.4.32) and for the HUD weather badge
             const probeNeed = config.appEnabled ? [].concat(config.roadLog === 'on' ? ['weather', 'pdc'] : [], live && ecoFaces.length > 0 ? ['eco'] : [], live && config.hudWeather !== 'off' || config.roadLog === 'on' ? ['weather'] : [], musicOn ? ['music'] : []).filter((x, i, a) => a.indexOf(x) === i) : [];
             // (1.5.69, the user: "no other log collection") the helper's probe only for the features on, each its own fields
             // (helper 0.13.30); the QR log page no longer starts it; the probe log (the app's CPU and memory) switched there
             const probeOn = probeNeed.length > 0, probeLogOn = config.appEnabled && config.probeLog === 'on'; try { RW_().setOn(probeLogOn); } catch (e) {}
             // (1.4.45, helper 0.11.8) the parking radar's distances, read all the time while it is on
             const pdcOn = live && config.appEnabled && config.hudPdc === 'on';
             // (1.4.50, helper 0.12.0) the light module's Indicators (hazards too) while the car's indicator fields have sent nothing
             const turnOn = live && config.appEnabled && config.hudTurnSignals === 'on' && turnSignal.received === 0;
             // (1.4.53, helper 0.13.0) the phone's My GIFs page: open for 30 minutes from the My GIFs QR screen
             const gifOn = config.appEnabled && !!ctx.dataDir && config.gifPageUntil > Date.now();
             // (1.6.43, helper 0.14.27) the phone's settings page and the report's, while their screens are open
             const setupOn = config.appEnabled && !!ctx.dataDir && config.setupPageUntil > Date.now(), reportOn = config.appEnabled && !!ctx.dataDir && config.reportPageUntil > Date.now(), camPageOn = config.appEnabled && !!ctx.dataDir && config.camPageUntil > Date.now(), screenPageOn = config.appEnabled && !!ctx.dataDir && config.screenPageUntil > Date.now(), msgOn = live && config.appEnabled && !!ctx.dataDir && config.hudMsg === 'on', linkOn = msgOn && config.linkWeather === 'on', pageOn = gifOn || setupOn || reportOn || camPageOn || screenPageOn || msgOn;
             // (1.5.110, helper 0.14.13, the user: Comfort's carOn for the engine-off?) the power-off check: what the app sees
             // change (the engine by its rpm, the gear, the displays, the greeting), sent to the helper for power.log
             const powerOn = config.appEnabled && config.powerCheck === 'on' && !!ctx.dataDir;
             if (powerOn) { const tg = String(client.targets || ''), g = driverGreeting.status().last;
                 powerCheck.tick(Date.now(), { engine: powerCheck.engineOf(controller.policy.rpm, controller.policy.rpmAt !== null && at - controller.policy.rpmAt <= 2500), gear: gearbox.gear || null,
                     hud: tg.indexOf('hud:') >= 0, cluster: tg.indexOf('map:') >= 0, greet: g ? g.what : null }); }
             shareHelper.sync(shareOn || pageOn || posOn || accOn || camOn || listOn || compassOn || probeOn || probeLogOn || pdcOn || turnOn || powerOn || capOn || laneCheckOn || phoneCheckOn || bendOn, mono());
             if ((shareOn || pageOn || posOn || accOn || camOn || listOn || compassOn || probeOn || probeLogOn || pdcOn || turnOn || powerOn || capOn || laneCheckOn || phoneCheckOn || bendOn) && at - shareCmdAt >= 1000) { shareCmdAt = at; const cmd = { t: 'cmd', probeLog: probeLogOn };
                 // (1.5.7, helper 0.13.2) the app's memory (the settings screen and the outputs are one process), kept by the helper for probe.txt
                 // (1.5.69) only with the probe log on
                 if (probeLogOn) try { const m = process.memoryUsage(); cmd.mem = { pid: process.pid, rss: m.rss, heap: m.heapUsed, ext: m.external }; } catch (e) {}
                 // (1.5.18, helper 0.13.11) the longest stop of the event loop since the last report (alloc-watch.js)
                 try { if (cmd.mem) cmd.mem.lag = require('./alloc-watch').takeLag(); } catch (e) {}
                 // (1.5.73, helper 0.13.34) the CPU since the last report and the time its parts took (work-meter.js)
                 try { if (cmd.mem) cmd.mem.work = WM_().take(); } catch (e) {}
                 // (1.5.83, probe-6: the jumps every ~30 s on one of the threads beside the JS one, 30-45 %, with no major
                 // collection) V8's own memory outside its heap (the optimizing compiler's and the parser's zones) and its
                 // compiled code: a compile on V8's helper threads shows as a jump in the first and a step in the second
                 try { if (cmd.mem) { const V = require('v8'), h = V.getHeapStatistics(), c = V.getHeapSpaceStatistics().filter((x) => x.space_name === 'code_space')[0]; cmd.mem.v8m = [h.malloced_memory, c ? c.space_used_size : null, (require('./alloc-watch').tuned() || []).join(' ')]; } } catch (e) {}
                 // (1.5.28, helper 0.13.13) what fills the JS heap and what takes the CPU, sent once each (profile-watch.js)
                 // (1.5.85, probe-8) which functions V8 optimizes again and again (opt-watch.js)
                 if (probeLogOn && cmd.mem) try { const ow = require('./opt-watch'); ow.poll(Date.now()); cmd.mem.opt = ow.take(); } catch (e) {}
                 if (probeLogOn) try { const pw = require('./profile-watch'); pw.tick(Date.now()); const pr = pw.take(); if (pr && cmd.mem) cmd.mem.prof = pr; } catch (e) {}
                 // (1.5.10, helper 0.13.5) its own log (the kit's <data>/<id>.log: the id can differ on the car), read by the app
                 // itself every 30 s: how the previous run ended, errors, blocked moments, the last lines
                 if (probeLogOn && ctx.dataDir && at - appLogAt >= 30000) { appLogAt = at; try { cmd.appLog = require('./app-log').read(ctx.dataDir, ctx.spec && ctx.spec.id); } catch (e) {}
                     // (1.5.13) what the JS heap holds, by space (the car's heap is 40-75 MB, a PC's 17), and the Node version
                     try { cmd.mem.node = process.version; cmd.mem.spaces = require('v8').getHeapSpaceStatistics().map((x) => [x.space_name.replace(/_space$/, ''), x.space_used_size, x.space_size]); } catch (e) {}
                     // (1.5.15, helper 0.13.10) the canvases made in the last 30 s and by whom, and the new space's cap (alloc-watch.js)
                     try { const aw = require('./alloc-watch'); cmd.mem.alloc = aw.count(); cmd.mem.alloc.cap = aw.cap(); cmd.mem.alloc.kept = aw.kept(); } catch (e) {} }
                 // (1.4.53) share always said, so the page closes when neither wants it (before, it stayed until the connection went)
                 cmd.share = shareOn || pageOn; if (shareOn || pageOn) { cmd.dir = ctx.dataDir; cmd.logs = shareOn; cmd.gif = gifOn; cmd.setup = setupOn; cmd.report = reportOn; cmd.cams = camPageOn; cmd.screen = screenPageOn; cmd.msg = msgOn; cmd.msgPair = msgOn && config.msgPageUntil > Date.now(); if (cmd.msgPair) cmd.msgPairAt = config.msgPageUntil; cmd.msgRec = msgOn && config.roadLog === 'on';   /* (1.6.95, the user) message.log goes with the warning recording */ cmd.linkWeather = linkOn; cmd.lyrics = msgOn && lyricsPhone; if (gifOn) { let ids = {}; try { ids = JSON.parse(config.myPicIds || '{}') || {}; } catch (e) {} cmd.gifUsed = ids; } } if (posOn || camOn || listOn || compassOn || linkOn) cmd.position = true; if (accOn) cmd.acc = true; if (probeOn) { cmd.probe = true; cmd.probeNeed = probeNeed; cmd.coverSeq = musicCoverSeq; cmd.coverSize = 192; }   /* (1.6.17, helper 0.14.17) the cover at 192 x 192 */ cmd.usbMore = !!(musicOn && config.musicUsbMore === 'on'); /* (1.6.12) the centre-box USB (helper 0.14.14) */ cmd.explore = false; /* (1.7.62) the steering wheel, headlight and belt checks (1.6.13-1.6.40) no longer subscribed: probe.txt did not show them; the helper's ACC check runs with the probe log itself (helper 0.15.61) */ /* (1.5.47) the Wiper check taken off */ if (pdcOn) cmd.pdc = true; if (turnOn) cmd.turn = true;
                 // (1.5.60, helper 0.13.24) the AR turn check: the helper writes ar.log as root, with what the app has (no position)
                 // (1.5.63) also while the AR navigation layout shows: the helper reads the wheel as root (log: false, no ar.log)
                 const arWheel = live && config.appEnabled && (arFaces.length > 0 || bendOn);
                 if ((arOn || arWheel) && ctx.dataDir) { if (!cmd.dir) cmd.dir = ctx.dataDir; const nv = controller.navigation || {}, ax = auxInfo.read(at), hd = compass.read(at), ar = controller.aux && controller.aux.arNav, r1 = (v) => typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : null;
                     cmd.ar = { man: nv.visible && nv.maneuver ? String(nv.maneuver) : null, dist: nv.visible && nv.distanceText ? String(nv.distanceText) : null, kind: nv.visible && nv.kind || null,
                         yaw: r1(ax.yaw), steer: r1(ax.steer), steerRaw: require('./aux-info').steer.raw(), heading: hd && !hd.stale ? Math.round(hd.deg) : null, speed: carSpeed.at !== null && at - carSpeed.at <= 2000 ? Math.round(carSpeed.v) : null,
                         arrow: ar ? { side: ar.side, turn: ar.turn, pre: ar.pre, free: ar.free ? 1 : 0 } : null, layout: config.hudDesign === 'rl-arnav', wheel: r1(controller.aux && controller.aux.wheel), log: arOn };
                     // (1.5.90, the user: the distance lags) where the distance came from and how old each source's last value is (ms):
                     // distMs since the distance shown changed; dartMs the BMW guidance (dartBy: an event or a 1 s read); routeMs / hudMs the phone's
                     if (arOn) { const ms = (t) => typeof t === 'number' && isFinite(t) ? Math.round(at - t) : null;
                         Object.assign(cmd.ar, { src: nv.visible && nv.provider || null, distMs: ms(arDistAt), dartMs: ms(maneuvers.dartAt), dartBy: navigationReadState.conclusiveDart || null, routeMs: ms(routeEvents.at), hudMs: ms(hudGuidance.at) }); } }
                 if (powerOn) { if (!cmd.dir) cmd.dir = ctx.dataDir; cmd.power = { ver: ctx.spec && ctx.spec.version || null, ev: powerCheck.take() }; }
                 if (laneCheckOn && !capOn) { if (!cmd.dir) cmd.dir = ctx.dataDir; cmd.navCapture = { only: 'lanes', ver: ctx.spec && ctx.spec.version || null, ev: laneCheck.take() }; }
                 if (capOn) { if (!cmd.dir) cmd.dir = ctx.dataDir; cmd.navCapture = { ver: ctx.spec && ctx.spec.version || null, mark: Number(config.roadLogMissAt) || 0, ev: navCamLog.take() }; }
                 if (phoneCheckOn) { if (!cmd.dir) cmd.dir = ctx.dataDir; cmd.phoneCheck = { ver: ctx.spec && ctx.spec.version || null, mark: Number(config.roadLogMissAt) || 0 }; }
                 shareHelper.send(cmd); }
             { const ht = turnOn && shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.turn; turnSignal.sampleHelper(ht && typeof ht.hex === 'string' ? ht.hex : null, mono()); }
             // (1.4.45) the radar: from R until P, fast or nothing near (pdc-radar.js); its place hides the HUD parts under it
             if (pdcOn) { if (shareHelper.state === 'connected' && shareHelper.last) pdcRadar.fromHelper(shareHelper.last.pdc || { child: 'old_helper' }, at); pdcRadar.tick(at, controller.gear, speedKmh); }
             else if (pdcRadar.session) pdcRadar.reset();
             pdcView = pdcOn ? pdcRadar.view(at, controller.gear) : null;
             overlayHold.tick(at);
             if (overlayHold.full && overlayHold.full() && controller.hud && controller.hud.shrink()) overlayHold.soon();   // (1.7.78) no room for a feature: the HUD's large picture gives some back (hud-box.js)
             pdcUp = !!pdcView && pdcOverlay.usable(config);   // (1.7.28) refused by the renderer or hidden by itself: nothing makes room for it
             controller.pdcAvoid = pdcUp && config.hudPdcClear !== 'off' ? D.pdcRect(config) : null;
             probeLive = probeOn && shareHelper.state === 'connected' && shareHelper.last ? (shareHelper.last.probe || { child: 'old_helper' }) : null;
             // (1.5.41) the economy fields as the helper reads them (root), for the Fuel economy check and economy.log
             // (1.4.32) the weather recognition the helper reads, each new value once, for the HUD weather badge
             { const hv = probeLive && probeLive.values && probeLive.values.RecognitionWeather; if (hv && hv.at !== wxHelperAt) { wxHelperAt = hv.at; const w = PD.weatherOf(hv.hex); if (w) weatherHud.sample({ kind: w.weather, intensity: w.intensity }, at); } }
             // (1.5.42, helper 0.13.15) the wipers (root): rain on the HUD badge where the camera says clear (weather-hud.js)
             { const wp = probeLive && probeLive.values && probeLive.values.wiper; if (wp) weatherHud.wiper(wp.hex, wp.wipes, at); }
             if (camOn) { speedCams.dir = ctx.dataDir || null; speedCams.quiet = config.hudCarCams === 'quiet'; const p = shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.position; speedCams.position(p && p.map, at); camAlert = speedCams.tick(at, speedKmh);
                 if (capOn) navCamLog.listCam(camAlert && camAlert.camera); if (!alertsOn || config.hudCarCams === 'nav') camAlert = null; }   // read for the capture only: not shown
             else { if (camAlert || speedCams.fix) speedCams.reset(); camAlert = null; }
             // (1.4.34, another user's car: 00 40 00 with the ACC off) on from displayXCC's first byte or the active function, the second
             // byte left out, also with a helper before 0.11.4 (which counted any byte)
             const acc = accOn && shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.acc, av = acc && acc.value, accShown = !!(av && (typeof av.xcc === 'number' && typeof av.active === 'number' ? (av.xcc >> 8) !== 0 || av.active !== 0 : av.on));
             if (accShown) accSeenAt = at;
             // (1.4.9) for the Cluster tab's live line: asked, the helper's state, the ACC display now
             // (1.4.18, a user: the HUD parts hidden with the ACC off) the bytes read, as the helper decodes them (3-4 displayXCC,
             // 5 the active function): ACC counts as on when any is not 0, as on the car it was tried on; shown to find other cars' values
             const hex = (n, w) => (typeof n === 'number' && isFinite(n) ? ('000' + n.toString(16)).slice(-w) : null), xcc = acc && acc.value ? hex(acc.value.xcc, 4) : null, act = acc && acc.value ? hex(acc.value.active, 2) : null;
             accLive = { asked: accOn, helper: accOn ? shareHelper.state : 'off', on: accShown, offered: acc && typeof acc.avail === 'boolean' ? acc.avail : null, raw: xcc && act ? (xcc.slice(0, 2) + ' ' + xcc.slice(2) + ' ' + act).toUpperCase() : null };
             controller.accYield = accCluster && at - accSeenAt < ACC_HOLD_MS;
             // (1.4.1) the HUD gives the stock ACC its place: the HUD parts over it hidden (1.4.8: the Waze hiding no longer paused)
             controller.accHud = accHud && at - accSeenAt < ACC_HOLD_MS; if (controller.accHud) accHudAt = at;
             { const p = previewPresence.fresh() ? D.layoutPreview(config) : null; controller.accAvoid = controller.accHud && !(p && p.display === 'hud') ? D.accRect(config) : null; }
             // (1.4.20) the Compass layout's heading: the GPS track (compass-heading.js); a sample in the layout editor's preview before the car has moved
             if (compassOn) { const p = shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.position; compass.position(p && p.map, at);
                 // (1.4.24) for the QR log: the helper's position service as it stands, and what the compass did with it (no position)
                 const m = p && p.map, r = p && p.raw, c = compass.status();
                 compassLive = [shareHelper.state, p ? p.child : null, p ? p.avail : null, p ? p.rx : null, m ? (m.valid ? 1 : 0) : null, m ? m.len : null, r ? (r.valid ? 1 : 0) : null, r ? r.fix : null, c.fixes, c.invalid, c.none, c.step, c.deg];
             } else { if (compass.deg !== null || compass.fixes) compass.reset(); compassLive = null; }
             if (listOn) { const p = shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.position; trafficLights.position(p && p.map, at); } else if (trafficLights.fix) trafficLights.reset();
             if (posOn) position.fromHelper(shareHelper.last && shareHelper.last.position, at, shareHelper.state);}
            // (1.5.60) the AR turn check (ar-turn-check.js): the guidance, the yaw rate and the heading (the worker writes no log: the screen shows the turns)
            fp('helper');
            if(live&&config.appEnabled&&config.arTurnCheck==='on'){const h=compass.read(at);arTurn.tick(at,controller.navigation,auxNow.yaw,h&&!h.stale?h.deg:null,carSpeed.at!==null&&at-carSpeed.at<=2000?carSpeed.v:null);}
            else if(arTurn.lastAt!==null)arTurn.reset();
            // (1.3.91) shown from the bumper: the correction (Lead-car headway, -2 m by default) on the distance and the time gap
            const leadShown = leadNow ? Object.assign({}, corrected(leadNow, config.hudHeadwayCorrection), { go: going }) : going ? corrected({ gap: departure.nearest || 0, go: true }, config.hudHeadwayCorrection) : null;
            // (1.3.105) the 0-100 screen: timed from the vehicle speed's own samples, the g from CDS2; a new best kept
            {const launchOn = live && config.appEnabled && config.hudLaunch === 'on';
             if (config.launchBest !== launchBestCfg) { launchBestCfg = config.launchBest; launchTimer.best = config.launchBest > 0 ? config.launchBest : null; }
             if (launchOn && carSpeed.at !== null && carSpeed.at !== launchSpeedAt) { launchSpeedAt = carSpeed.at; const was = launchTimer.state, nb = launchTimer.sample(carSpeed.at, carSpeed.v);
                 const store = ctx.settings && typeof ctx.settings.set === 'function';
                 if (nb && store) { launchBestCfg = nb; try { ctx.settings.set('launchBest', nb); } catch (e) {} }
                 // a run just finished: kept with the others (the last 10, newest first; the settings screen lists them)
                 if (store && was === 'run' && launchTimer.state === 'done') { try { ctx.settings.set('launchRuns', JSON.stringify([{ t: launchTimer.result, at: Date.now() }].concat(D.launchRuns(config)).slice(0, 10))); } catch (e) {} } }
             const gl = controller.aux && typeof controller.aux.gLong === 'number' ? controller.aux.gLong : null;
             launchOverlay.tick(launchOn && !accOver(D.launchRect(config)) ? Object.assign({ speed: speedKmh, g: gl }, launchTimer.view(at)) : null, config, D.previewShows(pv, config.hudLaunch === 'on', (p) => p === 'Launch'));}
            headwayOverlay.tick(headwayOn && !accOver(D.headwayRect(config)) ? leadShown : null, config, config.hudHeadway === 'simple' ? 'simple' : 'detail', D.previewShows(pv, config.hudHeadway !== 'off', (p) => p === 'Headway'));
            // (1.4.2) the HUD coordinate grid while QR log collection shows it
            arrangeBoxes.tick(config, pv);   // (1.6.84)
            gridOverlay.tick(!!(pv && pv.display === 'hud' && pv.part === 'Grid'));
            // (1.4.8) the stock ACC's area outlined while it is placed (or in the menu's preview)
            accOverlay.tick(config, D.previewShows(pv, config.hudYieldAcc !== 'off', (p) => p === 'Acc'));
            fp('headway');
            guideSeen.lead = guideOn && leadNow ? leadShown : null; guideSeen.going = guideOn && going;
            const lightHud = live && config.appEnabled && config.hudTrafficLight !== 'off', lightOn = lightHud || guideOn;   // (1.6.44) the cluster's Route & standstill reads it too
            // (1.6.119, the user) the cut-in and pedestrian / cyclist warnings with the lane lines off too (danger-hud.js)
            const roadWanted = live && config.appEnabled && (config.hudCutin !== 'off' || config.hudVru !== 'off');
            laneLines.sync(lanesOn || laneFaceOn || lightOn || roadWanted);
            // the HUD's lane lines (lanesNow) and the cluster's (laneFaceOn) from the same reading, each with the side lanes or without
            const sidesHud = lanesOn && config.hudLaneSides === 'on', sidesFace = laneFaceOn && D.sidesOn(config), sidesOn = sidesHud || sidesFace;
            const lanesSeen = lanesOn || laneFaceOn ? laneLines.read(at, controller.turn && controller.turn.indicator, { speed: speedKmh, sensitivity: config.hudLaneSensitivity }) : null;
            const lanesNow = lanesOn ? lanesSeen : null;
            // (1.3.100) a cut-in or a pedestrian / cyclist on the lane picture (road-alerts.js), from the same helper messages
            // (1.6.63, the user) the road bends with the steering wheel (not in the Basic look), and the lane beside ours that is the
            // opposite carriageway is not drawn (a car that stands may send no speed: its last one, if it was slow)
            const bendNow = lanesNow && config.hudLaneLook !== 'basic' ? laneBend.tick(at, wheelNow(), speedKmh, controller.turn && controller.turn.indicator) : 0;
            if (sidesOn) { const m = laneLines.helper && laneLines.helper.last, cam = m && m.cam, kmh = speedKmh !== null ? speedKmh : carSpeed.v !== null && carSpeed.v < 8 && at - carSpeed.at <= 300000 ? 0 : null;
                if (cam) laneOpposite.frame(cam.at, cam.objects, kmh, at, m.lane && m.lane.data && m.lane.data.lines); laneOpposite.lines(lanesSeen, kmh, at); }
            else if (laneOpposite.camAt !== null || laneOpposite.at !== null) laneOpposite.reset();
            const roadOn = roadWanted; if (roadOn) roadAlerts.choose({ cutin: config.hudCutin !== 'off', vru: config.hudVru !== 'off' });
            const roadHit = roadOn ? roadAlerts.fromHelper(laneLines.helper.last, speedKmh) : (roadAlerts.frameAt !== null && roadAlerts.reset(), null);
            // (1.3.100) the warning recording (road-log.js, QR log collection): frames kept while on, a warning's 8 s or a miss's 20 s written
            // (1.4.21) with the traffic light on too (its raw values, the ACC's bytes): QR log collection → Warning recording, Save a miss
            if ((roadOn || lightOn) && config.roadLog === 'on') { roadLog.frame(laneLines.helper.last, speedKmh, { pd: parkDistance.frame(probeLive), wx: weather.raw ? [weatherState, weather.received, weather.raw] : null, cmp: compassLive, acc: accLive && accLive.raw || null, turn: turnSignal.raw ? [turnSignal.dir, turnSignal.received, turnSignal.raw] : null, sp: (() => { const v = (probeLive && probeLive.values) || {}, h = (k) => (v[k] && typeof v[k].hex === 'string' ? v[k].hex : null), l = h('statusDistanceSideProtectionLeft'), r = h('statusDistanceSideProtectionRight'); return l || r ? [l, r] : null; })() }); if (roadHit) roadLog.warned(roadHit, roadAlerts.frameAt); } else if (roadLog.frames.length) roadLog.stop();
            // the two buttons of QR log collection: their time stamps (a change since this run started is a press)
            // (1.4.37) the sound test: Play (only standing still) and List again, each once when pressed
            { const g = [config.gongTestAt, config.gongListAt]; if (gongStamps) { if (g[0] !== gongStamps[0]) gong.play(config.gongTestId, speedKmh); if (g[1] !== gongStamps[1]) gong.list(); } gongStamps = g; }
            {const st = [config.roadLogMissAt, config.logClearAt]; if (logStamps) { if (st[0] !== logStamps[0]) roadLog.miss(); if (st[1] !== logStamps[1]) { roadLog.clear(['nav-probe.log','economy.log','ar.log','power.log','nav-capture.log','message.log','phone-check.log','report.txt']);   /* (1.5.111, the user) the AR and power-off logs too; (1.6.37, the user) nav-capture.log (and .1) left by 1.6.35-1.6.36's capture, now taken out */ } } logStamps = st;}
            const roadNow = roadOn ? roadAlerts.view(at) : null;
            // (1.4.1) the traffic light: the camera's colour and the green light alert, else a listed light ahead (grey, its distance)
            fp('lanes');
            if (lightOn) { trafficLight.fromHelper(laneLines.helper.last, at); trafficLight.tick(at, speedKmh); } else if (trafficLight.shown || trafficLight.redSince !== null) trafficLight.reset();
            guideSeen.light = guideOn ? trafficLight.view(at) : null;
            {let lv = lightHud ? trafficLight.view(at) : null; const near = lightHud && (!lv || !lv.colour) ? trafficLights.tick(at, speedKmh) : null;
             // (1.4.23) the left-turn arrow kept with a listed light's distance, and with the green light alert off
             if (near) lv = { colour: null, go: !!(lv && lv.go), left: !!(lv && lv.left), m: near.m }; if (lv && config.hudLightGo === 'off') lv = lv.colour || lv.left || typeof lv.m === 'number' ? Object.assign({}, lv, { go: false }) : null;
             lightGoNow = !!(lv && lv.go);
             lightOverlay.tick(lv && !accOver(D.lightRect(config)) ? lv : null, config, D.previewShows(pv, config.hudTrafficLight !== 'off', (p) => p === 'Light'));}
            // (1.5.106, the user: probe-3's 'overlays' 4.43 ms a frame, which one?) the overlays' part by overlay
            fp('traffic light');
            // (1.4.32) the HUD weather badge: the car's weather recognition (weather-hud.js) with the outside temperature
            { const wv = live && config.appEnabled ? weatherHud.view(at, config.hudWeather, auxNow && auxNow.outside, config.hudMsg === 'on' && config.linkWeather === 'on' ? phoneLink.current(Date.now()) : null) : null;
              weatherOverlay.tick(wv && !accOver(D.weatherRect(config)) ? wv : null, config, D.previewShows(pv, config.hudWeather !== 'off', (p) => p === 'Weather'));
              // (1.6.6) the engine warm-up badge (warm-hud.js): a new picture only when a whole degree changes
              // (1.6.7) the tyre pressure alert; in turn with the warm-up badge since 1.7.11
              // (1.6.8) the danger alerts (tyre pressure, ice / cold tyres, rest, low battery) in one place, in turn
              // (1.8.7, the user: a cut-in came elsewhere than the danger alerts) a cut-in or a pedestrian / cyclist: always here, alone and
              // at once, over what is there for its 2 s (a vehicle alert and a message under it hidden); the lane picture only when it cannot show here
              const laneShows = !!lanesNow && !config.hudLaneLinesHidden && !accOver(D.laneRect(config));
              // (1.7.11, the user) the engine warm-up in turn with them; a vehicle alert on the place: beside it, both seen
              const place = D.dangerRect(config), dangerPv = D.previewShows(pv, DANGER.anyOn(config), (p) => p === 'Danger'), free = DANGER.beside(place, alertPlace);
              // (1.8.7, the user) the newest covers what was there for 2 s: dangerNew, the names that do; the vehicle alert ('car') too
              const all = { road: roadNow, tpms: tpmsNow, ice: iceNow, warm: warmNow, rest: restNow, battery: batteryNow, dpf: dpfNow }, road = !!roadNow && !config.hudDangerHidden, news = dangerNew.tick(DANGER.Newest.names(config, all, !!alertPlace && D.overlaps(place, alertPlace), msgUnder || !!msgAvoid && D.overlaps(place, msgAvoid)), road, at);
              const carNew = !road && !!news && !news.some((k) => k !== 'car' && k !== 'msg'), ours = !road && !!news && !carNew && !news.includes('car'); dangerPlace = road || ours ? place : free || place;
              msgUnder = ours && (msgUnder || !!msgAvoid && D.overlaps(place, msgAvoid));
              const turn = DANGER.choose(config, DANGER.only(all, news), accOver(dangerPlace, 'Danger', true), carNew || !ours && !free), now2 = ours ? DANGER.only(all, news) : {};
              if ((turn.wait || ours) && dangerAt !== null) { const ms = Math.min(1000, Math.max(0, at - dangerAt)); dangerHeld += ms; DANGER.hold(ms, [[tpmsNow && !now2.tpms, tpmsAlert], [iceNow && !now2.ice, iceAlert], [warmNow && !now2.warm, warmUp], [restNow && !now2.rest, restAlert], [batteryNow && !now2.battery, batteryAlert], [dpfNow && !now2.dpf, dpfAlert]]); }   // the turn cut short goes on after; the new ones' 10 s run
              dangerAt = at; const dangerShown = dangerOverlay.tick(turn.list, config, dangerPv, at - dangerHeld, dangerPlace);
              roadUp = dangerShown && !dangerPv && DANGER.has(turn.list, 'road'); coverUp = roadUp || ours && dangerShown && !dangerPv; offNow = { danger: dangerShown && !dangerPv ? turn.list : null, road: !!(laneShows && roadNow) };
              if (dangerShown && !dangerPv && DANGER.has(turn.list, 'warm')) warmUp.seen(at);
              dangerUp = dangerShown && !dangerPv && config.hudDangerHides === 'on';
              fp('weather');
              // (1.5.53) the music line: the song now (not over the Music layout itself, which shows it)
              musicOverlay.tick(live && config.appEnabled && (config.hudMusic === 'on' || config.hudMusic === 'change') && config.hudDesign !== 'rl-music' && musicNow && !accOver(D.musicRect(config)) ? musicNow : null, config, D.previewShows(pv, config.hudMusic === 'on' || config.hudMusic === 'change', (p) => p === 'Music') ? musicSample() : null, at); }
            fp('music line');
            pdcOverlay.tick(pdcView, config, D.previewShows(pv, config.hudPdc === 'on', (p) => p === 'Pdc'));
            fp('pdc');
            // (1.4.46, the user) the lanes beside ours: the front camera's road users there, and the blind spot (amber a car, red the warning)
            const sides = sidesOn ? (() => { const m = laneLines.helper && laneLines.helper.last, cam = m && m.cam, bs = blindSpot.read(at), dir = controller.turn && controller.turn.indicator;
                const lvl = (sd) => !bs || !bs[sd] ? 0 : bs[sd] === 2 || dir === sd || dir === 'both' ? 2 : 1;
                const others = cam && Array.isArray(cam.objects) ? cam.objects.filter((o) => o && [2, 3, 4, 5, 6].indexOf(o.type) >= 0 && o.x > 2 && o.x < 40 && Math.abs(o.y) >= 1.6 && Math.abs(o.y) <= 5.5 && laneOpposite.shows(o)).slice(0, 8).map((o) => ({ x: o.x, y: o.y, type: o.type })) : [];
                return { wide: true, cut: laneOpposite.cut(), others, blind: { left: lvl('left'), right: lvl('right') } }; })() : null;
            laneOverlay.tick(lanesNow && !accOver(D.laneRect(config)) ? Object.assign({}, lanesNow, { lead: leadShown, alert: roadUp ? null : roadNow, bend: bendNow }, sidesHud && sides || {}) : null, config, D.previewShows(pv, config.hudLaneLines === 'on', (p) => p === 'LaneLines'), controller.turn, at);
            clusterLanes.tick(at, laneFaceOn && lanesSeen ? Object.assign({}, lanesSeen, { lead: leadShown, alert: roadNow }, sidesFace && sides || {}) : null, controller.turn);
            fp('lane picture');
            const doorPv = D.previewShows(pv, config.hudDoorAlert !== 'off', (p) => p === 'Door'), doorNow = live && config.appEnabled && config.hudDoorAlert !== 'off' && !underPdc([D.doorRect(config)]) && !alertOver(D.doorRect(config)) ? doors.open : null;
            doorOverlay.tick(doorPv ? DOOR.SAMPLE : doorNow, config);
            // from the next frame on, as a vehicle alert's (below)
            { const over = []; if (config.hudDoorClear === 'on' && !doorPv && doorNow && doorNow.length && !config.hudDoorHidden) over.push({ key: 'Door', r: D.doorRect(config) }); if (dangerUp) over.push({ key: 'Danger', r: dangerPlace }); controller.overAvoid = over.length ? over : null; }
            // The blind spot warning (blind-spot.js): the door mirror lamps read from the BDC while it is on and the
            // car is driven (1.6.92: on electricity too); signs beside the turn arrows (blind-spot-overlay.js).
            const blindOn = live && config.appEnabled && config.hudTurnBlindSpot === 'on';
            if (!comfortPower.seatsBusy()) blindSpot.tick(at, (blindOn || sidesOn) && driveOn);   // (1.6.24) not while Comfort moves a seat   // (1.4.46) also for the lane picture's side lanes
            blindSpotOverlay.tick(config, blindOn && !underPdc([D.blindRect(config, 'left'), D.blindRect(config, 'right')]) ? blindSpot.read(at) : null, controller.turn && controller.turn.indicator, D.previewShows(pv, config.hudTurnBlindSpot === 'on', (p) => /^Blind/.test(p) || blindOn && /^Turn/.test(p)));
            electricCheck.set(config.appEnabled && config.electricCheck === 'on' && eDrive); electricCheck.lamps(driveOn && !engineOn, blindSpot.reads, blindSpot.good);   // (1.6.93)
            driverGreeting.setHybrid(eDrive);
            driverGreeting.setOptions(config.greetHello !== 'off', config.greetBye !== 'off'); const planOn = config.greetPlan !== 'off' && config.hudMsg === 'on'; driverGreeting.setBrief(config.greetBrief !== 'off' || planOn);
            if (config.planClearAt !== planStamp) { if (planStamp !== null) phonePlan.clear(); planStamp = config.planClearAt; }   // switched off in the settings: the kept list goes
            const drivingOff = typeof speedKmh === 'number' && speedKmh >= 10; if (drivingOff) driverGreeting.moving();
            // (1.5.111, the user) the goodbye, and (1.8.1) the hello, by Comfort's carOn when it is installed (comfort-power.js), else the engine's
            comfortPower.sync(config.appEnabled && (driverGreeting.wantsPower() || neededAux.has('batteryVoltage') || collectionKey.brief || neededAux.has('gearbox') || neededAux.has('hvCharge') || hvBattery.busy || powerOn || neededAux.has('dpfSoot') || neededAux.has('dpfKm') || config.hudDpf === 'on' && D.isDiesel() || dpf.busy || blindOn || sidesOn));
            driverGreeting.power(comfortPower.known() ? comfortPower.carOn : null);
            // (1.8.1) after carOn, so a switch-on is known before its engine start
            driverGreeting.engine(controller.policy.rpm, controller.policy.rpmAt !== null && at - controller.policy.rpmAt <= 2500, undefined, gearbox.gear);
            // The driver greeting (settings per driver), once the renderer can take it: on the HUD and on the cluster.
            const targets = String(client.targets || ''), hudReady = targets.indexOf('hud:') >= 0, mapReady = targets.indexOf('map:') >= 0;
            greetingNow = driverGreeting.read(live && config.appEnabled && !!client.ready && (hudReady || mapReady));
            // (1.6.9, the user) the goodbye with the drive's summary (trip-meter.js)
            tripMeter.tick(driveOn, speedKmh, at);
            if (greetingNow && greetingNow.bye && config.greetBye === 'summary') { const trip = tripMeter.summary(); if (trip) greetingNow = Object.assign({}, greetingNow, { trip }); }
            // (1.6.43, the user) the briefing under the hello, and every other display of the app hidden meanwhile (not while driving off, nor under the layout editor's preview)
            // (1.6.73, the user) and today's schedule of the phone's calendar (phone-plan.js)
            if (greetingNow && !greetingNow.bye && planOn && greetingNow.brief) phonePlan.greeted(Date.now(), at);
            if (greetingNow && greetingNow.brief) { const b = config.greetBrief !== 'off' ? require('./briefing').of(controller.aux, config) : null, p = planOn ? phonePlan.view(Date.now()) : null; greetingNow = Object.assign({ name: greetingNow.name }, b ? { brief: b } : {}, p ? { plan: p } : {}); if (p) driverGreeting.planned(); else if (b) driverGreeting.briefed(); }
            overlayHold.hold(stockOnly || !!greetingNow && !drivingOff && !pv);
            greetingOverlay.tick(hudReady && !stockOnly ? greetingNow : null);
            clusterGreeting.tick(mapReady ? greetingNow : null);
            // (1.4.40, 1.4.41) the greetings' and the alerts' sounds, each once as it starts (the door every 5 s): the door open
            // while moving (3 km/h+), the blind spot red (as its picture: a car there and the turn signal towards it, or the
            // mirror flashing), a cut-in, a pedestrian / cyclist, over the lane line (red), the green light's Go, the lead car
            // moving off, and the headway under 0.5 s while closing in (1 km/h+; stricter than its red: 1.0 s at 5 km/h+)
            { const bs = blindOn || sidesOn ? blindSpot.read(at) : null, dir = controller.turn && controller.turn.indicator, red = (side) => !!bs && (bs[side] === 2 || bs[side] === 1 && (dir === side || dir === 'both'));
              const lv = lanesSeen && lanesSeen.levels, hw = leadNow && headwayOn && typeof leadNow.headway === 'number' && leadNow.headway < 0.5 && typeof leadNow.closing === 'number' && leadNow.closing <= -1;
              urgent = red('left') || red('right') || !!(live && hw);
              soundAlerts.tick({ hello: !!(greetingNow && !greetingNow.bye), bye: !!(greetingNow && greetingNow.bye),
                  door: live && config.appEnabled && doors.open.length > 0 && typeof speedKmh === 'number' && speedKmh >= 3,
                  blind: red('left') || red('right'), cutin: !!(roadHit && roadHit.kind === 'cutin'), vru: !!(roadHit && roadHit.kind === 'vru'),
                  lane: !!(lv && (lv.left === 'over' || lv.right === 'over')), light: live && lightGoNow, lead: !!(live && departureOn && going), headway: !!(live && hw),
                  tpms: !!tpmsNow, ice: !!iceNow, rest: !!restNow, battery: !!batteryNow, hour: live && config.appEnabled && hourNow.sound }, config, at); }
            // (1.3.99) one badge: the navigation's own camera event first, else the public list's (speed-cams.js); the speed now
            const navCam = carAlerts && carAlerts.camera, listCam = camAlert && camAlert.camera, shownAlerts = carAlerts || listCam ? Object.assign({}, carAlerts || {}, { camera: cameraOf(navCam, listCam), speed: speedKmh }) : null;
            const alertNow = alertOverlay.tick(config, D.previewShows(pv, config.hudCarAlerts !== 'off', (p) => p === 'CarAlert') ? Object.assign({ preview: true }, ALERT_SAMPLE) : underPdc([D.navRect(config, 'CarAlert')]) ? null : shownAlerts, coverUp && D.overlaps(D.navRect(config, 'CarAlert'), dangerPlace));
            // (1.6.65) a phone's message, unless something about the drive shows: a vehicle alert, a cut-in / pedestrian, the parking
            // radar, a door open while moving, the greeting.
            { const on = live && config.appEnabled && config.hudMsg === 'on' && hudReady, door = doors.open.length > 0 && typeof speedKmh === 'number' && speedKmh >= 3;
              if (msgTest === null) msgTest = config.msgTestAt; else if (config.msgTestAt !== msgTest) { msgTest = config.msgTestAt; if (on && msgTest) msgBox.add(PM.SAMPLE(), at); }
              msgBox.setText(config.hudMsgText, PM.openBox(config)); if (!on) { msgBox.clear(); msgCall.drop(); }
              // (1.6.83) rain or snow ahead and the phone's battery (phone-link.js), after a call, a message and a schedule change
              if (on && at - linkAt >= 1000) { linkAt = at; if (config.linkWeather !== 'on' && phoneLink.weather) phoneLink.clearWeather(); if (config.linkWeather === 'on') phoneLink.place(shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.position, Date.now(), !(speedKmh > 0)); phoneLink.look(Date.now(), at, { weather: config.linkWeather === 'on', battery: config.linkBattery !== 'off', falling: weatherHud.wiperRain ? 'rain' : null }); }
              // a red blind spot and closing in fast on the car ahead come first too: the opened message covers their places
              const risk = !!(roadNow || roadHit || pdcUp || msgUnder || door || urgent), place = pv && !risk && D.partsOf(pv).includes('Msg') ? PM.preview('open', config.hudMsgText, PM.openBox(config)) : null;
              const first = !!(stockOnly || risk || alertNow && alertNow.shown || greetingNow || pv || underAcc(D.msgRect(config))), call = msgCall.view(at, first), ring = call || msgCall.calls.view(at);   // a call that rings comes before a message, which waits
              const own = msgBox.view(at, first || !!call), news = on && planOn ? phonePlan.tell(at, first || !!call || !!own) : null, tip = on ? phoneLink.tell(at, !hudReady || first || !!call || !!own || !!news) : null, mv = hudReady && place || call || own || news || tip, shown = msgOverlay.tick(mv, config);
              msgAvoid = shown ? PM.coverOf(mv, config) : null;   // (1.6.84) the layout stays beside it
              // message.log: what the HUD shows of them, or why not yet (the helper writes it; no names, no text)
              { const waits = msgBox.mode || ring, why = !waits ? '' : roadHit || roadNow ? 'a cut-in or pedestrian warning' : msgUnder ? 'a new danger alert' : pdcUp ? 'the parking radar' : door ? 'a door open' : urgent ? 'a blind spot or the car ahead' : alertNow && alertNow.shown ? 'a vehicle alert' : greetingNow ? 'the greeting' : stockOnly ? 'a drive mode without the stock display' : pv ? 'the settings preview' : underAcc(D.msgRect(config)) ? 'the stock ACC' : '';
                const say = !waits && !news && !tip ? 'nothing' : !hudReady ? 'waits: the HUD layer is not ready' : first ? 'waits for ' + why : (call ? call.app + ' call' + (call.kind === 'call' ? '' : ' ' + call.kind + (call.result ? ' ' + call.result : '')) : own ? own.app + (own.kind === 'open' ? ' opened, row ' + (own.top + 1) + ' of ' + own.total : own.kind === 'line' ? ' sender' : ' reply ' + own.kind + (own.result ? ' ' + own.result : '')) : news ? 'schedule change' : tip ? 'phone ' + tip.what : 'nothing') + (shown ? ' shown' : ' not shown: no layer');
                const full = say === 'nothing' ? say : say + ', layout ' + (state.layerState || 'hidden') + (state.targetState ? ' ' + state.targetState : '');
                if (full !== msgSaid) { msgSaid = full; if (config.roadLog === 'on') shareHelper.send({ t: 'msgLog', s: full }); } }
              const keep = shown && (own || call && msgCall.keeps());   // (1.6.88) and while a call can be answered or declined with it
              if (keep && at - msgHoldAt >= 500) { msgHoldAt = at; msgHeld = true; shareHelper.send({ t: 'hold', ms: 1500 }); } else if (!keep && msgHeld) { msgHeld = false; msgHoldAt = -Infinity; shareHelper.send({ t: 'hold', ms: 0 }); } }
            // (1.7.46, the user) the turn zoom map (zoom-map.js), under every other part of the HUD
            { const on = live && config.appEnabled && config.hudZoomMap === 'on', mode = controller.policy.mode, fresh = previewPresence.fresh(), cal = fresh && Date.now() < config.zoomMapCalUntil, page = cal || fresh && Date.now() < config.zoomMapPageUntil, out = state && state.outputs && state.outputs.cluster, hideMap = live && config.appEnabled && D.mapHidden(config, mode);
              if (on || page || hideMap || zoomMap.busy) { zoomMap.tick(at, { cfg: config, hideMap, on: on || cal && live && config.appEnabled, provider: maneuverState.provider, nav: controller.navigation, cal, page, hud: hudReady && !stockOnly, preview: D.previewShows(pv, on, (p) => p === 'ZoomMap'),
                  blocked: stockOnly || !!greetingNow || accOver(D.zoomMapRect(cal ? require('./zoom-map').calCfg(config) : config), 'ZoomMap'), hideOthers: D.hidesOthers(config, mode), clusterStock: D.modeEntry(config, 'cluster', mode).out === 'stock', yielding: !!(out && out.reason === 'cluster_yield'), bcYield: !!(out && out.reason === 'bc_yield') }); zoomMap.busy = on || page || hideMap; }
              controller.mapExclusive = zoomMap.exclusive; }
            // (1.7.39, the user) other apps' pictures on the HUD hidden while one of these shows (others-off.js); not under the
            // settings' preview, nor in a drive mode on the stock display, where nothing of ours shows
            { const own = hudReady && !stockOnly && !pv; othersOff.tick(own && require('./others-off').wanted(Object.assign(offNow, { vehicle: !!(alertNow && alertNow.shown), door: !!(doorNow && doorNow.length && !config.hudDoorHidden), pdc: pdcUp, greeting: !!greetingNow }))); }
            alertPlace = alertNow && alertNow.shown && !alertNow.preview ? D.navRect(config, 'CarAlert') : null;
            controller.alertAvoid = config.hudCarAlertClear !== 'off' && alertNow && alertNow.shown && !alertNow.preview ? D.navRect(config, 'CarAlert') : null;   // (1.6.4) from the next frame on
            fp('others');
            // (1.6.98) the HUD screens kept on the phone, and the car's own to it
            { const sl = shareHelper.last, sm = config.hudMsg === 'on' && shareHelper.state === 'connected' && sl && sl.share && sl.share.msg; lyricsWay.there(sm && sm.lyrics || null, sm && shareHelper.lastAt !== null ? at - shareHelper.lastAt : Infinity); phoneScreens.tick(at, sm && sm.screens || null, sm && shareHelper.lastAt !== null ? at - shareHelper.lastAt : Infinity, derived && derived.sc && derived.sc.hud || config, !!client.smallHud, !!client.connected, (k) => ctx.settings.get(k), D.isDiesel()); }
            if (at - lastStatus >= 500) {
                lastStatus = at;
                latest = ({
                    at: new Date().toISOString(), appVersion: ctx.spec && ctx.spec.version || 'unknown', requested: !!state.requested, layerState: state.layerState || 'hidden',
                    reason: state.reason, mode: state.mode, modeRaw: state.modeRaw, modeGuess: !!state.modeGuess, rpm: state.rpm, shift: state.shift, engineStopped: !!state.engineStopped,
                    gear: state.gear, torqueNm: state.torqueNm, powerPS: state.powerPS, powerEstimated: true,
                    targetName: state.targetName, targetState: state.targetState, targetHolder: state.targetHolder, targetReason: state.targetReason,
                    guidanceRequested: !!state.guidanceRequested, guidanceDisabled: !!state.guidanceDisabled,
                    outputs: state.outputs, pictures: overlayHold.pictures ? overlayHold.pictures() : null, acc: accLive, pdc: Object.assign({ on: config.hudPdc === 'on', shown: pdcUp, hidden: !!config.hudPdcHidden, refused: pdcOverlay.refusal() }, pdcRadar.status(at)), trafficLight: Object.assign({ on: config.hudTrafficLight !== 'off' }, trafficLight.status(at), { list: trafficLights.status() }), laneLines: Object.assign({ on: config.hudLaneLines === 'on', road: Object.assign({ on: config.hudRoadAlerts !== 'off' }, roadAlerts.status()) }, laneLines.status(at)), departure: Object.assign({ on: departureOn }, departure.status(at)), navShare: Object.assign({ on: config.navShare === 'on', roadLog: Object.assign({ on: config.roadLog === 'on' }, roadLog.status()) }, shareHelper.status(), (shareHelper.last && shareHelper.last.share) || {}), plan: phonePlan.status(Date.now()), laneCheck: laneCheck.count, phoneLink: phoneLink.status(Date.now()), phoneScreens: phoneScreens.status(), electricCheck: electricCheck.on ? Object.assign(electricCheck.status(), { battery: hvPower.status(at) }, electricCheck.sub ? { state: electricCheck.sub.error ? 'error' : electricCheck.sub.available ? 'subscribed' : 'waiting', error: electricCheck.sub.error ? String(electricCheck.sub.error).slice(0, 90) : null } : {}, { blind: config.hudTurnBlindSpot === 'on' || config.hudLaneLines === 'on' && config.hudLaneSides === 'on', refused: blindSpot.refused }) : null, navCapture: config.phoneCapture === 'on' ? (shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.capture || null) : null, phoneCheck: config.phoneCheck === 'on' ? (shareHelper.state === 'connected' && shareHelper.last && shareHelper.last.phoneCheck || null) : null, position: position ? position.status(at) : null, powerLog: config.powerCheck === 'on' ? (shareHelper.state !== 'connected' ? 'no_helper' : shareHelper.last && shareHelper.last.power || (shareHelper.last && shareHelper.last.v && String(shareHelper.last.v).split('.').map(Number).reduce((a, x) => a * 1000 + (x || 0), 0) < 14013 ? 'old_helper' : null)) : null, arTurn: Object.assign({ on: config.arTurnCheck === 'on', steer: (() => { const v = auxInfo.read(at).steer, w = controller.aux && controller.aux.wheel; return typeof v === 'number' ? Math.round(v) : typeof w === 'number' ? Math.round(w) : null; })(), log: shareHelper.state !== 'connected' ? 'no_helper' : shareHelper.last && shareHelper.last.ar ? shareHelper.last.ar : shareHelper.last && shareHelper.last.v && String(shareHelper.last.v).split('.').map(Number).reduce((a, x) => a * 1000 + (x || 0), 0) < 13024 ? 'old_helper' : null }, arTurn.status(at)), headway: lead ? Object.assign({ mode: config.hudHeadway, now: corrected(lead.read(at), config.hudHeadwayCorrection) }, lead.status(at)) : { mode: config.hudHeadway, state: 'not_started' }, blindSpot: Object.assign({ on: config.hudTurnBlindSpot === 'on' }, blindSpot.status(at), blindSpot.read(at)), doors: { state: doorSub ? (doorSub.error ? 'error' : 'subscribed') : doorState, received: doors.received, open: doors.open.slice(), lids: Object.assign({}, doors.lidNames), names: doors.names.slice(0, 24) }, vehicleAlerts: Object.assign({ mode: config.hudCarAlerts, cams: config.hudCarCams, list: Object.assign({ helper: shareHelper.state === 'connected' }, speedCams.status()), overlay: alertOverlay.status(), signs: trafficSubs.map((e) => ({ field: e.field, configured: e.configured, received: e.received, live: trafficLive(e, at) })), diagnostics: traffic.diagnostics(at) }, vehicleAlerts.status(at)), gong: Object.assign(gong.status(), soundAlerts.status()), parkDistance: parkDistance.status(probeLive), music: musicNow ? { title: musicNow.title, artist: musicNow.artist, source: musicNow.source, playing: musicNow.playing } : null, lyrics: lyrics && musicOn && config.lyrics === 'on' ? lyrics.status() : null, weatherHud: Object.assign({ mode: config.hudWeather }, weatherHud.status(at)), weather: Object.assign({ state: weatherSub ? (weatherSub.error ? 'error' : weatherSub.proxy ? 'subscribed' : 'waiting') : weatherState, available: weatherSub ? weatherSub.available : null, error: weatherSub && weatherSub.error ? String(weatherSub.error.message || weatherSub.error).slice(0, 90) : weatherError }, weather.status()), turnSignal: Object.assign({ state: lightSub ? (lightSub.error ? 'error' : lightSub.proxy ? 'subscribed' : 'waiting') : lightState, available: lightSub ? lightSub.available : null, received: turnSignal.received, raw: turnSignal.raw, stalk: { n: turnSignal.stalk.n, raw: turnSignal.stalk.raw, used: !!turnSignal.stalkNow(mono()) || (turnSignal.received === 0 && turnSignal.stalk.n > 0) }, helper: turnSignal.helper ? { n: turnSignal.helper.n, hex: turnSignal.helper.hex } : null, error: lightSub && lightSub.error ? String(lightSub.error.message || lightSub.error).slice(0, 90) : null, subscribed: !!lightSub && !lightSub.error, overlay: turnOverlay.status(), drawnIn: controller.turnPainted && controller.hudShown ? 'redline-hud' : 'overlay' }, controller.turn || {}), clusterYield: Object.assign({ setting: config.clusterYieldGuidance, active: !!controller.guidanceYield }, controller.guidanceYieldDetail || {}), navigation: navigationState, maneuver: maneuverState, commonManeuver: commonManeuver, hudGuidance: hudGuidance.status(at), routeEvents: routeEvents.status(at), projectedNavigation: maneuvers.projectedStatus(at),
                    laneGuidance:lanes.status(at),ownLanes:ownLanes.status(at),hvBattery:hvBattery.status(),diesel:D.isDiesel(),dpf:dpf.status(at),warmUp:{oil:controller.aux?controller.aux.oil:null,warming:!!warmNow},tpms:{bar:controller.aux?controller.aux.tyrePressure:null,low:config.hudTpms==='on'?tpmsAlert.low.slice():[]},ice:{outside:controller.aux?controller.aux.outside:null,tyre:controller.aux?controller.aux.tyreTemp:null,showing:!!iceNow},rest:{driven:restAlert.driven(at),showing:!!restNow},battery:{charge:controller.aux&&typeof controller.aux.batteryCharge==='number'?controller.aux.batteryCharge:batteryAlert.value,checked:batteryAlert.pct},
                    // (1.4.56) the vehicle speed for the settings screen's driving lock (km/h, and how old it is)
                    driving:{kmh:carSpeed.at!==null?carSpeed.v:null,age:carSpeed.at!==null?Math.round(at-carSpeed.at):null},
                    auxiliary:{values:controller.aux,diagnostics:auxInfo.diag,setup:auxSetup,gearbox:gearboxTemp.status(at),sources:auxSubs.map(e=>({field:e.source.field,available:!!(e.sub&&e.sub.available&&!e.sub.error),wanted:!!e.wanted,pending:!!e.pending,notifyOnly:!!e.notifyOnly,received:e.received||0,lastAgeMs:e.lastAt?Math.round(at-e.lastAt):null,error:e.sub&&e.sub.error?String(e.sub.error).slice(0,120):null})),missingOptional:Object.keys(SOURCES.reduce((o,s)=>{o[s.iface]=1;return o;},{})).filter(i=>!auxSubs.some(e=>e.source.iface===i))},
                    collection:{fields:Array.from(collection.fields),metrics:Array.from(collection.aux),subscriptions:collectors.status()},
                    zoomMap: Object.assign(zoomMap.status(at), { size: config.hudZoomMapSize }),
                    navigationInputs: {fields:navigationFields.filter(field=>collection.fields.has(guidance.INTERFACE+'.'+field)),available:navigationAvailable,pending:guidancePending,reads:navigationFields.reduce((out,field)=>{if(collection.fields.has(guidance.INTERFACE+'.'+field))out[field]=navigationReadState[field];return out;},{}),
                        agesMs:navigationFields.reduce((out,field)=>{if(collection.fields.has(guidance.INTERFACE+'.'+field))out[field]=navigationSeenAt[field]===undefined?null:Math.max(0,at-navigationSeenAt[field]);return out;},{})}, nativeStatus: nativeStatus,
                    renderer: rendererInfo, rendererBackend: client.backend || null, rendererTargets: client.targets || '', smallHud: !!client.smallHud, modeFav: modeFav.now, pageFeatures: pageFeatures.on, requestedSettings: lastRaw,
                    profile: config.engineProfile, config: config,
                    errors: errors.slice(-8), source: live ? 'live-someip' : 'offline-disabled',
                    gearSignals: gearbox.samples, transitions: controller.transitions,
                    modeAgeMs: controller.policy.modeAt === null ? null : at - controller.policy.modeAt,
                    rpmAgeMs: controller.policy.rpmAt === null ? null : at - controller.policy.rpmAt,
                    uploadBytes: controller.upload.sent, skippedUploads: controller.upload.skipped,
                });
            }
            fp('status');
            if (client.changes !== changesSeen) { changesSeen = client.changes; changedAt = at; }
            steadyNow = typeof client.changes === 'number' && at - changedAt >= STEADY_AFTER_MS && !(previewPresence.fresh() && D.layoutPreview(config));   // (a client that does not count: the usual rate)
        } catch (e) { controller.hide(); reportError('worker', e.message || e); }
        // (1.5.32, the user: draw the RPM gauges right) 30 frames a second while a gauge is on its way to the car's rpm,
        // the usual rate (20) once it is there
        WM_().add('frame', wt);
        if (!stopped) { let fr = config.frameRate; try { if (boostRpm && controller.policy.rpmMoving()) fr = Math.max(fr, config.rpmFrameRate || MOVING_FPS);   /* (1.6.2, the user) 15 / 20 / 25 / 30 in Hidden settings (20 as before) */ if (steadyNow && !(boostRpm && controller.policy.rpmMoving())) fr = Math.min(fr, STEADY_FPS); if (idleNow) fr = Math.min(fr, IDLE_FPS); } catch (e) {}
            timer = setTimeout(tick, Math.max(15, 1000 / fr - (mono() - at))); armTurnEdge(); }
    }
    if (ctx.app && ctx.app.once) ctx.app.once('shutdown', stop);
    process.once('exit', stop);
    tick();
    // the status is kept in memory for the settings screen (no file is written: the app keeps no logs)
    return { controller: controller, stop: stop, status: () => latest };
}
module.exports = { start, supportedRenderer, CDS, FES, MODE_FIELD, VEHICLE_INFO };
