'use strict';
// The Redline app's HUD layouts (appsKOR apps/redline, MIT; see NOTICE) as Cluster Redline HUD and cluster designs.
// Every function takes the display d ('hud', the default, or 'cluster'): its design, readouts and part settings.
// Cluster Redline supplies the data (rpm, gear, the drive-mode shift point, the selected auxiliary items);
// rl-hud-draw.js draws its 400x130 image. Painted directly at the HUD size, so nothing is resampled.
// Redline's learning, shift grades, downshift cue and peak hold are not part of this port.
// The drawing modules need the kit; they load on first use so host tests can load the settings UI without it.
let drawing=null;const kit=()=>drawing||(drawing={DRAW:require('./rl-hud-draw'),Canvas:require('./kit/canvas').Canvas});
// (1.8.12, the user: the CPU) what a repaint asks for dozens of times, looked up once (an inline require resolves its path each time)
const DC=require('./display-config');let auxDraw=null,nixieMod=null,evMod=null;
const AD=()=>auxDraw||(auxDraw=require('./aux-draw')),NX=()=>nixieMod||(nixieMod=require('./nixie')),EP=()=>evMod||(evMod=require('./electric-power'));
const {shiftSpec}=require('./shift-alert'),{auxConfig,NO_SCALE}=DC,{gauges}=require('./units'),{language}=require('./strings');
// The Redline app's layouts (Minimal and Split wings not offered: Standard with parts hidden covers them),
// then Cluster Redline's own six (rl-hud-x.js, a taller 400x176 image).
const STYLES=['standard','digital','vfd','vector','arc','ramp','dial','shift','logger','needle','rings','ribbon','hexagon','sportdial','classic','luxury','sporthud','tyres','calm','vu','navfocus','gg','compass','aux','car','eco','fuel','music','arnav','guide','lanes','none'],TALL=['lanes','guide','arnav','eco','fuel','music','compass','shift','logger','needle','rings','ribbon','hexagon','sportdial','classic','luxury','sporthud','tyres','calm','vu','navfocus','gg','car','mypic','aux'];
const NAMES={none:'No layout',lanes:'Lane lines',guide:'Route & standstill',arnav:'AR navigation',music:'Music',fuel:'Fuel economy gauge',eco:'Pedal gauge',aux:'Readouts only',compass:'Compass',vu:'Retro VU meters',navfocus:'Navigation focus',gg:'G-G trail',calm:'Calm clock',car:'Animation',mypic:'Animation',standard:'Standard',minimal:'Minimal',wings:'Split wings',digital:'80s digital dash',vfd:'VFD glow',vector:'Vector arcade',arc:'Arc (F80 M3/M4)',ramp:'Ramp (G80 M3/M4)',dial:'Dial (E60 M5)',shift:'M shift lights',logger:'Data logger',needle:'Analog needle',rings:'G-force + RPM rings',ribbon:'Mode ribbon',hexagon:'Hexagon',sportdial:'Sport dial',classic:'Classic dial',luxury:'Luxury arc',sporthud:'Sport HUD',tyres:'Tyres & trip'};
// Layouts made for the cluster only (too detailed for the HUD's glass): not offered on the HUD.
// Layouts that draw the auxiliary items as bar gauges in gauge mode (the others show them as text).
const GAUGE_LAYOUTS=['standard','digital','vfd','vector','ramp','shift','logger','ribbon','hexagon','classic','sporthud','sportdial','tyres','car','aux'];
// Layouts whose gauges stand upright: the clock (a horizontal gauge only) is left out of them.
const VERTICAL_GAUGES=['hexagon','classic'];
// (1.4.54, Korean edition) Animation (the M3, your GIFs) is not offered on the HUD: moving pictures in the driver's view while
// driving fall foul of Korea's rule against showing video while driving (the user); it stays on the cluster. English: as before.
// (1.6.17, the user) Music on the cluster too: there the album cover fills the display (draw.js, cover-fill.js)
const CLUSTER_ONLY=['sportdial','vu','navfocus','guide','lanes'],HUD_ONLY=['sporthud','eco','fuel','arnav','none'],hudAnimation=cfg=>!!(cfg&&cfg.hudAnimation==='on');   // (1.5.59) both editions;   // (1.5.0) Korean: Hidden settings -> HUD Animation layout
// (1.5.10, the user) Hidden settings -> Animation layout covers the cluster too: off, neither offers it (Korean edition)
// (1.5.26, the user) layouts taken out: on the HUD VFD glow, Vector arcade, Luxury arc; on the cluster those and Retro VU
// meters, Navigation focus, G-G trail. A saved one falls back to the app's own face (display-config).
const REMOVED={hud:['vfd','vector','luxury'],cluster:['vfd','vector','luxury','vu','navfocus','gg']};
const stylesFor=(d,cfg)=>STYLES.filter(s=>!(d==='hud'?CLUSTER_ONLY:HUD_ONLY).includes(s)&&!REMOVED[d==='hud'?'hud':'cluster'].includes(s)&&!(s==='car'&&!hudAnimation(cfg)));
const IW=400,IH=130,heightOf=st=>TALL.includes(st)?176:IH,isNum=x=>typeof x==='number'&&isFinite(x);
function styleOf(cfg,d){const m=/^rl-([a-z]+)$/.exec(cfg&&cfg[(d||'hud')+'Design']||'');return m&&STYLES.includes(m[1])&&!REMOVED[(d||'hud')==='hud'?'hud':'cluster'].includes(m[1])?m[1]:null;}
// (1.5.100) by the design's name and display (it depends on nothing else): it was worked out many times a repaint
const STYLE_OF=new Map();
function style(cfg,d){const p=(d||'hud')==='hud'?'hud':'cluster',v=cfg&&cfg[(d||'hud')+'Design'],k=p+'|'+(d||'hud')+'|'+v;let r=STYLE_OF.get(k);if(r===undefined){r=styleOf(cfg,d);if(STYLE_OF.size>256)STYLE_OF.clear();STYLE_OF.set(k,r);}return r;}
function active(cfg,d){return !!style(cfg,d);}
// Cluster Redline's gear text ('M3', 'S4', 'D', 'P', '--') as Redline's { gear, stage } and mode letter.
function gearOf(text){
 const t=typeof text==='string'?text:'',m=/^([DSM])?(\d+)$/.exec(t);
 if(m)return {gear:Number(m[2]),stage:'D',mode:m[1]||null};
 if(/^[PRN]$/.test(t))return {gear:0,stage:t,mode:null};
 if(t==='D')return {gear:null,stage:'D',mode:null};
 return {gear:null,stage:null,mode:null};
}
const LABEL={boost:'BOOST',torque:'TORQUE',power:'POWER',gforce:'G',outside:'OUT',oil:'OIL',coolant:'WATER',gearbox:'TRANS',batteryCharge:'BATT',hvCharge:'HV',batteryVoltage:'VOLT',phoneCharge:'PHONE',dpfSoot:'SOOT',dpfKm:'DPF KM',economy:'ECON',avgSpeed:'AVG SPD',tripTime:'TIME',clock:'CLOCK',gear:'GEAR'};
const KO={BOOST:'부스트',TORQUE:'토크',POWER:'마력',G:'G',OUT:'외기',OIL:'오일',WATER:'냉각수',TRANS:'미션',BATT:'배터리',HV:'고전압',VOLT:'전압',PHONE:'휴대폰',SOOT:'매연','DPF KM':'재생 후',ECON:'연비','AVG SPD':'평속',TIME:'주행',CLOCK:'시계',GEAR:'기어'};
function readouts(state,d){
 const cfg=state.config,a=auxConfig(cfg[(d||'hud')+'AuxConfig']),v=state.aux||{},g=gauges(state),label=id=>{const l=LABEL[id];return language()==='ko'&&KO[l]?KO[l]:l;};
 if(a.mode==='off'||style(cfg,d)==='arnav'&&a.mode!=='values')return [];   // (1.5.112) AR navigation: text only
 return a.items.filter(id=>!(NO_SCALE.includes(id)&&a.mode==='gauges'&&VERTICAL_GAUGES.includes(style(cfg,d)))).slice(0,4).map(id=>{
  let value='--',tone='text';
  if(id==='torque'||id==='power'){const x=g[id];value=x&&isNum(x.value)?String(Math.round(x.value)):'--';}
  else if(id==='gear')value=AD().gearText(state.gear);
  else if(id==='clock'){value=typeof v.clock==='string'?v.clock:'--:--';if(v.hour&&v.clock)tone='hour';}   // (1.7.58) on the hour (hour-chime.js)
  else if(id==='oil'||id==='outside'||id==='coolant'||id==='gearbox'){if(isNum(v[id])){value=Math.round(v[id])+'°';const t=v[id];
   // cold / hot: oil under 70 / over 130, coolant (1.3.106) under 60 / over 115, gearbox oil under 50 / over 120
   if(id==='oil')tone=t<70?'cold':t>130?'hot':'text';else if(id==='coolant')tone=t<60?'cold':t>115?'hot':'text';else if(id==='gearbox')tone=t<50?'cold':t>120?'hot':'text';}}
  else if(id==='boost')value=isNum(v.boost)?v.boost.toFixed(2):'--';
  else if(id==='gforce')value=isNum(v.gforce)?v.gforce.toFixed(2):'--';
  else if(id==='batteryCharge')value=isNum(v.batteryCharge)?Math.round(v.batteryCharge)+'%':'--';
  else if(id==='hvCharge')value=isNum(v.hvCharge)?Math.round(v.hvCharge)+'%':'--';
  else if(id==='phoneCharge'){if(isNum(v.phoneCharge)){value=Math.round(v.phoneCharge)+'%';tone=v.phoneCharge<=15&&!v.phoneCharging?'hot':'text';}}
  else if(id==='dpfSoot')value=isNum(v.dpfSoot)?v.dpfSoot.toFixed(1):'--';
  else if(id==='dpfKm')value=isNum(v.dpfKm)?String(Math.floor(v.dpfKm)):'--';
  else if(id==='batteryVoltage')value=isNum(v.batteryVoltage)?v.batteryVoltage.toFixed(1):'--';
  else if(id==='economy')value=isNum(v.economy)?v.economy.toFixed(1):'--';
  else if(id==='avgSpeed')value=isNum(v.avgSpeed)?String(Math.round(v.avgSpeed)):'--';
  else if(id==='tripTime')value=isNum(v.tripTime)?Math.floor(v.tripTime/60)+':'+String(v.tripTime%60).padStart(2,'0'):'--:--';
  // a gauge's fraction and ends, for layouts that draw bars in gauge mode (Sport dial)
  // (1.8.13) read only where a bar or a meter is drawn, in steps of 1/400 as the app's own layout has it (aux-draw.js): a value
  // that moved less than what is shown repainted the whole display up to 12 times a second
  let frac=null,lo=null,hi=null,unit='';try{const m=AD().metric(state,id);unit=m.unit||'';if((a.mode==='gauges'||style(cfg,d)==='vu')&&isNum(m.value)&&isNum(m.maximum)&&m.maximum>(m.minimum||0)){lo=m.minimum||0;hi=m.maximum;frac=AD().step(Math.max(0,Math.min(1,(m.value-lo)/(hi-lo))));}}catch(e){}
  return {id,label:label(id),value,tone,gauge:a.mode==='gauges',frac,lo,hi,unit};
 });
}
// Redline's frame from Cluster Redline's render state. Lights count from the shift alert's start to its
// change point and flash at it (shift-alert.js); outside the S and M gears the cue is out of reach (OFF).
// Korean time (UTC+9) for the Classic dial, which is a clock: hours (0-11), minutes, seconds.
// Navigation focus (1.3.72): the turn the HUD's guidance has (a copy of what it draws), or null without guidance.
function navOf(n,style){if(!n||!n.visible||!n.maneuverVisible&&n.maneuverVisible!==undefined||!n.maneuver)return null;
 const l=n.lanes&&n.lanes.visible&&Array.isArray(n.lanes.lanes)?n.lanes.lanes.slice(0,8).map(x=>({d:(x.directions||[])[0]||'STRAIGHT_ON',on:!!x.highlighted,best:!!x.best})):null;
 return {maneuver:n.maneuver,kind:n.kind||null,branchType:n.branchType||null,exitNumber:n.exitNumber||null,distanceText:n.distanceText||'',description:n.description||'',lanes:l,then:n.then&&n.then.maneuver?{maneuver:n.then.maneuver,gap:n.then.gap}:null,arrowStyle:style==='drawn'||style==='glow'?style:'icon'};}
