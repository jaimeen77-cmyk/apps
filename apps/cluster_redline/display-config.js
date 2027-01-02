'use strict';
const METRICS=['boost','torque','power','gforce','outside','oil','coolant','gearbox','batteryCharge','hvCharge','batteryVoltage','phoneCharge','dpfSoot','dpfKm','economy','avgSpeed','tripTime','clock','gear'];
// (1.7.16) only on a diesel car (dpf.js): not offered nor shown on another, kept in what is stored
const DIESEL_ONLY=['dpfSoot','dpfKm'];let DIESEL=false;function setDiesel(v){DIESEL=!!v;}function isDiesel(){return DIESEL;}
function metricsNow(){return DIESEL?METRICS:METRICS.filter(k=>!DIESEL_ONLY.includes(k));}
// The clock is a gauge-only item (it has no text-mode form).
const GAUGE_ONLY=['clock'];
// (1.7.27) items with no scale of their own: not on a layout whose gauges stand upright
const NO_SCALE=['clock','gear'];
// HUD designs: Cluster Redline's own face, or a Redline app layout (redline-hud.js).
const RPM_FRAME_RATES=[15,20,25,30],RPM_STEPS=[10,30,45,60];
const HUD_DESIGNS=['own','rl-standard','rl-digital','rl-vfd','rl-vector','rl-arc','rl-ramp','rl-dial','rl-shift','rl-logger','rl-needle','rl-rings','rl-ribbon','rl-hexagon','rl-sportdial','rl-classic','rl-luxury','rl-sporthud','rl-tyres','rl-calm','rl-vu','rl-navfocus','rl-gg','rl-compass','rl-aux','rl-guide','rl-lanes','rl-car','rl-mypic','rl-eco','rl-fuel','rl-music','rl-arnav','rl-none'];   // rl-none (1.7.13, the user): no layout, the features alone
// The HUD offers every layout but the cluster-only ones.
// (1.5.26, the user) taken out (redline-hud REMOVED): a saved one falls back to 'own'
const HUD_GONE=['rl-vfd','rl-vector','rl-luxury'],CLUSTER_GONE=HUD_GONE.concat(['rl-vu','rl-navfocus','rl-gg']);
const HUD_ONLY_DESIGNS=HUD_DESIGNS.filter(d=>!HUD_GONE.includes(d)&&d!=='rl-sportdial'&&d!=='rl-vu'&&d!=='rl-navfocus'&&d!=='rl-mypic'&&d!=='rl-guide'&&d!=='rl-lanes');
const LABELS={boost:'Boost',torque:'Torque',power:'Power*',gforce:'G-force',outside:'Outside temperature',oil:'Oil temperature',coolant:'Coolant temperature',gearbox:'Gearbox oil temperature',batteryCharge:'12 V battery charge',hvCharge:'High-voltage battery charge',batteryVoltage:'Battery voltage',phoneCharge:'Phone battery charge',dpfSoot:'DPF soot',dpfKm:'Since DPF regeneration',economy:'Average fuel economy',avgSpeed:'Average speed',tripTime:'Driving time',clock:'Clock',gear:'Gear position'};
// (1.6.89, the user) the M mark is back, shown with a button on the layout picker: one switch for each display on every design,
// <display>RlMarkHidden (off until shown). The line that was beside it stays gone: its settings are only kept for saved setups
const PARTS=['RpmGauge','Gear','Alert','AuxLeft','AuxRight','RpmValue','Mark','MarkTop','MarkBottom'];
const PART_LABELS=['RPM gauge','Gear','RPM alert','Readout 1','Readout 2','RPM number','M mark','Upper M mark','Lower M mark'];
const LEGACY_PARTS=['Aux'];
// The Redline app layouts' elements (redline-hud.js), on the HUD and the cluster. Kept in the saved settings like hudDesign,
// outside app.json, so the Store's settings templates stay valid.
const RL_PARTS=['RlPic','RlBig','RlAhead','RlBottom','RlCompass','RlHeading','RlNav','RlClock','RlSpeed','RlCar','RlCarPic','RlGear','RlMode','RlAlert','RlRpm','RlGauge','RlGMeter','RlGNow','RlTemp','RlRead','RlReadA','RlReadB','RlReadC','RlReadD','RlMark'];
const NAV_PARTS=[{key:'Direction',label:'Direction',prefix:'hudNav',scale:'navUniformScale',w:240,h:112},{key:'Text',label:'Text',prefix:'hudText',scale:'hudTextScale',w:240,h:48},{key:'Lanes',label:'Lane guidance',prefix:'hudLanes',scale:'hudLanesScale',w:240,h:72},
 // (1.6.15, the user) the distance to the destination (nav-dest.js): off until switched on in Navigation display
 {key:'Dest',label:'Distance to destination',prefix:'hudDest',scale:'hudDestScale',w:160,h:40},
];   // (1.6.117) the turn after the next one is drawn with Direction (navRect 'Then'), no part of its own
const defaults={hudTurnBlindSpot:'off',hudTurnSignals:'off',hudTurnStyle:'arrow',hudTurnColor:'green',hudTurnOffsetX:0,hudTurnOffsetY:0,hudTurnScale:100,hudTurnLeftOffsetX:0,hudTurnLeftOffsetY:0,hudTurnRightOffsetX:0,hudTurnRightOffsetY:0,hudTurnHidden:false,hudTurnLeftHidden:false,hudTurnRightHidden:false,displaySettingsRevision:4,clusterAlertStyle:'circle',navDisplayMode:'all',navColor:'blue',navUniformScale:70,hudTextOffsetX:180,hudTextOffsetY:10,hudTextScale:65,hudLanesOffsetX:210,hudLanesOffsetY:115,hudLanesScale:70,hudAuxTextOffsetY:10,clockZone:'auto',layoutPreview:'',hudDesign:'own',clusterDesign:'own'};
NAV_PARTS.forEach(p=>{defaults[p.prefix+'Hidden']=false;});
// (1.6.15) the distance to the destination left of the lanes, off by default; the reroute notice on
Object.assign(defaults,{hudDestHidden:true,hudDestOffsetX:62,hudDestOffsetY:126,hudDestScale:70,navReroute:'on',navThen:'on'});
// Navigation colours: the arrow (navColor, also the recommended lanes) and the text (navTextColor: distance, road and
// exit names). navTextColor is kept outside app.json, like the turn signal colour.
const NAV_COLORS={orange:'#ff9a1f',green:'#3ddc6a',blue:'#37c6ff',white:'#f4f7fb',lime:'#b4ff2a'};   // lime: neon (1.3.86)
const NAV_COLOR_NAMES=['orange','green','blue','white','lime'];
// Vehicle alerts (vehicle-alerts.js): the car's own speeding, school zone and speed camera alerts on the HUD.
// Moved and sized in the NAV tab's Position / size with the navigation parts, but drawn on an overlay of their
// own (alert-overlay.js), so NAV_PARTS (the navigation picture) is unchanged.
const ALERT_MODES=['off','speed','school','camera','speed+school','speed+camera','school+camera','all'];
// (1.5.14, the user: too large, and already at the smallest 50 %) its size is hudCarAlertSize, drawn on a third of the old
// base: what 50 % (hudCarAlertScale, the smallest) showed is now 150 %, and it goes down to 50 %, a third of it
// values (settings, a favourite, a driver's): their vehicle alerts size, from the old key when only that is there
// (the user) the default is 100 %: an old size left at the old default (50) is the new default, not 150 %
function alertSize(values){const n=x=>typeof x==='number'&&isFinite(x),v=values||{},s=n(v.hudCarAlertSize)?v.hudCarAlertSize:n(v.hudCarAlertScale)&&v.hudCarAlertScale!==50?v.hudCarAlertScale*3:null;
 return s===null?undefined:Math.max(50,Math.min(600,Math.round(s/5)*5));}
const ALERT_PART={key:'CarAlert',label:'Vehicle alerts',prefix:'hudCarAlert',scale:'hudCarAlertSize',w:460/3,h:50};   // (1.4.17: wider, the badge's words larger)
const NAV_LAYOUT_PARTS=NAV_PARTS.concat([ALERT_PART]);
// The door-open warning's picture (door-alert.js): placed by its own rectangle like the turn signals, in the middle
// of the HUD below the RPM face by default; moved and sized in Basic → Door-open warning → Position / size.
const DOOR_PARTS=[{key:'Door',label:'Door-open warning',prefix:'hudDoor',scale:'hudDoorScale',w:120,h:150}];
function doorRect(cfg){const s=(cfg.hudDoorScale||75)/100,w=Math.round(120*s),h=Math.round(150*s);return grown(cfg,'hudDoor',{x:Math.round((800-w)/2+(cfg.hudDoorOffsetX||0)),y:Math.round(267+(cfg.hudDoorOffsetY||0)),w,h});}
// The blind spot signs (blind-spot-overlay.js): their own place and size, not the turn arrows' (1.3.24). By default each
// sits under the default place of its side's turn arrow; moved and sized in HUD turn signals → Position / size, next to the arrows.
const BLIND_PARTS=[{key:'Blind',label:'Both blind spot signs',prefix:'hudTurnBlind',scale:'hudTurnBlindScale'},{key:'BlindLeft',label:'Left blind spot sign',prefix:'hudTurnBlindLeft',scale:'hudTurnBlindScale'},{key:'BlindRight',label:'Right blind spot sign',prefix:'hudTurnBlindRight',scale:'hudTurnBlindScale'}];
const BLIND_BASE={w:51,h:54,gap:6};
Object.assign(defaults,{hudTurnBlindOffsetX:0,hudTurnBlindOffsetY:0,hudTurnBlindLeftOffsetX:0,hudTurnBlindLeftOffsetY:0,hudTurnBlindRightOffsetX:0,hudTurnBlindRightOffsetY:0,hudTurnBlindScale:100,hudTurnBlindHidden:false,hudTurnBlindLeftHidden:false,hudTurnBlindRightHidden:false});
// The greeting at the engine start and the goodbye when it is switched off (settings per driver), each on / off (1.3.34).
Object.assign(defaults,{greetHello:'on',greetBye:'on',greetBrief:'on',greetPlan:'on',planClearAt:0,setupPageUntil:0,reportPageUntil:0,camPageUntil:0,screenPageUntil:0,hudMsg:'off',hudMsgFlip:'off',hudMsgText:100,msgPageUntil:0,msgTestAt:0,linkKakao:'on',linkSms:'on',linkTel:'on',linkWeather:'off',linkBattery:'on'});   // (1.6.65) a phone's messages (phone-message.js)
   // (1.6.43) the briefing; the phone pages for the settings and a report, open until then
// The HUD headway badge (lead-vehicle.js, headway-overlay.js, 1.3.37): off / simple (time gap + distance) / detail
// (+ closing speed); placed by its own rectangle, between the turn arrows under the RPM face by default.
const HEADWAY_PARTS=[{key:'Headway',label:'Lead-car headway',prefix:'hudHeadway',scale:'hudHeadwayScale',w:112,h:60}];
// Lane lines (lane-lines.js, 1.3.77): just above the headway badge, at its size
// (1.4.46) wider with the lanes beside ours (hudLaneSides), round the same middle
// (1.5.95, the user: the lane lines' own place and size, apart from the headway badge) its own offsets, size and width /
// height (hudLaneLines*, migrate.js sets them once from the headway's, where it was); its bottom 4 px above the
// headway's default place, so a larger size grows it upwards
const LANE_PARTS=[{key:'LaneLines',label:'Lane lines',prefix:'hudLaneLines',scale:'hudLaneLinesScale',w:200,h:84}],LANE_BOTTOM=234;
function laneRect(cfg){const s=(cfg.hudLaneLinesScale||100)/100,w=Math.round((cfg.hudLaneLines==='on'&&cfg.hudLaneSides==='on'?200:112)*s),h=Math.round(84*s),sy=(cfg.hudLaneLinesScaleY||100)/100;return grown(cfg,'hudLaneLines',{x:Math.round((800-w)/2+(cfg.hudLaneLinesOffsetX||0)),y:Math.round(LANE_BOTTOM+(cfg.hudLaneLinesOffsetY||0)-h*sy+(h*sy-h)/2),w,h});}
// (1.5.95) where the lane lines were until 1.5.94, tied to the headway badge: their offsets for the same place (migrate.js)
function laneFromHeadway(cfg){const h0=headwayRect(cfg),s=(cfg.hudHeadwayScale||100)/100,w=Math.round((cfg.hudLaneLines==='on'&&cfg.hudLaneSides==='on'?200:112)*s);return {hudLaneLinesScale:cfg.hudHeadwayScale||100,hudLaneLinesScaleX:cfg.hudHeadwayScaleX||100,hudLaneLinesScaleY:cfg.hudHeadwayScaleY||100,hudLaneLinesOffsetX:Math.round(h0.x+(h0.w-w)/2-(800-w)/2),hudLaneLinesOffsetY:Math.round(h0.y-4-LANE_BOTTOM)};}
function headwayRect(cfg){const s=(cfg.hudHeadwayScale||100)/100,w=Math.round(112*s),h=Math.round(60*s);return grown(cfg,'hudHeadway',{x:Math.round((800-w)/2+(cfg.hudHeadwayOffsetX||0)),y:Math.round(238+(cfg.hudHeadwayOffsetY||0)),w,h});}
// (1.3.105) the 0-100 screen (launch-timer.js, launch-draw.js): speed, acceleration in g with its bar, the 0-100 km/h
// time; HUD lamps → 0-100 screen, moved and sized in its Position / size. 240 x 160 at 100 %, centred above the
// lead-car headway's place by default.
// (1.4.1) the traffic light (traffic-light.js, light-draw.js): under the lead-car headway's place by default, as wide;
// on by default, with the green light alert (hudLightGo)
// (1.4.1) where the stock HUD draws the cruise control (ACC: the car ahead, the gap). While the ACC shows, a HUD lamp over it
// gives it its place. (1.6.107) measured on the user's photo of the HUD grid (2026-12-26): not the middle (x 344, y 145 before)
// but left of it, over the car's own speed: the lane x 225-325, y 257-303, the steering wheel to y 325, the set speed to x 342
// (1.7.79, the user: "a little smaller") its empty top off: y 173-328 before; what the photo shows starts at y 228
const ACC_AREA={x:228,y:198,w:112,h:130};
// (1.4.8, the user) the stock ACC's place set by the user (HUD position / size → HUD features → Stock ACC area), from the
// middle as ever (places set before 1.6.107 stay; since 1.7.79 with 25 px less at the top, the bottom where it was), ACC_AREA by default; while the ACC shows (and HUD · ACC give way is on), a HUD part over it is hidden
const ACC_PARTS=[{key:'Acc',label:'Stock ACC area',prefix:'hudAcc',scale:'hudAccScale',w:112,h:130}];
function accRect(cfg){const s=(cfg.hudAccScale||100)/100,w=Math.round(112*s),h=Math.round(130*s);return grown(cfg,'hudAcc',{x:Math.round((800-w)/2+(cfg.hudAccOffsetX||0)),y:Math.round(170+(cfg.hudAccOffsetY||0)),w,h});}
Object.assign(defaults,{hudAccOffsetX:ACC_AREA.x-344,hudAccOffsetY:ACC_AREA.y-170,hudAccScale:100});
// (1.7.71, the user: "everything that touches the ACC is hidden, only the alerts stay")
// the turn signals that touch it hidden, each side by itself: a copy of the settings, one for each. Not the blind spot signs, a warning too
const ACC_SIDES=new WeakMap();
function accSides(cfg){let v=ACC_SIDES.get(cfg);if(v)return v;const z=accRect(cfg),h={};['left','right'].forEach(s=>{const S=s==='left'?'Left':'Right';if(overlaps(turnRect(cfg,s),z))h['hudTurn'+S+'Hidden']=true;});
 v=Object.keys(h).length?Object.assign({},cfg,h):cfg;ACC_SIDES.set(cfg,v);return v;}
