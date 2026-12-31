'use strict';
// (1.7.74, the user, from a mock-up: "move them all") the Car settings menu on Basic settings: every setting that is one for the
// car, whichever drive mode or BC page shows, in five groups; and the mark that says of each setting whether it is one for the car
// (all), the common one with each screen's own beside it (both), or each screen's own (own). Mixed into the settings page
// (settings-ui.js). A setting left out of phone-screens.js keys() (a screen's own features) belongs in here.
const D=require('./display-config'),ZM=require('./zoom-map'),{tr}=require('./strings');
const LIT={literal:true},RED='#ef4050',WHITE='#f3f5f7',SOFT='#c1cddd',DIM='#91a1b6',AMBER='#ffad45',GREEN='#5fcf86';
const GROUPS={cgCar:['engineProfile','powerUnit','torqueUnit','shiftGoal','carGap','bcHmi','clockZone'],cgApp:['appEnabled','driverProfiles','evening','qrLogs'],
 cgSound:['alertSounds','carPhone','musicUsbMore','carLyrics'],cgHud:['hudHideWaze','carAcc','bcStart','carRuns','clusterLaneSides','clusterMusicNone'],cgNav:['hudCarCams','carNavs','carCal','zoomMapRate','zoomMapCluster']};
const SUBMENUS=Object.assign({carAll:Object.keys(GROUPS)},GROUPS),PARENT={};Object.keys(GROUPS).forEach(g=>{PARENT[g]='carAll';});
// only for the cluster's own screens: hidden with its menu (Hidden settings)
const CLUSTER_ONLY=['clusterLaneSides','clusterMusicNone'];
const act=(key,label)=>({key,label,type:'action'}),pick=(key,label,options)=>({key,label,type:'choice',options:options.map(o=>[o[0],tr(o[1])])}),ONOFF=[['on','On'],['off','Off']];
const ITEMS={carAll:act('carAll','Car settings'),cgCar:act('cgCar','Car and units'),cgApp:act('cgApp','App and driver'),cgSound:act('cgSound','Sounds, phone, music'),cgHud:act('cgHud','HUD and cluster'),cgNav:act('cgNav','Cameras and turn zoom map'),
 carGap:act('carGap','Lead-car distance: correction and unit'),carPhone:act('carPhone','Phone link: on / off, weather, battery'),carLyrics:act('carLyrics','Lyrics timing and fetching'),carAcc:act('carAcc','Stock ACC area'),carRuns:act('carRuns','0-100 runs'),
 carNavs:act('carNavs','Turn zoom map: navigation app'),carCal:act('carCal','Turn zoom map: calibration')};
// the choices, their words in the language now
const CHOICES={bcHmi:()=>pick('bcHmi','iDrive version',[['ID7','iDrive 7'],['ID8','iDrive 8']]),clockZone:()=>pick('clockZone','Clock time',[['utc9','UTC+9 (Korea)'],['auto','Head unit time']]),musicUsbMore:()=>pick('musicUsbMore','Centre-box USB music',ONOFF),
 bcStart:()=>pick('bcStart','BC page at the app start',[['last','The last page'],['first','Page 1']]),clusterLaneSides:()=>pick('clusterLaneSides','Side lanes on the cluster',ONOFF),
 clusterMusicNone:()=>pick('clusterMusicNone','Cluster music: a song without lyrics',[['fill','Whole cover'],['cover','Cover with the title'],['name','Title only']]),
 zoomMapRate:()=>pick('zoomMapRate','Turn zoom map: movement',[[15,'Light (15)'],[30,'Smooth (30)']]),zoomMapCluster:()=>pick('zoomMapCluster','Turn zoom map: map on the cluster',[['hide','Hidden'],['show','On']])};
const NOTES={bcHmi:['The BC pages and their order follow it.'],clockZone:['For the clock on the HUD and the cluster, and the 0-100 runs.'],musicUsbMore:['Turn it on if the music from the USB inside the centre box does not show.','The helper reads 3 more USB places, then keeps the one with the song (about 7-20 MB).'],
 bcStart:['Only where the next start of the app begins.'],zoomMapRate:['Light: less work for the car, the map moves less smoothly.'],zoomMapCluster:['Hidden is always off. On follows the cluster:','Stock shows it, a layout shows it while it gives way to Map on cluster.']};