// G-G trail (1.3.72): the sideways and forward G of the last 2.5 s, a point every 80 ms at most (0.02 G steps), and
// this drive's highest left, right and braking G; kept per display while the app runs.
const ggTrack={};
function ggOf(state,d){const a=state.aux||{},t=ggTrack[d||'hud']||(ggTrack[d||'hud']={pts:[],at:-Infinity,left:0,right:0,brake:0}),now=isNum(state.now)?state.now:Date.now();
 const live=isNum(a.gLat)&&isNum(a.gLong);   // (a frame without the G, e.g. the layout being measured, changes nothing)
 if(live&&now-t.at>=80){t.at=now;t.pts.push([Math.round(a.gLat*50)/50,Math.round(a.gLong*50)/50,now]);t.left=Math.max(t.left,a.gLat);t.right=Math.max(t.right,-a.gLat);t.brake=Math.max(t.brake,-a.gLong);}
 if(live)t.pts=t.pts.filter(p=>now-p[2]<=2500&&now>=p[2]);const r=v=>Math.round(v*100)/100;
 return {trail:live?t.pts.map(p=>[p[0],p[1]]):[],peaks:{left:r(t.left),right:r(t.right),brake:r(t.brake)}};}
// The Calm clock's time and date (1.3.71): Korean time or the head unit's, as the Clock readout (Clock time setting).
function calmClock(state){const cfg=state.config||{},now=new Date(isNum(state.now)?state.now:Date.now()),utc9=cfg.clockZone==='utc9',t=utc9?new Date(now.getTime()+9*3600000):now;
 return {h:utc9?t.getUTCHours():t.getHours(),m:utc9?t.getUTCMinutes():t.getMinutes(),mo:(utc9?t.getUTCMonth():t.getMonth())+1,day:utc9?t.getUTCDate():t.getDate(),wd:utc9?t.getUTCDay():t.getDay()};}