function overlaps(a,b){return a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;}
Object.assign(defaults,{hudYieldAcc:'on'});
const LIGHT_PARTS=[{key:'Light',label:'Traffic light',prefix:'hudLight',scale:'hudLightScale',w:112,h:66}];
function lightRect(cfg){const s=(cfg.hudLightScale||100)/100,w=Math.round(112*s),h=Math.round(66*s);return grown(cfg,'hudLight',{x:Math.round((800-w)/2+(cfg.hudLightOffsetX||0)),y:Math.round(304+(cfg.hudLightOffsetY||0)),w,h});}
Object.assign(defaults,{hudTrafficLight:'on',hudLightGo:'on',hudLightOffsetX:0,hudLightOffsetY:0,hudLightScale:100,hudLightHidden:false});
// (1.4.32) the weather badge (weather-draw.js): off by default (it needs the lead-car helper 0.11.2), 'always' or 'change';
// right of the traffic light, its bottom on the light's
const WEATHER_PARTS=[{key:'Weather',label:'Weather',prefix:'hudWeather',scale:'hudWeatherScale',w:150,h:40}];
function weatherRect(cfg){const s=(cfg.hudWeatherScale||100)/100,w=Math.round(150*s),h=Math.round(40*s);return grown(cfg,'hudWeather',{x:Math.round(468+(cfg.hudWeatherOffsetX||0)),y:Math.round(330+(cfg.hudWeatherOffsetY||0)),w,h});}
Object.assign(defaults,{hudWeather:'off',hudWeatherOffsetX:0,hudWeatherOffsetY:0,hudWeatherScale:100,hudWeatherHidden:false});
// (1.5.53, the user) the music line (music-overlay.js): the cover, the title and the artist over any layout; off by default
// (it needs the lead-car helper 0.13.23); at the bottom in the middle, 340 x 88 at 100 % (1.5.58, the user: narrower, the title on two lines; was 420 x 72)
// (1.5.62, the user: "the AR navigation's place and size adjustable; too big by default") the AR navigation layout's
// arrow (and the dong name over it): 300 x 200 at 100 % (212 x 142 since 1.6.105), at the bottom middle of the HUD (its bottom kept when scaled)
// (1.5.64, the user: "the dong name's size and place too") the dong name its own part over the arrow: 260 x 40 at 100 %
const AR_PARTS=[{key:'ArNav',label:'AR navigation',prefix:'hudArNav',scale:'hudArNavScale',w:212,h:142},{key:'ArPlace',label:'AR text (dong name)',prefix:'hudArPlace',scale:'hudArPlaceScale',w:260,h:40}];
// the dong name just over the arrow as drawn (not following the arrow's own up / down; the whole layout's followed)
function arPlaceRect(cfg){const W0=arWhole(cfg),s=(cfg.hudArPlaceScale||100)/100*W0.g,w=Math.round(260*s),h=Math.round(40*s),a=(cfg.hudArNavScale||100)/100*W0.g,top=Math.max(HUD_VIEW.y,Math.round(380-100*a-100*a*(cfg.hudArNavScaleY||100)/100+W0.oy))-4;return grown(cfg,'hudArPlace',{x:Math.round((800-w)/2+(cfg.hudArPlaceOffsetX||0)+W0.ox),y:Math.round(top-h+(cfg.hudArPlaceOffsetY||0)),w,h});}
Object.assign(defaults,{hudArPlaceOffsetX:0,hudArPlaceOffsetY:0,hudArPlaceScale:100,hudArPlaceHidden:false});
// (1.5.64, the user: "made the whole layout smaller, with the M mark too: the arrow did not change") the AR layout's
// whole-layout place and size (Position / size -> layout: hudRpmGauge, x in HUD px, y in 1/240 of the HUD) move and
// scale the arrow and the dong name as well, on top of their own
function arWhole(cfg){if(cfg.hudDesign!=='rl-arnav')return {g:1,ox:0,oy:0};const g=Math.max(0.2,Math.min(2,(cfg.hudRpmGaugeWidthScale||100)/100));return {g,ox:cfg.hudRpmGaugeOffsetX||0,oy:(cfg.hudRpmGaugeOffsetY||0)*2};}
// (1.6.105, the user: "it takes up room for nothing on every side") 212 x 142, all that any of its turns draws (ar-nav.js
// BOX), was 300 x 200: the empty rim gone, the arrow itself as large and where it was. The old box's middle is 100 over its
// bottom, this one's 15 lower (15 times the height's stretch too)
function arNavRect(cfg){const W0=arWhole(cfg),s=(cfg.hudArNavScale||100)/100*W0.g,w=Math.round(212*s),h=Math.round(142*s),mid=380-100*s+15*s*(cfg.hudArNavScaleY||100)/100;return grown(cfg,'hudArNav',{x:Math.round((800-w)/2+(cfg.hudArNavOffsetX||0)+W0.ox),y:Math.round(mid-h/2+(cfg.hudArNavOffsetY||0)+W0.oy),w,h});}
Object.assign(defaults,{hudArNavOffsetX:0,hudArNavOffsetY:0,hudArNavScale:100,hudArNavHidden:false});
const MUSIC_PARTS=[{key:'Music',label:'Music',prefix:'hudMusic',scale:'hudMusicScale',w:340,h:88}];
function musicRect(cfg){const s=(cfg.hudMusicScale||100)/100,w=Math.round(340*s),h=Math.round(88*s);return grown(cfg,'hudMusic',{x:Math.round((800-w)/2+(cfg.hudMusicOffsetX||0)),y:Math.round(384+(cfg.hudMusicOffsetY||0)),w,h});}
const MUSIC_LOOKS=['full','title','cover','big','lines','only'];
Object.assign(defaults,{hudMusic:'off',hudMusicOffsetX:0,hudMusicOffsetY:0,hudMusicScale:100,hudMusicHidden:false,musicUsbMore:'off',musicLook:'title',clusterMusicLook:'fill',musicNone:'title',clusterMusicNone:'fill',musicTint:'words',lyricsShift:0,lyricsSongAt:'',lyricsFetchAt:0,lyricsClearAt:0});   /* (1.6.12) the centre-box USB: the helper reads instances 3, 33 and 34 too */
// (1.6.6, the user) engine warm-up (warm-hud.js): off by default; the badge until the oil reaches hudWarmOil, the rev
// bar's red zone and shift lights from hudWarmRpm meanwhile (0: as always); its place under the Standard layout's readouts
// (1.7.11) the place is the danger alerts' now; these settings stay only for screens saved before
const WARM_PARTS=[{key:'Warm',label:'Engine warm-up',prefix:'hudWarm',scale:'hudWarmScale',w:230,h:74}],WARM_OILS=[70,80,90],WARM_RPMS=[0,3000,3500,4000];
function warmRect(cfg){const s=(cfg.hudWarmScale||100)/100,w=Math.round(230*s),h=Math.round(74*s);return grown(cfg,'hudWarm',{x:Math.round((800-w)/2+(cfg.hudWarmOffsetX||0)),y:Math.round(250+(cfg.hudWarmOffsetY||0)),w,h});}
// (1.6.65, the user: "size and position too?") a phone's messages (phone-message.js): the opened text, at 100 % the whole HUD
// the driver sees, and the line that says who wrote, the band that says who calls
// (1.6.84, the user, from a mock-up) calls and messages are one part, a sixth of the HUD at 100 % (MSG_W wide), at its upper
// right at first. Its place and size are the opened message's, the largest; the sender's line, the caller and the phone's news
// are as wide and start at the same top left corner. MsgCall1 / 2 (1.6.88): the caller with one or two
// lines of what the roller does. MSG_BOXES: the sizes they are drawn at at 100 %, made smaller for the HUD.
// The letters keep their size (the user): a larger message has room for more of them, the other ones only get wider
const MSG_PARTS=[{key:'Msg',label:'Calls / messages',prefix:'hudMsg',scale:'hudMsgScale',w:562,h:280}],MSG_BOXES=MSG_PARTS.concat([{key:'MsgLine',w:562,h:76},{key:'MsgCall',w:562,h:116},{key:'MsgCall1',w:562,h:180},{key:'MsgCall2',w:562,h:236}]),MSG_W=229;
function msgRect(cfg,key){const o=MSG_BOXES[0],k=MSG_W/o.w*(cfg.hudMsgScale||100)/100,all=grown(cfg,'hudMsg',{x:HUD_VIEW.x+HUD_VIEW.w-MSG_W+(cfg.hudMsgOffsetX||0),y:HUD_VIEW.y+(cfg.hudMsgOffsetY||0),w:Math.round(o.w*k),h:Math.round(o.h*k)});
 const p=MSG_BOXES.find(m=>m.key===key)||o;if(p===o)return all;
 // (a message made smaller: a name still has the room of 100 %, moved in at the HUD's right edge)
 const w=Math.max(all.w,MSG_W);return {x:Math.min(all.x,HUD_VIEW.x+HUD_VIEW.w-w),y:Math.min(all.y,HUD_VIEW.y+HUD_VIEW.h-Math.round(p.h*MSG_W/o.w)),w,h:Math.round(p.h*MSG_W/o.w)};}