// ---- the mark: [name, colour]
const MARKS={all:['One for the car','#6db7ff'],both:['Common + own','#5ee08f'],own:['Each its own','#ffb27a'],common:['Common','#5ee08f']};
const BOTH=['hudLamps','hudAlerts','hudPlace','hudDanger','hudLaneLines','hudHeadway','hudWeather','hourAlert','hudMusic','hudMsg','hudPdc','turn','hudCarAlerts','hudDoorAlert','hudCutin','hudVru','hudTpms','hudIce','hudWarm','hudRest','hudBattery','hudDpf','navDisplayMode','navColor','navDest','hudZoomMap','hudTrafficLight','hudLaunch','hudYieldAcc'];
const IN_CAR=new Set([].concat(Object.keys(SUBMENUS),...Object.values(SUBMENUS)));
/** Of a row: 'all', 'both' or null (nothing to say: the setup helper, the app's download). */
const scope=key=>IN_CAR.has(key)?'all':BOTH.includes(key)?'both':null;
// the screens of settings that are one for the car, and what of them has no room for the words beside the mark
const ALL_OPEN=['driver','evening','alertSounds','greetSounds','gong','qrLogs','shiftGoal','carGap','carPhone','carNavs','zoomCal'],TIGHT=['carCams','lyricsMore'];
const markWidth=(cv,kind,size)=>cv.textWidth(tr(MARKS[kind][0]),size||16,LIT)+18;
/** The mark with its left edge at x, on the line of a text at y. Returns its width. */
function mark(cv,kind,x,y,size){size=size||16;const [name,color]=MARKS[kind],w=markWidth(cv,kind,size),h=size+8,top=y-size-1;
 cv.roundRect(x,top,w,h,h/2,'#11151b');if(typeof cv.strokeRoundRect==='function')cv.strokeRoundRect(x+0.5,top+0.5,w-1,h-1,h/2,1.2,color);cv.text(tr(name),x+9,y,size,color,LIT);return w;}