// (1.7.58) a layout's own clock on the hour: drawn in the hour's colour
function onHour(c,state){if(c&&(state.aux||{}).hour)c.hour=true;return c;}
function kst(state){const t=new Date((isNum(state.now)?state.now:Date.now())+9*3600000);return {h:t.getUTCHours()%12,m:t.getUTCMinutes(),s:t.getUTCSeconds()};}
// The Car layout's picture (car-meter.js): the frame the worker picked this tick (aux.car), or, without one
// (settings previews), the state the G and gear show now, first frame.
function carOf(state,d){
 const cfg=state.config,p=d||'hud',st=style(cfg,p);if(st!=='car'&&st!=='mypic')return null;
 const a=state.aux||{},live=a.car&&a.car[p];if(live)return live;
 // the Animation layout with your GIFs (my-picture.js; the cluster and, 1.3.59, the HUD) and no worker: the scene the gear shows now
 {const MP=require('./my-picture');MP.scan(Date.now());if(MP.resolve('drive'))return MP.frameAt(MP.want(gearOf(state.gear).stage,null),p==='hud'?'hud':'cluster',0);}
 const CM=require('./car-meter'),s=CM.look(CM.want({lat:a.gLat,long:a.gLong},gearOf(state.gear).stage));
 return {state:s.state,mirror:s.mirror,i:0,set:p==='hud'?'hud':'cluster'};
}
// (1.4.20) the compass's heading from the worker (compass-heading.js): {deg, stale} rounded to what shows, or null
function headingOf(state){const h=(state.aux||{}).heading;return h&&isNum(h.deg)?{deg:Math.round(h.deg),stale:!!h.stale}:null;}
// (Pedal gauge) the accelerator pedal (0-100 %, whole) and whether the car recuperates, from the worker (aux.eco), or null
// (1.5.46, Fuel economy gauge) also the live km/L (0.1), whether the fuel is cut (99), standing, and the trip average Ø
function ecoOf(state){const e=(state.aux||{}).eco;return e?{pedal:isNum(e.pedal)?Math.round(e.pedal):null,recup:!!e.recup,kml:isNum(e.kml)?Math.round(e.kml*10)/10:null,cut:!!e.cut,stand:!!e.stand,avg:isNum(e.avg)?Math.round(e.avg*10)/10:null,bar:isNum(e.bar)&&(state.config||{}).hudDesign!=='rl-eco'?e.bar:undefined}:null;}
// (1.5.53, the user: the song on the HUD) Music: the song now (the helper's probe.js music) without its picture, which is
// passed on its own (the picture's seq stands for it in the keys)
function musicOf(state,d){const m=(state.aux||{}).music;if(!m)return null;const full=d!=='cluster'&&((state.config||{}).musicLook==='full'||!!m.lyrics&&m.lyrics.style==='full');return {tint:full||d==='cluster'?null:require('./music-draw').tint(m.cover,(state.config||{}).musicTint||'off'),look:full?'full':null,title:String(m.title||''),artist:String(m.artist||''),source:String(m.source||''),playing:!!m.playing,seq:m.cover&&isNum(m.cover.seq)?m.cover.seq:0,time:!full&&m.time&&isNum(m.time.dur)&&m.time.dur>0&&isNum(m.time.pos)?(m.lyrics?{pos:Math.floor(m.time.pos/m.time.dur*200)*m.time.dur/200,dur:m.time.dur}:{pos:Math.floor(m.time.pos/1000)*1000,dur:m.time.dur}):null,lyrics:!full&&m.lyrics||null};}   // (1.6.45: with lyrics the bar only, in 200 steps: drawn again with a new line, not each second)   // (1.5.55: the song time to the second, so the line moves once a second)
// (1.6.44) Route & standstill: the page the worker chose (guide-face.js), else a sample (the settings' pictures)
// Its arrow looks as the HUD's Direction part is set to (style and colours).
// (1.6.51) how far the arrow's colour has gone to red (nav-draw.js)
function heatFor(text){const d=require('./nav-glow').metres(text);return d?require('./nav-draw').heatAt(d.m):0;}
function guideOf(state){const g=(state.aux||{}).guide||require('./guide-face').sample('guide'),c=state.config||{};
 return g.nav?Object.assign({},g,{nav:Object.assign({},g.nav,{arrowStyle:c.navArrowStyle||'icon',color:c.navColor||'blue',textColor:c.navTextColor||'white',heat:c.navNear==='off'?0:heatFor(g.nav.num+' '+g.nav.unit)})}):g;}
// (1.6.113) on electricity these layouts fill their rpm gauge with the electric power (electric-power.js), without its red zone
// and numbers; the dials with a needle keep it at 0, and "EV" stands wherever an rpm number does
const EV_BAR=['standard','digital','arc','ramp','dial','logger','rings','ribbon','hexagon','sporthud','car','mypic'];
function frame(state,now,d){
 const f=frameOf(state,now,d),ev=EP().lookOf(state.ev);if(!ev)return f;
 f.d.word=ev.word;f.ev=Object.assign(ev,{bar:EV_BAR.includes(f.opts.style)});
 f.shift=f.redline=f.max;f.blink=true;f.cue={from:1e9,yellow:1e9,red:1e9,at:2e9,shift:false,limiter:false};if(f.ev.bar)f.d.rpm=ev.f*f.max;else f.redline=state.config.redlineRpm;
 return f;
}
function frameOf(state,now,d){
 const cfg=state.config,rpm=isNum(state.rpm)?state.rpm:null,spec=shiftSpec(cfg,state.gear),on=spec.active||!!state.shift,OFF=1e9,g=gearOf(state.gear);
 const limiter=rpm!==null&&rpm>=cfg.maxRpm-50,flash=!!state.shift||limiter,blink=flash?state.flash!==false:true;
 return {d:{rpm,gear:g.gear,stage:g.stage},shift:on?spec.shift:cfg.redlineRpm,redline:cfg.redlineRpm,max:cfg.maxRpm,blink,
  cue:{from:on?spec.start:OFF,yellow:on?spec.yellow:OFF,red:on?spec.red:OFF,at:on?spec.shift:OFF*2,shift:!!state.shift,limiter},drive:state.mode||null,oil:(state.aux||{}).oil,tyres:{temp:(state.aux||{}).tyreTemp||null,bar:(state.aux||{}).tyrePressure||null},g:{lat:(state.aux||{}).gLat,long:(state.aux||{}).gLong,total:(state.aux||{}).gforce},car:carOf(state,d),down:0,peak:0,chip:null,shake:null,readouts:readouts(state,d),mode:g.mode,clock:onHour(style(cfg,d)==='classic'?kst(state):style(cfg,d)==='calm'||style(cfg,d)==='vu'?calmClock(state):null,state),nav:style(cfg,d)==='navfocus'?navOf(state.navigation,cfg.navArrowStyle):null,gg:style(cfg,d)==='gg'?ggOf(state,d):null,speed:['calm','navfocus','gg','lanes'].includes(style(cfg,d))&&!(style(cfg,d)==='calm'&&d!=='cluster'&&DC.partHidden(cfg,'hud','RlSpeed'))&&isNum((state.aux||{}).speedNow)?Math.round(state.aux.speedNow):null,heading:style(cfg,d)==='compass'?headingOf(state):null,tone:cfg.calmTone==='warm'?'warm':'cool',display:d||'hud',old:isOld(cfg,d),nixie:d==='cluster'?null:NX().look(state),
  eco:ecoOf(state),guide:style(cfg,d)==='guide'?guideOf(state):null,lanes:style(cfg,d)==='lanes'?require('./cluster-lanes').of(state):null,music:musicOf(state,d),cover:((state.aux||{}).music||{}).cover||null,opts:{style:style(cfg,d)||'standard',palette:'colour',gear:true,rpm:true,bar:true,lights:true,gt3:true,dim:true,lightStyle:'gt3',clearLabels:false}};
}
function paint(target,state,k,ox,oy,now,d){if(style(state.config,d)==='none')return;const {DRAW}=kit();const f=frame(state,now,d),D=DC,to=DRAW.scaled(target,k,ox||0,oy||0),all=elements(state.config,d),on=all.filter(e=>!D.partHidden(state.config,d||'hud',e.key));
 if(on.length===all.length)DRAW.drawLayer(to,f);else on.forEach(e=>{f.only=e.id;DRAW.drawLayer(to,f);});}   // (1.7.80) with parts switched off: the others, one by one, as the display draws them