MSG_PARTS.forEach(p=>{defaults[p.prefix+'OffsetX']=0;defaults[p.prefix+'OffsetY']=0;defaults[p.scale]=100;});
Object.assign(defaults,{hudWarm:'off',hudWarmOil:80,hudWarmRpm:3500,hudWarmShow:'10s',hudWarmOffsetX:0,hudWarmOffsetY:0,hudWarmScale:100,hudWarmHidden:false});
// (1.6.7, the user) tyre pressure alert (tpms-hud.js): off by default; the limit in the unit chosen (psi by default, 34
// psi), each unit's own steps; shown always while low or 10 s a drive; its place where the warm-up badge's is (that one
// gives way while both show)
const TPMS_PARTS=[{key:'Tpms',label:'Tyre pressure alert',prefix:'hudTpms',scale:'hudTpmsScale',w:270,h:96}],TPMS_UNITS=['psi','bar','kpa'];
const TPMS_LOWS={psi:[28,30,32,33,34,35,36,38],bar:[1.9,2.0,2.1,2.2,2.3,2.4,2.5,2.6],kpa:[190,200,210,220,230,240,250,260]},TPMS_LOW_DEFAULT={psi:34,bar:2.3,kpa:230};
// (1.6.8, the user) Danger alerts: the tyre pressure, the ice warning, the rest and the low battery share one place (their
// own Position / size part), taking turns every 2 s when more than one shows
const DANGER_PARTS=[{key:'Danger',label:'Danger alerts',prefix:'hudDanger',scale:'hudDangerScale',w:270,h:96}],REST_HOURS=[1.5,2,3],BATTERY_LOWS=[50,60,70,80];
function dangerRect(cfg){const s=(cfg.hudDangerScale||100)/100,w=Math.round(270*s),h=Math.round(96*s);return grown(cfg,'hudDanger',{x:Math.round((800-w)/2+(cfg.hudDangerOffsetX||0)),y:Math.round(250+(cfg.hudDangerOffsetY||0)),w,h});}
Object.assign(defaults,{hudDangerOffsetX:0,hudDangerOffsetY:-8,hudDangerScale:100,hudDangerHidden:false,hudRest:'off',hudRestHours:2,hudRestRepeat:'30m',hudBattery:'off',hudBatteryLow:60,hudDpf:'off',hudDpfShow:'always',dpfPageUntil:0});
// (1.6.119, the user) a cut-in and a pedestrian / cyclist (road-alerts.js) among the danger alerts, on by default: on the lane
// picture while it shows, else in the danger alerts' place; off, neither shows nor sounds anywhere. Until 1.6.118 one
// setting (hudRoadAlerts), only with the lane lines: switched off there, both stay off.
Object.assign(defaults,{hudCutin:'on',hudVru:'on'});
const tpmsRect=dangerRect;
/** The step of a unit nearest a limit given in another (the limit kept when the unit changes). */
function tpmsLowIn(unit,value,from){const B={psi:14.5038,bar:1,kpa:100},bar=value/(B[from]||B.psi),list=TPMS_LOWS[unit]||TPMS_LOWS.psi;return list.reduce((a,x)=>Math.abs(x/B[unit]-bar)<Math.abs(a/B[unit]-bar)?x:a,list[0]);}
// (1.6.8, the user) the ice warning (outside temperature at or under hudIceTemp) and the cold tyres (their mean under
// hudIceColdTemp) in one badge, in the middle under the RPM
const ICE_PARTS=[{key:'Ice',label:'Ice and cold tyres',prefix:'hudIce',scale:'hudIceScale',w:270,h:96}],ICE_TEMPS=[1,2,3,4,5],ICE_COLD_TEMPS=[10,15,20,25];
const iceRect=dangerRect;
Object.assign(defaults,{hudBadgeBox:'on',hudDangerBox:'same',hudCarAlertBox:'same',hudCarAlertLook:'new'});
Object.assign(defaults,{hourClock:'on'});   // (1.7.58) On the hour: the clock's colour (hour-chime.js)
Object.assign(defaults,{eveningMode:'off'});   // (1.6.29) Evening mode: off / b / rb / gb / glow (1.6.31) (evening.js)
Object.assign(defaults,{hudIce:'off',hudIceTemp:3,hudIceCold:'off',hudIceColdTemp:15,hudIceShow:'10s',hudIceOffsetX:0,hudIceOffsetY:0,hudIceScale:100,hudIceHidden:false});
Object.assign(defaults,{hudTpms:'off',hudTpmsUnit:'psi',hudTpmsLow:34,hudTpmsShow:'10s',hudTpmsOffsetX:0,hudTpmsOffsetY:0,hudTpmsScale:100,hudTpmsHidden:false});
// (1.4.45, the user) the parking radar (pdc-radar.js, pdc-draw.js): in the middle of what the windscreen shows (HUD_VIEW,
// its centre 400, 240) by default, 240 x 264 at 100 %; off by default, as the other new HUD features. While it shows, the HUD parts under it are hidden.
const PDC_PARTS=[{key:'Pdc',label:'Parking radar',prefix:'hudPdc',scale:'hudPdcScale',w:240,h:264}];
function pdcRect(cfg){const s=(cfg.hudPdcScale||100)/100,w=Math.round(240*s),h=Math.round(264*s);return grown(cfg,'hudPdc',{x:Math.round(400-w/2+(cfg.hudPdcOffsetX||0)),y:Math.round(240-h/2+(cfg.hudPdcOffsetY||0)),w,h});}
// (1.7.46, the user) the turn zoom map (zoom-map.js): the phone's map cut out and enlarged before a turn, right at the bottom of
// what the windscreen shows; one of two sizes (moved, not resized), under every other part of the HUD. Off by default.
// zoomMap...: this car's own (the phone's navigation app, where the car stands in its map), not the HUD's look.
const ZOOM_NAVS=['atlan','kakao','tmap','naver','other'],ZOOM_MAP_PARTS=[{key:'ZoomMap',label:'Turn zoom map',prefix:'hudZoomMap',fixed:true,w:168,h:162}],ZOOM_MAP_SIZES={mini:[134,130],small:[168,162],big:[202,194]};   // (1.7.47, the user) small, normal (the first; its value stays 'small', as 1.7.46 saved it), large: 20 % less / more
function zoomMapRect(cfg){const [w,h]=ZOOM_MAP_SIZES[cfg.hudZoomMapSize]||ZOOM_MAP_SIZES.small,r=onHud({x:HUD_VIEW.x+HUD_VIEW.w-10-w+(cfg.hudZoomMapOffsetX||0),y:HUD_VIEW.y+HUD_VIEW.h-10-h+(cfg.hudZoomMapOffsetY||0),w,h}),e=(v,n,lo,hi)=>{const u=Math.ceil(v/2)*2;return u+n>hi&&u-2>=lo?u-2:u;};return {x:e(r.x,w,HUD_VIEW.x,HUD_VIEW.x+HUD_VIEW.w),y:e(r.y,h,HUD_VIEW.y,HUD_VIEW.y+HUD_VIEW.h),w,h};}   // even: the renderer's video asks for it
Object.assign(defaults,{hudZoomMap:'off',hudZoomMapSize:'small',hudZoomMapAt:300,hudZoomMapNear:'on',hudZoomMapOffsetX:0,hudZoomMapOffsetY:0,hudZoomMapHidden:false,zoomMapNavA:'atlan',zoomMapNavC:'atlan',zoomMapLink:'A',zoomMapCal:'{}',zoomMapRate:30,zoomMapPageUntil:0,zoomMapCalUntil:0,zoomMapCalSize:'',zoomMapTestNear:'off'});
Object.assign(defaults,{hudPdc:'off',hudPdcOffsetX:0,hudPdcOffsetY:0,hudPdcScale:100,hudPdcHidden:false});
const LAUNCH_PARTS=[{key:'Launch',label:'0-100 screen',prefix:'hudLaunch',scale:'hudLaunchScale',w:240,h:160}];
function launchRect(cfg){const s=(cfg.hudLaunchScale||100)/100,w=Math.round(240*s),h=Math.round(160*s);return grown(cfg,'hudLaunch',{x:Math.round((800-w)/2+(cfg.hudLaunchOffsetX||0)),y:Math.round(100+(cfg.hudLaunchOffsetY||0)),w,h});}
Object.assign(defaults,{hudLaunch:'off',hudLaunchOffsetX:0,hudLaunchOffsetY:0,hudLaunchScale:100,hudLaunchHidden:false,launchBest:0,launchRuns:'[]'});
Object.assign(defaults,{hudHeadway:'off',hudHeadwayCorrection:-2,hudHeadwayOffsetX:0,hudHeadwayOffsetY:0,hudHeadwayScale:100,hudHeadwayHidden:false,hudHeadwayDepart:'quick',hudHeadwayGapUnit:'auto'});
Object.assign(defaults,{hudLaneLinesOffsetX:0,hudLaneLinesOffsetY:0,hudLaneLinesScale:100,hudLaneLinesHidden:false});
// Following the BC button (bc-follow.js, 1.3.40): on / off, the head unit's list (ID7 / ID8), each page's setup (JSON),
// where the next drive starts (the page reached last / the first page); bcIndex: the page in step now; bcCluster: what
// it asks of the cluster ('redline' shows it in every mode, 'yield' steps it aside for Waze / the stock map, '' leaves
// the drive mode rules); bcClusterMap: the page's own choice of the map (on / off, '' none). bcIndex, bcCluster and bcClusterMap are the car's state, not a favourite's or a driver's.
Object.assign(defaults,{hudModeSetup:'',clusterModeSetup:'',bcFollow:'off',bcHmi:'ID7',bcPages:'',bcHudPages:'',bcStart:'last',bcIndex:0,bcCluster:'',bcClusterMap:'',bcCommon:''});
// HUD navigation: the turn after the next one under the arrow when it follows close behind (1.3.35)
Object.assign(defaults,{myPicIds:'',hudNavThen:'off',hudThenOffsetX:0,hudThenOffsetY:0,hudThenScale:70,navProbeLog:'off',positionCheck:'off',probeLog:'off',arTurnCheck:'off',powerCheck:'off',phoneCapture:'off',navLog:'off',phoneCheck:'off',electricCheck:'off',economyCheck:'off',wiperCheck:'off',calmTone:'cool',hudLaneLines:'off',hudLaneModes:'sport,comfort,eco,adaptive',hudLaneLook:'basic',hudLaneSurface:'dark',hudLaneSides:'off',hudLaneSensitivity:'5',navShare:'off',navProbeReset95:false});
Object.assign(defaults,{hudDoorOffsetX:0,hudDoorOffsetY:0,hudDoorScale:75,hudDoorHidden:false});
// (1.5.25) the looks the user asked for, each off by default (today's look): Glow arrows, the parking radar's nearest
// glow, the weather as text only (its temperature larger), the white-frame traffic light, the blind spot white, the
// headway's usual colour white, the lane picture's white cars
Object.assign(defaults,{hudPdcGlow:'off',hudWeatherStyle:'box',hudWeatherTemp:'same',hudLightStyle:'black',hudTurnBlindColor:'blue',hudTurnBlindLook:'new',hudHeadwayColor:'blue',hudHeadwayLook:'new',hudLaneCars:'grey',hudLaneArrows:'on',hudLaneClosing:'on',clusterLaneLook:'plus',clusterLaneSides:'on',clusterLaneSidesOwn:''});
Object.assign(defaults,{navArrowStyle:'icon',navSteps:'on',navNear:'on',hudDoorAlert:'on',navTextColor:'white',hudCarAlerts:'all',hudCarAlertClear:'on',hudPdcClear:'on',hudDoorClear:'off',hudDangerClear:'off',hudDangerHides:'on',hudCarCams:'db',hudCarAlertOffsetX:-198,hudCarAlertOffsetY:11,hudCarAlertSize:100,hudCarAlertHidden:false});
['hud','cluster'].forEach(d=>{
 defaults[d+'AuxConfig']=JSON.stringify({mode:'gauges',items:['boost','torque']});
 PARTS.concat(LEGACY_PARTS).forEach(p=>{defaults[d+p+'OffsetX']=0;defaults[d+p+'OffsetY']=d==='cluster'&&/^Aux(Left|Right)$/.test(p)?50:0;defaults[d+p+'WidthScale']=100;defaults[d+p+'HeightScale']=100;defaults[d+p+'Hidden']=false;});
 ['Mark','MarkTop','MarkBottom'].forEach(p=>{defaults[d+p+'Hidden']=false;defaults[d+p+'LineHidden']=false;});
});
['hud','cluster'].forEach(d=>RL_PARTS.forEach(p=>{defaults[d+p+'OffsetX']=0;defaults[d+p+'OffsetY']=0;defaults[d+p+'WidthScale']=100;defaults[d+p+'HeightScale']=100;defaults[d+p+'Hidden']=p==='RlMark';}));
// The displays showing the Car layout's car picture (car-meter.js) or My picture's GIFs (my-picture.js) now.
function carMeterFaces(cfg){return ['cluster','hud'].filter(d=>cfg[d+'Design']==='rl-car'&&!cfg[d+'RlCarPicHidden']&&!cfg[d+'RpmGaugeHidden']);}
// (1.6.84) the default design's text readouts, three or four: two on a side, each with its own move, size and hide (RlReadA..D)
// on top of its side's (AuxLeft / AuxRight), which are what a setup from before was placed with. Up to two: the sides themselves.
function ownReads(cfg,d){if(cfg[d+'Design']&&cfg[d+'Design']!=='own')return [];const a=auxConfig(cfg[d+'AuxConfig']);return a.mode==='values'&&a.items.length>2?a.items.map((x,i)=>'RlRead'+'ABCD'[i]):[];}
const sideOf=key=>/^RlRead[AB]$/.test(key)?'AuxLeft':'AuxRight';
/** Whether a layout part is hidden, by itself or (the default design's text readouts) with its side. */
function partHidden(cfg,d,key){const sw=calmSwitch(cfg,d,key);return sw?cfg[sw]!==false:!!cfg[d+key+'Hidden']||/^RlRead[A-D]$/.test(key)&&ownReads(cfg,d).includes(key)&&!!cfg[d+sideOf(key)+'Hidden']||/^RlRead[A-D]$/.test(key)&&!!cfg[d+'RlReadHidden']&&!!cfg[d+'Design']&&cfg[d+'Design']!=='own'&&require('./redline-hud').members(cfg,d).some(m=>m.key===key);}
/** The settings a default design's text readout is drawn with: its own on its side's. b: its box, B: its side's. */
function readPlace(cfg,d,key,b,B){const s=d+sideOf(key),r=d+key,n=(k,v)=>cfg[k]||v,sx=n(s+'WidthScale',100)/100,sy=n(s+'HeightScale',100)/100;
 return {[r+'OffsetX']:n(s+'OffsetX',0)+n(r+'OffsetX',0)+(b.x+b.w/2-B.x-B.w/2)*(sx-1),[r+'OffsetY']:n(s+'OffsetY',0)+n(r+'OffsetY',0)+(b.y+b.h/2-B.y-B.h/2)*(sy-1),
  [r+'WidthScale']:n(r+'WidthScale',100)*sx,[r+'HeightScale']:n(r+'HeightScale',100)*sy,[r+'Hidden']:partHidden(cfg,d,key)};}