module.exports=function(o){   // o: {options, notes, links}
Object.assign(o.notes,NOTES);
const M={
 carItem(key){return ITEMS[key]||CHOICES[key]&&CHOICES[key]()||null;},
 // the row of a group chosen, from the place a setting was at before
 carGo(group,key){this.selectTab(0);this.sub=group;this.focus=Math.max(0,this.keys().indexOf(key));this.changed();},
 /** Where a setting was: the way to its place now. While a mode's or a BC page's screen is set up, only said (the setup would end). */
 carLink(cv,local,label,x,y,w,h,group,key){if(this.bcEdit)this.fitText(cv,tr(label)+': '+tr('in Car settings'),x,y+h/2+7,20,SOFT,w);else this.button(cv,local,tr(label)+': '+tr('in Car settings')+' ›',x,y,w,h,()=>this.carGo(group,key),false,'go-'+key,22);},
 carValue(key,cfg){const on=x=>tr(x?'On':'Off'),val=k=>String(this.value(this.itemOf(k),cfg)),off=(name,x)=>tr(name)+' '+on(x);
  if(key==='carAll')return tr('Car, app, sounds, HUD, turn zoom map');
  if(key==='cgCar')return [val('engineProfile'),cfg.powerUnit,cfg.torqueUnit==='kgfm'?'kgf·m':'Nm',tr('Shift')+' '+val('shiftGoal'),val('bcHmi')].join(' · ');
  if(key==='cgApp')return [val('appEnabled'),off('Settings per driver',this.settings.get('driverProfiles')==='on'),off('Evening mode',!!cfg.eveningMode&&cfg.eveningMode!=='off'),off('QR',cfg.navShare==='on')].join(' · ');
  if(key==='cgSound')return [tr('Alert sounds')+' '+val('alertSounds'),off('Phone link',cfg.hudMsg==='on'),off('Centre-box USB',cfg.musicUsbMore==='on')].join(' · ');
  if(key==='cgHud')return [tr('Hide Map'),tr('Stock ACC area'),tr('BC page at the app start'),tr('0-100 runs')].join(' · ');
  if(key==='cgNav')return [tr('Speed cameras'),tr('Navigation app'),tr('Calibration')].join(' · ');
  if(key==='carGap')return this.gapText(cfg)+' · '+tr('Unit')+' '+tr(this.gapUnit(cfg)[1]);
  if(key==='carPhone')return cfg.hudMsg==='on'?[tr('On'),off('Weather',cfg.linkWeather==='on'),off('Phone battery',cfg.linkBattery==='on')].join(' · '):tr('Off');
  if(key==='carLyrics'){const ms=cfg.lyricsShift||0;return ms?(Math.abs(ms)/1000).toFixed(1)+' '+tr(ms<0?'s earlier':'s later'):tr('As it came');}
  if(key==='carAcc'){const r=D.accRect(cfg);return r.x+', '+r.y+' · '+r.w+' × '+r.h;}
  if(key==='carRuns')return cfg.launchBest>0?tr('best')+' '+cfg.launchBest.toFixed(2)+' s':tr('none yet');
  if(key==='carNavs')return Object.keys(ZM.LINKS).map(l=>tr(ZM.LINKS[l])+': '+tr(ZM.NAMES[ZM.navOf(cfg,l)])).join(' · ');
  if(key==='carCal')return tr('Zoom and place for each app');
  if(CHOICES[key]){const c=o.options(this.itemOf(key),cfg).find(x=>x[0]===cfg[key]);return c?c[1]:tr('Check required');}
  return null;},
 /** A row pressed: true when it is one of these. */
 carOpen(key){if(CHOICES[key]){this.open=key;this.choice=Math.max(0,o.options(this.itemOf(key),this.config()).findIndex(x=>x[0]===this.config()[key]));return true;}
  if(key==='carGap'||key==='carNavs')this.open=key;
  else if(key==='carPhone'){this.shareIndex=0;this.settings.set('msgPageUntil',Date.now()+30*60000);this.open='carPhone';}
  else if(key==='carLyrics'){this.clearArmed=null;this.open='lyricsMore';}
  else if(key==='carRuns')this.open='launch';
  else if(key==='carCal')this.openZoomCal();
  else if(key==='carAcc'){this.accReturn=true;this.openLayout('features','Acc');}
  else return false;return true;},

 // ---- the lead car's distance
 gapText(cfg){const c=typeof cfg.hudHeadwayCorrection==='number'?cfg.hudHeadwayCorrection:-2;return (c<0?'-':'')+Math.abs(c).toFixed(1)+' m';},
 gapUnit(cfg){const U=[['auto','Auto'],['1','1 m'],['2','1/2 m'],['4','1/4 m'],['8','1/8 m']];return U.find(u=>u[0]===(cfg.hudHeadwayGapUnit||'auto'))||U[0];},
 drawCarGap(cv,cfg,targets){const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},c=typeof cfg.hudHeadwayCorrection==='number'?cfg.hudHeadwayCorrection:-2,step=d=>set('hudHeadwayCorrection',Math.max(-3,Math.min(0,c+d))),hh=this.liveState&&this.liveState.headway,now=this.gapUnit(cfg)[0];
  cv.text(tr(ITEMS.carGap.label),100,126,32,RED,LIT);
  // (1.3.91) the car measures from its sensor behind the windscreen; 0 to -3 m, -2 m by default
  cv.text(tr('Distance correction'),100,188,24,WHITE,LIT);this.button(cv,local,'−',440,150,110,60,()=>step(-0.5),false,'headway-correction-less');cv.text(this.gapText(cfg),660,192,32,'#ffffff',{align:'center',literal:true});this.button(cv,local,'+',770,150,110,60,()=>step(0.5),false,'headway-correction-more');
  // (1.6.38) the radar gap's unit: Auto (1/8 m on a car that ever sent gapX, else 1/4 m) or chosen
  cv.text(tr('Radar distance unit (gap)'),100,268,24,WHITE,LIT);[['auto','Auto'],['1','1 m'],['2','1/2 m'],['4','1/4 m'],['8','1/8 m']].forEach((u,i)=>this.button(cv,local,tr(u[1]),440+i*176,230,166,60,()=>set('hudHeadwayGapUnit',u[0]),now===u[0],'headway-unit-'+u[0]));
  cv.text(now==='auto'?tr(hh&&hh.fineSeen?'Auto: gapX received, so 1/8 m':'Auto: no gapX, so 1/4 m'):tr('Chosen: gap ×')+' '+this.gapUnit(cfg)[1].replace(' m',''),440,322,18,'#5ee08f',LIT);
  cv.text(tr('See if the distance in brackets is right; the rest with the distance correction'),100,364,20,SOFT,LIT);cv.text(tr('Now')+': '+this.headwayValue(cfg),100,400,20,AMBER,LIT);
  const r=hh&&hh.raw||{},f=v=>v===null||v===undefined?'-':String(v);cv.text(tr('From the car')+': '+tr('received')+' '+(hh&&hh.received||0)+' · gap '+f(r.gap)+(typeof r.gapM==='number'?' ('+r.gapM.toFixed(1)+' m)':'')+' · gapX '+f(r.gapX),100,428,16,DIM,LIT);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);},

 // ---- the phone link itself: on / off, the QR and the digits, what of the phone is no feature of a screen
 drawCarPhone(cv,cfg,targets){const local=[],set=(k,v)=>{this.settings.set(k,v);this.changed();},on=cfg.hudMsg==='on',x=this.liveState&&this.liveState.navShare,m=x&&x.msg,r=m&&m.roller,p=this.liveState&&this.liveState.phoneLink;
  cv.text(tr('Phone link'),100,126,32,RED,LIT);
  [['off','Off'],['on','On']].forEach((q,i)=>this.button(cv,local,tr(q[1]),84+i*186,146,176,56,()=>{if(q[0]==='off'&&on)this.settings.set('planClearAt',Date.now());set('hudMsg',q[0]);},(cfg.hudMsg||'off')===q[0],'msg-'+q[0]));
  cv.text(tr('Taken from the phone'),100,232,20,WHITE,LIT);
  // the weather switched on: its badge too, if that is off (it can be switched off again under Weather)
  o.links.filter(l=>/^link(Weather|Battery)$/.test(l[0])).forEach((l,i)=>this.button(cv,local,tr(l[1]),84+i*236,244,226,56,()=>{const to=cfg[l[0]]==='on'?'off':'on';if(l[0]==='linkWeather'&&to==='on'&&(cfg.hudWeather||'off')==='off')this.settings.set('hudWeather','always');set(l[0],to);},on&&cfg[l[0]]==='on','link-'+l[0].slice(4).toLowerCase()));
  [tr('Weather: now, rain and snow ahead. The car\'s rough place goes to Open-Meteo. Battery: once at 15 %'),tr('Android: connect the phone to the car\'s Wi-Fi, scan the QR, install the app, press Connect')].forEach((l,i)=>this.fitText(cv,l,100,328+i*26,18,SOFT,1010));
  let why='';if(on)why=this.pageQr(cv,local,'msg#k='+(m&&m.key||''),'msg',!!(m&&m.key));
  const old=on&&!why&&!m,ago=v=>v<60000?tr('just now'):this.agoText(Date.now()-v),heard=p&&typeof p.age==='number'&&p.age<600000?[tr('Phone connected')].concat(cfg.linkWeather!=='on'?[]:typeof p.weather==='number'?[tr('Weather')+' '+ago(p.weather)]:[tr('no weather yet')],typeof p.battery==='number'?[tr('Phone battery')+' '+p.battery+'%']:[]).join(' · ')+' · ':'',
   say=!on?tr('Turn it on to see the QR.'):old?tr('Lead-car helper 0.15.0 needed (update the app in the Store)'):why||(!m.on?tr('opening the page'):heard+tr('Received')+' '+(m.count||0)+(m.bad?' · '+tr('not paired')+' '+m.bad:'')+' · '+tr('Roller')+' '+(r&&r.rx?r.rx:r&&r.child==='registered'&&r.avail!==false?tr('waiting'):tr('not available in this car')));
  cv.text(say,100,392,19,AMBER,LIT);
  if(on&&m&&m.gate===false)cv.text(tr('The car\'s own list may open with the roller too (Controller gate 1.3.0 not found).'),100,418,16,DIM,LIT);
  // (1.6.91, the user) without the QR: the digits for the phone app's Find the car (helper 0.15.14, pair.js)
  const dg=on&&!why&&m&&m.key&&m.digits;
  if(dg){cv.text(tr(dg.paired?'Phone registered':dg.code?'No QR? Find the car in the phone app, then type':'Wrong too often: open this screen again'),790,178,18,dg.paired?GREEN:SOFT,{align:'center',literal:true});
   if(dg.code)cv.text(dg.code.slice(0,3)+' '+dg.code.slice(3),790,246,60,'#ffffff',{align:'center',literal:true,font:'bold'});}
  this.button(cv,local,tr('KakaoTalk, texts, calls: in HUD lamps')+' ›',84,448,560,64,()=>{this.selectTab(0);this.sub='hudLamps';this.focus=Math.max(0,this.keys().indexOf('hudMsg'));this.activate();},false,'phone-kinds',22);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);},

 // ---- the turn zoom map: which navigation app each connection has (its calibration goes by it)
 drawCarNavs(cv,cfg,targets){const local=[];cv.text(tr(ITEMS.carNavs.label),100,126,32,RED,LIT);
  Object.keys(ZM.LINKS).forEach((l,r)=>{const y=160+r*96;cv.text(tr(ZM.LINKS[l]),100,y+42,24,WHITE,LIT);D.ZOOM_NAVS.forEach((n,i)=>this.button(cv,local,tr(ZM.NAMES[n]),400+i*228,y,218,64,()=>{this.settings.set(l==='C'?'zoomMapNavC':'zoomMapNavA',n);this.changed();},ZM.navOf(cfg,l)===n,'navs-'+l+'-'+n,26));});
  cv.text(tr('The app you guide with on each connection: the map is cut out with that app\'s calibration.'),100,384,20,SOFT,LIT);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);},
 openZoomCal(){const z=this.liveState&&this.liveState.zoomMap;if(z&&z.link)this.settings.set('zoomMapLink',z.link);this.open='zoomCal';this.choice=0;},

 // ---- the marks
 scopeOpen(){const k=this.open;return k?ALL_OPEN.includes(k)||TIGHT.includes(k)||IN_CAR.has(k)||k==='launch'&&!!this.sub?'all':null:null;},
 // a screen of these: the mark at the right of its title's line, with what it means where there is room
 scopeNote(cv){if(this.bcEdit&&this.open!=='lyricsMore')return;const plain={launch:'0-100 screen',accHud:'HUD · give way to ACC',hourAlert:'On the hour'}[this.open];
  // (0-100 with Car settings' own title: its runs)
  if(plain&&!this.sub||this.open==='hourAlert'){mark(cv,'both',100+cv.textWidth(tr(plain),32,LIT)+20,122);return;}
  if(this.scopeOpen()!=='all')return;const words=!TIGHT.includes(this.open),s=tr('The same in every drive mode and BC page'),w=words?cv.textWidth(s,18,LIT)+12:0;
  if(this.open==='launch'){mark(cv,'all',100+cv.textWidth(tr(ITEMS.carRuns.label),32,LIT)+20,122);return;}
  if(!words){if(this.open==='carCams')mark(cv,'all',100+cv.textWidth(tr('Speed cameras'),32,LIT)+20,122);else if(this.open==='lyricsMore')mark(cv,'all',1536-markWidth(cv,'all'),124);return;}
  if(this.open==='carPhone'&&this.config().hudMsg==='on'||this.open==='qrLogs'&&this.config().navShare==='on'){mark(cv,'all',100+cv.textWidth(tr(this.open==='qrLogs'?'QR log collection':'Phone link'),32,LIT)+20,122);return;}   // the QR is there
  const y=this.open==='zoomCal'?430:124;cv.text(s,1536,y,18,SOFT,{literal:true,align:'right'});mark(cv,'all',1536-w-markWidth(cv,'all'),y);},
 // under the first tab's rows: what the marks mean
 scopeLegend(cv){const x=100+Math.max(...['all','both','own'].map(k=>markWidth(cv,k,18)))+18;[['all','One in the car: the same in every drive mode and BC page'],['both','The common one, and a drive mode or BC page set apart keeps its own'],['own','Each drive mode and BC page has its own (HUD and cluster display setting)']].forEach(([k,s],i)=>{mark(cv,k,100,424+i*34,18);cv.text(tr(s),x,424+i*34,19,SOFT,LIT);});}
};
return M;
};
Object.assign(module.exports,{SUBMENUS,PARENT,CLUSTER_ONLY,MARKS,scope,mark,markWidth});