function drawSized(state,w,h){const {Canvas}=kit(),cv=new Canvas(Math.max(1,Math.round(w||IW)),Math.max(1,Math.round(h||heightOf(style(state&&state.config)))));cv.clear([0,0,0,0]);if(state&&state.config)paint(cv,state,(w||IW)/IW);return cv;}
function draw(state){return drawSized(state,IW);}
// Where it sits on the HUD: centred on the RPM face's placement, 400x130 at the default 75 % HUD size,
// moved and sized with the RPM gauge part (Position / size).
// The layout's drawn extent (union of its elements, the M mark aside) in image units, from a full frame.
function extent(cfg,d){
 const st={config:cfg,rpm:0,gear:'--',aux:{}};let u=null;
 elements(cfg,d).filter(e=>e.id!=='mark').forEach(e=>{const b=bounds(st,e.id,d);if(!b)return;u=u?{x0:Math.min(u.x0,b.x),y0:Math.min(u.y0,b.y),x1:Math.max(u.x1,b.x+b.w),y1:Math.max(u.y1,b.y+b.h)}:{x0:b.x,y0:b.y,x1:b.x+b.w,y1:b.y+b.h};});
 return u||{x0:0,y0:0,x1:IW,y1:heightOf(style(cfg,d))};
}
// Where the whole layout goes: each layout fitted to the visible area (the HUD's 600x180 window, or the
// cluster area) at 100 %, sized by Whole layout's Size and moved by its X / Y, and kept inside the area:
// its size is capped and its position clamped so the drawn extent never leaves it.
// The HUD's visible face is larger than what the windscreen shows clearly: a Redline layout is sized and placed
// at first inside the area the default design uses (the top 15 % and the outer edges stay empty). Whole layout
// and element X / Y may then move it anywhere on the HUD picture (as the default design's parts can), so a car
// whose HUD shows a lower band can bring it down.
function safe(face,d){if(!face||d==='cluster')return face;const x=Math.round(face.w*0.04),t=Math.round(face.h*0.15),b=Math.round(face.h*0.05);return {x:face.x+x,y:face.y+t,w:face.w-2*x,h:face.h-t-b};}
function room(face,d){return d==='cluster'||!face||!face.tw?face:{x:0,y:0,w:face.tw,h:face.th};}
// HUD defaults per layout, tuned on the car (1.2.21): Whole layout this many Down presses (10 each) lower,
// lift: an element's extra [x, y] (or y) in presses of 10,
// and the readouts (and Hexagon's RPM number) this much larger. Added to what Position / size stores, so
// stored 0 / 100 % is this default and Reset brings it back.
// (1.4.3) 5 px lower (y + 7): the windscreen shows from y 100 (the user's HUD grid photo), Standard's top was at 95.
// (1.3.107, the user: every layout should sit in the middle of the HUD looking right without any setting) each layout's
// drawn extent is the same height as Standard's (about 124 px, at most 400 px wide), its middle on the same line
// (Standard's, tuned on the car): scale % and y below. Before, the taller ones (Shift, Logger, Rings, Hexagon, Arc...)
// sat lower and reached past the window's bottom.
// (1.7.60, the user: their letters as large as the M shift lights') the eight of rl-hud-new.js fill the band the windscreen shows
// down to the danger alerts' place (y 100 to 238) instead: 14 px lower at the bottom than the others.
// (1.4.14) the readouts drawn larger in the layouts themselves: the HUD's own enlargement of them smaller
const HUD_BASE={standard:{y:18},vector:{y:18},digital:{y:17},vfd:{y:18},arc:{y:18,scale:89},ramp:{y:18,scale:105},dial:{y:17,scale:93},
 shift:{y:17,scale:86,read:140},logger:{y:24,scale:95},needle:{y:24,scale:98},rings:{y:25,scale:97},ribbon:{y:17,scale:85,read:105},hexagon:{y:18,scale:86},
 luxury:{y:18,scale:86},sporthud:{y:25,scale:96},classic:{y:18,scale:86},tyres:{y:24,scale:95},calm:{y:18,scale:85},gg:{y:25,scale:97},compass:{y:18,scale:86},aux:{y:18,scale:92},car:{y:18,scale:86},eco:{y:25,scale:98},fuel:{y:25,scale:98},music:{y:18,scale:100},arnav:{y:18,scale:131}};   // gauge mode: one tall box each side
// Cluster defaults per layout: the whole layout at scale %, parts at size % (Tyres & trip: 150 %, the car 110 %).
const CLUSTER_BASE={lanes:{scale:136},guide:{scale:125},tyres:{scale:130},hexagon:{scale:115},classic:{scale:118},compass:{scale:114}};   // (1.7.84) the last three: as tall as they were
// (1.7.90, the user: some like the earlier drawings better) their sizes and places, where they were other than now
const isOld=(cfg,d)=>DC.oldOn(cfg,d||'hud');
const OLD_HUD={logger:{y:18,scale:86},needle:{y:18,scale:86,read:110},rings:{y:17,scale:86,read:105},hexagon:{y:18,scale:86,read:175,rpm:140,lift:{RlReadA:[0,-20],RlReadB:[0,-30],RlReadC:[0,-20],RlReadD:[0,-30]},
  gauge:{read:140,centre:true,lift:{RlReadA:[0,-10],RlReadB:[0,-10]}}},   // gauge mode: one tall box each side
 sporthud:{y:18,scale:86},tyres:{y:18,scale:86,size:{RlCar:130,RlGear:150,RlMode:130},read:125},gg:{y:17,scale:86},eco:{y:18,scale:86},fuel:{y:18,scale:86}};
const OLD_CLUSTER={tyres:{scale:150,size:{RlCar:110}},hexagon:{},classic:{},compass:{}};
const OLD_MARK_HUD={standard:{},digital:{},dial:{},compass:{},logger:{x:382,y:24},needle:{x:326,y:78},rings:{x:352,y:24},hexagon:{x:360,y:86},classic:{},sporthud:{x:376,y:12},tyres:{x:338,y:10},gg:{},eco:{x:390,y:52},fuel:{x:338,y:20}};
function hudBase(cfg,d){const st=style(cfg,d),old=isOld(cfg,d);if(d==='cluster')return old&&OLD_CLUSTER[st]||CLUSTER_BASE[st]||{};const b=old&&OLD_HUD[st]||HUD_BASE[st]||{};return b.gauge&&auxConfig(cfg[(d||'hud')+'AuxConfig']).mode==='gauges'?Object.assign({},b,b.gauge):b;}
function baseScale(cfg,d,key){const b=hudBase(cfg,d);return (/^RlRead/.test(key)?b.read:key==='RlRpm'?b.rpm:b.size&&b.size[key])||100;}
// (1.7.15, the user: "the same shape, yet not the same size") the Pedal gauge goes where the Fuel economy gauge does, as large,
// though it has no average line above its bar: placed by that one's extent.
const fitted=(cfg,d)=>d!=='cluster'&&style(cfg,d)==='eco'?extent(Object.assign({},cfg,{hudDesign:'rl-fuel'}),d):extent(cfg,d);
function rect(cfg,face0,d){
 const face=safe(face0,d);
 const p=(d||'hud')+'RpmGauge',u=fitted(cfg,d),uw=u.x1-u.x0,uh=u.y1-u.y0,cl=d==='cluster';
 const base=cl?face0.w/1088*2:face0.w/600,m=cl?8:0,fit=Math.min(1,(face.w-m)/(uw*base),(face.h-m)/(uh*base)),cap=Math.min((face.w-m/2)/uw,(face.h-m/2)/uh);
 const k=Math.min(cap,base*fit*(cfg[p+'WidthScale']||100)/100*(hudBase(cfg,d).scale||100)/100),w=Math.round(IW*k),h=Math.round(heightOf(style(cfg,d))*k);
 const ox=(cfg[p+'OffsetX']||0)*face0.w/(cl?1088:800),oy=((cfg[p+'OffsetY']||0)+(hudBase(cfg,d).y||0))*face0.h/(cl?480:240);
 const ex=face.x+(face.w-uw*k)/2+ox,ey=face.y+(face.h-uh*k)/2+oy;
 const a=room(face0,d)||face,e=m/4,cx=Math.max(a.x+e,Math.min(a.x+a.w-e-uw*k,ex)),cy=Math.max(a.y+e,Math.min(a.y+a.h-e-uh*k,ey));
 return {x:Math.round(cx-u.x0*k),y:Math.round(cy-u.y0*k),w,h};
}
// Elements of each layout that move, size and hide on their own (Position / size), in drawing order.
// Readouts are one group on the bar layouts and one element each on the M layouts.
const ELEMENTS={
 standard:['mode','gear','alert','gauge','rpm','read'],   // (1.6.1) its rpm numberminimal:['mode','gear','alert'],wings:['mode','alert','gauge','gear'],
 digital:['mode','alert','gauge','gear','rpm','read'],vfd:['mode','alert','gauge','gear','rpm','read'],vector:['mode','gear','alert','gauge','read'],
 arc:['alert','gauge','gear','mode','readD','readA','readB','readC'],ramp:['alert','gauge','gear','mode','rpm','readA','readB','readC','readD'],dial:['gauge','readB','readC','readD','gear','mode','readA'],
 shift:['alert','gear','mode','rpm','read'],logger:['gauge','gear','mode','rpm','readA','readB','readC','readD'],needle:['gauge','gear','mode','readA','readB','readC','readD'],
 rings:['gmeter','gauge','gear','mode','rpm','read'],ribbon:['gauge','gear','mode','readA','readB','readC','readD'],
 hexagon:['gauge','alert','gear','mode','rpm','readA','readB','readC','readD'],
 sportdial:['gauge','alert','rpm','gear','mode','readA','readB','readC','readD'],
 classic:['gauge','alert','readA','readB','readC','readD'],
 luxury:['gauge','alert','rpm','gear','mode','readA','readB','readC','readD'],
 sporthud:['gauge','alert','gear','rpm','mode','readA','readB','readC','readD'],
 tyres:['car','gear','mode','readA','readB','readC','readD'],
 calm:['gauge','clock','speed','readA','readB','readC','readD'],
 vu:['gauge','readA','gear','mode','clock'],navfocus:['nav','gauge','speed','gear'],gg:['gauge','gmeter','gnow','gear','speed','rpm'],
 compass:['compass','heading','readA','readB','readC','readD'],   // (1.4.20, the user: the heading tape)
 car:['carpic','gauge','gear','mode','rpm','gmeter','readA','readB','readC','readD'],
 aux:['gauge','readA','readB','readC','readD'],   // (Readouts only, 1.3.107)
 eco:['gauge','gear','readA','readB','readC','readD'],
 fuel:['gauge','gear','readA','readB','readC','readD'],   // (1.5.46 Fuel economy gauge: the live km/L bar, the trip average Ø and the live number; the gear its own element)   // (Pedal gauge: the accelerator bar and the recuperation segment; the gear its own element)
 music:['gauge'],   // (1.6.84, the user) no gear on the layouts that have nothing to do with it (calm, aux, music; compass and classic never had one)
 none:[],   // (1.7.13, the user: "some want no layout, only the features") nothing of its own: the car's HUD, and the features on it
 lanes:['pic','speed','gear','readA','readB','readC','readD'],   // the cluster's lane picture (cluster-lanes.js); (1.7.97) its extra values
 guide:['pic','big','ahead','bottom'],   // (1.6.44, guide-face.js) four places, whatever the page
 arnav:['readA','readB','readC','readD'],   // (1.5.112) its text readouts (only in text mode: readoutCount)
   // (1.5.62, the user: no speed, no gear; 1.5.60: no rpm bar, the stock navigation as it is) the arrow is ar-nav.js   // (1.5.53 Music: the cover, the title, the artist and the source)
 mypic:['carpic','gauge','gear','mode','rpm','gmeter','readA','readB','readC','readD']};   // (My picture: the Car layout with your own GIFs)