// (1.6.105) the layout picker's switches: a display's own, whatever its layout; undefined is off. The nixie digits: the HUD only
// (1.7.80, the user) the HUD's Calm clock: our speed and its rpm bar, off until switched on (the car's own speed is on the HUD already),
// each a switch of its own, so that the same parts of another layout are not touched
const CALM={RlSpeed:'hudRlCalmSpeedHidden',RlGauge:'hudRlCalmGaugeHidden'},CALM_KEYS=Object.keys(CALM).map(k=>CALM[k]);
// (1.7.90, the user: some like the earlier drawings better) ...RlOldHidden false: the layouts of 1.7.57 and later drawn as they were before
const SWITCHES={hud:['hudRlMarkHidden','hudRlNixieHidden','hudRlOldHidden'].concat(CALM_KEYS),cluster:['clusterRlMarkHidden','clusterRlOldHidden']};
// those that a page or a mode's screen saved before they were there has off, not as the common screen has them
const OFF_KEYS=CALM_KEYS.concat('hudRlOldHidden','clusterRlOldHidden');
defaults.hudRlNixieHidden=defaults.hudRlOldHidden=defaults.clusterRlOldHidden=true;CALM_KEYS.forEach(k=>{defaults[k]=true;});
/** The switch a layout's part goes by instead of its Hidden, or null. */
function calmSwitch(cfg,d,key){return d==='hud'&&cfg.hudDesign==='rl-calm'&&Object.prototype.hasOwnProperty.call(CALM,key)?CALM[key]:null;}
/** What has to be laid over the settings for a part to be drawn though it is off (while it is placed). */
function partShown(cfg,d,key){const sw=calmSwitch(cfg,d,key);return Object.assign({[d+key+'Hidden']:false},sw?{[sw]:false}:null);}
/** Whether a display's layouts are drawn as before 1.7.57 (the layout picker's button). */
function oldOn(cfg,d){return cfg[d+'RlOldHidden']===false;}
function nixieOn(cfg){return cfg.hudRlNixieHidden===false;}
/** Whether the M mark is shown on a display (the layout picker's button); not on the cluster's album cover. */
function markOn(cfg,d){return cfg[d+'RlMarkHidden']===false&&cfg[d+'Design']!=='rl-none'&&!(d==='cluster'&&(cfg.clusterDesign==='rl-music'||cfg.clusterDesign==='rl-lanes'));}
function partsFor(display,cfg){
 // A Redline app layout: the RPM gauge part moves and sizes it whole, then each of its elements on its own.
 if(cfg[display+'Design']&&cfg[display+'Design']!=='own'){const RL=require('./redline-hud');const order=['RlPic','RlBig','RlAhead','RlBottom','RlCompass','RlHeading','RlNav','RlClock','RlSpeed','RlCar','RlCarPic','RlGear','RlMode','RlAlert','RlRpm','RlGauge','RlGMeter','RlGNow','RlTemp','RlRead','RlReadA','RlReadB','RlReadC','RlReadD','RlMark'];return [{key:'RpmGauge',label:'Whole layout',uniform:true}].concat(RL.parts(cfg,display).slice().sort((x,y)=>order.indexOf(x.key)-order.indexOf(y.key)).map(e=>({key:e.key,label:RL.labelOf(cfg,display,e)})));}
 // (1.6.84, the user: one to four readouts as text) as many parts as readouts chosen
 const a=auxConfig(cfg[display+'AuxConfig']),reads=ownReads(cfg,display),aux=reads.length?reads:a.mode!=='off'&&a.items.length<2?['AuxLeft']:['AuxLeft','AuxRight'];
 const keys=['RpmGauge','Gear'].concat(display==='hud'&&cfg.hudAlertStyle==='circle'?[]:['Alert'],aux,['RpmValue'],markOn(cfg,display)?display==='hud'?['Mark']:['MarkTop','MarkBottom']:[]);
 return keys.map(key=>({key,label:/^RlRead/.test(key)?'Readout '+('ABCD'.indexOf(key[6])+1):display==='hud'&&key==='Gear'&&cfg.hudAlertStyle==='circle'?'Gear + circle alert':PART_LABELS[PARTS.indexOf(key)]}));
}
// (1.5.31, probe-14: 1 % of the CPU) a text read once (a copy given each time: callers may change it)
const AUX_MEMO=new Map();
/** What shows on this car: without the diesel's items on another. all: as stored. */
function auxConfig(value,all){const a=auxConfigAll(value);if(all||DIESEL||!a.items.some(k=>DIESEL_ONLY.includes(k)))return a;const items=a.items.filter(k=>!DIESEL_ONLY.includes(k));return items.length?{mode:a.mode,items}:{mode:'off',items:['boost','torque']};}
function auxConfigAll(value){
 if(typeof value==='string'){let m=AUX_MEMO.get(value);if(!m){m=auxConfigOf(value);if(AUX_MEMO.size>32)AUX_MEMO.clear();AUX_MEMO.set(value,m);}return {mode:m.mode,items:m.items.slice()};}
 return auxConfigOf(value);
}
function auxConfigOf(value){
 let v=value;try{if(typeof v==='string')v=JSON.parse(v);}catch(e){v=null;}
 if(!v||!['gauges','values','off'].includes(v.mode)||!Array.isArray(v.items))return {mode:'gauges',items:['boost','torque']};
 const items=v.items.filter((x,i,a)=>METRICS.includes(x)&&a.indexOf(x)===i&&(v.mode==='gauges'||!GAUGE_ONLY.includes(x))).slice(0,v.mode==='gauges'?2:4);
 return {mode:v.mode,items:items.length?items:['boost','torque']};
}
// (1.6.79, a G29 Z4's owner) the largest size of a part, %: on the smaller HUD (small-hud.js) everything is drawn at 0.475, so its
// parts may be set up to 400 there, 200 on every other HUD and on the cluster. What is stored is kept; a car with the usual
// HUD that gets such a setup shows it at 200.
let SMALL_HUD=false;function setSmallHud(v){SMALL_HUD=!!v;Object.assign(HUD_VIEW,SMALL_HUD?VIEW_SMALL:VIEW_USUAL);}function isSmallHud(){return SMALL_HUD;}
function sizeMax(d){return d==='hud'&&SMALL_HUD?400:200;}
const HEADWAY_LOOKS=['new','old','flat','basic','plus','8bit'];   // (1.8.9) the headway's cars, in the order the user chose
function normalize(raw,out){
 Object.keys(defaults).forEach(k=>{out[k]=defaults[k];});out.displaySettingsRevision=4;
 out.clusterAlertStyle=['circle','bar'].includes(raw.clusterAlertStyle)?raw.clusterAlertStyle:'circle';
 out.navDisplayMode=['all','excludeSport','stock'].includes(raw.navDisplayMode)?raw.navDisplayMode:'all';out.navColor=raw.navColor==='gray'?'white':NAV_COLOR_NAMES.includes(raw.navColor)?raw.navColor:'blue';out.navTextColor=NAV_COLOR_NAMES.includes(raw.navTextColor)?raw.navTextColor:'white';out.navArrowStyle=raw.navArrowStyle==='drawn'||raw.navArrowStyle==='glow'?raw.navArrowStyle:'icon';out.navSteps=raw.navSteps==='off'?'off':'on';out.navNear=raw.navNear==='off'?'off':'on';out.hudPdcGlow=raw.hudPdcGlow==='on'?'on':'off';out.hudWeatherStyle=raw.hudWeatherStyle==='text'?'text':'box';out.hudWeatherTemp=raw.hudWeatherTemp==='big'?'big':'same';out.hudLightStyle=raw.hudLightStyle==='white'?'white':'black';out.hudTurnBlindColor=raw.hudTurnBlindColor==='white'?'white':'blue';out.hudTurnBlindLook=raw.hudTurnBlindLook==='old'?'old':'new';out.hudHeadwayColor=raw.hudHeadwayColor==='white'?'white':'blue';out.hudHeadwayLook=HEADWAY_LOOKS.includes(raw.hudHeadwayLook)?raw.hudHeadwayLook:'new';out.hudLaneCars=raw.hudLaneCars==='white'?'white':'grey';out.hudLaneArrows=raw.hudLaneArrows==='off'?'off':'on';out.hudLaneClosing=raw.hudLaneClosing==='off'?'off':'on';
 ['hud','cluster'].forEach(d=>{
  let value=raw[d+'AuxConfig'];if(value===undefined&&d==='hud'&&raw.hudAuxDisplay!==undefined)value={mode:raw.hudAuxDisplay,items:['torque','power']};out[d+'AuxConfig']=JSON.stringify(auxConfig(value,true));
  PARTS.concat(LEGACY_PARTS).forEach(p=>{
   out[d+p+'Hidden']=raw[d+p+'Hidden']===true;
   ['OffsetX','OffsetY','WidthScale','HeightScale'].forEach(s=>{const k=d+p+s,v=raw[k];if(typeof v==='number'&&isFinite(v))out[k]=/Offset/.test(s)?Math.max(-1000,Math.min(1000,Math.round(v))):Math.max(20,Math.min(sizeMax(d),Math.round(v/5)*5));});
   const w=d+p+'WidthScale',h=d+p+'HeightScale';out[h]=Math.max(Math.ceil(out[w]/1.3/5)*5,Math.min(Math.floor(out[w]*1.3/5)*5,out[h]));
  });
  // the default design's mark follows the one switch: what a setup from before 1.6.84 holds in its own Hidden is not read
  ['Mark','MarkTop','MarkBottom'].forEach(p=>{out[d+p+'Hidden']=raw[d+'RlMarkHidden']!==false;out[d+p+'LineHidden']=raw[d+p+'LineHidden']===true;});
 });
 ['hudRlNixieHidden','hudRlOldHidden','clusterRlOldHidden'].forEach(k=>{out[k]=raw[k]!==false;});CALM_KEYS.forEach(k=>{out[k]=raw[k]!==false;});
 // Redline layout elements size uniformly (text can't stretch): height follows width.
 ['hud','cluster'].forEach(d=>RL_PARTS.forEach(p=>{const k=d+p;out[k+'Hidden']=p==='RlMark'?raw[k+'Hidden']!==false:raw[k+'Hidden']===true;['OffsetX','OffsetY'].forEach(s=>{const v=raw[k+s];if(typeof v==='number'&&isFinite(v))out[k+s]=Math.max(-1000,Math.min(1000,Math.round(v)));});const v=raw[k+'WidthScale'];if(typeof v==='number'&&isFinite(v))out[k+'WidthScale']=Math.max(20,Math.min(sizeMax(d),Math.round(v/5)*5));
  // (1.4.13, the user: width and height on the HUD as on the cluster) an element's height its own; until set, its width
  const hv=raw[k+'HeightScale'];out[k+'HeightScale']=typeof hv==='number'&&isFinite(hv)?Math.max(20,Math.min(sizeMax(d),Math.round(hv/5)*5)):out[k+'WidthScale'];}));
 // (1.4.15) the HUD features' width / height stretch
 STRETCH.forEach(p=>['ScaleX','ScaleY'].forEach(x=>{const v=raw[p+x];out[p+x]=typeof v==='number'&&isFinite(v)?Math.max(STRETCH_LO,Math.min(STRETCH_HI,Math.round(v/5)*5)):100;}));
 ['hudText','hudLanes','hudThen','hudDest'].forEach(prefix=>['OffsetX','OffsetY','Scale'].forEach(s=>{const k=prefix+s,v=raw[k];if(typeof v==='number'&&isFinite(v))out[k]=s==='Scale'?Math.max(20,Math.min(sizeMax('hud'),Math.round(v/5)*5)):Math.max(-1000,Math.min(1000,Math.round(v)));}));
 NAV_PARTS.forEach(p=>{out[p.prefix+'Hidden']=p.key==='Dest'?raw[p.prefix+'Hidden']!==false:raw[p.prefix+'Hidden']===true;});
 out.navReroute=raw.navReroute==='off'?'off':'on';out.navThen=raw.navThen==='off'?'off':'on';
 // (1.6.65) the pages opened for a while and the test message: the line at the top had put these back to 0 (policy.js reads
 // them before this), so the settings-to-a-phone and problem-report pages never opened either
 MSG_PARTS.forEach(p=>{['OffsetX','OffsetY'].forEach(x=>{const v=raw[p.prefix+x];if(typeof v==='number'&&isFinite(v))out[p.prefix+x]=Math.max(-1000,Math.min(1000,Math.round(v)));});const s=raw[p.scale];if(typeof s==='number'&&isFinite(s))out[p.scale]=Math.max(50,Math.min(sizeMax('hud'),Math.round(s/5)*5));});
 // (1.6.83) what the phone may show (phone-link.js); the weather only once chosen: the car's place, rounded, then goes to a weather service
 ['linkKakao','linkSms','linkTel','linkBattery'].forEach(k=>{out[k]=raw[k]==='off'?'off':'on';});out.linkWeather=raw.linkWeather==='on'?'on':'off';
 // (1.7.46) the turn zoom map
 ['OffsetX','OffsetY'].forEach(x=>{const v=raw['hudZoomMap'+x];if(typeof v==='number'&&isFinite(v))out['hudZoomMap'+x]=Math.max(-1000,Math.min(1000,Math.round(v)));});
 out.hudZoomMap=raw.hudZoomMap==='on'?'on':'off';out.hudZoomMapSize=ZOOM_MAP_SIZES[raw.hudZoomMapSize]?raw.hudZoomMapSize:'small';out.hudZoomMapAt=[500,1000].includes(Number(raw.hudZoomMapAt))?Number(raw.hudZoomMapAt):300;out.hudZoomMapNear=raw.hudZoomMapNear==='off'?'off':'on';out.hudZoomMapHidden=raw.hudZoomMapHidden===true;
 out.zoomMapNavA=ZOOM_NAVS.includes(raw.zoomMapNavA)?raw.zoomMapNavA:'atlan';out.zoomMapNavC=ZOOM_NAVS.includes(raw.zoomMapNavC)?raw.zoomMapNavC:'atlan';out.zoomMapLink=raw.zoomMapLink==='C'?'C':'A';out.zoomMapCal=typeof raw.zoomMapCal==='string'&&raw.zoomMapCal.length<4000?raw.zoomMapCal:'{}';out.zoomMapRate=Number(raw.zoomMapRate)===15?15:30;out.zoomMapCalSize=ZOOM_MAP_SIZES[raw.zoomMapCalSize]?raw.zoomMapCalSize:'';out.zoomMapTestNear=raw.zoomMapTestNear==='on'?'on':'off';['zoomMapPageUntil','zoomMapCalUntil'].forEach(k=>{if(typeof raw[k]==='number'&&isFinite(raw[k]))out[k]=raw[k];});
 ['camPageUntil','screenPageUntil','setupPageUntil','reportPageUntil','msgPageUntil','dpfPageUntil','msgTestAt','planClearAt'].forEach(k=>{if(typeof raw[k]==='number'&&isFinite(raw[k]))out[k]=raw[k];});
 if(typeof raw.hudAuxTextOffsetY==='number'&&isFinite(raw.hudAuxTextOffsetY))out.hudAuxTextOffsetY=Math.max(-1000,Math.min(1000,raw.hudAuxTextOffsetY));
 if(raw.navUniformScale!==undefined||raw.displaySettingsRevision>=2){const n=typeof raw.navUniformScale==='number'&&isFinite(raw.navUniformScale)?raw.navUniformScale:out.hudNavWidthScale;out.hudNavWidthScale=out.hudNavHeightScale=Math.max(20,Math.min(sizeMax('hud'),n));}
 out.navUniformScale=out.hudNavWidthScale;
 // Clock: Korean time (UTC+9) unless chosen otherwise in the Korean version (the head unit's own clock is
 // usually UTC); the English version keeps the head unit's time.
 out.hourClock=raw.hourClock==='off'?'off':'on';
 // (1.8.6, a cafe report) 'auto', the default, is nobody's choice: the reset, a favourite or a settings file wrote it and the
 // Korean clock went to UTC. It means the edition's own; the head unit's time chosen by hand is 'unit'.
 out.clockZone=['unit','utc9'].includes(raw.clockZone)?raw.clockZone:require('./strings').language()==='ko'?'utc9':'unit';
 // (1.4.54) the Korean edition has no Animation on the HUD (Korea's rule against video while driving): a saved one falls back
 out.hudAnimation=raw.hudAnimation==='on'?'on':'off';out.clusterMenu=raw.clusterMenu==='on'?'on':'off';out.driveLock=raw.driveLock==='off'?'off':'on';out.rpmFrameRate=RPM_FRAME_RATES.includes(Number(raw.rpmFrameRate))?Number(raw.rpmFrameRate):20;out.rpmStep=RPM_STEPS.includes(Number(raw.rpmStep))?Number(raw.rpmStep):30;   /* (1.6.3) the rpm drawn moves on by this much */   // (1.6.2, the user) the rpm gauge's frames while the rpm moves, in Hidden settings
 // (1.5.0) unless Hidden settings -> HUD Animation layout is on
 out.hudDesign=HUD_ONLY_DESIGNS.includes(raw.hudDesign)&&!(raw.hudDesign==='rl-car'&&out.hudAnimation!=='on')?raw.hudDesign:'own';
 // My design (1.3.50-1.3.54) is part of the Animation (Car) layout since 1.3.55: its GIFs show there on the cluster
 out.clusterDesign=raw.clusterDesign==='rl-mypic'?'rl-car':HUD_DESIGNS.includes(raw.clusterDesign)&&raw.clusterDesign!=='rl-sporthud'&&raw.clusterDesign!=='rl-eco'&&raw.clusterDesign!=='rl-fuel'&&raw.clusterDesign!=='rl-arnav'&&raw.clusterDesign!=='rl-none'&&!CLUSTER_GONE.includes(raw.clusterDesign)?raw.clusterDesign:'own';
 // (1.5.10) the cluster's Animation too only with Hidden settings -> Animation layout on (Korean edition; a BC page or a
 // drive mode's screen set to it shows the own design meanwhile)
 if(out.clusterDesign==='rl-car'&&out.hudAnimation!=='on')out.clusterDesign='own';
 out.hudTurnBlindSpot=raw.hudTurnBlindSpot==='on'?'on':'off';out.hudTurnSignals=raw.hudTurnSignals==='on'?'on':'off';out.hudTurnStyle=TURN_STYLES.includes(raw.hudTurnStyle)?raw.hudTurnStyle:'arrow';out.hudTurnColor=Object.prototype.hasOwnProperty.call(TURN_COLORS,raw.hudTurnColor)?raw.hudTurnColor:'green';
 TURN_PARTS.forEach(p=>{['OffsetX','OffsetY'].forEach(s=>{const v=raw[p.prefix+s];if(typeof v==='number'&&isFinite(v))out[p.prefix+s]=Math.max(-1000,Math.min(1000,Math.round(v)));});out[p.prefix+'Hidden']=raw[p.prefix+'Hidden']===true;});
 if(typeof raw.hudTurnScale==='number'&&isFinite(raw.hudTurnScale))out.hudTurnScale=Math.max(20,Math.min(Math.max(300,sizeMax('hud')),Math.round(raw.hudTurnScale/5)*5));
 out.hudModeSetup=typeof raw.hudModeSetup==='string'?raw.hudModeSetup:'';out.clusterModeSetup=typeof raw.clusterModeSetup==='string'?raw.clusterModeSetup:'';out.bcFollow=raw.bcFollow==='on'?'on':'off';out.bcHmi=raw.bcHmi==='ID8'?'ID8':'ID7';out.bcCommon=typeof raw.bcCommon==='string'?raw.bcCommon:'';out.bcPages=typeof raw.bcPages==='string'?raw.bcPages:'';out.bcHudPages=typeof raw.bcHudPages==='string'?raw.bcHudPages:'';out.bcStart=raw.bcStart==='first'?'first':'last';
 out.bcIndex=Number.isInteger(raw.bcIndex)&&raw.bcIndex>=0&&raw.bcIndex<20?raw.bcIndex:0;out.bcCluster=raw.bcCluster==='redline'||raw.bcCluster==='yield'?raw.bcCluster:'';out.bcClusterMap=raw.bcClusterMap==='on'||raw.bcClusterMap==='off'?raw.bcClusterMap:'';
 out.hudNavThen='off';out.navProbeLog=raw.navProbeLog==='on'?'on':'off';out.positionCheck='off';out.arTurnCheck=raw.arTurnCheck==='on'?'on':'off';out.powerCheck='off';   /* (1.5.111) the power-off check's row gone: off */ out.navLog='off';out.phoneCapture='off';   /* (1.7.70, the user) the navigation log's row gone again: off, also where it was on */ out.phoneCheck='off';   /* (1.6.95, the user) its row gone, what it was for is answered: off, also where it was on */ out.electricCheck=raw.electricCheck==='on'?'on':'off';   /* (1.6.66) */ /* (1.6.35, helper 0.14.23) the navigation / phone projection / display capture */ out.probeLog=raw.probeLog==='on'?'on':'off';   /* (1.5.69, the user) only the probe log and the warnings' recording are collected; (1.5.90, the user) the AR navigation log again */out.economyCheck='off';out.wiperCheck='off';   // (1.5.47) the value checks taken off
out.calmTone=raw.calmTone==='warm'?'warm':'cool';out.hudLaneLines=raw.hudLaneLines==='on'?'on':'off';out.clusterLaneLook=raw.clusterLaneLook==='basic'||raw.clusterLaneLook==='8bit'?raw.clusterLaneLook:'plus';out.clusterLaneSides=raw.clusterLaneSides==='off'?'off':'on';out.clusterLaneSidesOwn=raw.clusterLaneSidesOwn==='on'||raw.clusterLaneSidesOwn==='off'?raw.clusterLaneSidesOwn:'';out.hudLaneModes=laneModesOf(raw.hudLaneModes);out.hudLaneLook=raw.hudLaneLook==='plus'||raw.hudLaneLook==='8bit'?raw.hudLaneLook:'basic';out.hudLaneSurface=raw.hudLaneSurface==='green'?'green':'dark';out.hudLaneSides=raw.hudLaneSides==='on'?'on':'off';out.hudLaneSensitivity=(v=>['off','1','5','10'].includes(v)?v:v==='normal'?'10':'5')(String(raw.hudLaneSensitivity));out.navShare=raw.navShare==='on'?'on':'off';out.navProbeReset95=raw.navProbeReset95===true;out.myPicIds=typeof raw.myPicIds==='string'&&raw.myPicIds.length<2000?raw.myPicIds:'';out.hudHeadway=['simple','detail'].indexOf(raw.hudHeadway)>=0?raw.hudHeadway:'off';out.hudHeadwayHidden=raw.hudHeadwayHidden===true;
 // the distance correction (1.3.91, issue appsKOR#5): the car measures from its sensor behind the windscreen, not from
 // the bumper; 0 to -3 m in 0.5 m steps, -2 m by default
 out.hudHeadwayGapUnit=['auto','1','2','4','8'].includes(raw.hudHeadwayGapUnit)?raw.hudHeadwayGapUnit:'auto';   // (1.6.38) the radar gap's unit (lead-vehicle.js gapDivisor)
 out.hudHeadwayDepart=['off','faster','quick','relaxed'].includes(raw.hudHeadwayDepart)?raw.hudHeadwayDepart:'quick';   // the moving-off alert's speed (1.3.106)
 {const v=raw.hudHeadwayCorrection;out.hudHeadwayCorrection=typeof v==='number'&&isFinite(v)?Math.max(-3,Math.min(0,Math.round(v*2)/2)):-2;}
 ['OffsetX','OffsetY'].forEach(s=>{const v=raw['hudHeadway'+s];if(typeof v==='number'&&isFinite(v))out['hudHeadway'+s]=Math.max(-1000,Math.min(1000,Math.round(v)));});
 if(typeof raw.hudHeadwayScale==='number'&&isFinite(raw.hudHeadwayScale))out.hudHeadwayScale=Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudHeadwayScale/5)*5));['OffsetX','OffsetY'].forEach(x=>{const v=raw['hudLaneLines'+x];out['hudLaneLines'+x]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudLaneLinesScale=typeof raw.hudLaneLinesScale==='number'&&isFinite(raw.hudLaneLinesScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudLaneLinesScale/5)*5)):100;out.hudLaneLinesHidden=raw.hudLaneLinesHidden===true;out.hudLaunch=raw.hudLaunch==='on'?'on':'off';out.hudTrafficLight=raw.hudTrafficLight==='off'?'off':'on';out.hudYieldAcc=raw.hudYieldAcc==='off'?'off':'on';['hudAccOffsetX','hudAccOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):defaults[k];});out.hudAccScale=typeof raw.hudAccScale==='number'&&isFinite(raw.hudAccScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudAccScale/5)*5)):100;out.hudLightGo=raw.hudLightGo==='off'?'off':'on';out.hudLightHidden=raw.hudLightHidden===true;out.hudWeather=['always','change'].includes(raw.hudWeather)?raw.hudWeather:'off';out.hudPdc=raw.hudPdc==='on'?'on':'off';out.hudPdcHidden=raw.hudPdcHidden===true;['hudPdcOffsetX','hudPdcOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudPdcScale=typeof raw.hudPdcScale==='number'&&isFinite(raw.hudPdcScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudPdcScale/5)*5)):100;['hudArNavOffsetX','hudArNavOffsetY','hudArPlaceOffsetX','hudArPlaceOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudArNavScale=typeof raw.hudArNavScale==='number'&&isFinite(raw.hudArNavScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudArNavScale/5)*5)):100;out.hudArNavHidden=false;out.hudArPlaceScale=typeof raw.hudArPlaceScale==='number'&&isFinite(raw.hudArPlaceScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudArPlaceScale/5)*5)):100;out.hudArPlaceHidden=raw.hudArPlaceHidden===true;out.hudMsg=raw.hudMsg==='on'?'on':'off';out.hudMsgFlip=raw.hudMsgFlip==='on'?'on':'off';out.hudMsgText=typeof raw.hudMsgText==='number'&&isFinite(raw.hudMsgText)?Math.max(60,Math.min(150,Math.round(raw.hudMsgText/10)*10)):100;out.hudMusic=raw.hudMusic==='on'||raw.hudMusic==='change'?raw.hudMusic:'off';   /* (1.5.93, the user) 'change': a new song for 3 s */out.hudMusicHidden=raw.hudMusicHidden===true;out.musicUsbMore=raw.musicUsbMore==='on'?'on':'off';/* (1.6.45) the HUD's Music layout: one of six looks; the last four show the lyrics (lyrics.js), looked for only with one of them */out.musicLook=MUSIC_LOOKS.includes(raw.musicLook)?raw.musicLook:'title';/* (1.6.46) the cluster's too */out.clusterMusicLook=['cover','words'].includes(raw.clusterMusicLook)?raw.clusterMusicLook:raw.clusterMusicLook==='side'?'cover':'fill';/* (1.6.48: 'side' taken out) *//* (1.6.50) the cover's own colour on the HUD's Music layout */out.musicTint=['off','line'].includes(raw.musicTint)?raw.musicTint:'words';/* (1.6.47) a song without lyrics: what shows instead */out.musicNone=['full','name'].includes(raw.musicNone)?raw.musicNone:'title';out.clusterMusicNone=['cover','name'].includes(raw.clusterMusicNone)?raw.clusterMusicNone:'fill';out.lyricsHud=raw.hudDesign==='rl-music'&&MUSIC_LOOKS.indexOf(out.musicLook)>1;out.lyricsCluster=raw.clusterDesign==='rl-music'&&out.clusterMusicLook!=='fill';out.lyrics=out.lyricsHud||out.lyricsCluster?'on':'off';out.lyricsShift=typeof raw.lyricsShift==='number'&&isFinite(raw.lyricsShift)?Math.max(-5000,Math.min(5000,Math.round(raw.lyricsShift/500)*500)):0;out.lyricsSongAt=typeof raw.lyricsSongAt==='string'&&/^[0-9a-f]{20}\|-?\d{1,5}$/.test(raw.lyricsSongAt)?raw.lyricsSongAt:'';['lyricsFetchAt','lyricsClearAt'].forEach(k=>{out[k]=typeof raw[k]==='number'&&isFinite(raw[k])?raw[k]:0;});['hudMusicOffsetX','hudMusicOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudMusicScale=typeof raw.hudMusicScale==='number'&&isFinite(raw.hudMusicScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudMusicScale/5)*5)):100;out.hudTpms=raw.hudTpms==='on'?'on':'off';out.hudTpmsUnit=TPMS_UNITS.includes(raw.hudTpmsUnit)?raw.hudTpmsUnit:'psi';out.hudTpmsLow=TPMS_LOWS[out.hudTpmsUnit].includes(raw.hudTpmsLow)?raw.hudTpmsLow:TPMS_LOW_DEFAULT[out.hudTpmsUnit];out.hudTpmsShow=raw.hudTpmsShow==='always'?'always':'10s';out.hudTpmsHidden=raw.hudTpmsHidden===true;['hudTpmsOffsetX','hudTpmsOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudTpmsScale=typeof raw.hudTpmsScale==='number'&&isFinite(raw.hudTpmsScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudTpmsScale/5)*5)):100;out.hudDangerHidden=raw.hudDangerHidden===true;/* (1.7.11) the first place 8 px up, clear of the speed; one moved or resized before stays where it was */['hudDangerOffsetX','hudDangerOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):k==='hudDangerOffsetY'&&!['OffsetX','Scale','ScaleX','ScaleY'].some(x=>typeof raw['hudDanger'+x]==='number')?defaults[k]:0;});out.hudDangerScale=typeof raw.hudDangerScale==='number'&&isFinite(raw.hudDangerScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudDangerScale/5)*5)):100;out.hudRest=raw.hudRest==='on'?'on':'off';out.hudRestHours=REST_HOURS.includes(raw.hudRestHours)?raw.hudRestHours:2;out.hudRestRepeat=raw.hudRestRepeat==='once'?'once':'30m';out.hudBattery=raw.hudBattery==='on'?'on':'off';out.hudDpf=raw.hudDpf==='on'?'on':'off';out.hudDpfShow=raw.hudDpfShow==='10s'?'10s':'always';['hudCutin','hudVru'].forEach(k=>{out[k]=raw[k]==='on'||raw[k]==='off'?raw[k]:raw.hudRoadAlerts==='off'?'off':'on';});out.hudBatteryLow=BATTERY_LOWS.includes(raw.hudBatteryLow)?raw.hudBatteryLow:60;out.hudIce=raw.hudIce==='on'?'on':'off';out.hudIceTemp=ICE_TEMPS.includes(raw.hudIceTemp)?raw.hudIceTemp:3;out.hudIceCold=raw.hudIceCold==='on'?'on':'off';out.hudIceColdTemp=ICE_COLD_TEMPS.includes(raw.hudIceColdTemp)?raw.hudIceColdTemp:15;out.hudIceShow=raw.hudIceShow==='always'?'always':'10s';out.hudBadgeBox=raw.hudBadgeBox==='off'?'off':'on';['hudDangerBox','hudCarAlertBox'].forEach(k=>{out[k]=raw[k]==='on'||raw[k]==='off'?raw[k]:'same';});out.eveningMode=['b','rb','gb','glow'].includes(raw.eveningMode)?raw.eveningMode:'off';out.hudIceHidden=raw.hudIceHidden===true;['hudIceOffsetX','hudIceOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudIceScale=typeof raw.hudIceScale==='number'&&isFinite(raw.hudIceScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudIceScale/5)*5)):100;out.hudWarm=raw.hudWarm==='on'?'on':'off';out.hudWarmOil=WARM_OILS.includes(raw.hudWarmOil)?raw.hudWarmOil:80;out.hudWarmShow=raw.hudWarmShow==='always'?'always':'10s';out.hudWarmRpm=WARM_RPMS.includes(raw.hudWarmRpm)?raw.hudWarmRpm:3500;out.hudWarmHidden=raw.hudWarmHidden===true;['hudWarmOffsetX','hudWarmOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudWarmScale=typeof raw.hudWarmScale==='number'&&isFinite(raw.hudWarmScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudWarmScale/5)*5)):100;out.hudWeatherHidden=raw.hudWeatherHidden===true;['hudWeatherOffsetX','hudWeatherOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudWeatherScale=typeof raw.hudWeatherScale==='number'&&isFinite(raw.hudWeatherScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudWeatherScale/5)*5)):100;['hudLightOffsetX','hudLightOffsetY'].forEach(k=>{const v=raw[k];out[k]=typeof v==='number'&&isFinite(v)?Math.max(-1000,Math.min(1000,Math.round(v))):0;});out.hudLightScale=typeof raw.hudLightScale==='number'&&isFinite(raw.hudLightScale)?Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudLightScale/5)*5)):100;['hudLaunchOffsetX','hudLaunchOffsetY'].forEach(k=>{const v=raw[k];if(typeof v==='number'&&isFinite(v))out[k]=Math.max(-1000,Math.min(1000,Math.round(v)));});if(typeof raw.hudLaunchScale==='number'&&isFinite(raw.hudLaunchScale))out.hudLaunchScale=Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudLaunchScale/5)*5));out.launchBest=typeof raw.launchBest==='number'&&raw.launchBest>0&&raw.launchBest<60?raw.launchBest:0;out.launchRuns=typeof raw.launchRuns==='string'?raw.launchRuns:'[]';out.greetHello=raw.greetHello==='off'?'off':'on';out.greetBrief=raw.greetBrief==='off'?'off':'on';out.greetPlan=raw.greetPlan==='off'?'off':'on';out.greetBye=raw.greetBye==='off'||raw.greetBye==='summary'?raw.greetBye:'on';   /* (1.6.9) 'summary': with the drive's summary */
 out.hudDoorAlert=raw.hudDoorAlert==='off'?'off':'on';out.hudDoorHidden=raw.hudDoorHidden===true;
 ['OffsetX','OffsetY'].forEach(s=>{const v=raw['hudDoor'+s];if(typeof v==='number'&&isFinite(v))out['hudDoor'+s]=Math.max(-1000,Math.min(1000,Math.round(v)));});
 BLIND_PARTS.forEach(p=>{['OffsetX','OffsetY'].forEach(s=>{const v=raw[p.prefix+s];if(typeof v==='number'&&isFinite(v))out[p.prefix+s]=Math.max(-1000,Math.min(1000,Math.round(v)));});out[p.prefix+'Hidden']=raw[p.prefix+'Hidden']===true;});
 if(typeof raw.hudTurnBlindScale==='number'&&isFinite(raw.hudTurnBlindScale))out.hudTurnBlindScale=Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudTurnBlindScale/5)*5));
 if(typeof raw.hudDoorScale==='number'&&isFinite(raw.hudDoorScale))out.hudDoorScale=Math.max(20,Math.min(sizeMax('hud'),Math.round(raw.hudDoorScale/5)*5));
 // vehicle alerts (1.3.48): all of them by default and no option any more (main.js sets 'all' at the start); hidden
 // only in the Navigation tab's Position / size
 out.hudCarAlerts=ALERT_MODES.includes(raw.hudCarAlerts)?raw.hudCarAlerts:'all';out.hudCarCams=['nav','quiet'].includes(raw.hudCarCams)?raw.hudCarCams:'db';out.hudCarAlertHidden=raw.hudCarAlertHidden===true;out.hudCarAlertLook=raw.hudCarAlertLook==='simple'?'simple':'new';out.hudCarAlertClear=raw.hudCarAlertClear==='off'?'off':'on';out.hudPdcClear=raw.hudPdcClear==='off'?'off':'on';['hudDoorClear','hudDangerClear'].forEach(k=>{out[k]=raw[k]==='on'?'on':'off';});out.hudDangerHides=raw.hudDangerHides==='off'?'off':'on';   /* (1.7.11, the user: what is under a danger alert hidden; a new setting, so that the off everyone had with hudDangerClear, unused now, is not taken for a choice) */ /* (1.6.4) while an alert shows, what is under it hidden */
 ['OffsetX','OffsetY'].forEach(s=>{const v=raw['hudCarAlert'+s];if(typeof v==='number'&&isFinite(v))out['hudCarAlert'+s]=Math.max(-1000,Math.min(1000,Math.round(v)));});
 // (1.5.14) the size on the new base; a size set before (hudCarAlertScale, also in a favourite or a driver's saved settings) three times
 {const v=alertSize(raw);if(v!==undefined)out.hudCarAlertSize=v;}
 // (1.4.1 fix) also the Position / size menu's preview (no part, '~on' / '~all'): 1.3.109-1.4.0 dropped it here, so
 // neither preview showed anything (a user's report, 2026-11-29)
 out.layoutPreview=typeof raw.layoutPreview==='string'&&/^(hud|cluster|nav):[A-Za-z]{0,20}(\+[A-Za-z]{1,20}){0,40}@[0-9]{1,15}(~(on|all|boxon|dimon))?(!(guide|log|stop|go))?$/.test(raw.layoutPreview)&&!/:@[0-9]+$/.test(raw.layoutPreview)?raw.layoutPreview:'';
 return out;
}
function metricSlots(items){if(items.length<3)return items.map((id,i)=>({id,side:i,row:0,rows:1,index:i+1}));return items.map((id,i)=>({id,side:i<2?0:1,row:i%2,rows:i<2||items.length===4?2:1,index:i+1}));}
function sportMode(mode){return /^(SPORT|PHEV_SPORT)/.test(String(mode||''));}
function navAllowed(cfg,mode){return cfg.hudNavigationEnabled&&cfg.navDisplayMode!=='stock'&&!(cfg.navDisplayMode==='excludeSport'&&sportMode(mode));}
// Drive-mode display (1.3.84): per display, each group of drive modes has its output (the Redline app, the stock
// display or BC mode) and its screen (null: the common one, the design / layout rows; else its own {design, aux, alert,
// layout}, set up like a BC page's). Stored as JSON in hudModeSetup / clusterModeSetup; a group not saved there follows
// the older rows (Sport mode / All modes RPM display), so nothing changes until the setup is touched.
//   sport: Sport, Sport+, Sport Individual, the PHEV Sport modes, Boost
//   comfort: Comfort, Comfort+, Comfort Individual, PHEV Hybrid (Comfort / Standard); also the mode not known yet
//   eco: Eco Pro, Eco Pro+, Eco Pro Individual, PHEV Hybrid Eco
//   other: Adaptive, PHEV Electric, Battery control, off-road, traction, ease ...; 'comfort' (the default): as Comfort
const MODE_GROUPS=['sport','comfort','eco','other'],MODE_OUTS=['redline','stock','bc','fav1','fav2','fav3','fav4','fav5'];   // (1.6.80) fav1-5: a favourite (mode-fav.js)
function groupOf(mode){const m=String(mode||'');if(!m)return 'comfort';if(sportMode(m)||m==='BOOST')return 'sport';
 if(/^ECO_PRO/.test(m)||m==='PHEV_HYBRID_ECO')return 'eco';if(/^COMFORT/.test(m)||m==='PHEV_HYBRID_COMFORT'||m==='PHEV_HYBRID_STANDARD')return 'comfort';return 'other';}
