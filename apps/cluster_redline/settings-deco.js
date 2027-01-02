'use strict';
// (1.7.9, the user, from mock-ups: "design, features and places in one place, each screen by itself") the HUD's and the cluster's
// settings tab: first which screen (every mode's common one, a drive mode, a BC page), then that screen's own menu with its picture
// and a button for each thing. Mixed into the settings page (settings-ui.js). Each button's screen is a setup of its own (bcEdit:
// begun by decoBegin, saved by bcSave), back in the menu when it ends. What a drive mode keeps: mode-own.js (the HUD: what
// differs from the common screen), the whole screen for the cluster, which has no common one to choose.
const D=require('./display-config'),RL=require('./redline-hud'),HUD=require('./hud-draw'),CLUSTER=require('./draw'),BC=require('./bc-follow'),BF=require('./bc-features'),PS=require('./phone-screens'),MF=require('./mode-fav'),SP=require('./spread'),AB=require('./arrange-boxes');
const {ModeOwn,layoutKeys,valueOf}=require('./mode-own'),{tr}=require('./strings');
const MODES={sport:'Sport',comfort:'Comfort',eco:'Eco',other:'Other modes'},ARM_MS=4000,LIT={literal:true},RED='#ef4050',WHITE='#f3f5f7',SOFT='#b8c5d4',DIM='#8d97a4',AMBER='#ffad45',GREEN='#7be08a';
// the features by the settings they are made of, for "what is different"; the longest beginning counts
const NAMES=[['hudTurnBlind','Blind spot'],['hudTurn','Turn signals'],['hudDoor','Door-open warning'],['hudHeadway','Headway'],['hudLane','Lanes'],['hudLanes','Navigation'],['hudLaunch','0-100 screen'],['hudLight','Traffic light'],['hudTrafficLight','Traffic light'],['hudYieldAcc','Give way to ACC'],['hudZoomMap','Turn zoom map'],['hudWeather','Weather'],['hudWarm','Engine warm-up'],
 ['hudDanger','Danger alerts'],['hudTpms','Danger alerts'],['hudIce','Danger alerts'],['hudRest','Danger alerts'],['hudBattery','Danger alerts'],['hudDpf','Danger alerts'],['hudCutin','Danger alerts'],['hudVru','Danger alerts'],['hudMusic','Music'],['music','Music'],['hudPdc','Parking radar'],['hudMsg','Phone call / message'],['linkKakao','KakaoTalk'],['linkSms','Text'],['linkTel','Call'],['hudCarAlert','Vehicle alerts'],['hudBadgeBox','Weather'],['nav','Navigation'],['hudNav','Navigation'],['hudText','Navigation'],['hudThen','Navigation'],['hudDest','Navigation']];
const nameOf=k=>{let best=null;NAMES.forEach(n=>{if(k.indexOf(n[0])===0&&(!best||n[0].length>best[0].length))best=n;});return best?best[1]:'Other settings';};
// the part of the arrange screen a setting belongs to
const PART_OF=[['hudWarm','Danger'],['hudTpms','Danger'],['hudIce','Danger'],['hudRest','Danger'],['hudBattery','Danger'],['hudDpf','Danger'],['hudCutin','Danger'],['hudVru','Danger'],['hudTrafficLight','Light'],['hudYieldAcc','Acc'],['linkKakao','Kakao'],['linkSms','Sms'],['linkTel','Tel'],['hudMsg','Msg'],['hudTurnSignals','Turn'],['hudTurnStyle','Turn'],['hudTurnColor','Turn']].concat(AB.FEATURE_PARTS.map(p=>[p.prefix,p.key]));
const partOf=k=>{let best=null;PART_OF.forEach(n=>{if(k.indexOf(n[0])===0&&(!best||n[0].length>best[0].length))best=n;});return best?best[1]:null;};
// (1.7.72, the user: "who does not use the common screen can set the details in the phone app only") the features' own screens, opened
// while a mode's or a BC page's screen is set up, so what is chosen there is kept with it: [name, screen, on(cfg)]; on null: nothing to
// switch. (1.7.91, the user) all that a screen keeps by itself is here: the turn zoom map and On the hour too (followed until
// changed here: bc-features.js FOLLOW), and giving way to ACC and the 0-100 screen, which were on the HUD's first screen
const on=k=>c=>c[k]==='on',notOff=k=>c=>!!c[k]&&c[k]!=='off',DETAILS=[
 ['Navigation',[['Navigation display','navMode',c=>c.hudNavigationEnabled!==false],['Navigation colours','navColor',null],['Then · destination','navDest',null],['Traffic light','light',c=>c.hudTrafficLight!=='off'],['Turn zoom map','zoomMap',on('hudZoomMap')]],'Others',[['Give way to ACC','accHud',c=>c.hudYieldAcc!=='off'],['0-100 screen','launch',on('hudLaunch')]]],
 ['Lamps',[['Lane lines','laneLines',on('hudLaneLines')],['Headway','headway',notOff('hudHeadway')],['Weather','weather',notOff('hudWeather')],['Music','music',notOff('hudMusic')],['Parking radar','pdc',on('hudPdc')],['Turn signals','turn',c=>c.hudTurnSignals==='on'||c.hudTurnBlindSpot==='on'],['Phone link','msg',on('hudMsg')],['On the hour','hourAlert',c=>c.hourClock!=='off'||c.soundHour==='on']]],
 // (1.7.93, the user: which alerts the overlap setting is for was not seen) the danger alerts in a row of their own, apart from the others
 ['Danger alerts',[['Cut-in','hudCutin',c=>c.hudCutin!=='off'],['Pedestrian / cyclist','hudVru',c=>c.hudVru!=='off'],['Tyre pressure','tpms',on('hudTpms')],['Ice warning','ice',c=>c.hudIce==='on'||c.hudIceCold==='on'],['Engine warm-up','warm',on('hudWarm')],['Rest alert','rest',on('hudRest')],['Battery low','battery',on('hudBattery')],['DPF regeneration','dpf',on('hudDpf')]]],
 ['Alerts',[['Vehicle alerts','carAlerts',c=>c.hudCarAlerts!=='off'],['Door-open warning','door',c=>c.hudDoorAlert!=='off']]]];
const hmiOf=cfg=>cfg.bcHmi==='ID8'?'ID8':'ID7';