const PART={pic:'RlPic',big:'RlBig',ahead:'RlAhead',bottom:'RlBottom',compass:'RlCompass',heading:'RlHeading',nav:'RlNav',clock:'RlClock',speed:'RlSpeed',carpic:'RlCarPic',gear:'RlGear',mode:'RlMode',alert:'RlAlert',rpm:'RlRpm',gauge:'RlGauge',read:'RlRead',readA:'RlReadA',readB:'RlReadB',readC:'RlReadC',readD:'RlReadD',gmeter:'RlGMeter',gnow:'RlGNow',temp:'RlTemp',car:'RlCar',mark:'RlMark'};
const PART_NAMES=Object.keys(PART).map(k=>PART[k]);
const LABELS={RlPic:'Picture',RlBig:'Big text',RlAhead:'Car ahead',RlBottom:'Bottom line',RlCompass:'Compass tape',RlHeading:'Heading',RlNav:'Navigation',RlClock:'Clock',RlSpeed:'Speed',RlCarPic:'Car picture',RlCar:'Car and tyres',RlTemp:'Temperature gauge',RlGear:'Gear',RlMode:'Drive mode',RlAlert:'RPM alert',RlRpm:'RPM number',RlGauge:'RPM gauge',RlRead:'Readouts',RlReadA:'Readout 1',RlReadB:'Readout 2',RlReadC:'Readout 3',RlReadD:'Readout 4',RlGMeter:'G-force meter',RlGNow:'G now',RlMark:'M mark'};
// (1.6.84, the user: the clock layout's button says Clock, the compass's Compass) what an element is where it is not what
// its usual name says; the letter by the gear is the gearbox's D / S / M, not the drive mode
const GEARBOX={mode:'Gearbox mode'},STYLE_LABELS={standard:GEARBOX,digital:GEARBOX,arc:GEARBOX,ramp:GEARBOX,dial:GEARBOX,shift:GEARBOX,logger:GEARBOX,needle:GEARBOX,rings:GEARBOX,hexagon:GEARBOX,
 lanes:{pic:'Lane lines'},classic:{gauge:'Clock'},calm:{gauge:'RPM alert'},aux:{gauge:'RPM alert'},eco:{gauge:'Pedal gauge'},fuel:{gauge:'Fuel economy gauge'},music:{gauge:'Music'},compass:{compass:'Compass'},gg:{gmeter:'G-G trail'},mypic:{carpic:'My picture'}};
/** The name of a layout's element on Position / size. */
function labelOf(cfg,d,e){if(e.id==='read'&&members(cfg,d).length)return 'All readouts';return (STYLE_LABELS[style(cfg,d)]||{})[e.id]||LABELS[e.key];}
// (1.5.112) AR navigation shows readouts in text mode only: with gauges chosen (the default, kept from another layout) none, as before
function readoutCount(cfg,d){const a=auxConfig(cfg[(d||'hud')+'AuxConfig']);return a.mode==='off'||style(cfg,d)==='arnav'&&a.mode!=='values'?0:Math.min(4,a.items.length);}
// The elements the chosen layout draws with the chosen readouts: [{id, key}].
function elements(cfg,d){
 const st=style(cfg,d);if(!st)return [];const n=readoutCount(cfg,d);
 return ELEMENTS[st].filter(id=>id==='read'?n>0:/^read[A-D]$/.test(id)?'ABCD'.indexOf(id[4])<n:true).concat(DC.markOn(cfg,d||'hud')?['mark']:[]).map(id=>({id,key:PART[id]}));
}
// (1.6.84, the user: the readouts are 1 to 4) the layouts that draw their readouts as one group (id 'read'): each one also
// has its own move, size and hide on top of the group's. Untouched they stay the one tile they were (placed()).
const READS=['readA','readB','readC','readD'];
function members(cfg,d){const st=style(cfg,d),n=st&&ELEMENTS[st].includes('read')?readoutCount(cfg,d):0;return n>1?READS.slice(0,n).map(id=>({id,key:PART[id]})):[];}
/** The elements to choose from on Position / size: those drawn, and a readout group's own ones after it. */
function parts(cfg,d){const m=members(cfg,d);return m.length?elements(cfg,d).reduce((a,e)=>a.concat(e.id==='read'?[e].concat(m):[e]),[]):elements(cfg,d);}
const ownMove=(cfg,k)=>!!(cfg[k+'OffsetX']||cfg[k+'OffsetY']||cfg[k+'Hidden']||(cfg[k+'WidthScale']||100)!==100||(cfg[k+'HeightScale']||100)!==100);
// one readout of a group: where it is in the group's place (g: {b, r}), then its own move and size round its centre
function memberRect(cfg,layout,g,b,key,d){const p=(d||'hud')+key,k=layout.w/IW,fx=g.r.w/g.b.w,fy=g.r.h/g.b.h,w=b.w*fx*(cfg[p+'WidthScale']||100)/100,h=b.h*fy*(cfg[p+'HeightScale']||100)/100;
 return {x:Math.round(g.r.x+(b.x+b.w/2-g.b.x)*fx-w/2+(cfg[p+'OffsetX']||0)*k),y:Math.round(g.r.y+(b.y+b.h/2-g.b.y)*fy-h/2+(cfg[p+'OffsetY']||0)*k),w:Math.max(1,Math.round(w)),h:Math.max(1,Math.round(h))};}