// (1.5.22, the user) the lane lines only in the drive modes chosen: Sport (Sport, Sport Plus, Sport Individual, the PHEV
// sports, Boost), Comfort (Comfort, Comfort Plus / Individual, the PHEV hybrid comfort / standard), Eco (Eco Pro, its Plus /
// Individual, the PHEV hybrid eco), Adaptive. Any other mode (off-road, electric, ...) and a mode not known yet count as Comfort.
const LANE_MODES=['sport','comfort','eco','adaptive'];
function laneModesOf(v){if(v===undefined||v===null)return LANE_MODES.join(',');const set=String(v).split(',').map(x=>x.trim());return LANE_MODES.filter(m=>set.indexOf(m)>=0).join(',');}
function laneGroup(mode){const m=String(mode||'');if(m==='ADAPTIVE')return 'adaptive';const g=groupOf(m);return g==='other'?'comfort':g;}
// (1.5.29, the user) the same drive modes for the headway badge (and its moving-off alert) as for the lane lines
function inChosenModes(cfg,mode){return laneModesOf(cfg.hudLaneModes).split(',').indexOf(laneGroup(mode))>=0;}
function lanesInMode(cfg,mode){return cfg.hudLaneLines==='on'&&inChosenModes(cfg,mode);}
const dispOf=(name)=>/^h/i.test(String(name||''))?'hud':'cluster',capOf=(d)=>d==='hud'?'Hud':'Cluster';
// the older rows' meaning for a group
function legacyOut(cfg,d,g){const s=cfg['sport'+capOf(d)+'Output'],a=cfg['all'+capOf(d)+'Output'];
 if(g==='sport')return s==='bc'?'bc':a==='redline'||s==='redline'?'redline':a==='bc'?'bc':'stock';
 if(g==='other')return 'comfort';
 return a==='redline'||a==='nosport'?'redline':a==='bc'?'bc':'stock';}
