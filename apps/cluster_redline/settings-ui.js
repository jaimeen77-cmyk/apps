'use strict';
const FS=require('./first-setup');
const {t}=require('./kit/i18n'),G=require('./kit/gauges'),{header}=require('./settings-chrome');
require('./crisp-text');
const {tr}=require('./strings');
const {settings:effective,PROFILES,DEFAULTS}=require('./policy');const ST=require('./setup-transfer'),RP=require('./report'),SC=require('./speed-cams');
const D=require('./display-config'),RL=require('./redline-hud'),HUD=require('./hud-draw'),CLUSTER=require('./draw'),NAV=require('./nav-draw');
const {measurePart}=require('./component-canvas'),{placement}=require('./layout'),NAV_TEXT=require('./nav-text');
// (1.4.54) the cluster settings are hidden in the Korean edition only; the English one shows them as before
const hiddenCluster=()=>true;   // (1.5.59, the user: the English edition as the Korean one) the cluster menu hidden in both
// (1.5.0, the user, Korean edition) A hidden tab, Hidden settings (three presses on Basic within HIDDEN_MS, shown until the app
// restarts), with three switches:
//  - No operation while driving (driveLock, on): every press is ignored while the car moves (Road Traffic Act art. 49(1)11-2;
//    the background app's vehicle speed, LOCK_KMH and up, no older than LOCK_FRESH_MS; unknown speed: not locked);
//  - Animation layout (hudAnimation, off): the HUD and (1.5.10) the cluster offer Animation only when on (redline-hud.js stylesFor);
//  - Cluster settings menu (clusterMenu, off): the CLUSTER tab and the car's CLUSTER bar button only when on.
// The English edition has none of them (everything shown, nothing locked).
const driveLockable=()=>true,   // (1.5.59) the Hidden settings (drive lock, HUD animation, cluster menu) in both editions
 HIDDEN_KEYS=['driveLock','hudAnimation','clusterMenu'],HIDDEN_CHOICES=[['rpmFrameRate','RPM_FRAME_RATES',20],['rpmStep','RPM_STEPS',30]],LOCK_STOPS=6+4*HIDDEN_CHOICES.length;   // three switches (two stops each), then four stops for each choice row: (1.6.2) the rpm frames, (1.6.3) the rpm steps
const SCREEN_UNDO='screen-undo.json',SCREEN_IN='screen-in.txt';
const HIDDEN_MS=2000,W=1600,H=520,TABS=['Basic settings','HUD display setting','CLUSTER display setting','NAV display setting','Favorites','Hidden settings'],FAV_TAB=4,LOCK_TAB=5,LOCK_KMH=5,LOCK_FRESH_MS=10000,FAV_COUNT=5,FAV_COLS=3,FAV_GAP=1500,FAV_ARM=4000;
// 1.3.48: Basic is App operation, Settings per driver and two menus (HUD lamps, Vehicle preset); the HUD and Cluster
// tabs are their RPM rows (BC mode on both), Design (then its auxiliary values), Position / size and BC mode screens;
// the Navigation tab has no Vehicle alerts row (always on, placed in its Position / size)
// (1.3.109, the user) every Position / size in one place: Basic → HUD position / size, Cluster position / size
// (1.7.43, the user) the first setup helper first on Basic, then the phone app; Evening mode in HUD lamps
// (1.7.74, the user) what is one for the car is in Car settings (settings-car.js)
const GROUPS=[['setupHelper','phoneApp','carAll','hudLamps','hudAlerts','hudPlace','qrLogs'],[],[],['navDisplayMode','navColor','navDest','hudZoomMap','hudTrafficLight']];
// (1.7.9, the user) the HUD and Cluster tabs: first which screen, then its own menu (settings-deco.js); these rows are for every screen
// (1.4.7, the user) the 0-100 screen first on the HUD tab (was under Basic → HUD lamps); yielding the cluster to navigation
// on the Cluster tab (was on the NAV tab)
// menus inside a tab: their rows, opened from the row of the same key, Back to it
// (1.6.8, the user) Alerts: Danger alerts (tyre pressure, ice warning, rest, low battery: one place, in turn), engine
// warm-up and the door-open warning, out of HUD lamps
// (1.7.30, the user looked for the sounds where the alerts are) Alert sounds in both menus
const CAR=require('./settings-car'),SUBMENUS=Object.assign({hudLamps:['hudLaneLines','hudHeadway','hudWeather','hourAlert','hudMusic','hudMsg','hudPdc','turn'],hudAlerts:['hudDanger','hudCarAlerts','hudDoorAlert','overlap'],hudDanger:['hudCutin','hudVru','hudTpms','hudIce','hudWarm','hudRest','hudBattery','hudDpf']},CAR.SUBMENUS);
const restHours=h=>{const ko=require('./strings').language()==='ko';return ko?h+'시간':h+' h';};
const SUB_PARENT=Object.assign({hudDanger:'hudAlerts'},CAR.PARENT);
const SUBMENU_ITEMS={overlap:{key:'overlap',label:'Overlap and border',type:'action'},hudLamps:{key:'hudLamps',label:'HUD lamps',type:'action'},hudAlerts:{key:'hudAlerts',label:'Alerts',type:'action'},hudDanger:{key:'hudDanger',label:'Danger alerts',type:'action'}};
const RENDERER_NOTICE='Install Cluster renderer (cluster-render) from MGU Store first.';
const MAP_WARNING='Set Central display area to Map view or Off. Assist or route preview may cover the widget.';
const HUD_WARNING='HUD navigation shows received turn guidance; unavailable data preserves stock guidance.';
// Keys saved, loaded and reset by the position/size presets of each tab.
const RL_KEYS=Object.keys(DEFAULTS).filter(k=>/^(hud|cluster)Rl/.test(k)),defaultOf=(schema,k)=>{const d=schema.find(s=>s.key===k);return d&&d.default!==undefined?d.default:DEFAULTS[k];};
// A favourite is the whole setup: every setting except running / preview state and the saved slots
// themselves, plus the values kept outside app.json (designs, Redline layout elements, per-design positions).
// HUD turn signals: kept outside app.json, like the designs.
const TURN_KEYS=Object.keys(D.defaults).filter(k=>/^hudTurn/.test(k));
const TURN_ITEM={key:'turn',label:'Turn signals on HUD',type:'action'};
// Settings per driver (driver-profiles.js): kept outside app.json; main.js sets page.driverStatus.
const DOOR_ITEM={key:'hudDoorAlert',label:'Door-open warning',type:'action'};
const HELPER_ITEM={key:'setupHelper',label:'First setup helper',type:'action'};   // (1.6.111) first-setup.js
const APP_ITEM={key:'phoneApp',label:'Android app download',type:'action'},APP_URL='https://github.com/jaimeen77-cmyk/apps/raw/main/native/redline-lead/hud-message.apk';   // (1.7.43) the same file the helper hands out
const EVENING_ITEM={key:'evening',label:'Evening mode',type:'action'};   // (1.6.29) evening.js
const EVENING_OPTS=[['off','Off'],['b','B · Blue hour'],['rb','RB · Purple dusk'],['gb','GB · Cyan neon'],['glow','Sunset to warm white']];   // (1.6.31) + glow
// the previews: a small sample of the HUD (speed, gear, rpm bar with its red end, an arrow) and the cluster (a gauge with its
// red zone, the speed), drawn with lines and shapes at 0 / half / full colour, each kept as a small layer: no whole-screen
// painter in the settings screen (favorite-tryout.test.js)
function eveningSample(cv,x,y,kind,add){
 const E=require('./evening'),c=v=>{if(!add)return v;const o=E.tint(Buffer.from(v),add);return [o[0],o[1],o[2],o[3]];};
 const W=[235,240,245,255],BL=[40,150,255,255],DB=[20,60,120,255],RD=[235,40,50,255],GR=[70,80,95,255];
 if(kind==='hud'){
  cv.text('72',x+62,y+64,52,c(W),{align:'center',font:'bold',literal:true});cv.text('km/h',x+62,y+86,13,c(GR),{align:'center',literal:true});
  cv.text('4',x+150,y+54,28,c(BL),{align:'center',font:'bold',literal:true});
  for(let i=0;i<12;i++)cv.fillRect(x+110+i*10,y+68,7,16,i<7?c(BL):i<10?c(DB):RD);
  cv.fill([[x+202,y+30],[x+226,y+30],[x+226,y+20],[x+244,y+40],[x+226,y+60],[x+226,y+50],[x+202,y+50]],c(BL));
 }else{
  const cx=x+113,cy=y+50;cv.arc(cx,cy,36,42,0,360,c(DB));
  for(let i=0;i<=8;i++){const a=(135+i*33.75)*Math.PI/180;cv.line(cx+Math.cos(a)*30,cy+Math.sin(a)*30,cx+Math.cos(a)*42,cy+Math.sin(a)*42,i>6?3:2,i>6?RD:c(W));}
  const n=(135+3.4*33.75)*Math.PI/180;cv.line(cx,cy,cx+Math.cos(n)*38,cy+Math.sin(n)*38,3,c(BL));
  cv.text('72',cx,cy+26,18,c(W),{align:'center',font:'bold',literal:true});
  cv.text('4',x+36,y+58,22,c(BL),{align:'center',font:'bold',literal:true});cv.text('12°C',x+190,y+58,14,c(W),{align:'center',literal:true});
 }
}
const DOOR_KEYS=Object.keys(D.defaults).filter(k=>/^hudDoor/.test(k));
// a screen of its own (1.3.34): settings per driver, the greeting and the goodbye, each on / off
const DRIVER_ITEM={key:'driverProfiles',label:'Settings per driver',type:'action'};
// Vehicle alerts (vehicle-alerts.js): kept outside app.json, like the turn signals.
const ALERT_KEYS=Object.keys(D.defaults).filter(k=>/^hudCarAlert/.test(k));
const ALERT_ITEM={key:'hudCarAlerts',label:'Vehicle alerts',type:'choice',options:[['off',tr('Off')],['speed',tr('Speeding')],['school',tr('School zone')],['camera',tr('Speed camera')]].concat([['speed','Speeding','school','School zone'],['speed','Speeding','camera','Speed camera'],['school','School zone','camera','Speed camera']].map(([a,x,b,y])=>[a+'+'+b,tr(x)+' · '+tr(y)]),[['all',tr('Show all')]])};
// Screens whose buttons are the cursor's stops (layoutActions).
// The design picker (1.3.48): the default design's two alert styles first, as Redline layouts ('Jam' layouts), then
// the Redline app layouts; a design chosen, then its auxiliary values (or none)
const JAM={'jam-bar':'Jam top alert bar','jam-circle':'Jam circle alert'};
function designList(display,cfg){return Object.keys(JAM).concat(RL.stylesFor(display,cfg));}
// the design's name for a Position / size menu row
const cfgHmi=cfg=>cfg.bcHmi==='ID8'?'ID8':'ID7';
const n0=(cfg,d)=>cfg[d+'Design']==='rl-none';   // no layout chosen
function designName(cfg,display){const n=designNow(cfg,display);return JAM[n]?tr(JAM[n]):RL.NAMES[n]?tr(RL.NAMES[n]):tr('Default design');}
function designNow(cfg,display){return RL.active(cfg,display)?RL.style(cfg,display):cfg[display+'AlertStyle']==='circle'?'jam-circle':'jam-bar';}
const SUB_BACK=['zoomCal','helper','auxMode','auxSelect','design','rlDesign','myPic','myPicQr','gong','greetSounds','layout','layoutPresets','position','arTurn','favView','laneMore','headwayCar'];
const MUSIC_LOOKS=[['full','Whole cover'],['title','Cover|+ title'],['cover','Small cover|+ two lines'],['big','One line|+ title'],['lines','Three lines'],['only','Lyrics only,|very big']],
 CLUSTER_MUSIC_LOOKS=[['fill','Whole cover'],['cover','Small cover|+ three lines'],['words','Lyrics only,|very big']],
 NO_LYRICS=[['title','Cover|+ title'],['full','Whole cover'],['name','Title only']],TINTS=[['off','Off'],['line','Song line'],['words','Line + lyrics']],CLUSTER_NO_LYRICS=[['fill','Whole cover'],['cover','Small cover|+ title'],['name','Title only']];
const WHEN=require('./when').when,ZM=require('./zoom-map');
const ACTION_SCREENS=['overlap','carGap','carPhone','carNavs','shiftGoal','featList','laneLook','zoomMap','zoomCal','phoneApp','carAlerts','carCams','carCamsQr','carCamsFile','hudCutin','hudVru','helper','phoneGet','lyrics','lyricsMore','lyricsNone','rest','battery','dpf','ice','tpms','warm','pdc','accHud','light','place','layout','layoutPresets','turn','navColor','navDest','door','driver','navMode','position','arTurn','headway','headwayCar','bcCheck','deco','copyTo','myPic','myPicQr','laneLines','laneMore','navShare','qrLogs','launch','setupOut','setupIn','report'];
// The BC button check (bc-diag.js, 1.3.39): what the car sends when BC is pressed; main.js sets page.bcDiag
const BCCHECK_ITEM={key:'bcCheck',label:'BC button check',type:'action'};
// Following the BC button (bc-follow.js, 1.3.40): main.js sets page.bcFollow
const BC=require('./bc-follow');
// The HUD headway badge (1.3.37): a screen of its own; its settings kept outside app.json
const HEADWAY_ITEM={key:'hudHeadway',label:'Lead-car headway',type:'action'};
// (1.6.63, the user: three looks, each a picture card) the lane lines off, or on in a look (hudLaneLook)
const LANE_LOOKS=[['off','Off'],['basic','Basic'],['plus','Basic+'],['8bit','8-bit']];
// the cards' pictures, drawn once for each colour chosen (a bend to the left, a car close ahead); null: a canvas without pictures
const LANE_PICS={};
function lanePic(look,cfg){
 const own=look==='8bit',key=[look,own?'':cfg.hudLaneSurface,own?'':cfg.hudLaneCars,cfg.hudLaneClosing].join('|');
 if(LANE_PICS[key]===undefined){let im=null;try{const l={type:'dashed',color:'white'};
  im=require('./lane-lines').draw({wide:true,left:l,right:l,levels:{left:'ok',right:'ok'},lead:{gap:15,level:'red',type:3,closing:cfg.hudLaneClosing==='off'?null:-12},look,bend:look==='basic'?0:-34,surface:own||cfg.hudLaneSurface!=='green'?'dark':'green',cars:!own&&cfg.hudLaneCars==='white'?'white':'grey'},300,126);im={d:Uint8ClampedArray.from(im.d),w:im.w,h:im.h};}catch(e){}
  Object.keys(LANE_PICS).filter(k=>k.split('|')[0]===look).forEach(k=>delete LANE_PICS[k]);LANE_PICS[key]=im;}
 return LANE_PICS[key];
}
// (1.6.68, the user's photo: the cards empty in the car) a drawn picture on black. The car's canvas is the renderer's recorder
// (kit/record.js): no drawImage, its blit takes only layers, and the Store's renderer drops pixel images, so there the
// picture is rectangles of one colour (3 bits less a channel, merged down as well as across) in a layer kept by key
function picture(cv,key,im,x,y){
 if(typeof cv.drawImage==='function'){cv.drawImage(im.d,im.w,im.h,x,y,im.w,im.h);return;}
 cached(cv,'pic|'+key,x,y,im.w,im.h,(c,px,py)=>{const W=im.w,H=im.h,d=im.d,g=new Int32Array(W*H);
  for(let i=0,k=0;i<g.length;i++,k+=4){const a=d[k+3]/255;g[i]=a?((d[k]*a)&248)<<16|((d[k+1]*a)&248)<<8|((d[k+2]*a)&248):0;}
  for(let r=0;r<H;r++)for(let q=0;q<W;q++){const v=g[r*W+q];if(!v)continue;let e=q+1,z=r+1;while(e<W&&g[r*W+e]===v)e++;
   down:for(;z<H;z++)for(let t=q;t<e;t++)if(g[z*W+t]!==v)break down;
   for(let n=r;n<z;n++)g.fill(0,n*W+q,n*W+e);c.fillRect(px+q,py+r,e-q,z-r,[v>>16,v>>8&255,v&255,255]);}});
}
// (1.8.9) the lead-car headway with each car, in the usual colour chosen, for its cards
const HEADWAY_CARS=[['new','Shaded'],['old','Earlier'],['flat','Single colour'],['basic','Lane Basic'],['plus','Lane Basic+'],['8bit','Lane 8-bit']],HEADWAY_PICS={};
function headwayKey(look,cfg){return look+'|'+cfg.hudHeadwayColor+(cfg.hudHeadway==='detail'?'|detail':'');}
function headwayPic(look,cfg){const key=headwayKey(look,cfg);
 if(HEADWAY_PICS[key]===undefined){let im=null;try{const H=require('./headway-overlay');im=H.draw(H.looked({gap:36,headway:1.8,closing:null,level:'ok'},{hudHeadwayColor:cfg.hudHeadwayColor,hudHeadwayLook:look}),cfg.hudHeadway==='detail'?'detail':'simple',204,109);const d=Uint8ClampedArray.from(im.d);for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;d[i]*=a;d[i+1]*=a;d[i+2]*=a;d[i+3]=255;}im={d,w:im.w,h:im.h};}catch(e){}HEADWAY_PICS[key]=im;}
 return HEADWAY_PICS[key];}
// the cluster's Lane lines layout as a picture, for its card and its screen's menu
const laneKey=cfg=>[cfg.clusterAuxConfig,require('./strings').language(),cfg.clusterLaneLook,D.sidesOn(cfg),cfg.hudLaneSurface,cfg.hudLaneCars,cfg.hudLaneClosing].join('|'),FACE_PICS=new Map();
const CLUSTER_SAMPLE={boost:0.8,oil:96,coolant:92,gearbox:81,outside:18,clock:'10:08',batteryCharge:78,hvCharge:72,phoneCharge:62,dpfSoot:18.4,dpfKm:312,batteryVoltage:14.2,economy:11.2,avgSpeed:62,gLat:0.3,gLong:-0.25,gforce:0.39};
function clusterLanePic(cfg,w,h){
 const key=[laneKey(cfg),w,h].join('|');if(!FACE_PICS.has(key)){if(FACE_PICS.size>=8)FACE_PICS.clear();let im;
  try{im=new (require('./kit/canvas').Canvas)(w,h);im.clear([0,0,0,255]);RL.paint(im,{config:Object.assign({},cfg,{clusterDesign:'rl-lanes'}),gear:'D4',rpm:4300,torqueNm:250,powerPS:160,aux:CLUSTER_SAMPLE},w/RL.IW,0,0,0,'cluster');}catch(e){im={d:new Uint8ClampedArray(4),w:1,h:1};}
  FACE_PICS.set(key,{d:Uint8ClampedArray.from(im.d),w:im.w,h:im.h});}
 return FACE_PICS.get(key);
}
// the features' screens whose settings each HUD screen keeps for itself (bc-features.js keys)
const APART_NOTE=['overlap','light','weather','warm','tpms','ice','rest','battery','dpf','msg','music','pdc','carAlerts','laneLines','laneMore','headway','headwayCar','turn','door','navMode','navDest','navColor','zoomMap'];
const ZOOM_ITEM={key:'hudZoomMap',label:'Turn zoom map',type:'action'},ZOOM_KEYS=['zoomMapNavA','zoomMapNavC','zoomMapLink','zoomMapCal','zoomMapRate','zoomMapPageUntil','zoomMapCalUntil','zoomMapCalSize','zoomMapTestNear'];   // (1.7.46)
const LANE_ITEM={key:'hudLaneLines',label:'Lane lines',type:'action'};
const LIGHT_ITEM={key:'hudTrafficLight',label:'Traffic light',type:'action'};
// (1.4.32) the HUD weather badge: off / always / when it changes
const WEATHER_ITEM={key:'hudWeather',label:'Weather',type:'action'};
// (1.6.6) engine warm-up: the badge, the oil temperature it ends at, the rpm advised meanwhile
const WARM_ITEM={key:'hudWarm',label:'Engine warm-up',type:'action'};
// (1.6.7) tyre pressure alert: on / off, the unit, the limit, always or 10 s
const TPMS_ITEM={key:'hudTpms',label:'Tyre pressure alert',type:'action'};
const ICE_ITEM={key:'hudIce',label:'Ice warning',type:'action'},REST_ITEM={key:'hudRest',label:'Rest alert',type:'action'},BATTERY_ITEM={key:'hudBattery',label:'Battery low',type:'action'},DPF_ITEM={key:'hudDpf',label:'DPF regeneration',type:'action'},DPF_PAGE_MS=30*60000;
// (1.6.119, the user) the cut-in and pedestrian / cyclist warnings among the danger alerts, each on / off with its sound
const ROAD_ITEMS={hudCutin:{key:'hudCutin',label:'Cut-in',type:'action',sound:'soundCutin'},hudVru:{key:'hudVru',label:'Pedestrian / cyclist',type:'action',sound:'soundVru'}};
// (1.5.53, the user) the music line on the HUD: off / on, its Position / size
const MSG_ITEM={key:'hudMsg',label:'Phone link',type:'action'};
// (1.6.83, the user: "put what is linked with the phone there") what the phone may show on the HUD, each switched on its own
const LINKS=[['linkKakao','KakaoTalk'],['linkSms','Text'],['linkTel','Call'],['linkWeather','Weather'],['linkBattery','Phone battery']];
const MUSIC_ITEM={key:'hudMusic',label:'Music',type:'action'};
// (1.4.45, the user) the parking radar: on / off, what it does, the helper's values now, its Position / size
const PDC_ITEM={key:'hudPdc',label:'Parking radar',type:'action'};
// (1.4.41) the alerts' sounds, one screen: each on / off and Listen (the sound itself set by the user's choice)
// (1.7.58, the user) on the hour: a sound, and the colour of a clock that is shown (hour-chime.js)
const PLACE_RETURNS=['zoomReturn','msgReturn','pdcReturn','musicReturn','dangerReturn','roadReturn','restReturn','batteryReturn','dpfReturn','iceReturn','tpmsReturn','warmReturn','weatherReturn','accReturn'];
const HOUR_ITEM={key:'hourAlert',label:'On the hour',type:'action'};
const SOUND_ITEM={key:'alertSounds',label:'Alert sounds',type:'action'};
const ALERT_SOUNDS=[['soundDoor','Door open while driving (repeats)'],['soundBlind','Blind spot warning (red)'],['soundLightGo','Green light Go'],['soundLeadGo','Lead car moving off'],['soundCutin','Cut-in'],['soundVru','Pedestrian / cyclist'],['soundLane','Over the lane line (red)'],['soundHeadway','Headway red'],
 // (1.6.8) the danger alerts
 ['soundTpms','Tyre pressure low'],['soundIce','Ice warning'],['soundRest','Rest alert'],['soundBattery','Battery low'],
 // (1.7.58)
 ['soundHour','On the hour']];
const MF=require('./mode-fav');
const SP=require('./spread'),PS=require('./phone-screens'),BF=require('./bc-features');
// (1.6.80) the favourite the drive mode now uses on a display, for the "now" lines
const favNow=(s,d)=>{const n=s&&s.modeFav&&s.modeFav[d];return n?tr('Favorite')+' '+n+' '+tr('in use in this drive mode')+' · ':'';};
const MODE_LABELS={sport:'Sport',comfort:'Comfort',eco:'Eco',other:'Other modes'};
const HEADWAY_KEYS=Object.keys(D.defaults).filter(k=>/^hudHeadway/.test(k)||/^hudLaneLines(Offset|Scale|Hidden)/.test(k));   // (1.5.95) the lane lines' own place and size with them
const LAUNCH_KEYS=Object.keys(D.defaults).filter(k=>/^hudLaunch/.test(k));
const LIGHT_KEYS=Object.keys(D.defaults).filter(k=>/^hud(Light|TrafficLight|YieldAcc|Acc|Weather|Warm|Tpms|Ice|Danger|Rest|Battery|Dpf|Cutin|Vru|BadgeBox|Msg|Music|ArNav|ArPlace|Pdc|Dest|ZoomMap)/.test(k));
const NAV_COLOR_LABELS={orange:'Orange',green:'Green',blue:'Blue',white:'White',lime:'Neon'};
const TURN_STYLE_LABELS={arrow:'Default arrow',chevron3:'<<<  >>>',chevron:'<  >'},TURN_COLOR_LABELS={green:'Green',blue:'Blue',orange:'Orange'};
// (1.5.4 fix) the navigation parts' width / height (display-config STRETCH, since 1.4.15) kept too: a NAV slot, a favourite
// and a driver's setup left them out, so loading one kept the widths / heights set now
const NAV_STRETCH=['hudNav','hudText','hudLanes','hudDest'].reduce((a,p)=>a.concat([p+'ScaleX',p+'ScaleY']),[]);
const FAV_EXTRA=['clockZone','hudDesign','clusterDesign','shiftGoal','shiftAtEco','shiftAtAccel','clusterYieldGuidance','clusterYieldAcc','hudHideWaze','hudCarCams','hudRlLayouts','clusterRlLayouts','navTextColor','bcHmi','bcPages','bcHudPages','bcStart',
 // (1.3.106) the options added since that a favourite left out: drive-mode display, BC follow, lane lines, the 3D icons, the
 // next-turn box's place, the calm clock's tone, the greetings, My picture's GIFs (checks, logs and the car's state stay out)
 'hudModeSetup','clusterModeSetup','bcFollow','hudLaneLines','hudLaneModes','hudLaneLook','hudLaneSurface','hudLaneCars','hudLaneArrows','hudLaneClosing','hudLaneSides','hudLaneSensitivity','clusterLaneLook','clusterLaneSides','clusterLaneSidesOwn','navArrowStyle','navSteps','navNear','navReroute','navThen','calmTone','greetHello','greetBye','greetBrief','greetPlan','myPicIds','musicLook','clusterMusicLook','musicNone','clusterMusicNone','musicTint','lyricsShift'].concat(NAV_STRETCH,DOOR_KEYS,HEADWAY_KEYS,LAUNCH_KEYS,LIGHT_KEYS).concat(TURN_KEYS,ALERT_KEYS);
function favKeys(schema){const skip=k=>k==='appEnabled'||k==='layoutPreview'||/LayoutSlot\d|^favorite\d|^_/.test(k);return schema.map(s=>s.key).concat(FAV_EXTRA,Object.keys(DEFAULTS).filter(k=>/^(hud|cluster)Rl/.test(k))).filter((k,i,a)=>!skip(k)&&a.indexOf(k)===i);}
// (1.6.110, the user) a phone's calls, KakaoTalk and texts on the HUD, each on / off, too. Always written down in a favourite,
// on as well: one saved before has none of them and leaves them as they are set. (1.7.10, the user: "working like the other features")
// each driver's own and part of a reset too; a driver kept before starts with what was set for all (driver-profiles.js migrate).
const FAV_LINKS=['linkTel','linkKakao','linkSms'],linkOf=v=>v==='off'?'off':'on';
// Settings per driver (driver-profiles.js): the whole setup a favourite keeps, plus the favourites themselves, so each
// driver has their own five favourites.
// (1.3.16: the Position / size save slots of the HUD, cluster and NAV tabs too.)
function driverKeys(schema){const own=[];for(let n=1;n<=FAV_COUNT;n++)own.push('favorite'+n);['hud','cluster','nav'].forEach(d=>{for(let i=1;i<=3;i++)own.push(d+'LayoutSlot'+i);});return favKeys(schema).concat(FAV_LINKS,own);}
// (1.6.105) the HUD layouts whose large figures are their own (seven-segment, coloured) or that have none
const NO_NIXIE=['classic','compass','arnav'];
const SLOT_COUNT=3,FACE_KEY=/^(hud|cluster)(RlNav|RlClock|RlSpeed|RpmGauge|Gear|Alert|AuxLeft|AuxRight|RpmValue|Mark|MarkTop|MarkBottom|Aux|RlCar|RlCarPic|RlGear|RlMode|RlAlert|RlRpm|RlGauge|RlGMeter|RlTemp|RlRead|RlReadA|RlReadB|RlReadC|RlReadD|RlMark|RlNixie|RlOld|RlCalmSpeed|RlCalmGauge)(OffsetX|OffsetY|WidthScale|HeightScale|Hidden|LineHidden)$/;
const NAV_KEYS=['hudNavOffsetX','hudNavOffsetY','navUniformScale','hudNavWidthScale','hudNavHeightScale','hudTextOffsetX','hudTextOffsetY','hudTextScale','hudLanesOffsetX','hudLanesOffsetY','hudLanesScale','hudNavHidden','hudTextHidden','hudLanesHidden','hudDestOffsetX','hudDestOffsetY','hudDestScale','hudDestHidden'].concat(NAV_STRETCH);
function layoutKeys(tab,schema){
 const name=tab===3?'nav':tab===2?'cluster':'hud',known=new Set(schema.map(s=>s.key));
 const keys=name==='nav'?NAV_KEYS.concat(ALERT_KEYS.filter(k=>k!=='hudCarAlerts')):Object.keys(DEFAULTS).filter(k=>{const m=FACE_KEY.exec(k);return m&&m[1]===name;}).concat([name+'OffsetX',name+'OffsetY',name+'WidthScale',name+'HeightScale'],name==='hud'?['hudAuxTextOffsetY']:[]);
 // Redline layout elements are kept outside the schema (like hudDesign).
 return keys.filter((k,i,a)=>(known.has(k)||/^(hud|cluster)Rl/.test(k)||/^hud(CarAlert|Dest)/.test(k)||NAV_STRETCH.includes(k))&&a.indexOf(k)===i);
}
// Comfort / Eco shift alert RPM: kept outside app.json (like clockZone) so the Store templates stay valid.
// The two shift alert rows are named for the modes they apply to (Shift alert RPM keeps its app.json key).
const ROW_LABELS={engineProfile:'Vehicle type',shiftGoal:'Shift alert (S · M gears)'};
// 1.3.97: the cluster gives way while the car's cruise control (ACC) display shows (the helper 0.7.0 reads it)
// (1.4.11, the user's car: with ACC on the cluster's centre turned to the car's Assist view, Redline not seen with "Do
// not yield") what a choice screen says under its options
const CHOICE_NOTES={hudCarCams:['Cameras facing the other way are left out where that is known (78 % of the list).','Quiet: one not known shows only while you are over the limit.'],hudCarAlertClear:['While a vehicle alert (speeding, school zone, speed camera) shows, the HUD features under it are hidden.','The turn signals and the blind spot warning still show.'],clusterYieldAcc:['Do not yield: Redline keeps its place, but a car that turns the cluster\'s centre to its Assist view with ACC on shows that instead.','Redline is then not seen whatever this says: in the car\'s settings, keep the cluster\'s centre on the map (no Assist view on its own).']};
const ACC_ITEM={key:'clusterYieldAcc',label:'Cluster · yield to cruise control',type:'choice',options:[['on',tr('Yield while the ACC display shows')],['off',tr('Do not yield')]]};
// 1.3.98: the Redline HUD hides Waze on Map's HUD map under it (in Sport by default)
const WAZE_ITEM={key:'hudHideWaze',label:'HUD · hide Map',type:'choice',options:[['sport',tr('In Sport only')],['always',tr('Whenever the Redline HUD shows')],['off',tr('Do not hide')]]};
// 1.3.99: speed cameras in the vehicle alerts: the navigation's own events only, or also the public camera list
// (1.6.4, the user) while a vehicle alert shows: the HUD features under its badge hidden (not the turn signals or the blind spot)
const ALERT_CLEAR_ITEM={key:'hudCarAlertClear',label:'Vehicle alerts first',type:'choice',options:[['on',tr('Hide what is under the alert')],['off',tr('Show everything')]]};
// (1.7.93) the alerts that hide what is under them: [setting, name, what is in it, the badge's border]
const OVERLAP_AT='What it hides under it, its border: Alerts → Overlap and border';
const OVERLAP=[{key:'hudDangerHides',name:'Danger alerts',box:'danger',of:()=>['Cut-in · pedestrian · pressure · ice · warm-up · rest · battery'].concat(D.isDiesel()?'DPF':[]),n:()=>D.isDiesel()?8:7},{key:'hudCarAlertClear',name:'Vehicle alerts',box:'car',of:()=>['Speeding','School zone','Speed camera']},
 {key:'hudDoorClear',name:'Door-open warning',of:()=>['Door','Hood','Trunk']},{key:'hudPdcClear',name:'Parking radar',of:()=>[]}];
const NAV_DEST_ITEM={key:'navDest',label:'Turn after next · destination',type:'action'};
const CAMS_ITEM={key:'hudCarCams',label:'Speed cameras',type:'choice',options:[['db',tr('Navigation + public camera list')],['quiet',tr('Navigation + camera list, quiet')],['nav',tr('Navigation only')]]};
// 1.3.100: QR log collection: both logs to a phone (the helper's page), the warning recording, Save a miss, Delete logs
// (1.3.109) Position / size: every size 50-150 % (1.4.13: 50-200 %)
const SIZE_LO=50,RATIO=1.3;   // (1.6.79) the largest: D.sizeMax, 200 %, 400 % on the smaller HUD
const QRLOG_ITEM={key:'qrLogs',label:'QR log collection',type:'action'};
// (1.4.8, the user) the HUD giving the stock ACC its place, last on the HUD tab (under HUD · hide Map)
// (1.4.18) the ACC as the background app reads it, with the bytes read (00 00 00 off on the car it was tried on)
// (1.7.62, the user) nothing received is not 'off': said apart, and whether the car offers it
const ACC_PLACE='Its place and size are set in Car settings',ACC_WHERE='Basic settings → Car settings → HUD and cluster → Stock ACC area';
function accText(a){return !a||!a.asked?tr('ACC not read'):a.helper!=='connected'?tr('ACC: helper not connected'):!a.on&&!a.raw?tr(a.offered===false?'No ACC signal: this car does not offer it':'No ACC signal: nothing received yet'):tr(a.on?'ACC on':'ACC off')+(a.raw?' ('+a.raw+')':'');}
const PLACE_ITEMS={hudPlace:{key:'hudPlace',label:'HUD position / size',type:'action'}};
// the HUD's own parts in one Position / size screen (HUD features): turn signals, blind spot, door, headway, 0-100, navigation
const {FEATURE_PARTS,featureOn,partOn,switched,rectOf}=require('./arrange-boxes');
// (1.6.43, the user) one choice instead of the two shift rpm numbers; the points are shift-alert.js's, by the vehicle type
const SHIFT_ITEM={key:'shiftGoal',label:'Shift alert (S · M gears)',type:'choice',options:[['eco',tr('Fuel economy')],['accel',tr('Acceleration')],['off',tr('Off')]]};
const shiftText=cfg=>{const o=SHIFT_ITEM.options.find(x=>x[0]===cfg.shiftGoal)||SHIFT_ITEM.options[1];return o[1]+(cfg.shiftGoal==='off'?'':' · '+cfg.shiftRpm+' rpm');};
function options(item,cfg){
 if(!item)return [];
 if(item.type==='bool')return [[false,'Off'],[true,'On']];
 // BC mode (1.3.42): one more choice on the cluster's RPM rows (the value outside app.json's list, as the host keeps it)
 if(item.type==='choice')return /(Cluster|Hud)Output$/.test(item.key)?(item.options||[]).concat([['bc',tr('BC mode')]]):item.options||[];
 const range=PROFILES[cfg.engineProfile]&&PROFILES[cfg.engineProfile].ranges[item.key];
 return (item.steps||[]).filter(v=>!range||!v||v>=range[0]&&v<=range[1]).map(v=>[v,v===0?'Preset default':String(v)+' '+(item.unit||'')]);
}
// On the car (a recorded frame) a design preview is recorded once as a layer the renderer keeps, and only
// drawn again when what it shows changes; the settings screen repaints twice a second and on every press.
// draw(c,x,y) paints at x, y; key covers everything it depends on. Other canvases draw it directly.
// (1.5.19, the user: keep the layout pictures, draw them again less) a layout picture's key: only what it can show, its
// display's own settings (hud... or cluster...) and the engine's, not every setting: before, any change anywhere (another
// display, the app's bookkeeping) drew all 21 again as new layers (the kit keeps up to 120)
// (1.5.20, the user: the app closes while going back and forth in the settings) the layout list's pictures are drawn from a
// fixed sample, not the settings now: before, any change on a display drew its 20-25 pictures again (the HUD's and cluster's
// painters in the settings screen, about 40 MB more rss after a few rounds on a PC: 64 -> 106 MB, never given back), so a
// picture is drawn once a language and kept. The pictures show each layout's look, not its places or chosen readouts.
let previewBaseCfg=null;
function previewBase(){if(!previewBaseCfg){const g=JSON.stringify({mode:'gauges',items:['boost','oil']});previewBaseCfg=effective({hudAuxConfig:g,clusterAuxConfig:g});}return previewBaseCfg;}
function cached(cv,key,x,y,w,h,draw){
 if(typeof cv.words!=='function'||typeof cv.blit!=='function'||typeof G.layer!=='function'){draw(cv,x,y);return;}
 const L=G.layer('redline-preview|'+key,Math.ceil(w),Math.ceil(h),r=>draw(r,0,0),cv.textScale||1);cv.blit(L,x,y);
}
function vector(cv,x,y,s){
 return {art:(n,a,b,w,h,o)=>require('./hud-art').paint(cv,n,x+a*s,y+b*s,w*s,h*s,o),text:(v,a,b,z,c,o)=>cv.text(v,x+a*s,y+b*s,z*s,c,o),textWidth:(v,z,o)=>cv.textWidth(v,z*s,o)/s,
  line:(a,b,c,d,w,k)=>cv.line(x+a*s,y+b*s,x+c*s,y+d*s,w*s,k),polyline:(p,w,c)=>cv.polyline(p.map(v=>[x+v[0]*s,y+v[1]*s]),w*s,c),
  quad:(p,c)=>cv.quad(p.map(v=>[x+v[0]*s,y+v[1]*s]),c),arc:(a,b,r0,r1,f,l,c)=>cv.arc(x+a*s,y+b*s,r0*s,r1*s,f,l,c),
  fillRect:(a,b,w,h,c)=>cv.fillRect(x+a*s,y+b*s,w*s,h*s,c),roundRect:(a,b,w,h,r,c)=>cv.roundRect(x+a*s,y+b*s,w*s,h*s,r*s,c),
  // (1.5.25) the Glow arrows' strokes and fills (nav-glow.js)
  stroke:(p,w,c)=>cv.stroke(p.map(v=>[x+v[0]*s,y+v[1]*s]),w*s,c),fill:(p,c)=>cv.fill(p.map(v=>[x+v[0]*s,y+v[1]*s]),c),circle:(a,b,r,c)=>cv.circle(x+a*s,y+b*s,r*s,c),
  // an image as rectangles: each run of same-colour pixels in a row is one rectangle, not one per pixel
  blit:(im,a,b)=>{const D=new Uint32Array(im.d.buffer,im.d.byteOffset,im.d.length>>2);for(let row=0;row<im.h;row++){let col=0;while(col<im.w){const v=D[row*im.w+col];let end=col+1;while(end<im.w&&D[row*im.w+end]===v)end++;
   if(v>>>24){const p=(row*im.w+col)*4;cv.fillRect(x+(a+col)*s,y+(b+row)*s,(end-col)*s,s,[im.d[p],im.d[p+1],im.d[p+2],im.d[p+3]]);}col=end;}}}};
}
// the HUD arrangement's buttons are narrow: shorter names there
const CHIP_NAMES={Turn:'Signals both',TurnLeft:'Signal left',TurnRight:'Signal right',Dest:'Distance to go',Blind:'Blind spot both',BlindLeft:'Blind spot left',BlindRight:'Blind spot right',Door:'Door open',Headway:'Headway',ArPlace:'AR place name'},CHIP_SHORT={'Whole layout':'Whole','All readouts':'Readouts all'};
// (1.6.89) with the M mark there can be 12 in the row: these two only that narrow
// (1.7.11, the user, from a mock-up: "the guidance together under its name, and the danger alerts") the HUD arrangement's features by
// kind, as the menus group them (the traffic light with the guidance; the user's, 1.7.2; the engine warm-up is one of the danger alerts).
// Three rows of ten cells; a group beside another has its name in a cell of its own
const FEAT_ROWS=[[['Navigation',['Direction','Text','Lanes','Dest','Light','ZoomMap']],['Danger alerts',['Danger','CarAlert','Door']]],
 [['Drive assist',['Turn','TurnLeft','TurnRight','Blind','BlindLeft','BlindRight','Headway','LaneLines','Acc','Pdc']]],[['Others',['Launch','Weather','Music','Kakao','Sms','Tel']]]];
const CHIP_TIGHT={'Gearbox mode':'Gear mode','G-force meter':'G meter'};
// (1.8.12, the user: the CPU) a page with a QR code is drawn twice a second: the code made once for each address, the last four kept
const QR_KEPT=new Map();
function qrOf(url){let c=QR_KEPT.get(url);if(!c){c=require('./kit/qr').encode(Buffer.from(url),{ecl:'M'});if(QR_KEPT.size>=4)QR_KEPT.delete(QR_KEPT.keys().next().value);QR_KEPT.set(url,c);}return c;}
class SettingsPage{
 constructor(settings,changed,version){this.settings=settings;this.changed=changed||(()=>{});this.version=version;this.tab=0;this.focus=0;this.open=null;this.choice=0;this.layoutPart=0;this.layoutParam=0;this.draft=null;this.layoutActions=[];this.layoutSelected=new Set();this.arrangeReset=null;this.deco=null;}
 // (1.5.20) while a frame is drawn the settings do not change, so config() (about 500 keys) is worked out once per frame:
 // the layout list's buttons asked for it 24 times a frame (~11.5 ms on a PC, and the garbage that goes with it)
 config(){return this._frameCfg||this.configNow();}
 configNow(){const raw={};this.settings.schema.forEach(s=>{raw[s.key]=this.settings.get(s.key);});['clockZone','layoutPreview','hudAnimation','hudDesign','clusterDesign','clusterLaneLook','clusterLaneSides','clusterLaneSidesOwn','shiftGoal','shiftAtEco','shiftAtAccel','clusterYieldGuidance','clusterYieldAcc','hudHideWaze','hudCarCams','hudRoadAlerts','roadLog','roadLogMissAt','logClearAt','gifPageUntil','camPageUntil','screenPageUntil','gongTestAt','gongListAt','gongTestId','greetSoundHello','greetSoundHelloId','greetSoundBye','greetSoundByeId','soundDoor','soundDoorId','soundBlind','soundBlindId','soundLightGo','soundLightGoId','soundLeadGo','soundLeadGoId','soundCutin','soundCutinId','soundVru','soundVruId','soundLane','soundLaneId','soundHeadway','soundHeadwayId','soundTpms','soundTpmsId','soundIce','soundIceId','soundRest','soundRestId','soundBattery','soundBatteryId','soundHour','soundHourId','hourClock','navShare','navLog','electricCheck','launchBest','launchRuns','navTextColor','greetHello','greetBye','greetBrief','greetPlan','linkKakao','linkSms','linkTel','linkWeather','linkBattery','musicUsbMore','musicLook','clusterMusicLook','musicNone','clusterMusicNone','musicTint','lyricsShift','lyricsSongAt','lyricsFetchAt','lyricsClearAt','navReroute','navThen','hudNavThen','myPicIds','navProbeLog','positionCheck','arTurnCheck','powerCheck','probeLog','economyCheck','wiperCheck','calmTone','hudLaneLines','hudLaneModes','hudLaneLook','hudLaneSurface','hudLaneCars','hudLaneArrows','hudLaneClosing','hudLaneSides','hudLaneSensitivity','navArrowStyle','navSteps','navNear','navShare','hudModeSetup','clusterModeSetup','bcFollow','bcHmi','bcPages','bcHudPages','bcStart','bcIndex','bcCluster','bcClusterMap','eveningMode'].concat(ZOOM_KEYS,RL_KEYS,TURN_KEYS,ALERT_KEYS,DOOR_KEYS,HEADWAY_KEYS,LAUNCH_KEYS,LIGHT_KEYS).forEach(k=>{if(raw[k]===undefined)raw[k]=this.settings.get(k);});return effective(raw);}
 display(){return this.placeDisplay||(this.tab===2?'cluster':'hud');}
 // the tab a Position / size screen stands for: 1 HUD, 2 cluster, 3 the HUD's features (navigation and the lamps)
 layoutTab(){return this.placeDisplay?(this.layoutKind==='features'?3:this.placeDisplay==='cluster'?2:1):this.tab;}
 keys(){return this.tab===FAV_TAB||this.tab===LOCK_TAB?[]:this.sub&&SUBMENUS[this.sub]?SUBMENUS[this.sub].filter(k=>(k!=='hudDpf'||D.isDiesel())&&(!CAR.CLUSTER_ONLY.includes(k)||this.clusterShown())):this.groupKeys(this.tab);}
 onHome(){return !this.sub&&(this.tab===1||this.tab===2);}
 groupKeys(tab){return tab===1||tab===2?this.decoHome(tab):GROUPS[tab]||[];}
 item(){return this.itemOf(this.keys()[this.focus]);}
 itemOf(key){if(/^(mode|page|bc)-/.test(key))return {key,label:key,type:'action'};if(SUBMENU_ITEMS[key])return SUBMENU_ITEMS[key];const car=this.carItem(key);if(car)return car;if(key==='navDest')return NAV_DEST_ITEM;if(key==='hudZoomMap')return ZOOM_ITEM;if(key==='evening')return EVENING_ITEM;if(key==='phoneApp')return APP_ITEM;if(key==='setupHelper')return HELPER_ITEM;if(key==='turn')return TURN_ITEM;if(key==='hudHeadway')return HEADWAY_ITEM;if(key==='hudLaneLines')return LANE_ITEM;if(key==='hudTrafficLight')return LIGHT_ITEM;if(key==='hudWeather')return WEATHER_ITEM;if(key==='hourAlert')return HOUR_ITEM;if(key==='hudWarm')return WARM_ITEM;if(key==='hudTpms')return TPMS_ITEM;if(key==='hudIce')return ICE_ITEM;if(key==='hudRest')return REST_ITEM;if(ROAD_ITEMS[key])return ROAD_ITEMS[key];if(key==='hudBattery')return BATTERY_ITEM;if(key==='hudDpf')return DPF_ITEM;if(key==='hudMsg')return MSG_ITEM;if(key==='hudMusic')return MUSIC_ITEM;if(key==='hudPdc')return PDC_ITEM;if(key==='alertSounds')return SOUND_ITEM;if(key==='bcCheck')return BCCHECK_ITEM;if(key==='hudCarAlertClear')return ALERT_CLEAR_ITEM;if(key==='hudCarAlerts')return ALERT_ITEM;if(key==='driverProfiles')return DRIVER_ITEM;if(key==='hudDoorAlert')return DOOR_ITEM;if(key==='shiftGoal')return SHIFT_ITEM;if(key==='clusterYieldAcc')return ACC_ITEM;if(key==='hudHideWaze')return WAZE_ITEM;if(key==='hudCarCams')return CAMS_ITEM;if(key==='qrLogs')return QRLOG_ITEM;if(PLACE_ITEMS[key])return PLACE_ITEMS[key];if(['aux','design','layout'].includes(key))return {key,label:{aux:'Auxiliary information',design:'Design',layout:'Position / size'}[key],type:'action'};return this.settings.schema.find(s=>s.key===key);}
 // Keep Basic a normal tab, including repeated taps from older hosts.
 tapBasic(now){now=typeof now==='number'?now:Date.now();this.basicTaps=(this.basicTaps||[]).filter(t=>now-t<HIDDEN_MS);this.basicTaps.push(now);
  if(driveLockable()&&this.basicTaps.length>=3){this.basicTaps=[];this.lockOpen=true;this.selectTab(LOCK_TAB);return;}
  this.selectTab(0);}
 driveLockOn(){return driveLockable()&&this.settings.get('driveLock')!=='off';}
 moving(){const d=this.liveState&&this.liveState.driving;return !!(d&&typeof d.kmh==='number'&&d.kmh>=LOCK_KMH&&(typeof d.age!=='number'||d.age<=LOCK_FRESH_MS));}
 driveLocked(){return this.driveLockOn()&&this.moving();}
 // every input from main.js goes through here: nothing happens while locked, only a notice
 guard(fn){return (...a)=>{if(this.driveLocked()){this.lockSaid=Date.now();this.changed();return;}return fn(...a);};}
 setDriveLock(on){this.setHidden(0,on);}
 setHidden(row,on){const k=HIDDEN_KEYS[row];if(!k)return;this.settings.set(k,on?'on':'off');this.lockFocus=row*2+(on?0:1);this.changed();}
 // (1.6.2, the user) the rpm gauge's frames a second while the rpm moves: 15 / 20 (as before) / 25 / 30, in Hidden settings
 // (1.6.3, the user) the rpm gauge's steps: drawn again each 10 / 30 / 45 / 60 rpm (30 since 1.7.40, was 60)
 choiceOf(i){const c=HIDDEN_CHOICES[i],L=D[c[1]],v=Number(this.settings.get(c[0]));return L.includes(v)?v:c[2];}
 setChoice(i,v){const c=HIDDEN_CHOICES[i],L=c&&D[c[1]];if(!L||!L.includes(v))return;this.settings.set(c[0],v);this.lockFocus=6+i*4+L.indexOf(v);this.changed();}
 choiceStep(i,delta){const L=D[HIDDEN_CHOICES[i][1]],k=L.indexOf(this.choiceOf(i));this.setChoice(i,L[Math.max(0,Math.min(L.length-1,k+(delta>0?1:-1)))]);}
 rpmFrame(){return this.choiceOf(0);}
 setRpmFrame(v){this.setChoice(0,v);}
 rpmStep(){return this.choiceOf(1);}
 hiddenOn(row){return row===0?this.driveLockOn():this.settings.get(HIDDEN_KEYS[row])==='on';}
 // (1.4.54 / 1.5.0, Korean edition) the cluster display settings show only with Hidden settings -> Cluster settings menu on.
 // The tabs drawn are the visible ones; a tab bar index is mapped back.
 clusterShown(){return !hiddenCluster()||this.settings.get('clusterMenu')==='on';}
 visibleTabs(){const v=this.clusterShown()?[0,1,2,3,4]:[0,1,3,4];if(this.lockOpen&&driveLockable())v.push(LOCK_TAB);return v;}
 tapHud(){this.selectTab(1);}
 // the car's own CLUSTER bar button (RHMI, fixed in the Store template): nothing while the menu is hidden
 tapCluster(){if(this.clusterShown())this.selectTab(2);}
 // a press on the drawn tab bar (index among the visible tabs)
 tapTab(i){const t=this.visibleTabs()[i];if(t===undefined)return;if(t===0)this.tapBasic();else if(t===1)this.tapHud();else this.selectTab(t);}
 // (1.6.91, the check before the release) Phone link left by a tab, Home or another app too: the pairing ends with the screen
 dpfEnd(){if(this.settings.get('dpfPageUntil'))this.settings.set('dpfPageUntil',0);}
 zoomEnd(){['zoomMapPageUntil','zoomMapCalUntil'].forEach(k=>{if(this.settings.get(k))this.settings.set(k,0);});if(this.settings.get('zoomMapTestNear')==='on')this.settings.set('zoomMapTestNear','off');}
 endPairing(){this.dpfEnd();this.zoomEnd();if(this.settings.get('msgPageUntil'))this.settings.set('msgPageUntil',0);}
 // (1.7.75) left by a tab: no Position / size screen has a menu to come back to any more
 selectTab(i){PLACE_RETURNS.forEach(k=>{this[k]=false;});this.phoneEnd();this.helperLeave();this.endPairing();this.editLeave();if(this.favTry)this.endFavTry(false);if(this.gridOn){this.gridOn=false;this.settings.set('layoutPreview','');}if(this.open==='layout'||this.open==='layoutPresets'||this.open==='place'||this.settings.get('layoutPreview')){this.open=this.open==='place'?null:this.open;this.placeMode='off';this.setPreview(false);}this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.sub=null;this.tab=Math.max(0,Math.min(this.lockOpen&&driveLockable()?LOCK_TAB:FAV_TAB,i|0));if(this.tab===LOCK_TAB)this.lockFocus=0;this.favArmed=null;this.focus=0;this.open=null;this.deco=null;this.draft=null;this.choice=0;this.changed();}
 // The settings screen left without Back (Home, another app, screen off): end Position / size so its
 // preview never stays on the HUD or cluster.
 leave(){PLACE_RETURNS.forEach(k=>{this[k]=false;});this.phoneEnd();if(this.open==='helper'&&this.helper.step==='done')this.helperClose();this.endPairing();this.editLeave();if(this.open==='carPhone'||this.open==='phoneApp'){this.open=null;this.choice=0;}this.arrangeUndo=null;if(this.favTry)this.endFavTry(false);if(this.gridOn){this.gridOn=false;this.settings.set('layoutPreview','');}if(this.open==='place'){this.open=null;this.placeDisplay=null;this.placeMode='off';this.setPreview(false);}if(this.open==='layout'||this.open==='layoutPresets'){this.placeDisplay=null;this.placeMode='off';this.setPreview(false);this.open=null;this.layoutKind=null;this.draft=null;this.resetArmed=false;this.presetMessage='';this.choice=0;this.changed();}else if(this.settings.get('layoutPreview'))this.setPreview(false);}
 back(){if(this.favTry&&!this.open)this.endFavTry(false);if(this.gridOn){this.gridOn=false;this.settings.set('layoutPreview','');}
  if(!this.open&&this.sub){const k=this.sub,up=SUB_PARENT[k]||null;this.sub=up;this.focus=Math.max(0,(up?SUBMENUS[up]:this.groupKeys(this.tab)).indexOf(k));this.changed();return;}
  // following the BC button: its check and a page's setup (auxiliary values, then design) come back to its screen
  // a BC page's last step, Position / size: leaving it keeps the page's setup, positions and sizes too (1.3.41)
  if(this.bcEdit&&this.open==='layout'&&(!this.layoutKind||this.arranging())){this.layoutKind=null;this.bcCancel();return;}   // (1.6.22, the user: Back cancels; Done keeps it)
  // (1.3.109) from a Position / size screen back to its menu; from the menu back to Basic (the preview ends)
  // (1.4.37) the sound test back to Settings per driver
  if(this.open==='helper'){this.helperBack();return;}
  if(this.open==='myPicQr'){this.open='myPic';this.choice=0;this.myPicList();this.changed();return;}
  if(this.open==='msg'){if(this.settings.get('layoutPreview'))this.settings.set('layoutPreview','');}
  if(this.open==='phoneApp'||this.open==='carPhone')this.settings.set('msgPageUntil',0);
  if(this.open==='dpf')this.dpfEnd();
  if(this.open==='zoomCal')this.zoomEnd();   // (1.7.74) back to its row in Car settings
  if(this.open==='zoomMap')this.zoomEnd();
  if(this.placeDisplay&&this.open==='layout'&&this.zoomReturn){this.zoomReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='zoomMap';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.open==='phoneGet'){this.phoneClose();return;}
  if(this.open==='setupOut'||this.open==='setupIn'){this.settings.set('setupPageUntil',0);this.open=null;this.focus=FAV_COUNT*FAV_COLS+(this.setupFrom|0);this.changed();return;}
  if(this.open==='carCamsQr'||this.open==='carCamsFile'){this.settings.set('camPageUntil',0);this.camArmed=0;this.open='carCams';this.choice=0;this.changed();return;}
  if(this.open==='report'){this.settings.set('reportPageUntil',0);this.open='qrLogs';this.choice=0;this.changed();return;}
  if(this.open==='lyricsMore'&&this.sub){this.open=null;this.choice=0;this.changed();return;}   // (1.7.74) from Car settings
  if(this.open==='lyricsMore'||this.open==='lyricsNone'){this.openLyrics();return;}
  if(this.open==='lyrics'&&this.bcEdit){this.bcSave();return;}
  if(this.open==='lyrics'){this.open='rlDesign';this.choice=Math.max(0,designList(this.display(),this.config()).indexOf('music'));this.changed();return;}
  if(this.open==='gong'){this.open='greetSounds';this.choice=0;this.changed();return;}
  if(this.open==='greetSounds'){this.open='driver';this.choice=0;this.changed();return;}
  if(this.open==='laneLook'&&this.bcEdit){this.bcSave();return;}
  if(this.open==='laneLook'){this.open='rlDesign';this.choice=Math.max(0,designList(this.display(),this.config()).indexOf('lanes'));this.changed();return;}
  if(this.open==='laneMore'&&this.laneFace){this.openLaneLook();return;}
  if(this.open==='laneMore'){this.open='laneLines';this.choice=0;this.changed();return;}   // (1.6.63)
  if(this.open==='headwayCar'){this.open='headway';this.choice=0;this.changed();return;}   // (1.8.9)
  if(this.featIn()){this.featBack();return;}   // (1.7.72) a feature's screen in a mode's or a BC page's setup
  if(this.open==='featList'&&this.bcEdit){this.bcSave();return;}
  // (1.4.32) and to the Weather screen
  if(this.placeDisplay&&this.open==='layout'&&this.pdcReturn){this.pdcReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='pdc';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.musicReturn){this.musicReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='music';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.dangerReturn){this.dangerReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open=null;this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.roadReturn){const o=this.roadReturn;this.roadReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open=o;this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.restReturn){this.restReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='rest';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.batteryReturn){this.batteryReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='battery';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.dpfReturn){this.dpfReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.settings.set('dpfPageUntil',Date.now()+DPF_PAGE_MS);this.open='dpf';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.iceReturn){this.iceReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='ice';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.tpmsReturn){this.tpmsReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='tpms';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.msgReturn){this.msgReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='msg';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.warmReturn){this.warmReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='warm';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.weatherReturn){this.weatherReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open='weather';this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'&&this.accReturn){this.accReturn=false;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.open=null;this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.placeDisplay&&this.open==='layout'){if(this.arranging())this.placeMode='off';this.open='place';this.layoutKind=null;this.choice=0;this.setPreview(false);this.changed();return;}
  if(this.open==='place'){this.arrangeUndo=null;this.open=null;this.placeDisplay=null;this.placeMode='off';this.setPreview(false);this.changed();return;}
  if(this.open==='deco'){this.decoBack();return;}
  if(this.open==='copyTo'){this.decoShown();return;}
  // (1.7.9) a step of a screen's menu (its design, the music look, the GIFs, the extra values): what was chosen there stays, back to the menu
  if(this.bcEdit&&(this.open==='auxMode'||this.open==='design'||this.open==='rlDesign'||this.open==='myPic')){this.bcSave();return;}
  if(this.open==='position'||this.open==='arTurn'){this.open='navMode';this.choice=0;this.changed();return;}
  if(this.open==='myPic'&&!this.bcEdit){this.open='rlDesign';this.choice=Math.max(0,designList(this.display(),this.config()).indexOf('car'));this.changed();return;}
  if(this.open==='favView'){this.open=null;}
  else if(this.open==='auxMode'){this.open='rlDesign';this.choice=Math.max(0,designList(this.display(),this.config()).indexOf(designNow(this.config(),this.display())));}
  else if(this.open==='auxSelect'){this.open='auxMode';this.draft=null;this.choice=this.arAux()?1:0;}
  else if(this.open==='layoutPresets'){this.open='layout';this.choice=0;this.presetMessage='';}
  else if(this.open==='layout'&&(this.layoutKind==='turn'||this.layoutKind==='door'||this.layoutKind==='headway'||this.layoutKind==='launch')){this.setPreview(false);this.open=this.layoutKind;this.layoutKind=null;this.choice=0;}
  else{if(this.open==='layout')this.setPreview(false);this.open=null;this.draft=null;this.layoutKind=null;}
  this.changed();
 }
 move(delta){
  if(this.tab===LOCK_TAB){this.lockFocus=((this.lockFocus|0)+delta+LOCK_STOPS)%LOCK_STOPS;}
  else if(this.tab===FAV_TAB&&!this.open){const n=FAV_COUNT*FAV_COLS+3;this.focus=(this.focus+delta+n)%n;}
  else if(this.open==='favView'){this.choice=(this.choice+delta+2)%2;}
  else if(!this.open)this.focus=(this.focus+delta+this.keys().length)%this.keys().length;
  else{const n=ACTION_SCREENS.includes(this.open)?this.layoutActions.length:this.open==='auxMode'?3:this.open==='design'?3:this.open==='rlDesign'?designList(this.display(),this.config()).length+this.pickSwitches(this.config()).length:this.open==='auxSelect'?D.metricsNow().length+1:options(this.item(),this.config()).length;this.choice=(this.choice+delta+Math.max(1,n))%Math.max(1,n);if(this.open==='auxMode'&&this.arAux()&&this.choice===0)this.choice=delta>0?1:2;}
  this.changed();
 }
 value(item,cfg){
  {const car=this.carValue(item.key,cfg);if(car!==null)return car;}
  if(item.key==='aux'){const a=D.auxConfig(cfg[this.display()+'AuxConfig']);if(a.mode==='off'||this.arAux(cfg)&&a.mode!=='values'||n0(cfg,this.display()))return tr('No auxiliary information');return t(a.mode==='values'?'Text':'Gauges')+' · '+a.items.map(k=>tr(D.LABELS[k])).join(' / ');}
  if(item.key==='design'){const d=this.display(),n=designNow(cfg,d),a=D.auxConfig(cfg[d+'AuxConfig']);
   if(n==='none')return tr(RL.NAMES[n]);
   return tr(JAM[n]||RL.NAMES[n])+' · '+(a.mode==='off'||d==='hud'&&n==='arnav'&&a.mode!=='values'?tr('No auxiliary information'):a.items.map(k=>tr(D.LABELS[k])).join(' / '));}
  if(item.key==='layout')return t('Adjust');
  if(item.key==='hudPlace')return tr('HUD layout')+' · '+tr('HUD features');
  // (1.4.7, the user) the turn recording only named while it is on (off by default since 1.3.95)
  if(item.key==='qrLogs')return 'QR '+tr(cfg.navShare==='on'?'On':'Off')+' · '+tr('Probe log (CPU / memory)')+' '+tr(cfg.probeLog==='on'?'On':'Off');
  // (1.4.2 fix) it showed "Check required" whatever it was set to
  if(item.key==='hudLaneLines')return cfg.hudLaneLines==='on'?tr((LANE_LOOKS.find(o=>o[0]===cfg.hudLaneLook)||LANE_LOOKS[1])[1])+(cfg.hudLaneSides==='on'?' · '+tr('Side lanes'):''):tr('Off');
  if(item.key==='alertSounds'){const n=ALERT_SOUNDS.filter(a=>cfg[a[0]]==='on').length;return n?n+' '+tr('sounds on'):tr('Off');}
  if(item.key==='hudPdc')return tr(cfg.hudPdc==='on'?'On':'Off');
  if(item.key==='hudWeather')return tr(cfg.hudWeather==='always'?'Always':cfg.hudWeather==='change'?'When it changes':'Off');
  if(item.key==='hourAlert')return tr('Clock colour')+' '+tr(cfg.hourClock==='off'?'Off':'On')+' · '+tr('Sound')+' '+tr(cfg.soundHour==='on'?'On':'Off');
  if(item.key==='hudIce')return [cfg.hudIce==='on'?tr('Ice warning')+' '+cfg.hudIceTemp+'°C':'',cfg.hudIceCold==='on'?tr('Cold tyres')+' '+cfg.hudIceColdTemp+'°C':''].filter(Boolean).join(' · ')||tr('Off');
  if(ROAD_ITEMS[item.key])return cfg[item.key]==='off'?tr('Off'):tr('On')+' · '+tr('Sound')+' '+tr(cfg[ROAD_ITEMS[item.key].sound]==='on'?'On':'Off');
  const dangers=[[cfg.hudCutin!=='off','Cut-in'],[cfg.hudVru!=='off','Pedestrian / cyclist'],[cfg.hudTpms==='on','Tyre pressure'],[cfg.hudIce==='on','Ice warning'],[cfg.hudIceCold==='on','Cold tyres'],[cfg.hudWarm==='on','Engine warm-up'],[cfg.hudRest==='on','Rest alert'],[cfg.hudBattery==='on','Battery low'],[cfg.hudDpf==='on'&&D.isDiesel(),'DPF regeneration']].filter(x=>x[0]).map(x=>tr(x[1]));
  if(item.key==='hudDanger')return dangers.join(' · ')||tr('Off');
  if(item.key==='setupHelper')return tr('Set up with four questions');
  if(item.key==='phoneApp')return tr(this.phoneHeard()?'Phone connected':'Download the APK · link it to the car');
  if(item.key==='evening')return cfg.eveningMode&&cfg.eveningMode!=='off'?tr((EVENING_OPTS.find(o=>o[0]===cfg.eveningMode)||EVENING_OPTS[0])[1])+' · '+tr('HUD · cluster'):tr('Off');
  if(item.key==='overlap'){const l=OVERLAP.filter(o=>cfg[o.key]==='off').map(o=>tr(o.name));return l.length?tr('Not hidden')+': '+l.join(', '):tr('All hide them');}
  if(item.key==='hudAlerts')return dangers.concat([[cfg.hudCarAlerts!=='off','Vehicle alerts'],[cfg.hudDoorAlert!=='off','Door-open warning']].filter(x=>x[0]).map(x=>tr(x[1]))).join(' · ')||tr('Off');
  if(item.key==='hudRest')return cfg.hudRest==='on'?tr('On')+' · '+restHours(cfg.hudRestHours)+' · '+tr(cfg.hudRestRepeat==='once'?'Only once':'Every 30 min'):tr('Off');
  if(item.key==='hudBattery')return cfg.hudBattery==='on'?tr('On')+' · '+tr('under')+' '+cfg.hudBatteryLow+'%':tr('Off');
  if(item.key==='hudDpf')return cfg.hudDpf==='on'?tr('On')+' · '+tr(cfg.hudDpfShow==='10s'?'10 s at the start':'While it regenerates'):tr('Off');
  if(item.key==='hudTpms')return cfg.hudTpms==='on'?tr('On')+' · '+tr('under')+' '+cfg.hudTpmsLow+' '+require('./tpms-hud').unitName(cfg.hudTpmsUnit)+' · '+tr(cfg.hudTpmsShow==='10s'?'10 s at each start':'Always'):tr('Off');
  if(item.key==='hudWarm')return cfg.hudWarm==='on'?tr('On')+' · '+tr('warm at')+' '+cfg.hudWarmOil+'°'+(cfg.hudWarmRpm>0?' · ~'+cfg.hudWarmRpm+' rpm':'')+(cfg.hudWarmShow==='10s'?' · '+tr('10 s at each start'):''):tr('Off');
  if(item.key==='hudMsg'){const l=LINKS.filter(o=>FAV_LINKS.includes(o[0])&&cfg[o[0]]==='on').map(o=>tr(o[1]));return cfg.hudMsg!=='on'?tr('Off'):l.length?l.join(' · '):tr('On');}
  if(item.key==='hudMusic')return tr(cfg.hudMusic==='on'?'Always':cfg.hudMusic==='change'?'New song, 3 s':'Off');
  if(item.key==='hudTrafficLight')return tr(cfg.hudTrafficLight==='off'?'Off':'On')+(cfg.hudTrafficLight!=='off'?' · '+tr('Green light alert')+' '+tr(cfg.hudLightGo==='off'?'Off':'On'):'');
  if(item.key==='hudLamps')return [[cfg.hudHeadway!=='off','Lead-car headway'],[cfg.hudLaneLines==='on','Lane lines'],[cfg.hudWeather!=='off','Weather'],[cfg.soundHour==='on','On the hour'],[cfg.hudMusic==='on'||cfg.hudMusic==='change','Music'],[cfg.hudMsg==='on','Phone link'],[cfg.hudPdc==='on','Parking radar'],[cfg.hudTurnSignals==='on','Turn signals on HUD']].filter(x=>x[0]).map(x=>tr(x[1])).join(' · ')||tr('Off');
  if(item.key==='driverProfiles')return this.driverValue();
  if(item.key==='hudDoorAlert')return this.doorValue(cfg);
  if(item.key==='navDest')return tr('Turn after next')+' '+tr(cfg.navThen==='off'?'Off':'On')+' · '+tr('Distance')+' '+tr(cfg.hudDestHidden?'Off':'On')+' · '+tr('Rerouting')+' '+tr(cfg.navReroute==='off'?'Off':'On');
  if(item.key==='hudZoomMap')return cfg.hudZoomMap==='on'?tr('On')+' · '+tr(ZM.SIZES[cfg.hudZoomMapSize])+' · '+cfg.hudZoomMapAt+' m '+tr('before a turn'):tr('Off');
  if(item.key==='navColor')return tr(cfg.navArrowStyle==='drawn'?'Drawn arrows':'3D')+' · '+tr('Arrow')+' '+tr(NAV_COLOR_LABELS[cfg.navColor])+' · '+tr('Text')+' '+tr(NAV_COLOR_LABELS[cfg.navTextColor]);
  // the blind spot warning is set on the same screen: named here while it is on
  if(item.key==='turn')return (cfg.hudTurnSignals==='on'?tr('On')+' · '+tr(TURN_STYLE_LABELS[cfg.hudTurnStyle])+' · '+tr(TURN_COLOR_LABELS[cfg.hudTurnColor]):tr('Off'))+(cfg.hudTurnBlindSpot==='on'?' · '+tr('Blind spot on'):'');
  // Navigation display (1.3.36): its own screen, with the next turn on the HUD; both named here
  if(item.key==='navDisplayMode'){if(cfg.hudNavigationEnabled===false)return tr('Off');const m=options(item,cfg).find(o=>o[0]===cfg.navDisplayMode);return (m?t(m[1]):t('Check required'));}
  if(item.key==='hudHeadway')return this.headwayValue(cfg);
  if(item.key==='bcCheck'){const s=this.bcDiag&&this.bcDiag.started?this.bcDiag.status():null;return s?tr('BC presses')+' '+s.presses+(s.stalk.now!==null?' · '+s.stalk.now:''):tr('Check what the car sends');}
  if(item.key==='appEnabled')return t(cfg.appEnabled?'Running':'Stopped');
  if(item.key==='shiftGoal')return shiftText(cfg);
  const selected=options(item,cfg).find(o=>o[0]===(item.key==='clusterYieldAcc'||item.key==='hudHideWaze'||item.key==='hudCarCams'||item.key==='hudCarAlerts'||item.key==='hudCarAlertClear'?cfg[item.key]:this.settings.get(item.key)));return selected?t(selected[1]):t('Check required');
 }
 change(delta){if(this.open==='helper')return;if(this.tab===LOCK_TAB){const f=this.lockFocus|0;if(f>=6){this.choiceStep(Math.floor((f-6)/4),delta);return;}this.setHidden(Math.floor(f/2),delta<0);return;}if(this.tab===FAV_TAB&&!this.open||this.open==='favView')return;if(this.open==='layoutPresets'||this.open==='turn'||this.open==='navColor'||this.open==='navDest'||this.open==='zoomMap'||this.open==='zoomCal'||this.open==='door'||this.open==='driver'||this.open==='navMode'||this.open==='position'||this.open==='headway'||this.open==='headwayCar'||this.open==='bcCheck'||this.open==='deco'||this.open==='copyTo'||this.open==='myPic'||this.open==='laneLines'||this.open==='laneMore'||this.open==='navShare'||this.open==='phoneGet')return;if(this.open==='layout'){this.adjust(this.layoutParam,delta);return;}const item=this.item();if(!item)return;const list=options(item,this.config());if(!list.length){this.activate();return;}const at=list.findIndex(o=>o[0]===this.settings.get(item.key));this.settings.set(item.key,list[(at+delta+list.length)%list.length][0]);this.changed();}
 activate(index){
  if(index!==undefined)this.focus=index;
  if(this.tab===LOCK_TAB){const f=this.lockFocus|0;if(f>=6){const i=Math.floor((f-6)/4);this.setChoice(i,D[HIDDEN_CHOICES[i][1]][(f-6)%4]);return;}this.setHidden(Math.floor(f/2),f%2===0);return;}
  if(this.tab===FAV_TAB&&!this.open){if(this.focus>=FAV_COUNT*FAV_COLS)this.favBottom(this.focus-FAV_COUNT*FAV_COLS);else this.favAction(Math.floor(this.focus/FAV_COLS)+1,this.focus%FAV_COLS);return;}
  const item=this.item();if(!item)return;
  if(/^(mode|page|bc)-/.test(item.key)){this.homeAct(item.key);return;}
  this.choice=0;
  if(SUBMENUS[item.key]){this.sub=item.key;this.focus=0;this.changed();return;}
  if(this.carOpen(item.key)){this.changed();return;}
  if(item.key==='turn')this.open='turn';
  else if(item.key==='hudDoorAlert')this.open='door';
  else if(item.key==='overlap')this.open='overlap';
  else if(item.key==='evening')this.open='evening';
  else if(item.key==='phoneApp'){this.shareIndex=0;this.settings.set('msgPageUntil',Date.now()+30*60000);this.choice=this.config().hudMsg==='on'?1:0;this.open='phoneApp';}
  else if(item.key==='setupHelper'){this.openHelper(false);return;}
  else if(item.key==='driverProfiles')this.open='driver';
  else if(item.key==='navDisplayMode')this.open='navMode';
  else if(item.key==='navDest')this.open='navDest';
  else if(item.key==='hudZoomMap')this.open='zoomMap';
  else if(item.key==='qrLogs'){this.open='qrLogs';this.shareIndex=0;this.clearArmed=null;}
  else if(item.key==='hudCarAlerts')this.open='carAlerts';
  else if(item.key==='hudCarCams'){this.open='carCams';this.choice=Math.max(0,options(CAMS_ITEM,this.config()).findIndex(o=>o[0]===this.settings.get('hudCarCams')));}
  else if(PLACE_ITEMS[item.key]){this.open='place';this.placeDisplay='hud';this.placeMode='off';this.layoutKind=null;this.setPreview(false);}
  else if(item.key==='hudHeadway')this.open='headway';
  else if(item.key==='hudTrafficLight')this.open='light';
  else if(item.key==='hudWeather')this.open='weather';
  else if(item.key==='hourAlert')this.open='hourAlert';
  else if(item.key==='hudWarm')this.open='warm';
  else if(item.key==='hudTpms')this.open='tpms';
  else if(item.key==='hudIce')this.open='ice';
  else if(item.key==='hudRest')this.open='rest';
  else if(ROAD_ITEMS[item.key])this.open=item.key;
  else if(item.key==='hudBattery')this.open='battery';
  else if(item.key==='hudDpf'){this.settings.set('dpfPageUntil',Date.now()+DPF_PAGE_MS);this.open='dpf';}
  else if(item.key==='hudMsg')this.open='msg';
  else if(item.key==='hudMusic')this.open='music';
  else if(item.key==='hudPdc')this.open='pdc';
  else if(item.key==='alertSounds')this.open='alertSounds';
  else if(item.key==='hudLaneLines')this.open='laneLines';
  else if(item.key==='bcCheck'){this.open='bcCheck';if(this.bcDiag)this.bcDiag.start();}
  else if(item.key==='layout'){this.open='layout';this.layoutPart=0;this.layoutParam=0;this.layoutSelected=new Set();this.setPreview(true);}
  else if(item.type==='bool'){this.change(1);return;}
  else{this.open=item.key;this.choice=Math.max(0,options(item,this.config()).findIndex(o=>o[0]===(item.key==='shiftGoal'?this.config().shiftGoal:this.settings.get(item.key))));}
  this.changed();
 }
 choose(index){
  if(this.open==='favView'){if(index===0)this.loadFavorite(this.favIndex);else this.back();return;}
  // Navigation display: its first buttons are the drive modes, in their list's order (as its picker had them)
  if(this.open==='navMode'){const modes=options(this.settings.schema.find(s=>s.key==='navDisplayMode'),this.config());if(index<modes.length){this.settings.set('navDisplayMode',modes[index][0]);this.settings.set('hudNavigationEnabled',true);this.changed();return;}}
  if(ACTION_SCREENS.includes(this.open)){const a=this.layoutActions[index];if(a)a.act();return;}
  if(this.open==='auxMode'){if(this.arAux()&&index===0)index=1;   // (1.5.112) AR navigation: no gauges
   // no auxiliary values (1.3.48): the design alone
   if(index===2){this.settings.set(this.display()+'AuxConfig',JSON.stringify({mode:'off',items:[]}));this.draft=null;if(this.bcLayout())return;this.open=null;this.changed();return;}
   this.draft={mode:index===1?'values':'gauges',items:[]};this.open='auxSelect';this.choice=0;this.changed();return;}
  if(this.open==='auxSelect'){const l=D.metricsNow();if(index===l.length)this.commitAux();else this.toggleMetric(l[index]);return;}
  if(this.open==='design'){
   if(index===2){this.open='rlDesign';this.choice=Math.max(0,RL.stylesFor(this.display(),this.config()).indexOf(RL.style(this.config(),this.display())));this.changed();return;}
   const values=this.designSwitch('own');values[this.display()+'AlertStyle']=index===1?'circle':'bar';this.setValues(values);if(this.bcLayout())return;this.open=null;this.changed();return;}
  if(this.open==='rlDesign'){const d=this.display(),designs=designList(d,this.config()),st=designs[index];if(index>=designs.length){const sw=this.pickSwitches(this.config())[index-designs.length];if(sw==='mmark')this.toggleMark();else if(sw==='nixie')this.toggleNixie();else if(sw==='old')this.toggleOld();}if(!st)return;
   if(JAM[st]){const values=this.designSwitch('own');values[d+'AlertStyle']=st==='jam-circle'?'circle':'bar';this.setValues(values);}else this.setValues(this.designSwitch('rl-'+st));
   // My design (1.3.50): first its GIFs from the GIF player, then its auxiliary values
   // the Animation layout (1.3.55, with My design merged in): on the cluster its GIFs first
   if(st==='car'){this.openMyPic();return;}   // (the HUD too since 1.3.59: the same GIFs)
   if(st==='guide'||st==='none'){if(this.bcLayout())return;this.open=null;this.changed();return;}   // (1.6.44) no auxiliary values on it: chosen and done
   // (1.6.45, the user: the lyrics as an option of the music HUD) the HUD's Music layout draws no auxiliary values: its lyrics
   if(st==='lanes'){this.openLaneLook();return;}
   if(st==='music'){this.openLyrics();return;}   // (1.6.47) a BC page's and a drive mode's too: Next goes on to its Position / size
   // (1.7.9) back to the screen's menu, where the auxiliary values have their own button
   if(this.bcLayout())return;this.open=null;this.changed();return;}
  const list=options(this.item(),this.config());if(!list[index])return;
  this.settings.set(this.item().key,list[index][0]);if(this.item().key==='navDisplayMode')this.settings.set('hudNavigationEnabled',true);this.open=null;this.changed();
 }
 openLaneLook(){this.open='laneLook';this.laneFace=false;this.choice=0;this.changed();}
 openLyrics(){this.open='lyrics';this.choice=0;this.clearArmed=null;this.changed();}
 // (1.5.112) AR navigation on the HUD: its auxiliary values are text or none
 arAux(cfg){cfg=cfg||this.config();return this.display()==='hud'&&cfg.hudDesign==='rl-arnav';}
 auxChoice(){const a=D.auxConfig(this.config()[this.display()+'AuxConfig']);return a.mode==='off'?2:a.mode==='values'?1:this.arAux()?2:0;}
 // the clock: horizontal gauges only (not in text mode, not on Hexagon / Classic dial, whose gauges stand upright)
 auxBlocked(id,cfg){if(!D.NO_SCALE.includes(id))return false;if(!this.draft||this.draft.mode!=='gauges')return D.GAUGE_ONLY.includes(id);const st=RL.style(cfg||this.config(),this.display());return !!st&&RL.VERTICAL_GAUGES.includes(st);}
 toggleMetric(id){if(!this.draft||!D.metricsNow().includes(id)||this.auxBlocked(id)&&!this.draft.items.includes(id))return;const a=this.draft.items,i=a.indexOf(id);if(i>=0)a.splice(i,1);else if(a.length<(this.draft.mode==='gauges'?2:4))a.push(id);this.changed();}
 commitAux(){if(!this.draft||!this.draft.items.length)return;this.settings.set(this.display()+'AuxConfig',JSON.stringify(this.draft));this.draft=null;
  // a BC page's setup: its auxiliary values, then its design
  if(this.bcLayout())return;this.open=null;this.changed();}
 // (1.7.9, the user, from a mock-up) one thing of a screen chosen: saved, back to that screen's menu (settings-deco.js)
 bcLayout(){if(!this.bcEdit)return false;this.bcSave();return true;}
 // A BC page's setup done: what the cluster shows now is kept for that page, its positions and sizes too (1.3.41):
 // every cluster position / size / shown setting, applied again when BC comes to that page
 bcLayoutKeys(d){d=d==='hud'?'hud':'cluster';const keys=this.settings.schema.map(s=>s.key).concat(Object.keys(DEFAULTS));return keys.filter((k,i)=>keys.indexOf(k)===i&&k.indexOf(d)===0&&D.layoutKey(k));}   // (1.5.14) never the HUD features' places: theirs whatever the page or mode
 // (1.6.22) Done: the page's (or the drive mode's) setup kept; Back: cancelled, the settings as they were before it
 bcSnap(d){const snap={};this.modeEditKeys(d).forEach(k=>{snap[k]=/RlLayouts$/.test(k)?this.settings.get(k)||'{}':BC.valueOf(this.settings,k);});return snap;}
 // ... and stored, in case the app stops before the setup ends (bc-follow.js recover)
 editKeep(d,snap){this.settings.set('bcEditBefore',JSON.stringify({display:d==='hud'?'hud':'cluster',snap}));}
 // a page's setup begins: the page as it is now, over what the display shows (put back when it ends)
 bcBegin(hmi,page,d,setup){const f=this.bcFollow,bc=!!(f&&f.nowOn(d)),step=f?f.current():null,own=d==='hud'?BF.ownOf(setup):null,snap=this.bcSnap(d);
  this.bcEdit=Object.assign({hmi,page,display:d,snap,bc,step},this.featBegin(d,own,snap));this.editKeep(d,snap);this.featShow(own);
  if(f&&setup.kind==='redline'&&!(bc&&step===page))f.put(d,setup);else this.pageMark(setup,d);}
 // (1.7.71) Done: the stock ACC area as it was moved stays, for every screen (Back puts it back with the rest of snap)
 accKeep(e){if(e.snap)PS.ACC.forEach(k=>{delete e.snap[k];});}
 // a page's or a drive mode's setup ends: the settings before it back (shown: left as shown), and the BC page if BC mode came or
 // the page changed meanwhile
 editEnd(e,shown){const d=e.display==='hud'?'hud':'cluster',f=this.bcFollow;this.bcEdit=null;const back=this.settings.get('bcEditBefore')?{bcEditBefore:''}:{};if(shown){if(e.own)this.featKeys().concat('arrangeWas').forEach(k=>{if(e.snap[k]!==undefined&&this.settings.get(k)!==e.snap[k])back[k]=e.snap[k];});this.setValues(back);return;}
  Object.keys(e.snap||{}).forEach(k=>{const v=e.snap[k]!==undefined?e.snap[k]:/RlLayouts$/.test(k)?'{}':defaultOf(this.settings.schema,k);if(v!==undefined&&!BC.isAt(this.settings,k,v))back[k]=v;});this.setValues(back);
  if(f&&f.nowOn(d)&&(!e.bc||f.current()!==e.step))f.show(d);}
 // the settings screen left, or another tab: kept as with Done
 editLeave(){if(!this.bcEdit)return;if(this.open==='layout'||this.open==='layoutPresets')this.bcDone();else this.bcSave();}
 // (1.6.99) the settings a BC page's own features are made of, and what the page keeps of them
 featKeys(){return this._featKeys||(this._featKeys=BF.keys(this.settings.schema,DEFAULTS));}
 // (1.7.4, the user) every page's and every mode's setup of the HUD is made with its features: its own where it has some, else as
 // they are set now; the common ones (snap) are back when it ends
 featBegin(d,own,snap){if(d!=='hud')return {own:false,left:[]};this.featKeys().concat('arrangeWas').forEach(k=>{const v=this.settings.get(k);snap[k]=v!==undefined?v:k==='arrangeWas'?'{}':defaultOf(this.settings.schema,k);});PS.ACC.forEach(k=>{const v=this.settings.get(k);snap[k]=v!==undefined?v:defaultOf(this.settings.schema,k);});return {own:true,left:own?BF.leftOf(own):BF.FOLLOW.slice()};}
 featShow(own){if(own)this.setValues(Object.assign(BF.unpack(own,this.featKeys(),k=>defaultOf(this.settings.schema,k)),{arrangeWas:own.was||'{}'}));}
 // what the setup keeps of them as it is saved
 featSave(e){return e.own?{features:this.featPack(k=>this.settings.get(k),true,e.left.filter(k=>this.settings.get(k)===e.snap[k]||this.settings.get(k)===undefined))}:null;}
 // left: those the page leaves to the common ones (a screen of the phone without them)
 featPack(get,places,left){const v={arrangeWas:get('arrangeWas')};this.featKeys().forEach(k=>{v[k]=get(k);});return BF.pack(v,this.featKeys(),k=>defaultOf(this.settings.schema,k),places,left);}
 bcDone(){this.setPreview(false);this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;return this.bcSave();}
 bcCancel(){const e=this.bcEdit;if(!e)return false;this.setPreview(false);this.placeDisplay=null;this.placeMode='off';if(e.kind==='mode')return this.modeEditEnd(false);
  this.editEnd(e,false);this.decoShown();return true;}
 // nothing changed since the setup began
 editSame(e){return !!e.start&&Object.keys(e.start).every(k=>this.isNow(k,e.start[k]));}
 // (1.7.88) more than the stock ACC area, which is the car's: a screen from the phone is not as it came any more
 editTouched(e){return !e.start||Object.keys(e.start).some(k=>!PS.ACC.includes(k)&&!this.isNow(k,e.start[k]));}
 bcSave(){const e=this.bcEdit;if(!e)return false;if(e.kind==='mode')return this.modeEditEnd(true);if(e.kind==='common'){this.commonSave(e);this.decoShown();return true;}
  this.accKeep(e);if(this.editSame(e)){this.editEnd(e,false);this.decoShown();return true;}const d=e.display==='hud'?'hud':'cluster',pk=BC.PAGES_KEY[d],c=this.config(),all=BC.parse(this.settings.get(pk),{}),f=this.bcFollow;all[e.hmi]=all[e.hmi]||{};
  const was=(q=>q&&q.kind!=='common'?q:{})(all[e.hmi][e.page]),mod=!!was.from&&(was.mod===true||this.editTouched(e));all[e.hmi][e.page]=Object.assign({kind:'redline'},this.screenFrom(d,k=>k in c?c[k]:this.settings.get(k)),this.featSave(e),was.from?{from:was.from}:null,was.was?{was:was.was}:null,mod?{mod:true}:null,was.map?{map:was.map}:null);this.settings.set(pk,JSON.stringify(all));
  // (1.6.94) the settings as they were before, unless it is the page the display shows now: a page set up outside BC mode
  // stayed on the common screen, another page's on the page shown
  this.editEnd(e,!!(e.bc&&e.step===e.page&&f&&f.nowOn(d)&&f.current()===e.page));this.decoShown();return true;}
 // Drive-mode display (1.3.84): the setup as saved, every group written out (so the older rows no longer matter)
 modeSave(d,f){const all=D.modeSetupCopy(this.config(),d);f(all);   // (1.5.31) its own copy: f changes it
 this.settings.set(d+'ModeSetup',D.modeSetupText(all));this.changed();}
 // a group's own screen: the common screen's settings kept aside, the group's (if any) put up to be edited with the BC
 // page's steps (design, auxiliary values, Position / size); done: kept for the group, the common screen put back
 modeEditKeys(d){return [d+'Design',d+'AuxConfig',d+'AlertStyle',d+'RlLayouts',D.LOOK_KEY[d]].concat(d==='cluster'?['clusterLaneLook','clusterLaneSidesOwn']:[],this.bcLayoutKeys(d));}
 // (1.7.9) shown to be edited: the common screen with what the mode keeps over it (settings-deco.js decoValues)
 modeEdit(d,g){const f=this.bcFollow,cur=D.modeSetup(this.config(),d)[g],v=this.decoValues({d,kind:'mode',group:g}),raw=this.rawNow(d),snap=this.bcSnap(d),own=d==='hud'&&cur.screen?BF.featuresOf(cur.screen):null;
  this.bcEdit=Object.assign({kind:'mode',display:d,group:g,snap,raw,start:v,bc:!!(f&&f.nowOn(d)),step:f?f.current():null},this.featBegin(d,own,snap));this.editKeep(d,snap);this.decoShow(d,v);}
 // (1.7.26, the user: "every item set and saved apart") kept whole, the features too, and it follows the common screen no more; a HUD
 // mode that is still the same as the common screen goes on following it
 modeEditEnd(save){const e=this.bcEdit;if(!e)return false;const d=e.display,get=k=>this.settings.get(k);if(save)this.accKeep(e);
  if(save&&!this.editSame(e)){const cur=D.modeSetup(this.config(),d)[e.group];let same=false;
   if(d==='hud'&&!this.modeWhole(cur)){const prev=cur.over||(cur.screen?{d:1,v:{hudAuxConfig:cur.screen.aux}}:null),over=this.modeOwn().keep(get,this.commonRaw(d),prev,k=>e.start[k]);if(!over)same=true;}
   if(same)this.modeSave(d,all=>{all[e.group]={out:'redline'};});
   else{const c=this.config(),screen=Object.assign(this.screenFrom(d,k=>k in c?c[k]:get(k)),d==='hud'?this.featSave(e):null);const mod=this.editTouched(e);this.modeSave(d,all=>{const g=all[e.group];delete g.over;Object.assign(g,{out:'redline',screen},g.from&&mod?{mod:true}:null);});}}
  // (1.4.10) a value the common screen never had goes back to its default too
  this.editEnd(e,false);this.setPreview(false);this.decoShown();return true;}
 // (1.6.80, the user) a favourite for a drive mode: a press goes round the slots with something in them
 modeFavNext(d,g){const now=MF.numberOf(D.modeSetup(this.config(),d)[g].out),list=[1,2,3,4,5].filter(n=>this.favorite(n));
  if(!list.length){this.modeNote={text:'No favorite yet: register one in the Favorites tab',at:Date.now()};this.changed();return;}
  const n=now?list.find(x=>x>now)||list[0]:list[0];this.modeSave(d,a=>{a[g].out='fav'+n;});}
 // what a favourite shows in that mode: its layout, or the stock display
 modeFavText(n,d,g){const fav=this.favorite(n);if(!fav)return tr('Empty')+' · '+tr('Stock display');const k='face|'+d+'|'+g+'|'+tr('Favorite');if(fav[k])return fav[k];
  const v=this.favValues(fav),e=MF.entryOf(v,d,g),c=this.favPage(fav).config(),design=e.screen?e.screen.design:c[d+'Design'],alert=e.screen&&e.screen.alert||c[d+'AlertStyle'];
  const name=e.out==='stock'?tr('Stock display'):design&&design!=='own'&&RL.NAMES[String(design).replace(/^rl-/,'')]?tr(RL.NAMES[String(design).replace(/^rl-/,'')]):t(alert==='circle'?'Circle beside gear':'Top alert bar');
  return (fav[k]=name+' · '+this.favWhen(fav));}
 // (1.7.72) a feature's screen opened in a mode's or a BC page's setup (settings-deco.js featOpen)
 featIn(){return !!(this.bcEdit&&this.bcEdit.detail);}
 button(cv,targets,label,x,y,w,h,act,on,id,max){
  if(this.featIn()&&/-place$/.test(id||''))return;   // (1.7.72) its place: a step of its own in the screen's menu
  const layoutFocus=ACTION_SCREENS.includes(this.open)&&targets.length===this.choice,focused=layoutFocus&&!/^part/.test(id||'')||this.open==='auxSelect'&&(id==='metric-'+D.METRICS[this.choice]||id==='ok'&&this.choice===D.METRICS.length)||this.open==='rlDesign'&&id==='rl-'+designList(this.display(),this.config()).concat(this.pickSwitches(this.config()))[this.choice]||this.open==='design'&&id==='design'+this.choice||this.tab===FAV_TAB&&!this.open&&id==='fav-'+this.focus||!this.open&&this.onHome()&&id===this.keys()[this.focus]||this.tab===LOCK_TAB&&id==='lock-'+(this.lockFocus|0)||this.open==='favView'&&id==='favview-'+this.choice;
  // The fill marks the chosen value and a white outline the cursor (1.6.5, the user: on every screen, as on the design
  // pickers before; a cursor that filled red looked like a second chosen value)
  const picker=focused;
  // (1.5.2, the user's picture) raised graphite buttons; the chosen / cursor one red with a soft glow
  if(typeof cv.card!=='function'||typeof cv.strokeRoundRect!=='function')cv.roundRect(x,y,w,h,6,on?'#57202d':'#252a31');   // a canvas without gradients
  else if(on){cv.roundRect(x-4,y-4,w+8,h+8,12,'#e8283c1c');cv.roundRect(x-2,y-2,w+4,h+4,10,'#ff3b4d40');cv.card(x,y,w,h,8,[[0,'#a01f30'],[0.5,'#6e1422'],[1,'#4c0d17']]);cv.strokeRoundRect(x+0.5,y+0.5,w-1,h-1,8,1.5,'#ff5d6b');}
  else{cv.card(x,y,w,h,8,[[0,'#454a53'],[0.5,'#31353c'],[1,'#22252b']]);cv.strokeRoundRect(x+0.5,y+0.5,w-1,h-1,8,1,'#5a606a');cv.line(x+9,y+1.5,x+w-9,y+1.5,1,'#ffffff26');}if(picker)cv.polyline([[x+2,y+2],[x+w-2,y+2],[x+w-2,y+h-2],[x+2,y+h-2],[x+2,y+2]],3,'#f3f5f7');if(layoutFocus&&/^part/.test(id||'')&&!on)cv.polyline([[x+2,y+2],[x+w-2,y+2],[x+w-2,y+h-2],[x+2,y+h-2],[x+2,y+2]],2,'#9bacc4');const ko=/[가-힣]/.test(label);let size=max||30;while(size>18&&cv.textWidth(ko?label:t(label),size)>w-24)size--;   // (1.7.46) one in Korean already as it is: 'Map on cluster' in it stays
  if(label==='−'||label==='+'){cv.line(x+w/2-17,y+h/2,x+w/2+17,y+h/2,3,'#f3f5f7');if(label==='+')cv.line(x+w/2,y+h/2-17,x+w/2,y+h/2+17,3,'#f3f5f7');}
  else cv.text(label,x+w/2,y+h/2+size*0.36,size,'#f3f5f7',ko?{align:'center',font:'bold',literal:true}:{align:'center',font:'bold'});targets.push({x,y,w,h,act,label,id:id||label});
 }
 draw(cv,status,liveState){this._frameCfg=null;if(liveState&&typeof liveState.smallHud==='boolean')D.setSmallHud(liveState.smallHud);{const set=this.settings.get('engineProfile')==='diesel';if(set||liveState&&typeof liveState.diesel==='boolean')D.setDiesel(set||liveState.diesel);}this.modesApart();this._frameCfg=this.configNow();try{return this.drawFrame(cv,status,liveState);}finally{this._frameCfg=null;}}
 drawFrame(cv,status,liveState){
  this.liveState=liveState||null;
  // My picture's previews read the GIFs from the app's data folder (my-picture.js), once the layout is chosen
  if(this.dataDir&&!this.myPictureDir&&(this.config().clusterDesign==='rl-car'||this.config().hudDesign==='rl-car')){this.myPictureDir=true;require('./my-picture').setDir(this.dataDir);}
  const cfg=this.config(),targets=[],theme={bg:'#090b0e',text:'#f3f5f7',dim:'#8d97a4',sel:'#f32b40',accent:'#f32b40'};cv.clear(theme.bg);{const B=require('./settings-bg'),y0=B.top(cv,cv.chrome?0:80);cv.gradientRect(0,y0,W,H-y0,[[0,'#1e2228'],[0.6,'#14171b'],[1,'#0c0e11']]);}   // (1.5.2) graphite, as the user's picture
  const badges=this.version?[{text:'v'+this.version,color:'#8d97a4'}]:[];
  // 'Favorites' is not in the kit's own catalogue: its Korean comes from strings.js.
  const vis=this.visibleTabs(),tabs=vis.map(i=>TABS[i]==='Favorites'||TABS[i]==='Hidden settings'?tr(TABS[i]):TABS[i]),sel=Math.max(0,vis.indexOf(this.tab));
  if(cv.chrome)G.frame(cv,theme,tabs,sel,badges);else{header(cv,theme,0,0,W,80,'Cluster Redline',tabs,sel,badges,true,false);(cv.tabRects||[]).forEach(r=>targets.push(Object.assign({},r,{act:()=>this.tapTab(r.i),label:TABS[vis[r.i]],id:'tab'+vis[r.i]})));}
  if(this.open==='featList')this.drawFeatList(cv,cfg,targets);
  else if(this.open==='overlap')this.drawOverlap(cv,cfg,targets);
  else if(this.open==='layout')this.drawLayout(cv,cfg,targets);
  else if(this.open==='layoutPresets')this.drawPresets(cv,cfg,targets);
  else if(this.open==='place')this.drawPlace(cv,cfg,targets);
  else if(this.open==='turn')this.drawTurn(cv,cfg,targets);
  else if(this.open==='door')this.drawDoor(cv,cfg,targets);
  else if(this.open==='evening')this.drawEvening(cv,cfg,targets);
  else if(this.open==='phoneApp')this.drawPhoneApp(cv,cfg,targets);
  else if(this.open==='helper')this.drawHelper(cv,cfg,targets);
  else if(this.open==='driver')this.drawDriver(cv,cfg,targets);
  else if(this.open==='navMode')this.drawNavMode(cv,cfg,targets);
  else if(this.open==='position')this.drawPosition(cv,cfg,targets);
  else if(this.open==='arTurn')this.drawArTurn(cv,cfg,targets);
  else if(this.open==='headway')this.drawHeadway(cv,cfg,targets);
  else if(this.open==='headwayCar')this.drawHeadwayCar(cv,cfg,targets);
  else if(this.open==='launch')this.drawLaunch(cv,cfg,targets);
  else if(this.open==='light')this.drawLight(cv,cfg,targets);
  else if(this.open==='weather')this.drawWeather(cv,cfg,targets);
  else if(this.open==='hourAlert')this.drawHour(cv,cfg,targets);
  else if(this.open==='warm')this.drawWarm(cv,cfg,targets);
  else if(this.open==='shiftGoal')this.drawShift(cv,cfg,targets);
  else if(this.open==='tpms')this.drawTpms(cv,cfg,targets);
  else if(this.open==='ice')this.drawIce(cv,cfg,targets);
  else if(this.open==='rest')this.drawRest(cv,cfg,targets);
  else if(ROAD_ITEMS[this.open])this.drawRoadAlert(cv,cfg,targets,ROAD_ITEMS[this.open]);
  else if(this.open==='battery')this.drawBattery(cv,cfg,targets);
  else if(this.open==='dpf')this.drawDpf(cv,cfg,targets);
  else if(this.open==='msg')this.drawMsg(cv,cfg,targets);
  else if(this.open==='carGap')this.drawCarGap(cv,cfg,targets);
  else if(this.open==='carPhone')this.drawCarPhone(cv,cfg,targets);
  else if(this.open==='carNavs')this.drawCarNavs(cv,cfg,targets);
  else if(this.open==='music')this.drawMusicLine(cv,cfg,targets);
  else if(this.open==='lyrics')this.drawMusicLooks(cv,cfg,targets);
  else if(this.open==='lyricsNone')this.drawMusicLooks(cv,cfg,targets,true);
  else if(this.open==='lyricsMore')this.drawLyrics(cv,cfg,targets);
  else if(this.open==='pdc')this.drawPdc(cv,cfg,targets);
  else if(this.open==='alertSounds')this.drawAlertSounds(cv,cfg,targets);
  else if(this.open==='gong')this.drawGong(cv,cfg,targets);
  else if(this.open==='greetSounds')this.drawGreetSounds(cv,cfg,targets);
  else if(this.open==='accHud')this.drawAccHud(cv,cfg,targets);
  else if(this.open==='carAlerts')this.drawCarAlerts(cv,cfg,targets);
  else if(this.open==='laneLines')this.drawLaneLines(cv,cfg,targets);
  else if(this.open==='laneLook')this.drawLaneLook(cv,cfg,targets);
  else if(this.open==='laneMore')this.drawLaneMore(cv,cfg,targets);
  else if(this.open==='deco'&&this.deco)this.drawDeco(cv,cfg,targets);
  else if(this.open==='copyTo'&&this.deco)this.drawCopy(cv,cfg,targets);
  else if(this.open==='qrLogs')this.drawQrLogs(cv,cfg,targets);
  else if(this.open==='phoneGet')this.drawPhoneGet(cv,cfg,targets);
  else if(this.open==='setupOut')this.drawSetupOut(cv,cfg,targets);
  else if(this.open==='setupIn')this.drawSetupIn(cv,cfg,targets);
  else if(this.open==='report')this.drawReport(cv,cfg,targets);
  else if(this.open==='carCams')this.drawCarCams(cv,cfg,targets);
  else if(this.open==='carCamsQr')this.drawCarCamsQr(cv,cfg,targets);
  else if(this.open==='carCamsFile')this.drawCarCamsFile(cv,cfg,targets);
  else if(this.open==='bcCheck')this.drawBcCheck(cv,cfg,targets);
  else if(this.open==='myPic')this.drawMyPic(cv,cfg,targets);
  else if(this.open==='myPicQr')this.drawMyPicQr(cv,cfg,targets);
  else if(this.open==='auxMode')this.drawAuxMode(cv,cfg,targets);
  else if(this.open==='auxSelect')this.drawAuxSelect(cv,cfg,targets);
  else if(this.open==='design')this.drawDesign(cv,cfg,targets);
  else if(this.open==='rlDesign')this.drawRedlineDesigns(cv,cfg,targets);
  else if(this.open==='navColor')this.drawColors(cv,cfg,targets);
  else if(this.open==='navDest')this.drawNavDest(cv,cfg,targets);
  else if(this.open==='zoomMap')this.drawZoomMap(cv,cfg,targets);
  else if(this.open==='zoomCal')this.drawZoomCal(cv,cfg,targets);
  else if(this.open==='favView')this.drawFavoriteView(cv,targets);
  else if(this.open)this.drawChoices(cv,cfg,targets);
  else if(this.tab===LOCK_TAB)this.drawDriveLock(cv,targets);
  else if(this.tab===FAV_TAB)this.drawFavorites(cv,targets);
  else if(this.onHome()){this.drawHome(cv,cfg,targets);require('./settings-bg').mark(cv,W,H);}
  else this.drawRows(cv,cfg,targets,status);
  this.apartNote(cv);this.scopeNote(cv);
  if(this.driveLocked())this.drawLockBar(cv);
  cv.targets=targets.map((r,i)=>Object.assign({key:this.tab+':'+(this.open||'rows')+':'+i,run:r.act},r));return cv;
 }
 drawRows(cv,cfg,targets,status){
  let y=100;
  const boxes=typeof cv.card==='function'&&typeof cv.strokeRoundRect==='function';
  this.keys().forEach((key,i)=>{
   const item=this.itemOf(key);
   // the HUD tab's seven rows (1.3.37: + Lead-car headway) as tight as the Basic tab's, above its notes
   // (1.6.6) a submenu of eight rows or more (HUD lamps, with Lead-car headway since 1.6.63) tighter, all above Back
   const seven=this.sub==='hudDanger',tight=!!this.sub&&this.keys().length>7||seven,h=seven?(this.keys().length>7?36:41):tight?Math.min(38,Math.floor(344/this.keys().length)):this.tab===0&&this.keys().length>9?41:this.tab===0?46:this.tab===3?49:68,ty=tight?Math.round(h*0.76):h<=50?35:39;
   // (1.5.2, the user) each row in its own raised box, as Hidden settings; the cursor's box red-edged
   if(boxes){const on=i===this.focus;cv.card(70,y+2,1476,h-4,10,on?[[0,'#3a1820'],[1,'#1c1013']]:[[0,'#262a31'],[1,'#191c21']]);cv.strokeRoundRect(70.5,y+2.5,1475,h-5,10,on?1.5:1,on?'#d23445':'#3d434c');if(on)cv.fillRect(74,y+8,4,h-16,'#f32b40');}
   else if(i===this.focus){cv.gradientRect(78,y,1460,h-1,[[0,'#30131a'],[1,'#090b0e']]);cv.fillRect(78,y+(h===50?6:8),4,h===50?37:42,'#f32b40');}
   const label=ROW_LABELS[key]||item.label;
   cv.text(tr(label),100,y+ty,tight?Math.min(27,h-8):32,'#f3f5f7');
   // (1.7.74, the user) one for the car, or the common one with each screen's own beside it
   const kind=CAR.scope(key),end=100+cv.textWidth(tr(label),tight?Math.min(27,h-8):32)+14,after=end+(kind?CAR.mark(cv,kind,end,y+ty-3,tight?17:19)+14:8);
   if(key==='appEnabled'){
    // 1.3.48: one row for both: Start also starts it with the car, Stop also no longer starts it
    [[true,'Start app (auto start)'],[false,'Stop app (no auto start)']].forEach((v,n)=>this.button(cv,targets,tr(v[1]),860+n*340,y+5,330,h<=50?h-10:50,()=>{this.settings.set(key,v[0]);this.settings.set('autoStart',v[0]);this.changed();},cfg.appEnabled===v[0],'operation-'+v[0],24));
   }else{
    let size=tight?Math.min(26,h-10):30,value=this.value(item,cfg);while(size>18&&cv.textWidth(value,size)>Math.min(850,1466-after))size--;
    cv.text(value,1480,y+ty,size,'#c1cddd',{align:'right'});
    // (1.7.2, the user) when it shows, between the name and what is set
    {const w=WHEN(key,cfg),x=after,room=1480-cv.textWidth(value,size)-24-x;let z=20;while(w&&z>13&&cv.textWidth(w,z,{literal:true})>room)z--;if(w&&cv.textWidth(w,z,{literal:true})<=room)cv.text(w,x,y+ty-2,z,'#a8b6c8',{literal:true});}targets.push({x:78,y,w:1460,h:h-1,act:()=>this.activate(i),label,id:key});
   }
   // (1.3.13: the Basic tab's renderer / display-area notices are gone; the guide keeps them)
   if(!boxes)cv.line(84,y+h-1,1536,y+h-1,0.6,'#292d34');y+=h;
  });
  if(this.tab===3){const a=this.alertStatus(cfg);if(a)cv.text(a,84,428,21,'#ffad45',{literal:true});}
  // Cafe watermark in the free bottom-right corner of the HUD, cluster and navigation tabs (not on Basic: its rows fill the screen).
  if(this.sub){if(this.keys().length<=7&&this.sub!=='hudDanger')cv.text((SUB_PARENT[this.sub]==='carAll'?tr('Car settings')+' › ':'')+tr(this.itemOf(this.sub).label)+(CAR.scope(this.sub)==='all'?'  ·  '+tr('The same in every drive mode and BC page'):''),100,84+this.keys().length*46+60,24,'#91a1b6',{literal:true});
   // (1.6.8) Danger alerts: in turn every 2 s in one place, its Position / size
   if(this.sub==='hudDanger'){cv.text(tr('One place for all. Those that come together show two at a time, from three on in turn every 2 s.'),100,410,18,'#a8b6c8',{literal:true});
    // (1.6.119, the user) a small note: where the two show
    cv.text(tr('A new one covers what is there for 2 s; under a vehicle alert it shows for those 2 s only. Cut-in, pedestrian: here with the lane lines on too.'),100,434,18,'#ffad45',{literal:true});
    this.button(cv,targets,tr('Danger alerts')+' · '+tr('Position / size'),84,448,346,64,()=>{this.dangerReturn=true;this.openLayout('features','Danger');},false,'danger-place');this.fitText(cv,tr(OVERLAP_AT),454,488,19,'#a8b6c8',736);}
   this.backButton(cv,targets);}
  if(this.tab===0&&!this.sub)this.scopeLegend(cv);
  if(this.sub==='hudLamps'||this.sub==='hudAlerts'){if(this.sub==='hudAlerts')this.carLink(cv,targets,'Alert sounds',84,352,500,64,'cgSound','alertSounds');
   else [['Alert sounds','cgSound','alertSounds'],['Evening mode','cgApp','evening']].forEach(([l,g,k],i)=>this.button(cv,targets,tr(l)+' ›',700+i*255,448,245,64,()=>this.carGo(g,k),false,'go-'+k,22));}
  if(this.tab>0)require('./settings-bg').mark(cv,W,H);
  if(this.tab===3)cv.text(HUD_WARNING,84,492,19,'#91a1b6');
 }
 // Live check lines (from the background app's status) so a car without the value can be told apart.
 outsideStatus(cfg){
  const items=D.auxConfig(cfg[this.display()+'AuxConfig']).items;if(!items.includes('outside'))return '';
  const live=this.liveState&&this.liveState.auxiliary;if(!live)return tr('Outside temperature')+': '+tr('waiting for the background app');
  const v=live.values&&live.values.outside,src=(live.sources||[]).find(e=>e.field==='ExteriorTemperature'),d=live.diagnostics&&live.diagnostics.outside;
  if(typeof v==='number')return tr('Outside temperature')+': '+v.toFixed(1)+' °C · '+tr('received')+' '+(src?src.received:0);
  const su=live.setup&&live.setup.ExteriorTemperature;
  if(!src){if(!su)return tr('Outside temperature')+': '+tr('signal not installed for this app (reinstall from the Store)');
   return tr('Outside temperature')+': '+(su.state==='no_config'?tr('no interface config installed'):su.state==='field_missing'?tr('field missing in the installed config'):tr('not readable'))+' · '+(su.error||su.fieldKeys.concat(su.configFields).join(','));}
  if(src.error)return tr('Outside temperature')+': '+tr('subscription error')+' · '+src.error;
  if(!src.available)return tr('Outside temperature')+': '+tr('car interface not available yet');
  if(!src.received)return tr('Outside temperature')+': '+tr('subscribed, no value from the car yet');
  return tr('Outside temperature')+': '+tr('received')+' '+src.received+' · '+tr('raw')+' '+(d?String(d.raw):'?')+' ('+(d?d.result:'?')+')';
 }
 // Vehicle alerts from the car: query state, replies, the alert kinds in the last reply, what shows now.
 alertStatus(cfg){
  if(cfg.hudCarAlerts==='off')return '';const head=tr('Vehicle alerts'),a=this.liveState&&this.liveState.vehicleAlerts;if(!a)return head+': '+tr('waiting for the background app');
  const parts=[],o=a.overlay||{};
  // speeding / children signs: the camera's sign recognition and the vehicle speed (received counts)
  if(D.alertHas(cfg.hudCarAlerts,'speed')||D.alertHas(cfg.hudCarAlerts,'school')){const s=a.signs||[],n=f=>{const e=s.find(x=>x.field===f);return !e||!e.configured?'X':String(e.received);};
   // (1.6.52) in brackets the last values: the car's class (the limit / 5) and the number the camera read
   const g=a.diagnostics||{},last=v=>v===null||v===undefined?'':' ('+v+')';
   parts.push(tr('Sign recognition')+' '+n('TrafficSignRecognition')+last(g.rawClass)+' · '+tr('Camera')+' '+n('TrafficSignRecognitionFrontCamera')+last(g.lastCamera)+' · '+tr('Speed')+' '+n('statusCarSpeed2'));}
  // speed cameras: the navigation's route events
  if(D.alertHas(cfg.hudCarAlerts,'camera')){const k=x=>(a.kinds&&a.kinds[x])||0;
   parts.push(a.state==='waiting'?tr('route events not available yet'):a.state==='types_rejected'?tr('the car refused the alert query'):!a.replies?tr('Speed camera')+' '+tr('no reply yet'):tr('Speed camera')+' '+(k('speedCamera')+k('speedSectionCamera'))+'/'+a.replies);}
  // (1.6.52) the public list needs the car's position, which the car gives only to the helper (root)
  if(cfg.hudCarCams!=='nav'&&a.list&&a.list.helper===false)parts.push(tr('camera list: helper not installed'));
  if(o.shown)parts.push(tr('shown'));
  return head+': '+parts.join(' · ');
 }
 // Settings per driver: on / off and whose settings are in use (driver 1, 2 ... in the order first seen).
 // The door-open warning: on / off, and whether the car's door status arrives (and which doors are open now).
 doorValue(cfg){
  if(cfg.hudDoorAlert==='off')return tr('Off');const d=this.liveState&&this.liveState.doors;if(!d)return tr('On');
  if(d.state==='not_installed')return tr('On')+' · '+tr('not installed (reinstall from the Store)');
  if(d.state==='error')return tr('On')+' · '+tr('subscription error');
  return tr('On')+(d.open&&d.open.length?' · '+tr('open')+' '+d.open.length:'');
 }
 driverValue(){
  if(this.settings.get('driverProfiles')!=='on')return tr('Off');
  const s=typeof this.driverStatus==='function'?this.driverStatus():null;if(!s)return tr('On');
  if(s.state==='ready'&&s.driver)return tr('On')+' · '+(s.name?s.name+(s.drivers>1?' ('+s.driver+' / '+s.drivers+')':''):tr('Driver')+' '+s.driver+(s.drivers>1?' / '+s.drivers:''))+this.greetingValue();
  return tr('On')+' · '+tr(s.state==='error'||s.state==='unavailable'?'driver not readable':'reading the driver');
 }
 // What the greeting did last (driver-greeting.js status): shown, a restart within 10 minutes not greeted, or no
 // display ready in time; with how long ago.
 greetingValue(){
  let g=null;try{g=require('./driver-greeting').status();}catch(e){}if(!g||!g.last&&!g.waiting)return '';
  if(g.waiting)return ' · '+tr('Greeting waiting');
  const m=Math.max(0,Math.round((Date.now()-g.last.wall)/60000)),ago=m<1?tr('just now'):m+tr(' min ago');
  return ' · '+tr({shown:'Greeting shown',restart:'Greeting skipped (restart within 10 min)',autostop:'Greeting skipped (auto start-stop)',not_ready:'Greeting missed (display not ready)',bye:'Goodbye shown',bye_not_ready:'Goodbye missed (display off)'}[g.last.what]||g.last.what)+' '+ago;
 }
 // (1.4.9, the user: "Do not yield" on the ACC row seemed not to work) what the cluster does now and why: this app giving
 // way, or the car's own display (or another app) holding the place. From the background app's state; nothing is changed.
 // (1.5.103) what the HUD does now and why, from the background app's state (cluster-render's loss guard with its reason,
 // the renderer not connected, shown, or the reason it is not); nothing is changed
 hudStatus(){
  const s=this.liveState,o=s&&s.outputs&&s.outputs.hud,h=tr('HUD now')+': '+favNow(s,'hud');if(!o)return h+tr('waiting for the background app');
  if(o.reason==='renderer_quarantined')return h+tr('Renderer quarantined this app until the next ignition')+(o.quarantine?' · '+tr('reason')+': '+o.quarantine:'');
  if(o.reason==='renderer_unavailable')return h+tr('Waiting for cluster renderer')+' (cluster-render)';
  // (1.6.122, a user: every mode set to the stock display, yet "Redline shown") the drive mode the car is in now, and the
  // guidance alone over the stock display told apart from the Redline screen: it goes by the Navigation display setting
  // (1.7.98) no drive mode the app knows, taken as Comfort: said, with the value the car sent
  const mode=o.modeGuess?tr('drive mode not known')+(o.modeRaw?' ('+o.modeRaw+')':'')+' · ':o.mode?tr(o.mode==='ADAPTIVE'?'Adaptive':MODE_LABELS[D.groupOf(o.mode)])+' · ':'';
  // (1.7.98) the guidance without the chosen layout: why
  if(o.requested&&o.faceOff)return h+mode+tr(o.faceOff==='memory'?'only the guidance: no memory left for the layout (turn off features not used)':o.faceOff==='rpm_invalid'?'only the guidance: the engine rpm does not fit the vehicle type':'only the guidance: no engine rpm yet for the layout');
  // (1.7.13) no layout chosen: the car's own HUD with the features, in a mode set to Redline too
  if(o.reason==='stock'||o.requested&&o.renderRpm===false){const c=typeof this.config==='function'?this.config():{},none=n0(c,'hud');if(none&&D.modeEntry(c,'hud',o.mode).out==='redline')return h+mode+tr('no layout chosen, only the features');}
  if(o.requested&&o.renderRpm===false)return h+mode+tr('stock display, only the guidance is Redline (Navigation display)');
  if(o.requested)return h+mode+(o.targetState==='shown'?tr('Redline shown')+(s.pageFeatures?' · '+tr('Own features'):''):tr('Waiting for HUD area'));
  if(o.reason==='stock')return h+mode+tr('stock display in this drive mode (setting)');
  // (1.7.98, a cafe photo: "not shown (mode_unknown)" in a parked car) said in words, the code after it
  const why=o.reason==='mode_unknown'?o.modeRaw?tr('a drive mode this app does not know: {n}').replace('{n}',o.modeRaw):tr(o.rpm>=100?'the engine runs, but no drive mode from the car':'no drive mode from the car: start the engine'):
   o.reason==='engine_stopped'?tr('start the engine'):o.reason==='rpm_unknown'?tr('no engine rpm from the car: start the engine'):'';
  return h+mode+tr('not shown')+(why?': '+why:'')+' ('+o.reason+')';
 }
 clusterStatus(){
  const s=this.liveState,o=s&&s.outputs&&s.outputs.cluster;if(!o)return tr('Cluster now')+': '+tr('waiting for the background app');
  const a=s.acc,acc=accText(a);
  const R={acc_yield:'giving way to ACC (this app)',cluster_yield:'giving way to navigation (this app)',stock:'stock display in this drive mode (setting)',bc_yield:'stock display for this BC page (setting)',door_yield:'giving way to the door warning',greeting:'greeting',lanes_wait:"the car's own display until the camera sees the lanes (lead-car helper needed)"};
  let now;
  if(o.requested)now=o.targetState==='shown'?(a&&a.asked&&a.helper==='connected'&&a.on?'Redline shown (not seen if the car turned to its Assist view)':'Redline shown'):o.targetHolder==='foreign'?'another app holds the display (e.g. Map on cluster)':o.targetHolder==='stock'||o.targetState==='parked'?"the car's stock display took the place (car)":'waiting for the display';
  return tr('Cluster now')+': '+favNow(s,'cluster')+acc+' · '+(now?tr(now):R[o.reason]?tr(R[o.reason]):tr('not shown')+' ('+o.reason+')');
 }
 yieldStatus(cfg){
  if(cfg.bcClusterMap!=='on'&&!D.MODE_GROUPS.some(g=>D.groupYield(cfg,g)))return '';const y=this.liveState&&this.liveState.clusterYield;if(!y)return tr('Yield')+': '+tr('waiting for the background app');
  const p=y.projected||{},cp=p.CAR_PLAY||{},aa=p.ANDROID_AUTO||{},f=x=>x===true?'O':x===false?'X':'-';
  return tr('Yield')+': '+tr(y.active?'cluster released':'not now')+' · HUD '+f(y.hud)+' · CarPlay '+f(cp.available)+'/'+f(cp.active)+'/'+f(cp.metadataAvailable)+' · AA '+f(aa.available)+'/'+f(aa.active)+'/'+f(aa.metadataAvailable)+(y.provider?' · '+y.provider:'');
 }
 // (1.6.22, the user) a settings screen whose choices are saved at once ends with Done (the same as Back: to its menu); a
 // step of a longer setup, a screen opened from another one and a submenu keep Back
 backLabel(){const o=this.open;return !o||SUB_BACK.includes(o)&&!(this.bcEdit&&(o==='rlDesign'||o==='myPic'))?'Back':tr('Done');}
 backButton(cv,targets){this.button(cv,targets,this.backLabel(),1210,448,326,64,()=>this.back(),false,'back');}
 drawChoices(cv,cfg,targets){
  const item=this.item(),list=options(item,cfg),start=Math.max(0,Math.min(list.length-4,this.choice-1));cv.text(tr(ROW_LABELS[item.key]||item.label),100,126,32,'#ef4050');
  list.slice(start,start+4).forEach((o,row)=>{const i=start+row,y=148+row*72;this.button(cv,targets,tr(o[1]),84,y,1452,68,()=>this.choose(i),this.choice===i,'choice'+i);});
  const note=CHOICE_NOTES[item.key];if(note&&list.length<=3)note.forEach((l,i)=>cv.text(tr(l),100,148+list.length*72+30+i*30,21,'#91a1b6',{literal:true}));
  this.backButton(cv,targets);
 }
 drawAuxMode(cv,cfg,targets){
  cv.text('Auxiliary information',100,126,32,'#ef4050');
  const ar=this.arAux();['Gauges','Text','No auxiliary information'].forEach((name,i)=>{if(ar&&!i)return;this.button(cv,targets,tr(name),84+i*488,180,464,110,()=>this.choose(i),this.choice===i,'aux-mode'+i);});   // (1.5.112) AR navigation: text or none (the gauges' place left empty)
  cv.text('Select items on the next screen. Changes apply only after OK.',100,360,26,'#a8b6c8');
  // the Calm clock's colours (1.3.71): cool or warm, for both displays
  if(RL.style(cfg,this.display())==='calm'){const warm=cfg.calmTone==='warm';this.button(cv,targets,tr('Colours')+': '+tr(warm?'Warm':'Cool'),84,448,440,64,()=>{this.settings.set('calmTone',warm?'cool':'warm');this.changed();},false,'calm-tone');
   this.carLink(cv,targets,'Clock time',544,448,500,64,'cgCar','clockZone');cv.text(tr('Calm clock'),100,420,22,'#a8b6c8');}
  this.backButton(cv,targets);
 }
 drawAuxSelect(cv,cfg,targets){
  const draft=this.draft,limit=draft.mode==='gauges'?2:4;cv.text(t(draft.mode==='gauges'?'Select gauges':'Select text items')+' (1–'+limit+')',100,128,32,'#ef4050',{literal:true});
  D.metricsNow().forEach((id,i)=>{const index=draft.items.indexOf(id),x=84+(i%5)*292,y=150+Math.floor(i/5)*62,blocked=this.auxBlocked(id,cfg);   // (1.6.116) five a row, 16 items in four rows, 18 on a diesel
   this.button(cv,targets,index>=0?(index+1)+'. '+tr(D.LABELS[id]):D.GAUGE_ONLY.includes(id)?tr(D.LABELS[id])+' · '+tr('Horizontal gauges only'):tr(D.LABELS[id]),x,y,280,56,()=>this.toggleMetric(id),index>=0,'metric-'+id);
   if(blocked&&index<0)cv.roundRect(x,y,280,56,6,[0,0,0,150]);   // can't be chosen here: dimmed
  });
  if(draft.mode==='gauges'&&this.auxBlocked('clock',cfg))cv.text(tr('Upright gauges on this layout: no clock or gear.'),1516,424,22,'#ff8a8a',{align:'right'});
  const phone=(this.liveState||{}).phoneLink;
  if(draft.items.includes('phoneCharge')&&(cfg.hudMsg!=='on'||phone&&typeof phone.battery!=='number'))cv.text(tr(cfg.hudMsg!=='on'?'Phone battery: turn Phone link on (Android phone app).':'Nothing from the phone yet: press 배터리 지금 보내기 in the phone app.'),100,424,24,'#ffd27a',{literal:true});
  else cv.text('Selection order sets the left and right positions.',100,424,24,'#a8b6c8');
  this.button(cv,targets,'OK',84,448,326,64,()=>this.commitAux(),draft.items.length>0,'ok');
  if(draft.items.includes('clock'))cv.text(tr('Clock time')+': '+tr('Car settings')+' › '+tr('Car and units'),430,488,20,'#a8b6c8',{literal:true});
  this.backButton(cv,targets);
 }
 preview(cv,cfg,x,y,width,display){
  const painter=display==='cluster'?CLUSTER:HUD,clean=Object.assign({},cfg);
  D.PARTS.forEach(p=>['OffsetX','OffsetY','WidthScale','HeightScale'].forEach(k=>{clean[display+p+k]=D.defaults[display+p+k];}));
  const s=width/painter.W,state={config:clean,rpm:Math.round(cfg.shiftRpm*0.92/10)*10,gear:'M3',shift:false,flash:true,torqueNm:300,powerPS:180,torquePeak:380,powerPeak:220,aux:{speedNow:62,boost:0.85,oil:95,coolant:90,gearbox:78,outside:18,gforce:0.35,gLat:0.25,gLong:0.24}};
  const target=vector(cv,x,y,s);target.part=(cfg,d,name,bounds,paint)=>paint(vector(cv,x+(cfg[d+name+'OffsetX']||0)*s,y+(cfg[d+name+'OffsetY']||0)*s,s));painter.draw(state,target);
 }
 previewHUD(cv,cfg,x,y,width){this.preview(cv,cfg,x,y,width,'hud');}
 drawDesign(cv,cfg,targets){
  const display=this.display();['Top alert bar','Circle beside gear'].forEach((label,i)=>{
   const x=84+i*740;this.button(cv,targets,label,x,106,712,64,()=>this.choose(i),!RL.active(cfg,display)&&(cfg[display+'AlertStyle']==='circle')===(i===1),'design'+i);
   cv.text(tr('Gauge support'),x+700,124,17,'#5ee08f',{align:'right',literal:true});
   const preview=Object.assign({},cfg);preview[display+'AlertStyle']=i?'circle':'bar';preview[display+'Design']='own';const pw=display==='cluster'?590:690,painter=display==='cluster'?CLUSTER:HUD;
   cached(cv,'own|'+display+'|'+JSON.stringify(preview),x+10,182,pw,painter.H*pw/painter.W+2,(c,px,py)=>this.preview(c,preview,px,py,pw,display));
  });this.button(cv,targets,tr('Redline app layouts')+(RL.active(cfg,display)?' · '+tr(RL.NAMES[RL.style(cfg,display)]):''),84,448,1100,64,()=>this.choose(2),RL.active(cfg,display),'design2');
  this.backButton(cv,targets);
 }
 // The Redline app's nine HUD layouts with live previews (sample: 6300 rpm, 3rd gear).
 drawRedlineDesigns(cv,cfg,targets){
  cv.text(tr('Redline app layouts'),100,126,32,'#ef4050',{literal:true});
  const d=this.display(),current=RL.style(cfg,d),sample=Object.assign({},previewBase()),state={config:sample,rpm:6300,gear:'M3',shift:false,flash:false,mode:'SPORT',torqueNm:380,powerPS:260,aux:{boost:1.1,oil:96,coolant:92,gearbox:81,outside:18,clock:'23:00'}};
  // Four columns: the Redline app's nine, then Cluster Redline's five; each preview fitted to its cell.
  // Rows shrink when the list needs a fifth row (the cluster's seventeen layouts); (1.7.13) five columns from twenty-one on.
  const list=designList(d,this.config()),oldKey=d+'RlOldHidden',old=D.oldOn(cfg,d),cols=list.length>20?5:4,rows=Math.ceil(list.length/cols),pitch=Math.min(80,Math.floor(304/rows)),bh=pitch-4,step=cols===5?293:366,bw=step-12;
  const now=designNow(cfg,d);
  list.forEach((st,i)=>{const x=84+(i%cols)*step,y=138+Math.floor(i/cols)*pitch,on=st===now;
   if(JAM[st]){this.button(cv,targets,'',x,y,bw,bh,()=>this.pickLayout(i),on,'rl-'+st);
    const pc=Object.assign({},previewBase());pc[d+'Design']='own';pc[d+'AlertStyle']=st==='jam-circle'?'circle':'bar';pc[oldKey]=!old;const painter=d==='cluster'?CLUSTER:HUD,pw=Math.min(bw-24,(bh-24)*painter.W/painter.H);
    cached(cv,'jam|'+d+'|'+(old?'old|':'')+st+'|'+require('./strings').language()+'|sample',x+8,y+4,pw,painter.H*pw/painter.W+2,(c,px,py)=>this.preview(c,pc,px,py,pw,d));
    cv.text(tr(JAM[st]),x+bw-8,y+bh-6,17,on?'#ffffff':'#b8c5d4',{align:'right',literal:true});return;}
   // (1.6.17) the cluster's Music layout: the album cover filling the display (cover-fill.js), a sample cover
   if(d==='cluster'&&st==='music'){this.button(cv,targets,'',x,y,bw,bh,()=>this.pickLayout(i),on,'rl-'+st);const ph=bh-24,pw=Math.round(ph*1088/480);
    cached(cv,'fill|'+d+'|sample',x+8,y+4,pw,ph,(c,px,py)=>require('./cover-fill').sketch(c,'fill',null,px,py,pw,ph));
    cv.text(tr(RL.NAMES[st]),x+bw-8,y+bh-6,17,on?'#ffffff':'#b8c5d4',{align:'right',literal:true});return;}
   // the cluster's Lane lines (cluster-lanes.js)
   if(st==='lanes'){this.button(cv,targets,'',x,y,bw,bh,()=>this.pickLayout(i),on,'rl-'+st);const ph=bh-10,pw=Math.round(ph*1088/480);picture(cv,'face|'+laneKey(cfg)+'|'+pw,clusterLanePic(cfg,pw,ph),x+8,y+5);cv.text(tr(RL.NAMES[st]),x+bw-8,y+bh-6,17,on?'#ffffff':'#b8c5d4',{align:'right',literal:true});return;}
   if(st==='none'){this.button(cv,targets,'',x,y,bw,bh,()=>this.pickLayout(i),on,'rl-none');cv.text(tr('Features only'),x+10,y+22,15,'#7d8794',{literal:true});cv.text(tr(RL.NAMES[st]),x+bw-8,y+bh-6,17,on?'#ffffff':'#b8c5d4',{align:'right',literal:true});return;}
   const k=Math.min(200/RL.IW,(bh-24)/RL.heightOf(st));
   this.button(cv,targets,'',x,y,bw,bh,()=>this.pickLayout(i),on,'rl-'+st);
   // whether the layout draws the auxiliary items as bar gauges in gauge mode, or as text only
   const g=RL.GAUGE_LAYOUTS.includes(st);cv.text(tr(g?'Gauge support':'Text only'),x+bw-8,y+22,15,g?'#5ee08f':'#7d8794',{align:'right',literal:true});
   sample[d+'Design']='rl-'+st;sample[oldKey]=!old;const shown=Object.assign({},state,{config:Object.assign({},sample),aux:Object.assign({gLat:0.3,gLong:-0.25,gforce:0.39},state.aux)});
   cached(cv,'rl|'+d+'|'+(old?'old|':'')+st+'|'+require('./strings').language()+'|sample',x+8,y+4,RL.IW*k+2,RL.heightOf(st)*k+2,(c,px,py)=>RL.paint(c,shown,k,px,py,0,d));
   cv.text(tr(RL.NAMES[st]),x+bw-8,y+bh-6,17,on?'#ffffff':'#b8c5d4',{align:'right',literal:true});
  });
  // (1.6.89, the user) the M mark shown or not, chosen with the layout; while shown it is a part of its own on Position / size
  if(this.markButton(cfg))this.button(cv,targets,tr('M mark')+' · '+tr(D.markOn(cfg,d)?'On':'Off'),84,448,340,64,()=>this.toggleMark(),D.markOn(cfg,d),'rl-mmark');
  // (1.6.105, the user: a button like the M mark's) the nixie digits, the HUD's
  if(this.nixieButton(cfg))this.button(cv,targets,tr('Nixie digits')+' · '+tr(D.nixieOn(cfg)?'On':'Off'),436,448,340,64,()=>this.toggleNixie(),D.nixieOn(cfg),'rl-nixie');
  if(this.nixieButton(cfg)&&D.nixieOn(cfg)&&NO_NIXIE.includes(now))cv.text(tr('No digits to change here'),606,508,13,'#ffffff',{align:'center',literal:true});
  const lyrics=now==='music';if(lyrics)this.button(cv,targets,tr('Choose the music look'),436,448,340,64,()=>this.openLyrics(),false,'music-lyrics');
  if(now==='lanes')this.button(cv,targets,tr('Choose the lane look'),436,448,340,64,()=>this.openLaneLook(),false,'lane-look');
  // (1.7.90, the user: some like the earlier drawings better) the designs as they were drawn before 1.7.57, in the list too
  this.button(cv,targets,tr('Earlier look')+' · '+tr(old?'On':'Off'),d==='hud'||lyrics||now==='lanes'?788:436,448,340,64,()=>this.toggleOld(),old,'rl-old');
  this.backButton(cv,targets);
 }
 // not on the cluster's Music layout: the album cover fills it
 markButton(cfg){return !n0(cfg,this.display())&&!(this.display()==='cluster'&&(cfg.clusterDesign==='rl-music'||cfg.clusterDesign==='rl-lanes'));}
 // the Music layout has no such figures
 nixieButton(cfg){return this.display()==='hud'&&cfg.hudDesign!=='rl-music'&&cfg.hudDesign!=='rl-none';}
 pickSwitches(cfg){return (this.markButton(cfg)?['mmark']:[]).concat(this.nixieButton(cfg)?['nixie']:[],['old']);}
 toggleOld(){const d=this.display();this.settings.set(d+'RlOldHidden',D.oldOn(this.config(),d));this.changed();}
 toggleNixie(){this.settings.set('hudRlNixieHidden',D.nixieOn(this.config()));this.changed();}
 // (1.6.89, the user: in the BC mode screens too) a page set up again: its M mark button (1.6.105: and the nixie digits') as that page has it
 pageMark(setup,d){D.SWITCHES[d==='hud'?'hud':'cluster'].forEach(k=>this.pageSwitch(setup,d,k));}
 pageSwitch(setup,d,k){const own=setup&&setup.layout&&typeof setup.layout[k]!=='boolean'&&D.OFF_KEYS.includes(k)?true:setup&&setup.layout&&setup.layout[k],kept=BC.keptOf(this.settings)[d],v=typeof own==='boolean'?own:kept?kept[k]!==false:null;if(v!==null&&v!==(this.settings.get(k)!==false))this.settings.set(k,v);}
 toggleMark(){const d=this.display();this.settings.set(d+'RlMarkHidden',D.markOn(this.config(),d));this.changed();}
 // The car's turn signal input, for checking in the car: subscription, notifications received, last direction.
 turnStatus(){
  // (1.4.22, the user: the turn signal shows on no other body) what the car's light module gives, for checking another car:
  // the subscription, whether the car offers it, the error, and the value as received (what to read it from)
  const head=tr('Turn signal input'),s=this.liveState&&this.liveState.turnSignal;if(!s)return [head,tr('waiting for the background app')];
  if(s.state==='not_installed')return [head+': '+tr('not installed (reinstall from the Store)'),tr('No light module (de.bmw.body.Light) in this car\'s software')];
  if(s.state==='error')return [head+': '+tr('subscription error'),s.error||''];
  const offered=s.available===true?tr('offered by the car'):s.available===false?tr('not offered by the car'):tr('not yet known');
  const b=this.liveState&&this.liveState.blindSpot,side=v=>v===2?tr('warning'):v===1?tr('car'):'-';
  const blind=!b||!b.on?'':' · '+tr('Blind spot')+' '+(b.refused?tr('not supported by this car'):b.good?side(b.left)+' / '+side(b.right):b.reading?tr('reading'):tr('engine off'));
  // (1.4.48) the left stalk instead, on cars whose indicator fields send nothing
  const st=s.helper&&s.helper.n?tr('Lead-car helper')+' Indicators '+s.helper.hex+' · '+tr('received')+' '+s.helper.n:s.stalk&&s.stalk.n?tr('Stalk')+' '+s.stalk.raw+' · '+tr('received')+' '+s.stalk.n:'';
  if(!s.received&&st){const d={off:'Off',left:'Left',right:'Right',both:'Both (hazards)'}[s.indicator]||String(s.indicator);return [head+': '+tr(s.helper&&s.helper.n?'from the helper':'from the stalk')+' · '+tr(d)+(blind||''),st+' · '+tr('indicator fields send nothing')];}
  if(!s.received)return [head+': '+tr('no value from the car yet')+' · '+offered,blind?blind.slice(3):''];
  const dir={off:'Off',left:'Left',right:'Right',both:'Both (hazards)'}[s.indicator]||String(s.indicator);
  // (the two known fields' names shortened; any other name as it came)
  const raw=String(s.raw||'').replace(/"/g,'').replace(/controlIndicateDirection/g,'control').replace(/activeFunctionIndicateDirection/g,'active');
  return [head+': '+tr('received')+' '+s.received+' · '+tr(dir)+(s.drawnIn?' · '+tr(s.drawnIn==='redline-hud'?'in the Redline HUD':'overlay'):'')+blind,tr('Value')+' '+(raw.length>68?raw.slice(0,67)+'…':raw)];
 }

 // My design (1.3.50, my-picture-source.js): up to three GIFs from the GIF player, one for each scene (standing still,
 // driving, reverse), the sizes that fit shown first; Fetch copies them into my-pictures/; Next: auxiliary values.
 openMyPic(){this.open='myPic';this.choice=0;if(this.dataDir)require('./my-picture').setDir(this.dataDir);this.myPicList();this.changed();}
 myPicList(){const st=this.myPic=Object.assign(this.myPic||{},{state:'loading',error:null});
  // (1.4.53) the phone's GIFs (helper 0.13.0, phone-gifs/) first, then the GIF player's (theirs even when it is not running)
  require('./my-picture-source').listAll(this.dataDir,(e,files)=>{st.state=e?'error':'ready';st.error=e?e.message:null;st.files=files||[];this.changed();});}
 myPicChoice(){let v={};try{v=JSON.parse(this.settings.get('myPicIds')||'{}')||{};}catch(e){}return v;}
 myPicStep(slot,delta){const files=(this.myPic&&this.myPic.files)||[],ids=[''].concat(files.map(f=>f.id)),c=this.myPicChoice(),i=Math.max(0,ids.indexOf(c[slot]||''));
  c[slot]=ids[(i+delta+ids.length)%ids.length];this.settings.set('myPicIds',JSON.stringify(c));this.changed();}
 myPicFetch(){const st=this.myPic;if(!st||st.busy||!this.dataDir)return;st.busy=true;st.result=null;this.changed();
  require('./my-picture-source').fetchChosen(this.dataDir,this.myPicChoice(),(out)=>{st.busy=false;st.result=out;this.changed();});}
 drawMyPic(cv,cfg,targets){
  const local=[],MPS=require('./my-picture-source'),MP=require('./my-picture'),st=this.myPic||{},B=MP.BOX,SRC=MP.SOURCE,choice=this.myPicChoice();
  const kb=b=>b>=1024*1024?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
  cv.text(tr('Animation')+' · '+tr('My GIFs'),100,118,32,'#ef4050',{literal:true});
  // the sizes (1.3.51): another size is fitted when it is copied, so only the GIF player's own limits apply
  cv.text(tr('Recommended')+': '+tr('canvas')+' '+B.w+' × '+B.h+' · '+tr('other sizes are fitted automatically')+' ('+tr('at most')+' '+SRC.maxW+' × '+SRC.maxH+', '+kb(SRC.maxBytes)+') · '+tr('Over N frames: N kept').replace(/N/g,MP.MAX_FRAMES),100,152,19,'#5ee08f',{literal:true});
  const nPhone=(st.files||[]).filter(f=>f.phone).length,phoneTxt=tr('Phone')+': GIF '+nPhone+' · ';
  const src=phoneTxt+(st.state==='loading'?tr('GIF player')+': '+tr('waiting'):st.state==='error'?tr('GIF player')+': '+tr(st.error==='not_running'?'not running or older than 0.4.3 (update it and open it once)':'not reachable'):tr('GIF player')+': GIF '+(st.files||[]).filter(f=>!f.phone).length);
  cv.text(src+'  ·  '+tr('Smaller GIFs run faster: 160 × 90 10-20 frames a second, 320 × 180 2-6'),100,180,19,st.state==='error'?'#ffad45':'#c1cddd',{literal:true});
  const status=MP.status(),why={missing:'not set',too_large:'file too large',too_big:'canvas too big',not_gif:'not a GIF',no_frames:'no frames',broken:'unreadable',not_running:'GIF player not running',need_drive:'choose the driving GIF first'};
  const res=st.result||{};
  // five scenes (1.3.52: + turning left / right); a turn without its own GIF shows the other one mirrored
  const other={left:'right',right:'left'},stand=slot=>other[slot]&&choice[other[slot]]?tr(other[slot]==='right'?'Uses the right-turn GIF mirrored':'Uses the left-turn GIF mirrored'):tr('Uses the driving GIF');
  [['drive','Driving'],['stop','Standing still'],['reverse','Reverse'],['left','Turning left'],['right','Turning right']].forEach(([slot,label],i)=>{
   const y=190+i*46,id=choice[slot]||'',f=(st.files||[]).find(x=>x.id===id),must=slot==='drive';
   cv.text(tr(label)+(must?' *':''),100,y+29,22,'#f3f5f7',{literal:true});
   this.button(cv,local,'−',290,y,70,40,()=>this.myPicStep(slot,-1),false,'mypic-'+slot+'-prev');
   const fit=f?MPS.fits(f):'ok';
   // no GIF at all: the Animation layout's car (1.3.55); the driving GIF is required once any other is chosen
   const any=Object.keys(choice).some(k=>choice[k]),need=must&&!id&&any;
   let line=!id?(must?tr(any?'Required: choose a GIF':'None: the car picture'):any?stand(slot):tr('None: the car picture')):(f?(f.preset?tr('Built-in')+' · ':f.phone?tr('Phone')+' · ':'')+f.name:/^phone:/.test(id)?tr('Phone')+' · '+id.slice(6)+' · '+tr('deleted'):id)+(f&&f.width?' · '+f.width+' × '+f.height+(MPS.resized(f)&&fit==='ok'?(require('./strings').language()==='ko'?' → ':' > ')+tr('fitted to')+' '+B.w+' × '+B.h:''):'')+(f&&f.bytes?' · '+kb(f.bytes):'')+(fit!=='ok'?' · '+tr(why[fit]):'');
   while(line.length>4&&cv.textWidth(line,20,{literal:true})>560)line=line.slice(0,-2);
   cv.roundRect(372,y,580,40,6,'#1b2027');cv.text(line,386,y+28,19,fit!=='ok'||need?'#ff8a8a':!id?'#91a1b6':'#f3f5f7',{literal:true});
   this.button(cv,local,'+',964,y,70,40,()=>this.myPicStep(slot,1),false,'mypic-'+slot+'-next');
   const s=status.find(x=>x.name===slot)||{},r=res[slot];
   let now=s.ok?tr('In use')+': '+s.w+' × '+s.h+' · '+s.frames+' '+tr('frames'):s.mirrored?tr(s.uses==='right'?'Uses the right-turn GIF mirrored':'Uses the left-turn GIF mirrored'):s.uses==='drive'?tr('Uses the driving GIF'):tr('Car picture (none)');
   if(r&&r.error)now+=' · '+tr('not kept')+' ('+(why[r.error]?tr(why[r.error]):r.error)+')';
   // (1.4.53) the GIF it shows now, small (its first frame; a turn's mirrored one as it shows)
   cv.roundRect(1046,y,75,40,4,'#1b2027');if(s.ok||s.uses){try{MP.draw(cv,{mine:s.ok?slot:s.uses,i:0,set:'cluster',mirror:!!s.mirrored,thumb:i+1},1048,y+1,71,38);}catch(e){}}
   cv.text(now,1132,y+28,16,s.ok||s.uses?'#5ee08f':'#91a1b6',{literal:true});
  });
  const note=res.cleared?tr('No GIF: the Car layout\'s own car is shown.'):res.error?tr(why[res.error]||res.error):tr('No GIF: the car picture. With GIFs the driving GIF is required; scenes without their own show it (a turn: the other turn mirrored first). A change of scene fades.');
  cv.text(note,100,432,16,res.cleared?'#5ee08f':res.error?'#ff8a8a':'#91a1b6',{literal:true});
  this.button(cv,local,st.busy?tr('Fetching'):tr('Apply GIFs'),84,448,236,64,()=>this.myPicFetch(),false,'mypic-fetch',24);
  this.button(cv,local,tr('Refresh'),332,448,170,64,()=>this.myPicList(),false,'mypic-refresh',24);
  // (1.4.53) GIFs straight from a phone (helper 0.13.0): its page opens for 30 minutes
  this.button(cv,local,tr('Upload from phone (QR)'),514,448,318,64,()=>{this.settings.set('gifPageUntil',Date.now()+30*60000);this.open='myPicQr';this.choice=0;this.changed();},false,'mypic-phone',22);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.4.53) My GIFs from a phone: the helper's page (its My GIFs tab) by QR while this page is open (30 minutes,
 // gifPageUntil); the phone uploads, sees and deletes them; the scenes are chosen on the My GIFs screen
 drawMyPicQr(cv,cfg,targets){
  const local=[],x=this.liveState&&this.liveState.navShare,urls=x&&Array.isArray(x.urls)?x.urls:[],g=x&&x.gif||{},left=Math.max(0,(cfg.gifPageUntil||0)-Date.now()),kb=b=>b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
  cv.text(tr('Animation')+' · '+tr('Upload GIFs from a phone'),100,126,32,'#ef4050',{literal:true});
  [tr('1. Connect the phone to the car\'s Wi-Fi (hotspot)'),tr('2. Scan the QR on the right: the upload page opens'),tr('3. Uploaded GIFs join My GIFs; choose the scenes there with - / +')].forEach((t,i)=>cv.text(t,100,190+i*40,22,'#f3f5f7',{literal:true}));
  const helper=!x?tr('waiting for the background app'):x.state!=='connected'?tr('Lead-car helper')+': '+tr('not installed (Store: Cluster Redline lead-car helper)'):x.error?tr('Lead-car helper')+': '+x.error:!x.listening?tr('opening the page'):!g.on?tr('Lead-car helper 0.13.0 needed (update the app in the Store)'):tr('Page open')+' · '+Math.ceil(left/60000)+' '+tr('min left');
  cv.text(helper,100,310,19,x&&x.listening&&g.on?'#5ee08f':'#ffad45',{literal:true});
  cv.text(tr('GIFs in the car')+': '+(g.on?g.count+' · '+kb(g.bytes||0):'-')+' ('+tr('see and delete them on the phone page')+')',100,350,19,'#c1cddd',{literal:true});
  cv.text(tr('One at most 6 MB and 640 × 360 · other sizes fitted to 320 × 180 · GIFs only · at most 30'),100,390,17,'#91a1b6',{literal:true});
  if(x&&x.listening&&urls.length){
   const k=(this.shareIndex||0)%urls.length,url=urls[k].url+'gif';let code=null;try{code=qrOf(url);}catch(e){}
   if(code){const box=220,m=Math.floor(box/(code.size+8)),side=m*(code.size+8),x0=1300-side/2,y0=96;cv.fillRect(x0,y0,side,side,'#ffffff');
    for(let yy=0;yy<code.size;yy++)for(let xx=0;xx<code.size;xx++)if(code.get(xx,yy))cv.fillRect(x0+(xx+4)*m,y0+(yy+4)*m,m,m,'#000000');
    const m2=/^http:\/\/([^:/]+)(:\d+\/gif)$/.exec(url),host=m2?m2[1]:url,rest=m2?m2[2]:'',hw=cv.textWidth(host,24,{literal:true}),pw=cv.textWidth(rest,24,{literal:true}),hx=1300-(hw+pw)/2,y1=y0+side+30;
    cv.text(host,hx,y1,24,'#f3f5f7',{literal:true});cv.text(rest,hx+hw,y1,24,'#ffd84a',{literal:true});
    if(urls.length>1)this.button(cv,local,tr('Other address'),1150,y1+12,300,44,()=>{this.shareIndex=(this.shareIndex||0)+1;this.changed();},false,'mypicqr-next',20);}
  }
  this.button(cv,local,tr('Close the page'),84,448,300,64,()=>{this.settings.set('gifPageUntil',0);this.open='myPic';this.choice=0;this.myPicList();this.changed();},false,'mypicqr-close',24);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // The BC button check (1.3.39): press BC through the stock BC pages; if each page brings back its own value, each
 // page can get its own Redline cluster screen; if the value only grows, only the presses can be counted.
 drawBcCheck(cv,cfg,targets){
  const local=[],s=this.bcDiag?this.bcDiag.status():null;
  cv.text(tr('BC button check'),100,126,32,'#ef4050',{literal:true});
  cv.text(tr('Press BC several times so the stock BC pages of the cluster go round once.'),100,170,22,'#c1cddd',{literal:true});
  cv.text(tr('The left stalk shows 64 while BC is held, 0 when let go: each press is counted (BC presses).'),100,200,19,'#91a1b6',{literal:true});
  const block=(title,key,track,y)=>{
   cv.text(tr(title),100,y,24,'#f3f5f7',{literal:true});
   const st=s&&s.state[key];
   if(!s||st==='off'){cv.text(tr('waiting'),100,y+44,30,'#8d97a4',{literal:true});return;}
   if(st==='not_installed'){cv.text(tr('not installed (reinstall from the Store)'),100,y+40,24,'#ffad45',{literal:true});return;}
   if(st==='error'){cv.text(tr('subscription error'),100,y+40,24,'#ffad45',{literal:true});return;}
   cv.text(track.now===null?'-':track.now,100,y+48,40,'#37c6ff',{font:'num',literal:true});
   cv.text(tr('changes')+' '+track.changes+' · '+tr('received')+' '+track.received,420,y+40,22,'#c1cddd',{literal:true});
   let line=track.history.map(h=>h.value).join('  <  ');while(line.length>4&&cv.textWidth(line,20,{literal:true})>1060)line=line.slice(0,line.lastIndexOf('  <  '));
   if(line)cv.text(tr('newest first')+': '+line,420,y+70,20,'#91a1b6',{literal:true});
  };
  block('Left stalk switches','stalk',s&&s.stalk,260);
  if(s&&s.state.stalk==='reading')cv.text(tr('BC presses')+' '+s.presses,100,400,26,'#f3f5f7',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // The HUD headway badge (1.3.37): off / simple / detailed, what the colours mean, what the car sends (to check the
 // signal on a car it has not been seen on), and Position / size.
 headwayValue(cfg){
  if(cfg.hudHeadway==='off')return tr('Off');const mode=tr(cfg.hudHeadway==='simple'?'Simple':'Detailed'),h=this.liveState&&this.liveState.headway;
  if(!h)return mode;if(h.unsupported)return mode+' · '+tr('this car does not give the app the car ahead');if(h.state==='not_installed'&&!(h.assist&&h.assist.state==='subscribed'))return mode+' · '+tr('not installed (reinstall from the Store)');if(h.state==='error')return mode+' · '+tr('subscription error');
  return mode+(h.now?' · '+(h.now.headway!==null?h.now.headway.toFixed(1)+' s · ':'')+Math.round(h.now.gap)+' m':' · '+tr('no car ahead'));
 }
 drawHeadway(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Lead-car headway'),100,126,32,'#ef4050',{literal:true});
  [['off','Off'],['simple','Simple'],['detail','Detailed']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*340,146,326,64,()=>set('hudHeadway',o[0]),cfg.hudHeadway===o[0],'headway-'+o[0]));
  this.carLink(cv,local,'Correction and unit',1110,146,424,64,'cgCar','carGap');
  cv.text(tr('The car ahead as the radar measures it. Simple: the distance only. Detailed: the time gap at your speed, the distance and the closing speed.'),100,252,21,'#c1cddd',{literal:true});
  cv.text(tr('Standing behind a car that moves off: Moving off in green for 3 s.'),330,122,18,'#3ddc6a',{literal:true});
  // (1.5.25) the safe step's colour: blue (as before) or white; amber and red stay. Bottom left, clear of the car's values
  // (1.6.63) HUD lamps' own row; the drive modes are still the lane lines' (display-config inChosenModes)
  cv.text(tr('Drive modes: as chosen in Lane lines, More settings'),100,444,16,'#ffad45',{literal:true});
  // (1.8.9, the user) the car and the usual colour on a screen of their own
  this.button(cv,local,tr('Choose the car')+': '+tr(HEADWAY_CARS.find(o=>o[0]===cfg.hudHeadwayLook)[1])+' · '+tr(cfg.hudHeadwayColor==='white'?'White':'Blue'),84,448,696,64,()=>{this.open='headwayCar';this.choice=0;this.changed();},false,'headway-car');
  {const hh=this.liveState&&this.liveState.headway;
   if(hh&&hh.unsupported)cv.text(tr('Neither the radar nor the Drive assist view is offered to apps on this car (the cluster gets them directly): the badge cannot show here.'),100,284,19,'#ffad45',{literal:true});
   // (1.3.107) two lines: one ran off the screen's right edge; split at the first ' · ' (Korean) or '; ' (English)
   else{const all=tr('Colours only while closing in: fast (5 km/h+) under 1.0 s red, under 1.5 s amber; slowly under 1.0 s amber. The same speed: cyan. Below 12 km/h the distance only.'),
     dot=all.indexOf(' · '),semi=all.indexOf('; '),useDot=dot>0&&(semi<0||dot<semi),k=useDot?dot:semi;
    if(k>0){cv.text(useDot?all.slice(0,k):all.slice(0,k+1),100,270,18,'#91a1b6',{literal:true});cv.text(all.slice(k+(useDot?3:2)),100,292,18,'#91a1b6',{literal:true});}
    else cv.text(all,100,284,19,'#91a1b6',{literal:true});}}
  // what arrives: the raw values, to check the signal on this car
  const h=this.liveState&&this.liveState.headway,r=h&&h.raw||{},f=v=>v===null||v===undefined?'-':String(v);
  cv.text(this.headwayValue(cfg),100,322,21,h&&h.unsupported?'#ffad45':'#c1cddd',{literal:true});
  // whether the car offers the radar's service to the app at all, and on which instance (1.3.65)
  if(h&&cfg.hudHeadway!=='off'&&h.state==='subscribed')cv.text(tr('Radar service')+': '+(h.available===true?tr('offered'):h.available===false?tr('not offered (the car does not send it now)'):'-')+(h.instance?' · '+tr('instance')+' '+h.instance:''),100,364,16,h.available?'#5ee08f':'#ffad45',{literal:true});
  // the car's Drive assist view (1.3.68, 1.3.69): offered or not, what came
  if(h&&cfg.hudHeadway!=='off'&&h.assist){const a=h.assist,ar=a.raw||{},rc=a.received||{},src=x=>!x?tr('not in the catalog'):x.offered?tr('offered'):tr('not offered');
   cv.text(tr('Drive assist view')+': '+(a.state==='not_installed'?tr('not installed (reinstall from the Store)'):'ACC '+src(a.acc)+' · '+tr('objects')+' '+src(a.objects)+' · '+tr('received')+' '+(rc.acc||0)+' / '+(rc.objects||0)+(ar.lead?' · '+tr('car followed')+' #'+f(ar.lead.id)+' x '+f(ar.lead.x):'')),100,384,16,rc.acc||rc.objects?'#5ee08f':a.acc&&a.acc.offered||a.objects&&a.objects.offered?'#c1cddd':'#ffad45',{literal:true});}
  // the front camera's object list (1.3.73): offered or not, what came, the car followed (metres ahead, as sent)
  if(h&&cfg.hudHeadway!=='off'&&h.camera){const c=h.camera,cr=c.received||{},cw=c.raw||{};
   cv.text(tr('Front camera objects')+': '+(c.state==='not_installed'?tr('not installed (reinstall from the Store)'):(c.offered===true?tr('offered'):c.offered===false?tr('not offered'):'-')+(c.instance?' ('+tr('instance')+' '+c.instance+')':'')+' · '+tr('received')+' '+(cr.rec||0)+' / '+(cr.pos||0)+' · '+tr('cars')+' '+f(cw.objects)+' · '+tr('car followed')+' '+(cw.lead?'#'+cw.lead.id+' '+cw.lead.x+' m':'-')),100,404,16,cr.rec||cr.pos?'#5ee08f':c.offered?'#c1cddd':'#ffad45',{literal:true});}
  // Cluster Redline's root helper (1.3.74): installed and answering, what it receives
  if(h&&cfg.hudHeadway!=='off'&&h.helper){const x=h.helper,cm=x.cam||{},rd=x.radar||{},on=x.state==='connected'||x.lines>0;
   cv.text(tr('Lead-car helper')+': '+(!on?tr('not installed (Store: Cluster Redline lead-car helper)'):tr('connected')+' · '+tr('camera')+' '+tr('received')+' '+(cm.rx||0)+(cm.lead?' · '+tr('car followed')+' #'+cm.lead.id+' '+cm.lead.m+' m':' · '+tr('no car ahead'))+(typeof cm.objects==='number'?' · '+tr('road users')+' '+cm.objects:' · '+tr('helper 0.2 (update)'))+' · '+tr('radar')+' '+(rd.rx||0)+(rd.gapX!==null&&rd.gapX!==undefined?' (gapX '+rd.gapX+')':'')),100,426,16,on?(cm.lead?'#5ee08f':'#c1cddd'):'#ffad45',{literal:true});}
  if(h&&cfg.hudHeadway!=='off')cv.text(tr('From the car')+': '+tr('received')+' '+(h.received||0)+' · status '+f(r.status)+' · gap '+f(r.gap)+(typeof r.gapM==='number'?' ('+r.gapM.toFixed(1)+' m)':'')+' · gapX '+f(r.gapX)+' · object '+f(r.object)+' · qualifier '+f(r.qualifier)+(r.kind?' · '+r.kind:''),100,344,16,'#7f8b9a',{literal:true});
   // (1.3.106) how soon the moving-off alert comes: one button, each press the next (off → faster → quick → relaxed)
   {const DEP=[['off','Off'],['faster','Faster (1 m)'],['quick','Quick (1.5 m)'],['relaxed','Relaxed (3 m)']],cur=DEP.findIndex(o=>o[0]===(cfg.hudHeadwayDepart||'quick'));
    this.button(cv,local,tr('Moving-off alert')+' · '+tr(DEP[cur<0?2:cur][1]),796,448,402,64,()=>set('hudHeadwayDepart',DEP[((cur<0?2:cur)+1)%DEP.length][0]),false,'headway-depart');}
  // (1.4.8) the ACC option: HUD display setting → HUD · give way to ACC (first row)
  // (1.3.109) Position / size: Basic → HUD position / size → HUD features
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.8.9, the user, from a mock-up) the lead-car headway's car: the picture since 1.7.64, the one before it and the lane
 // picture's cars, each drawn in the usual colour, which is chosen under them
 drawHeadwayCar(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Lead-car headway')+' · '+tr('Choose the car'),100,126,32,'#ef4050',{literal:true});
  HEADWAY_CARS.forEach(([k,l],i)=>{const x=84+i*243;
   this.button(cv,local,'',x,146,233,226,()=>set('hudHeadwayLook',k),cfg.hudHeadwayLook===k,'headwaycar-'+k);
   cv.fillRect(x+10,160,213,144,'#020305');const im=headwayPic(k,cfg);if(im)picture(cv,'headway|'+headwayKey(k,cfg),im,x+15,178);
   cv.text(tr(l),x+116,350,26,'#f3f5f7',{align:'center',font:'bold',literal:true});});
  cv.text(tr('Only the picture changes. The car of the Lane lines stays as chosen there.'),100,404,20,'#c1cddd',{literal:true});
  cv.text(tr('The first three cars turn amber, red and green themselves; the last three keep their colour, and the light under them, the figures and the bar turn.'),100,430,17,'#91a1b6',{literal:true});
  cv.text(tr('Usual colour'),100,488,22,'#f3f5f7',{literal:true});
  [['blue','Blue'],['white','White']].forEach((o,i)=>this.button(cv,local,tr(o[1]),220+i*172,448,160,64,()=>set('hudHeadwayColor',o[0]),cfg.hudHeadwayColor===o[0],'headwaycolor-'+o[0]));
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // Lane lines (1.3.77, lane-lines.js). (1.6.63, the user: the screen had too much on it) the look as four picture cards,
 // the lanes beside ours, and More settings for the rest; the lead-car headway is its own row of HUD lamps
 drawLaneLines(cv,cfg,targets){
  const local=[],on=cfg.hudLaneLines==='on',now=on?cfg.hudLaneLook||'basic':'off';
  cv.text(tr('Lane lines'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Lane lines'),'LaneLines');
  LANE_LOOKS.forEach(([k,l],i)=>{const x=84+i*367;
   this.button(cv,local,'',x,146,351,226,()=>{if(k!=='off')this.settings.set('hudLaneLook',k);this.settings.set('hudLaneLines',k==='off'?'off':'on');this.changed();},now===k,'lanes-'+k);
   cv.fillRect(x+14,160,323,144,'#020305');
   const im=k==='off'?null:lanePic(k,cfg);if(im)picture(cv,'lane|'+[k,cfg.hudLaneSurface,cfg.hudLaneCars,cfg.hudLaneClosing].join('|'),im,x+25,169);else if(k==='off')cv.text(tr('Not shown'),x+175,240,22,'#7f8b9a',{align:'center',literal:true});
   cv.text(tr(l),x+175,350,30,'#f3f5f7',{align:'center',font:'bold',literal:true});});
  cv.text(tr('Basic+ and 8-bit: the road bends in a curve · a frame round the car ahead · the road coloured when it is close · turn arrows'),100,402,19,'#c1cddd',{literal:true});
  cv.text(tr('Side lanes: the opposite carriageway is not drawn once it is recognised (a yellow line or oncoming cars).'),100,428,17,'#91a1b6',{literal:true});
  // (1.4.46, the user) the lanes beside ours: chosen once the lane lines are on (dimmed while off); pressed again it goes off
  this.button(cv,local,tr('Side lanes'),84,448,351,64,()=>{if(on)this.settings.set('hudLaneSides',cfg.hudLaneSides==='on'?'off':'on');this.changed();},on&&cfg.hudLaneSides==='on','lanes-sides');if(!on)cv.roundRect(84,448,351,64,6,[0,0,0,140]);
  this.button(cv,local,tr('More settings'),451,448,351,64,()=>{this.open='laneMore';this.laneFace=false;this.choice=0;this.changed();},false,'lanes-more');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // The cluster's Lane lines layout (cluster-lanes.js): the look from three pictures, with the lanes beside ours or without; the road
 // is never bent there (the user)
 drawLaneLook(cv,cfg,targets){
  const local=[],look=k=>{this.settings.set('clusterLaneLook',k);if(!this.bcEdit&&this.bcFollow&&this.bcFollow.setLook)this.bcFollow.setLook('cluster',k);this.changed();};
  cv.text(tr('Lane lines on the cluster: choose the look'),100,126,28,'#ef4050',{literal:true});
  LANE_LOOKS.slice(1).forEach(([k,l],i)=>{const x=84+i*489,c=Object.assign({},cfg,{clusterLaneLook:k});
   this.button(cv,local,'',x,146,474,284,()=>look(k),cfg.clusterLaneLook===k,'lanelook-'+k);cv.fillRect(x+12,158,450,216,'#020305');
   picture(cv,'face|'+laneKey(c)+'|450',clusterLanePic(c,450,199),x+12,166);cv.text(tr(l),x+237,412,30,'#f3f5f7',{align:'center',font:'bold',literal:true});});
  this.fitText(cv,tr('Needs the lead-car helper. Until the camera sees the lanes, the car\'s own display stays.'),100+cv.textWidth(tr('Lane lines on the cluster: choose the look'),28,{literal:true})+30,126,17,'#91a1b6',1536-130-cv.textWidth(tr('Lane lines on the cluster: choose the look'),28,{literal:true}));
  this.button(cv,local,tr('More settings'),84,448,240,64,()=>{this.open='laneMore';this.laneFace=true;this.choice=0;this.changed();},false,'lanelook-more',24);
  this.sideLanes(cv,cfg,local);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.7.88, the user) the lanes beside ours on the cluster, out of Car settings: on / off, and whether this drive mode or BC page follows
 // the common ones (every screen that does changes with it) or keeps its own
 sideLanes(cv,cfg,local){
  const own=!!this.bcEdit&&!!cfg.clusterLaneSidesOwn,on=this.bcEdit?D.sidesOn(cfg):cfg.clusterLaneSides!=='off',S='#f3f5f7',L={literal:true,font:'bold'},put=(k,v)=>{this.settings.set(k,v);this.changed();};
  const two=(id,x,w,kind,text,act,red)=>{this.button(cv,local,'',x,448,w,64,act,red,id);local[local.length-1].label=text;const m=CAR.markWidth(cv,kind,17);let z=24;while(z>15&&cv.textWidth(text,z,L)+m+12>w-24)z--;
   const x0=x+(w-cv.textWidth(text,z,L)-m-12)/2;cv.text(text,x0,488,z,S,L);CAR.mark(cv,kind,x0+cv.textWidth(text,z,L)+12,486,17);};
  two('lanelook-sides',336,this.bcEdit?400:862,'both',tr('Side lanes')+': '+tr(on?'On':'Off'),()=>put(own?'clusterLaneSidesOwn':'clusterLaneSides',on?'off':'on'),false);
  if(this.bcEdit)two('lanelook-scope',748,450,own?'own':'common',tr(own?'Applies to: this screen only':'Applies to: all modes common'),()=>put('clusterLaneSidesOwn',own?'':on?'on':'off'),false);
 }
 // (1.6.63) the lane picture's other settings, and what the helper receives
 drawLaneMore(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},x=this.liveState&&this.liveState.laneLines,f=v=>v===null||v===undefined?'-':String(v);
  cv.text(tr('Lane lines')+' · '+tr('More settings'),100,122,30,'#ef4050',{literal:true});
  const row=(label,y,list,at)=>{const x0=at||344;let z=20;while(z>14&&cv.textWidth(tr(label),z)>232)z--;cv.text(tr(label),x0-244,y+33,z,'#f3f5f7',{literal:true});list.forEach(([l,on,id,act],i)=>this.button(cv,local,tr(l),x0+i*212,y,200,50,act,on,id));};
  // (1.5.22, the user) the drive modes the lane lines show in: any of Sport / Comfort / Eco / Adaptive (each press
  // adds or takes one away); the sporty modes count as Sport, and so on (display-config laneGroup)
  // (from the cluster's layout: not the HUD's drive modes; the rest is for both)
  if(this.laneFace)cv.text(tr('For the lane lines on the HUD and on the cluster'),100,173,20,'#c1cddd',{literal:true});
  else{const chosen=D.laneModesOf(cfg.hudLaneModes).split(',').filter(Boolean);
   row('Drive modes shown in',140,[['sport','Sport'],['comfort','Comfort'],['eco','Eco'],['adaptive','Adaptive']].map(([m,l])=>{const on=chosen.indexOf(m)>=0;return [l,on,'lanemode-'+m,()=>set('hudLaneModes',D.laneModesOf((on?chosen.filter(c=>c!==m):chosen.concat(m)).join(',')))];}));
   cv.text(tr(chosen.length?'Lane lines and headway: only in the modes chosen':'No mode chosen: the lane lines and headway show in none'),1196,173,16,chosen.length?'#ffad45':'#ff6b6b',{literal:true});}
  // the amber warning's sensitivity (1.3.95; 1.4.41, the user: off, 1, 5 (the default) or 10 cm from the line)
  row('Lane line warning',206,[['off','Off'],['1','1 cm'],['5','5 cm'],['10','10 cm']].map(o=>[o[1],(cfg.hudLaneSensitivity||'5')===o[0],'lanesens-'+o[0],()=>set('hudLaneSensitivity',o[0])]));
  // (1.6.119) the cut-in and pedestrian / cyclist warnings: Alerts → Danger alerts
  // (1.6.90, a user: the same arrows as the HUD turn signal's, confusing) the turn arrows of Basic+ and 8-bit; the rear lamp stays
  row('Turn arrows (Basic+, 8-bit)',272,[['on','On'],['off','Off']].map(o=>[o[1],(cfg.hudLaneArrows==='off'?'off':'on')===o[0],'lanearrows-'+o[0],()=>set('hudLaneArrows',o[0])]));
  // the lane's surface (1.3.85: the dark road, or lit green) and the cars' colour (1.5.25: grey or white); the 8-bit look has its own
  row('Lane colour (Basic, Basic+)',338,[['dark','Default'],['green','Lime green']].map(o=>[o[1],cfg.hudLaneSurface===o[0],'lanesurface-'+o[0],()=>set('hudLaneSurface',o[0])]));
  row('Car colour (Basic, Basic+)',338,[['grey','Grey'],['white','White']].map(o=>[o[1],cfg.hudLaneCars===o[0],'lanecars-'+o[0],()=>set('hudLaneCars',o[0])]),1124);
  // (1.6.102, the user) the car ahead's closing speed (-12 km/h) in every look; its distance stays
  row('Closing speed (km/h)',404,[['on','On'],['off','Off']].map(o=>[o[1],(cfg.hudLaneClosing==='off'?'off':'on')===o[0],'laneclosing-'+o[0],()=>set('hudLaneClosing',o[0])]));
  // the live status, when there is one, else what the lines mean
  if((cfg.hudLaneLines==='on'||this.laneFace)&&x){const on=x.helper==='connected',n=x.now,side=(s,lb)=>tr(lb)+' '+(s?Math.abs(s.y).toFixed(2)+' m · '+tr(s.type)+' · '+tr(s.color)+' · '+tr('margin')+' '+s.margin.toFixed(2)+' m':'-');
   cv.text(tr('Lead-car helper')+': '+(on?tr('connected'):x.helper==='connecting'?tr('waiting'):tr('not installed (Store: Cluster Redline lead-car helper)'))+' · '+tr('received')+' '+f(x.rx)+' · '+tr('lines')+' '+f(x.lines)+' · '+tr('visibility')+' '+f(x.visibility),100,480,15,on&&x.rx?'#5ee08f':on?'#c1cddd':'#ffad45',{literal:true});
   cv.text(n?side(n.left,'Left')+'   '+side(n.right,'Right')+(n.width!==null?'   '+tr('lane width')+' '+n.width.toFixed(2)+' m':''):tr('no lane lines seen'),100,502,15,n?'#c1cddd':'#7f8b9a',{literal:true});}
  else{cv.text(tr('The lines either side of the car as the front camera sees them, above the headway badge. Near a line for 0.7 s amber (from 30 km/h), on the line red (blue with the turn signal: a lane change).'),100,480,15,'#c1cddd',{literal:true});
   cv.text(tr('Needs the lead-car helper (installed with Cluster Redline from the Store).'),100,502,15,'#91a1b6',{literal:true});}
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawAccHud(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},r=D.accRect(cfg);
  cv.text(tr('HUD · give way to ACC'),100,126,32,'#ef4050',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('hudYieldAcc',o[0]),(cfg.hudYieldAcc==='off'?'off':'on')===o[0],'accHud-'+o[0]));
  [tr('While the car\'s cruise control (ACC) shows, everything of ours that touches the stock ACC\'s area is hidden'),tr('(the layout and the guidance too). Alerts, the parking radar and warnings stay. HUD · hide Map works as set.'),tr('A part moved off the area keeps showing. Set the area where your car draws its ACC.')].forEach((l,i)=>cv.text(l,100,262+i*30,20,i<2?'#c1cddd':'#91a1b6',{literal:true}));
  cv.text(tr('Stock ACC area')+': '+r.x+', '+r.y+' · '+r.w+' × '+r.h,100,372,20,'#ffad45',{literal:true});
  // (1.4.18, a user: parts hidden with the ACC off) what the car says now, so a wrong 'on' shows here
  {const l=this.liveState;cv.text(tr('ACC now')+': '+(l?accText(l.acc):tr('waiting for the background app')),100,410,20,'#ffad45',{literal:true});}
  // (1.7.88, the user) the area is the car's: set in Car settings alone
  this.carLink(cv,local,'Stock ACC area',84,448,700,64,'cgHud','carAcc');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.4.1) The traffic light: on / off, the green light alert on / off, and where it comes from
 drawLight(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},x=this.liveState&&this.liveState.trafficLight||{};
  cv.text(tr('Traffic light'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Traffic light'),'Light');
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('hudTrafficLight',o[0]),(cfg.hudTrafficLight==='off'?'off':'on')===o[0],'light-'+o[0]));
  // (1.5.25) the black frame (as before) or the white frame (the user's picture)
  cv.text(tr('Style'),640,190,24,'#f3f5f7',{literal:true});
  [['black','Black frame'],['white','White frame']].forEach((o,i)=>this.button(cv,local,tr(o[1]),730+i*232,146,220,64,()=>set('hudLightStyle',o[0]),cfg.hudLightStyle===o[0],'lightstyle-'+o[0]));
  cv.text(tr('Green light alert'),100,262,24,'#f3f5f7',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),380+i*196,226,184,52,()=>set('hudLightGo',o[0]),(cfg.hudLightGo==='off'?'off':'on')===o[0],'lightgo-'+o[0]));
  [tr('The colour the front camera sees (lead-car helper 0.10.0), and the left-turn arrow on cars that send it.'),tr('Stopped at red, it turns green and the car has not moved: Go.'),tr('A light ahead from the public list shows grey with its distance.'),tr(this.featIn()?'Position / size: one menu back, Features on / off · place · size.':'Position / size: Basic → HUD position / size → HUD arrangement.')].forEach((l,i)=>cv.text(l,100,322+i*28,18,i<3?'#c1cddd':'#91a1b6',{literal:true}));
  const st=x.seen?tr('Camera')+': '+(x.colour?tr({red:'Red',yellow:'Yellow',green:'Green'}[x.colour]):tr('no light'))+' · '+x.seen:tr('Camera')+': '+tr('nothing received yet');cv.text(st+(x.list?' · '+tr('List')+' '+x.list.places+(x.list.near!==null?' · '+x.list.near+' m':''):''),100,450,18,'#ffad45',{literal:true});
  // (1.4.21, the user: can turn arrows be read?) what the camera sends besides the colour: the arrow / direction now, and every
  // pair seen since the app started with how often (a moment's arrow at a junction kept); in the QR log's warning recording too
  {const r=x.raw,v=x.values||{},seen=Object.keys(v).sort((a,b)=>v[b]-v[a]).slice(0,6).map(k=>k+'×'+v[k]).join(', ');
   cv.text(tr('Camera values (arrow / direction)')+': '+(r?tr('now')+' '+r.arrow+'/'+r.dir:'-')+(seen?' · '+tr('seen so far')+' '+seen:''),100,478,18,'#ffad45',{literal:true});}
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.4.32) The HUD weather badge: off, always, or when it turns to rain / snow / fog / glare; its Position / size; what
 // the car's weather recognition says now
 drawWeather(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},w=this.liveState&&this.liveState.weatherHud,pd=this.liveState&&this.liveState.parkDistance;
  cv.text(tr('Weather'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Weather'),'Weather');
  [['off','Off'],['always','Always'],['change','When it changes']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('hudWeather',o[0]),(cfg.hudWeather||'off')===o[0],'weather-'+o[0]));
  // (1.5.25) the box or text only (no box, the temperature coloured), the temperature the same size or larger
  cv.text(tr('Style'),940,190,24,'#f3f5f7',{literal:true});
  [['box','Box'],['text','Text only']].forEach((o,i)=>this.button(cv,local,tr(o[1]),1030+i*212,146,200,64,()=>{if(o[0]==='box'&&cfg.hudBadgeBox==='off'){const c=require('./badge-box').weather(cfg,'on');Object.keys(c).forEach(k=>this.settings.set(k,c[k]));}set('hudWeatherStyle',o[0]);},(cfg.hudBadgeBox==='off'?'text':cfg.hudWeatherStyle)===o[0],'weatherstyle-'+o[0]));
  cv.text(tr('Temperature size'),940,262,22,'#f3f5f7',{literal:true});
  [['same','Same size'],['big','Larger']].forEach((o,i)=>this.button(cv,local,tr(o[1]),1100+i*172,226,160,52,()=>set('hudWeatherTemp',o[0]),cfg.hudWeatherTemp===o[0],'weathertemp-'+o[0]));
  [tr('A small box on the HUD: the weather the front camera sees (clear, rain, snow, fog, glare) and the outside temperature.'),tr('When it changes: only for a few seconds when it turns to rain, snow, fog or glare.'),tr('It needs the lead-car helper 0.11.2 (Store); the car does not give it to the app.'),tr(this.featIn()?'Position / size: one menu back, Features on / off · place · size.':'Position / size: Basic → HUD position / size → HUD arrangement.')].forEach((l,i)=>cv.text(l,100,262+i*30,19,i<2?'#c1cddd':'#91a1b6',{literal:true}));
  const NAMES={clear:'Clear',rain:'Rain',snow:'Snow',fog:'Fog',glare:'Glare'},h=pd&&pd.helper;
  const ph=cfg.hudMsg==='on'&&cfg.linkWeather==='on',now=!w?tr('waiting for the background app'):w.kind?tr(NAMES[w.kind])+(typeof w.intensity==='number'?' · '+tr('intensity')+' '+w.intensity:''):h&&h.child==='old_helper'?tr('helper 0.11.2 needed'):!h?tr('Lead-car helper')+': '+tr('not connected'):typeof w.age==='number'?tr('weather unknown'):tr('nothing received yet');
  // (1.5.42, helper 0.13.15) rain from the wipers: 3 wipes within a minute is rain, 2 minutes without one ends it
  {const wp=w&&w.wiper,txt=!wp||wp.hex===null?tr('Wipers')+': '+tr('nothing received yet')+' ('+tr('helper 0.13.15 needed')+')':tr('Wipers')+': '+tr(wp.hex==='0e'?'at rest':'wiping')+' · '+tr('wipes in the last minute')+' '+wp.recent+(wp.rain?' · '+tr('rain (wipers)'):'');
   cv.text(txt+' · '+tr('3 wipes within a minute show rain'),100,376,18,wp&&wp.rain?'#5ee08f':'#c1cddd',{literal:true});}
  cv.text((ph?tr('From the phone while it is connected')+' · ':'')+tr('Camera')+': '+now,100,400,20,'#ffad45',{literal:true});
  // (1.5.27, the user) what the car sends now, small: the bytes as received (sight, weather, intensity) and how they read
  cv.text(this.weatherRaw(),100,428,17,'#8d97a4',{literal:true});
  this.button(cv,local,tr('Weather')+' · '+tr('Position / size'),84,448,700,64,()=>{this.weatherReturn=true;this.openLayout('features','Weather');},false,'weather-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.7.58, the user) On the hour: its sound (the same settings as in Alert sounds) and the clock's colour, with how it looks
 drawHour(cv,cfg,targets){
  const local=[],on=cfg.hourClock!=='off',L={literal:true};
  cv.text(tr('On the hour'),100,126,32,'#ef4050',L);
  this.soundRow(cv,local,cfg,'soundHour',146,60,false,null,'Sound on the hour');
  cv.text(tr('Clock colour on the hour'),100,254,24,'#f3f5f7',L);
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),420+i*160,214,150,60,()=>{this.settings.set('hourClock',o[0]);this.changed();},(on?'on':'off')===o[0],'hourClock-'+o[0]));
  cv.roundRect(756,214,474,60,8,'#000000');cv.text('12:59',800,257,38,'#f4f7fb',{font:'num',literal:true});cv.text(tr('→'),950,255,28,'#91a1b6',L);cv.text('13:00',1040,257,38,on?require('./hour-chime').HOUR:'#f4f7fb',{font:'num',literal:true});
  [tr('Clock colour: a clock on the HUD or the cluster (a clock layout or the Clock readout) is green for the hour\'s first minute.'),tr('Without a clock shown nothing is added to the screen.'),tr('Sound: plays once on the hour, also without a clock shown. Its number is one for the car (Alert sounds).')].forEach((l,i)=>cv.text(l,100,326+i*32,20,i?'#a8b6c8':'#c1cddd',L));
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.8, the user) Rest alert: off or the hours of driving, again every 30 min or once; the driving time now
 drawRest(cv,cfg,targets){
  const local=[],S=(k,v)=>{this.settings.set(k,v);this.changed();},r=this.liveState&&this.liveState.rest;
  cv.text(tr('Rest alert'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Rest alert'),'hudRest');
  cv.text(tr('Rest alert'),100,184,24,'#f3f5f7',{literal:true});
  [['off',tr('Off')]].concat(D.REST_HOURS.map((h,i,a)=>[h,restHours(h)+(i===a.length-1?' '+tr('driving'):'')])).forEach((o,i)=>this.button(cv,local,o[1],420+i*210,146,200,56,()=>{if(o[0]==='off')S('hudRest','off');else{this.settings.set('hudRest','on');S('hudRestHours',o[0]);}},o[0]==='off'?cfg.hudRest!=='on':cfg.hudRest==='on'&&cfg.hudRestHours===o[0],'rest-hudRestHours-'+o[0]));
  cv.text(tr('Again'),100,252,24,'#f3f5f7',{literal:true});
  [['30m',tr('Every 30 min')],['once',tr('Only once')]].forEach((o,i)=>this.button(cv,local,o[1],420+i*310,214,300,56,()=>S('hudRestRepeat',o[0]),(cfg.hudRestRepeat==='once'?'once':'30m')===o[0],'rest-hudRestRepeat-'+o[0]));
  cv.text(tr('Show'),1080,252,24,'#f3f5f7',{literal:true});cv.text(tr('10 s'),1230,252,24,'#f3f5f7',{literal:true});
  this.soundRow(cv,local,cfg,'soundRest',282,56,cfg.hudRest!=='on');
  const d=r&&typeof r.driven==='number'?Math.floor(r.driven/60000):null;
  cv.text(!r?tr('waiting for the background app'):d===null?tr('Driving now')+': --':tr('Driving now')+' '+Math.floor(d/60)+':'+('0'+d%60).slice(-2)+(cfg.hudRest==='on'?' · '+tr('alert at')+' '+restHours(cfg.hudRestHours):''),100,372,20,'#ffad45',{literal:true});
  cv.text(tr('The time since the engine started. With the engine off for more than 15 min it starts again.'),100,402,17,'#a8b6c8',{literal:true});
  cv.text(tr('The alert shows 10 s. Every 30 min: again every 30 min while you drive on without a stop.'),100,426,17,'#a8b6c8',{literal:true});
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.restReturn=true;this.openLayout('features','Danger');},false,'rest-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // The car's sounds: the next / previous one (the car's own list when it gives one, else 0-255); a sound played now (standing still)
 soundStep(v,d){const g=this.liveState&&this.liveState.gong,snd=g&&Array.isArray(g.sounds)?g.sounds:[];if(!snd.length)return (v+d+256)%256;const i=snd.findIndex(x=>x[0]===v);return i<0?snd[0][0]:snd[(i+d+snd.length)%snd.length][0];}
 soundPlay(v){this.settings.set('gongTestId',v);this.settings.set('gongTestAt',Date.now());this.changed();}
 // (1.7.30, the user) an alert's sound in its own window, as in Alert sounds (the same settings): off / on, < number >, Listen
 soundRow(cv,local,cfg,key,y,h,dim,note,label){
  const L={literal:true},on=cfg[key]==='on',id=typeof cfg[key+'Id']==='number'?cfg[key+'Id']:16,set=(k,v)=>{this.settings.set(k,v);this.changed();},base=y+Math.round(h/2)+10;
  const go=d=>{const v=this.soundStep(id,d);this.settings.set(key+'Id',v);this.soundPlay(v);};
  cv.text(tr(label||'Sound'),100,base,24,'#f3f5f7',L);
  if(key!=='soundHour')CAR.mark(cv,'all',100+cv.textWidth(tr(label||'Sound'),24,L)+12,base-2);   // (1.7.74) one for the car, as in Car settings
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),420+i*160,y,150,h,()=>set(key,o[0]),(on?'on':'off')===o[0],key+'-'+o[0]));
  this.button(cv,local,'<',756,y,90,h,()=>go(-1),false,key+'-prev');
  const n=String(id);cv.text(n,890-cv.textWidth(n,26,L)/2,base,26,on?'#ffad45':'#a8b6c8',L);
  this.button(cv,local,'>',934,y,90,h,()=>go(1),false,key+'-next');
  this.button(cv,local,tr('Listen'),1040,y,190,h,()=>this.soundPlay(id),false,key+'-listen');
  if(dim)cv.roundRect(420,y,310,h,6,[0,0,0,140]);
  cv.text(tr(note||'Listen: only standing still'),1250,base-2,17,'#a8b6c8',L);
 }
 // (1.6.119, the user) Cut-in, Pedestrian / cyclist: off or on, its sound, where it shows
 drawRoadAlert(cv,cfg,targets,item){
  const local=[],S=(k,v)=>{this.settings.set(k,v);this.changed();},on=cfg[item.key]!=='off',x=this.liveState&&this.liveState.laneLines;
  cv.text(tr(item.label),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr(item.label),item.key);
  cv.text(tr('Alert'),100,184,24,'#f3f5f7',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),420+i*210,146,200,56,()=>S(item.key,o[0]),(on?'on':'off')===o[0],item.key+'-'+o[0]));
  this.soundRow(cv,local,cfg,item.sound,214,56,!on);
  cv.text(tr('Show'),100,314,24,'#f3f5f7',{literal:true});cv.text(tr('Up to 2 s'),420,314,24,'#f3f5f7',{literal:true});
  cv.text(tr('Lead-car helper')+': '+(!x?tr('waiting for the background app'):x.helper==='connected'?tr('connected'):x.helper==='connecting'?tr('waiting'):tr('not installed (Store: Cluster Redline lead-car helper)')),100,350,20,'#ffad45',{literal:true});
  cv.text(tr('Always in the place of the danger alerts, also with the lane lines on; it covers what is there.'),100,380,17,'#a8b6c8',{literal:true});
  cv.text(tr('Off: no badge and no sound.'),100,404,17,'#a8b6c8',{literal:true});
  cv.text(tr('From what the front camera sees: it can miss one or warn wrongly.'),100,428,17,'#a8b6c8',{literal:true});
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.roadReturn=item.key;this.openLayout('features','Danger');},false,'road-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.7.16, the user, from a mock-up) the diesel's particulate filter: the alert, how long, and what the engine unit says now
 drawDpf(cv,cfg,targets){
  const local=[],L={literal:true},S=(k,v)=>{this.settings.set(k,v);this.changed();},v=this.liveState&&this.liveState.dpf,on=cfg.hudDpf==='on';
  const row=(name,y,opts,key,now)=>{cv.text(tr(name),100,y+38,24,'#f3f5f7',L);opts.forEach((o,i)=>this.button(cv,local,tr(o[1]),420+i*310,y,300,56,()=>S(key,o[0]),now===o[0],'dpf-'+key+'-'+o[0]));};
  cv.text(tr('DPF regeneration'),100,126,32,'#ef4050',L);this.whenTitle(cv,cfg,tr('DPF regeneration'),'hudDpf');
  row('HUD alert',146,[['off','Off'],['on','On']],'hudDpf',on?'on':'off');row('Shown for',214,[['always','While it regenerates'],['10s','10 s at the start']],'hudDpfShow',cfg.hudDpfShow);
  cv.text(tr('Now (read from the engine unit)')+(v&&!['soot','ash','pressure','km','mode'].some(k=>typeof v[k]==='number')?': '+tr('nothing received yet, with the engine running'):''),100,316,20,'#ffad45',L);
  const n=(x,d,u)=>typeof x==='number'?x.toFixed(d)+' '+u:'--',run=v&&typeof v.running==='boolean'?tr(v.running?'Regenerating now':'Not running'):'--';
  [['Regeneration',run],['Soot',n(v&&v.soot,1,'g')],['Ash',n(v&&v.ash,1,'g')],['Pressure across it',n(v&&v.pressure,1,'hPa')],['Since the last one',n(v&&typeof v.km==='number'?Math.floor(v.km):null,0,'km')]].forEach((r,i)=>{const x=[100,360,600,840,1120][i];cv.text(tr(r[0]),x,350,19,'#a8b6c8',L);cv.text(r[1],x,386,30,'#f3f5f7',{literal:true,font:'bold'});});
  cv.text(tr('Only on diesel cars. The soot and the distance since the last regeneration are also among the readouts.'),100,428,18,'#a8b6c8',L);
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.dpfEnd();this.dpfReturn=true;this.openLayout('features','Danger');},false,'dpf-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.8, the user) Battery low: off or the limit; the charge now
 drawBattery(cv,cfg,targets){
  const local=[],S=(k,v)=>{this.settings.set(k,v);this.changed();},b=this.liveState&&this.liveState.battery;
  cv.text(tr('Battery low'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Battery low'),'hudBattery');
  cv.text(tr('Battery low'),100,184,24,'#f3f5f7',{literal:true});
  [['off',tr('Off')]].concat(D.BATTERY_LOWS.map((x,i,a)=>[x,x+'%'+(i===a.length-1?' '+tr('below'):'')])).forEach((o,i)=>this.button(cv,local,o[1],420+i*170,146,160,56,()=>{if(o[0]==='off')S('hudBattery','off');else{this.settings.set('hudBattery','on');S('hudBatteryLow',o[0]);}},o[0]==='off'?cfg.hudBattery!=='on':cfg.hudBattery==='on'&&cfg.hudBatteryLow===o[0],'battery-hudBatteryLow-'+o[0]));
  this.soundRow(cv,local,cfg,'soundBattery',214,56,cfg.hudBattery!=='on');
  cv.text(tr('Show'),100,320,24,'#f3f5f7',{literal:true});cv.text(tr('10 s'),420,320,24,'#f3f5f7',{literal:true});
  cv.text(!b?tr('waiting for the background app'):typeof b.charge==='number'?tr('Battery charge now')+' '+Math.round(b.charge)+'% ('+tr('the value the car sends')+')':tr('Battery charge now')+': '+tr('nothing received yet'),100,372,20,'#ffad45',{literal:true});
  cv.text(tr('Checked once within 1 min of the engine starting. Under the limit: a 10 s alert.'),100,402,17,'#a8b6c8',{literal:true});
  cv.text(tr('The car\'s battery charge (as Battery charge in the readouts). Apart from the car\'s own warning.'),100,426,17,'#a8b6c8',{literal:true});
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.batteryReturn=true;this.openLayout('features','Danger');},false,'battery-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.8, the user) Ice warning (outside temperature) and cold tyres (TPMS temperatures): each off or its limit in one row,
 // always or 10 s a drive, the values now, its Position / size
 drawIce(cv,cfg,targets){
  const local=[],t=this.liveState&&this.liveState.ice;
  cv.text(tr('Ice warning')+' · '+tr('Cold tyres'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Ice warning')+' · '+tr('Cold tyres'),'hudIce');
  const row=(label,y,opts,on,bw)=>{cv.text(tr(label),100,y+34,24,'#f3f5f7',{literal:true});opts.forEach((o,i)=>this.button(cv,local,o[1],420+i*(bw+10),y,bw,48,()=>{o[2]();this.changed();},on(o[0]),'ice-'+{'Ice warning (outside)':'hudIce','Cold tyres':'hudIceCold','Show':'hudIceShow'}[label]+'-'+o[0]));};
  const S=(k,v)=>this.settings.set(k,v);
  row('Ice warning (outside)',146,[['off',tr('Off'),()=>S('hudIce','off')]].concat(D.ICE_TEMPS.map((x,i,a)=>[x,x+'°C'+(i===a.length-1?' '+tr('or under'):''),()=>{S('hudIce','on');S('hudIceTemp',x);}])),x=>x==='off'?cfg.hudIce!=='on':cfg.hudIce==='on'&&cfg.hudIceTemp===x,140);
  row('Cold tyres',199,[['off',tr('Off'),()=>S('hudIceCold','off')]].concat(D.ICE_COLD_TEMPS.map((x,i,a)=>[x,x+'°C'+(i===a.length-1?' '+tr('below'):''),()=>{S('hudIceCold','on');S('hudIceColdTemp',x);}])),x=>x==='off'?cfg.hudIceCold!=='on':cfg.hudIceCold==='on'&&cfg.hudIceColdTemp===x,140);
  row('Show',252,[['always',tr('Always'),()=>S('hudIceShow','always')],['10s',tr('10 s at each start'),()=>S('hudIceShow','10s')]],x=>(cfg.hudIceShow==='10s'?'10s':'always')===x,380);
  const T=t&&t.tyre,f=c=>T&&typeof T[c]==='number'?String(Math.round(T[c])):'--',o=t&&typeof t.outside==='number'?t.outside.toFixed(1)+'°C':'--';
  const now=!t?tr('waiting for the background app'):tr('Outside')+' '+o+' · '+tr('Tyres')+' '+tr('front')+' '+f('FL')+' / '+f('FR')+' · '+tr('rear')+' '+f('RL')+' / '+f('RR')+'°C';
  this.soundRow(cv,local,cfg,'soundIce',305,48,cfg.hudIce!=='on'&&cfg.hudIceCold!=='on');
  cv.text(now,100,380,20,'#ffad45',{literal:true});
  cv.text(tr('Ice warning: the car\'s outside temperature. Cold tyres: the air in the tyres, as the TPMS reads it.'),100,406,17,'#a8b6c8',{literal:true});
  cv.text(tr('Both at once show in one badge. Only values already read; drawn again only when they change.'),100,429,17,'#a8b6c8',{literal:true});
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.iceReturn=true;this.openLayout('features','Danger');},false,'ice-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.7, the user) Tyre pressure alert: on / off (off by default), the unit (psi by default), the limit in it (34 psi),
 // always or 10 s a drive, the pressures now, its Position / size
 drawTpms(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},T=require('./tpms-hud'),t=this.liveState&&this.liveState.tpms,u=cfg.hudTpmsUnit;
  cv.text(tr('Tyre pressure alert'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Tyre pressure alert'),'hudTpms');
  const row=(label,y,opts,key,val,bw,x0)=>{cv.text(tr(label),x0?x0-90:100,y+34,24,'#f3f5f7',{literal:true});opts.forEach((o,i)=>this.button(cv,local,o[1],(x0||420)+i*(bw+10),y,bw,48,o[2]||(()=>set(key,o[0])),val===o[0],'tpms-'+key+'-'+o[0]));};
  row('HUD pressure alert',146,[['off',tr('Off')],['on',tr('On')]],'hudTpms',cfg.hudTpms,250);
  // the unit: the limit kept, as the nearest step of the new unit
  row('Unit',146,D.TPMS_UNITS.map(x=>[x,T.unitName(x),()=>{this.settings.set('hudTpmsUnit',x);this.settings.set('hudTpmsLow',D.tpmsLowIn(x,cfg.hudTpmsLow,u));this.changed();}]),'hudTpmsUnit',u,140,1080);
  row('Alert under',199,D.TPMS_LOWS[u].map(x=>[x,String(x)+(x===D.TPMS_LOWS[u][D.TPMS_LOWS[u].length-1]?' '+T.unitName(u):'')]),'hudTpmsLow',cfg.hudTpmsLow,128);
  row('Show',252,[['always',tr('Always while low')],['10s',tr('10 s at each start')]],'hudTpmsShow',cfg.hudTpmsShow,380);
  const P=t&&t.bar,f=c=>P&&typeof P[c]==='number'?T.shown(P[c],u):'--';
  const now=!t?tr('waiting for the background app'):!P?tr('Tyre pressure')+': '+tr('nothing received yet'):tr('Tyre pressure')+' · '+tr('front')+' '+f('FL')+' / '+f('FR')+' · '+tr('rear')+' '+f('RL')+' / '+f('RR')+' '+T.unitName(u)+(t.low&&t.low.length?' · '+tr('Pressure low'):'');
  this.soundRow(cv,local,cfg,'soundTpms',305,48,cfg.hudTpms!=='on');
  cv.text(now,100,380,20,t&&t.low&&t.low.length?'#ffb020':'#ffad45',{literal:true});
  cv.text(tr('When a tyre is under the limit a badge shows on the HUD. The car sends 0.1 bar steps (about 1.5 psi).'),100,406,17,'#a8b6c8',{literal:true});
  cv.text(tr('Apart from the car\'s own warning. Just after driving (warm tyres) the pressure reads 0.2 to 0.3 bar higher.'),100,429,17,'#a8b6c8',{literal:true});
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.tpmsReturn=true;this.openLayout('features','Danger');},false,'tpms-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.6, the user) Engine warm-up: the badge on / off (off by default), the oil temperature it ends at, the rpm advised
 // meanwhile (the rev bar's red zone and the shift lights from it), the oil now, its Position / size
 drawWarm(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},w=this.liveState&&this.liveState.warmUp;
  cv.text(tr('Engine warm-up'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Engine warm-up'),'hudWarm');
  const row=(label,y,opts,key,val,bw)=>{cv.text(tr(label),100,y+36,24,'#f3f5f7',{literal:true});opts.forEach((o,i)=>this.button(cv,local,o[1],420+i*(bw+12),y,bw,52,()=>set(key,o[0]),val===o[0],'warm-'+key+'-'+o[0]));};
  row('HUD warm-up badge',146,[['off',tr('Off')],['on',tr('On')]],'hudWarm',cfg.hudWarm,250);
  row('Warm at (oil)',206,D.WARM_OILS.map(t=>[t,t+'°C']),'hudWarmOil',cfg.hudWarmOil,250);
  row('Red zone while cold',266,D.WARM_RPMS.map(r=>[r,r?r+' rpm':tr('As always')]),'hudWarmRpm',cfg.hudWarmRpm,250);
  row('Show',326,[['always',tr('Until warm')],['10s',tr('10 s at each start')]],'hudWarmShow',cfg.hudWarmShow,381);
  const now=!w?tr('waiting for the background app'):typeof w.oil!=='number'?tr('Oil temperature')+': '+tr('nothing received yet'):tr('Oil temperature')+' '+Math.round(w.oil)+'°C'+(cfg.hudWarm!=='on'?'':w.warming?' · '+tr('warming up'):' · '+tr('warm'));
  cv.text(now,100,405,20,'#ffad45',{literal:true});
  cv.text(tr('Until the oil is warm a badge shows on the HUD; with an rpm chosen the red zone and the shift lights start there meanwhile.'),100,430,17,'#a8b6c8',{literal:true});
  this.button(cv,local,tr('Danger alerts')+' · '+tr('Position / size'),84,448,700,64,()=>{this.warmReturn=true;this.openLayout('features','Danger');},false,'warm-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.7.73, the user, from a mock-up) Shift alert: the goal, and where all of it flashes, 100 rpm a press (shift-alert.js)
 drawShift(cv,cfg,targets){
  const local=[],L={literal:true},SA=require('./shift-alert'),goal=cfg.shiftGoal,set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Shift alert (S · M gears)'),100,126,32,'#ef4050',L);
  cv.text(tr('Suited to'),100,184,26,'#f3f5f7',L);
  SHIFT_ITEM.options.forEach((o,i)=>this.button(cv,local,o[1],420+i*262,146,250,56,()=>set('shiftGoal',o[0]),goal===o[0],'shift-'+o[0]));
  if(goal==='off')cv.text(tr('No shift alert is shown.'),100,258,22,'#c1cddd',L);
  else{
   const sp=SA.shiftSpec(cfg,'S3'),r=SA.range(cfg,goal),to=n=>set(SA.AT_KEYS[goal],SA.atWord(cfg,goal,n)),max=cfg.maxRpm,at=n=>100+1400*n/max;
   cv.text(tr('Flashes at'),100,258,26,'#f3f5f7',L);
   this.button(cv,local,'−',420,220,96,56,()=>to(sp.shift-SA.STEP),false,'shift-less');cv.roundRect(528,220,296,56,6,'#1b2027');cv.text(sp.shift+' rpm',676,259,32,'#ffffff',{align:'center',font:'bold',literal:true});
   this.button(cv,local,'+',836,220,96,56,()=>to(sp.shift+SA.STEP),false,'shift-more');this.button(cv,local,tr('Default')+' '+r.def,944,220,250,56,()=>to(r.def),sp.shift===r.def,'shift-default');
   const stops=[[sp.start,'Green','#19ee67','#19ee67'],[sp.yellow,'Yellow','#ffd522','#ffd522'],[sp.red,'Red','#ff2a2a','#ff5a5a'],[sp.shift,'Flashing','#7a1626','#ffffff']],near=goal==='eco';
   cv.fillRect(100,330,1400,26,'#2a3038');
   stops.forEach(([a,name,fill,ink],i)=>{const b=i<3?stops[i+1][0]:max;cv.fillRect(at(a),330,at(b)-at(a),26,fill);
    // Fuel economy's steps are 100-250 rpm: no room over each, so spread over the bar
    const x=near?at(sp.start)+40+i*130:i<3?(at(a)+at(b))/2:Math.max(at(sp.shift)+40,Math.min(1460,(at(a)+at(b))/2));cv.text(tr(name),x,297,19,ink,{align:'center',literal:true});cv.text(a+'~',x,319,19,ink,{align:'center',literal:true});});
   for(let n=0;n<=max;n+=1000)cv.text(String(n),at(n),380,17,'#8d97a4',{align:'center',literal:true});
   cv.text(tr('100 rpm a press. Green, yellow and red move with it.')+(near?'':' '+tr('Once changed, the red zone starts at this rpm too.')),100,422,20,'#a8b6c8',L);
  }
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.65, the user) A phone's messages: off / on, a test message, the text's size, the QR that pairs the phone;
 // (1.6.83, the user, from a mock-up) Phone link: what it shows, one by one, with the weather and the phone's battery
 drawMsg(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},on=cfg.hudMsg==='on';
  cv.text(tr('Phone link'),100,126,32,'#ef4050',{literal:true});
  if(on||this.bcEdit)this.carLink(cv,local,on?'QR, weather, battery':'Phone link is off. Switch it on',84,146,640,56,'cgSound','carPhone');
  else this.button(cv,local,tr('Phone link is off. Switch it on')+' ›',84,146,640,56,()=>this.carGo(null,'phoneApp'),false,'go-phoneApp',22);
  this.button(cv,local,tr('Test message'),740,146,250,56,()=>{if(!on)return;if(this.settings.get('layoutPreview'))this.settings.set('layoutPreview','');set('msgTestAt',Date.now());},false,'msg-test');
  cv.text(tr('Shown on the HUD'),100,232,20,'#f3f5f7',{literal:true});
  // (1.7.74) the link itself, its QR, the weather and the battery: Car settings (settings-car.js drawCarPhone)
  LINKS.filter(o=>FAV_LINKS.includes(o[0])).forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*216,244,206,56,()=>set(o[0],cfg[o[0]]==='on'?'off':'on'),on&&cfg[o[0]]==='on','link-'+o[0].slice(4).toLowerCase()));
  cv.text(tr('Right roller: press to open, turn to scroll, press to close, hold to reply.'),100,334,18,'#c1cddd',{literal:true});
  // (1.6.84, the user) no roller direction to choose here; the message text's size; pressed, a sample shows on the HUD for 8 s
  // (a preview marker lasts 120 s: one 112 s old)
  const pct=cfg.hudMsgText||100,step=d=>{const v=Math.max(60,Math.min(150,pct+d));if(on)this.settings.set('layoutPreview','hud:Msg@'+(Date.now()-112000));set('hudMsgText',v);};
  cv.text(tr('Message text size'),100,488,24,'#f3f5f7',{literal:true});this.button(cv,local,'−',330,448,96,64,()=>step(-10),false,'msg-text-less');cv.text(pct+' %',491,491,30,'#ffffff',{align:'center',literal:true});this.button(cv,local,'+',556,448,96,64,()=>step(10),false,'msg-text-more');
  this.button(cv,local,tr('Position / size in HUD arrangement'),700,448,484,64,()=>{this.msgReturn=true;this.openLayout('features','Msg');},false,'msg-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.7.43, the user) the phone app: a QR that downloads it over the phone's own internet, and beside it the linking with
 // the car (the Phone link page's QR and digits; that page hands out the app too, for a phone without internet)
 phoneHeard(){const p=this.liveState&&this.liveState.phoneLink;return !!p&&typeof p.age==='number'&&p.age<600000;}
 drawPhoneApp(cv,cfg,targets){
  const local=[],lit={literal:true},on=cfg.hudMsg==='on',x=this.liveState&&this.liveState.navShare,m=x&&x.msg,ready=!!(m&&m.key),line=(t,x0,y,z,c,o)=>cv.text(tr(t),x0,y,z,c||'#c1cddd',Object.assign({},lit,o));
  line('Android app download',100,126,32,'#ef4050');
  [[84,560],[660,876]].forEach(([x0,w])=>cv.roundRect(x0,142,w,296,12,'#14181e'));
  line('1. Download the app',104,178,26,'#ffffff',{font:'bold'});
  this.drawQr(cv,APP_URL,226,192,235);
  ['Scan it with the phone\'s camera','Open the file and install it','Over the phone\'s own internet','Android 8.0 or later'].forEach((t,i)=>line(t,364,228+i*40,20,i<2?'#f3f5f7':'#91a1b6'));
  line('2. Link it to the car',680,178,26,'#ffffff',{font:'bold'});
  // (1.8.15, the user) Phone link's own Off / On here, no longer under Car settings; Off forgets the schedule kept from the phone
  line('Phone link',1164,180,20,'#f3f5f7',{align:'right'});
  [['off','Off'],['on','On']].forEach((q,i)=>this.button(cv,local,tr(q[1]),1180+i*174,150,166,50,()=>{if(q[0]==='off'&&on)this.settings.set('planClearAt',Date.now());this.settings.set('hudMsg',q[0]);this.changed();},on===(q[0]==='on'),'msg-'+q[0]));
  let why='';
  if(!on)line('Phone link is off. Switch it on to see the QR and the digits.',680,262,22,'#f3f5f7');
  else{why=this.pageQr(cv,local,'msg#k='+(m&&m.key||''),'msg',ready,null,{cx:792,y:192,max:205});
   if(!why&&!m)why=tr('Lead-car helper 0.15.0 needed (update the app in the Store)');
   ['Connect the phone to the car\'s Wi-Fi','Scan the QR, press the second button there'].forEach((t,i)=>line(t,924,236+i*30,20,'#f3f5f7'));
   const dg=!why&&ready&&m.digits;
   if(dg){line(dg.paired?'Phone registered':dg.code?'No QR? Find the car in the phone app, then type':'Wrong too often: open this screen again',924,310,19,dg.paired?'#5fcf86':'#c1cddd');
    if(dg.code)cv.text(dg.code.slice(0,3)+' '+dg.code.slice(3),924,370,56,'#ffffff',{literal:true,font:'bold'});}
   if(!why)line('This QR hands out the app too (no internet needed)',924,412,18,'#91a1b6');}
  const heard=on&&this.phoneHeard();
  if(on)cv.text(why||tr(heard?'Phone connected':'Waiting for the phone'),100,488,21,heard&&!why?'#5fcf86':'#ffad45',lit);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.5.53, the user) The music line: off / on, the song the helper reads now, its Position / size
 drawMusicLine(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},m=this.liveState&&this.liveState.music;
  cv.text(tr('Music'),100,126,32,'#ef4050',{literal:true});
  // (1.5.93, the user) always, or only for 3 s when a new song starts
  [['off','Off'],['on','Always'],['change','New song, 3 s']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('hudMusic',o[0]),(cfg.hudMusic||'off')===o[0],'music-'+o[0]));
  this.carLink(cv,local,'Centre-box USB',1010,146,526,64,'cgSound','musicUsbMore');
  [tr('A line on the HUD over any layout: the cover, the title and the artist of the song playing (USB, Bluetooth, Android Auto, CarPlay).'),tr('The Music layout (HUD layouts) shows the song on the whole HUD.'),tr('It needs the lead-car helper 0.13.23 (Store); the car does not give it to the app.')].forEach((l,i)=>cv.text(l,100,262+i*30,19,i<2?'#c1cddd':'#91a1b6',{literal:true}));
  const now=!m?tr('nothing received yet'):(m.title||'')+(m.artist?' · '+m.artist:'')+(m.source?' · '+m.source:'')+(m.playing?'':' · '+tr('paused'));
  cv.text(tr('Now')+': '+now,100,400,20,'#ffad45',{literal:true});
  this.button(cv,local,tr('Music')+' · '+tr('Position / size'),84,448,700,64,()=>{this.musicReturn=true;this.openLayout('features','Music');},false,'music-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.45, the user) The lyrics on the HUD's Music layout (lyrics.js): off / on, the two looks, earlier / later, what is
 // saved and whether the internet is there, fetch now, delete all
 // (1.6.45, the user: the look chosen from pictures, no switch of its own for the lyrics) the HUD's Music layout: six looks
 drawMusicLooks(cv,cfg,targets,none){   // none (1.6.47): what shows for a song without lyrics
  const local=[],MD=require('./music-draw'),lang=require('./strings').language(),s=this.liveState&&this.liveState.lyrics,base=Object.assign({},previewBase(),{hudDesign:'rl-music'});
  const cl=this.display()==='cluster',LIST=none?(cl?CLUSTER_NO_LYRICS:NO_LYRICS):cl?CLUSTER_MUSIC_LOOKS:MUSIC_LOOKS,field=none?(cl?'clusterMusicNone':'musicNone'):cl?'clusterMusicLook':'musicLook',first=none?9:cl?1:2,
   words0=(k0,w)=>none?require('./lyrics').without(MD.sample(),k0,cl):w?require('./lyrics').sampleView(cl?'lines':k0):null;
  cv.text(tr(none?'When a song has no lyrics':cl?'Music on the cluster: choose the look':'Music HUD: choose the look'),100,126,28,'#ef4050',{literal:true});
  LIST.forEach((o,i)=>{const x=84+(i%3)*488,y=144+Math.floor(i/3)*148,on=cfg[field]===o[0],words=i>=first,k=0.74;
   this.button(cv,local,'',x,y,476,140,()=>{this.settings.set(field,o[0]);if(!none&&!this.bcEdit&&this.bcFollow&&this.bcFollow.setLook)this.bcFollow.setLook(this.display(),o[0]);this.changed();},on,'look-'+o[0]);
   if(cl)cached(cv,'musiclookc|'+(none?'none|':'')+o[0]+'|'+lang,x+10,y+8,281,124,(c,px,py)=>{const ly=words0(o[0],words);require('./cover-fill').sketch(c,ly?ly.look||o[0]:'fill',ly,px,py,281,124);});
   else cached(cv,'musiclook|'+cfg.musicTint+'|'+(none?'none|':'')+o[0]+'|'+lang,x+10,y+12,284,116,(c,px,py)=>{c.fillRect(px,py,284,116,'#000000');RL.paint(c,{config:Object.assign({},base,{musicLook:none?'cover':o[0],musicTint:cfg.musicTint}),rpm:900,gear:'D3',mode:'COMFORT',aux:{music:Object.assign({},MD.sample(),words0(o[0],words)?{lyrics:words0(o[0],words)}:{})}},k,px-12,py-5,0,'hud');});
   tr(o[1]).split('|').forEach((t0,j)=>cv.text(t0,x+306,y+44+j*28,20,'#ffffff',{literal:true}));if(!none)cv.text(tr(words?'Lyrics':'No lyrics'),x+306,y+118,17,words?'#5ee08f':on?'#e6c4c8':'#91a1b6',{literal:true});});
  if(none){[tr('Shown for songs without lyrics, until the lyrics are here, and for the first 5 seconds of every song.')].forEach(x=>cv.text(x,100,340,22,'#a8b6c8',{literal:true}));this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);return;}
  // (1.6.50, the user's mock-up) the HUD: Cover colour in the bottom row (each press the next one, the pictures above follow); not for
  // the whole cover alone, which has nothing to colour
  const wide=LIST.findIndex(o=>o[0]===cfg[field])<first,tint=!cl&&cfg[field]!=='full';
  this.button(cv,local,tr('Timing and fetching'),84,448,tint?330:wide?420:350,64,()=>{this.open='lyricsMore';this.choice=0;this.changed();},false,'look-more');
  if(cl)this.button(cv,local,tr('Auxiliary information'),84,292,476,140,()=>{this.open='auxMode';this.choice=this.auxChoice();this.changed();},false,'look-aux');
  const words=LIST.findIndex(o=>o[0]===cfg[field])>=first;
  if(words){const L=cl?CLUSTER_NO_LYRICS:NO_LYRICS,nk=cl?'clusterMusicNone':'musicNone',n=L.find(o=>o[0]===cfg[nk])||L[0];
   if(cl)this.carLink(cv,local,'Song without lyrics',446,448,440,64,'cgHud','clusterMusicNone');else
   this.button(cv,local,tr(tint?'Without lyrics':'Song without lyrics')+': '+tr(n[1]).split('|').join(' '),tint?424:446,448,tint?390:440,64,()=>{this.open='lyricsNone';this.choice=Math.max(0,L.indexOf(n));this.changed();},false,'look-none');
   if(s&&tint)cv.text(tr(s.net==='ok'?'Internet: connected':s.net==='phone'?'Internet: over the phone app':s.net==='unrouted'?'Internet: this app|is not let out yet':'Internet: not connected').split('|').join(' '),1530,126,17,s.net==='ok'||s.net==='phone'?'#5ee08f':'#ffad45',{literal:true,align:'right'});
   else if(s)tr(s.net==='ok'?'Internet: connected':s.net==='phone'?'Internet: over the phone app':s.net==='unrouted'?'Internet: this app|is not let out yet':'Internet: not connected').split('|').forEach((x,i)=>cv.text(x,900,474+i*26,17,s.net==='ok'||s.net==='phone'?'#5ee08f':'#ffad45',{literal:true}));}
  else if(tint)MD.wrap(cv,tr('With a lyrics look, the title and the artist go to')+' '+tr('the lyrics site lrclib.net (internet needed).'),17,390,{literal:true},3).forEach((x,i)=>cv.text(x,424,466+i*22,17,'#91a1b6',{literal:true}));
  else {cv.text(tr('With a lyrics look, the title and the artist go to'),520,474,18,'#91a1b6',{literal:true});cv.text(tr('the lyrics site lrclib.net (internet needed).'),520,500,18,'#91a1b6',{literal:true});}
  if(tint){const ti=Math.max(0,TINTS.findIndex(o=>o[0]===cfg.musicTint));this.button(cv,local,tr('Cover colour')+': '+tr(TINTS[ti][1]),824,448,376,64,()=>{this.settings.set('musicTint',TINTS[(ti+1)%3][0]);this.changed();},false,'look-tint');}
  this.layoutActions=local;targets.push.apply(targets,local);
  this.backButton(cv,targets);
 }
 drawLyrics(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},s=this.liveState&&this.liveState.lyrics,on=cfg.lyrics==='on',shift=cfg.lyricsShift||0,label=(t0,x,y)=>cv.text(tr(t0),x,y,24,'#f3f5f7',{literal:true}),step=d=>set('lyricsShift',Math.max(-5000,Math.min(5000,shift+d)));
  cv.text(tr('Lyrics')+' · '+tr('Music layout'),100,126,28,'#ef4050',{literal:true});
  // (1.6.45, the user: "isn't the timing different for each song?") this song's own, kept with the song, and one for all (the phone's and the car's delay)
  const pend=/^([0-9a-f]{20})\|(-?\d+)$/.exec(String(cfg.lyricsSongAt||'')),key=s&&s.song==='have'?s.key:null,own=key?(pend&&pend[1]===key?+pend[2]:s.shift||0):0;
  const row=(name,y,ms,id,go)=>{label(name,100,y+42);this.button(cv,local,tr('0.5 s earlier'),274,y,240,64,()=>go(-500),false,id+'early');
   cv.text(go===none?tr('while its lyrics show'):ms?(Math.abs(ms)/1000).toFixed(1)+' '+tr(ms<0?'s earlier':'s later'):tr('As it came'),620,y+42,go===none?18:24,go===none?'#91a1b6':'#ffad45',{literal:true,align:'center'});
   this.button(cv,local,tr('0.5 s later'),726,y,240,64,()=>go(500),false,id+'late');},none=()=>{};
  row('This song only',146,own,'lyrics-song-',key?d=>set('lyricsSongAt',key+'|'+Math.max(-10000,Math.min(10000,own+d))):none);
  row('All songs',222,shift,'lyrics-',step);
  const NET={ok:'Internet: connected',unrouted:'Internet: the car is online, this app is not. Install the app again in the Store.',offline:'Internet: not connected. Link the phone app (HUD Message 1.44), or connect the car to the phone hotspot (Store, Settings, Wi-Fi).',phone:'Internet: over the phone app'};
  const SONG={have:'shown',want:'waiting for the internet',none:'not on the site',letters:'letters this app cannot draw',wait:'looking',length:'no length from the car'};
  const online=!!s&&(s.net==='ok'||s.net==='phone'),m=this.liveState&&this.liveState.music,lines=!on?[tr('A look without lyrics is chosen: nothing is looked for or sent.')]:!s?[tr('Choose the HUD layout Music, or turn the music line on: then the songs are read.')]:
   [tr('Saved lyrics')+' '+s.have+' · '+tr('To fetch')+' '+s.want+' · '+tr('Not on the site')+' '+s.none,tr(NET[s.net]||NET.offline)+(s.error&&online?' ('+tr('last try failed')+': '+s.error+')':''),
    tr('Now')+': '+(m&&m.title?m.title+(m.artist?' · '+m.artist:'')+' · '+tr(s.song==='want'&&online?'looking':SONG[s.song]||'looking'):tr('nothing received yet'))];
  lines.forEach((l,i)=>cv.text(l,100,324+i*30,20,i===2?'#ffad45':'#c1cddd',{literal:true}));
  cv.text(tr('The title and the artist of the songs played go to the lyrics site lrclib.net. Songs heard offline are fetched when the internet is back.'),100,420,18,'#91a1b6',{literal:true});
  const armed=this.clearArmed&&Date.now()-this.clearArmed<5000;
  this.button(cv,local,tr('Fetch now'),84,448,330,64,()=>set('lyricsFetchAt',Date.now()),false,'lyrics-fetch');
  this.button(cv,local,tr(armed?'Press again to delete':'Delete all lyrics'),430,448,430,64,()=>{if(this.clearArmed&&Date.now()-this.clearArmed<5000){this.clearArmed=null;set('lyricsClearAt',Date.now());}else{this.clearArmed=Date.now();this.changed();}},!!armed,'lyrics-clear');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.4.45) The parking radar: on / off, when it shows, the helper's distances now, its Position / size
 // (1.7.93, the user: "which alerts it is for is not written", then "one screen with all of them") what each alert overlaps on the
 // HUD, hidden while it shows or not (1.7.2), and the border and background of the badges that have one (1.7.12): the only place of
 // both. From Basic → Alerts the common ones, from a screen's Feature settings that screen's
 overlapAt(cv,y){this.fitText(cv,tr(this.featIn()?'What it hides under it, its border: one menu back, Overlap and border of the alerts':OVERLAP_AT),100,y,19,'#a8b6c8',1090);}
 drawOverlap(cv,cfg,targets){const local=[],B=require('./badge-box'),lit={literal:true},set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Overlap and border'),100,126,32,'#ef4050',lit);
  this.fitText(cv,tr('HUD parts under it while it shows'),640,166,19,'#c1cddd',514);this.fitText(cv,tr('Badge border and background'),1210,166,19,'#c1cddd',326);
  OVERLAP.forEach((o,i)=>{const y=178+i*66,on=cfg[o.key]!=='off',sub=o.of().map(x=>tr(x)).join(' · ');
   cv.text(tr(o.name)+(o.n?' '+tr('(N)').replace('N',o.n()):''),100,y+(sub?27:37),27,'#f3f5f7',lit);if(sub)this.fitText(cv,sub,100,y+50,17,'#91a1b6',525);
   [['on','Hides them'],['off','Not hidden']].forEach((c,n)=>this.button(cv,local,tr(c[1]),640+n*262,y,252,56,()=>set(o.key,c[0]),on===(c[0]==='on'),'under-'+o.key+'-'+c[0]));
   if(o.box)[['on','Shown'],['off','None']].forEach((c,n)=>this.button(cv,local,tr(c[1]),1210+n*164,y,154,56,()=>set(B.KEYS[o.box],c[0]),B.has(cfg,o.box)===(c[0]==='on'),'box-'+o.box+'-'+c[0]));
   else cv.text(tr('no border to draw'),1210,y+36,19,'#91a1b6',lit);});
  this.fitText(cv,tr('Hidden: the HUD parts it overlaps go out of the way while it shows; a danger alert covers a vehicle alert for 2 s only. Not hidden: they stay.'),100,474,19,'#c1cddd',1090);
  this.fitText(cv,tr('The turn signals and the blind spot warning are hidden under the parking radar only.'),100,502,18,'#ffad45',1090);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // when it shows, beside a screen's title
 // (1.7.35, the user) where the HUD's features are set: a BC page and a drive mode set up by itself have their own. On the lists, and
 // beside the title of each feature's screen
 apartNote(cv){if(this.featIn()){this.featNote(cv);return;}if(this.bcEdit)return;const list=!this.open&&(this.tab===3||this.sub==='hudLamps'||this.sub==='hudAlerts');if(!list&&!(this.open&&(APART_NOTE.includes(this.open)||ROAD_ITEMS[this.open])))return;
  const s=tr(this.open==='zoomMap'?'Every screen follows these unless changed there; the place is each screen\'s own':'BC mode and modes set apart: set them in HUD display setting');if(list)cv.text(s,this.tab===3?84:100,this.tab===3?460:484,20,'#ffad45',{literal:true});else if(this.open==='navColor')cv.text(s,112+CAR.mark(cv,'both',100,484,15),484,18,'#ffad45',{literal:true});else{const y=this.open==='headway'?110:124;cv.text(s,1536,y,18,'#ffad45',{literal:true,align:'right'});CAR.mark(cv,'both',1536-cv.textWidth(s,18,{literal:true})-12-CAR.markWidth(cv,'both',15),y,15);}}
 whenTitle(cv,cfg,title,key){cv.text(WHEN(key,cfg),100+cv.textWidth(title,32,{literal:true})+26,124,20,'#a8b6c8',{literal:true});}
 // Speed cameras (1.7.5, the user): where the cameras come from, and a file of the driver's own to fill the list up
 // (the helper's /cams page, cams.js; merged by speed-cams.js). It stays on this car.
 camFiles(){const own=this.dataDir?SC.mineInfo(this.dataDir):null,pub=this.dataDir?SC.mineInfo(this.dataDir,SC.PUBLIC):null;return {own,pub,any:!!(own||pub),sig:(own?own.at:'')+'|'+(pub?pub.at:'')};}
 camDate(d){const s=String(d||'');return s.length!==8?tr('date not known'):s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6)+' '+tr('camera data');}
 openCamQr(){this.settings.set('camPageUntil',Date.now()+30*60000);this.camWas=this.camFiles().sig;this.shareIndex=0;this.open='carCamsQr';this.choice=0;this.changed();}
 drawCarCams(cv,cfg,targets){
  const local=[],f=this.camFiles();cv.text(tr('Speed cameras'),100,126,32,'#ef4050',{literal:true});
  // (1.7.33) named as its owner asks for wherever the data is used
  cv.text(tr('Camera data: FineVu (파인뷰), data.go.kr'),1536,126,21,'#c1cddd',{literal:true,align:'right'});
  options(CAMS_ITEM,cfg).forEach((o,i)=>this.button(cv,local,tr(o[1]),84,148+i*72,1452,68,()=>{this.settings.set('hudCarCams',o[0]);this.changed();},cfg.hudCarCams===o[0],'cams-'+o[0]));
  CHOICE_NOTES.hudCarCams.forEach((l,i)=>cv.text(tr(l),100,394+i*30,21,'#91a1b6',{literal:true}));
  this.button(cv,local,tr(f.any?'See the camera file':'Upload a camera file (QR)'),84,448,470,64,()=>{if(f.any){this.open='carCamsFile';this.choice=0;this.changed();}else this.openCamQr();},false,'cams-file',24);
  cv.text(f.any?(cfg.hudCarCams==='nav'?tr('not used with Navigation only'):tr('In use'))+' · '+(f.own&&f.pub?tr('Public data')+' + '+tr('speedcam file'):this.camDate((f.own||f.pub).date)):tr('None · the app\'s list alone'),574,489,21,f.any&&cfg.hudCarCams!=='nav'?'#5ee08f':'#91a1b6',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawCarCamsQr(cv,cfg,targets){
  const f=this.camFiles();if(f.any&&f.sig!==this.camWas){this.settings.set('camPageUntil',0);this.open='carCamsFile';this.choice=0;return this.drawCarCamsFile(cv,cfg,targets);}   // it has come
  const local=[];cv.text(tr('Speed cameras')+' · '+tr('Upload a camera file'),100,126,32,'#ef4050',{literal:true});
  [tr('1. Have the file on the phone: the public list\'s CSV, or a zip with speedcam.bin'),tr('2. Connect the phone to the car\'s Wi-Fi (hotspot)'),tr('3. Scan the QR with an iPhone or Android phone and choose the file')].forEach((t,i)=>cv.text(t,100,190+i*46,25,'#f3f5f7',{literal:true}));
  cv.text(tr('Which of the two it is, is found out by itself. Sent once, it stays in use.'),100,328,21,'#c1cddd',{literal:true});
  cv.text(tr('It is kept on this car only and sent nowhere else.'),100,356,21,'#c1cddd',{literal:true});
  cv.text(tr('With the HUD message app on the phone: its Connection tab sends it too, without the QR.'),100,384,21,'#c1cddd',{literal:true});
  const left=Math.max(0,(cfg.camPageUntil||0)-Date.now()),why=left?this.pageQr(cv,local,'cams','cams',true,'0.15.49'):tr('Page closed: open it again');
  cv.text(why||tr('Page open')+' · '+Math.ceil(left/60000)+' '+tr('min left'),100,418,21,why?'#ffad45':'#5ee08f',{literal:true});
  this.button(cv,local,tr('Close the page'),84,448,300,64,()=>this.back(),false,'cams-close',24);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawCarCamsFile(cv,cfg,targets){
  const local=[],f=this.camFiles(),l=this.liveState&&this.liveState.vehicleAlerts&&this.liveState.vehicleAlerts.list||{},n=v=>String(v).replace(/\B(?=(\d{3})+$)/g,','),nav=cfg.hudCarCams==='nav';
  cv.text(tr('Speed cameras')+' · '+tr('Camera file'),100,126,32,'#ef4050',{literal:true});
  if(!f.any)cv.text(tr('None · the app\'s list alone'),100,190,28,'#c1cddd',{literal:true});
  if(l.mineOld&&!f.own)cv.text(tr('The uploaded speedcam file was older than the app\'s data and was deleted.'),100,f.pub?294:232,23,'#ffad45',{literal:true});   // (1.8.0)
  const is=(a,b)=>!!a&&!!b&&a.count===b.count&&a.date===b.date,m=is(l.mine,f.own)?l.mine:null,p=is(l.pub,f.pub)?l.pub:null,old=is(l.pubOld,f.pub),wait=tr('The counts show here once the HUD has read it.'),row=(k,v)=>tr(k)+' '+v;
  // (1.7.32) each kind that was uploaded, with what came of it
  [f.pub&&[tr('Public data'),f.pub,p?[row('New cameras','+'+n(p.added)),row('Gone','-'+n(p.gone)),row('Limit changed',n(p.changed))].join('   ·   '):old?tr('The app\'s own list is newer.'):wait,old],
   f.own&&[tr('speedcam file'),f.own,m?[row('Added','+'+n(m.added)),row('Way filled in',n(m.filled))].join('   ·   '):wait,false]].filter(Boolean).forEach(([name,x,what,off],i)=>{const y=190+i*104;
   cv.text(name,100,y,28,'#f3f5f7',{literal:true,font:'bold'});cv.text((nav?tr('not used with Navigation only'):tr(off?'Not used':'In use'))+' · '+this.camDate(x.date),360,y,25,nav||off?'#ffad45':'#5ee08f',{literal:true});if(!nav)cv.text(what,100,y+42,23,'#c1cddd',{literal:true});});
  if(f.any)cv.text(tr('Kept on this car only. A new file takes the place of the same kind.'),100,408,21,'#91a1b6',{literal:true});
  this.button(cv,local,tr(f.any?'Another file (QR)':'Upload a camera file (QR)'),84,448,440,64,()=>this.openCamQr(),false,'cams-again',24);
  if(f.any){const armed=this.camArmed&&Date.now()-this.camArmed<FAV_ARM;
   this.button(cv,local,tr(armed?'Press again to delete':'Delete'),540,448,320,64,()=>{if(!(this.camArmed&&Date.now()-this.camArmed<FAV_ARM)){this.camArmed=Date.now();this.changed();return;}this.camArmed=0;[SC.MINE,SC.PUBLIC].forEach(k=>{try{require('fs').unlinkSync(require('path').join(this.dataDir,k));}catch(e){}});this.open='carCams';this.choice=0;this.changed();},!!armed,'cams-delete',24);}
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawCarAlerts(cv,cfg,targets){
  const local=[],kinds=['speed','school','camera'],has=k=>D.alertHas(cfg.hudCarAlerts,k);
  cv.text(tr('Vehicle alerts'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Vehicle alerts'),'CarAlert');
  cv.text(tr('What to alert'),100,184,24,'#f3f5f7',{literal:true});
  [['speed','Speeding'],['school','School zone'],['camera','Speed camera']].forEach((o,i)=>this.button(cv,local,tr(o[1]),420+i*310,146,300,56,()=>{const l=kinds.filter(k=>k===o[0]?!has(k):has(k));this.settings.set('hudCarAlerts',l.length===3?'all':l.length?l.join('+'):'off');this.changed();},has(o[0]),'caralert-'+o[0]));
  cv.text(tr('The camera list and its source: Car settings → Cameras and turn zoom map → Speed cameras.'),100,262,18,'#c1cddd',{literal:true});
  this.overlapAt(cv,488);
  {const a=this.alertStatus(cfg);if(a)cv.text(a,100,424,19,'#ffad45',{literal:true});}
  const simple=cfg.hudCarAlertLook==='simple';
  {const B=require('./badge-box'),was=B.on('car')?'on':'off',on=B.has(cfg,'car');cv.roundRect(100,306,240,82,10,[0,0,0,255]);
   try{B.set({hudCarAlertBox:on?'on':'off'});picture(cv,'badge|camera|'+on+(simple?'|simple':''),require(simple?'./alert-simple':'./alert-draw').drawSized({camera:{limit:60,m:320},speed:55},220,78),110,308);}catch(e){}finally{B.set({hudCarAlertBox:was});}}
  // (1.8.5, the user) the badge as it is, or simplified (alert-simple.js)
  cv.text(tr('Look'),380,355,22,'#f3f5f7',{literal:true});
  [['new','Basic'],['simple','Simplified']].forEach((o,i)=>this.button(cv,local,tr(o[1]),460+i*212,316,200,60,()=>{this.settings.set('hudCarAlertLook',o[0]);this.changed();},(simple?'simple':'new')===o[0],'caralert-look-'+o[0]));
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawPdc(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},p=this.liveState&&this.liveState.pdc;
  cv.text(tr('Parking radar'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Parking radar'),'Pdc');
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>{if(o[0]==='on'&&this.settings.get('hudPdcHidden'))this.setValues({hudPdc:'on',hudPdcHidden:false});else this.settings.set('hudPdc',o[0]);this.changed();},(cfg.hudPdc==='on'?'on':'off')===o[0],'pdc-'+o[0]));
  // (1.5.25) the nearest sector glowing
  cv.text(tr('Nearest glow'),660,190,24,'#f3f5f7',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),830+i*192,146,180,64,()=>set('hudPdcGlow',o[0]),cfg.hudPdcGlow===o[0],'pdcglow-'+o[0]));
  [tr('In the HUD\'s middle: the car from above with the parking sensors round it (green 150, orange 80, red 40 cm).'),tr('Shows in R and stays while you go back and forth; ends in P, above 10 km/h for 3 s, or 5 s with nothing near.'),tr('While it shows, the HUD parts under it are hidden or stay (Overlap and border). It needs the lead-car helper 0.11.8 (Store).'),tr(this.featIn()?'Position / size: one menu back, Features on / off · place · size.':'Position / size: Basic → HUD position / size → HUD arrangement.')].forEach((l,i)=>cv.text(l,100,262+i*30,19,i<2?'#c1cddd':'#91a1b6',{literal:true}));
  const g=(a)=>Array.isArray(a)?a.map(d=>d>=253?'-':String(d)).join(' '):'-';
  const now=!p?tr('waiting for the background app'):p.child==='old_helper'?tr('helper 0.11.8 needed'):!p.data?(p.child?tr('Lead-car helper')+' '+p.child+' · ':'')+tr('nothing received yet'):tr('Front')+' '+g(p.front)+' · '+tr('Rear')+' '+g(p.rear)+' · '+tr('Left')+' '+g(p.left)+' · '+tr('Right')+' '+g(p.right);
  cv.text(tr('Sensors')+': '+now,100,400,19,'#ffad45',{literal:true});
  this.button(cv,local,tr('Parking radar')+' · '+tr('Position / size'),84,448,700,64,()=>{this.pdcReturn=true;this.openLayout('features','Pdc');},false,'pdc-place');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // The 0-100 screen (1.3.105): on / off, its Position / size, the best time and clearing it
 drawLaunch(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  // left: on / off and what it does; right: the runs as a table (the best on top, then the last 10)
  cv.text(tr(this.sub?'0-100 runs':'0-100 screen'),100,126,32,'#ef4050',{literal:true});
  // (1.7.74) from Car settings: the runs alone, one list for the car; from the HUD tab the switch, each screen's own
  if(this.sub)cv.text(tr('The same in every drive mode and BC page'),100,184,20,'#c1cddd',{literal:true});else
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('hudLaunch',o[0]),cfg.hudLaunch===o[0],'launch-'+o[0]));
  [tr('On the HUD: the speed, the acceleration in g'),tr('with its bar, and the 0-100 km/h time.'),tr('Timed from moving off to 100 km/h;'),tr('slowing down 10 km/h drops the run.')].forEach((l,i)=>cv.text(l,100,262+i*30,i<2?20:18,i<2?'#c1cddd':'#91a1b6',{literal:true}));
  // (1.3.109) Position / size: Basic → HUD position / size → HUD features
  const armed=this.launchClearArmed&&Date.now()-this.launchClearArmed<5000;
  if(!this.sub)this.carLink(cv,local,'Clear the runs',84,448,560,64,'cgHud','carRuns');
  else this.button(cv,local,armed?tr('Press again to clear'):tr('Clear the runs'),84,448,400,64,()=>{if(armed){this.launchClearArmed=null;this.settings.set('launchRuns','[]');set('launchBest',0);}else{this.launchClearArmed=Date.now();this.changed();}},!!armed,'launch-clear');
  {const runs=D.launchRuns(cfg),u=cfg.clockZone==='utc9',dt=at=>{const d=new Date(u?at+9*3600000:at);return {day:(u?d.getUTCFullYear():d.getFullYear())+'-'+String((u?d.getUTCMonth():d.getMonth())+1).padStart(2,'0')+'-'+String(u?d.getUTCDate():d.getDate()).padStart(2,'0'),time:D.clockText(cfg,new Date(at))};};
   const best=cfg.launchBest>0?cfg.launchBest:null,bestRun=best!==null?runs.find(r=>Math.abs(r.t-best)<0.005):null;
   const X0=740,X1=1540,COLS=[[X0+16,'#','left'],[X0+70,tr('Date'),'left'],[X0+290,tr('Time'),'left'],[X0+560,tr('Run'),'right'],[X1-20,tr('vs best'),'right']],RH=27;
   cv.roundRect(X0-6,90,X1-X0+12,164+10*RH-84,8,[8,10,14,225]);
   cv.roundRect(X0,96,X1-X0,30,4,'#1b2027');COLS.forEach(([x,t,al])=>cv.text(t,x,117,17,'#8d97a4',{align:al,literal:true}));
   // the best, on top
   cv.roundRect(X0,128,X1-X0,32,4,best!==null?'#123321':'#14181e');
   cv.text('BEST',COLS[0][0],151,18,best!==null?'#3ddc6a':'#6f7c8a',{font:'bold',literal:true});
   if(best!==null){const w=bestRun?dt(bestRun.at):null;if(w){cv.text(w.day,COLS[1][0],151,18,'#c9f5d6',{literal:true});cv.text(w.time,COLS[2][0],151,18,'#c9f5d6',{literal:true});}
    cv.text(best.toFixed(2)+' s',COLS[3][0],151,20,'#3ddc6a',{font:'bold',align:'right',literal:true});}
   else cv.text(tr('none yet'),COLS[1][0],151,18,'#6f7c8a',{literal:true});
   // the last 10, newest first; a grid like a sheet
   for(let i=0;i<10;i++){const y=164+i*RH,r=runs[i];if(i%2)cv.fillRect(X0,y,X1-X0,RH,'#11151a');cv.fillRect(X0,y+RH-1,X1-X0,1,'#262c35');
    if(!r)continue;const w=dt(r.at),isBest=best!==null&&Math.abs(r.t-best)<0.005,c=isBest?'#3ddc6a':'#c1cddd';
    cv.text(String(i+1),COLS[0][0],y+20,16,'#8d97a4',{literal:true});cv.text(w.day,COLS[1][0],y+20,16,c,{literal:true});cv.text(w.time,COLS[2][0],y+20,16,c,{literal:true});
    cv.text(r.t.toFixed(2)+' s',COLS[3][0],y+20,17,c,{font:isBest?'bold':undefined,align:'right',literal:true});
    if(best!==null)cv.text(isBest?'—':'+'+(r.t-best).toFixed(2),COLS[4][0],y+20,16,isBest?'#3ddc6a':'#8d97a4',{align:'right',literal:true});}
   [COLS[1][0]-14,COLS[2][0]-14,COLS[3][0]+30].forEach(x=>cv.fillRect(x,96,1,164+10*RH-96,'#262c35'));
   if(!runs.length)cv.text(tr('No runs yet: they appear here after each 0-100.'),X0+16,164+20,16,'#6f7c8a',{literal:true});}
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // QR log collection (1.3.100): the helper's page (redline-lead 0.8.0) gives road-alerts.log (and nav-probe.log until 1.5.22) to a phone,
 // each or both together; the warning recording (road-log.js) on / off; Save a miss (the last 20 s); Delete logs (pressed
 // twice within 5 s). The logs stay in the app's data folder, at most 1 MB (nav-probe) and 3 MB (warnings).
 // (1.4.28) the car's weather recognition (de.bmw.environmentalmodel.environmentalconditions.Weather): not in the software,
 // an error, nothing yet (offered or not), or the value as received and how many different ones came
 weatherRaw(){
  const pd=this.liveState&&this.liveState.parkDistance,h=pd&&pd.helper,v=h&&h.values&&h.values.RecognitionWeather,w=this.liveState&&this.liveState.weather,head=tr('Car sends')+': ';
  const read=(hex)=>{const x=require('./park-distance').weatherOf(hex);return x?' ('+tr('sight')+' '+(x.sight||tr('unknown'))+' · '+tr(x.weather?'weather '+x.weather:'weather unknown')+' · '+tr('intensity')+' '+x.intensity+')':'';};
  if(v&&v.hex)return head+(v.hex.match(/../g)||[]).join(' ')+read(v.hex)+' · '+tr('received')+' '+v.n;
  if(w&&w.received)return head+String(w.raw||'').replace(/"/g,'').slice(0,90)+' · '+tr('received')+' '+w.received;
  return head+tr('nothing yet');
 }
 weatherStatus(){
  const head=tr('Weather recognition'),w=this.liveState&&this.liveState.weather;if(!w)return head+': '+tr('waiting for the background app');
  if(w.state==='not_installed')return head+': '+tr('not in this car\'s software');
  if(w.state==='error')return head+': '+tr('subscription error')+(w.error?' · '+w.error:'');
  const r=this.probeValue('RecognitionWeather');
  if(!w.received)return head+': '+tr('no value from the car yet')+' · '+(w.available===true?tr('offered by the car'):w.available===false?tr('not offered by the car'):tr('not yet known'))+r;
  const raw=String(w.raw||'').replace(/"/g,''),n=Object.keys(w.values||{}).length;
  return head+': '+tr('received')+' '+w.received+' · '+(n>1?n+' '+tr('values')+' · ':'')+(raw.length>80?raw.slice(0,79)+'…':raw)+r;
 }
 // (1.4.29, helper 0.11.0) what the helper reads as root of a field, or why not: ' · 루트: <hex>' ('' while the helper is not asked)
 probeValue(field,noOffer){
  const pd=this.liveState&&this.liveState.parkDistance,h=pd&&pd.helper;if(!h)return '';
  const head=' · '+tr('root')+': ';if(h.child==='old_helper')return head+tr('helper 0.11.0 needed');
  // (1.4.31) decoded as the car's descriptions lay them out: the gaps (left half | right half, - none), the weather
  const v=h.values&&h.values[field];if(v&&v.n){const PD=require('./park-distance'),n=/Flank|SideProtection/.test(field)?6:/DistanceNotificationPDC2$/.test(field)?8:0;
   if(n){const g=PD.gaps(v.hex,n);if(g){const s=g.map(x=>x===null?'-':String(x));return head+v.n+' · '+(n===8?s.slice(0,4).join(' ')+' | '+s.slice(4).join(' '):s.join(' '));}}
   if(field==='RecognitionWeather'){const w=PD.weatherOf(v.hex);if(w)return head+v.n+' · '+tr(w.weather?'weather '+w.weather:'weather unknown')+' · '+tr('sight')+' '+(w.sight||tr('unknown'))+' · '+tr('intensity')+' '+w.intensity;}
   return head+v.n+' · '+(v.hex.length>40?v.hex.slice(0,40)+'…':v.hex||tr('empty'));}
  const miss=(h.missing||[]).find(m=>m.indexOf('.'+field+':')>=0);if(miss)return head+tr('not found')+' ('+miss.slice(miss.indexOf(': ')+2).split(' ').slice(0,2).join(' ')+')';
  // (1.4.30, helper 0.11.1) whether the car offers that field's service on the instance subscribed (its spec), as root
  const sp=(h.specs||[]).find(x=>x.indexOf(field+'=')===0),q=sp?sp.slice(field.length+1).split(':'):null,av=q&&h.avail?h.avail[q[0]+'/'+Number(q[1])]:undefined;
  return head+(h.child==='error'?tr('error'):h.child==='none'?tr('not found'):tr('nothing yet'))+(noOffer?'':av===false?' · '+tr('not offered by the car'):av===true?' · '+tr('offered by the car'):'');
 }
 // (1.4.29) the park distance (park-distance.js): the app's subscription (rear, front, PDC on) and the helper's, raw
 parkStatus(){
  const head=tr('Park distance'),p=this.liveState&&this.liveState.parkDistance;if(!p)return head+': '+tr('waiting for the background app');
  const one=(v)=>v&&v.received?v.received+' · '+String(v.raw||'').replace(/"/g,'').slice(0,40):'-';
  let app;if(p.state==='not_installed')app=tr('not in this car\'s software');else if(p.state==='error')app=tr('subscription error')+(p.error?' · '+p.error:'');
  else if(!p.rear.received&&!p.front.received&&!(p.left&&p.left.received)&&!(p.right&&p.right.received)&&!p.active.received)app=tr('no value from the car yet')+' · '+(p.available===true?tr('offered by the car'):p.available===false?tr('not offered by the car'):tr('not yet known'));
  else app=tr('rear')+' '+one(p.rear)+' · '+tr('front')+' '+one(p.front)+' · '+tr('left')+' '+one(p.left)+' · '+tr('right')+' '+one(p.right)+' · PDC '+one(p.active);
  return head+': '+app+this.probeValue('RearDistanceNotificationPDC2');
 }
 // (1.4.29) the helper's sides and front, raw (the user: the left and right too): one line under the park distance
 parkHelperStatus(){
  const pd=this.liveState&&this.liveState.parkDistance;if(!pd||!pd.helper)return '';
  const v=(f,l)=>l+this.probeValue(f,true).replace(/^ · [^:]*: /,' ');
  const sv=[];(pd.helper.specs||[]).forEach(x=>{const q=x.split('=')[1].split(':'),k=q[0]+'/'+Number(q[1]);if(sv.indexOf(k)<0)sv.push(k);});
  const offer=sv.map(k=>k+' '+(pd.helper.avail&&pd.helper.avail[k]===true?tr('offered by the car'):pd.helper.avail&&pd.helper.avail[k]===false?tr('not offered by the car'):'?')).join(' · ');
  return tr('Park distance')+' '+tr('root')+': '+(offer?offer+' · ':'')+[v('FrontDistanceNotificationPDC2',tr('front')),v('statusDistanceSideProtectionLeft',tr('left')),v('statusDistanceSideProtectionRight',tr('right')),v('statusFunctionActivePDC','PDC')].join(' · ');
 }
 // (1.6.93) the electric power as the car sends it (electric-check.js): now and the largest seen; the mirror lamps on electricity
 electricLines(x){
  const v=n=>n===null||n===undefined?'-':String(n),ok='#5ee08f',warn='#ffad45',grey='#91a1b6';
  if(!x)return [[tr('waiting for the background app'),grey]];
  const top=x.state==='not_installed'?[tr('Electric power')+': '+tr('not in this car\'s software'),warn]:x.state==='error'?[tr('Electric power')+': '+tr('subscription error')+(x.error?' · '+x.error:''),warn]:
   !x.received?[tr('Electric power')+': '+tr('no value from the car yet'),grey]:
   x.drive===null&&x.recup===null?[tr('Electric power')+': '+tr('received')+' '+x.received+' · '+String(x.raw||'').replace(/"/g,'').slice(0,36),warn]:
   [tr('Electric power')+' '+v(x.drive)+' ('+tr('largest')+' '+v(x.driveMax)+') · '+tr('Charging')+' '+v(x.recup)+' ('+tr('largest')+' '+v(x.recupMax)+') · '+tr('received')+' '+x.received,ok];
  const blind=tr('Blind spot on electricity')+': '+(!x.blind?tr('Off'):x.refused?tr('refused'):!x.lampReads?tr('nothing yet'):x.lampGood+' / '+x.lampReads+' '+tr('answered'));
  // (1.7.45) what the battery unit answers (hv-power.js): voltage, current, and the motor's part of it, which the bar shows
  const b=x.battery,battery=!b?null:[tr('Battery power')+': '+(typeof b.kw!=='number'?tr('nothing yet')+(b.reads?' · 0 / '.replace('0',b.good)+b.reads:''):b.kw.toFixed(1)+' kW · '+Math.round(b.volts)+' V · '+b.amps.toFixed(1)+' A · '+tr('Motor')+' '+(typeof b.motor==='number'?b.motor.toFixed(1)+' kW':'-')),typeof b.kw==='number'?ok:grey];
  // (1.7.18) the moment the power's value went away, and the last few values (power/charging)
  const out=[battery,top,[blind,x.blind&&x.lampGood?ok:grey]].filter(Boolean),g=x.gone,pair=q=>v(q[0])+'/'+v(q[1]);
  if(x.received&&Array.isArray(x.recent)){
   out.push([tr('Value gone')+': '+(!g?tr('nothing yet'):g.before.map(pair).join(' ')+' → '+pair([g.drive,g.recup])+(g.kmh===null?'':' · '+g.kmh+' km/h')),g?warn:grey]);
   if(x.recent.length)out.push([tr('Last values')+': '+x.recent.slice(-4).map(pair).join(' '),grey]);}
  return out;
 }
 drawQrLogs(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},x=this.liveState&&this.liveState.navShare,urls=x&&Array.isArray(x.urls)?x.urls:[];
  cv.text(tr('QR log collection'),100,126,32,'#ef4050',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,'QR '+tr(o[1]),84+i*266,146,254,64,()=>set('navShare',o[0]),cfg.navShare===o[0],'qrlog-'+o[0]));
  // (1.3.102) the helper's own error (a refused folder, a port in use) shown as it says it
  const st=!x||cfg.navShare!=='on'?tr('QR off'):x.state==='connected'&&x.error?tr('Lead-car helper')+': '+x.error:x.state!=='connected'?tr('Lead-car helper')+': '+tr('not installed (Store: Cluster Redline lead-car helper)'):!x.listening?tr('opening the page'):tr('Page open')+' · '+tr('scan the code with the phone on the same Wi-Fi as the car');
  // (1.5.22, the user) nav-probe.log (the received turns) is no longer recorded
  const lines=[
   // (1.3.108, helper 0.9.0) the car's service descriptions on the same page, to find new features
   ['probe.txt · '+tr('Probe log (CPU / memory)')+' '+tr(cfg.probeLog==='on'?'On':'Off'),'#c1cddd'],   /* (1.6.13) */
   [st,x&&x.listening?'#5ee08f':'#ffad45']].filter(l=>l[0]);
  // (1.5.53, the user) the weather recognition and park distance check lines (1.4.28-1.4.30) are no longer shown here
  lines.forEach((l,i)=>cv.text(l[0],100,228+i*16,15,l[1],{literal:true}));
  // (1.6.104, the user) the warning recording (road-alerts.log, message.log with it) and Save a miss taken off: the probe log is left
  // (1.6.93) the eDrive preset: one more row, the electric power's value check; while on, its values stand at the right
  // (1.6.95, the user) the navigation log and the phone message check (1.6.61, 1.6.66) taken off: larger rows
  const ev=cfg.engineProfile==='hybrid'||!!(this.liveState&&this.liveState.hvBattery&&this.liveState.hvBattery.known),evOn=ev&&cfg.electricCheck==='on',y0=276,dy=56,bh=48;
  // (1.7.70, the user) the navigation log (1.6.106) taken off again; Delete logs still takes a nav-capture.log left behind
  [['probeLog','Probe log (CPU / memory)','probelog']].concat(ev?[['electricCheck','Electric power check','electric']]:[]).forEach(([k,label,id],r)=>{const y=y0+r*dy;
   cv.text(tr(label),100,y+bh/2+7,22,'#f3f5f7',{literal:true});
   [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),380+i*196,y,184,bh,()=>set(k,o[0]),(cfg[k]==='on'?'on':'off')===o[0],id+'-'+o[0]));});
  if(evOn)this.electricLines(this.liveState&&this.liveState.electricCheck).forEach((l,i)=>cv.text(l[0],780,244+i*20,15,l[1],{literal:true}));
  // (1.5.111, the user: "the carOn log screen out") the power-off log's row is gone again (its check found what it was for)
  this.button(cv,local,tr('Report a problem'),784,ev?330:290,220,ev?78:64,()=>this.openReport(),false,'qrlog-report',26);   // (1.6.43, the user)
  // (1.4.2) the HUD coordinate grid (grid-overlay.js): shown while this screen is open, to photograph where the
  // windscreen cuts the HUD picture off
  {if(this.gridOn){const cur=String(this.settings.get('layoutPreview')||''),m=/@(\d+)/.exec(cur);if(!/^hud:Grid@/.test(cur)||!m||Date.now()-Number(m[1])>60000)this.settings.set('layoutPreview','hud:Grid@'+Date.now());}
   this.button(cv,local,tr('HUD grid')+' · '+tr(this.gridOn?'On':'Off'),616,146,360,64,()=>{this.gridOn=!this.gridOn;this.settings.set('layoutPreview',this.gridOn?'hud:Grid@'+Date.now():'');this.changed();},!!this.gridOn,'qrlog-grid');}
  // (1.5.47, the user: no longer needed) the fuel economy and wiper value checks (1.5.40-1.5.45) taken off this screen
  const armed=this.clearArmed&&Date.now()-this.clearArmed<5000;
  this.button(cv,local,armed?tr('Press again to delete'):tr('Delete logs'),84,448,300,64,()=>{if(this.clearArmed&&Date.now()-this.clearArmed<5000){this.clearArmed=null;set('logClearAt',Date.now());}else{this.clearArmed=Date.now();this.changed();}},!!armed,'qrlog-clear');
  if(cfg.navShare==='on'&&x&&x.listening&&urls.length){
   const k=(this.shareIndex||0)%urls.length,url=urls[k].url;let code=null;try{code=qrOf(url);}catch(e){}
   if(code){const box=200,m=Math.floor(box/(code.size+8)),side=m*(code.size+8),x0=1300-side/2,y0=96;cv.fillRect(x0,y0,side,side,'#ffffff');
    for(let y=0;y<code.size;y++)for(let xx=0;xx<code.size;xx++)if(code.get(xx,y))cv.fillRect(x0+(xx+4)*m,y0+(y+4)*m,m,m,'#000000');
    // (1.4.15, the user: the phone opened another app's page, "Invalid link") the address large, its port marked, the
    // network named, the direct services.txt link, and what that other page means
    const m2=/^(http:\/\/[^:/]+)(:\d+)(\/.*)?$/.exec(url),host=m2?m2[1].replace('http://',''):url,port=m2?m2[2]:'',net=urls[k].iface==='wlan_bridge'?tr('car hotspot'):String(urls[k].iface||''),y1=y0+side+28;
    const hw=cv.textWidth(host,24,{literal:true}),pw=cv.textWidth(port,24,{literal:true}),hx=1300-(hw+pw)/2;
    cv.text(host,hx,y1,24,'#f3f5f7',{literal:true});cv.text(port,hx+hw,y1,24,'#ffd84a',{literal:true});
    cv.text(net+(urls.length>1?' · '+(k+1)+'/'+urls.length:''),1300,y1+24,17,'#91a1b6',{align:'center',literal:true});
    cv.text(tr('Without {port} in the address bar it is another app\'s page ("Invalid link").').replace('{port}',port||':18889'),1300,y1+48,16,'#ffad45',{align:'center',literal:true});
    cv.text('services.txt: '+host+port+'/services.txt',1300,y1+70,16,'#c1cddd',{align:'center',literal:true});}
   if(urls.length>1)this.button(cv,local,tr('Next address'),716,448,280,64,()=>{this.shareIndex=(k+1)%urls.length;this.changed();},false,'qrlog-next');}
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // ---- (1.6.43, the user) the settings to a phone and back (setup-transfer.js), and a problem report (report.js): each
 // screen keeps its page of the lead-car helper open (0.14.27, setup.js) while it is open, 30 minutes at most
 favBottom(i){if(i===2){this.resetAll();return;}this.setupFrom=i;this.choice=0;this.favArmed=null;this.setupArmed=null;this.setupSaid=null;this.shareIndex=0;this.open=i?'setupIn':'setupOut';if(!i)this.writeSetup();this.settings.set('setupPageUntil',Date.now()+30*60000);this.changed();}
 setupKeys(){return this._setupKeys||(this._setupKeys=ST.keys(this.settings.schema,DEFAULTS));}
 setupDefault(k){return k==='driverProfiles'?'off':defaultOf(this.settings.schema,k);}
 // as a favourite: a display in BC mode shows its page's screen, its own (common) one is what is kept
 setupNow(){const kept=this.bcKept();return ST.pack(this.setupKeys(),k=>k in kept?kept[k]:this.settings.get(k),k=>this.setupDefault(k),this.version||'?',Date.now());}
 writeSetup(){this.setupError=null;if(!this.dataDir){this.setupError='no_folder';return;}try{ST.write(this.dataDir,ST.OUT,this.setupNow());}catch(e){this.setupError=String(e.code||e.message);}}
 // the file the phone sent, read again only when it changed
 setupFile(name){if(!this.dataDir)return null;const at=ST.stamp(this.dataDir,name);if(!at)return null;const c=(this._setupFile||(this._setupFile={}))[name];if(c&&c.at===at)return c.v;
  const v=ST.parse(ST.read(this.dataDir,name)||'',this.setupKeys(),k=>this.setupDefault(k));this._setupFile[name]={at,v};return v;}
 setupChanges(file,wipe,keepCar){const c=this.changesTo(ST.target(file,this.setupKeys(),k=>this.setupDefault(k),wipe,keepCar));   // a value never set is its default: no change
  Object.keys(c).forEach(k=>{if(this.settings.get(k)===undefined&&c[k]===(ST.OWN.test(k)?'':this.setupDefault(k)))delete c[k];});return c;}
 setupApply(which){
  const now=Date.now(),armed=this.setupArmed&&this.setupArmed.which===which&&now-this.setupArmed.at<FAV_ARM;
  const say=(t,bad)=>{this.setupSaid={t,bad:!!bad};this.changed();},file=this.setupFile(which==='undo'?ST.UNDO:ST.IN);
  if(!file||file.error){say(tr(which==='undo'?'Nothing to undo':'No settings file yet'),true);return false;}
  if(which==='wipe'&&!armed){this.setupArmed={which,at:now};say(tr('Press again within 4 s: the favourites go too'),true);return false;}
  this.setupArmed=null;
  const changes=which==='undo'?this.setupChanges(file,true,false):this.setupChanges(file,which==='wipe',this.setupKeepCar!==false);
  if(!Object.keys(changes).length){say(tr('Already in use'));return false;}
  // what they are now, kept first: without it nothing is changed
  if(which!=='undo')try{if(!this.dataDir)throw new Error('no folder');ST.write(this.dataDir,ST.UNDO,this.setupNow());}catch(e){say(tr('Could not keep the settings for Undo, so nothing was changed'),true);return false;}
  const n=Object.keys(changes).length;this.setValues(changes);if(which==='undo')ST.remove(this.dataDir,ST.UNDO);if(this.bcFollow)try{this.bcFollow.show();}catch(e){}
  say((which==='undo'?tr('Back as before the import'):tr('Imported'))+' · '+n+' '+tr('settings changed'));return true;
 }
 // a QR code, its top middle at cx, y0, at most max wide; its side, 0: none
 drawQr(cv,url,cx,y0,max){
  let code=null;try{code=qrOf(url);}catch(e){}if(!code)return 0;
  const m=Math.floor(max/(code.size+8)),side=m*(code.size+8),x0=Math.round(cx-side/2);cv.fillRect(x0,y0,side,side,'#ffffff');
  for(let yy=0;yy<code.size;yy++)for(let xx=0;xx<code.size;xx++)if(code.get(xx,yy))cv.fillRect(x0+(xx+4)*m,y0+(yy+4)*m,m,m,'#000000');
  return side;}
 // the page's address as a QR code at the right; what: the helper's own word that this page is open
 pageQr(cv,local,rest,what,ready,helper,at){
  const x=this.liveState&&this.liveState.navShare,urls=x&&Array.isArray(x.urls)?x.urls:[],open=!!(x&&x.listening&&urls.length&&x[what]);
  const why=!x?tr('waiting for the background app'):x.state!=='connected'?tr('Lead-car helper')+': '+tr('not installed (Store: Cluster Redline lead-car helper)'):x.error?tr('Lead-car helper')+': '+x.error:x[what]===undefined&&x.listening?tr(helper?'Lead-car helper '+helper+' needed (update the app in the Store)':'Lead-car helper 0.14.27 needed (update the app in the Store)'):!open?tr('opening the page'):'';
  if(open&&ready){const k=(this.shareIndex||0)%urls.length,url=urls[k].url+rest,cx=at?at.cx:1300,y0=at?at.y:96,side=this.drawQr(cv,url,cx,y0,at?at.max:230);
   if(side){cv.text(url.replace('http://','').split('#')[0],cx,y0+side+(at?24:30),at?18:22,'#f3f5f7',{align:'center',literal:true});
    if(urls.length>1)this.button(cv,local,tr('Other address'),at?cx-110:1150,y0+side+(at?32:44),at?220:300,at?34:44,()=>{this.shareIndex=k+1;this.changed();},false,what+'-next',20);}}
  return why;
 }
 drawSetupOut(cv,cfg,targets){
  const local=[];cv.text(tr('Export settings'),100,126,32,'#ef4050',{literal:true});
  [tr('1. Connect the phone to the car\'s Wi-Fi (hotspot)'),tr('2. Scan the QR on the right'),tr('3. Press Download on the phone')].forEach((t,i)=>cv.text(t,100,186+i*44,25,'#f3f5f7',{literal:true}));
  cv.text(tr('In the file: all settings now + favorites 1-5'),100,340,20,'#c1cddd',{literal:true});
  cv.text(tr('Not in it: driver names, position, records, GIF files'),100,372,20,'#91a1b6',{literal:true});
  cv.text(tr('For another car, or to bring them back after installing the app again.'),100,404,20,'#91a1b6',{literal:true});
  const why=this.pageQr(cv,local,'setup','setup',!this.setupError),t=this.setupError?tr('Could not write the file')+': '+this.setupError:why;if(t)cv.text(t,100,484,20,'#ffad45',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawSetupIn(cv,cfg,targets){
  const local=[],file=this.setupFile(ST.IN),keep=this.setupKeepCar!==false,armed=this.setupArmed&&Date.now()-this.setupArmed.at<FAV_ARM;
  cv.text(tr('Import settings'),100,126,32,'#ef4050',{literal:true});cv.text(tr('Scan the QR and send the settings file from the phone.'),100,166,21,'#f3f5f7',{literal:true});
  const why=this.pageQr(cv,local,'setup','setup',true);
  const got=!file?[tr('No settings file yet'),'#91a1b6']:file.error?[tr('Not a settings file of this app'),'#ffad45']:[tr('File received')+': '+file.savedAt+' · v'+file.app+' · '+tr('settings that change')+' '+Object.keys(this.setupChanges(file,false,keep)).length,'#5ee08f'];
  const line=this.setupSaid?[this.setupSaid.t,this.setupSaid.bad?'#ffad45':'#5ee08f']:!file&&why?[why,'#ffad45']:got;cv.text(line[0],100,204,20,line[1],{literal:true});
  [['over','Overwrite','Only what the file has changes, the rest stays'],['wipe','Delete all, then import','Everything goes, the favourites too, then the file (press twice)'],['undo','Undo','Back to the settings before the import']].forEach(([id,label,note],i)=>{const y=222+i*72;
   this.button(cv,local,tr(label),84,y,330,62,()=>this.setupApply(id),id==='wipe'&&!!armed,'setup-'+id,26);cv.text(tr(note),434,y+39,19,'#91a1b6',{literal:true});});
  cv.text(tr('Keep this car\'s own values'),100,483,20,'#f3f5f7',{literal:true});this.button(cv,local,tr(keep?'On':'Off'),330,450,130,54,()=>{this.setupKeepCar=!keep;this.setupSaid=null;this.changed();},keep,'setup-keep');
  cv.text(tr('Vehicle type · distance correction · radar unit'),480,483,18,'#91a1b6',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 openReport(){this.open='report';this.choice=0;this.shareIndex=0;this.reportSymptom=null;this.reportMade=null;this.settings.set('reportPageUntil',Date.now()+30*60000);this.changed();}
 makeReport(){
  if(!this.reportSymptom||!this.dataDir)return false;const changed={};
  this.setupKeys().forEach(k=>{if(ST.OWN.test(k))return;const v=this.settings.get(k),d=this.setupDefault(k);if(v!==undefined&&v!==d)changed[k]=v;});
  try{this.reportMade={bytes:RP.write({symptom:this.reportSymptom,version:this.version,changed,live:this.liveState,dir:this.dataDir},Date.now())};}catch(e){this.reportMade={error:String(e.code||e.message)};}
  this.changed();return !this.reportMade.error;
 }
 drawReport(cv,cfg,targets){
  const local=[],m=this.reportMade;cv.text(tr('Report a problem'),100,126,32,'#ef4050',{literal:true});cv.text(tr('1. Choose what is wrong'),100,167,21,'#f3f5f7',{font:'bold',literal:true});
  RP.SYMPTOMS.forEach(([id,label],i)=>this.button(cv,local,tr(label),84+(i%3)*310,182+Math.floor(i/3)*66,297,57,()=>{this.reportSymptom=id;this.reportMade=null;this.changed();},this.reportSymptom===id,'report-'+id,26));
  cv.text(tr('2. Press Make the file, then scan the QR'),100,345,21,'#f3f5f7',{font:'bold',literal:true});
  cv.text(tr('In it: app and helper versions, the values the car sends, the settings now'),100,376,17,'#c1cddd',{literal:true});
  cv.text(tr('Not in it: position, destination, driver names, contacts, music'),100,400,17,'#5ee08f',{literal:true});
  this.button(cv,local,tr('Make the file'),84,448,453,64,()=>this.makeReport(),false,'report-make',28);
  const why=this.pageQr(cv,local,'report','report',!!(m&&!m.error));
  const t=m&&m.error?[tr('Could not write the file')+': '+m.error,'#ffad45']:why?[why,'#ffad45']:m?[tr('Made')+' · '+Math.max(1,Math.round(m.bytes/1024))+' KB','#5ee08f']:!this.reportSymptom?[tr('Choose what is wrong first'),'#91a1b6']:null;
  if(t){let z=19;while(z>13&&cv.textWidth(t[0],z,{literal:true})>620)z--;cv.text(t[0],560,486,z,t[1],{literal:true});}
  cv.text(tr('Nothing is sent by itself: pass the file on yourself.'),1300,432,17,'#ffad45',{align:'center',literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // Navigation display (1.3.36): in which drive modes the HUD shows route guidance, and the next turn under its arrow
 // (1.3.35, until then a row of its own in the Navigation tab).
 navPartOn(cfg,key){return cfg.hudNavigationEnabled!==false&&cfg.navDisplayMode!=='stock'&&!cfg[D.NAV_PARTS.find(p=>p.key===key).prefix+'Hidden'];}
 // a part switched on while the whole guidance is off: it alone
 navPart(key,on){
  if(key==='Light'){this.settings.set('hudTrafficLight',on?'on':'off');this.changed();return;}
  const cfg=this.config(),v={},off=cfg.hudNavigationEnabled===false||cfg.navDisplayMode==='stock';
  D.NAV_PARTS.forEach(p=>{if(p.key===key)v[p.prefix+'Hidden']=!on;else if(on&&off&&p.key!=='Then')v[p.prefix+'Hidden']=true;});
  if(on&&off){v.hudNavigationEnabled=true;if(cfg.navDisplayMode==='stock')v.navDisplayMode='all';}
  this.settings.setMany(v);this.changed();
 }
 drawNavMode(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},item=this.settings.schema.find(s=>s.key==='navDisplayMode');
  cv.text(t('Navigation display'),100,126,32,'#ef4050',{literal:true});
  const modes=options(item,cfg),w=Math.floor((1452-(modes.length-1)*14)/modes.length);
  modes.forEach((o,i)=>this.button(cv,local,t(o[1]),84+i*(w+14),146,w,64,()=>{this.settings.setMany({navDisplayMode:o[0],hudNavigationEnabled:true});this.changed();},cfg.hudNavigationEnabled!==false&&cfg.navDisplayMode===o[0],'navmode-'+o[0]));
  // (1.5.22, the user) Received turns (nav-probe) taken out
  // (1.6.39, the user: does the app take over the car's own navigation?) what guidance comes now and from where, two lines
  {const L=this.navNowLines();cv.text(L[0],100,262,19,'#c1cddd',{literal:true});cv.text(L[1],100,290,18,'#91a1b6',{literal:true});}
  // (1.7.2, the user: "all of it set in guidance") what of it the HUD shows, and the traffic light; a press switches it
  cv.text(tr('On the HUD'),100,352,24,'#ef4050',{literal:true});
  D.NAV_PARTS.filter(p=>p.key!=='Then').map(p=>[p.key,p.key==='Text'?'Navigation text':p.label]).concat([['Light','Traffic light']]).forEach((o,i)=>{const on=o[0]==='Light'?cfg.hudTrafficLight!=='off':this.navPartOn(cfg,o[0]);this.button(cv,local,tr(o[1]),84+i*293,368,280,56,()=>this.navPart(o[0],!on),on,'navpart-'+o[0]);});
  cv.text(tr('Red: shown. Looks and colours: Navigation color. The traffic light\'s settings: Traffic light in this tab.'),100,452,17,'#91a1b6',{literal:true});
  // (1.5.69, the user: no other log collection, not shown) Position check and AR turn check taken out
  // (1.5.60) the AR turn check (ar-turn-check.js): what the car gives for the AR navigation layout
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.6.39) the guidance now: its guide (the car's own navigation, CarPlay, Android Auto), BMW's own turn (conclusiveDart),
 // the route's event list, and what the HUD does with them
 navNowLines(){
  const s=this.liveState,c=s&&s.commonManeuver,m=s&&s.maneuver,r=s&&s.routeEvents;
  if(!c)return [tr('Guidance now')+': '+tr('waiting for the background app'),''];
  const P={NONE:'Car navigation',CAR_PLAY:'CarPlay',ANDROID_AUTO:'Android Auto'};
  // (1.7.50) what the car says of each phone's guidance (guiding / information), for an app whose guidance does not show
  const pj=(s.clusterYield&&s.clusterYield.projected)||{},ox=x=>x===true?'O':x===false?'X':'-',phones=['CAR_PLAY','ANDROID_AUTO'].filter(k=>pj[k]&&(pj[k].active||pj[k].metadataAvailable||pj[k].available&&(!c.active||k===c.provider))).map(k=>tr(P[k])+' '+tr('guiding')+' '+ox(pj[k].active)+', '+tr('information')+' '+ox(pj[k].metadataAvailable)).join(' · ');
  if(!c.active)return [tr('Guidance now')+': '+tr('no route guidance')+(c.provider&&P[c.provider]?' · '+tr(P[c.provider]):''),phones];
  const turn=v=>v&&v.visible?String(v.maneuver||'-')+(v.distanceText?' '+v.distanceText:''):null;
  const dart=turn(c)||(c.kind?c.kind+' ('+tr('not a turn')+')':tr('none'));
  const R={maneuver_ready:'turn',no_route_events:'empty list',first_event_unreadable:'unknown turn',query_rejected:'refused',read_failed:'read failed',reading:'reading',waiting:'waiting',not_connected:'not connected',interface_unavailable:'not offered'};
  const list=!r?'-':r.state==='maneuver_ready'&&m&&m.source==='route_event_list'?turn(m)||tr('turn'):tr(R[r.state]||String(r.state||'-'))+(r.raw?' ('+r.raw+')':'');
  const hud=m&&m.visible?tr('drawn by the app')+' ('+(m.source==='route_event_list'?tr('event list'):m.source==='hud_rendered_event'?tr('HUD view'):tr('BMW turn'))+')':tr('left to the car\'s own arrow');
  // (1.7.51) guiding, but no turn information: the phone app's own switch is off (Naver Map: Settings, Navigation, CarPlay HUD)
  const off=c.provider==='CAR_PLAY'&&pj.CAR_PLAY&&pj.CAR_PLAY.active===true&&pj.CAR_PLAY.metadataAvailable===false&&!(m&&m.visible)?' · '+tr('the navigation app sends no turns: turn on CarPlay HUD in its settings, if it has one'):'';
  return [tr('Guidance now')+': '+tr(P[c.provider]||String(c.provider||'-'))+' · '+tr('HUD')+': '+hud+off,tr('BMW turn (conclusiveDart)')+': '+dart+' · '+tr('event list')+': '+list+(phones?' · '+phones:'')];
 }
 // (1.6.15, the user) its own row in the NAV tab: the distance to the destination and the rerouting notice
 drawNavDest(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  // (1.6.15, the user) the distance to the destination under the navigation (a part of its own: moved and sized in Position /
  // size with the navigation), and "Rerouting" in the arrow's place for 3 s when the route changes
  cv.text(tr('Distance to destination'),100,126,28,'#ef4050',{literal:true});
  [[false,'On'],[true,'Off']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('hudDestHidden',o[0]),cfg.hudDestHidden===o[0],'navdest-'+(o[0]?'off':'on')));
  cv.text(tr('A chequered flag and the distance left to the destination (as the phone sends it). Moved and sized in Position / size with the navigation.'),640,172,17,'#91a1b6',{literal:true});
  cv.text(tr('Rerouting notice'),100,262,28,'#ef4050',{literal:true});
  [['on','On'],['off','Off']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,282,254,64,()=>set('navReroute',o[0]),cfg.navReroute===o[0],'navreroute-'+o[0]));
  cv.text(tr('When the route changes (a missed exit, a new route): Rerouting in the arrow\'s place for 3 s.'),640,308,17,'#91a1b6',{literal:true});
  // (1.6.117, the user) the turn after the next one
  cv.text(tr('Turn after next'),100,398,28,'#ef4050',{literal:true});
  [['on','On'],['off','Off']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,418,254,64,()=>set('navThen',o[0]),cfg.navThen===o[0],'navthen-'+o[0]));
  cv.text(tr('With the car\'s own navigation: the turn that follows the next one within 250 m, under the distance.'),640,444,17,'#91a1b6',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.7.46, the user) the turn zoom map (zoom-map.js): what it needs, how it stands now and why it does not show, its options
 zoomKeep(k){if(!(Number(this.settings.get(k))-Date.now()>60000))this.settings.set(k,Date.now()+120000);}
 zoomState(cfg){const z=this.liveState&&this.liveState.zoomMap;if(!z)return [tr('waiting for the background app'),false];
  const T={off:'waiting for the background app',renderer:'cluster-render is too old: update Maps on cluster in the Store',tool:'Maps on cluster is not running: install or update it in the Store',car:'The car\'s own navigation is guiding: then there is no phone map',covered:'Something else is on its place now',phone:'Waiting for a phone navigation (Android Auto or CarPlay)',nomap:'No map comes: set Show on to Cluster in Maps on cluster',wait:'The map comes: it shows before a turn',nodist:'The navigation app sends the turn without its distance: when to show the map is not known',shown:'Shown on the HUD now'};
  let k=z.reason,why='';if(k==='off')return [tr(T.off),false];if(k==='wait'&&!z.map&&z.feed!=='open')k='tool';if(k==='shown'&&z.way==='host'&&!z.live){k='';why=tr('Waiting for the map on the HUD')+(z.why?': '+z.why:'');}
  const pic=z.w?' · '+tr('picture')+' '+z.w+' × '+z.h:'';return [(k?tr(T[k]):why)+(z.link?' · '+tr(ZM.LINKS[z.link]):'')+(typeof z.d==='number'?' · '+Math.round(z.d)+' m':'')+pic,k==='wait'||k==='shown'];}
 drawZoomMap(cv,cfg,targets){
  const local=[],L={literal:true},set=(k,v)=>{this.settings.set(k,v);this.changed();};this.zoomKeep('zoomMapPageUntil');
  const row=(label,x,y,key,opts,bw)=>{cv.text(tr(label),x,y+35,23,'#f3f5f7',L);opts.forEach((o,i)=>this.button(cv,local,o[1],x+250+i*(bw+10),y,bw,52,()=>set(key,o[0]),cfg[key]===o[0],'zoom-'+key+'-'+o[0]));};
  cv.text(tr('Turn zoom map'),100,126,32,'#ef4050',L);this.whenTitle(cv,cfg,tr('Turn zoom map'),'hudZoomMap');
  cv.text(tr('Needs: Maps on cluster (Store) installed, Show on set to Cluster in it, and a phone navigation guiding (Android Auto or CarPlay).'),100,158,19,'#c1cddd',L);
  const [state,good]=this.zoomState(cfg);cv.text(tr('Now')+': '+state,100,188,20,good?'#5ee08f':'#ffad45',L);
  row('Use it',100,212,'hudZoomMap',[['off',tr('Off')],['on',tr('On')]],150);row('Box size',840,212,'hudZoomMapSize',Object.keys(ZM.SIZES).map(k=>[k,tr(ZM.SIZES[k])]),130);
  row('Shows from',100,276,'hudZoomMapAt',[[300,'300 m'],[500,'500 m'],[1000,'1000 m']],150);row('Larger up to 100 m',840,276,'hudZoomMapNear',[['off',tr('Off')],['on',tr('Up to 20 %')]],150);
  cv.text(tr('With no map there is only the arrow as always.'),100,372,18,'#91a1b6',L);
  this.button(cv,local,tr('Position'),84,448,330,64,()=>{this.zoomEnd();this.zoomReturn=true;this.openLayout('features','ZoomMap');},false,'zoom-place');
  this.carLink(cv,local,'App, calibration, movement',424,448,640,64,'cgNav','carNavs');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // the map in the box made larger / smaller and moved until the car is on the mark, for each connection's navigation app; as
 // numbers, for the user to send them. The HUD shows it meanwhile, standing too
 // (1.7.94, the user) the calibration is the car's: every size is set here, whichever the drive mode now has (ZM.calCfg)
 drawZoomCal(cv,screen,targets){const cfg=ZM.calCfg(screen);
  const local=[],L={literal:true},link=cfg.zoomMapLink,cal=ZM.calOf(cfg,link),N={literal:true,font:'num'},set=(k,v)=>{this.settings.set(k,v);this.changed();},put=ch=>set('zoomMapCal',ZM.calText(ZM.calCfg(this.config()),link,ch));this.zoomKeep('zoomMapCalUntil');
  const step=(k,by,R)=>()=>{const cf=ZM.calCfg(this.config()),c=ZM.calOf(cf,link);put({whole:false,[k]:R===ZM.SHIFT?ZM.moved(cf,c,k,by):Math.max(R.lo,Math.min(R.hi,c[k]+by*R.step))});};   // (1.7.94) one of these pressed: no longer the whole picture, which none of them moves
  cv.text(tr('Calibration'),100,126,30,'#ef4050',L);cv.text(tr('The HUD shows the map while this is open: put the car on the red cross.'),100+cv.textWidth(tr('Calibration'),30,L)+24,125,19,'#c1cddd',L);
  // (1.7.48) each box size has its own values
  cv.text(tr('Box size'),1098-cv.textWidth(tr('Box size'),20,L),123,20,'#c1cddd',L);Object.keys(ZM.SIZES).forEach((k,i)=>this.button(cv,local,tr(ZM.SIZES[k]),1114+i*140,94,132,42,()=>set('zoomMapCalSize',k),cfg.hudZoomMapSize===k,'zoomcal-size-'+k,22));
  Object.keys(ZM.LINKS).forEach((k,i)=>this.button(cv,local,tr(ZM.LINKS[k]),84+i*200,142,192,50,()=>set('zoomMapLink',k),link===k,'zoomcal-link-'+k,24));
  D.ZOOM_NAVS.forEach((n,i)=>this.button(cv,local,tr(ZM.NAMES[n]),504+i*206,142,198,50,()=>set(link==='C'?'zoomMapNavC':'zoomMapNavA',n),cal.nav===n,'zoomcal-nav-'+n,24));
  // the values, large
  const v=(name,text,x)=>{cv.text(name,x,228,19,'#91a1b6',L);cv.text(text,x,264,32,cal.whole?'#7d8794':'#ffffff',N);};
  v(tr('Zoom'),cal.zoom+' %',100);v(tr('Left / right'),(cal.x>0?'+':'')+cal.x,470);v(tr('Up / down'),(cal.y>0?'+':'')+cal.y,650);v(tr('Height of the cross'),cal.mark+' %',1010);
  const [state,good]=this.zoomState(cfg);
  const b=(label,x,y,act,id,w)=>this.button(cv,local,label,x,y,w||104,54,act,false,'zoomcal-'+id);
  b('−',84,282,step('zoom',-1,ZM.ZOOM),'smaller',150);b('+',244,282,step('zoom',1,ZM.ZOOM),'larger',150);
  b(tr('Up'),574,282,step('y',-1,ZM.SHIFT),'up',120);b(tr('Left'),454,342,step('x',-1,ZM.SHIFT),'left',114);b(tr('Down'),574,342,step('y',1,ZM.SHIFT),'down',120);b(tr('Right'),700,342,step('x',1,ZM.SHIFT),'right',114);
  b(tr('Up'),994,282,step('mark',-1,ZM.MARK),'markup',120);b(tr('Down'),1124,282,step('mark',1,ZM.MARK),'markdown',120);
  this.button(cv,local,tr('Whole picture'),84,342,310,54,()=>put({whole:!cal.whole}),cal.whole,'zoomcal-whole',24);
  this.button(cv,local,tr('As at 100 m'),994,342,250,54,()=>set('zoomMapTestNear',cfg.zoomMapTestNear==='on'?'off':'on'),cfg.zoomMapTestNear==='on','zoomcal-near',24);
  this.button(cv,local,tr('Default values'),1264,342,250,54,()=>put(null),false,'zoomcal-reset',24);
  cv.text(tr('Now')+': '+state,100,426,19,good?'#5ee08f':'#ffad45',L);
  // (1.7.94) why a press seems to do nothing: the map's end
  const end=ZM.ends(cfg,cal).map(e=>tr({up:'Up',down:'Down',left:'Left',right:'Right'}[e]));
  const note=end.length?tr('The end of the map')+' ('+end.join(' · ')+'): '+tr('make it larger with + to move it further.'):'';
  if(note)cv.text(note,100,455,19,'#ffad45',L);
  cv.text(tr('Works standing still too, with the phone\'s map open. Take a photo of the numbers to send them.'),100,484,19,'#91a1b6',L);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // Position check (1.3.93, position.js): whether the app gets the car's GPS position, and from which of the fields the
 // install found for it, before the speed camera warnings are built on it. Read only while it is on.
 drawPosition(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},p=this.liveState&&this.liveState.position,f=v=>v===null||v===undefined?'-':String(v);
  cv.text(tr('Position check'),100,126,32,'#ef4050',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('positionCheck',o[0]),cfg.positionCheck===o[0],'position-'+o[0]));
  cv.text(tr('Whether the app gets the car\'s GPS position (for speed camera warnings to come). Nothing is warned yet.'),640,172,19,'#c1cddd',{literal:true});
  cv.text(tr('Read only while this is on. Turn it on, drive a little and send a photo of this screen.'),640,200,17,'#91a1b6',{literal:true});
  const cands=p&&p.candidates||[];
  if(!p)cv.text(tr('waiting for the background app'),100,262,22,'#91a1b6',{literal:true});
  else if(!cands.length)cv.text(tr('No latitude / longitude found in this car\'s catalog')+(p.note?' ('+p.note+')':''),100,262,22,'#ffad45',{literal:true});
  else{
   const fx=p.fix;
   cv.text(cfg.positionCheck!=='on'?tr('Off: nothing is read'):fx?tr('Position')+' '+fx.lat.toFixed(4)+', '+fx.lon.toFixed(4)+' · '+tr(fx.korea?'in Korea':'outside Korea')+' · '+tr('heading')+' '+(fx.heading===null?'-':fx.heading+'°'):tr('no position yet'),100,262,24,cfg.positionCheck!=='on'?'#91a1b6':fx&&fx.korea?'#5ee08f':'#ffad45',{literal:true});
   cands.slice(0,6).forEach((c,i)=>{let line=(c.inUse?'> ':'   ')+c.name+' · '+tr('received')+' '+c.received+(c.rate!==null?' ('+c.rate+'/s)':'')+' · '+tr('unit')+' '+f(c.unit)+(c.age!==null?' · '+c.age+' s':'')+(c.misses?' · '+tr('no pair')+' '+c.misses:'')+(c.available===false?' · '+tr('not offered'):'')+(c.error?' · '+tr(c.error):'');
    let size=17;while(size>13&&cv.textWidth(line,size,{literal:true})>1440)size--;while(cv.textWidth(line,size,{literal:true})>1440&&line.length>8)line=line.slice(0,-2);
    cv.text(line,100,300+i*24,size,c.inUse?'#5ee08f':c.received?'#c1cddd':c.error||c.available===false?'#ffad45':'#7f8b9a',{literal:true});});
  }
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // AR turn check (1.5.60, ar-turn-check.js): for the AR navigation layout to come, at each turn inside 200 m the guidance's
 // distances, the yaw rate summed over the turn and the GPS heading change. Nothing shows on the HUD.
 drawArTurn(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},a=this.liveState&&this.liveState.arTurn,f=v=>v===null||v===undefined?'-':String(v);
  cv.text(tr('AR turn check'),100,126,32,'#ef4050',{literal:true});
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*266,146,254,64,()=>set('arTurnCheck',o[0]),cfg.arTurnCheck===o[0],'arturn-'+o[0]));
  cv.text(tr('For the AR navigation layout: what the car sends at a turn. Nothing shows on the HUD.'),640,172,19,'#c1cddd',{literal:true});
  cv.text(tr('Turn it on, drive a left and a right turn (with and without guidance), then download ar.log on QR log collection.'),640,200,17,'#91a1b6',{literal:true});
  if(!a)cv.text(tr('waiting for the background app'),100,262,22,'#91a1b6',{literal:true});
  else if(cfg.arTurnCheck!=='on')cv.text(tr('Off: nothing is read'),100,262,24,'#91a1b6',{literal:true});
  else{
   const now=(a.maneuver?a.maneuver+' · '+f(a.m)+' m':tr('no turn guided'))+(a.turnedNow!==null?' · '+tr('turned')+' '+a.turnedNow+'°':'')+' · '+tr('yaw')+' '+(a.yaw===null?(a.yawSeen?tr('stale'):tr('not received')):a.yaw+'°/s')+' · '+tr('heading')+' '+(a.heading===null?'-':a.heading+'°')+(a.waiting?' · '+tr('measuring')+' '+a.waiting:'');
   cv.text(now,100,262,24,a.yaw!==null?'#5ee08f':'#ffad45',{literal:true});
   // (1.5.60, helper 0.13.24) the wheel angle, and ar.log as the helper writes it (root)
   const lg=a.log,logText=lg==='no_helper'?tr('helper not connected'):lg==='old_helper'?tr('helper 0.13.24 needed'):lg&&typeof lg==='object'?(lg.error?lg.error:f(lg.lines)+' '+tr('lines'))+' · '+f(lg.child):'-';
   cv.text(tr('steering')+' '+(a.steer===null||a.steer===undefined?'-':a.steer+'°')+'  ·  '+tr('ar.log (helper, root)')+' '+logText,1500,232,18,lg&&typeof lg==='object'&&!lg.error?'#5ee08f':'#91a1b6',{align:'right',literal:true});
   if(!a.records.length)cv.text(tr('No turn yet: a turn is written 12 s after the guidance moves on.'),100,300,18,'#91a1b6',{literal:true});
   a.records.slice(0,6).forEach((r,i)=>{let line=r.maneuver+' · '+f(r.fromM)+'-'+f(r.lastM)+' m · '+tr('changes')+' '+r.changes+(r.every!==null?' ('+r.every+' s)':'')+' · '+tr('yaw')+' '+f(r.yaw)+'° ('+tr('at the switch')+' '+f(r.yawAtEnd)+'°, '+tr('peak')+' '+f(r.peak)+'°/s) · GPS '+f(r.gps)+'°';
    let size=18;while(size>13&&cv.textWidth(line,size,{literal:true})>1440)size--;
    cv.text(line,100,300+i*26,size,'#c1cddd',{literal:true});});
  }
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // Settings per driver (1.3.34): the setting itself, the greeting at the engine start and the goodbye when it is
 // switched off, each on / off; then whose settings are in use and what the greeting did last.
 drawDriver(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},on=this.settings.get('driverProfiles')==='on';
  cv.text(tr('Settings per driver'),100,126,32,'#ef4050',{literal:true});
  [['driverProfiles',on?'on':'off','Settings per driver'],['greetHello',cfg.greetHello,'Greeting at the engine start'],['greetBrief',cfg.greetBrief,'Briefing under the greeting'],['greetPlan',cfg.greetPlan,'Today\'s schedule under the greeting'],['greetBye',cfg.greetBye,'Goodbye when the engine is switched off']].forEach(([key,now,label],i)=>{
   const y=140+i*57,plan=key==='greetPlan',col=on||!i?'#f3f5f7':'#7f8b9a';cv.text(tr(label),100,y+(plan?25:34),plan?24:26,col,{literal:true});
   // (1.6.73) the phone's schedule: whether the car has one, or what it needs
   if(plan){const p=this.liveState&&this.liveState.plan;cv.text(cfg.hudMsg!=='on'?tr('Needs Phone link on (Car settings) and the phone app 1.4'):p&&p.at?tr('Left today')+' '+p.left+' · '+tr('from the phone')+' '+this.agoText(p.at):tr('Nothing from the phone yet (app 1.4, calendar allowed)'),100,y+46,16,'#91a1b6',{literal:true});}
   // (1.6.9, the user) the goodbye: Trip summary / Goodbye / Off
   (key==='greetBye'?[['summary','Trip summary',244,234],['on','Goodbye only',244,234],['off','Off',244,234]]:[['on','On',366,352],['off','Off',366,352]]).forEach((o,j)=>this.button(cv,local,tr(o[1]),820+j*o[2],y,o[3],50,()=>{if(plan&&o[0]==='off'&&now!=='off')this.settings.set('planClearAt',Date.now());set(key,o[0]);},now===o[0],key+'-'+o[0]));
  });
  cv.text(tr('The greeting and the goodbye need settings per driver on. On the HUD and the cluster, 5 s.'),100,448,18,'#91a1b6',{literal:true});
  cv.text(this.driverValue(),100,482,22,'#c1cddd',{literal:true});
  // (1.4.37) the car's gong player: a test before a sound comes with the greeting
  this.button(cv,local,tr('Greeting sounds'),820,448,352,64,()=>{this.open='greetSounds';this.choice=0;this.changed();},false,'driver-sounds');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 agoText(t){const m=Math.max(0,Math.round((Date.now()-t)/60000));return m<1?tr('just now'):m<60?m+tr(' min ago'):m<2880?Math.round(m/60)+tr(' h ago'):Math.round(m/1440)+tr(' days ago');}
 // (1.4.41) The alerts' sounds: two columns, each its name, On / Off and Listen (its sound named below it)
 // (1.6.8) twelve: two columns of six; (1.7.58) thirteen: seven and six, rows of 47
 drawAlertSounds(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Alert sounds'),100,126,32,'#ef4050',{literal:true});
  const name=v=>String(v);
  ALERT_SOUNDS.forEach(([key,label],i)=>{const half=Math.ceil(ALERT_SOUNDS.length/2),x=i<half?84:816,y=146+(i%half)*47,on=cfg[key]==='on',id=typeof cfg[key+'Id']==='number'?cfg[key+'Id']:16;
   // (the door and the headway: when, in a small third line)
   const note=key==='soundBlind'?tr('Also with side lanes on (blind spot signs off)'):key==='soundDoor'?tr('every 5 s while driving with a door open'):key==='soundHeadway'?tr('under 0.5 s and closing in (stricter than the red)'):'';
   cv.text(tr(label),x+16,y+(note?17:22),note?16:18,'#f3f5f7',{literal:true});if(key==='soundHour')CAR.mark(cv,'both',x+16+cv.textWidth(tr(label),18,{literal:true})+10,y+20,13);   // (1.7.74) not one for the car
   const sl=tr('Sound')+': '+name(id);cv.text(sl,x+16,y+(note?36:40),note?11:13,on?'#ffad45':'#7f8b9a',{literal:true});
   if(note)cv.text('· '+note,x+22+cv.textWidth(sl,11,{literal:true}),y+36,11,'#91a1b6',{literal:true});
   [['on','On'],['off','Off']].forEach((o,j)=>this.button(cv,local,tr(o[1]),x+262+j*96,y,90,44,()=>set(key,o[0]),(on?'on':'off')===o[0],key+'-'+o[0]));
   // (1.4.52) some sounds are not heard in some cars: < / > change the warning's sound number (no names) and keep it at
   // once, playing it (standing still); Listen plays it again
   this.button(cv,local,'<',x+458,y,76,44,()=>{const v=this.soundStep(id,-1);this.settings.set(key+'Id',v);this.soundPlay(v);},false,key+'-prev');
   this.button(cv,local,'>',x+540,y,76,44,()=>{const v=this.soundStep(id,1);this.settings.set(key+'Id',v);this.soundPlay(v);},false,key+'-next');
   this.button(cv,local,tr('Listen'),x+622,y,106,44,()=>this.soundPlay(id),false,key+'-listen');});
  cv.text(tr('< > change the sound number: the last one shown is kept and plays once (standing still). Not heard in this car: try another.'),100,500,17,'#91a1b6',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.4.40) The greetings' sounds (the user's layout): the welcome's sound on / off, its sound; the goodbye's sound on /
 // off, its sound. A sound is one of the car's own gongs (gong.js sounds), - / + through them, Listen plays it (standing still)
 drawGreetSounds(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},g=this.liveState&&this.liveState.gong,snd=g&&Array.isArray(g.sounds)?g.sounds:[];
  cv.text(tr('Greeting sounds'),100,126,32,'#ef4050',{literal:true});
  const name=v=>{const s=snd.find(x=>x[0]===v);return s?s[1]+' ('+v+')':tr('Sound')+' '+v;};
  const step=(v,d)=>{if(!snd.length)return Math.max(0,Math.min(255,v+d));const i=snd.findIndex(x=>x[0]===v);if(i<0)return snd[0][0];return snd[(i+d+snd.length)%snd.length][0];};
  [['greetSoundHello','Welcome greeting sound'],['greetSoundBye','Goodbye sound']].forEach(([key,label],k)=>{
   const y=146+k*144,on=cfg[key]==='on',id=typeof cfg[key+'Id']==='number'?cfg[key+'Id']:16;
   cv.text(tr(label),100,y+40,26,'#f3f5f7',{literal:true});
   [['on','On'],['off','Off']].forEach((o,j)=>this.button(cv,local,tr(o[1]),820+j*366,y,352,60,()=>set(key,o[0]),(on?'on':'off')===o[0],key+'-'+o[0]));
   const y2=y+68;cv.text(tr('Sound')+': '+name(id),130,y2+38,22,on?'#ffad45':'#7f8b9a',{literal:true});
   this.button(cv,local,'−',820,y2,170,56,()=>set(key+'Id',step(id,-1)),false,key+'-prev');
   this.button(cv,local,'+',1002,y2,170,56,()=>set(key+'Id',step(id,1)),false,key+'-next');
   this.button(cv,local,tr('Listen'),1186,y2,352,56,()=>{this.settings.set('gongTestId',id);set('gongTestAt',Date.now());},false,key+'-listen');
  });
  const st=!g?tr('waiting for the background app'):g.state==='ready'?(g.result?tr('Result')+': '+String(g.result).slice(0,60):tr('Gong player')+' · '+(g.available===false?tr('not offered by the car'):tr('offered by the car'))):g.state==='not_installed'?tr("not in this car's software"):g.state==='error'?tr('error')+' · '+(g.error||''):tr('connecting');
  cv.text(st,100,474,18,'#91a1b6',{literal:true});
  this.button(cv,local,tr('Sound test'),820,448,352,64,()=>{this.open='gong';this.choice=0;this.changed();},false,'greet-gong');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // (1.4.37) The sound test (gong.js): the car's gong player, its sample sets and methods as the car describes them, a
 // gong's number (- / +) and Play (only standing still), what was sent and what came back
 drawGong(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},g=this.liveState&&this.liveState.gong,n=cfg.gongTestId||0;
  cv.text(tr('Sound test'),100,126,32,'#ef4050',{literal:true});
  const st=!g?tr('waiting for the background app'):g.state==='not_installed'?tr("not in this car's software"):g.state==='error'?tr('error')+' · '+(g.error||''):g.state==='ready'?tr('Gong player')+' · '+(g.available===true?tr('offered by the car'):g.available===false?tr('not offered by the car'):tr('not yet known')):tr('connecting');
  const cutl=(t,k)=>{t=String(t||'-');return t.length>k?t.slice(0,k)+'…':t;};
  // (1.4.38, the user's photo: cut at one line) the description and the list wrapped over several lines, all of them
  const wrap=(t,w,k)=>{t=String(t||'-');const o=[];for(let i=0;i<t.length&&o.length<k;i+=w)o.push(t.slice(i,i+w));if(t.length>w*k)o[k-1]+='…';return o;};
  const lines=[[st+' · '+tr('Methods')+': '+(g&&g.methods&&g.methods.length?g.methods.join(', '):'-'),'#ffad45']]
   .concat(wrap('requestGong: '+(g&&g.request||'-'),150,5).map(t=>[t,'#c1cddd']))
   .concat(wrap(tr('Sounds')+': '+(g&&g.listError?tr('error')+' · '+g.listError:g&&g.sets||'-'),150,4).map(t=>[t,'#91a1b6']))
   .concat([[tr('Sent')+': '+cutl(g&&g.sent,120)+' · '+tr('Result')+': '+cutl(g&&g.result,60),'#ffad45']]);
  lines.forEach((l,i)=>cv.text(l[0],100,164+i*19,14,l[1],{literal:true}));
  // (1.4.39) the number steps through the sounds requestGong offers (its type enum), shown with its name
  const snd=g&&Array.isArray(g.sounds)?g.sounds:[],cur=snd.find(v=>v[0]===n),prev=snd.filter(v=>v[0]<n).pop(),next=snd.find(v=>v[0]>n);
  cv.text(tr('Number')+' '+n+(cur?' · '+cur[1]:''),100,410,24,'#f3f5f7',{literal:true});
  this.button(cv,local,'−',540,372,96,60,()=>set('gongTestId',snd.length?(prev?prev[0]:snd[snd.length-1][0]):Math.max(0,n-1)),false,'gong-minus');
  this.button(cv,local,'+',648,372,96,60,()=>set('gongTestId',snd.length?(next?next[0]:snd[0][0]):Math.min(255,n+1)),false,'gong-plus');
  this.button(cv,local,tr('Play'),84,448,300,64,()=>set('gongTestAt',Date.now()),false,'gong-play');
  this.button(cv,local,tr('List again'),400,448,300,64,()=>set('gongListAt',Date.now()),false,'gong-list');
  cv.text(tr('Not while driving. It asks the car to play one of its own sounds.'),760,410,16,'#91a1b6',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // The door-open warning: on / off, what it does, and Position / size of its HUD picture.
 // (1.6.29, the user) Evening mode: off / B / RB / GB, with the HUD and the cluster (a small sample of each) at day,
 // sunset and night; each sample is drawn once for each mode and kept as a layer
 drawEvening(cv,cfg,targets){
  const local=[],mode=cfg.eveningMode||'off',E=require('./evening');
  cv.text(tr('Evening mode'),100,126,32,'#ef4050',{literal:true});
  EVENING_OPTS.forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*224,146,212,64,()=>{this.settings.set('eveningMode',o[0]);this.changed();},mode===o[0],'evening-'+o[0]));
  cv.text(tr(E.RECOLOR[mode]?'Orange from 40 min before sunset, warm white at night (the colours change, the brightness stays); black, the red zone and red warnings stay (sunset from the position and the date).':'Adds colour to the bright parts of the HUD and the cluster; black, the red zone and red warnings stay (sunset from the position and the date).'),100,246,18,'#c1cddd',{literal:true});
  const bx=84,by=262;cv.roundRect(bx,by,1106,252,12,[0,0,0,255]);
  cv.text(tr('HUD'),96,by+90,16,'#ffad45',{literal:true});cv.text(tr('Cluster'),96,by+196,16,'#ffad45',{literal:true});
  const shown=mode==='off'?'rb':mode;
  [['Day','until 40 min before sunset'],['Sunset','40 min before to 30 min after sunset'],['Night','30 min after sunset to sunrise']].forEach(([s,sub],i)=>{const x=160+i*344,l=[0,0.5,1][i],add=l?E.addOf(shown,l):null;
   cv.text(tr(s),x+124,by+22,18,'#e6edf5',{align:'center',font:'bold',literal:true});cv.text(tr(sub),x+124,by+40,13,'#7f8b9a',{align:'center',literal:true});
   cached(cv,'evening|hud|'+shown+'|'+l,x,by+48,249,100,(r,a,b)=>eveningSample(r,a,b,'hud',add));
   cached(cv,'evening|cluster|'+shown+'|'+l,x+11,by+152,227,100,(r,a,b)=>eveningSample(r,a,b,'cluster',add));});
  if(mode==='off')cv.text(tr('Off: as now. The preview shows RB.'),1210,by+40,16,'#91a1b6',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // ---- (1.6.111, the user, from a mock-up) the first setup helper (first-setup.js): four questions, a picture of the HUD, Apply.
 // Opens by itself only once, on a new install (main.js, _setupHelper 'new'); after that from Basic's first row (1.7.43, the last before). Nothing is
 // changed before Apply, which first keeps what it changes (helperUndo), so it can be put back later too.
 openHelper(first){this.helper={step:'intro',first:!!first,a:FS.nearest(this.helperCfg({})),pics:{},said:null};this.open='helper';this.choice=0;this.changed();}
 // a new install's first look at it is over
 helperSeen(){if(this.settings.get('_setupHelper')==='new')this.settings.set('_setupHelper','seen');}
 helperLeave(){if(this.open!=='helper')return;this.helperSeen();this.helperEnd();this.open=null;}
 helperEnd(){this.helper=null;if(this.settings.get('layoutPreview'))this.settings.set('layoutPreview','');}
 helperClose(){this.helperLeave();this.tab=0;this.sub=null;this.focus=Math.max(0,this.keys().indexOf('setupHelper'));this.choice=0;this.changed();}
 helperGo(step){const h=this.helper,at={engine:()=>options(this.settings.schema.find(s=>s.key==='engineProfile'),this.config()).findIndex(o=>o[0]===h.a.engine),look:()=>FS.LOOKS.indexOf(h.a.look),when:()=>FS.WHENS.indexOf(h.a.when),alerts:()=>FS.TIERS.indexOf(h.a.alerts)}[step];
  h.step=step;h.said=null;this.choice=at?Math.max(0,at()):0;this.changed();}
 helperPick(v){const h=this.helper;h.a[h.step]=v;this.helperGo(FS.next(h.step,h.a));}
 helperBack(){const h=this.helper;if(h.step==='intro'||h.step==='done'){this.helperClose();return;}this.helperGo(FS.before(h.step,h.a));}
 // a setting as the HUD's own (common) screen has it, also while a BC page shows
 helperOwn(){const kept=this.bcKept();return k=>{const v=k in kept?kept[k]:BC.valueOf(this.settings,k);return v!==undefined?v:/RlLayouts$/.test(k)?'{}':defaultOf(this.settings.schema,k);};}
 pageOf(get){return new SettingsPage({schema:this.settings.schema,get,set(){},setMany(){}},null,'');}
 helperCfg(over){const own=this.helperOwn();return this.pageOf(k=>over[k]!==undefined?over[k]:own(k)).config();}
 helperValues(a){return FS.values(a,this.helperCfg({}),look=>this.designSwitch(look,'hud',this.helperOwn()),v=>this.helperCfg(v));}
 helperDriver(){const s=this.settings.get('driverProfiles')==='on'&&this.driverStatus?this.driverStatus():null;return s&&s.driver||null;}
 // what was kept: null with nothing kept, other: it is another driver's
 helperKept(){let v=null;try{v=JSON.parse(this.settings.get('helperUndo')||'null');}catch(e){}if(!v||!v.was||typeof v.was!=='object')return null;const d=this.helperDriver();return Object.assign({},v,{other:!!(v.driver&&d&&v.driver!==d)});}
 helperApply(){const h=this.helper,v=this.helperValues(h.a),own=this.helperOwn(),was={};
  Object.keys(v).forEach(k=>{const x=own(k);if(x!==v[k])was[k]=x===undefined?null:x;});
  // a favorite or BC mode chosen for a mode that shows the stock display from now on: named at the end
  {const all=D.modeSetup(this.config(),'hud'),to=JSON.parse(v.hudModeSetup);h.stock=D.MODE_GROUPS.filter(g=>(MF.numberOf(all[g].out)||all[g].out==='bc')&&to[g].out==='stock');}
  h.changed=Object.keys(was).length;
  // a BC page on the HUD now: kept as it is, then what the HUD shows is not that page's any more
  const f=this.bcFollow,page=h.changed&&f&&f.nowOn('hud')&&!f.stale.hud;if(page)f.keepPage('hud');
  if(h.changed)this.setValues(Object.assign(this.changesTo(v),{helperUndo:JSON.stringify({at:Date.now(),driver:this.helperDriver(),was})}));
  if(page)f.stale.hud=true;if(f)try{f.show();}catch(e){}
  this.helperSeen();this.helperGo('done');}
 // the drive modes that show something else than what the helper set, said at the end
 helperOwnModes(cfg){const all=D.modeSetup(cfg,'hud'),l=D.MODE_GROUPS.filter(g=>MF.numberOf(all[g].out)||all[g].out==='bc'||all[g].out==='redline'&&(all[g].screen||all[g].over));
  return [['Set apart before, so it stays as it was',l],['Now on the stock display',this.helper.stock||[]]].filter(x=>x[1].length).map(([s,m])=>tr(s)+': '+m.map(g=>tr(MODE_LABELS[g])).join(', ')).join(' · ');}
 helperUndo(){const k=this.helperKept();if(!k||k.other)return false;const back={};Object.keys(k.was).forEach(q=>{if(k.was[q]!==null)back[q]=k.was[q];});
  this.setValues(Object.assign(this.changesTo(back),{helperUndo:'',layoutPreview:''}));if(this.bcFollow)try{this.bcFollow.show();}catch(e){}
  this.helper.a=FS.nearest(this.helperCfg({}));this.helper.pics={};this.helper.first=false;this.helperGo('intro');this.helper.said=tr('Back as before the helper');this.changed();return true;}
 // the HUD of some answers, w wide: worked out once while the helper is open, drawn once and kept as a layer
 helperPicture(cv,a,x,y,w,h){const id=[a.look,a.alerts].join('|'),P=this.helper.pics,V=D.HUD_VIEW,s=Math.min(w/V.w,h/V.h),px=x+(w-V.w*s)/2;cv.fillRect(x,y,w,h,'#000000');
  const cfg=P[id]||(P[id]=this.helperCfg(this.helperValues(a))),key=['helper',w,h,id,require('./strings').language(),V.w,JSON.stringify(FS.places(cfg))].join('|');
  cached(cv,key,px,y,V.w*s+1,V.h*s+1,(c,ox,oy)=>{const base=(dx,dy,k)=>vector(c,ox+(dx-V.x)*s,oy+(dy-V.y)*s,s*(k||1)),o=base(0,0);o.at=base;FS.sketch(o,cfg,a.look!=='stock');});}
 drawHelper(cv,cfg,targets){
  const local=[],h=this.helper,a=h.a,lit={literal:true},mid={literal:true,align:'center'},bold={literal:true,align:'center',font:'bold'};
  const fit=(t,size,w,o)=>{while(size>14&&cv.textWidth(t,size,o)>w)size--;return size;},say=(t,x,y,size,c,w)=>cv.text(t,x,y,fit(t,size,w||1436,lit),c,lit);
  const head=(q,n)=>{cv.text(q,100,132,fit(q,36,1200,{literal:true,font:'bold'}),'#f3f5f7',{literal:true,font:'bold'});if(n)cv.text(n+' / 4',1536,130,26,'#a8b6c8',{literal:true,align:'right'});};
  const btn=(label,x,y,w,hh,act,on,id)=>this.button(cv,local,tr(label),x,y,w,hh,act,!!on,'helper-'+id);
  const card=(x,y,w,hh,id,title,note,v,ty)=>{this.button(cv,local,'',x,y,w,hh,()=>this.helperPick(v),false,'helper-'+id);cv.text(title,x+w/2,ty,fit(title,ty>=340?30:38,w-20,bold),'#f3f5f7',bold);cv.text(note,x+w/2,ty+(ty>=340?33:48),fit(note,ty>=340?21:23,w-20,mid),'#c1cddd',mid);};
  const foot=t=>{say(t,100,490,22,'#a8b6c8',1080);btn('Previous',1210,448,326,64,()=>this.helperBack(),false,'back');};
  if(h.step==='intro'){
   const k=this.helperKept();cv.text(tr('First setup helper'),100,150,40,'#f3f5f7',{literal:true,font:'bold'});
   if(h.first){say(tr('Four questions set up the HUD\'s screen and alerts in one go.'),100,214,28,'#c1cddd');say(tr('You see a picture before it is applied. Nothing changes until then.'),100,256,24,'#a8b6c8');}
   else{say(tr('What is set now is kept first, so it can be put back as it was.'),100,214,28,'#c1cddd');say(tr('It sets the HUD\'s common screen and where it shows. Favorites, sounds, the cluster and the screens made for a drive mode or a BC page stay.'),100,256,24,'#a8b6c8');}
   btn('Begin',84,330,470,84,()=>this.helperGo('engine'),true,'start');
   if(h.first){btn('Not now',574,330,470,84,()=>this.helperClose(),false,'later');say(tr('Not now: it does not ask again. It is always there in Basic settings, last row.'),100,470,22,'#a8b6c8');}
   else if(k&&!k.other)btn('Back to before the helper',574,330,470,84,()=>this.helperUndo(),false,'undo');
   if(!h.first){const z=v=>(v<10?'0':'')+v,d=new Date(k&&k.at||0),t=h.said||(k?k.other?tr('What was kept is another driver\'s'):tr('Kept')+': '+z(d.getMonth()+1)+'/'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes()):'');if(t)say(t,h.said||k&&k.other?100:574,452,22,h.said?'#7be08a':'#ffad45',900);this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);local.push(targets[targets.length-1]);return;}
  }else if(h.step==='engine'){
   head(tr('Which engine is it?'),1);const N={petrol:'Most i models',diesel:'d models',hybrid:'Plug-in e models',m:'M3, M4, M5'};
   options(this.settings.schema.find(s=>s.key==='engineProfile'),cfg).forEach((o,i)=>card(84+i*367,190,351,190,'engine-'+o[0],t(o[1]),tr(N[o[0]]||''),o[0],282));foot(tr('The red zone and the shift alert follow it.'));
  }else if(h.step==='look'){
   head(tr('What should the HUD show?'),2);
   [['Revs and gear','Standard layout'],['Clock','Calm clock layout'],['Stock display','The car\'s own HUD alone']].forEach((o,i)=>{const x=84+i*492;card(x,156,468,276,'look-'+i,tr(o[0]),tr(o[1]),FS.LOOKS[i],380);this.helperPicture(cv,{look:FS.LOOKS[i],when:'all',alerts:'base',engine:a.engine},x+14,168,440,178);});foot(tr('Other layouts can be chosen later in HUD display setting.'));
  }else if(h.step==='when'){
   head(tr('When should it show?'),3);[['All the time','In every drive mode'],['Only in Sport','The other modes keep the stock HUD']].forEach((o,i)=>card(84+i*734,190,718,190,'when-'+FS.WHENS[i],tr(o[0]),tr(o[1]),FS.WHENS[i],282));foot(tr('Only in Sport: the other modes show no guidance or alerts of the app either.'));
  }else if(h.step==='alerts'){
   head(tr('How many alerts?'),4);
   ['Only the needed ones','Driving help too','Many'].forEach((l,i)=>{const x=84+i*492,T=FS.TIERS[i],n=FS.FEATURES.filter(f=>f[3]===i).map(f=>tr(f[4])).join(', ');card(x,156,468,276,'alerts-'+T,tr(l),(i?'+ ':'')+n,T,380);this.helperPicture(cv,Object.assign({},a,{alerts:T}),x+14,168,440,178);});foot(tr('Cameras, doors, tyres, icy road and rest show only when needed. Sounds stay as they are.'));
  }else if(h.step==='view'){
   head(tr('This is how it will be'));if(a.look!=='stock')cv.text(tr('Everything on at once, to see it all'),824,130,19,'#a8b6c8',{literal:true,align:'right'});this.helperPicture(cv,a,84,150,740,362);
   const engine=options(this.settings.schema.find(s=>s.key==='engineProfile'),cfg).find(o=>o[0]===a.engine),look=tr({'rl-standard':'Standard','rl-calm':'Calm clock',stock:'Stock display'}[a.look])+(a.look==='stock'?'':' · '+tr(a.when==='sport'?'Only in Sport':'All the time'));
   const two=l=>{const o=[''];l.forEach((w,i)=>{const n=tr(w)+(i<l.length-1?', ':''),k=o.length-1;if(cv.textWidth(o[k]+n,23,lit)>570&&o[k])o.push(n);else o[k]+=n;});return o;};
   let y=180;const row=(n,l,c)=>l.forEach((v,i)=>{if(!i)cv.text(n,850,y,21,c||'#a8b6c8',lit);cv.text(v,960,y,23,'#f3f5f7',lit);y+=32;});
   row(tr('Screen'),[look]);row(tr('Engine'),[engine?t(engine[1]):'']);if(a.look!=='stock'){row(tr('On'),two(FS.named(a.alerts,true)),'#7be08a');const off=FS.named(a.alerts,false);if(off.length)row(tr('Off'),two(off));}
   btn('Use this',850,382,686,60,()=>this.helperApply(),true,'apply');btn('Previous',850,452,335,60,()=>this.helperBack(),false,'back');btn('Cancel',1201,452,335,60,()=>this.helperClose(),false,'cancel');
  }else{
   this.helperShow(cfg);cv.text(tr('All set'),100,150,40,'#f3f5f7',{literal:true,font:'bold'});
   say(cfg.appEnabled?tr('See on the HUD whether you like it.'):tr('The app is off: turn it on in Basic settings to see it on the HUD.'),100,214,28,cfg.appEnabled?'#c1cddd':'#ffad45');say(tr(h.changed?'What was set before is kept.':'It was set so already: nothing changed.'),100,256,24,'#a8b6c8');
   btn('Keep it',84,330,470,84,()=>this.helperClose(),true,'keep');if(h.changed)btn('Put it back',574,330,470,84,()=>this.helperUndo(),false,'undo');{const w=this.helperOwnModes(cfg);if(w)say(w,100,450,22,'#ffad45');}say(tr('To change it: HUD display setting, All modes common.'),100,484,22,'#a8b6c8');
  }
  this.layoutActions=local;targets.push.apply(targets,local);
 }
 // Applied: shown on the HUD itself with samples while this page is open (the marker lasts two minutes)
 helperShow(cfg){const m=/@(\d+)$/.exec(String(this.settings.get('layoutPreview')||''));if(m&&Date.now()-Number(m[1])<60000)return;const v=FS.marker(cfg,this.helper.a.look!=='stock');if(v)this.settings.set('layoutPreview',v+'@'+Date.now());}
 drawDoor(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Door-open warning'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Door-open warning'),'Door');
  [['on','On'],['off','Off']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*740,146,712,64,()=>set('hudDoorAlert',o[0]),cfg.hudDoorAlert===o[0],'door-'+o[0]));
  this.soundRow(cv,local,cfg,'soundDoor',220,52,cfg.hudDoorAlert!=='on','every 5 s while driving');
  cv.text(tr('While a door, the hood or the trunk is open: the car on the HUD with what is open in red.'),100,308,22,'#c1cddd',{literal:true});
  cv.text(this.doorValue(cfg),100,336,20,'#91a1b6',{literal:true});
  // the hood and the trunk: the names found in the car's door status (or not), and what else it carries
  const d=this.liveState&&this.liveState.doors;
  if(d&&d.received){const l=d.lids||{},f=k=>l[k]?l[k]:tr('not found');
   cv.text(tr('Hood')+': '+f('hood')+' · '+tr('Trunk')+': '+f('trunk'),100,362,19,'#91a1b6',{literal:true});
   const names=(d.names||[]).join(', ');if(names)cv.text(tr('Also from the car')+': '+(names.length>150?names.slice(0,150)+'…':names),100,386,16,'#7f8b9a',{literal:true});}
  // (1.3.109) Position / size: Basic → HUD position / size → HUD features
  this.overlapAt(cv,488);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // HUD turn signals: on / off, shape, colour, and Position / size (both, left, right).
 drawTurn(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  cv.text(tr('Turn signals on HUD'),100,126,32,'#ef4050',{literal:true});this.whenTitle(cv,cfg,tr('Turn signals on HUD'),'Turn');
  [['off','Off'],['on','On']].forEach((o,i)=>this.button(cv,local,tr(o[1]),84+i*740,146,712,64,()=>set('hudTurnSignals',o[0]),(cfg.hudTurnSignals===o[0]),'turn-'+o[0]));
  const {Canvas}=require('./kit/canvas'),draw=require('./turn-draw');
  D.TURN_STYLES.forEach((st,i)=>{const x=84+i*490;this.button(cv,local,tr(TURN_STYLE_LABELS[st]),x,222,464,86,()=>set('hudTurnStyle',st),cfg.hudTurnStyle===st,'turn-style-'+st);
   // the shape is painted only when the preview cache has no copy of it
   ['left','right'].forEach((side,n)=>cached(cv,'turn|'+st+'|'+cfg.hudTurnColor+'|'+side,x+16+n*386,250,36,30,(c,px,py)=>{const im=new Canvas(36,30);im.clear([0,0,0,0]);draw.paint(im,36,30,side,st,cfg.hudTurnColor);vector(c,px,py,1).blit(im,0,0);}));});
  Object.keys(D.TURN_COLORS).forEach((k,i)=>{const x=84+i*490;this.button(cv,local,tr(TURN_COLOR_LABELS[k]),x,320,464,64,()=>set('hudTurnColor',k),cfg.hudTurnColor===k,'turn-color-'+k);cv.fillRect(x+20,320+52,424,5,D.TURN_COLORS[k]);});
  // (1.5.25) the blind spot sign's colour (ours and the lane); its note moved down beside the status
  cv.text(tr('Blind spot colour'),100,428,22,'#f3f5f7',{literal:true});
  [['white','White'],['blue','Blue']].forEach((o,i)=>this.button(cv,local,tr(o[1]),300+i*132,392,124,48,()=>set('hudTurnBlindColor',o[0]),cfg.hudTurnBlindColor===o[0],'blindcolor-'+o[0]));
  // (1.8.4, the user) its picture as before 1.7.61
  {const old=cfg.hudTurnBlindLook==='old';this.button(cv,local,tr('Earlier look')+': '+tr(old?'On':'Off'),564,392,244,48,()=>set('hudTurnBlindLook',old?'new':'old'),old,'blind-old');}
  cv.text(tr('Shown on the HUD whenever a turn signal or the hazards flash; not in a mode on the stock display.'),560,476,17,'#91a1b6',{literal:true});
  // the blind spot warning (the door mirror lamps, read from the car while the engine runs); its signs are placed in
  // the same Position / size as the arrows, as parts of their own
  [['on','Blind spot warning on'],['off','Blind spot warning off']].forEach((o,i)=>this.button(cv,local,tr(o[1]),820+i*366,392,352,48,()=>set('hudTurnBlindSpot',o[0]),cfg.hudTurnBlindSpot===o[0],'blind-'+o[0]));
  // (1.4.22) on the left, clear of Back: the second line is the value as received
  this.turnStatus().forEach((line,i)=>cv.text(line,100,456+i*28,19,i?'#ffad45':'#8d97a4',{literal:true}));
  // (1.3.109) Position / size: Basic → HUD position / size → HUD features
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // Navigation colours: the arrow (navColor, in app.json; also the recommended lanes) and the text (navTextColor,
 // kept outside app.json): orange, green, blue, white each, with a live preview of both.
 drawColors(cv,cfg,targets){
  const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();};
  [['navColor','Arrow colour',126,146],['navTextColor','Text colour',250,266]].forEach(([key,title,ty,by])=>{
   cv.text(tr(title),100,ty,28,'#ef4050',{literal:true});
   D.NAV_COLOR_NAMES.forEach((name,i)=>{const x=84+i*214;
    this.button(cv,local,tr(NAV_COLOR_LABELS[name]),x,by,204,62,()=>set(key,name),cfg[key]===name,key+'-'+name);
    cv.fillRect(x+16,by+50,172,5,D.NAV_COLORS[name]);});
  });
  // the arrow style (1.3.82, after the colours so their buttons keep their order): the icons from the user's sheet or the drawn arrows
  cv.text(tr('Arrow style'),1180,126,28,'#ef4050',{literal:true});
  // (1.5.25) Glow: the user's reference sheet (nav-glow.js)
  [['icon','3D'],['drawn','Drawn arrows'],['glow','Glow']].forEach(([v,l],i)=>this.button(cv,local,tr(l),1164,146+i*76,352,62,()=>set('navArrowStyle',v),cfg.navArrowStyle===v,'navArrowStyle-'+v));
  // (1.6.51, the user: "the setting where the arrow is chosen") the arrow red near the turn, the distance steps in several colours
  this.button(cv,local,tr('Red near the turn')+': '+tr(cfg.navNear==='off'?'Off':'On'),1164,374,352,62,()=>set('navNear',cfg.navNear==='off'?'on':'off'),cfg.navNear!=='off','navnear');
  // (1.5.25, the user) the distance steps on the left of every style (on by default)
  cv.text(tr('Distance steps'),830,366,28,'#ef4050',{literal:true});
  [['on','On'],['off','Off']].forEach((o,i)=>this.button(cv,local,tr(o[1]),814+i*166,382,156,58,()=>set('navSteps',o[0]),cfg.navSteps===o[0],'navsteps-'+o[0]));
  // preview: a right turn with its distance, and a road name, as the HUD draws them
  cv.roundRect(84,340,700,100,10,[0,0,0,170]);
  // (1.6.51) red near the turn: three of them, at 300, 60 and 30 m
  const warm=cfg.navNear!=='off';(warm?[300,60,30]:[300]).forEach((m,i)=>{const X=104+i*228,sampleNav={visible:true,maneuver:'RIGHT',color:cfg.navColor,textColor:cfg.navTextColor,distanceText:m+' m',arrowStyle:cfg.navArrowStyle,steps:cfg.navSteps!=='off',warm},ac=NAV.heated(D.NAV_COLORS[cfg.navColor]||'#37c6ff',warm?NAV.heatAt(m):0);
  if(cfg.navArrowStyle==='glow')require('./nav-glow').paint(vector(cv,X,342,0.86),sampleNav,ac,D.NAV_COLORS[cfg.navTextColor]||'#f4f7fb');
  else if(sampleNav.steps){const G=require('./nav-glow');G.steps(vector(cv,X,342,0.86),sampleNav.distanceText,G.rgb(D.NAV_COLORS[cfg.navColor]||'#37c6ff'),2,NAV.stepColors(sampleNav));NAV.draw(sampleNav,vector(cv,X+14*0.86,342,0.86*228/240));}
  else NAV.draw(sampleNav,vector(cv,X,342,0.86));});
  if(!warm)cv.text(tr('Sample road'),560,402,30,D.NAV_COLORS[cfg.navTextColor]||'#f4f7fb',{font:'bold',align:'center',literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // Parts placed by their own rectangle (navigation, turn signals) rather than measured on the face.
 rectKind(){if(this.arLayout()){const sel=this.selectedLayoutParts();return sel.length>0&&sel.every(p=>p.kind==='arnav');}return this.layoutTab()===3||this.layoutKind==='features'||this.layoutKind==='turn'||this.layoutKind==='door'||this.layoutKind==='headway'||this.layoutKind==='launch'||this.layoutKind==='msg';}
 layoutParts(){return this.layoutKind==='msg'?D.MSG_PARTS:this.layoutKind==='features'?FEATURE_PARTS:this.layoutKind==='launch'?D.LAUNCH_PARTS:this.layoutKind==='headway'?D.HEADWAY_PARTS:this.layoutKind==='door'?D.DOOR_PARTS:this.layoutKind==='turn'?D.TURN_PARTS.concat(D.BLIND_PARTS):this.layoutTab()===3?D.NAV_LAYOUT_PARTS:this.arLayout()?D.partsFor('hud',this.withMark(this.config())).concat(FEATURE_PARTS.filter(p=>p.kind==='arnav')):D.partsFor(this.display(),this.withMark(this.config()));}
 // (1.5.67, the user: "the AR layout's size screen has no button for the dong name") the AR layout's own page lists the arrow and the name too
 arLayout(){return !this.layoutKind&&this.layoutTab()!==3&&this.display()==='hud'&&this.config().hudDesign==='rl-arnav';}
 // Tell the renderer which part is being adjusted so hidden or unused parts are drawn while moving them.
 previewValue(){const p0=this.layoutParts()[this.layoutPart],p=p0&&this.layoutSelected&&this.layoutSelected.has(p0.key)?p0:null,mode=this.placeDisplay&&this.placeMode&&this.placeMode!=='off'?'~'+(this.open==='layout'&&this.arranging()?this.arrangeLook||'box':'')+this.placeMode:'';   // (1.6.84) box: the others as outlines (arrange-boxes.js); dim: faint
  // (1.3.109) the Position / size menu itself: no part, only the preview of every screen set (on) or every screen (all)
  if(this.open==='place')return mode?this.display()+':@'+Date.now()+mode:'';
  // (1.6.44) Route & standstill: the page chosen with the buttons shows, with a part selected or none
  const page=this.guideLayout()?'!'+(this.guidePage||'guide'):'';if(page)return 'cluster:'+(p?p.key:'Guide')+'@'+Date.now()+mode+page;
  // (1.6.84) nothing selected yet: what the show buttons ask for shows all the same
  // (1.6.86) several selected on HUD arrangement: all of them in the marker, a part of the navigation first (its sample route)
  const nav=q=>q.kind==='nav'&&q.key!=='CarAlert'?2:q.kind==='nav'?1:0,all=p&&this.open==='layout'&&this.arranging()?[p].concat(this.selectedLayoutParts().filter(q=>q.key!==p.key)).sort((a,b)=>nav(b)-nav(a)):[p],q=all[0];
  return p?(q.kind==='nav'||!q.kind&&this.layoutTab()===3?'nav':this.display())+':'+all.map(x=>x.kind==='msg'?'Msg':x.key).filter((k,i,a)=>a.indexOf(k)===i).join('+')+'@'+Date.now()+mode:mode?this.display()+':@'+Date.now()+mode:'';}
 // (1.6.44) the cluster's Route & standstill being placed: its page (route, shifts, standing, moving off) chosen here
 guideLayout(){return this.open==='layout'&&!this.layoutKind&&this.layoutTab()!==3&&this.display()==='cluster'&&this.config().clusterDesign==='rl-guide';}
 setGuidePage(page){this.guidePage=page;this.setPreview(true);this.changed();}
 // Refresh the marker only when the part changed or it is a minute old (it expires after two).
 previewRefresh(){const v=this.previewValue(),cur=String(this.settings.get('layoutPreview')||''),m=/^(.*)@(\d+)$/.exec(cur);return m&&v.indexOf(m[1]+'@')===0&&Date.now()-Number(m[2])<60000?{}:{layoutPreview:v};}
 setPreview(on){const v=on||this.open==='place'?this.previewValue():'';if(on||v||this.settings.get('layoutPreview'))this.settings.set('layoutPreview',v);}
 slotKey(i){return (this.layoutTab()===3?'nav':this.display())+'LayoutSlot'+i;}
 slot(i){try{const v=JSON.parse(this.settings.get(this.slotKey(i))||'null');return v&&v.values&&typeof v.values==='object'?v:null;}catch(e){return null;}}
 saveSlot(i){const values={};layoutKeys(this.layoutTab(),this.settings.schema).forEach(k=>{values[k]=this.settings.get(k);});this.settings.set(this.slotKey(i),JSON.stringify({version:1,values}));this.presetMessage=tr('Saved to slot')+' '+i;this.changed();}
 loadSlot(i){const slot=this.slot(i);if(!slot){this.presetMessage=tr('Slot is empty');this.changed();return;}const values={};layoutKeys(this.layoutTab(),this.settings.schema).forEach(k=>{const v=slot.values[k];if(v!==undefined&&typeof v===typeof defaultOf(this.settings.schema,k))values[k]=v;});Object.assign(values,this.previewRefresh());this.setValues(values);this.presetMessage=tr('Loaded slot')+' '+i;this.changed();}
 resetLayout(){if(!this.resetArmed){this.resetArmed=true;this.presetMessage=tr('Press again to reset to defaults');this.changed();return;}this.resetArmed=false;const values={};layoutKeys(this.layoutTab(),this.settings.schema).forEach(k=>{values[k]=defaultOf(this.settings.schema,k);});Object.assign(values,this.previewRefresh());this.setValues(values);this.presetMessage=tr('Reset to defaults');this.changed();}
 drawPresets(cv,cfg,targets){
  const local=[],name=t(this.layoutTab()===3?'NAV display setting':this.layoutTab()===2?'CLUSTER display setting':'HUD display setting');
  cv.text(tr('Save / load positions')+' · '+name,100,126,32,'#ef4050',{literal:true});
  this.button(cv,local,tr(this.resetArmed?'Press again to reset':'Reset to defaults'),84,150,1452,64,()=>this.resetLayout(),!!this.resetArmed,'preset-reset');
  for(let i=1;i<=SLOT_COUNT;i++){const x=84+(i-1)*490,saved=!!this.slot(i);
   cv.text(tr('Slot')+' '+i+' · '+tr(saved?'Saved':'Empty'),x+8,262,24,saved?'#b8c5d4':'#6f7c8c',{literal:true});
   this.button(cv,local,tr('Save')+' '+i,x,276,464,64,()=>{this.resetArmed=false;this.saveSlot(i);},false,'preset-save'+i);
   this.button(cv,local,tr('Load')+' '+i,x,352,464,64,()=>{this.resetArmed=false;this.loadSlot(i);},false,'preset-load'+i);
  }
  if(this.presetMessage)cv.text(this.presetMessage,84,470,24,'#ffad45',{literal:true});
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 selectLayoutPart(index,only){
  const parts=this.layoutParts(),p=parts[index];if(!p)return;
  // (1.4.10, the user's bug) a Redline layout's Whole layout and its elements are never selected together: Whole layout
  // is selected on opening, and a tapped element (Drive mode on the Animation layout) was added to it, so Size grew the
  // whole layout about its centre (the element seemed to move, not grow) and Move moved the element twice as far
  // (Whole layout: RpmGauge, uniform only on a Redline layout; the default design's RPM gauge is a part like the others)
  const isWhole=v=>v.key==='RpmGauge'&&v.uniform,whole=parts.some(v=>isWhole(v)&&this.layoutSelected.has(v.key));
  if(only||(isWhole(p)||whole)&&!this.layoutSelected.has(p.key))this.layoutSelected=new Set([p.key]);else if(this.layoutSelected.has(p.key))this.layoutSelected.delete(p.key);else{this.layoutSelected.add(p.key);
   // (1.6.84) all the readouts, or one of them: together they would move twice as far
   if(RL.active(this.config(),this.display())&&RL.members(this.config(),this.display()).length&&/^RlRead/.test(p.key))this.layoutSelected.forEach(k=>{if(k!==p.key&&(p.key==='RlRead'?/^RlRead[A-D]$/.test(k):k==='RlRead'))this.layoutSelected.delete(k);});}
  this.layoutPart=this.layoutSelected.has(p.key)?index:Math.max(0,parts.findIndex(v=>this.layoutSelected.has(v.key)));this.choice=index;const refresh=this.previewRefresh();if(refresh.layoutPreview!==undefined)this.settings.set('layoutPreview',refresh.layoutPreview);this.changed();
 }
 selectedLayoutParts(){return this.layoutParts().filter(p=>this.layoutSelected.has(p.key));}
 layoutPrefix(p){return this.rectKind()?p.prefix:this.display()+p.key;}
 // ---- Favourites (tab 5): register the whole setup, load it back, or look at it first.
 // Parsed once per stored text (the tab redraws twice a second; parsing and summarising five favourites each
 // frame cost ~5 ms).
 favorite(n){const raw=this.settings.get('favorite'+n)||'',c=(this.favCache||(this.favCache={}))[n];if(c&&c.raw===raw)return c.fav;
  let fav=null;try{const v=JSON.parse(raw||'null');fav=v&&v.values&&typeof v.values==='object'?v:null;}catch(e){fav=null;}
  this.favCache[n]={raw,fav};return fav;}
 favSay(n,text){this.favMessage={n,text,at:Date.now()};this.changed();}
 favAction(n,which){if(which===0)this.registerFavorite(n);else if(which===1)this.tryFavorite(n);else this.viewFavorite(n);}
 // (1.5.9, the user) Load sets the favourite at once (one press: 1.5.6's first press only showed it and leaving put the
 // settings back, so a favourite seemed not to load) and shows it on the HUD itself while the Favorites screen is open:
 // the layout preview (part Screen: what the drive mode shows, its own screen too; 'on': the HUD features switched on
 // with samples at their places), so it shows whatever the drive mode is set to.
 // (1.5.9) BC mode keeps each display's own screen aside while it shows its pages (bc-follow.js, bcCommon) and puts it
 // back as it leaves: {key: value} of what is kept, for the displays in BC mode now
 bcKept(){const all=BC.keptOf(this.settings);const out={};
  ['hud','cluster'].forEach(d=>{const v=all[d];if(v&&typeof v==='object')Object.assign(out,v);});return out;}
 // the settings a favourite changes; a display in BC mode: its screen also goes where BC mode keeps the display's own one
 // (it comes back as BC mode ends; the page shows meanwhile, as before)
 // (1.6.122, the user: "the HUD's look and the vehicle settings come; without the HUD's and the cluster's setting windows nothing gets
 // tangled") everything but those two windows (MF.STAY; the HUD's design is its look and comes). One registered before holds the
 // window too: left out, but the screen it had for the drive mode now is its look
 favChanges(fav){const v=this.favValues(fav),mode=this.hudMode(),e=mode&&MF.entryOf(v,'hud',D.groupOf(mode)),out={};if(e&&e.screen)Object.assign(v,D.screenValues(e.screen,'hud'));
  Object.keys(v).forEach(k=>{if(!MF.STAY.test(k))out[k]=v[k];});return this.changesTo(out);}
 // the drive mode the background app sees now, or null
 hudMode(){const s=this.liveState,o=s&&s.outputs&&s.outputs.hud;return o&&o.mode||null;}
 // the HUD's settings as it shows now: the common screen, the drive mode's own one, its favourite, or the BC page with its features
 // (the stock display: the common screen)
 favNowValues(){
  const cfg=this.config(),kept=this.bcKept(),mode=this.hudMode(),e=mode?D.modeEntry(cfg,'hud',mode):{out:'stock'},bc=e.out==='bc',v={};
  favKeys(this.settings.schema).forEach(k=>{v[k]=k in kept&&!(bc&&MF.mine('hud',k))?kept[k]:this.settings.get(k);});FAV_LINKS.forEach(k=>{v[k]=linkOf(this.settings.get(k));});
  const n=MF.numberOf(e.out),fav=n&&this.favorite(n);
  if(fav){const f=this.favValues(fav),s=MF.entryOf(f,'hud',D.groupOf(mode)).screen;if(s)Object.assign(f,D.screenValues(s,'hud'));Object.keys(f).forEach(k=>{if(MF.mine('hud',k)||FAV_LINKS.includes(k))v[k]=f[k];});}
  else if(bc){const own=BF.now(k=>this.settings.get(k));if(own)Object.assign(v,BF.unpack(own,this.featKeys(),k=>defaultOf(this.settings.schema,k)));}
  else if(e.out==='redline'&&!e.screen&&e.over)Object.assign(v,this.modeOwn().lay(v,e.over));
  else if(e.out==='redline'&&e.screen){const own=BF.featuresOf(e.screen);if(own)Object.assign(v,BF.unpack(own,this.featKeys(),k=>defaultOf(this.settings.schema,k)));Object.assign(v,D.screenValues(e.screen,'hud'));}
  return v;}
 // a favourite as stored, without the HUD's setting window; the cluster only for a drive mode of the cluster set to it
 // (never loaded). In a drive mode it always shows its look: the stock display has its own button there
 favText(v,at){const schema=this.settings.schema,values={};
  favKeys(schema).forEach(k=>{if((!MF.STAY.test(k)||/^(cluster\w+|(sport|all)ClusterOutput)$/.test(k))&&v[k]!==undefined&&v[k]!==defaultOf(schema,k))values[k]=v[k];});
  FAV_LINKS.forEach(k=>{values[k]=linkOf(v[k]);});
  if(values.clusterModeSetup)values.clusterModeSetup=MF.withoutFavs(values.clusterModeSetup,'cluster',Object.assign({},this.config(),v),q=>this.settings.get(q),schema);
  const all={};D.MODE_GROUPS.forEach(g=>{all[g]={out:'redline'};});values.hudModeSetup=JSON.stringify(all);
  return JSON.stringify({version:2,savedAt:at,values});}
 // said as one is loaded: the drive mode now shows something else than the common screen it went into
 favSaid(){const mode=this.hudMode(),e=mode&&D.modeEntry(this.config(),'hud',mode);return e&&(e.out!=='redline'||e.screen||e.over)?'Loaded into the common screen':'Loaded';}
 changesTo(target){const changes={};Object.keys(target).forEach(k=>{if(target[k]!==undefined&&this.settings.get(k)!==target[k])changes[k]=target[k];});
  const all=BC.keptOf(this.settings);let moved=false;
  ['hud','cluster'].forEach(d=>{const v=all[d];if(!v||typeof v!=='object')return;Object.keys(v).forEach(k=>{if(target[k]!==undefined&&v[k]!==target[k]){v[k]=target[k];moved=true;}});});
  if(moved)changes.bcCommon=JSON.stringify(all);return changes;}
 tryFavorite(n){
  const fav=this.favorite(n);this.favArmed=null;if(!fav){this.favSay(n,tr('Favorite is empty'));return false;}
  const changes=this.favChanges(fav),now=Date.now();changes.layoutPreview='hud:Design@'+now+'~on';this.setValues(changes);this.favTry={n,at:now};this.lastFavLoad=now;
  if(this.bcFollow)try{this.bcFollow.show();}catch(e){}
  this.favSay(n,tr(Object.keys(changes).length>1?this.favSaid():'Already in use'));return true;
 }
 // the preview ends (the favourite stays loaded)
 endFavTry(){const t=this.favTry;if(!t)return;this.favTry=null;if(this.settings.get('layoutPreview'))this.setValues({layoutPreview:''});}
 // Register keeps only values that differ from the defaults (a favourite is a few hundred bytes, not ~10 KB).
 // Over an existing favourite the first press arms, the second within 4 s overwrites.
 registerFavorite(n){
  const now=Date.now();
  if(this.favorite(n)&&!(this.favArmed&&this.favArmed.n===n&&now-this.favArmed.at<FAV_ARM)){this.favArmed={n,at:now};this.favSay(n,tr('Press Register again to overwrite'));return false;}
  this.favArmed=null;this.settings.set('favorite'+n,this.favText(this.favNowValues(),now));this.favSay(n,tr('Registered'));return true;
 }
 // Load sets every key of the favourite (defaults for those it does not list) in one write, only the keys
 // that differ; nothing when already in use; at most once per FAV_GAP, so presses cannot pile up redraws.
 // (1.5.14) a favourite saved before: its vehicle alerts size, the old one three times (display-config alertSize)
 favValues(fav){const schema=this.settings.schema,out={};favKeys(schema).forEach(k=>{const v=k==='hudCarAlertSize'&&fav.values[k]===undefined?D.alertSize(fav.values):fav.values[k];const d=defaultOf(schema,k);out[k]=v!==undefined&&(d===undefined||typeof v===typeof d)?v:d;});
  FAV_LINKS.forEach(k=>{if(fav.values[k]==='on'||fav.values[k]==='off')out[k]=fav.values[k];});return out;}
 loadFavorite(n){
  const fav=this.favorite(n),now=Date.now();this.favArmed=null;
  if(!fav){this.favSay(n,tr('Favorite is empty'));return false;}
  if(this.lastFavLoad&&now>=this.lastFavLoad&&now-this.lastFavLoad<FAV_GAP){this.favSay(n,tr('Wait a moment, then press again'));return false;}
  const changes=this.favChanges(fav);
  if(this.settings.get('layoutPreview'))changes.layoutPreview='';
  if(!Object.keys(changes).length){this.favSay(n,tr('Already in use'));return false;}
  this.lastFavLoad=now;this.setValues(changes);
  // BC mode (1.3.47): the page in step keeps its own cluster screen; the favourite's cluster design gives way to it
  // (the page count itself, bcIndex, is never in a favourite)
  if(this.bcFollow)try{this.bcFollow.show();}catch(e){}
  this.favSay(n,tr(this.favSaid()));return true;
 }
 // (1.4.55, the user) All settings: default, below the favourites: the first press arms, the second within FAV_ARM sets
 // every key a favourite holds to its default (the favourites themselves, layout slots and 0-100 records are kept); the
 // Korean edition then leaves the cluster stock, as on a fresh install (migrate.js).
 resetAll(now){
  now=typeof now==='number'?now:Date.now();this.favArmed=null;if(this.favTry)this.endFavTry(false);
  if(!(this.resetAllArmed&&now-this.resetAllArmed<FAV_ARM)){this.resetAllArmed=now;this.favSay(0,tr('Press again within 4 s to reset all settings'));return false;}
  this.resetAllArmed=null;const target=this.favValues({values:{}}),changes={};FAV_LINKS.forEach(k=>{target[k]=DEFAULTS[k];});
  /* (1.5.59) both editions */Object.assign(target,{sportClusterOutput:'stock',allClusterOutput:'stock',clusterModeSetup:'',driveLock:'on',hudAnimation:'off',clusterMenu:'off'});
  // (the user) the saved favourites are never touched, nor the layout slots or the per-driver switch
  Object.keys(target).forEach(k=>{if(/^favorite\d|LayoutSlot\d|^driverProfiles$/.test(k))return;if(target[k]!==undefined&&this.settings.get(k)!==target[k])changes[k]=target[k];});
  // (1.6.96) the places each layout keeps too, and nothing kept aside: reset in BC mode, the old screen came back as it ended
  ['hudRlLayouts','clusterRlLayouts'].forEach(k=>{if(!BC.isAt(this.settings,k,'{}'))changes[k]='{}';});if(this.settings.get('bcCommon'))changes.bcCommon='';
  if(this.settings.get('layoutPreview'))changes.layoutPreview='';
  if(Object.keys(changes).length)this.setValues(changes);this.lastFavLoad=now;
  if(this.bcFollow)try{this.bcFollow.show();}catch(e){}
  this.favSay(0,tr('All settings are back to default'));return true;
 }
 viewFavorite(n){this.favArmed=null;if(!this.favorite(n)){this.favSay(n,tr('Favorite is empty'));return;}this.open='favView';this.favIndex=n;this.choice=0;this.changed();}
 // A read-only page over the favourite's values, so the same labels and formats as the tabs are used.
 favPage(fav){const values=this.favValues(fav),schema=this.settings.schema;return new SettingsPage({schema,get:k=>values[k]!==undefined?values[k]:this.settings.get(k),set:()=>{},setMany:()=>{}},null,'');}
 favSummary(fav){if(fav.summary&&fav.summaryLang===tr('Favorite'))return fav.summary;fav.summaryLang=tr('Favorite');return (fav.summary=this.favSummaryOf(fav));}
 favSummaryOf(fav){const p=this.favPage(fav),c=p.config(),name=d=>RL.active(c,d)?tr(RL.NAMES[RL.style(c,d)]):t(c[d+'AlertStyle']==='circle'?'Circle beside gear':'Top alert bar');
  p.tab=1;return 'HUD '+name('hud')+' · '+p.value({key:'aux'},c);}
 favWhen(fav){const d=new Date(fav.savedAt||0),z=v=>(v<10?'0':'')+v;return isFinite(d)?z(d.getMonth()+1)+'/'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes()):'';}
 // ---- (1.6.98, the user) the HUD screens kept on the phone (phone-screens.js): taken over whole, for a BC page or for a drive
 // mode ((1.7.20, the user) no longer straight into a favourite: taken over, then registered); only while the phone app and the car are connected
 phoneList(){const p=this.liveState&&this.liveState.phoneScreens;return p&&p.on?p:{on:false,list:[]};}
 phoneButton(cv,targets,x,y,w,h,target,id,max){this.button(cv,targets,tr('From phone'),x,y,w,h,()=>this.phoneOpen(target),false,id,max);}
 phoneOpen(target){this.phoneGet={target,open:this.open,choice:this.choice};this.screenArmed=null;delete this.phoneWas;this.phoneUndo=null;this.phoneSaid=null;this.open='phoneGet';this.choice=0;
  if(this.phoneList().on)this.phoneGet.view='list';else if(this.qrScreen())this.phoneGet.view='got';else{this.qrOpen();this.phoneGet.auto=true;}this.changed();}
 // the try-out on the HUD ends, what was taken stays
 phoneEnd(){const g=this.phoneGet;if(!g)return;this.phoneGet=null;if(this.settings.get('screenPageUntil'))this.settings.set('screenPageUntil',0);this.phoneUndo=null;this.phoneSaid=null;if(g.shown&&this.settings.get('layoutPreview'))this.settings.set('layoutPreview','');if(this.open==='phoneGet'&&g.open!=='place')this.open=g.open;else if(this.open==='phoneGet'){this.open=null;this.placeDisplay=null;}}
 phoneClose(){const g=this.phoneGet;this.phoneEnd();this.open=g?g.open:null;if(this.open==='place')this.placeDisplay='hud';this.choice=g?g.choice:0;this.changed();}
 phoneTarget(){const g=this.phoneGet&&this.phoneGet.target;if(!g)return '';if(g.kind==='mode')return tr(MODE_LABELS[g.group]);
  if(g.kind==='bc')return tr('BC mode')+' · '+tr((BC.PAGES[g.hmi].find(p=>p[0]===g.page)||['',''])[1]);return tr('All modes common');}
 phoneKeys(){return this._phoneKeys||(this._phoneKeys=PS.keys(this.settings.schema,DEFAULTS));}
 // the settings a saved screen changes for a target, or null
 phoneChanges(screen,g){
  const schema=this.settings.schema,small=D.isSmallHud(),v=PS.fitted(screen,small),same=screen.small===small;
  // (1.7.4) a drive mode's own screen with its features too, as a BC page's (1.6.99)
  // (1.7.9) its name, and what was there before the first one taken over (settings-deco.js beforeTaken)
  const taken=(o,was)=>({from:screen.name||tr('Received screen'),was:o&&o.from&&o.was?o.was:was});
  const own=()=>Object.assign(PS.screenOf(v),{features:this.featPack(k=>v[k],same,this.featKeys().filter(k=>v[k]===undefined&&!(PS.isPlace(k)&&!same)))});
  if(g.kind==='bc'){const all=BC.parse(this.settings.get('bcHudPages'),{}),now=BC.pagesOf(this.settings.get('bcHudPages'),g.hmi,'hud')[g.page];all[g.hmi]=all[g.hmi]||{};all[g.hmi][g.page]=Object.assign({kind:'redline'},own(),taken(now.kind==='common'?null:now,now));return {bcHudPages:JSON.stringify(all)};}
  if(g.kind==='mode'){const all=D.modeSetupCopy(this.config(),'hud'),e=all[g.group];all[g.group]=Object.assign({out:'redline',screen:own()},taken(e,Object.assign({out:e.out},e.screen?{screen:e.screen}:null,e.over?{over:e.over}:null)));return {hudModeSetup:D.modeSetupText(all)};}
  // made on the other HUD: this HUD's own places of that layout, as with a layout chosen here
  const over=(at)=>same?v:Object.assign(this.designSwitch(v.hudDesign,'hud',at),v);
  const kept=this.bcKept();return this.changesTo(over(k=>k in kept?kept[k]:BC.valueOf(this.settings,k)));
 }
 phoneTake(id){
  const p=this.phoneList(),G=this.phoneGet,qr=id==='qr',s=qr?this.qrScreen():p.list.find(x=>x.id===id);if(!G||qr&&(!s||s.error))return false;
  if(!qr&&!p.on||!s){this.phoneSaid={text:tr('The phone is not connected now'),bad:true,at:Date.now()};this.changed();return false;}
  const g=G.target,changes=this.phoneChanges(s,g),was={},now=Date.now();Object.keys(changes).concat(g.kind==='bc'?this.modeEditKeys('hud'):[]).forEach(k=>{const x=/RlLayouts$|^arrangeWas$/.test(k)?this.settings.get(k)||'{}':/^favorite|^bc|ModeSetup$/.test(k)?this.settings.get(k)||'':BC.valueOf(this.settings,k);was[k]=x!==undefined?x:defaultOf(this.settings.schema,k);});
  if(!this.phoneUndo)this.phoneUndo=was;else Object.keys(was).forEach(k=>{if(!(k in this.phoneUndo))this.phoneUndo[k]=was[k];});   // back to before the first one taken here
  if(g.kind==='hud'){changes.layoutPreview='hud:Screen@'+now+'~on';G.shown=now;}
  const before=g.kind==='hud'?this.screenNow():null;if(before&&!('phoneWas' in this))this.phoneWas=this.screenWas();
  this.setValues(changes);if(before){this.arrangeUndo=null;this.screenTaken(before,s.name);}if(this.bcFollow)try{this.bcFollow.show(g.kind==='bc'?'hud':undefined);}catch(e){}
  G.taken=qr?s.at:null;this.phoneSaid={text:s.name+' · '+tr('Taken over')+(s.small!==D.isSmallHud()?' · '+tr('made for the other HUD size: places and sizes left out'):''),at:now};this.changed();return true;
 }
 phoneBack(){const u=this.phoneUndo;if(!u)return;this.phoneUndo=null;if(this.phoneGet)this.phoneGet.taken=null;const v={};Object.keys(u).forEach(k=>{if(u[k]!==undefined&&this.settings.get(k)!==u[k])v[k]=u[k];});this.setValues(v);if(this.bcFollow)try{this.bcFollow.show();}catch(e){}
  if('phoneWas' in this){const w=this.phoneWas;delete this.phoneWas;this.screenKeep(w);}   // what an earlier visit kept is there again
  this.phoneSaid={text:tr('Back as before'),at:Date.now()};this.changed();}
 // (1.6.112, the user: screens shared between drivers, from a mock-up) the HUD's own screen before one from the phone was taken
 // over, kept after that screen is left: {was, got, name, at, driver} in the app's data folder (screen-undo.json).
 // In BC mode: the common screen, not the page's.
 screenNow(){const kept=this.bcKept(),out={};this.phoneKeys().forEach(k=>{const x=k in kept?kept[k]:BC.valueOf(this.settings,k);out[k]=x!==undefined?x:PS.TEXTS.includes(k)?'{}':defaultOf(this.settings.schema,k);});return out;}
 screenDriver(){if(this.settings.get('driverProfiles')!=='on')return 0;const s=typeof this.driverStatus==='function'?this.driverStatus():null;return s&&s.state==='ready'&&s.driver||0;}
 screenKeep(o){this._screenWas=o||null;if(!this.dataDir)return;try{if(o)ST.write(this.dataDir,SCREEN_UNDO,o);else ST.remove(this.dataDir,SCREEN_UNDO);}catch(e){}}
 screenWas(){if(this._screenWas===undefined){let o=null;try{o=this.dataDir?JSON.parse(ST.read(this.dataDir,SCREEN_UNDO)||'null'):null;}catch(e){}this._screenWas=o&&o.was&&o.got&&typeof o.was==='object'&&typeof o.got==='object'?o:null;}
  const o=this._screenWas;return o&&(o.driver||0)===this.screenDriver()?o:null;}
 // (1.7.88) the common screen taken over: {name, mod: changed since}, or null. A setting it did not know then says nothing
 commonFrom(){const o=this.screenWas();if(!o)return null;const now=this.screenNow();return {name:String(o.name||''),mod:Object.keys(o.got).some(k=>k in now&&!PS.ACC.includes(k)&&now[k]!==o.got[k])};}
 // before: screenNow() ahead of the change. A second screen over an untouched first one: still back to the driver's own one
 screenTaken(before,name){const old=this.screenWas(),got=this.screenNow(),keys=Object.keys(got),was=old&&keys.every(k=>before[k]===old.got[k])?old.was:before;
  this.screenKeep(keys.some(k=>was[k]!==got[k])?{was,got,name,at:Date.now(),driver:this.screenDriver()}:null);}
 screenBack(){const o=this.screenWas(),now=Date.now();if(!o)return;if(!(this.screenArmed&&now-this.screenArmed<FAV_ARM)){this.screenArmed=now;this.changed();return;}
  this.screenArmed=null;const to={};this.phoneKeys().forEach(k=>{const x=o.was[k];if(x!==undefined&&!PS.ACC.includes(k)&&typeof x===(PS.TEXTS.includes(k)?'string':typeof defaultOf(this.settings.schema,k)))to[k]=x;});
  this.arrangeUndo=null;this.setValues(this.changesTo(to));this.screenKeep(null);if(this.bcFollow)try{this.bcFollow.show();}catch(e){}this.changed();}
 // (1.7.8, the user, from a mock-up) a shared screen without the phone app, iPhones too: the QR of the helper's /screen page
 // (screen-in.js), which leaves the code in the app's data folder; read (share-code.js), shown, and only then taken over.
 // It stays there until another one comes, so it can go to several places. {at, name, small, savedAt, values, left} or {at, error}
 qrScreen(){if(!this.dataDir)return null;const at=ST.stamp(this.dataDir,SCREEN_IN);if(!at)return null;if(this._qrScreen&&this._qrScreen.at===at)return this._qrScreen;
  const schema=this.settings.schema,base=k=>PS.TEXTS.includes(k)?'{}':defaultOf(schema,k),keys=this.phoneKeys(),choices=PS.choicesOf(schema);
  const got=require('./share-code')({all:keys,defaultOf:base,check:v=>PS.checkValues(v,keys,base,choices),known:d=>d==='own'||!!RL.NAMES[String(d).replace(/^rl-/,'')],app:this.version}).decode(ST.read(this.dataDir,SCREEN_IN));
  return this._qrScreen=got.error?{at,error:got.error}:{at,name:tr('Received screen'),small:got.small,savedAt:parseFloat(at)||0,values:got.values,left:got.left};}
 qrPage(on){this.settings.set('screenPageUntil',on?Date.now()+30*60000:0);}
 qrOpen(){const g=this.phoneGet,s=this.qrScreen();g.view='code';g.was=s?s.at:null;this.shareIndex=0;this.choice=0;this.phoneSaid=null;this.qrPage(true);this.changed();}
 qrView(view){this.phoneGet.view=view;this.phoneGet.auto=false;this.choice=0;this.changed();}
 drawPhoneGet(cv,cfg,targets){
  const G=this.phoneGet;if(G&&G.view==='code'){const s=this.qrScreen();if(s&&s.at!==G.was){G.view='got';G.auto=false;this.choice=0;}else if(G.auto&&this.phoneList().on){G.view='list';G.auto=false;this.choice=0;this.qrPage(false);}}   // it has come; the phone app connected meanwhile
  if(G&&G.shown&&Date.now()-G.shown>60000){G.shown=Date.now();if(this.settings.get('layoutPreview'))this.settings.set('layoutPreview','hud:Screen@'+G.shown+'~on');}
  if(G&&G.view==='code')this.drawQrCode(cv,cfg,targets);else if(G&&G.view==='got'&&this.qrScreen())this.drawQrGot(cv,cfg,targets);else this.drawPhoneList(cv,cfg,targets);
 }
 drawQrCode(cv,cfg,targets){
  const local=[],lit={literal:true};cv.text(tr('From phone')+' · '+this.phoneTarget(),100,126,32,'#ef4050',lit);
  ['1. Save the shared picture on the phone (cafe, KakaoTalk)','2. Connect the phone to the car\'s Wi-Fi (hotspot)','3. Scan the QR with the phone\'s camera and choose the picture'].forEach((t,i)=>cv.text(tr(t),100,190+i*46,25,'#f3f5f7',lit));
  cv.text(tr('iPhones too: no app and no internet needed.'),100,332,21,'#c1cddd',lit);
  cv.text(tr('With the HUD Message app open and connected, its saved screens show here.'),100,362,21,'#c1cddd',lit);
  const left=Math.max(0,(cfg.screenPageUntil||0)-Date.now()),why=left?this.pageQr(cv,local,'screen','screen',true,'0.15.32'):tr('Page closed: open it again');
  cv.text(why||tr('Page open')+' · '+Math.ceil(left/60000)+' '+tr('min left'),100,414,21,why?'#ffad45':'#5ee08f',lit);
  this.button(cv,local,tr(left?'Close the page':'Open the page'),84,448,300,64,()=>{this.qrPage(!left);this.changed();},false,'screen-page',24);
  if(this.phoneUndo)this.button(cv,local,tr('Undo'),984,448,210,64,()=>this.phoneBack(),false,'phone-undo');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 // the picture of a screen as this HUD would show it: a sketch of the layout and what stays on (first-setup.js)
 screenConfig(s){const same=s.small===D.isSmallHud(),v=PS.fitted(s,D.isSmallHud());return this.helperCfg(Object.assign({hudRpmGaugeHidden:false},same?null:this.designSwitch(v.hudDesign,'hud',this.helperOwn()),v));}
 drawScreenPicture(cv,s,cfg,x,y,w,h){const V=D.HUD_VIEW,k=Math.min(w/V.w,h/V.h),px=x+(w-V.w*k)/2,py=y+(h-V.h*k)/2,key=['screen',w,h,require('./strings').language(),V.w,V.x,JSON.stringify(FS.places(cfg)),cfg.musicLook].join('|');
  cv.fillRect(x-2,y-2,w+4,h+4,'#3a4350');cv.fillRect(x,y,w,h,'#000000');
  cached(cv,key,px,py,V.w*k+1,V.h*k+1,(c,ox,oy)=>{const base=(dx,dy,z)=>vector(c,ox+(dx-V.x)*k,oy+(dy-V.y)*k,k*(z||1)),o=base(0,0);o.at=base;if(!RL.active(cfg,'hud')){const f=placement(cfg,'hud',HUD),fw=Math.min(f.w,V.w),at=(v,lo,room)=>Math.max(lo,Math.min(v,lo+room));this.preview(c,cfg,ox+(at(f.x,V.x,V.w-fw)-V.x)*k,oy+(at(f.y,V.y,V.h-fw*HUD.H/HUD.W)-V.y)*k,fw*k,'hud');}FS.sketch(o,cfg,true);});}
 screenFacts(s,cfg){const st=RL.style(cfg,'hud'),a=D.auxConfig(cfg.hudAuxConfig),on=[];require('./arrange-boxes').FEATURE_PARTS.forEach(p=>{if(p.kind==='arnav'||/(Left|Right)$/.test(p.key)||!require('./arrange-boxes').partOn(cfg,p))return;const n=tr(p.kind==='nav'&&p.key==='Text'?'Navigation text':p.label).replace(/ 전체$/,'');if(on.indexOf(n)<0)on.push(n);});
  return [[tr('Look'),tr(st&&RL.NAMES[st]?RL.NAMES[st]:JAM[cfg.hudAlertStyle==='circle'?'jam-circle':'jam-bar'])+' · '+tr(s.small?'Small HUD':'Large HUD')],[tr('Extra values'),a.mode==='off'||!a.items.length?tr('None'):a.items.map(m=>tr(D.LABELS[m])).join(' · ')],[tr('Features on'),on.join(' · ')||tr('None')]];}
 drawQrGot(cv,cfg,targets){
  const local=[],lit={literal:true},G=this.phoneGet,s=this.qrScreen(),said=this.phoneSaid,X=800,fit=(t,room,z,least)=>{while(z>least&&cv.textWidth(t,z,lit)>room)z--;return z;};
  cv.text(tr('From phone')+' · '+this.phoneTarget(),100,126,32,'#ef4050',lit);
  if(s.error){cv.text(tr('This screen cannot be read'),100,200,28,'#ffad45',lit);cv.text(tr(s.error==='design'?'It was made with a newer version: update the app in the Store and send it again.':'Save the shared picture again and send it once more. The HUD stays as it is.'),100,246,22,'#c1cddd',lit);}
  else{
   const pic=this.screenConfig(s);this.drawScreenPicture(cv,s,pic,84,150,650,348);cv.text(s.name,X,180,28,'#5ee08f',{literal:true,font:'bold'});
   let y=222;this.screenFacts(s,pic).forEach(([a,b])=>{cv.text(a,X,y,22,'#91a1b6',lit);const lines=[''];b.split(' · ').forEach(w=>{const t=lines[lines.length-1]?lines[lines.length-1]+' · '+w:w;if(cv.textWidth(t,21,lit)>600&&lines[lines.length-1])lines.push(w);else lines[lines.length-1]=t;});
    if(lines.length>2){lines.length=2;lines[1]+=' …';}lines.forEach((l,i)=>cv.text(l,930,y+i*27,fit(l,606,21,14),'#f3f5f7',lit));y+=lines.length*27+9;});
   const note=[s.small!==D.isSmallHud()?tr('made for the other HUD size: places and sizes left out'):'',s.left?tr('Not known to this version, left out')+': '+s.left:''].filter(Boolean).join(' · ');
   if(G.taken===s.at){const t=said?said.text:'';cv.text(t,X,378,fit(t,736,24,14),'#7be08a',lit);}
   else{const k=G.target.kind,to=this.phoneTarget();if(note)cv.text(note,X,344,fit(note,736,18,13),'#ffad45',lit);
    this.button(cv,local,k==='hud'?tr('Change to this screen'):require('./strings').language()==='ko'?to+'에 넣기':'Put into '+to,X,362,736,68,()=>{this.phoneTake('qr');this.choice=0;},true,'screen-take',30);}
  }
  if(this.phoneUndo)this.button(cv,local,tr('Undo'),X,448,190,64,()=>{this.phoneBack();this.choice=0;},false,'phone-undo',28);
  this.button(cv,local,tr('Another picture (QR)'),1000,448,194,64,()=>this.qrOpen(),false,'screen-again',24);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawPhoneList(cv,cfg,targets){
  const local=[],p=this.phoneList(),G=this.phoneGet,small=D.isSmallHud(),x=this.liveState&&this.liveState.navShare,z=v=>(v<10?'0':'')+v;
  cv.text(tr('From phone')+' · '+this.phoneTarget(),100,126,32,'#ef4050',{literal:true});
  if(!p.on||!p.list.length){
   const old=x&&x.state==='connected'&&x.msg&&x.msg.on&&x.msg.screens===undefined;
   (p.on?[['No screen is saved on the phone yet','#ffad45',26],['HUD Message app: make one in its Decorate tab and save it','#b8c5d4',22]]
    :[[old?'The lead-car helper 0.15.15 is needed (update the app in the Store)':'Works only while the phone app and the car are connected','#ffad45',26],
     [cfg.hudMsg==='on'?'1. Connect the phone to the car\'s Wi-Fi':'1. Switch on Phone link in Basic: Car settings','#b8c5d4',22],['2. Open the HUD Message app: its Decorate tab says when it is connected','#b8c5d4',22]]).forEach(([t,c,size],i)=>cv.text(tr(t),100,200+i*44,size,c,{literal:true}));}
  // (1.7.25, the user: eight) up to six in three columns, more in four with a smaller picture
  const four=p.list.length>6,cols=four?4:3,step=four?366:488,w=four?354:476,pic=four?136:180,tx=four?160:210,room=w-tx-(four?10:16);
  const line=(t,X,y,size,c)=>{while(size>13&&cv.textWidth(t,size,{literal:true})>room)size--;cv.text(t,X,y,size,c,{literal:true});};
  p.list.slice(0,PS.MOST).forEach((s,i)=>{
   const X=84+(i%cols)*step,y=146+Math.floor(i/cols)*146,h=138,v=s.values;this.button(cv,local,'',X,y,w,h,()=>this.phoneTake(s.id),false,'phone-'+i);
   const st=RL.style(v,'hud'),d=new Date(s.savedAt),key='phone|'+(four?'4|':'')+require('./strings').language()+'|'+v.hudDesign+'|'+v.hudAlertStyle+'|'+v.hudAuxConfig+(v.hudRlOldHidden===false?'|old':'');
   if(st&&st!=='own'&&RL.NAMES[st]){const k=Math.min(pic/RL.IW,(h-28)/RL.heightOf(st)),c=Object.assign({},previewBase(),{hudDesign:v.hudDesign,hudAuxConfig:v.hudAuxConfig,hudRlOldHidden:v.hudRlOldHidden}),state={config:c,rpm:4300,gear:'D4',shift:false,flash:false,mode:'SPORT',torqueNm:250,powerPS:160,aux:{speedNow:62,boost:0.8,oil:96,coolant:92,gearbox:81,outside:18,clock:'23:00',gLat:0.3,gLong:-0.25,gforce:0.39}};
    cached(cv,key,X+12,y+14,RL.IW*k+2,RL.heightOf(st)*k+2,(q,px,py)=>RL.paint(q,state,k,px,py,0,'hud'));}
   else{const pc=Object.assign({},previewBase(),{hudDesign:'own',hudAlertStyle:v.hudAlertStyle,hudRlOldHidden:v.hudRlOldHidden}),pw=Math.min(pic,(h-28)*HUD.W/HUD.H);cached(cv,key,X+12,y+14,pw,HUD.H*pw/HUD.W+2,(q,px,py)=>this.preview(q,pc,px,py,pw,'hud'));}
   line(s.name,X+tx,y+(four?34:40),four?24:26,'#f3f5f7');
   const name=st&&RL.NAMES[st]?RL.NAMES[st]:JAM[v.hudAlertStyle==='circle'?'jam-circle':'jam-bar'];line(tr(name),X+tx,y+(four?60:72),four?17:19,'#b8c5d4');
   const when=isFinite(d)&&s.savedAt?z(d.getMonth()+1)+'/'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes()):'',size=tr(s.small?'Small HUD':'Large HUD'),tone=s.small!==small?'#ffad45':'#8d97a4';
   if(four){if(when)line(when,X+tx,y+83,16,'#8d97a4');line(size,X+tx,y+105,16,tone);}else line((when?when+' · ':'')+size,X+tx,y+100,17,tone);
   if(s.small!==small)line(tr('without places and sizes'),X+tx,y+(four?126:124),15,'#ffad45');
  });
  const said=this.phoneSaid,k=G&&G.target.kind,help=k==='hud'?'The layout, the features and their places become the screen you press.':k==='bc'?'This page shows it as made, features too. The other pages keep the common features.':'This drive mode shows it as made, features too. The other modes stay as they are.';
  {const text=said?said.text:tr(help);let size=20;while(size>14&&cv.textWidth(text,size,{literal:true})>(this.phoneUndo?640:860))size--;if(p.on&&p.list.length||said)cv.text(text,100,488,size,said?said.bad?'#ff4a3a':'#7be08a':'#8d97a4',{literal:true});}
  this.button(cv,local,tr('By QR'),this.phoneUndo?760:984,448,210,64,()=>{if(this.qrScreen())this.qrView('got');else this.qrOpen();},false,'phone-qr',28);
  if(this.phoneUndo)this.button(cv,local,tr('Undo'),984,448,210,64,()=>this.phoneBack(),false,'phone-undo');
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }
 drawFavorites(cv,targets){
  const h=72;let y=90;
  for(let n=1;n<=FAV_COUNT;n++){
   const fav=this.favorite(n),row=n-1,on=Math.floor(this.focus/FAV_COLS)===row;
   if(typeof cv.card==='function'&&typeof cv.strokeRoundRect==='function'){cv.card(70,y+2,1476,h-4,10,on?[[0,'#3a1820'],[1,'#1c1013']]:[[0,'#262a31'],[1,'#191c21']]);cv.strokeRoundRect(70.5,y+2.5,1475,h-5,10,on?1.5:1,on?'#d23445':'#3d434c');if(on)cv.fillRect(74,y+10,4,h-20,'#f32b40');}
   else if(on){cv.gradientRect(78,y,1460,h-2,[[0,'#30131a'],[1,'#090b0e']]);cv.fillRect(78,y+10,4,h-22,'#f32b40');}
   const trying=!!(this.favTry&&this.favTry.n===n);
   cv.text(tr('Favorite')+' '+n,100,y+30,28,'#f3f5f7',{literal:true});
   let sub=trying?tr('Loaded · shown on the HUD while this screen is open'):fav?this.favSummary(fav)+'  ·  '+this.favWhen(fav):tr('Empty');let size=21;while(size>16&&cv.textWidth(sub,size)>780)size--;
   cv.text(sub,100,y+59,size,trying?'#ffad45':fav?'#b8c5d4':'#6f7c8c',{literal:true});
   const m=this.favMessage;if(m&&m.n===n&&Date.now()-m.at<4000)cv.text(m.text,890,y+30,22,'#ffad45',{align:'right',literal:true});
   [['Register',0],['Load',1],['Check settings',2]].forEach(([label,k])=>{const x=908+k*210;this.button(cv,targets,tr(label),x,y+10,202,h-20,()=>{this.focus=row*FAV_COLS+k;this.favAction(n,k);},!!(k===0&&this.favArmed&&this.favArmed.n===n||k===1&&trying),'fav-'+(row*FAV_COLS+k),24);});
   if(typeof cv.card!=='function')cv.line(84,y+h-1,1536,y+h-1,0.6,'#292d34');y+=h;
  }
  // the try-out's preview marker kept fresh (it lasts two minutes)
  if(this.favTry&&Date.now()-this.favTry.at>60000){this.favTry.at=Date.now();this.settings.set('layoutPreview','hud:Design@'+this.favTry.at+'~on');}
  const m=this.favMessage,armed=!!(this.resetAllArmed&&Date.now()-this.resetAllArmed<FAV_ARM),said=m&&m.n===0&&Date.now()-m.at<4000;
  // (1.6.43, the user) the settings to a phone and back beside it
  [tr('Export settings'),tr('Import settings'),said?m.text:tr('All settings: default')].forEach((label,i)=>this.button(cv,targets,label,84+i*488,y+8,476,52,()=>{this.focus=FAV_COUNT*FAV_COLS+i;this.favBottom(i);},i===2&&armed,'fav-'+(FAV_COUNT*FAV_COLS+i)));
 }
 drawDriveLock(cv,targets){
  const rows=[['No operation while driving','While the car moves (5 km/h and up) the settings screen takes no input.'],
   ['Animation layout','Off: no Animation layout on the HUD or the cluster (moving pictures in the driver\'s view).'],
   ['Cluster settings menu','On: the cluster display settings tab and the CLUSTER button work.'],
   ['RPM gauge frames','A second while the rpm moves; higher is smoother but uses more CPU.'],
   ['RPM gauge steps','Drawn again each time the rpm moves this much; smaller is smoother but uses more CPU.']];
  // (1.6.2, 1.6.3) five rows: each panel lower than before (72 high, 78 apart; was 104 and 112)
  const panel=(y)=>{if(typeof cv.card==='function'&&typeof cv.strokeRoundRect==='function'){cv.card(70,y+2,1476,72,14,[[0,'#262a31'],[1,'#191c21']]);cv.strokeRoundRect(70.5,y+2.5,1475,71,14,1,'#3d434c');}};
  rows.forEach(([name,note],row)=>{const y=82+row*78;
   // (1.5.2, the user's picture) each switch on its own raised panel
   panel(y);cv.text(tr(name),100,y+32,25,'#f3f5f7',{literal:true});cv.text(tr(note),100,y+60,17,'#8d9aab',{literal:true});
   if(row<3){const on=this.hiddenOn(row);[['On',true],['Off',false]].forEach(([label,v],k)=>this.button(cv,targets,tr(label),940+k*300,y+13,280,50,()=>{this.setHidden(row,v);},on===v,'lock-'+(row*2+k)));return;}
   const i=row-3,now=this.choiceOf(i);D[HIDDEN_CHOICES[i][1]].forEach((v,k)=>this.button(cv,targets,String(v),940+k*150,y+13,130,50,()=>{this.setChoice(i,v);},now===v,'lock-'+(6+i*4+k)));});
  const d=this.liveState&&this.liveState.driving,kmh=d&&typeof d.kmh==='number'?Math.round(d.kmh)+' km/h':tr('unknown');
  cv.text(tr('Vehicle speed now')+': '+kmh+(this.moving()?'  ·  '+tr('moving'):'')+'   ·   '+tr('Shown after three presses on Basic settings within 2 s, until the app restarts.'),100,492,19,'#6f7c8c',{literal:true});
 }
 drawLockBar(cv){
  const fresh=this.lockSaid&&Date.now()-this.lockSaid<3000;
  cv.fillRect(0,462,W,58,fresh?'#7a1622':'#3a0d14');
  cv.text(tr('Settings cannot be changed while driving. Stop the car first.'),W/2,500,26,'#f3f5f7',{align:'center',literal:true});
 }
 drawFavoriteView(cv,targets){
  const fav=this.favorite(this.favIndex);if(!fav){this.open=null;this.drawFavorites(cv,targets);return;}
  const p=this.favPage(fav),c=p.config();p.tab=1;
  cv.text(tr('Favorite')+' '+this.favIndex+' · '+tr('Check settings'),84,128,32,'#ef4050',{literal:true});
  cv.text(tr('Registered at')+' '+this.favWhen(fav),1536,128,22,'#8d97a4',{align:'right',literal:true});
  const item=k=>SUBMENU_ITEMS[k]?SUBMENU_ITEMS[k]:k==='shiftGoal'?SHIFT_ITEM:k==='clusterYieldAcc'?ACC_ITEM:k==='hudHideWaze'?WAZE_ITEM:k==='hudCarCams'?CAMS_ITEM:['aux','design','links'].includes(k)?{key:k}:this.settings.schema.find(s=>s.key===k);
  const label=k=>tr(/^sport/.test(k)?'Sport mode RPM display':/^all/.test(k)?'All modes RPM display':ROW_LABELS[k]||{aux:'Auxiliary information',design:'Layout',links:'Calls / messages'}[k]||(item(k)||{}).label||k);
  const links=()=>{const v=this.favValues(fav);if(!FAV_LINKS.some(k=>v[k]))return tr('As set now');return LINKS.filter(l=>FAV_LINKS.includes(l[0])&&v[l[0]]==='on').map(l=>tr(l[1])).join(' · ')||tr('Off');};
  const value=(k,d)=>{if(k==='links')return links();if(k==='design')return RL.active(c,d)?tr(RL.NAMES[RL.style(c,d)]):tr('Default design')+' · '+t(c[d+'AlertStyle']==='circle'?'Circle beside gear':'Top alert bar');
   try{return String(p.value(item(k),c));}catch(e){return '-';}};
  // (1.6.122) what it loads: not the cluster and the drive modes
  const cols=[['Basic settings',0,['engineProfile','powerUnit','torqueUnit','shiftGoal']],['HUD',1,['design','aux','hudLamps','links']],['NAV display setting',3,['navDisplayMode','navColor']]];
  const cw=478,gap=10,top=146,bottom=440;
  cols.forEach(([title,tab,keys],i)=>{
   const x=84+i*(cw+gap),d=tab===2?'cluster':'hud';p.tab=tab;cv.roundRect(x,top,cw,bottom-top,10,[18,22,28,215]);cv.text(tab===1?title:t(title),x+16,top+32,24,'#f3f5f7',{font:'bold'});
   let y=top+66;
   keys.forEach(k=>{if(!item(k))return;const v=value(k,d),l=label(k);
    // label and value on one line when they fit; otherwise the label above and the value below (two lines at ' · ' / ' / ')
    if(cv.textWidth(l,17)+cv.textWidth(v,20)+28<=cw-32){cv.text(l,x+16,y,17,'#8d97a4',{literal:true});cv.text(v,x+cw-16,y,20,'#f3f5f7',{align:'right',literal:true});y+=34;return;}
    cv.text(l,x+16,y,17,'#8d97a4',{literal:true});y+=25;
    let size=20;const fit=s=>cv.textWidth(s,size)<=cw-32;
    if(fit(v)){cv.text(v,x+16,y,size,'#f3f5f7',{literal:true});y+=34;return;}
    const mid=Math.floor(v.length*0.6),cut=Math.max(v.lastIndexOf(' · ',mid),v.lastIndexOf(' / ',mid));
    const a=cut>0?v.slice(0,cut):v,b=cut>0?v.slice(cut+3):'';while(size>15&&!(fit(a)&&fit(b)))size--;
    cv.text(a,x+16,y,size,'#f3f5f7',{literal:true});if(b){y+=size+5;cv.text(b,x+16,y,size,'#f3f5f7',{literal:true});}y+=34;});
  });
  this.button(cv,targets,tr('Load'),84,454,360,54,()=>{this.choice=0;this.loadFavorite(this.favIndex);},false,'favview-0');
  this.button(cv,targets,t('Back'),460,454,240,54,()=>this.back(),false,'favview-1');
  const m=this.favMessage;if(m&&m.n===this.favIndex&&Date.now()-m.at<4000)cv.text(m.text,720,488,22,'#ffad45',{literal:true});
  else cv.text(tr("The HUD's look and the vehicle settings are loaded. Drive modes, BC mode and the cluster stay as set."),720,488,19,'#91a1b6',{literal:true});
 }
 setValues(values){
  if(typeof this.settings.setMany==='function')this.settings.setMany(values);
  else Object.keys(values).forEach(key=>{if(this.settings.get(key)!==values[key])this.settings.set(key,values[key]);});
 }
 toggleHidden(){
  const parts=this.selectedLayoutParts(),cfg=this.config(),suffix='Hidden';
  if(!parts.length)return;
  const show=parts.length&&parts.every(p=>cfg[this.layoutPrefix(p)+suffix]);
  const values=this.previewRefresh();parts.forEach(p=>{values[this.layoutPrefix(p)+suffix]=!show;});this.setValues(values);this.changed();
 }
 // Each design keeps its own Whole layout / element positions and sizes: switching saves the current
 // design's values under it (in <display>RlLayouts, outside app.json) and brings back the new design's,
 // or its defaults the first time. Returns the values to set.
 // (1.5.19, the user: the app closed, take features out to fix it) a press on a layout selects it, as before 1.5.2: no
 // try-out on the HUD / cluster any more (it set the layout and the layout preview at each press)
 pickLayout(index){this.choose(index);}
 // the controller's select on an open list
 press(){this.choose(this.choice);}
 designSwitch(next,display,at){
  const d=display||this.display(),get=at||(k=>this.settings.get(k)),cur=(at?at(d+'Design'):this.config()[d+'Design'])||'own',values={[d+'Design']:next};if(cur===next)return values;
  const keys=['RpmGauge'].concat(D.RL_PARTS).reduce((a,p)=>a.concat(['OffsetX','OffsetY','WidthScale','HeightScale','Hidden'].map(x=>d+p+x)),[]).filter(k=>k!==d+'RlMarkHidden');   // (1.6.89) the M mark's switch is the display's: it stays as it is
  let saved={};try{saved=JSON.parse(get(d+'RlLayouts')||'{}')||{};}catch(e){saved={};}
  const now={};keys.forEach(k=>{const v=get(k);if(v!==undefined&&v!==defaultOf(this.settings.schema,k))now[k]=v;});if(Object.keys(now).length)saved[cur]=now;else delete saved[cur];
  // Only values changed from the defaults are kept, so the saved list stays small however many designs are tried.
  Object.keys(saved).forEach(n=>{const o=saved[n]||{};Object.keys(o).forEach(k=>{if(o[k]===defaultOf(this.settings.schema,k))delete o[k];});if(!Object.keys(o).length)delete saved[n];});
  const back=saved[next]||{};keys.forEach(k=>{values[k]=back[k]!==undefined?back[k]:defaultOf(this.settings.schema,k);});
  values[d+'RlLayouts']=JSON.stringify(saved);return values;
 }
 // (1.4.13, the user) Size or Move pressed and nothing changed: why, in red at the bottom of the screen (4 s)
 adjust(param,delta){
  const parts=this.selectedLayoutParts();if(!parts.length)return this.adjustRaw(param,delta);
  if(param>=2&&parts.some(p=>p.fixed)){this.layoutNote={text:'The turn zoom map has two sizes: choose one in its settings (NAV display setting)',at:Date.now()};this.changed();return;}   // (1.7.46, the user: moved, not resized)
  const keys=[];parts.forEach(p=>{const pre=this.layoutPrefix(p);['OffsetX','OffsetY','WidthScale','HeightScale'].forEach(x=>keys.push(pre+x));if(p.scale)keys.push(p.scale);const st=this.stretchOf(p);if(st)keys.push(st+'ScaleX',st+'ScaleY');});
  const snap=()=>JSON.stringify(keys.map(k=>this.settings.get(k)));const before=snap();this.adjustWhy=null;
  this.adjustRaw(param,delta);
  if(snap()!==before){this.layoutNote=null;return;}
  const size=param>=2,why=this.adjustWhy||(size?(delta>0?'max':'min'):'edge');
  const text={max:this.sizeHi()===400?'Not larger: 400 % is the largest (width and height at most 30 % apart)':'Not larger: 200 % is the largest (width and height at most 30 % apart)',min:'Not smaller: 50 % is the smallest (width and height at most 30 % apart)',
   leave:'Not larger: it would go outside the HUD',edge:size?'Not larger: it is at the edge of the screen. Move it inwards first':'Not moved: it is at the edge of the screen',
   full:'Not larger: this layout is already as large as the screen allows',stretch:'Width / height: 70-145 %, at most 30 % apart'}[why];
  this.layoutNote={text,at:Date.now()};this.changed();
 }
 // (1.4.15) a HUD feature's width / height stretch: the turn arrows (both and each side) share hudTurn, the blind spot
 // signs hudTurnBlind; the others their own prefix (D.STRETCH)
 stretchOf(p){const x=p&&p.prefix||'';if(/^hudTurnBlind/.test(x))return 'hudTurnBlind';if(/^hudTurn/.test(x))return 'hudTurn';return D.STRETCH.includes(x)?x:null;}
 sizeHi(){return D.sizeMax(this.display());}
 adjustRaw(param,delta){
  this.layoutParam=param;const cfg=this.config(),nav=this.rectKind(),parts=this.selectedLayoutParts();if(!parts.length)return;
  // Several parts (or All) resize as one picture: every part by the same factor, about the group's
  // centre, so their sizes and the gaps between them keep their proportions.
  // (1.3.109, the user) one Size for everything: a single part too keeps its shape (width and height by the same factor)
  // (1.3.109, the user) Size works on what is ticked beside it: All (the default, the shape kept), Width or Height (the default
  // design's parts only; the others are drawn to their shape)
  const axis=!nav&&!parts.some(p=>p.uniform)?this.sizeAxis||'both':'both';
  // (1.4.15) a HUD feature's Width / Height: its own stretch (70-145 %, the two at most 30 % apart), round its middle
  if(nav&&param>=2&&this.sizeAxis&&this.sizeAxis!=='both'){const pre=[...new Set(parts.map(p=>this.stretchOf(p)).filter(Boolean))];if(pre.length){
   const ax=this.sizeAxis==='w'?'ScaleX':'ScaleY',ot=ax==='ScaleX'?'ScaleY':'ScaleX',changes=this.previewRefresh();let blocked=false;
   pre.forEach(k=>{const v=cfg[k+ax]||100,o=cfg[k+ot]||100,n=v+5*delta,lo=Math.max(D.STRETCH_LO,Math.ceil(o/RATIO/5)*5),hi=Math.min(D.STRETCH_HI,Math.floor(o*RATIO/5)*5);
    if(n<lo||n>hi)blocked=true;else changes[k+ax]=n;});
   if(blocked){this.adjustWhy='stretch';return;}
   if(delta>0&&this.wouldLeave(cfg,parts,changes)){this.adjustWhy='leave';return;}
   this.setValues(changes);this.changed();return;}}
  if(param>=2&&axis!=='both')param=axis==='w'?2:3;
  else if(!nav&&!parts.some(p=>p.uniform)&&param>=2){this.groupScale(cfg,parts,delta);return;}
  if(!nav&&(parts.length>1||parts.some(p=>p.uniform))&&param>=2&&axis==='both'){
   const values=parts.map(p=>{const prefix=this.layoutPrefix(p),w=cfg[prefix+'WidthScale'],h=cfg[prefix+'HeightScale'];return {prefix,w,h,lo:Math.max(Math.min(0,SIZE_LO-w),Math.min(0,SIZE_LO-h),Math.min(0,Math.ceil((Math.max(w-RATIO*h,h-RATIO*w)/(RATIO-1)-1e-7)/5)*5)),hi:Math.min(Math.max(0,this.sizeHi()-w),Math.max(0,this.sizeHi()-h))};});
   const step=Math.max(...values.map(v=>v.lo),Math.min(delta*5,...values.map(v=>v.hi)));if(!step)return;
   const changes=this.previewRefresh();values.forEach(v=>{changes[v.prefix+'WidthScale']=v.w+step;changes[v.prefix+'HeightScale']=v.h+step;});
   if(step>0&&this.wouldLeave(cfg,parts,changes)){this.adjustWhy='leave';return;}if(step>0&&this.rlDrifts(cfg,parts,changes)){this.adjustWhy='edge';return;}
   if(this.rlUnchanged(cfg,parts,changes)){this.adjustWhy='full';return;}this.setValues(changes);this.changed();return;
  }
  const edits=parts.map(p=>{
   const prefix=this.layoutPrefix(p),key=param<2?prefix+(param?'OffsetY':'OffsetX'):nav?p.scale:prefix+(param===2?'WidthScale':'HeightScale');
   let lo=param<2?-1000:SIZE_LO,hi=param<2?1000:this.sizeHi();
   // (1.3.109) 50-150 % (1.4.13: 50-200 %): a size already outside it (set before) moves only back towards it
   if(param>=2){lo=Math.min(lo,cfg[key]);hi=Math.max(hi,cfg[key]);}
   // width and height differ by 30 % at most
   if(!nav&&param>=2){const other=cfg[prefix+(param===2?'HeightScale':'WidthScale')],v=cfg[key];lo=Math.max(lo,Math.min(v,Math.ceil(other/RATIO/5)*5));hi=Math.min(hi,Math.max(v,Math.floor(other*RATIO/5)*5));}
   return {key,value:cfg[key],lo,hi};
  });
  const step=Math.max(...edits.map(e=>e.lo-e.value),Math.min(delta*(param<2?10:5),...edits.map(e=>e.hi-e.value)));
  const changes=this.previewRefresh();edits.forEach(e=>{changes[e.key]=e.value+step;});
  // A Redline layout element held at the edge of the HUD does not keep counting offsets it cannot show,
  // so the way back (and every other direction) answers on the first press.
  // Pressing back from a stored overshoot skips the steps that would not move it.
  // (1.3.107) the same for the HUD lamps (navigation, vehicle alerts, turn signals, door, headway, 0-100), which stop at the HUD's edge
  const lamp=param<2&&nav&&step&&parts.every(p=>this.lampRect(cfg,p));
  if(param<2&&(lamp||!nav&&RL.active(cfg,this.display()))&&step){
   const at=v=>{const c=Object.assign({},cfg);edits.forEach(e=>{c[e.key]=Math.max(e.lo,Math.min(e.hi,e.value+v));});return JSON.stringify(parts.map(p=>lamp?this.lampRect(c,p):this.rlRect(c,p)));},now=at(0);
   let v=step,n=0;while(at(v)===now&&n<200&&edits.some(e=>e.value+v>e.lo&&e.value+v<e.hi)){v+=step;n++;}
   if(at(v)===now)return;edits.forEach(e=>{changes[e.key]=Math.max(e.lo,Math.min(e.hi,e.value+v));});
  }
  // (1.5.67, the user: "the text's size does not change") a HUD feature at the HUD's edge grows inwards: it is moved in
  // as far as it would stick out, instead of the press refused
  if(param>=2&&step>0&&nav&&parts.length===1&&this.wouldLeave(cfg,parts,changes)){const pre=this.layoutPrefix(parts[0]),ox=pre+'OffsetX',oy=pre+'OffsetY',x0=cfg[ox]||0,y0=cfg[oy]||0;
   let fit=null;for(let d=2;d<=400&&!fit;d+=2)for(const [dx,dy] of [[-d,0],[d,0],[0,-d],[0,d],[-d,-d],[d,-d],[-d,d],[d,d]]){const c=Object.assign({},changes);c[ox]=x0+dx;c[oy]=y0+dy;if(!this.wouldLeave(cfg,parts,c)){fit=c;break;}}
   if(fit)Object.assign(changes,fit);}
  if(param>=2&&step>0&&this.wouldLeave(cfg,parts,changes)){this.adjustWhy='leave';return;}if(param>=2&&step>0&&this.rlDrifts(cfg,parts,changes)){this.adjustWhy='edge';return;}
  if(param>=2&&this.rlUnchanged(cfg,parts,changes)){this.adjustWhy='full';return;}
  this.setValues(changes);this.changed();
 }
 // (1.4.13, the user's bug: a part grown in Position / size moved left or right) a Redline layout or one of its elements
 // grows about its centre; one that would only grow by being pushed aside (held at the screen's edge) stops growing
 rlDrifts(cfg,parts,changes){if(this.rectKind()||!RL.active(cfg,this.display())||parts.length!==1)return false;const after=Object.assign({},cfg,changes),p=parts[0];
  const a=this.rlRect(cfg,p),b=this.rlRect(after,p);if(!a||!b)return false;return Math.abs((b.x+b.w/2)-(a.x+a.w/2))>2||Math.abs((b.y+b.h/2)-(a.y+a.h/2))>2;}
 // A Redline layout already as large as the HUD allows (or held at its edge) does not store a size it cannot show.
 rlUnchanged(cfg,parts,changes){if(this.rectKind()||!RL.active(cfg,this.display()))return false;if(this.display()==='hud'&&cfg.hudDesign==='rl-arnav')return false;   // (1.5.66, the user) the AR layout draws no face of its own: its size scales the arrow
 const after=Object.assign({},cfg,changes);return JSON.stringify(parts.map(p=>this.rlRect(cfg,p)))===JSON.stringify(parts.map(p=>this.rlRect(after,p)));}
 partBase(cfg,p){
  const display=this.display();
  if(RL.active(cfg,display)){const e=RL.parts(cfg,display).find(v=>v.key===p.key);return e?RL.bounds({config:cfg,rpm:0,gear:'--',aux:{}},e.id,display):null;}
  const {Canvas}=require('./kit/canvas');let box=null;const noop=()=>{},text=new Canvas(1,1),painter=display==='hud'?HUD:CLUSTER;
  const cv={clear:noop,text:noop,line:noop,polyline:noop,quad:noop,arc:noop,fillRect:noop,roundRect:noop,blit:noop,gradientRect:noop,textWidth:(v,z,o)=>text.textWidth(v,z,o),part:(c,d,n,b)=>{if(d!==display||n!==p.key||!b)return;box=box?{x:Math.min(box.x,b.x),y:Math.min(box.y,b.y),w:Math.max(box.x+box.w,b.x+b.w)-Math.min(box.x,b.x),h:Math.max(box.y+box.h,b.y+b.h)-Math.min(box.y,b.y)}:Object.assign({},b);}};
  try{painter.draw({config:Object.assign({},cfg,{[display+p.key+'Hidden']:false}),rpm:0,gear:this.liveState&&this.liveState.gear||'--',aux:{}},cv);}catch(e){}
  return box;
 }
 groupScale(cfg,parts,delta){
  const items=parts.map(p=>{const prefix=this.layoutPrefix(p),b=this.partBase(cfg,p),w=cfg[prefix+'WidthScale']||100,h=cfg[prefix+'HeightScale']||100,ox=cfg[prefix+'OffsetX']||0,oy=cfg[prefix+'OffsetY']||0;
   return b&&{prefix,w,h,ox,oy,cx:b.x+b.w/2+ox,cy:b.y+b.h/2+oy};}).filter(Boolean);
  if(!items.length)return;
  const lead=items[0],x0=Math.min(...items.map(i=>i.cx)),x1=Math.max(...items.map(i=>i.cx)),y0=Math.min(...items.map(i=>i.cy)),y1=Math.max(...items.map(i=>i.cy)),C={x:(x0+x1)/2,y:(y0+y1)/2};
  const lo=Math.max(...items.map(i=>Math.min(1,SIZE_LO/Math.min(i.w,i.h)))),hi=Math.min(...items.map(i=>Math.max(1,this.sizeHi()/Math.max(i.w,i.h))));
  const f=Math.max(lo,Math.min(hi,(lead.w+5*delta)/lead.w));if(Math.abs(f-1)<1e-6)return;
  const changes=this.previewRefresh(),fit=(v,n)=>Math.max(Math.min(SIZE_LO,v),Math.min(Math.max(this.sizeHi(),v),n));
  items.forEach(i=>{changes[i.prefix+'WidthScale']=fit(i.w,Math.round(i.w*f));changes[i.prefix+'HeightScale']=fit(i.h,Math.round(i.h*f));
   // (an offset only when it moves: one part alone grows in place)
   const nx=Math.max(-1000,Math.min(1000,Math.round(i.ox+(i.cx-C.x)*(f-1)))),ny=Math.max(-1000,Math.min(1000,Math.round(i.oy+(i.cy-C.y)*(f-1))));if(nx!==i.ox)changes[i.prefix+'OffsetX']=nx;if(ny!==i.oy)changes[i.prefix+'OffsetY']=ny;});
  if(f>1&&this.wouldLeave(cfg,parts,changes)){this.adjustWhy='leave';return;}if(f>1&&this.rlDrifts(cfg,parts,changes)){this.adjustWhy='edge';return;}
  this.setValues(changes);this.changed();
 }
 selectAllParts(){const cfg=this.config(),parts=this.layoutParts().filter(p=>!p.uniform&&!(this.isSwitch(p)&&!this.arrangeOn(cfg,p,null))),all=parts.every(p=>this.layoutSelected.has(p.key));
  this.layoutSelected=new Set(all?[parts[0].key]:parts.map(p=>p.key));this.layoutPart=Math.max(0,this.layoutParts().findIndex(p=>this.layoutSelected.has(p.key)));
  const refresh=this.previewRefresh();if(refresh.layoutPreview!==undefined)this.settings.set('layoutPreview',refresh.layoutPreview);this.changed();}
 // A HUD lamp part's place (null for anything else)
 lampRect(cfg,p){return rectOf(cfg,p&&p.kind||this.layoutKind||(this.layoutTab()===3?'nav':null),p&&p.key);}
 // (1.3.109) HUD / Cluster position / size: the preview (off, every screen set, every screen), then the layout and
 // (HUD) its features. The preview lasts while this screen or one of its Position / size screens is open, and ends
 // with the settings screen (preview-presence.js) or Back to Basic.
 drawPlace(cv,cfg,targets){
  const hud=this.placeDisplay!=='cluster',d=this.display();this.keepPreview();
  cv.text(tr(hud?'HUD position / size':'Cluster position / size'),100,126,32,'#ef4050',{literal:true});
  // (1.6.84) the HUD's previews are the arrange screen's own buttons
  if(!hud){cv.text(tr('Preview'),100,182,24,'#b8c5d4',{literal:true});
  [['off','Off'],['on','Preview screens set'],['all','Preview all screens']].forEach(([m,label],i)=>this.button(cv,targets,tr(label),300+[0,266,662][i],148,[250,380,380][i],56,()=>{this.placeMode=m;this.setPreview(false);this.changed();},(this.placeMode||'off')===m,'place-'+m));
  cv.text(tr('Shows the cluster layout; ends when the settings screen closes.'),100,236,19,'#8d97a4',{literal:true});}
  // (1.6.84, the user, from a mock-up) the HUD's layout and features in one screen
  const top=hud?160:262,rows=hud?[['HUD arrangement',tr('The layout and the features in one screen'),'place-layout',()=>{const id=this.shownOwn();if(id){this.selectTab(1);this.homeAct(id);this.decoStep('place');return;}this.placeMode='off';this.openPlace(null);}]]:[['Cluster layout',designName(cfg,d),'place-layout',()=>this.openPlace(null)]];
  rows.forEach(([label,value,id,act],i)=>{const y=top+i*76;this.button(cv,targets,'',84,y,1100,64,act,false,id);cv.text(tr(label),108,y+43,28,'#f3f5f7',{literal:true});cv.text(value,1160,y+42,21,'#b8c5d4',{align:'right',literal:true});});
  // (1.6.79, the user) headway, traffic light, weather and vehicle alerts larger and apart, with one press; every car
  if(hud){const y=top+rows.length*76,undo=!!this.arrangeUndo;this.button(cv,targets,'',84,y,1100,64,()=>this.arrangeParts(),undo,'place-arrange');
   cv.text(tr(undo?'Undo the arrangement':'Suggested arrangement'),108,y+43,28,'#f3f5f7',{literal:true});cv.text(tr(undo?'Back to the places and sizes before':'Without overlaps, as large as fits'),1160,y+42,21,'#b8c5d4',{align:'right',literal:true});
   if(undo){const over=this.arrangeOverlaps(cfg),rpm=require('./small-hud').rpmOnHud(cfg);cv.text(over.length?tr('Still overlapping')+': '+over.map(tr).join(' · '):tr(!rpm?'Arranged. Nothing overlaps.':SP.onStock(cfg)?'Nothing overlaps, but the car\'s own speed may be covered.':'Arranged. Only a vehicle alert may cover the car\'s own speed for a moment.'),100,y+100,19,over.length||rpm?'#ffad45':'#7be08a',{literal:true});}}
  // (1.6.98, the user) a screen kept on the phone, taken over whole
  if(hud)this.phoneButton(cv,targets,1210,160,326,64,{kind:'hud'},'place-phone');
  // (1.6.112) back to the screen before the one taken over, pressed twice
  {const o=hud?this.screenWas():null;if(o){const armed=!!this.screenArmed&&Date.now()-this.screenArmed<FAV_ARM,d=new Date(o.at),z=v=>(v<10?'0':'')+v,lit={align:'center',literal:true};
   this.button(cv,targets,tr(armed?'Press again':'Back to before'),1210,236,326,64,()=>this.screenBack(),armed,'place-before',30);
   const text=z(d.getMonth()+1)+'/'+z(d.getDate())+' '+z(d.getHours())+':'+z(d.getMinutes())+' '+tr('Taken over')+' · '+o.name;let size=17;while(size>12&&cv.textWidth(text,size,{literal:true})>326)size--;cv.text(text,1373,322,size,'#8d97a4',lit);}}
  // (the user) said here already, before the arrange screen is opened
  const own=hud?this.shownOwn():null,fav=hud&&!own?this.favNow():0;
  if(own||fav){const line=(text,y,size,color)=>{while(size>16&&cv.textWidth(text,size,{literal:true})>1420)size--;cv.text(text,100,y,size,color,{literal:true});};
   if(own){line(tr('HUD arrangement changes the screen on the HUD now: {x}').replace('{x}',this.ownName(own)),360,25,'#ffad45');line(tr('The suggested arrangement and From phone change the screen all modes share.'),396,21,'#b8c5d4');}
   else{line(tr('This drive mode shows favorite {n}: what is set here does not show in it').replace('{n}',fav),360,25,'#ffad45');line(tr('To change the favorite: load it, set it, then register it again.'),396,21,'#b8c5d4');}}
  else if(BC.bcOf(k=>cfg[k],d)){const note=(text,y,size,color)=>cv.text(tr(text),100,y,size,color,{literal:true});
   if(hud){note('With BC mode',360,25,'#ffad45');note('Features (weather, turn signals, headway and so on): a page saved in BC mode screens has its own, the others have these.',396,21,'#b8c5d4');note('Layout: change it in HUD display setting, BC mode screens. It is kept for each BC page.',430,21,'#b8c5d4');}
   else{note(this.bcNote(d),382,25,'#ffad45');note('It is kept for each BC page.',418,21,'#b8c5d4');}}
  this.backButton(cv,targets);
 }
 // (1.7.4) the HUD's drive mode now has its own screen with its features: what is set in the menus does not show in it
 modeOwnNow(d){const mode=d==='hud'?this.hudMode():null;return !!mode&&!!(BF.modeOwn(this.config(),mode)||BF.modeOver(this.config(),mode));}
 // (1.7.22, the user: "moved and resized it changes in the arrange screen, the real place does not") the screen the HUD shows now when it is not
 // the common one, as its button in HUD display setting ('mode-comfort', 'page-trip'), or null: HUD arrangement sets that one up
 shownOwn(){const mode=this.hudMode();if(!mode)return null;const cfg=this.config(),e=D.modeEntry(cfg,'hud',mode);
  if(e.out==='redline')return e.screen||this.modeOwnNow('hud')?'mode-'+e.group:null;
  return e.out==='bc'&&this.bcFollow&&this.bcFollow.nowOn('hud')&&BF.now(k=>this.settings.get(k))?'page-'+this.bcFollow.current():null;}
 // the favourite the HUD's drive mode now is set to, or 0
 favNow(){const mode=this.hudMode();return mode?MF.numberOf(D.modeEntry(this.config(),'hud',mode).out):0;}
 ownName(id){return this.decoName(id.indexOf('page-')?{kind:'mode',group:id.slice(5)}:{kind:'bc',hmi:cfgHmi(this.config()),page:id.slice(5)});}
 // where a display that follows the BC pages has its layouts placed
 bcNote(d){return this.modeOwnNow(d)?'This drive mode has things of its own: change them in HUD display setting, that mode':d==='hud'&&this.bcFollow&&this.bcFollow.nowOn('hud')&&BF.now(k=>this.settings.get(k))?'The BC page shown now has its own features: change them in BC mode screens':'BC mode: place the layout in HUD display setting, BC mode screens';}
 arrangeParts(){const cfg=this.config();if(this.arrangeUndo){const v=this.arrangeUndo;this.arrangeUndo=null;this.setValues(v);this.changed();return;}
  const v=SP.all(cfg),old={};Object.keys(v).forEach(k=>{const x=this.settings.get(k);old[k]=x===undefined?D.defaults[k]:x;});this.arrangeUndo=old;this.setValues(v);
  if((this.placeMode||'off')==='off'){this.placeMode='on';this.setPreview(false);}this.changed();}
 // the parts switched on that lie on one of the four (the alerts hide what is under them, so they are left out)
 arrangeOverlaps(cfg){const S=require('./small-hud'),mine=['headway','light','weather'].filter(k=>S.PARTS[k].on(cfg)).map(k=>S.PARTS[k].rect(cfg)),names=[];
  FEATURE_PARTS.filter(p=>['turn','lanes','nav','music','pdc'].includes(p.kind)&&p.key!=='CarAlert'&&this.featureOn(cfg,p)&&!cfg[p.prefix+'Hidden']).forEach(p=>{const kind=this.layoutKind;let r=this.lampRect(cfg,p);this.layoutKind=kind;r=Array.isArray(r)?r:r?[r]:[];
   const label=p.kind==='nav'?'Navigation':p.kind==='turn'?'Turn signals':p.label;if(r.some(a=>mine.some(b=>D.overlaps(a,b)))&&!names.includes(label))names.push(label);});
  // (1.6.100) every feature that stays on, on another one, on the layout or on the navigation
  SP.overlapping(cfg).forEach(l=>{const label=SP.PARTS.some(o=>o.pair&&o.part.label===l)?'Turn signals':l;if(!names.includes(label))names.push(label);});return names;}
 /** Open a Position / size screen the way Basic → HUD / Cluster position / size does: 'hud' / 'cluster' (the layout) or
  *  'features' (HUD features), optionally with one part selected. (Tests and the BC page's last step.) */
 openLayout(where,part){where=where||(this.tab===2?'cluster':this.tab===3?'features':'hud');this.open='place';this.placeDisplay=where==='cluster'?'cluster':'hud';this.placeMode=this.placeMode||'off';this.openPlace(where==='features'?'features':null);
  if(part){const l=this.layoutParts(),c=this.config(),i=part==='Msg'?Math.max(l.findIndex(p=>p.kind==='msg'&&partOn(c,p)),l.findIndex(p=>p.kind==='msg')):l.findIndex(p=>p.key===part);   // Msg: the one place of KakaoTalk, texts and calls
   if(i>=0)this.selectLayoutPart(i,true);}}
 // (1.6.16, the user) Done in a Position / size screen: out of it and of the Position / size menu, back to the menu list
 placeDone(){this.arrangeUndo=null;PLACE_RETURNS.forEach(k=>{this[k]=false;});
  if(this.gridOn){this.gridOn=false;this.settings.set('layoutPreview','');}
  this.open=null;this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.choice=0;this.setPreview(false);this.changed();}
 openPlace(kind){this.sizeAxis='both';this.layoutKind=kind;this.open='layout';this.layoutPart=0;this.layoutParam=0;this.choice=0;this.layoutSelected=new Set();this.setPreview(true);this.changed();}
 // the preview marker kept fresh while a Position / size screen is open (it expires two minutes after it was set)
 keepPreview(){const cur=String(this.settings.get('layoutPreview')||''),m=/@(\d+)/.exec(cur);if(m&&Date.now()-Number(m[1])>60000)this.settings.set('layoutPreview',this.previewValue());}
 // whether a HUD feature is switched on (its part shown dimmed in HUD features when it is not)
 featureOn(cfg,p){return featureOn(cfg,p);}
 // (1.3.109, the user) a larger size that would take a selected part (or the selected parts together) past the HUD's
 // edge (the cluster's for the cluster) is not taken: the part stays as it is. Measured where the part would be, not
 // where it is pulled back to.
 rawRects(cfg,p){
  if(this.rectKind()){const k=p.kind||this.layoutKind,r=D.unclamped(()=>{const a=this.lampRect(cfg,p);return (Array.isArray(a)?a:a?[a]:[]);});return {rects:r,area:D.HUD_VIEW};}
  const display=this.display();if(!RL.active(cfg,display)||p.key==='RpmGauge')return null;
  const face=display==='hud'?placement(cfg,'hud',HUD):{x:0,y:0,w:CLUSTER.W,h:CLUSTER.H},at=RL.partAt(cfg,RL.rect(cfg,face,display),display,face,p.key);
  return at?{rects:[at.raw],area:RL.room(face,display)||face}:null;
 }
 // (how far past the edge, summed: a part already a little past it after a move is held at the edge; it may not get further)
 wouldLeave(cfg,parts,changes){const c=Object.assign({},cfg,changes),over=(r)=>!r?0:r.rects.reduce((n,q)=>n+(q?Math.max(0,r.area.x-q.x)+Math.max(0,r.area.y-q.y)+Math.max(0,q.x+q.w-r.area.x-r.area.w)+Math.max(0,q.y+q.h-r.area.y-r.area.h):0),0);
  return parts.some(p=>over(this.rawRects(c,p))>over(this.rawRects(cfg,p))+0.5);}
 // (1.6.84, a cafe comment the user passed on: "arrange the layout and the features together") the HUD's Position / size
 // screen: the layout's parts and the features in one. Each keeps its own rules (layoutKind null / 'features'): choosing a
 // part of the other group changes over to it. A BC page's or a drive mode's last step (the user): the same
 // buttons; the features there are that page's or mode's own (1.7.4).
 arranging(){return this.placeDisplay==='hud'&&(!this.layoutKind||this.layoutKind==='features');}
 // the buttons: every layout part and every feature (the user: those off grey, only those on can be moved)
 arrangeChips(cfg){const face=D.partsFor('hud',this.withMark(cfg)).map((p,i)=>({p,i,kind:null,id:'partL'+i})),
  all=FEATURE_PARTS.map((p,i)=>({p,i,kind:'features',id:'part'+i})),ar=c=>c.p.kind==='arnav';
  // (the user) AR navigation is a HUD layout, not a feature: its parts in the layout's row, only with that layout
  const own=face.filter(c=>!this.partGone(cfg,c.p));return {face:n0(cfg,'hud')?[]:cfg.hudDesign==='rl-arnav'?own.concat(all.filter(ar)):own,feat:all.filter(c=>!ar(c))};}
 // (1.7.11, the user) but the M mark: in the layout's row also while it is off, switched on and off here as on the design screen
 isMark(p){return !p.kind&&/^(Rl)?Mark$/.test(p.key);}
 // (1.7.80, the user: "on and off for the layouts' parts too, all of them") every part of a layout is switched on and off, on the HUD and the
 // cluster, for BC pages and drive modes too; only the whole layout is not (No layout, or the stock display, is chosen for that)
 isSwitch(p){return this.isMark(p)||!p.kind&&!p.uniform;}
 // a group of readouts ("Readouts") and its own ones: the group is on while one of them is
 readsOf(cfg){const d=this.display();return RL.active(cfg,d)?RL.members(cfg,d).map(m=>m.key):[];}
 // what switching a layout's part on or off sets
 partSwitch(cfg,key,on,values){
  const d=this.display(),sw=D.calmSwitch(cfg,d,key),reads=this.readsOf(cfg);values[sw||d+key+'Hidden']=!on;
  if(on&&D.ownReads(cfg,d).includes(key)){const side=D.sideOf(key);if(cfg[d+side+'Hidden'])D.ownReads(cfg,d).forEach(k=>{if(k!==key&&D.sideOf(k)===side&&values[d+k+'Hidden']!==false)values[d+k+'Hidden']=true;});values[d+side+'Hidden']=false;}
  if(on&&key==='RlRead')reads.forEach(k=>{values[d+k+'Hidden']=false;});
  if(on&&reads.includes(key)){if(cfg[d+'RlReadHidden'])reads.forEach(k=>{if(k!==key&&values[d+k+'Hidden']!==false)values[d+k+'Hidden']=true;});values[d+'RlReadHidden']=false;}
 }
 withMark(cfg){return this.arranging()?Object.assign({},cfg,{hudRlMarkHidden:false,hudMarkHidden:false}):cfg;}
 arrangeFixed(cfg,p,kind){return !kind&&this.isSwitch(p)?false:kind?p.key==='ArNav'&&this.arrangeOn(cfg,p,kind):this.arrangeOn(cfg,p,kind);}
 // not on the display now, so not listed: the default design's readouts with none chosen
 partGone(cfg,p){const d=this.display();return !p.kind&&/^Aux(Left|Right)$/.test(p.key)&&D.auxConfig(cfg[d+'AuxConfig']).mode==='off';}
 arrangePick(chip,at){if((this.layoutKind||null)!==chip.kind){this.layoutKind=chip.kind;this.layoutSelected=new Set();this.layoutPart=0;}
  this.arrangeReset=null;this.layoutNote=null;this.selectLayoutPart(chip.i);this.choice=at;}
 // whether a part is on: a feature by its own setting, a layout part by its Hidden
 arrangeOn(cfg,p,kind){return !kind&&this.isMark(p)?D.markOn(cfg,this.display()):kind?partOn(cfg,p):!D.partHidden(cfg,this.display(),p.key)&&!(p.key==='RlRead'&&this.readsOf(cfg).length&&this.readsOf(cfg).every(k=>D.partHidden(cfg,this.display(),k)));}
 // (1.7.88, the user: "the ACC's place and size are the car's, on / off common and each its own") moved from Car settings alone;
 // here the part is Give way to ACC, switched for the screen being set up
 accLocked(g){return !this.accReturn&&g.some(p=>p.kind==='acc');}
 partLabel(p){return p.kind==='nav'&&p.key==='Text'?'Navigation text':p.kind==='acc'&&!this.accReturn?'Give way to ACC':p.label;}
 // moved and sized only while it is on (the user)
 arrangeMove(param,delta){const cfg=this.config(),g=this.selectedLayoutParts();
  if(this.accLocked(g)){this.layoutNote={at:Date.now(),text:ACC_PLACE};this.changed();return;}
  if(g.length&&g.some(p=>!this.arrangeOn(cfg,p,this.layoutKind))){this.layoutNote={at:Date.now(),text:'Switched off: press Turn feature on / off first'};this.changed();return;}this.adjust(param,delta);}
 // (the user) Turn feature on / off switches the features themselves off, and one that is off on again; what was turned off
 // leaves the HUD at once (no longer selected). What a feature was set to is kept (arrangeWas) and comes back with it.
 arrangeSwitch(){let cfg=this.config();const kind=this.layoutKind,parts=this.selectedLayoutParts().filter(p=>!this.arrangeFixed(cfg,p,kind));if(!parts.length)return;const on=parts.every(p=>!this.arrangeOn(cfg,p,kind)),values=this.previewRefresh();
  let was={};try{was=JSON.parse(this.settings.get('arrangeWas')||'{}')||{};}catch(e){was={};}
  parts.forEach(p=>{if(!on&&!this.arrangeOn(cfg,p,kind))return;if(!kind){const d=this.display();if(this.isMark(p)){values[d+'RlMarkHidden']=!on;return;}this.partSwitch(cfg,p.key,on,values);return;}const had=was[p.key],r=switched(cfg,p,on,was);if(!r)return;was=r.was;Object.assign(values,r.values);cfg=Object.assign({},cfg,r.values);
   // (1.6.100, the user) one switched on for the first time, never moved: not on top of another one
   const free=on&&!had&&p.kind!=='acc'?SP.one(cfg,p.key):null;if(free){Object.assign(values,free);cfg=Object.assign({},cfg,free);}});
  if(kind)values.arrangeWas=JSON.stringify(was);
  this.setValues(values);const names=parts.map(p=>tr(this.partLabel(p))).join(' · ');
  this.layoutNote={at:Date.now(),text:names+': '+tr(on?'On':'Off'),good:true};if(!on){this.layoutSelected=new Set();this.setPreview(true);}this.changed();}
 // the user: one at a time as it opens; the features on with a button (pressed again: one at a time), those not selected
 // faint ('dim') or as outlines ('box'), a button each: outlines unless chosen, both buttons dimmed (not to be pressed) until the features are shown
 arrangeShow(look){if(look&&this.placeMode!=='on')return;if(look)this.arrangeLook=look;else this.placeMode=this.placeMode==='on'?'off':'on';this.arrangeReset=null;this.setPreview(true);this.changed();}
 // the selected parts back to their first place and size (pressed twice within 4 s); Whole layout: all its elements too
 arrangeDefault(){const group=this.selectedLayoutParts();if(!group.length)return;if(this.accLocked(group)){this.layoutNote={at:Date.now(),text:ACC_PLACE};this.changed();return;}const sel=group.map(p=>p.key).join(),a=this.arrangeReset,now=Date.now();
  if(!(a&&a.sel===sel&&now-a.at<4000)){this.arrangeReset={sel,at:now};this.changed();return;}
  this.arrangeReset=null;const keys=[],values=this.previewRefresh();
  if(this.layoutKind==='features')group.forEach(p=>{const st=this.stretchOf(p);[p.prefix].concat(p.key==='Turn'||p.key==='Blind'?[p.prefix+'Left',p.prefix+'Right']:[]).forEach(x=>keys.push(x+'OffsetX',x+'OffsetY'));if(p.scale)keys.push(p.scale);if(st)keys.push(st+'ScaleX',st+'ScaleY');});
  else if(group.some(p=>p.uniform)||group.length===this.layoutParts().length)layoutKeys(1,this.settings.schema).forEach(k=>{if(!/Hidden$/.test(k))keys.push(k);});
  if(this.layoutKind!=='features')group.reduce((a,p)=>a.concat(p,D.ownReads(this.config(),this.display()).includes(p.key)?{key:D.sideOf(p.key)}:[]),[]).forEach(p=>{const pre=this.layoutPrefix(p);keys.push(pre+'OffsetX',pre+'OffsetY');if(p.kind==='arnav'){const st=this.stretchOf(p);keys.push(p.scale);if(st)keys.push(st+'ScaleX',st+'ScaleY');}else keys.push(pre+'WidthScale',pre+'HeightScale');});
  keys.forEach(k=>{values[k]=defaultOf(this.settings.schema,k);});this.setValues(values);this.layoutNote={at:now,text:'Back at the first place and size',good:true};this.changed();}
 rlRect(cfg,p){const display=this.display(),face=display==='hud'?placement(cfg,'hud',HUD):{x:0,y:0,w:CLUSTER.W,h:CLUSTER.H},layout=RL.rect(cfg,face,display);if(p.key==='RpmGauge')return layout;const shown=RL.placed({config:cfg,rpm:0,gear:'--',aux:{}},layout,display,face).find(v=>v.key===p.key);if(shown)return shown.r;const at=RL.partAt(cfg,layout,display,face,p.key);return at?at.r:layout;}
 drawLayout(cv,cfg,targets){
  const local=[],nav=this.rectKind(),turn=this.layoutKind==='turn'||this.layoutKind==='door'||this.layoutKind==='headway'||this.layoutKind==='launch'||this.layoutKind==='msg'||this.layoutKind==='features',display=this.display(),parts=this.layoutParts();this.layoutPart=Math.min(this.layoutPart,parts.length-1);this.keepPreview();
  // Five columns, or six when a layout has many elements (two rows with Save / load in the last cell).
  // (1.6.84) the HUD: the layout's parts in a row, the features in three under it by kind (FEAT_ROWS), one switched off here or in its own menu dimmed
  const arr=this.arranging();
  if(arr){const dots=this.decoDots(),{face,feat}=this.arrangeChips(cfg),all=!RL.active(cfg,'hud'),chip=(c,x,y,w,h=40)=>{const at=local.length;this.button(cv,local,tr(c.p.kind==='nav'&&c.p.key==='Text'||c.p.kind==='acc'?this.partLabel(c.p):CHIP_NAMES[c.p.key]||w<125&&CHIP_SHORT[c.p.label]||w<120&&CHIP_TIGHT[c.p.label]||c.p.label),x,y,w-10,h,()=>this.arrangePick(c,at),(this.layoutKind||null)===c.kind&&this.layoutSelected.has(c.p.key),c.id);if(!this.arrangeOn(cfg,c.p,c.kind))cv.roundRect(x,y,w-10,h,6,[0,0,0,120]);else if(c.kind||this.isSwitch(c.p))cv.roundRect(x+14,y+h-6,w-38,3,1.5,'#3ddc84');if(dots&&dots(c.p))cv.roundRect(x+w-21,y-1,12,12,6,'#ffad45');};
   const n=face.length+(all?1:0),row=Math.max(8,n),cl=Math.floor(1360/row),ch=40,cx=i=>180+(i%row)*cl,cy=i=>90+Math.floor(i/row)*64,cf=136;
   const kindName=(name,x,y)=>{const text=tr(name);cv.roundRect(x,y-15,4,18,2,'#ff5d6b');cv.text(text,x+11,y,19,'#ff8b95',{literal:true,font:'bold'});};
   kindName('Layout',72,118);
   // (the user) named and placed as on the other layouts: Whole layout, first
   if(all){const at=local.length;this.button(cv,local,tr('Whole layout'),cx(0),cy(0),cl-10,ch,()=>{if(this.layoutKind){this.layoutKind=null;this.layoutSelected=new Set();this.layoutPart=0;}this.arrangeReset=null;this.selectAllParts();this.choice=at;},!this.layoutKind&&face.every(c=>c.kind||this.isSwitch(c.p)&&!this.arrangeOn(cfg,c.p,null)||this.layoutSelected.has(c.p.key)),'part-all');}
   face.forEach((c,i)=>chip(c,cx(i+(all?1:0)),cy(i+(all?1:0)),cl,ch));
   FEAT_ROWS.forEach((groups,r)=>{let col=0;groups.forEach(([name,keys],g)=>{const y=136+r*44;
    if(g){col++;kindName(name,180+col*cf-25-cv.textWidth(tr(name),19,{literal:true,font:'bold'}),y+27);}else kindName(name,72,y+27);
    keys.forEach(k=>{const c=feat.find(f=>f.p.key===k);if(c)chip(c,180+col*cf,y,cf);col++;});});});
   cv.roundRect(1010,241,26,3,1.5,'#3ddc84');cv.text(tr('On'),1044,249,18,'#c3ccd8',{literal:true});cv.text(tr('dim: off'),1110,249,18,'#7d8794',{literal:true});cv.text(tr('Whole layout: place and size only'),1230,249,18,'#7d8794',{literal:true});}
  const guide=this.guideLayout();
  const allButton=!arr&&!nav&&!RL.active(cfg,display),first=allButton?1:0;
  // (1.6.89) two rows with room for Save / load in the last cell: the M mark can make them one more
  const shown=parts.filter(p=>nav||!this.partGone(cfg,p)).length+first,usual=parts.length>=10||guide?6:5,columns=shown+1>2*usual?usual+1:usual,cell={5:292,6:243,7:208}[columns];
  if(allButton){const sel=parts.every(p=>this.layoutSelected.has(p.key));this.button(cv,local,tr('Whole layout'),84,96,cell-14,56,()=>{this.selectAllParts();this.choice=0;},sel,'part-all');}
  if(!arr)parts.map((p,i)=>({p,i})).filter(({p})=>nav||!this.partGone(cfg,p)).forEach(({p,i},k)=>{const n=k+first;this.button(cv,local,tr(p.label),84+(n%columns)*cell,96+Math.floor(n/columns)*62,cell-14,56,()=>{this.selectLayoutPart(i);this.choice=n;},this.layoutSelected.has(p.key),'part'+i);if(!nav&&this.isSwitch(p)&&!this.arrangeOn(cfg,p,null))cv.roundRect(84+(n%columns)*cell,96+Math.floor(n/columns)*62,cell-14,56,8,[0,0,0,120]);});
  if(guide)[['guide','Show: route'],['log','Show: shifts'],['stop','Show: standing'],['go','Show: moving off']].forEach(([page,label],i)=>this.button(cv,local,tr(label),84+i*cell,158,cell-14,56,()=>this.setGuidePage(page),(this.guidePage||'guide')===page,'guide-'+page));
  const presetCell=!guide&&parts.length+(allButton?1:0)<=columns-1?columns-1:2*columns-1;
  if(!turn&&!arr)this.button(cv,local,tr('Save / load'),84+(presetCell%columns)*cell,96+Math.floor(presetCell/columns)*62,cell-14,56,()=>{this.open='layoutPresets';this.choice=0;this.resetArmed=false;this.presetMessage='';this.changed();},false,'presets');
  const selected=parts[this.layoutPart],prefix=this.layoutPrefix(selected),group=this.selectedLayoutParts();
  cv.text('Position',100,arr?300:241,28,'#b8c5d4');
  const mv=(a,b)=>arr?this.arrangeMove(a,b):this.adjust(a,b);
  const bh=arr?52:56,dy=arr?[270,326,382]:[246,307,368],btn=(label,x,y,act,id)=>this.button(cv,local,label,x,y,110,bh,act,false,id);
  btn('Up',300,dy[0],()=>mv(1,-1),'up');btn('Left',170,dy[1],()=>mv(0,-1),'left');btn('Right',430,dy[1],()=>mv(0,1),'right');btn('Down',300,dy[2],()=>mv(1,1),'down');
  const locked=arr&&this.accLocked(group);if(locked)[[300,dy[0]],[170,dy[1]],[430,dy[1]],[300,dy[2]]].forEach(([x,y])=>cv.roundRect(x,y,110,bh,8,[0,0,0,140]));
  const uniform=group.some(p=>p.uniform),rows=['Size'];rows.forEach((label,i)=>{
   const y=(arr?244:240)+i*84,key=nav?selected.scale:prefix+(i?'HeightScale':'WidthScale');
   if(locked){cv.text(label,790,y+56,28,'#b8c5d4');[tr('One place and size for the car'),tr(ACC_WHERE)].forEach((s,j)=>this.fitText(cv,s,920,y+48+j*30,20,'#c1cddd',620));return;}
   if(selected&&selected.fixed){cv.text(label,790,y+56,28,'#b8c5d4');cv.text(tr(ZM.SIZES[cfg.hudZoomMapSize])+' · '+tr('chosen in Turn zoom map'),920,y+56,22,'#91a1b6',{literal:true});return;}   // (1.7.46)
   cv.text(label,790,y+(arr?56:20),28,'#b8c5d4');btn('−',1010,y+26,()=>mv(i+2,-1),'size-minus'+i);btn('+',1140,y+26,()=>mv(i+2,1),'size-plus'+i);const st=nav&&this.stretchOf(selected),sx=st?cfg[st+'ScaleX']||100:100,sy=st?cfg[st+'ScaleY']||100:100;
   cv.text(!nav&&!uniform&&cfg[prefix+'WidthScale']!==cfg[prefix+'HeightScale']?cfg[prefix+'WidthScale']+' × '+cfg[prefix+'HeightScale']+' %':String(cfg[key])+' %'+(st&&(sx!==100||sy!==100)?' · '+sx+' × '+sy:''),1500,y+67,30,'#f3f5f7',{align:'right',font:'num'});
  });
  let width,height;
  if(this.layoutKind==='features'||this.layoutKind==='msg'){let rect=this.lampRect(cfg,selected);if(Array.isArray(rect))rect=rect[0];width=rect?rect.w:0;height=rect?rect.h:0;}
  else if(this.layoutKind==='door'){const rect=D.doorRect(cfg);width=rect.w;height=rect.h;}
  else if(this.layoutKind==='headway'){const rect=D.headwayRect(cfg);width=rect.w;height=rect.h;}
  else if(this.layoutKind==='launch'){const rect=D.launchRect(cfg);width=rect.w;height=rect.h;}
  else if(selected&&selected.kind==='arnav'){const rect=this.lampRect(cfg,selected);width=rect.w;height=rect.h;}   // (1.5.67) the AR arrow / text, on either page
  else if(turn&&/^Blind/.test(selected.key)){const rect=D.blindRect(cfg,selected.key==='BlindRight'?'right':'left');width=rect.w;height=rect.h;}
  else if(turn){const rect=D.turnRect(cfg,selected.key==='TurnRight'?'right':'left');width=rect.w;height=rect.h;}
  else if(nav){const rect=D.navRect(cfg,selected.key);width=rect.w;height=rect.h;}
  else if(RL.active(cfg,display)){const face=display==='hud'?placement(cfg,'hud',HUD):{x:0,y:0,w:CLUSTER.W,h:CLUSTER.H},layout=RL.rect(cfg,face,display),at=RL.partAt(cfg,layout,display,face,selected.key),r=at?at.r:layout;width=r.w;height=r.h;}
  else{const painter=display==='hud'?HUD:CLUSTER,b=measurePart(painter,{config:cfg,rpm:0,gear:this.liveState&&this.liveState.gear||'--'},display,selected.key,cv)||{w:0,h:0},r=placement(cfg,display==='hud'?'hud':cfg.displayTarget==='panel'?'panel':'map',painter);width=Math.round(b.w*cfg[prefix+'WidthScale']/100*r.w/painter.W);height=Math.round(b.h*cfg[prefix+'HeightScale']/100*r.h/painter.H);}
  cv.text(group.length?group.length+' '+t('selected')+' · '+tr(this.partLabel(selected)):t('Select items to adjust'),arr?790:84,arr?408:456,arr?20:21,'#b8c5d4',{literal:true});
  cv.text(group.length?'X '+cfg[prefix+'OffsetX']+' · Y '+cfg[prefix+'OffsetY']+' · '+width+' × '+height+' px':'',arr?1160:84,arr?408:500,arr?20:21,'#ffad45',{literal:true});
  // All / Width / Height beside Size (the default design's parts): the one ticked is what − / + change
  const axisOk=!locked&&(!nav&&!uniform||nav&&group.length>0&&group.every(p=>this.stretchOf(p)));if(!axisOk)this.sizeAxis='both';
  if(axisOk){const ax=this.sizeAxis||'both';[['both','Whole size'],['w','Width'],['h','Height']].forEach(([k,label],i)=>this.button(cv,local,(ax===k?'✓ ':'')+tr(label),790+i*246,arr?332:340,234,arr?50:56,()=>{this.sizeAxis=k;this.changed();},ax===k,'axis-'+k));}
  const note=this.layoutNote&&Date.now()-this.layoutNote.at<4000?this.layoutNote.text:null;
  if(note){let t=tr(note);while(t.length>4&&cv.textWidth(t,20,{literal:true})>740)t=t.slice(0,-2);cv.text(t,790,434,20,this.layoutNote.good?'#7be08a':'#ff4a3a',{literal:true});}
  // what it does, and what the car says now (1.4.18, a user: parts hidden with the ACC off), so that a wrong 'on' shows here
  else if(arr&&group.length===1&&group[0].kind==='acc'){const l=this.liveState;this.fitText(cv,tr('ACC on: hides what touches its area')+' · '+tr('ACC now')+': '+(l?accText(l.acc):tr('waiting for the background app')),790,434,18,'#ffad45',770);}
  // (the user) a display that follows the BC pages: their layouts are placed on their own screen (the features are common)
  else if(this.placeDisplay==='hud'&&!this.bcEdit&&this.favNow())cv.text(tr('This drive mode shows favorite {n}: what is set here does not show in it').replace('{n}',this.favNow()),790,432,17,'#ffad45',{literal:true});
  else if(this.placeDisplay&&!this.bcEdit&&(this.modeOwnNow(display)||!this.layoutKind&&BC.bcOf(k=>cfg[k],display)))cv.text(tr(this.bcNote(display)),790,432,18,'#ffad45',{literal:true});
  else if(arr&&group.length&&group.every(p=>p.kind==='msg'))cv.text(tr('KakaoTalk, texts and calls share one place: they move together.'),790,432,18,'#a8b6c8',{literal:true});
  else if(!group.some(p=>p.fixed))cv.text(axisOk&&(this.sizeAxis||'both')!=='both'?'Width / height difference limited to 30%.':'Width and height scale together.',790,432,18,'#a8b6c8');
  // My picture: whether each of its three GIFs is read (my-picture.js), what is wrong with one that is not
  if(!nav&&RL.style(cfg,display)==='car'){const MP=require('./my-picture');MP.scan(Date.now());const why={missing:'missing',too_large:'too large',too_big:'too big'};
   const SC={stop:'Standing still',drive:'Driving',reverse:'Reverse',left:'Turning left',right:'Turning right'},line=MP.status().map(s=>tr(SC[s.name])+' '+(s.ok?s.w+'×'+s.h+' '+s.frames+' '+tr('frames'):s.uses==='drive'?tr('Uses the driving GIF'):tr(why[s.error]||'unreadable'))).join(' · ');
   cv.text(tr('My GIFs')+': '+line,arr?84:790,arr?449:500,arr?14:17,'#ffad45',{literal:true});}
  const lay=!nav,ruled=arr||lay,free=ruled?group.filter(p=>!this.arrangeFixed(cfg,p,this.layoutKind)):group,fixed=ruled&&!free.length&&(lay||group.length>0);
  const hidden=free.length&&free.every(p=>ruled?!this.arrangeOn(cfg,p,this.layoutKind):cfg[this.layoutPrefix(p)+'Hidden']);
  // (1.6.65) a phone's messages are switched off on their own screen, not hidden here
  // (the user) on HUD arrangement it is always there, dimmed (not to be pressed) with nothing or a layout's part selected; not
  // on the cluster's screen of a BC page or a drive mode
  if(arr&&(fixed||!group.length)){this.button(cv,local,tr('Turn feature on / off'),840,456,360,56,()=>{},false,'toggle-dim');cv.roundRect(840,456,360,56,8,[0,0,0,140]);}
  else if((ruled?!fixed:this.layoutKind!=='msg'&&!group.some(p=>p.kind==='msg')))this.button(cv,local,tr('Turn feature on / off'),arr?840:650,arr?456:448,arr?360:540,56,()=>ruled?this.arrangeSwitch():this.toggleHidden(),!!group.length&&!hidden,'toggle-Hidden');
  // (1.6.16, the user) opened from the Position / size menu: Back smaller, and Done beside it straight back to the menu list
  // (1.6.22, the user) a BC page's or a drive mode's last step too: Done keeps its setup, Back cancels it
  if(arr){const armed=!!this.arrangeReset&&Date.now()-this.arrangeReset.at<4000,shown=this.placeMode==='on',look=this.arrangeLook||'box';
   this.button(cv,local,tr('Show features on'),84,456,240,56,()=>this.arrangeShow(),shown,'show-on');
   [['dim','Faint'],['box','Outline']].forEach(([k,label],i)=>this.button(cv,local,tr(label),334+i*122,456,118,56,()=>this.arrangeShow(k),look===k,'look-'+k));if(!shown)[334,456].forEach(x=>cv.roundRect(x,456,118,56,8,[0,0,0,140]));
   this.button(cv,local,tr(armed?'Press once more':'First place'),584,456,246,56,()=>this.arrangeDefault(),armed,'first-place');if(locked)cv.roundRect(584,456,246,56,8,[0,0,0,140]);}
  if(this.placeDisplay){this.layoutActions=local;targets.push.apply(targets,local);const bc=!!this.bcEdit;
   const by=arr?456:448,b2=arr?56:64;this.button(cv,targets,'Back',1210,by,158,b2,()=>this.back(),false,'back');this.button(cv,targets,tr('Done'),1378,by,158,b2,()=>bc?this.bcDone():this.placeDone(),false,'done');return;}
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);
 }

}
Object.assign(SettingsPage.prototype,CAR({options,notes:CHOICE_NOTES,links:LINKS}));
Object.assign(SettingsPage.prototype,require('./settings-deco')({effective,defaults:DEFAULTS,defaultOf,designName,designNow,designList,jam:JAM,waze:WAZE_ITEM,cached,picture,laneKey,clusterLanePic,acc:PS.ACC}));
module.exports={favKeys,driverKeys,SettingsPage,GROUPS,TABS,options,W,H,MAP_WARNING,HUD_WARNING,RENDERER_NOTICE,WARNING:MAP_WARNING};