/** A part's place whatever is hidden: { b, raw (where it is set), r (kept inside the face) }, null when the layout has none. */
function partAt(cfg,layout,d,face,key){
 const p=d||'hud',st={config:cfg,rpm:0,gear:'--',aux:{}},e=parts(cfg,p).find(v=>v.key===key),b=e&&bounds(st,e.id,d);if(!b)return null;
 let raw;if(members(cfg,p).some(v=>v.key===key)){const g=partAt(cfg,layout,d,face,'RlRead');if(!g)return null;raw=memberRect(cfg,layout,g,b,key,d);}else raw=partRect(cfg,layout,b,key,d);
 return {b,raw,r:clampTo(raw,room(face,p))};}
// An element's extent in the 400x130 image, measured from a full frame (top revs, all lights lit, a wide
// gear and readouts) so it doesn't change with the live values.
function bboxCanvas(){
 const {Canvas}=kit(),probe=new Canvas(1,1),b={x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};
 const add=(x,y)=>{if(!isNum(x)||!isNum(y))return;b.x0=Math.min(b.x0,x);b.y0=Math.min(b.y0,y);b.x1=Math.max(b.x1,x);b.y1=Math.max(b.y1,y);};
 const box=(x,y,w,h)=>{add(x,y);add(x+w,y+h);};
 const pt=(cx,cy,r,a)=>add(cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180));
 const width=(t,size,o)=>{try{return probe.textWidth(String(t),size,o);}catch(e){return String(t).length*size*0.6;}};
 return {b,
  circle:(cx,cy,r)=>box(cx-r,cy-r,2*r,2*r),
  arc:(cx,cy,r0,r1,a0,a1)=>{const lo=Math.min(a0,a1),hi=Math.max(a0,a1);for(let a=lo;;a=Math.min(hi,a+2)){pt(cx,cy,r0,a);pt(cx,cy,r1,a);if(a>=hi)break;}},
  fillRect:(x,y,w,h)=>box(x,y,w,h),
  quad:(pts)=>pts.forEach(p=>add(p[0],p[1])),
  polyline:(pts,w)=>pts.forEach(p=>box(p[0]-w/2,p[1]-w/2,w,w)),
  line:(xa,ya,xb,yb,w)=>{box(xa-w/2,ya-w/2,w,w);box(xb-w/2,yb-w/2,w,w);},
  text:(t,x,y,size,c,o)=>{const w=width(t,size,o),al=o&&o.align;box(al==='center'?x-w/2:al==='right'?x-w:x,y-size*0.8,w,size*1.05);},
  textWidth:(t,size,o)=>width(t,size,o),
  picture:(f,x,y,w,h)=>box(x,y,w,h),reserve:(x,y,w,h)=>box(x,y,w,h),
 };
}
const boundsCache=new Map();
// The M mark (m-mark.js): off until shown on the layout picker, top right of the image.
const MARK={x:IW-62,y:2,w:56,h:18};
// Where each layout has room for it by default (image units); the top right elsewhere.
const MARK_AT={standard:{x:2,y:106},wings:{x:2,y:0,w:44,h:14},digital:{x:2,y:108,w:50,h:16},vfd:{x:2,y:108,w:50,h:16},vector:{x:2,y:106},
 arc:{x:2,y:2},ramp:{x:2,y:2},dial:{x:2,y:108},shift:{x:322,y:122},needle:{x:172,y:2},guide:{x:336,y:7,w:42,h:13},lanes:{x:336,y:7,w:42,h:13},
 sportdial:{x:338,y:-18},compass:{x:322,y:70},arnav:{x:172,y:14}};
// on the HUD: inside what the windscreen shows (HUD_VIEW), which the layouts' top edge is at
const FINE_MARK=['standard','digital','dial','ribbon','hexagon','classic','compass'];   // (1.7.84) drawn by rl-hud-fine.js: the same place on the cluster
const MARK_AT_HUD={standard:{x:2,y:128},digital:{x:2,y:128},dial:{x:2,y:130},compass:{x:172,y:140},ramp:{x:2,y:12},shift:{x:404,y:14},logger:{x:310,y:138},needle:{x:328,y:68},rings:{x:205,y:142},ribbon:{x:342,y:52},hexagon:{x:172,y:146},classic:{x:172,y:142},sporthud:{x:262,y:75},
 tyres:{x:236,y:145},calm:{x:338,y:10},aux:{x:338,y:16},gg:{x:310,y:143},eco:{x:2,y:28},fuel:{x:4,y:28},music:{x:382,y:26}};