// (1.6.47) the Music layout's look goes with a BC page's or a drive mode's screen (kept only for that layout)
const LOOK_KEY={hud:'musicLook',cluster:'clusterMusicLook'},lookOf=(v)=>Object.assign(v&&(v.design==='rl-music'||v.design==='rl-lanes')&&typeof v.look==='string'?{look:v.look}:{},v&&v.design==='rl-lanes'&&(v.sides==='on'||v.sides==='off')?{sides:v.sides}:null);
// (1.7.88, the user: the cluster's side lanes common + own) clusterLaneSides is the common one; a drive mode's or a BC page's own goes
// with its screen (sides, in clusterLaneSidesOwn while it shows), '' when it follows the common one
const sidesOn=(cfg)=>(cfg.clusterLaneSidesOwn||cfg.clusterLaneSides)!=='off';
// the setting a layout's look is kept in: Music's, or the cluster's Lane lines'
const lookKey=(d,design)=>design==='rl-lanes'?'clusterLaneLook':LOOK_KEY[d];
const screenOk=(v)=>v&&typeof v==='object'&&typeof v.design==='string'?Object.assign({design:v.design,aux:typeof v.aux==='string'?v.aux:undefined,alert:typeof v.alert==='string'?v.alert:undefined,layout:v.layout&&typeof v.layout==='object'?Object.assign({},v.layout):{}},lookOf(v),v.features&&typeof v.features==='object'?{features:v.features}:null):null;   // (1.7.4) features: the mode's own (bc-features.js)
/** Every group's {out, screen} for a display ('hud' / 'cluster'), from the saved setup, else from the older rows. */
// (1.5.30, probe-11: 6 % of the app's CPU) the saved setup read once per text, not at each call (many a frame); the
// parsed object is only read here
const MODE_PARSED={hud:{s:null,v:{}},cluster:{s:null,v:{}}};
function savedSetup(cfg,d){const raw=cfg[d+'ModeSetup']||'{}',c=MODE_PARSED[d]||(MODE_PARSED[d]={s:null,v:{}});if(c.s!==raw){let v={};try{v=JSON.parse(raw)||{};}catch(e){v={};}c.s=raw;c.v=v&&typeof v==='object'?v:{};}return c.v;}
// (1.5.31, probe-14: screenOk 12 % of the app's CPU and the garbage it made, as 1.5.30 copied each screen's layout at
// every call) the whole setup kept per display while its text and the older rows are the same; it is shared, so a
// caller that changes it takes modeSetupCopy()
const MODE_BUILT={};
function modeSetup(cfg,d){d=dispOf(d);const raw=cfg[d+'ModeSetup']||'{}',k=raw+'|'+cfg['sport'+capOf(d)+'Output']+'|'+cfg['all'+capOf(d)+'Output'],c=MODE_BUILT[d];
 if(c&&c.k===k)return c.v;const v=buildModeSetup(cfg,d);MODE_BUILT[d]={k,v};return v;}