const CAR=require('./settings-car');
// (1.7.88, the user, from a mock-up) the colours of the marks (settings-car.js) for what a card says too: the common screen filled
// dark green, a screen of its own orange. A screen from the phone by the name it has there, changed in the car since: said
const COMMON=CAR.MARKS.common[1],OWN=CAR.MARKS.own[1],named=(from,mod,color)=>[from,color,{phone:from!==tr('Received screen'),mod:!!mod}];
module.exports=function(o){   // o: {effective(raw), defaults, defaultOf(schema,k), designName(cfg,d), jam, options, waze, cached, vector}
const M={
 // ---- the values of a screen
 modeOwn(){return this._modeOwn||(this._modeOwn=new ModeOwn(layoutKeys(this.settings.schema,o.defaults),this.featKeys(),k=>o.defaultOf(this.settings.schema,k)));},
 decoKeys(d){return this.modeEditKeys(d).concat(d==='hud'?this.featKeys().concat('arrangeWas'):[]);},
 // the common screen's settings, also while the display shows a BC page or a screen is being set up
 commonRaw(d){const kept=BC.keptOf(this.settings)[d]||{},e=this.bcEdit,raw=e&&e.kind!=='common'&&(e.display==='hud'?'hud':'cluster')===d?e.raw:null;return k=>k in kept?kept[k]:raw&&k in raw?raw[k]:this.settings.get(k);},
 modeWhole(e){return !!(e.screen&&(e.screen.features||e.from));},   // saved whole, features too: follows nothing
 // (1.7.26, the user: a mode set up by itself is wholly apart) the HUD modes kept as differences from the common screen (1.7.9 to
 // 1.7.25) or as a layout alone (before 1.7.4) are kept whole, as they show now, before the common screen can be changed under them
 modesApart(){const text=this.settings.get('hudModeSetup')||'';if(this.bcEdit||text===this._apart)return;this._apart=text;if(text.indexOf('"over"')<0&&text.indexOf('"screen"')<0)return;
  const now=D.modeSetup(this.config(),'hud'),of=D.MODE_GROUPS.filter(g=>!this.modeWhole(now[g])&&(now[g].over||now[g].screen));if(!of.length)return;
  const made={};of.forEach(g=>{const v=this.decoValues({d:'hud',kind:'mode',group:g}),get=k=>v[k];made[g]=Object.assign(this.screenFrom('hud',get),{features:this.featPack(get,true,BF.FOLLOW)});});
  const all=D.modeSetupCopy(this.config(),'hud');of.forEach(g=>{all[g]=Object.assign({},all[g],{screen:made[g]});delete all[g].over;});this._apart=D.modeSetupText(all);this.settings.set('hudModeSetup',this._apart);},
 // a screen's settings {key: value}, every key of decoKeys. t: {d, kind: 'common' | 'mode' | 'bc', group, hmi, page}
 decoValues(t){const d=t.d,com=this.commonRaw(d),of=k=>o.defaultOf(this.settings.schema,k);let v={};this.decoKeys(d).forEach(k=>{v[k]=valueOf(com,k,of);});
  const feats=own=>{if(own&&d==='hud')Object.assign(v,BF.unpack(own,this.featKeys(),of),{arrangeWas:own.was||'{}'});};
  if(t.kind==='mode'){const e=D.modeSetup(this.config(),d)[t.group];if(e.screen){Object.assign(v,D.screenValues(e.screen,d));feats(e.screen.features);}else if(e.over)v=this.modeOwn().lay(v,e.over);}
  if(t.kind==='bc'){const s=this.decoPage(t);if(s.kind==='redline'){const was=v;v=Object.assign({},was,s.design?this.designSwitch(s.design,d,k=>was[k]):null);if(s.aux)v[d+'AuxConfig']=s.aux;if(s.alert)v[d+'AlertStyle']=s.alert;
   if((s.design==='rl-music'||s.design==='rl-lanes')&&s.look)v[D.lookKey(d,s.design)]=s.look;if(d==='cluster')v.clusterLaneSidesOwn=D.lookOf(s).sides||'';Object.keys(s.layout||{}).forEach(k=>{if(k.indexOf(d)===0&&D.layoutKey(k))v[k]=s.layout[k];});feats(s.features);}}
  return v;},
 // as the background app reads them
 decoCfg(v){const raw={};Object.keys(o.defaults).forEach(k=>{raw[k]=k in v?v[k]:this.settings.get(k);});return o.effective(raw);},
 decoPage(t){return BC.pagesOf(this.settings.get(BC.PAGES_KEY[t.d]),t.hmi,t.d)[t.page];},
 // the features (their names) and what else a HUD mode has different from the common screen now
 decoDiff(t){const v=this.decoValues(t),c=this.modeOwn().changes(k=>v[k],this.commonRaw('hud')),names=[];if(c.design)names.push('Its design');if(c.aux)names.push('Extra values');if(c.layout.length)names.push('Layout place');
  c.feats.forEach(k=>{const n=nameOf(k);if(names.indexOf(n)<0)names.push(n);});return {names,feats:c.feats,layout:c.layout,design:c.design,aux:c.aux};},
 // ---- a setup of one thing of that screen
 decoBegin(){const t=this.deco,d=t.d,f=this.bcFollow;
  if(t.kind==='mode'){this.modeEdit(d,t.group);return;}
  if(t.kind==='bc'){const raw=this.rawNow(d),v=this.decoValues(t);this.bcBegin(t.hmi,t.page,d,this.decoPage(t));Object.assign(this.bcEdit,{raw,start:v});this.decoShow(d,v);return;}
  const snap=this.bcSnap(d),begin=this.featBegin(d,null,snap);o.acc.forEach(k=>{snap[k]=BC.valueOf(this.settings,k);});const bc=!!(f&&f.nowOn(d)),step=f?f.current():null,v=this.decoValues(t);
  this.bcEdit=Object.assign({kind:'common',display:d,snap,bc,step},begin);this.editKeep(d,snap);this.decoShow(d,v);},
 rawNow(d){const raw={};this.decoKeys(d).forEach(k=>{raw[k]=this.settings.get(k);});return raw;},
 // a setting is at x already (never set: at its default)
 isNow(k,x){return x===undefined||valueOf(q=>this.settings.get(q),k,q=>o.defaultOf(this.settings.schema,q))===x;},
 decoShow(d,v){const ch={},next=q=>q in ch?ch[q]:this.settings.get(q),of=q=>o.defaultOf(this.settings.schema,q);
  for(let i=0;i<2;i++)Object.keys(v).forEach(k=>{if(v[k]!==undefined&&valueOf(next,k,of)!==v[k])ch[k]=v[k];});this.setValues(ch);},   // twice: a height never set moves with its width
 // the common screen set up: in BC mode it is kept beside the page shown, which stays
 commonSave(e){const d=e.display,all=BC.keptOf(this.settings),kept=all[d],f=this.bcFollow;
  if(!kept){this.bcEdit=null;this.setValues({bcEditBefore:''});return;}
  BC.commonKeys(d,this.settings).forEach(k=>{const x=BC.valueOf(this.settings,k);if(x!==undefined)kept[k]=x;});
  this.modeEditKeys(d).forEach(k=>{if(!(k in kept))kept[k]=this.settings.get(k);if(kept[k]===undefined)delete kept[k];});
  const back={bcCommon:JSON.stringify(all),bcEditBefore:''};this.bcEdit=null;this.modeEditKeys(d).forEach(k=>{const x=e.snap[k];if(x!==undefined&&!BC.isAt(this.settings,k,x))back[k]=x;});this.setValues(back);
  if(f&&f.nowOn(d)&&(!e.bc||f.current()!==e.step))f.show(d);else if(f)f.follow();},
 screenFrom(d,get){const layout={};this.bcLayoutKeys(d).forEach(k=>{const v=get(k);if(v!==undefined)layout[k]=v;});D.SWITCHES[d].forEach(k=>{layout[k]=get(k)!==false;});
  const design=get(d+'Design')||'own';return Object.assign({design,aux:get(d+'AuxConfig'),alert:get(d+'AlertStyle'),layout},D.lookOf({design,look:get(D.lookKey(d,design)),sides:get('clusterLaneSidesOwn')}));},
 // ---- the first screen: its entries, in the order the controller goes through them
 decoHome(tab){const d=tab===2?'cluster':'hud',hmi=hmiOf(this.config());return (d==='hud'?['mode-common']:[]).concat(D.MODE_GROUPS.map(g=>'mode-'+g),BC.bcOf(k=>this.config()[k],d)?['bc-sync']:[],['bc-check'],BC.PAGES[hmi].map(p=>'page-'+p[0]));},
 homeAct(key){const d=this.display(),m=/^(mode|page)-(.*)$/.exec(key),cfg=this.config();
  if(m){if(this.settings.get('decoSeen')!=='on')this.settings.set('decoSeen','on');this.decoOpen(m[1]==='page'?{d,kind:'bc',hmi:hmiOf(cfg),page:m[2]}:m[2]==='common'?{d,kind:'common'}:{d,kind:'mode',group:m[2]});return;}
  // (1.7.74) iDrive 7 / 8 and the page at the app's start: Car settings
  // (1.7.30, the user: "the first page found in the car and pressed, the BC screen should be put to it") the count to page 1 now
  if(key==='bc-sync'){if(this.bcFollow){this.bcFollow.here(BC.PAGES[hmiOf(cfg)][0][0]);this.bcSyncAt=Date.now();}}
  else if(key==='bc-check'){this.open='bcCheck';this.choice=0;if(this.bcDiag)this.bcDiag.start();}
  const i=this.keys().indexOf(key);if(i>=0&&!this.open)this.focus=i;this.changed();},
 modeState(d,g){const cfg=this.config(),e=D.modeSetup(cfg,d)[g],n=MF.numberOf(e.out);
  const cl=d==='cluster',wz=cl&&D.groupYield(cfg,g)?' · '+tr('gives way to Map on cluster'):'',mp=cl?' · '+tr(D.mapOn(e)?'map on':'map off'):'';if(n)return [tr('Favorite')+' '+n+wz,OWN];if(e.out==='bc')return [tr('BC mode')+mp,OWN];if(e.out==='comfort')return [tr('As Comfort'),d==='hud'?this.modeState(d,'comfort')[1]:DIM];
  if(e.out==='stock')return [tr(cl?'Stock':'Stock display')+mp,DIM];
  if(d==='cluster')return [o.designName(this.decoCfg(this.decoValues({d,kind:'mode',group:g})),d)+wz,SOFT];
  if(this.modeWhole(e))return e.from?named(e.from,e.mod,OWN):[tr('Own screen'),OWN];
  const k=e.screen||e.over?this.decoDiff({d,kind:'mode',group:g}).names.length:0;return k?[tr('{n} different').replace('{n}',k),OWN]:[tr('Same as common'),COMMON];},
 // (1.8.2) giving way to the map is on from the start: a page other than Stock says it only where it is off
 pageState(t){const s=this.decoPage(t),on=t.d==='cluster'&&D.pageMap(this.config(),s),mp=t.d==='cluster'&&!on?' · '+tr('map off'):'';if(s.kind==='yield')return [tr('Stock')+(mp||' · '+tr('map on')),SOFT];if(s.kind==='keep')return [tr('No change')+mp,DIM];if(s.kind==='common')return [tr('Same as common'),COMMON];
  if(t.d==='cluster')return [this.setupName(s)+mp,SOFT];if(s.from)return named(s.from,s.mod,OWN);
  return JSON.stringify(s)===JSON.stringify(BC.DEFAULT_PAGES.hud[t.hmi][t.page])?[tr('First screen'),DIM]:[tr('Own screen'),OWN];},
 setupName(s){const n=String(s.design||'');return /^rl-/.test(n)&&RL.NAMES[n.slice(3)]?tr(RL.NAMES[n.slice(3)]):tr(o.jam[s.alert==='circle'?'jam-circle':'jam-bar']);},
 pageName(t){const list=BC.PAGES[t.hmi],i=list.findIndex(p=>p[0]===t.page);return tr('{n}.').replace('{n}',i+1)+' '+tr(list[i][1]).replace(/ view$/,'');},
 // something was set before the new menu came: said once, that it is as it was
 decoNotice(){return this.settings.get('decoSeen')!=='on'&&['hudModeSetup','clusterModeSetup','bcPages','bcHudPages'].some(k=>{const v=this.settings.get(k);return !!v&&v!=='{}';});},
 fitText(cv,s,x,y,size,color,room,opt){const z=Object.assign({},LIT,opt);while(size>13&&cv.textWidth(s,size,z)>room)size--;while(s.length>4&&cv.textWidth(s,size,z)>room)s=s.slice(0,-2)+'…';cv.text(s,x,y,size,color,z);},
 // what a card's screen is, in one line: on the common screen's green, with the phone's sign before a name from there
 cardState(cv,x,y,w,[state,color,ph]){
  const full=color===COMMON,ink=full?WHITE:color,icon=ph&&ph.phone?20:0,tail=ph&&ph.mod?' · '+tr('edited'):'',tw=tail?cv.textWidth(tail,19,LIT):0,room=w-(full?40:16)-icon-tw;
  let s=state,z=19;while(z>(icon?16:13)&&cv.textWidth(s,z,LIT)>room)z--;while(s.length>2&&cv.textWidth(s,z,LIT)>room)s=s.replace(/…$/,'').slice(0,-1)+'…';
  const sw=cv.textWidth(s,z,LIT),all=icon+sw+tw,x0=x+(w-all)/2;if(full)cv.roundRect(x0-14,y-21,all+28,29,14,COMMON);
  if(!ph){this.fitText(cv,state,x+w/2,y,19,ink,w-(full?40:16),{align:'center'});return;}
  if(icon){cv.roundRect(x0,y-17,13,20,3,ink);cv.fillRect(x0+2,y-14,9,12,full?COMMON:'#11151b');}
  cv.text(s,x0+icon,y,z,ink,LIT);if(tail)cv.text(tail,x0+icon+sw,y,19,ink,LIT);},
 // (1.7.88, the user) the marks' meaning at the top right of the HUD's first screen. Returns its left edge
 homeLegend(cv){let r=1536;[['own','Kept for that screen'],['common','Follows the common one']].forEach(([k,s],i)=>{const w=Math.max(cv.textWidth(tr(s),17,LIT),CAR.markWidth(cv,k,18));r-=w+(i?26:0);CAR.mark(cv,k,r,121,18);cv.text(tr(s),r,154,17,SOFT,LIT);});return r;},
 drawHome(cv,cfg,targets){
  const d=this.display(),hud=d==='hud',hmi=hmiOf(cfg),bcOn=BC.bcOf(k=>cfg[k],d),now=bcOn&&this.bcFollow?this.bcFollow.current():null;
  const btn=(id,label,x,y,w,h,on,max)=>this.button(cv,targets,label,x,y,w,h,()=>this.homeAct(id),on,id,max);
  const card=(id,x,y,w,name,state,on)=>{btn(id,'',x,y,w,86,on);targets[targets.length-1].label=name;this.fitText(cv,name,x+w/2,y+38,25,WHITE,w-16,{align:'center',font:'bold'});this.cardState(cv,x,y+70,w,state);};
  const right=hud?this.homeLegend(cv)-24:1530,from=hud?this.commonFrom():null;
  const title=tr(hud?'HUD: which screen to change?':'Cluster: which screen to change?');cv.text(title,100,122,28,RED,LIT);
  {const x=100+cv.textWidth(title,28,LIT)+40;this.fitText(cv,hud?this.hudStatus():this.clusterStatus(),x,120,19,AMBER,right-x);}
  // (1.7.74, the user) a drive mode and a BC page each have their own; what is under them is the common one, or their own
  const own=(name,y)=>{cv.text(tr(name),100,y,19,DIM,LIT);const x=100+cv.textWidth(tr(name),19,LIT)+12;return x+CAR.mark(cv,'own',x,y,16)+16;};
  const x0=own('Drive modes',156),notice=this.decoNotice();
  if(notice||hud)this.fitText(cv,notice?tr('The menu is new. What you had set is as it was.')+(hud?' '+tr('Set the common screen first, then only the modes that differ.'):''):tr('Set the common screen first, then only the modes that differ.'),x0,156,19,notice?GREEN:SOFT,right-x0);
  const modes=(hud?['common']:[]).concat(D.MODE_GROUPS),mw=Math.floor(1452/modes.length);
  modes.forEach((g,i)=>card('mode-'+g,84+i*mw,166,mw-12,tr(g==='common'?'All modes common':MODES[g]),g==='common'?from&&from.name?named(from.name,from.mod,COMMON):[tr('Base screen'),SOFT]:this.modeState(d,g),false));
  cv.text(hmi==='ID8'?'iDrive 8':'iDrive 7',own('BC pages',294),294,19,SOFT,LIT);
  if(bcOn){const put=Date.now()-(this.bcSyncAt||0)<4000&&now===BC.PAGES[hmi][0][0];btn('bc-sync',tr(put?'Page 1 set':'The car shows page 1: match'),560,266,350,42,put,19);}
  else this.fitText(cv,tr('They show in a drive mode set to BC mode'),560,294,18,DIM,680);
  btn('bc-check',tr('BC button check'),1260,266,276,42,false,19);
  const pages=BC.PAGES[hmi],pw=Math.floor(1460/pages.length);
  pages.forEach(([key],i)=>{const t={d,kind:'bc',hmi,page:key};card('page-'+key,84+i*pw,318,pw-10,this.pageName(t),this.pageState(t),now===key);});
  // (1.7.91, the user) the 0-100 screen and giving way to ACC are in each screen's Feature settings, the common one's too
  if(hud){
   this.fitText(cv,tr('Give way to ACC and the 0-100 screen: choose a screen, then Feature settings'),100,452,19,SOFT,1090);
   const out=this.outsideStatus(cfg);if(out)this.fitText(cv,out,100,486,18,AMBER,1090);
  }else{
   this.fitText(cv,tr('The cluster cannot give way to ACC: with ACC on the car shows its Assist view in the cluster\'s centre.'),100,452,19,'#ffd84a',1090);
   const y=this.yieldStatus(cfg)||this.outsideStatus(cfg);if(y)this.fitText(cv,y,100,486,18,AMBER,1090);
  }
 },
 // ---- one screen's menu
 decoText(t){const f=t.kind==='common'?[...this.decoKeys('hud'),...o.acc].map(k=>{const x=this.commonRaw('hud')(k);return x===undefined?null:x;}):this.settings.get(t.kind==='bc'?BC.PAGES_KEY[t.d]:t.d+'ModeSetup')||'';return t.kind==='common'?JSON.stringify(f):f;},
 decoOpen(t){this.deco=t;this.open='deco';this.choice=0;this.draft=null;this.modeNote=null;this.decoArmed=null;this.arrangeUndo=null;this.screenArmed=null;
  t.text=this.decoText(t);t.sides=t.d==='cluster'?this.config().clusterLaneSides:null;if(t.kind==='common'){t.before={};const com=this.commonRaw('hud');this.decoKeys('hud').concat(o.acc).forEach(k=>{t.before[k]=valueOf(com,k,q=>o.defaultOf(this.settings.schema,q));});t.was=this.screenWas();}
  this.changed();},
 decoShown(){const t=this.deco,home=!t;this.open=home?null:'deco';this.placeDisplay=null;this.placeMode='off';this.layoutKind=null;this.draft=null;this.choice=home?0:t.choice||0;this.changed();},
 decoLeave(){const t=this.deco;this.deco=null;this.arrangeUndo=null;this.open=null;this.choice=0;if(t){const k=t.kind==='bc'?'page-'+t.page:t.kind==='common'?'mode-common':'mode-'+t.group;this.focus=Math.max(0,this.keys().indexOf(k));}this.changed();},
 // another driver: what Back, Undo and Back to before would put back is the driver's before, so the menu closes with it (their setup of
 // a screen has been kept as theirs already, bc-follow.js driverLeaves)
 driverLeaves(){this.phoneEnd();this.arrangeUndo=null;this.screenArmed=null;this.decoArmed=null;if(this.deco)this.decoLeave();},
 armed(what){return !!this.decoArmed&&this.decoArmed.what===what&&Date.now()-this.decoArmed.at<ARM_MS;},
 // pressed twice within 4 s
 arm(what){if(this.armed(what)){this.decoArmed=null;return true;}this.decoArmed={what,at:Date.now()};this.changed();return false;},
 // Back: what was changed since this menu opened is taken back, pressed twice; with nothing changed it just leaves
 decoBack(){const t=this.deco;if(!t){this.decoLeave();return;}const sides=t.sides&&this.config().clusterLaneSides!==t.sides;if(this.decoText(t)===t.text&&!sides){this.decoLeave();return;}if(!this.arm('back'))return;if(sides)this.settings.set('clusterLaneSides',t.sides);   // (1.7.88) the common side lanes too
  if(t.kind==='common'){this.setValues(this.changesTo(t.before));this.screenKeep(t.was);}else this.settings.set(t.kind==='bc'?BC.PAGES_KEY[t.d]:t.d+'ModeSetup',t.text);
  if(this.bcFollow)try{this.bcFollow.show(t.kind==='mode'?undefined:t.d);}catch(e){}this.decoLeave();},
 decoStep(open){const t=this.deco;t.choice=this.choice;this.decoArmed=null;this.arrangeUndo=null;this.decoBegin();this.draft=null;
  if(open==='place'){this.placeDisplay=t.d;this.placeMode='off';this.layoutKind=null;this.open='layout';this.layoutPart=0;this.layoutParam=0;this.choice=0;this.layoutSelected=new Set();this.sizeAxis='both';this.setPreview(true);}
  else if(open==='design'){this.open='rlDesign';this.choice=Math.max(0,o.designList(t.d,this.config()).indexOf(o.designNow(this.config(),t.d)));}
  else if(open==='featList'){this.open='featList';this.choice=0;}
  else if(open==='lyrics'){this.openLyrics();return;}
  else if(open==='laneLook'){this.openLaneLook();return;}
  else{this.open='auxMode';this.choice=this.auxChoice();}
  this.changed();},
 modeEntrySet(d,g,f){this.modeSave(d,all=>{all[g]=f(all[g]);});},
 // a HUD mode's own things gone: the common screen again, also as it changes later
 followCommon(){const t=this.deco;if(!this.arm('follow'))return;this.modeEntrySet(t.d,t.group,e=>({out:'redline'}));this.modeNote={text:'It follows the common screen again',good:true,at:Date.now()};this.changed();},
 // (1.7.88, the user: "the BC pages take all modes common too, and one that is changed is its own") a page of the HUD follows the common
 // screen, also as it changes later. What was made on it is kept beside and is back with Its own screen; one never made starts
 // as the common screen is now
 pageKind(t,kind){this.modeNote=null;const own=()=>{const v=this.decoValues(t),get=k=>v[k];return Object.assign(this.screenFrom(t.d,get),{features:this.featPack(k=>k in v?v[k]:this.settings.get(k),true,BF.FOLLOW)});};
  this.pageSet(t,s=>Object.assign({},s,t.d==='hud'&&kind==='redline'&&!s.design?own():null,{kind}));},
 pageSet(t,f){const pk=BC.PAGES_KEY[t.d],all=BC.parse(this.settings.get(pk),{});all[t.hmi]=all[t.hmi]||{};const next=f(this.decoPage(t));if(next)all[t.hmi][t.page]=next;else delete all[t.hmi][t.page];this.settings.set(pk,JSON.stringify(all));if(this.bcFollow)try{this.bcFollow.show(t.d);}catch(e){}this.changed();},
 // back to what it was before a screen was taken over from the phone
 beforeTaken(){const t=this.deco;if(t.kind==='common'){this.screenBack();return;}if(!this.arm('taken'))return;
  if(t.kind==='mode')this.modeEntrySet(t.d,t.group,e=>Object.assign({out:'redline'},e.was,e.waze?{waze:e.waze}:null));else this.pageSet(t,s=>s.was&&s.was.kind?s.was:null);
  this.modeNote={text:'Back as before',good:true,at:Date.now()};this.changed();},
 // the common screen as it is where it shows: with its RPM, also while no drive mode shows it yet
 shownCfg(t){return this.decoCfg(Object.assign(this.decoValues(t),{hudModeSetup:JSON.stringify({sport:{out:'redline'},comfort:{out:'redline'},eco:{out:'redline'},other:{out:'redline'}})}));},
 // the suggested arrangement for the common screen; pressed again: as before it
 decoArrange(){if(this.arrangeUndo){const v=this.arrangeUndo;this.arrangeUndo=null;this.setValues(v);this.changed();return;}
  const v=SP.all(this.shownCfg(this.deco)),old={};Object.keys(v).forEach(k=>{old[k]=BC.valueOf(this.settings,k);if(old[k]===undefined)old[k]=o.defaultOf(this.settings.schema,k);});this.setValues(v);this.arrangeUndo=old;this.changed();},
 // (1.7.89, the user) Map on cluster's map: a mode's Redline screen gives way to it; the stock cluster with it or alone; BC mode: on no page, or
 // as each page has it; a BC page's own. mapNow: what is set for the screen open
 mapNow(t){const cfg=this.config();if(t.kind==='bc')return D.pageMap(cfg,this.decoPage(t));const e=D.modeSetup(cfg,'cluster')[t.group];return e.out==='stock'||e.out==='bc'?D.mapOn(e):D.groupYield(cfg,t.group);},
 wazeSwitch(){const t=this.deco,to=this.mapNow(t)?'off':'on';if(t.kind==='bc'){this.pageSet(t,s=>Object.assign({},s,{map:to}));return;}
  this.modeEntrySet(t.d,t.group,e=>Object.assign(e,e.out==='stock'||e.out==='bc'?{map:to}:{waze:to}));},
 // what a mode shows; (1.8.2, the user) the stock cluster or BC mode chosen anew starts with the map (without it on the stock one until 1.8.1); pressed again: kept
 outSet(d,g,out){this.modeSave(d,a=>{const e=a[g];if(d==='cluster'&&out!==e.out)delete e.map;e.out=out;});},
 // ---- the cluster: this mode's screen to other modes too
 copyOpen(){const t=this.deco;t.choice=this.choice;t.to={};this.open='copyTo';this.choice=0;this.changed();},
 copyApply(){const t=this.deco,to=D.MODE_GROUPS.filter(g=>t.to[g]);if(!to.length)return;const v=this.decoValues(t),of=k=>o.defaultOf(this.settings.schema,k),screen=this.screenFrom(t.d,k=>valueOf(q=>v[q],k,of));
  this.modeSave(t.d,all=>{to.concat(t.group).forEach(g=>{all[g].out='redline';all[g].screen=JSON.parse(JSON.stringify(screen));});});
  this.modeNote={text:tr('Copied')+': '+to.map(g=>tr(MODES[g])).join(', '),good:true,at:Date.now()};this.decoShown();},
 drawCopy(cv,cfg,targets){const t=this.deco,local=[],all=D.modeSetup(cfg,t.d),groups=D.MODE_GROUPS.filter(g=>g!==t.group);
  cv.text(tr('The same in other modes')+' · '+tr(MODES[t.group]),100,126,32,RED,LIT);
  groups.forEach((g,i)=>{const on=!!t.to[g];this.button(cv,local,(on?'✓ ':'')+tr(MODES[g]),84+i*488,170,476,90,()=>{t.to[g]=!on;this.changed();},on,'copy-'+g);this.fitText(cv,tr('Now')+': '+this.modeState(t.d,g)[0],84+i*488+238,292,19,SOFT,460,{align:'center'});});
  cv.text(tr('The design, the extra values, the places and sizes are copied. The modes chosen show the Redline app.'),100,350,22,SOFT,LIT);cv.text(tr('Giving way to Map on cluster stays as each mode has it.'),100,384,20,DIM,LIT);
  const some=groups.some(g=>t.to[g]);this.button(cv,local,tr('Copy to them'),84,448,420,64,()=>this.copyApply(),some,'copy-apply');if(!some)cv.roundRect(84,448,420,64,8,[0,0,0,140]);
  this.button(cv,local,'Back',1210,448,326,64,()=>this.back(),false,'back');this.layoutActions=local;targets.push.apply(targets,local);},
 decoName(t){return t.kind==='common'?tr('All modes common'):t.kind==='mode'?tr(MODES[t.group]):'BC '+tr('No. {n}').replace('{n}',BC.PAGES[t.hmi].findIndex(p=>p[0]===t.page)+1)+' · '+tr((BC.PAGES[t.hmi].find(p=>p[0]===t.page)||['',''])[1]);},
 auxText(cv,cfg,d,room){const a=D.auxConfig(cfg[d+'AuxConfig']);if(a.mode==='off'||!a.items.length||d==='hud'&&cfg.hudDesign==='rl-arnav'&&a.mode!=='values')return tr('None');const l=a.items.map(k=>tr(D.LABELS[k]));let s=l.join(' · '),n=l.length;while(n>1&&cv.textWidth(s,20,{font:'bold',literal:true})>room)s=l.slice(0,--n).join(' · ')+' +'+(l.length-n);return s;},
 // its picture: the HUD as it shows (first-setup.js), or the cluster's design
 decoPicture(cv,t,cfg,x,y,w,h){cv.roundRect(x,y,w,h,8,'#07090b');if(t.d==='hud'){this.drawScreenPicture(cv,null,cfg,x+4,y+4,w-8,h-8);return;}
  const n=o.designNow(cfg,'cluster'),lang=require('./strings').language(),key='deco|'+(D.oldOn(cfg,'cluster')?'old|':'')+n+'|'+cfg.clusterAuxConfig+'|'+cfg.clusterMusicLook+'|'+lang;
  // the Lane lines are a drawn picture, kept as a layer of its own (settings-ui.js picture), so not inside another one
  if(n==='lanes'){const W=w-20,H=h-20,iw=Math.min(W,Math.round(H*1088/480)),ih=Math.round(iw*480/1088);o.picture(cv,'deco|lanes|'+o.laneKey(cfg)+'|'+iw,o.clusterLanePic(cfg,iw,ih),Math.round(x+10+(W-iw)/2),Math.round(y+10+(H-ih)/2));return;}
  o.cached(cv,key,x+10,y+10,w-20,h-20,(c,px,py)=>{const W=w-20,H=h-20;
   if(n==='music'){const p=Math.min(W,H*1088/480);require('./cover-fill').sketch(c,'fill',null,px+(W-p)/2,py+(H-p*480/1088)/2,p,p*480/1088);return;}
   if(o.jam[n]){const p=Math.min(W,H*CLUSTER.W/CLUSTER.H);this.preview(c,cfg,px+(W-p)/2,py+(H-p*CLUSTER.H/CLUSTER.W)/2,p,'cluster');return;}
   const k=Math.min(W/RL.IW,H/RL.heightOf(n)),state={config:cfg,rpm:4300,gear:'D4',shift:false,flash:false,mode:'SPORT',torqueNm:250,powerPS:160,aux:{boost:0.8,oil:96,coolant:92,gearbox:81,outside:18,clock:'10:08',batteryCharge:78,hvCharge:72,phoneCharge:62,dpfSoot:18.4,dpfKm:312,batteryVoltage:14.2,economy:11.2,avgSpeed:62,gLat:0.3,gLong:-0.25,gforce:0.39}};
   RL.paint(c,state,k,px+(W-RL.IW*k)/2,py+(H-RL.heightOf(n)*k)/2,0,'cluster');});},
 drawDeco(cv,cfg,targets){
  const t=this.deco,d=t.d,hud=d==='hud',local=[],all=D.modeSetup(cfg,d),e=t.kind==='mode'?all[t.group]:null,page=t.kind==='bc'?this.decoPage(t):null,vals=this.decoValues(t),own=this.decoCfg(vals),design=o.designNow(own,d);
  const btn=(id,label,x,y,w,h,act,on,max)=>this.button(cv,local,label,x,y,w,h,act,on,id,max);
  const title=tr('Decorate {x}').replace('{x}',this.decoName(t))+(hud?'':' · '+tr('Cluster'));cv.text(title,100,124,30,RED,LIT);
  const diff=hud&&e&&e.out==='redline'&&!this.modeWhole(e)&&(e.over||e.screen)?this.decoDiff(t):null,names=diff?diff.names.map(n=>tr(n)):[];
  // what this screen is made of now
  let state='',color=AMBER;
  if(t.kind==='common'){const rl=D.MODE_GROUPS.filter(g=>all[g].out==='redline'),as=all.other.out==='comfort',withOther=a=>as&&a.indexOf('comfort')>=0?a.concat('other'):a,fol=rl.filter(g=>!all[g].screen&&!all[g].over),part=rl.filter(g=>!this.modeWhole(all[g])&&(all[g].screen||all[g].over)),l=a=>a.map(g=>tr(MODES[g])).join(', ');
   state=[fol.length?tr('Shows in')+': '+l(withOther(fol)):'',part.length?tr('partly in')+': '+l(withOther(part)):''].filter(Boolean).join(' · ')||tr('No drive mode shows it now');color=GREEN;}
  else if(page&&page.kind==='common'){state=tr('The same as the common screen');color=GREEN;}
  else if(page)state=page.kind==='redline'?(page.from?tr('Received screen')+' "'+page.from+'" · ':'')+tr('Kept for this page only'):this.pageState(t)[0];
  else if(e.out!=='redline')state=this.modeState(d,t.group)[0];
  else if(!hud)state=tr('Kept for this mode only');
  else if(this.modeWhole(e))state=(e.from?tr('Received screen')+' "'+e.from+'"':tr('Own screen'))+' · '+tr('does not follow the common screen');
  else if(names.length)state=tr('Different')+': '+names.join(', ')+' · '+tr('the rest follows the common screen');
  else{state=tr('The same as the common screen');color=GREEN;}
  {const x=100+cv.textWidth(title,30,LIT)+36;this.fitText(cv,state,x,122,21,color,1350-x);}
  // what the display shows there
  if(t.kind==='common')cv.text(tr('Redline app, stock display, favorite or BC mode: chosen for each drive mode'),100,184,20,DIM,LIT);
  else{cv.text(tr(hud?'On the HUD':'On the cluster'),100,184,20,DIM,LIT);const x0=270,X=1536;let row;
   if(e){const n=MF.numberOf(e.out),first=[1,2,3,4,5].find(k=>this.favorite(k));row=(t.group==='other'?[['comfort',tr('As Comfort')]]:[]).concat([['redline',tr('Redline app')],['stock',tr(hud?'Stock display':'Stock')]],hud?[['fav',tr('Favorite')+(n||first?' '+(n||first):'')]]:[],[['bc',tr('BC mode')]]).map(([k,l])=>['out-'+k,l,()=>{this.modeNote=null;if(k==='fav')this.modeFavNext(d,t.group);else this.outSet(d,t.group,k);},k==='fav'?n>0:e.out===k]);}
   else{const kind=k=>()=>this.pageKind(t,k),bcNow=this.bcFollow&&BC.bcOf(k=>cfg[k],d)&&this.bcFollow.current()===t.page;row=(hud?[['kind-common',tr('Follow the common screen'),kind('common'),page.kind==='common']]:[]).concat([['kind-redline',tr(hud?'Its own screen':'This screen'),kind('redline'),page.kind==='redline']],hud?[]:[['kind-yield',tr('Stock'),kind('yield'),page.kind==='yield']],[['kind-keep',tr('No change'),kind('keep'),page.kind==='keep'],['page-here',tr('This page now'),()=>{if(this.bcFollow)this.bcFollow.here(t.page);},bcNow]]);}
   const w=Math.min(300,Math.floor((X-x0)/row.length));row.forEach(([id,l,act,on],i)=>btn(id,l,x0+i*w,152,w-10,50,act,on,22));}
  const shows=t.kind==='common'||(e?e.out:page.kind)==='redline'||!!page&&page.kind==='common',notes=[],P=[];
  // the cluster: the map's switch, in the stock display, BC mode, a favorite chosen before and every BC page too
  const wz=!hud&&this.mapNow(t),waze=['deco-waze',tr(e&&(e.out==='stock'||e.out==='bc')?'Map on cluster':'Give way to Map on cluster')+': '+tr(wz?'On':'Off'),()=>this.wazeSwitch(),wz],wazeToo=!hud&&(!!page||!!e&&e.out!=='comfort');
  if(shows){
   this.decoPicture(cv,t,own,84,218,440,206);
   const mus=design==='music',room=300,dot=diff||hud&&(e&&this.modeWhole(e)||page&&page.kind==='redline')?diff||this.decoDiff(t):null;
   const aux=['deco-aux',tr('Extra values')+': '+this.auxText(cv,own,d,room),()=>this.decoStep('aux'),false,dot&&dot.aux];
   P.push(['deco-design',tr('Its design')+': '+o.designName(own,d),()=>this.decoStep('design'),false,dot&&dot.design]);
   if(mus&&hud)P.push(['deco-lyrics',tr('Choose the music look'),()=>this.decoStep('lyrics')]);else if(mus)P.push(['deco-lyrics',tr('Music look · extra values'),()=>this.decoStep('lyrics')]);
   else if(design==='lanes')P.push(['deco-lanelook',tr('Choose the lane look'),()=>this.decoStep('laneLook')]);
   else if(design!=='guide'&&design!=='none')P.push(aux);else P.push(null);
   P.push(['deco-place',tr(hud?'Features on / off · place · size':'Place · size'),()=>this.decoStep('place'),false,dot&&(dot.layout.length||dot.feats.length)]);
   if(design==='lanes')P.push(aux);   // (1.7.97, the user) the Lane lines' extra values beside its look
   if(hud)P.push(['deco-detail',tr('Feature settings'),()=>this.decoStep('featList'),false,dot&&dot.feats.some(k=>!PS.isPlace(k)&&!/Hidden$/.test(k))]);
   if(t.kind==='common')P.push(['deco-arrange',tr(this.arrangeUndo?'Undo the arrangement':'Suggested arrangement'),()=>this.decoArrange(),!!this.arrangeUndo]);
   else if(hud&&e)P.push(e.screen||e.over?['deco-follow',tr(this.armed('follow')?'Press again':'Follow the common screen'),()=>this.followCommon(),this.armed('follow')]:['deco-following',tr('Following the common screen'),()=>{},false,false,true]);   // (the user) dim, not gone
   else if(page&&!hud)P.push(waze);
   else if(e){P.push(['deco-copy',tr('The same in other modes'),()=>this.copyOpen()]);P.push(waze);}
  }else{
   const out=e?e.out:page.kind,n=e?MF.numberOf(e.out):0;let lines;
   if(n)lines=[tr('Favorite')+' '+n+': '+this.modeFavText(n,d,t.group),tr('Each press is the next favorite saved. Your settings stay as they are.')];
   else if(out==='bc')lines=[tr('The BC pages show in this mode.'),tr('Decorate them under BC pages, one screen back.')];   // (the map: the note below)
   else if(out==='comfort')lines=[tr('It shows what Comfort shows.'),tr('To set it apart, choose another one above.')];
   else if(out==='keep')lines=[tr('On this BC page the display stays as it was before the press.')];
   else lines=hud?[tr('The car\'s own HUD alone shows in this mode.'),tr('Nothing of the app shows on it: no guidance, alerts, features, messages or greeting. Sounds stay as set.')]:wz?[tr('The car\'s own cluster shows, and Map on cluster\'s map while it guides.')]:[tr('The car\'s own cluster alone shows, without Map on cluster\'s map.'),tr('The map is hidden only while Redline shows something on the HUD.')];
   if(e?e.screen||e.over:page&&page.design)lines.push(tr('The screen made here is kept.'));
   lines.forEach((s,i)=>this.fitText(cv,s,100,260+i*36,i?21:24,i?SOFT:WHITE,1420));
   if(wazeToo)btn(waze[0],waze[1],84,372,492,56,waze[2],waze[3],24);
  }
  // the phone's screens: whatever shows there now, one taken over shows from then on
  const take=()=>{t.choice=this.choice;this.modeNote=null;this.decoArmed=null;this.phoneOpen({d,kind:t.kind==='common'?'hud':t.kind,group:t.group,hmi:t.hmi,page:t.page});};
  if(hud){while(shows&&P.length<4)P.push(null);
   if(shows)P.push(['deco-phone',tr('From phone')+' ('+tr('phone app · QR')+')',take]);else btn('deco-phone',tr('From phone')+' ('+tr('phone app · QR')+')',84,372,492,56,take,false,24);
   const w=t.kind==='common'?this.screenWas():page&&page.kind==='common'?null:(e||page).was,arm=t.kind==='common'?!!this.screenArmed&&Date.now()-this.screenArmed<ARM_MS:this.armed('taken');if(w&&shows){const b=['deco-before',tr(arm?'Press again':'Back to before'),()=>this.beforeTaken(),arm];if(P.length<6)P.push(b);else{const p=P[5];p[1]=tr('From phone');p[6]=0;b[6]=1;P.push(b);}}}   // (1.7.72) six already: the last place shared by two
  P.forEach((b,k)=>{if(!b)return;const half=b[6]!==undefined,i=half?5:k,x=544+(i%2)*500+(b[6]===1?250:0),y=218+(i>>1)*70;btn(b[0],b[1],x,y,half?242:492,62,b[2],!!b[3],25);if(b[4])cv.roundRect(x+477,y+1,14,14,7,AMBER);if(b[5])cv.roundRect(x,y,492,62,8,[0,0,0,140]);});
  // (1.7.88, the user) what the dots say
  if(P.some(b=>b&&b[4])){cv.roundRect(1046,427,12,12,6,AMBER);cv.text(tr('Different from all modes common'),1066,439,17,SOFT,LIT);}
  // two lines at the bottom: what was just done, else how this screen is kept
  const said=this.modeNote&&Date.now()-this.modeNote.at<5000?this.modeNote:null;
  if(this.armed('back'))notes.push([tr('Press Back again to take the changes back. Done keeps them.'),AMBER]);
  else if(said)notes.push([tr(said.text),said.good?GREEN:'#ff6a5a']);
  else if(t.kind==='common'&&this.arrangeUndo){const c=this.shownCfg(t),over=this.arrangeOverlaps(c);notes.push([over.length?tr('Still overlapping')+': '+over.map(tr).join(' · '):tr(SP.onStock(c)?'Nothing overlaps, but the car\'s own speed may be covered.':'Arranged. Only a vehicle alert may cover the car\'s own speed for a moment.'),AMBER]);}
  else if(t.kind==='common')notes.push([tr('A change here shows in every mode and BC page that follows the common screen.'),SOFT]);
  else if(shows&&hud&&e&&this.modeWhole(e))notes.push([tr('Kept whole: a change of the common screen does not show here.'),SOFT]);
  else if(shows&&hud&&e)notes.push([tr('Only what you change is kept for this mode. The other modes stay.'),SOFT]);
  else if(page&&page.kind==='common')notes.push([tr('It follows the common screen. Change anything here and it is kept for this BC page only.'),SOFT]);
  else if(shows&&page&&hud)notes.push([tr('The design, features and places are kept for this BC page only.'),SOFT]);
  else if(!hud&&e&&e.out==='bc')notes.push([tr('On: as each BC page has it. Off: no map on any BC page.'),SOFT]);
  else if(!hud&&page&&D.MODE_GROUPS.some(g=>all[g].out==='bc')&&!D.MODE_GROUPS.some(g=>all[g].out==='bc'&&D.mapOn(all[g])))notes.push([tr('No map now: Map on cluster is off in the drive mode set to BC mode.'),AMBER]);
  else if(!hud&&(page?page.kind==='yield':e.out==='stock')){}
  else if(shows||wazeToo)notes.push([tr('While Map on cluster guides, Redline steps aside and the map shows.'),SOFT]);
  if(t.kind==='common')notes.push([tr('Modes and BC pages with their own screen stay as they are.'),DIM]);
  else if(page)notes.push([tr('This page now: when the order of the BC pages is out of step.'),DIM]);
  else if((shows||wazeToo)&&!hud)notes.push([tr('On or off for this mode only.'),DIM]);
  else if(shows&&e&&(e.screen||e.over))notes.push([tr('Follow the common screen: what is set apart here is deleted. Pressed twice.'),DIM]);
  notes.slice(0,2).forEach((n,i)=>this.fitText(cv,n[0],100,466+i*30,19,n[1],1090));
  btn('deco-other',tr('Other screens'),1366,92,170,46,()=>this.decoLeave(),false,20);
  btn('back',tr(this.armed('back')?'Press again':'Back'),1210,448,158,64,()=>this.decoBack(),this.armed('back'),26);btn('done',tr('Done'),1378,448,158,64,()=>this.decoLeave(),false,28);
  this.layoutActions=local;targets.push.apply(targets,local);
 },
 // ---- (1.7.72) the features' details of this screen
 featOpen(k,i){const e=this.bcEdit;if(!e)return;e.detail=k;e.detailAt=i;if(k==='dpf')this.settings.set('dpfPageUntil',Date.now()+30*60000);this.open=k;this.choice=0;this.changed();},
 // Back from a feature's screen: the list; from the list: kept, as each step of the menu is
 featBack(){const e=this.bcEdit;this.open='featList';this.choice=e.detailAt||0;e.detail=null;if(this.settings.get('layoutPreview'))this.settings.set('layoutPreview','');this.changed();},
 featKept(){return this.bcEdit&&this.bcEdit.kind==='common'?'Kept in the common screen':'Kept for this screen only';},
 // beside the title of a feature's screen (the 0-100 screen has its table at the right)
 featNote(cv){const e=this.bcEdit,k=e.detail,s=tr(this.featKept()),kind=e.kind==='common'?'common':'own',y=k==='headway'?110:124,X=k==='launch'?716:1536;if(this.open==='navColor'){cv.text(s,112+CAR.mark(cv,kind,100,484,15),484,18,GREEN,LIT);return;}cv.text(s,X,y,18,GREEN,{literal:true,align:'right'});CAR.mark(cv,kind,X-cv.textWidth(s,18,LIT)-12-CAR.markWidth(cv,kind,15),y,15);},
 drawFeatList(cv,cfg,targets){const local=[];
  {const title=this.decoName(this.deco)+' · '+tr('Feature settings');cv.text(title,100,126,30,RED,LIT);const x=100+cv.textWidth(title,30,LIT)+30;this.fitText(cv,tr(this.featKept()),1536,124,20,GREEN,1536-x,{align:'right'});}
  // (1.7.91) eight in a row; a second kind in the row (Others) has its name in a cell of its own
  const kind=(name,x,y)=>{if(!name)return;cv.roundRect(x-100,y+20,4,20,2,'#ff5d6b');this.fitText(cv,tr(name),x-88,y+37,21,'#ff8b95',84,{font:'bold'});};
  DETAILS.forEach((row,r)=>{const y=146+r*74;let col=0;for(let g=0;g<row.length;g+=2){if(g)col++;kind(row[g],172+col*171,y);
   row[g+1].filter(f=>f[1]!=='dpf'||D.isDiesel()).forEach(([label,open,is])=>{const x=172+col++*171,at=local.length;this.button(cv,local,tr(label),x,y,161,64,()=>this.featOpen(open,at),false,'feat-'+open,21);
    if(is&&is(cfg))cv.roundRect(x+14,y+55,133,3,1.5,'#3ddc84');else if(is)cv.roundRect(x,y,161,64,8,[0,0,0,95]);});}});
  // (1.7.93) what the alerts overlap, and their border: of them all on one screen (drawOverlap)
  {const at=local.length;this.button(cv,local,tr('Overlap and border of the alerts')+' ›',856,368,674,64,()=>this.featOpen('overlap',at),false,'feat-overlap',26);}
  cv.roundRect(100,462,26,3,1.5,'#3ddc84');cv.text(tr('On'),134,470,18,SOFT,LIT);cv.text(tr('dim: off'),200,470,18,DIM,LIT);
  if(this.bcEdit&&this.bcEdit.kind!=='common')this.fitText(cv,tr('Turn zoom map and On the hour follow the common screen until changed here'),100,500,19,AMBER,1090);
  this.layoutActions=local;targets.push.apply(targets,local);this.backButton(cv,targets);},
 // the arrange screen: the parts that differ from the common screen (a small dot), for a drive mode's setup
 decoDots(){const e=this.bcEdit;if(!e||e.kind!=='mode'||e.display!=='hud')return null;const c=this.modeOwn().changes(k=>this.settings.get(k),this.commonRaw('hud')),feats=new Set(c.feats.map(partOf));
  return p=>p.kind&&p.kind!=='arnav'?feats.has(p.key)||p.kind==='msg'&&feats.has('Msg'):c.layout.some(k=>k.indexOf('hud'+p.key)===0&&/^(OffsetX|OffsetY|WidthScale|HeightScale|Hidden|Scale|ScaleX|ScaleY)$/.test(k.slice(3+p.key.length)));}
};
return M;
};
module.exports.nameOf=nameOf;