// (1.8.12, the user: the CPU) asked about ten times a repaint, each time with a whole frame made only to find the answer kept
// below. Found first by the settings it depends on, and nothing else: not the rpm or any value. AR navigation (its units)
// and Animation (its picture) go on as before.
const boundsNear=new Map();
function bounds(state,id,d){
 const cfg=state.config,p=(d||'hud')==='hud'?'hud':'cluster',st=style(cfg,d),aux=cfg[p+'AuxConfig'];
 if(id==='mark'||!st||st==='arnav'||st==='car'||st==='mypic'||aux!==undefined&&typeof aux!=='string')return boundsOf(state,id,d);
 const k=id+'|'+p+'|'+st+'|'+cfg.maxRpm+'|'+cfg.redlineRpm+'|'+isOld(cfg,d)+'|'+DC.isDiesel()+'|'+language()+'|'+aux;let r=boundsNear.get(k);
 if(r===undefined){r=boundsOf(state,id,d);if(boundsNear.size>400)boundsNear.clear();boundsNear.set(k,r);}
 return r;
}
function boundsOf(state,id,d){
 if(id==='mark'){const st=style(state.config,d),old=isOld(state.config,d);return Object.assign({},MARK,MARK_AT[st]||{},d==='cluster'&&(old||!FINE_MARK.includes(st))?{}:old&&OLD_MARK_HUD[st]||MARK_AT_HUD[st]||{});}
 const cfg=state.config,f=frame(Object.assign({},state,{rpm:cfg.maxRpm,gear:'M8',flash:true,ev:null}),0,d);
 f.d=Object.assign({},f.d,{rpm:f.max,gear:8,stage:'D'});f.mode='M';f.blink=true;f.cue=Object.assign({},f.cue,{shift:true});
 f.readouts=(f.readouts||[]).map(r=>Object.assign({},r,{value:'88.88'},r.gauge?{frac:1,lo:888,hi:888}:{}));f.tyres={temp:{FL:-40,FR:-40,RL:-40,RR:-40},bar:{FL:9.9,FR:9.9,RL:9.9,RR:9.9}};f.drive='COMFORT';f.only=id;f.measure=true;   // the longest drive-mode name
 const k=JSON.stringify([id,f.opts.style,f.max,f.redline,f.readouts.map(r=>r.label+(r.gauge?'|g':'')+(f.opts.style==='arnav'?'|'+r.unit:'')),!!f.car,f.display==='cluster',f.old]);   // (1.4.14: the HUD's letters 5 % larger)
 if(boundsCache.has(k))return boundsCache.get(k);
 const cv=bboxCanvas();kit().DRAW.drawLayer(cv,f);
 const b=cv.b,r=b.x1>b.x0?{x:Math.floor(b.x0)-2,y:Math.floor(b.y0)-2,w:Math.ceil(b.x1-b.x0)+4,h:Math.ceil(b.y1-b.y0)+4}:null;
 if(boundsCache.size>200){boundsCache.clear();boundsNear.clear();}boundsCache.set(k,r);return r;
}
// Where an element lands on the HUD: the whole layout's place (rect), then the element's own move and
// size (in the image's units, sized uniformly round its centre).
function partRect(cfg,layout,b,key,d,spread){
 // (1.4.13) width and height each their own (the user: Width / Height on the HUD as on the cluster)
 const p=(d||'hud')+key,k=layout.w/IW,base=baseScale(cfg,d||'hud',key)/100,s=(cfg[p+'WidthScale']||100)/100*base,sy=(cfg[p+'HeightScale']||cfg[p+'WidthScale']||100)/100*base,ox=(cfg[p+'OffsetX']||0)+(spread?spread.x:0),oy=(cfg[p+'OffsetY']||0)+(spread?spread.y:0);
 return {x:Math.round(layout.x+(b.x+b.w*(1-s)/2+ox)*k),y:Math.round(layout.y+(b.y+b.h*(1-sy)/2+oy)*k),w:Math.max(1,Math.round(b.w*s*k)),h:Math.max(1,Math.round(b.h*sy*k))};
}
// One element painted at its own size (no resampling): {W, H, draw(state) -> Canvas}.
// The heavy dials (Sport dial, Classic dial): their RPM gauge is two cached pictures, the still face (redrawn
// only when its look changes) and the live needle over it, so a new rpm does not repaint the whole dial.
const SPLIT=['sportdial','classic'];
function nodes(state,e,d,key){
 if(typeof key==='function')key=key(e.id);
 if(e.id!=='gauge'||!SPLIT.includes(style(state.config,d)))return [{id:e.id,key,painter:partPainter(state,e.id,e.b,e.r,d)}];
 const f=frame(state,0,d),still=JSON.stringify([f.opts.style,f.old,'face',f.redline,f.max,require('./strings').language(),/ECO/.test(String(f.drive||''))?'eco':/SPORT/.test(String(f.drive||''))||!f.drive?'sport':'comfort']);
 // the Classic dial's hands (a clock) go over the gear and oil windows, as on a watch
 return [{id:'gauge.face',key:still,painter:partPainter(state,'gauge',e.b,e.r,d,'face')},{id:'gauge',key,painter:partPainter(state,'gauge',e.b,e.r,d,'live'),after:null}];
}
// Every tile of the layout in drawing order: [{id,key,painter,r}] (a tile with after: drawn after those elements).
function scene(state,layout,d,face,key){
 const out=[],late=[];placed(state,layout,d,face).forEach(e=>nodes(state,e,d,key).forEach(n=>(n.after?late:out).push(Object.assign({r:e.r},n))));
 if(style(state.config,d)==='guide'&&face){const G=require('./guide-face');if(guideOf(state).page==='go')G.edges(face.w,face.h).forEach((e,i)=>{const into=cv=>{cv.fillRect(0,0,e.w,e.h,G.COL.green);return cv;};
  out.push({id:'edge'+i,key:'edge',r:{x:face.x+e.x,y:face.y+e.y,w:e.w,h:e.h},painter:{W:e.w,H:e.h,into,draw:()=>{const {Canvas}=kit(),cv=new Canvas(e.w,e.h);cv.clear([0,0,0,0]);return into(cv);}}});});}
 late.forEach(n=>{let at=-1;out.forEach((o,i)=>{if(n.after.includes(o.id)||o.id===n.id+'.face')at=Math.max(at,i);});out.splice(at+1,0,n);});   // (hidden: right over its own face)
 return out;
}
function partPainter(state,id,b,r,d,sel){
 if(id==='mark'){const into=cv=>{require('./m-mark').drawMark(cv,r.w/2,0,r.w,r.h);return cv;};return {W:r.w,H:r.h,into,draw:()=>{const {Canvas}=kit(),cv=new Canvas(r.w,r.h);cv.clear([0,0,0,0]);return into(cv);}};}
 // draw(v): a new transparent canvas with the element; into(cv,v): the same, drawn on a cleared canvas of that size
 // (the render cache's tile, without an extra canvas and copy each time the element changes).
 const into=(cv,v)=>{if(id==='alert'&&v.ev)return cv;const {DRAW}=kit(),k=r.w/b.w,ky=r.h/b.h,f=frame(v,0,d);f.only=id;f.sel=sel;DRAW.drawLayer(DRAW.scaled(cv,k,-b.x*k,-b.y*ky,ky),f);return cv;};
 return {W:r.w,H:r.h,into,draw:v=>{const {Canvas}=kit(),cv=new Canvas(r.w,r.h);cv.clear([0,0,0,0]);return into(cv,v);}};
}
// The visible elements with their places: [{id, key, b, r}].
function clampTo(r,face){if(!face)return r;const w=Math.min(r.w,face.w),h=Math.min(r.h,face.h),s=Math.min(w/r.w,h/r.h),W=Math.max(1,Math.round(r.w*s)),H=Math.max(1,Math.round(r.h*s));
 return {x:Math.max(face.x,Math.min(face.x+face.w-W,r.x)),y:Math.max(face.y,Math.min(face.y+face.h-H,r.y)),w:W,h:H};}