function modeSetupCopy(cfg,d){return JSON.parse(JSON.stringify(modeSetup(cfg,d)));}
// (1.7.9) what a group keeps besides: over (mode-own.js: the HUD's differences from the common screen), waze (the cluster gives way to
// Waze: on / off), map (1.7.89: with the stock cluster or BC mode, Map on cluster's map: on / off), from (the name of the screen taken over from a phone), was (what it had before that: {out, screen, over}), mod
// ((1.7.88) that screen was changed in the car since)
const MODE_MORE=['over','waze','map','from','was','mod'],MORE_OK={over:(v,d)=>d==='hud'&&!!v&&typeof v==='object'&&!!v.v&&typeof v.v==='object',waze:(v,d)=>d==='cluster'&&(v==='on'||v==='off'),map:(v,d)=>d==='cluster'&&(v==='on'||v==='off'),from:v=>typeof v==='string'&&!!v,was:v=>!!v&&typeof v==='object',mod:v=>v===true};
function buildModeSetup(cfg,d){const saved=savedSetup(cfg,d);
 const out={};MODE_GROUPS.forEach(g=>{const v=saved[g]||{},ok=MODE_OUTS.concat(g==='other'?['comfort']:[]);out[g]={out:ok.includes(v.out)?v.out:legacyOut(cfg,d,g),screen:screenOk(v.screen)};MODE_MORE.forEach(k=>{if(MORE_OK[k](v[k],d))out[g][k]=v[k];});});return out;}
/** The setup as it is stored: every group written out, with all it keeps. */
function modeSetupText(all){const out={};MODE_GROUPS.forEach(g=>{out[g]={out:all[g].out};['screen'].concat(MODE_MORE).forEach(k=>{if(all[g][k])out[g][k]=all[g][k];});});return JSON.stringify(out);}
/** (1.7.9, the user) whether the cluster gives way while Waze guides, in a drive mode: its own choice; one never chosen as the
 *  one switch for all modes said until then (clusterYieldGuidance: phone all, nosport all but Sport). */
function wazeYield(cfg,mode){const e=modeEntry(cfg,'cluster',mode);if(e.out==='bc'){if(!mapOn(e))return false;if(cfg.bcClusterMap)return cfg.bcClusterMap==='on';}return yieldOf(cfg,e,sportMode(mode));}
function groupYield(cfg,g){return yieldOf(cfg,modeSetup(cfg,'cluster')[g],g==='sport');}
// (1.7.89, the user: the stock cluster alone and with Map on cluster's map apart) the map in a mode on the stock cluster or in BC mode:
// one saved before has it, as it was; off in BC mode: on no page, on: as each page has it
function mapOn(e){return e.map!=='off';}
/** A BC page of the cluster has the map: its own choice; one never chosen as before, the stock page always, a Redline page as the modes in BC mode give way. */
function pageMap(cfg,page){return page.map?page.map==='on':page.kind==='yield'||MODE_GROUPS.some(g=>modeSetup(cfg,'cluster')[g].out==='bc'&&groupYield(cfg,g));}
/** The stock cluster alone is to show now: Map on cluster's map is hidden (zoom-map.js). */
function mapHidden(cfg,mode){const e=modeEntry(cfg,'cluster',mode);return e.out==='stock'?!mapOn(e):e.out==='bc'&&cfg.bcCluster==='yield'&&(!mapOn(e)||cfg.bcClusterMap==='off');}
function yieldOf(cfg,e,sport){return e.waze?e.waze==='on':cfg.clusterYieldGuidance==='phone'||cfg.clusterYieldGuidance==='nosport'&&!sport;}
/** The group in force for a drive mode: 'other' set to follow Comfort gives Comfort's. */
function modeEntry(cfg,d,mode){const all=modeSetup(cfg,d),g=groupOf(mode);return g==='other'&&all.other.out==='comfort'?Object.assign({group:'comfort'},all.comfort):Object.assign({group:g},all[g]);}
// The older names, now from the drive-mode setup: the Redline display in this mode; outside Sport (the policy's
// 'all'); in some mode (the mode not known yet); BC mode now.
// (1.7.14, the user) a drive mode of the HUD on the stock display (chosen, or a favourite's): nothing of the app on the HUD
function stockHud(cfg,mode){return modeEntry(cfg,'hud',mode).out==='stock';}
function rpmOutput(cfg,name,mode){return modeEntry(cfg,dispOf(name),mode).out==='redline';}
// the policy's 'all' (shown at once) or 'sport' (Sport modes only, after the mode has held for a second): as the older
// rows had it while the setup is not saved (Sport by its own row: 'sport'); a saved setup decides every mode itself
function allOutput(cfg,name,mode){if(!rpmOutput(cfg,name,mode))return false;if(!sportMode(mode))return true;const d=dispOf(name);
 const saved=savedSetup(cfg,d);   /* (1.8.13) read once per text, not at every frame */
 if(saved&&saved.sport&&saved.sport.out)return true;return cfg['all'+capOf(d)+'Output']==='redline';}
function rpmOutputPossible(cfg,name){const all=modeSetup(cfg,dispOf(name));return MODE_GROUPS.some(g=>all[g].out!=='stock'&&all[g].out!=='comfort');}
// BC mode (1.3.42 the cluster, 1.3.48 the HUD; 'Cluster' when not given)
function bcModeNow(cfg,mode,name){return modeEntry(cfg,dispOf(name||'Cluster'),mode).out==='bc';}
/** A group's screen as settings values for that display (design, aux, alert style, positions / sizes), or null. */
// (1.3.103) the HUD lamps (lead-car headway and lane lines, turn signals and blind spot, door, vehicle alerts) and the
// navigation parts (arrow, text, then, lanes) keep their own place whatever the design, drive mode or BC page: a screen
// or a BC page's layout never carries them (a BC page in BC mode moved the lane picture for good: the user, 1.3.102)
// (1.5.14, the user's bug: the weather followed BC mode) the weather too: every HUD feature (test: bc-feature-places)
const LAMP_KEY=/^(hud|cluster)(Headway|LaneLines|Lanes|Turn|Door|CarAlert|Nav|Text|Then|Launch|Light|Acc|Pdc|Weather|Warm|Tpms|Ice|Danger|Music|Msg|Dest|ZoomMap)(?![a-z])/;
const designKey=(k)=>!LAMP_KEY.test(k);
// (1.6.84, the user: AR navigation is a layout) its arrow and dong name are placed for each BC page / drive mode's own screen
const AR_KEY=/^hudAr(Nav|Place)(OffsetX|OffsetY|Scale|ScaleX|ScaleY|Hidden)$/;
/** A place, size or shown setting of a display's layout (never a HUD feature's): what a BC page or a mode's own screen keeps. */
const layoutKey=(k)=>AR_KEY.test(k)||designKey(k)&&/(OffsetX|OffsetY|WidthScale|HeightScale|Hidden)$/.test(k);
function screenValues(screen,d){if(!screen)return null;const v={};v[d+'Design']=screen.design;if(screen.aux!==undefined)v[d+'AuxConfig']=screen.aux;if(screen.alert!==undefined)v[d+'AlertStyle']=screen.alert;if(screen.look!==undefined)v[lookKey(d,screen.design)]=screen.look;if(d==='cluster')v.clusterLaneSidesOwn=screen.sides||'';
 Object.keys(screen.layout||{}).forEach(k=>{if(k.indexOf(d)===0&&layoutKey(k))v[k]=screen.layout[k];});
 if(d==='hud'&&screen.design==='rl-calm')CALM_KEYS.forEach(k=>{if(v[k]===undefined)v[k]=true;});if(v[d+'RlOldHidden']===undefined)v[d+'RlOldHidden']=true;return v;}   // (1.7.80) one saved before: off, not the common screen's
// HUD turn signals: the pair (Turn: position and size of both), then each side's own position.
const TURN_STYLES=['arrow','chevron3','chevron'],TURN_COLORS={green:'#2fd65a',blue:'#3d8bff',orange:'#ff9a1f'};
const TURN_PARTS=[{key:'Turn',label:'Both turn signals',prefix:'hudTurn',scale:'hudTurnScale'},{key:'TurnLeft',label:'Left turn signal',prefix:'hudTurnLeft',scale:'hudTurnScale'},{key:'TurnRight',label:'Right turn signal',prefix:'hudTurnRight',scale:'hudTurnScale'}];
// Default: a pair just under the default HUD design's RPM gauge (it spans x 146-559, y 93-234), centred on it.
// (1.4.1, the user) centred on the HUD, a little wider apart: beside the headway and the traffic light, not over them
// (they were centred on x 352: the right ones over the headway's figures); a part moved keeps its offset
const TURN_BASE={w:44,h:36,gap:62,x:400,y:264};
function turnRect(cfg,side){
 const s=(cfg.hudTurnScale||100)/100,w=Math.round(TURN_BASE.w*s),h=Math.round(TURN_BASE.h*s),own=side==='left'?'hudTurnLeft':'hudTurnRight';
 const cx=TURN_BASE.x+(side==='left'?-1:1)*(TURN_BASE.gap*s+w/2)+(cfg.hudTurnOffsetX||0)+(cfg[own+'OffsetX']||0),cy=TURN_BASE.y+(cfg.hudTurnOffsetY||0)+(cfg[own+'OffsetY']||0);
 return grown(cfg,'hudTurn',{x:Math.round(cx-w/2),y:Math.round(cy-h/2),w,h});
}
/** A side's blind spot sign: under the default place of that side's turn arrow, then its own offsets and size. */
function blindRect(cfg,side){
 const a=turnRect({},side),s=(cfg.hudTurnBlindScale||100)/100,w=Math.round(BLIND_BASE.w*s),h=Math.round(BLIND_BASE.h*s),own=side==='left'?'hudTurnBlindLeft':'hudTurnBlindRight';
 const x=a.x+a.w/2-w/2+(cfg.hudTurnBlindOffsetX||0)+(cfg[own+'OffsetX']||0),y=a.y+a.h+BLIND_BASE.gap+(cfg.hudTurnBlindOffsetY||0)+(cfg[own+'OffsetY']||0);
 return grown(cfg,'hudTurnBlind',{x:Math.round(x),y:Math.round(y),w,h});
}
// The sides drawn now: lit ones, or both while a turn signal part is being moved in Position / size.
// <<< >>> does not go dark: it fills one, two, three chevrons in turn (turnStep) while the signal is on.
const TURN_SIDES={left:['left'],right:['right'],both:['left','right']};
function turnSides(cfg,indicator,lit,preview){
 if(preview)return ['left','right'];
 if(cfg.hudTurnSignals!=='on'||cfg.hudTurnHidden)return [];
 const sides=TURN_SIDES[indicator]||[],shown=cfg.hudTurnStyle==='chevron3'||lit;
 return shown?sides.filter(side=>!cfg[(side==='left'?'hudTurnLeft':'hudTurnRight')+'Hidden']):[];
}
// Chevrons <<< >>> draws now (1-3); every other shape, and the Position / size preview, is whole (0).
function turnCount(cfg,step,preview){return cfg.hudTurnStyle==='chevron3'&&!preview?Math.max(1,Math.min(3,step||3)):0;}
function navVisible(cfg,mode){const on=navAllowed(cfg,mode);return {direction:on&&!cfg.hudNavHidden,text:on&&!cfg.hudTextHidden,lanes:on&&!cfg.hudLanesHidden};}
// Settings layout editor: the part being adjusted, honoured for two minutes after the last edit.
// (1.3.109) '~on' / '~all' after the time: the Position / size menu's preview of every screen set (on) or every screen
// (all); the part may then be empty (the menu itself)
function layoutPreview(cfg,now){const v=String(cfg.layoutPreview||''),more=/^[a-z]+:[A-Za-z]+((?:\+[A-Za-z]+)+)@/.exec(v),m=/^(hud|cluster|nav):([A-Za-z]*)@([0-9]+)(?:~(on|all|boxon|dimon))?(?:!(guide|log|stop|go))?$/.exec(more?v.replace(more[1],''):v);if(!m||!m[2]&&!m[4])return null;const at=Number(m[3]),t=typeof now==='number'?now:Date.now();return t>=at-5000&&t-at<=120000?Object.assign({display:m[1]==='nav'?'hud':m[1],tab:m[1],part:m[2],mode:m[4]||null},m[5]?{page:m[5]}:null,more?{also:more[1].slice(1).split('+')}:null):null;}   // (1.6.44) '!stop' last: the page of Route & standstill shown while it is placed
/** (1.3.109) Whether a HUD feature is drawn as a preview: the part being moved, or the menu's preview of every screen
 *  set (on: when that feature is switched on) or every screen (all). */
// also: the other parts selected with it (1.6.86)
const partsOf=pv=>pv&&pv.part?[pv.part].concat(pv.also||[]):[];
function previewShows(pv,on,match){return !!(pv&&(match(pv.part||'')||(pv.also||[]).some(p=>match(p))||pv.display==='hud'&&(pv.mode==='all'||(pv.mode==='on'||pv.mode==='dimon')&&on)));}
// (1.6.84) while a part of the HUD is placed: the parts selected ('+' between them), all others drawn at FAINT; null with any
// other preview. (1.6.86, the user: "those really on stayed as strong as the one selected") one part at a time too, not only
// with the Faint look: what is on in the car at that moment shows behind it. (1.7.1) Design is the whole screen too (a
// favorite just loaded), not a part
const FAINT=0.35;function faintPart(pv){return pv&&pv.display==='hud'&&pv.mode!=='all'&&pv.part&&!/^(Screen|Grid|Design)$/.test(pv.part)?partsOf(pv).join('+'):null;}
// HH:MM in the head unit's local time, or fixed UTC+9 when the system clock has no Korean time zone.
function clockText(cfg,date){const d=date||new Date(),t=cfg.clockZone==='utc9'?new Date(d.getTime()+9*3600000):d,h=cfg.clockZone==='utc9'?t.getUTCHours():t.getHours(),m=cfg.clockZone==='utc9'?t.getUTCMinutes():t.getMinutes();return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');}
// (1.3.107) a part moved or enlarged stays on the HUD (800 x 480): it stops at the edge instead of going off it
// unclamped(fn): fn's rectangles where they would be, not pulled onto the HUD (the editor's check that a larger size
// would leave it, 1.3.109)
let FREE=false;function unclamped(fn){FREE=true;try{return fn();}finally{FREE=false;}}
// (1.4.3, the user's photo of the HUD grid on the car, ID7) the part of the HUD picture (800 x 480) the windscreen shows:
// x 119-681, y 100-380, its middle (1.4.2 had it 76 / 64 px off, from a turn signal's offsets). HUD parts stay inside it.
const VIEW_USUAL={x:119,y:100,w:562,h:280},HUD_VIEW=Object.assign({},VIEW_USUAL);
// (1.6.82, a G29 Z4's owner: "the area is smaller than the HUD") the smaller HUD is wider for its height: all it shows
// (small-hud.js SEEN, x 36-444) is x -29 to 829 of the picture; its height is the same. What is drawn into the 800 px
// picture itself (the navigation, CANVAS) stays within 0-800.
const VIEW_SMALL={x:-29,y:100,w:858,h:280},CANVAS=['hudNav','hudText','hudLanes','hudDest','hudArNav'];
function onHud(r,canvas){if(FREE)return r;const V=canvas&&HUD_VIEW.x<0?{x:0,y:HUD_VIEW.y,w:800,h:HUD_VIEW.h}:HUD_VIEW,w=Math.min(V.w,r.w),h=Math.min(V.h,r.h);return {x:Math.max(V.x,Math.min(V.x+V.w-w,r.x)),y:Math.max(V.y,Math.min(V.y+V.h-h,r.y)),w,h};}
// (1.4.15, the user: Whole size / Width / Height for the HUD features too) a feature's width and height each stretched
// round its middle (<prefix>ScaleX / ScaleY, %); it is still drawn at its whole-size shape (iw x ih) and its layer stretches
// that picture to w x h on the HUD
const STRETCH=['hudTurn','hudTurnBlind','hudDoor','hudHeadway','hudLaneLines','hudLight','hudWeather','hudWarm','hudTpms','hudIce','hudDanger','hudMusic','hudArNav','hudPdc','hudLaunch','hudAcc','hudNav','hudText','hudLanes','hudCarAlert','hudDest'],STRETCH_LO=70,STRETCH_HI=145;
STRETCH.forEach(p=>{defaults[p+'ScaleX']=100;defaults[p+'ScaleY']=100;});
function grown(cfg,prefix,r){const sx=(cfg[prefix+'ScaleX']||100)/100,sy=(cfg[prefix+'ScaleY']||100)/100,W=Math.max(1,Math.round(r.w*sx)),H=Math.max(1,Math.round(r.h*sy));
 const out=onHud({x:Math.round(r.x-(W-r.w)/2),y:Math.round(r.y-(H-r.h)/2),w:W,h:H},CANVAS.includes(prefix));
 // (not listed: a rect still compares / prints as {x, y, w, h})
 Object.defineProperty(out,'iw',{value:r.w});Object.defineProperty(out,'ih',{value:r.h});return out;}
// (1.4.3) where the navigation parts are measured from, moved into the windscreen's view (HUD_VIEW) with their stored
// offsets kept (the app's schema has their defaults): 25 px up, the direction and lanes 13 px left (off the right edge), the
// road name 8 px right (off the right turn signal)
const NAV_BASE={Direction:[-13,-25],Lanes:[-13,-25],Dest:[-13,-25],Text:[8,-25],CarAlert:[50,-25]};
function navRect(cfg,key){
 // (1.6.117) the turn after the next one: right of the arrow, under its distance; moved and sized with the Direction part
 if(key==='Then'){const d=navRect(cfg,'Direction'),kx=d.w/240,ky=d.h/112;return onHud({x:Math.round(d.x+107*kx),y:Math.round(d.y+74*ky),w:Math.max(1,Math.round(133*kx)),h:Math.max(1,Math.round(46*ky))},true);}
 const p=NAV_LAYOUT_PARTS.find(p=>p.key===key),s=cfg[p.scale]/100,w=Math.round(p.w*s),h=Math.round(p.h*s);
 const b=NAV_BASE[key]||[0,0];return grown(cfg,p.prefix,{x:Math.round((800-w)/2+b[0]+cfg[p.prefix+'OffsetX']),y:Math.round(240+b[1]+cfg[p.prefix+'OffsetY']),w,h});}
function visibleMetrics(cfg,display){const a=auxConfig(cfg[display+'AuxConfig']);if(a.mode==='off'||display==='cluster'&&cfg.clusterDesign==='rl-guide'||cfg[display+'Design']==='rl-none'||display==='hud'&&cfg.hudDesign==='rl-arnav'&&a.mode!=='values')return [];   // (1.5.112) AR navigation: text only
 // A Redline app layout shows its readouts whatever the default design's Aux left / right hide settings are.
 if(cfg[display+'Design']&&cfg[display+'Design']!=='own')return a.items.slice(0,4);return metricSlots(a.items).filter(s=>!cfg[display+(s.side?'AuxRight':'AuxLeft')+'Hidden']&&!(a.mode==='values'&&a.items.length>2&&cfg[display+'RlRead'+'ABCD'[s.index-1]+'Hidden'])).map(s=>s.id);}
// (1.5.63) AR navigation's arrow is its own part: the layout shows without any other
function faceVisible(cfg,d){if(d==='hud'&&cfg.hudDesign==='rl-arnav')return !cfg.hudRpmGaugeHidden;if(cfg[d+'Design']&&cfg[d+'Design']!=='own')return !cfg[d+'RpmGaugeHidden']&&partsFor(d,cfg).some(p=>p.key!=='RpmGauge'&&!partHidden(cfg,d,p.key));return partsFor(d,cfg).some(p=>!partHidden(cfg,d,p.key));}
function faceRpmNeeded(cfg,d){return !cfg[d+'RpmGaugeHidden']||!cfg[d+'RpmValueHidden']||!cfg[d+'AlertHidden']&&(d!=='hud'||cfg.hudAlertStyle!=='circle'||!cfg.hudGearHidden)||visibleMetrics(cfg,d).includes('power');}
// the last 10 runs (1.3.105): [{t: seconds, at: ms since 1970}], newest first
function launchRuns(cfg){let a=[];try{a=JSON.parse(cfg.launchRuns||'[]');}catch(e){}return Array.isArray(a)?a.filter(r=>r&&typeof r.t==='number'&&r.t>0&&r.t<60&&typeof r.at==='number').slice(0,10):[];}
/** (1.7.0) Whether the vehicle alerts hold a kind: 'speed' | 'school' | 'camera'. */
const alertHas=(mode,kind)=>mode==='all'||String(mode).split('+').indexOf(kind)>=0;
/** Whether the HUD hides the layers under it (Waze on Map's HUD map) in this drive mode (hudHideWaze). */
function hidesOthers(cfg,mode){return cfg.hudHideWaze==='always'||cfg.hudHideWaze!=='off'&&sportMode(mode);}
module.exports={HEADWAY_LOOKS,sidesOn,mapOn,pageMap,mapHidden,accSides,hidesOthers,ZOOM_NAVS,ZOOM_MAP_PARTS,ZOOM_MAP_SIZES,zoomMapRect,NO_SCALE,setDiesel,isDiesel,metricsNow,stockHud,ALERT_MODES,alertHas,markOn,nixieOn,oldOn,SWITCHES,CALM_KEYS,OFF_KEYS,calmSwitch,partShown,ownReads,sideOf,partHidden,readPlace,AR_KEY,layoutKey,FAINT,faintPart,partsOf,VIEW_USUAL,setSmallHud,isSmallHud,sizeMax,LOOK_KEY,lookKey,lookOf,RPM_FRAME_RATES,RPM_STEPS,LANE_PARTS,laneFromHeadway,modeSetupCopy,modeSetupText,wazeYield,groupYield,LANE_MODES,laneModesOf,laneGroup,lanesInMode,inChosenModes,alertSize,PDC_PARTS,pdcRect,STRETCH,STRETCH_LO,STRETCH_HI,grown,ACC_PARTS,accRect,HUD_VIEW,ACC_AREA,overlaps,LIGHT_PARTS,lightRect,WEATHER_PARTS,weatherRect,WARM_PARTS,warmRect,MSG_PARTS,MSG_BOXES,MSG_W,msgRect,WARM_OILS,WARM_RPMS,TPMS_PARTS,tpmsRect,ICE_PARTS,iceRect,DANGER_PARTS,dangerRect,REST_HOURS,BATTERY_LOWS,ICE_TEMPS,ICE_COLD_TEMPS,TPMS_UNITS,TPMS_LOWS,TPMS_LOW_DEFAULT,tpmsLowIn,MUSIC_PARTS,musicRect,AR_PARTS,arNavRect,arPlaceRect,unclamped,previewShows,onHud,launchRuns,LAUNCH_PARTS,launchRect,designKey,LAMP_KEY,MODE_GROUPS,MODE_OUTS,groupOf,modeSetup,modeEntry,screenValues,legacyOut,laneRect,carMeterFaces,bcModeNow,HEADWAY_PARTS,headwayRect,BLIND_PARTS,blindRect,DOOR_PARTS,doorRect,NAV_COLORS,NAV_COLOR_NAMES,ALERT_MODES,ALERT_PART,NAV_LAYOUT_PARTS,allOutput,rpmOutputPossible,TURN_STYLES,TURN_COLORS,TURN_PARTS,turnRect,turnSides,turnCount,METRICS,GAUGE_ONLY,HUD_DESIGNS,layoutPreview,clockText,LABELS,PARTS,PART_LABELS,NAV_PARTS,RL_PARTS,defaults,normalize,auxConfig,metricSlots,sportMode,navAllowed,navVisible,navRect,rpmOutput,partsFor,visibleMetrics,faceVisible,faceRpmNeeded};