// face: the visible area; a moved or enlarged element is kept inside it.
function placed(state,layout,d,face0){
 const cfg=state.config,p=d||'hud',face=room(face0,d||'hud'),band=safe(face0,d||'hud'),wholeMoved=!!(cfg[p+'RpmGaugeOffsetX']||cfg[p+'RpmGaugeOffsetY']||hudBase(cfg,p).y);
 // Unmoved, an element stays in the default band; moved, anywhere on the HUD picture.
 const list=elements(cfg,d).filter(e=>!DC.partHidden(cfg,p,e.key)).map(e=>({e,b:bounds(state,e.id,d)})).filter(v=>v.b);
 // Readouts enlarged by the layout's default grow apart from their group centre, so they do not overlap.
 // (centre: from the layout's middle, so one readout alone keeps its side, as Hexagon's gauge boxes)
 const reads=list.filter(v=>/^RlRead/.test(v.e.key)),mid=hudBase(cfg,p).centre,f=reads.length>1||mid&&reads.length?baseScale(cfg,p,'RlRead')/100:1;
 const C=mid?{x:IW/2,y:reads.reduce((a,v)=>a+v.b.y+v.b.h/2,0)/reads.length}:reads.length?{x:reads.reduce((a,v)=>a+v.b.x+v.b.w/2,0)/reads.length,y:reads.reduce((a,v)=>a+v.b.y+v.b.h/2,0)/reads.length}:null;
 const lift=hudBase(cfg,p).lift||{};
 const out=list.map(({e,b})=>{const L=Array.isArray(lift[e.key])?lift[e.key]:[0,lift[e.key]||0],spread=f!==1&&/^RlRead/.test(e.key)?{x:(b.x+b.w/2-C.x)*(f-1)+L[0],y:(b.y+b.h/2-C.y)*(f-1)+L[1]}:L[0]||L[1]?{x:L[0],y:L[1]}:null;
  return Object.assign({b,r:clampTo(partRect(cfg,layout,b,e.key,d,spread),wholeMoved||cfg[p+e.key+'OffsetX']||cfg[p+e.key+'OffsetY']?face:band)},e);});
 const m=members(cfg,p),at=m.length?out.findIndex(v=>v.id==='read'):-1;if(at<0||!cfg[p+'RlReadSplit']&&!m.some(v=>ownMove(cfg,p+v.key)))return out;
 const g=out[at];out.splice.apply(out,[at,1].concat(m.filter(v=>!cfg[p+v.key+'Hidden']).map(v=>{const b=bounds(state,v.id,d);return b&&Object.assign({b,r:clampTo(memberRect(cfg,layout,g,b,v.key,d),face||g.r)},v);}).filter(Boolean)));
 return out;
}
// (1.5.97, probe-8: 'hud music.time' about once a second on every layout) the song only in the key of the Music layout, the one that draws it
// (1.6.44) Route & standstill: the revs count only while driving, in the steps its bottom line draws
const guideRevs=f=>{const G=require('./guide-face');return G.moving(f.guide)?G.revs(f):null;};
const musicKey=f=>f.opts.style==='music'?f.music:null;
// (1.8.13) Music and No layout draw no readouts: theirs repaint nothing
const readsKey=f=>['music','none'].includes(f.opts.style)?null:f.readouts;
// (1.6.84, the user) the layouts without a gear or a mode word: the drive mode is a colour in them (rl-hud-x.js modeCol)
const tyreKey=f=>f.opts.style!=='tyres'?[]:['FL','FR','RL','RR'].map(w=>{const t=(f.tyres.temp||{})[w],b=(f.tyres.bar||{})[w];return [isNum(t)?Math.round(t):null,isNum(b)?Math.round(b*14.5038):null];});
const MODE_COLOUR=['calm','music','aux','compass'];
const lanesKey=(f,id)=>{const all=id==='lanes',on=k=>all||id===k;return JSON.stringify([id,on('pic')?f.lanes.id:0,on('speed')?[f.speed,!!f.lanes.sample]:0,on('gear')?[f.d.gear,f.d.stage,f.mode]:0,all?f.readouts:/^read/.test(id)?f.readouts['ABCD'.indexOf(id[4])]||null:0,language()]);};   // what one place, or all, repaints for
function key(state,d){const f=frame(state,0,d);if(f.lanes)return lanesKey(f,'lanes');if(f.guide)return JSON.stringify(['guide',f.guide,guideRevs(f),f.d.gear,f.d.stage,f.redline,f.max,language()]);return JSON.stringify([f.opts.style,f.old,f.d,f.shift,f.redline,f.max,f.cue,f.blink,readsKey(f),f.mode,f.clock,f.car,f.speed,f.tone,f.nav,f.gg,f.heading,f.eco,musicKey(f),f.ev,MODE_COLOUR.includes(f.opts.style)?f.drive:null,f.nixie,tyreKey(f)]);}   // (clock: the Classic dial's hands; car: the G-force meter's Car picture frame)
// Each element's own key, so a tile repaints only when what it shows changes (the mode, readouts,
// temperature and G-meter do not follow the revs; the gear does on the layouts that light it towards the
// shift point, and on the others flashes at the limiter). One frame is read for all of them.
const GEAR_FOLLOWS_REVS=['ramp','classic'],gearByRevs=f=>GEAR_FOLLOWS_REVS.includes(f.opts.style)||f.old&&f.opts.style==='sportdial';   // (the earlier Sport dial's gear flashes at the change point)
function keys(state,d){
 const f=frame(state,0,d),st=f.opts.style,full=JSON.stringify([st,f.old,f.d,f.shift,f.redline,f.max,f.cue,f.blink,readsKey(f),f.mode,f.drive,f.tone,f.eco,musicKey(f),f.nixie].concat(f.ev?[f.ev]:[]));
 const base=[st,f.old,f.redline,f.max,f.drive,f.mode,f.d.gear,f.d.stage,language(),f.tone,f.nixie],memo={};
 return id=>{if(memo[id])return memo[id];let v;
  if(id==='mark')v='mark';   // always the same picture
  else if(f.lanes)v=lanesKey(f,id);
  else if(f.guide){const G=require('./guide-face'),gear=[f.d.gear,f.d.stage,f.mode];v=JSON.stringify([id,language(),G.partOf(f.guide,id),id==='pic'&&!G.moving(f.guide)?gear:id==='bottom'?[gear,guideRevs(f),f.redline,f.max]:id==='big'&&f.guide.page==='log'?[f.redline,f.max]:null]);}
  else if(id==='gauge')v=f.clock?full+JSON.stringify(f.clock):full;   // the Classic dial's hands follow the time
  else if(id==='rpm'&&st==='standard')v=JSON.stringify(base.concat([f.ev?[f.ev.word,f.ev.col]:isNum(f.d.rpm)&&f.d.rpm<9995?Math.max(0,Math.round(f.d.rpm/10)*10):null]));   // (1.6.1) only when the number shown changes
  else if(id==='alert'||id==='rpm'||id==='gear'&&gearByRevs(f))v=full;
  else if(id==='gear')v=JSON.stringify(base.concat([f.cue.shift,f.cue.limiter,f.blink],st==='gg'?[f.speed===null]:[]));   // (G-G trail: its place makes room for the speed)
  else if(id==='car')v=JSON.stringify(base.concat(tyreKey(f)));   // (1.7.60) the tyres' values as they are shown: they waited for the next gear before
  else if(id==='read')v=JSON.stringify(base.concat([f.readouts]));
  else if(/^read[A-D]$/.test(id)){const i='ABCD'.indexOf(id[4]),by=st==='arnav'?f.readouts[i^1]:null;v=JSON.stringify(base.concat([f.readouts[i]||null],by?[by.label,by.unit]:[]));}   // (1.6.100) AR navigation: how large goes by the one beside it
  else if(id==='compass'||id==='heading')v=JSON.stringify(base.concat([f.heading]));   // (Compass: the heading)
  else if(id==='gmeter'||id==='gnow')v=JSON.stringify(base.concat([f.g,f.gg||null]));   // (G-G trail: its trail and peaks)
  else if(id==='carpic')v=JSON.stringify(base.concat([f.car]));   // (the Car layout's picture: its state and frame)
  else if(id==='clock')v=JSON.stringify(base.concat([f.clock,f.tone]));
  else if(id==='nav')v=JSON.stringify(base.concat([f.nav,f.speed]));   // (Navigation focus: the turn, or the speed without one)
  else if(id==='speed')v=JSON.stringify(base.concat([f.speed,f.tone,!!f.nav]));   // (whole km/h; Navigation focus shows it beside a turn only)
  else if(id==='temp')v=JSON.stringify(base.concat([f.oil]));
  else v=JSON.stringify(base.concat([id]));
  return (memo[id]=v);};
}
// Where the Animation layout's picture is in the painted image (1.3.62, flipbook.js): {x, y, w, h} in the cluster's
// 1088 x 480 image or the HUD's 800 x 480 one, or null (not the Animation layout, its picture hidden).
const boxCache={};
function pictureBox(state,d){
 const cfg=state&&state.config;if(!cfg||state.renderRpm===false)return null;const st=style(cfg,d);if(st!=='car'&&st!=='mypic'||cfg[d+'RpmGaugeHidden'])return null;
 const ck=JSON.stringify(cfg),c=boxCache[d]||(boxCache[d]={key:null,v:null});if(c.key===ck)return c.v;c.key=ck;c.v=null;
 const face=d==='cluster'?{x:0,y:0,w:1088,h:480}:require('./layout').placement(cfg,'hud',require('./hud-draw'));
 const e=placed(state,rect(cfg,face,d),d,face).find(v=>v.id==='carpic');if(!e||!e.b||!e.r)return null;
 const X=require('./rl-hud-x'),k=e.r.w/e.b.w,ky=e.r.h/e.b.h;   // (1.4.13: width and height each their own)
 return (c.v={x:e.r.x+(X.CAR.x*X.S-e.b.x)*k,y:e.r.y+(X.CAR.y*X.S-e.b.y)*ky,w:X.CAR.w*X.S*k,h:X.CAR.h*X.S*ky});
}
module.exports={REMOVED,pictureBox,scene,VERTICAL_GAUGES,CLUSTER_BASE,GAUGE_LAYOUTS,CLUSTER_ONLY,HUD_ONLY,stylesFor,HUD_BASE,safe,room,STYLES,NAMES,IW,IH,heightOf,extent,clampTo,ELEMENTS,PART,PART_NAMES,LABELS,style,active,gearOf,readouts,frame,paint,draw,drawSized,rect,key,keys,elements,labelOf,members,parts,partAt,bounds,boundsOf,partRect,partPainter,nodes,placed};
