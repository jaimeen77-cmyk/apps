'use strict';
// 1.4.41 (the user's list and choice of sounds): the alerts' sounds, each on / off with its own gong (no - / +), once as
// its warning starts, the door one every 5 s while driving with a door open; a sound held back by the 1.5 s spacing
// plays when the gap is over, while its warning lasts; the screen with Listen and the door / headway notes.
// Usage: node alert-sounds.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {SoundAlerts}=require(root+'/sound-alerts'),{settings}=require(root+'/policy'),{SettingsPage}=require(root+'/settings-ui'),{Canvas}=require(root+'/kit/canvas'),spec=require(root+'/kit/app-spec.json');
// the user's sounds (2026-12-02), off by default, not changed by a value saved before
{const c=settings({});const want={soundVru:0,soundCutin:6,soundLightGo:12,soundLeadGo:12,soundBlind:29,soundDoor:42,soundLane:55,soundHeadway:2};
 Object.keys(want).forEach(k=>{assert.strictEqual(c[k],'off',k+' off by default');assert.strictEqual(c[k+'Id'],want[k],k+'Id');});
 assert.strictEqual(settings({soundDoor:'on',soundDoorId:3}).soundDoorId,3,'(1.4.52) the user\'s choice of sound');assert.strictEqual(settings({soundDoorId:-1}).soundDoorId,42,'a bad number: the default');assert.strictEqual(settings({soundDoor:'on'}).soundDoor,'on');}
// once as it starts; the door every 5 s; nothing when off
{const played=[],sa=new SoundAlerts({play:(n,s,o)=>played.push([n,o&&o.alert])}),cfg=settings({soundCutin:'on',soundDoor:'on',soundLane:'on'});
 sa.tick({cutin:true},cfg,0);sa.tick({cutin:false},cfg,100);assert.deepStrictEqual(played,[[6,true]]);
 sa.tick({lane:true},cfg,200);assert.strictEqual(played.length,1,'within 1.5 s: held back');sa.tick({lane:true},cfg,1600);assert.deepStrictEqual(played[1],[55,true],'then played while it lasts');
 sa.tick({lane:true},cfg,5000);assert.strictEqual(played.length,2,'not again while it lasts');
 sa.tick({door:true},cfg,6000);sa.tick({door:true},cfg,9000);assert.strictEqual(played.length,3);sa.tick({door:true},cfg,11000);assert.deepStrictEqual(played.slice(2),[[42,true],[42,true]],'the door every 5 s');
 sa.tick({door:false},cfg,12000);sa.tick({headway:true},cfg,20000);assert.strictEqual(played.length,4,'the headway sound off: nothing');}
// the screen: two columns of four, On / Off / Listen, the door and the headway notes, no - / +
{const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 // (1.7.30, the user looked for them where the alerts are) from both menus a way there; (1.7.74) their place is Car settings
 for(const sub of ['hudAlerts','hudLamps']){page.selectTab(0);page.sub=sub;const go=page.draw(new Canvas(1600,520),'',{}).targets.find(x=>x.id==='go-alertSounds');assert(go,sub);go.act();assert.deepStrictEqual([page.open,page.sub,page.keys()[page.focus]],[null,'cgSound','alertSounds']);}
 page.activate();assert.strictEqual(page.open,'alertSounds');page.back();assert.deepStrictEqual([page.open,page.sub,page.keys()[page.focus]],[null,'cgSound','alertSounds']);page.activate();
 const sounds=[[0,'ASILAGONG'],[2,'WA'],[6,'ETC_FAILURE_2'],[12,'POC'],[29,'UEE'],[42,'HAD_AVAILABLE'],[55,'FBS_M']];
 const draw=()=>{const cv=new Canvas(1600,520),texts=[];const t0=cv.text;cv.text=function(v){texts.push(String(v));return t0.apply(this,arguments);};page.draw(cv,'',{gong:{state:'ready',sounds}});return {t:cv.targets,texts};};
 const {t,texts}=draw();for(let i=0;i<t.length;i++){const a=t[i];assert(a.x>=0&&a.y>=0&&a.x+a.w<=1600&&a.y+a.h<=520);for(let j=i+1;j<t.length;j++){const b=t[j];assert(!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id);}}
 assert(t.some(x=>x.id==='soundDoor-prev')&&t.some(x=>x.id==='soundHeadway-next'),'(1.4.52) < / > on each');assert(!texts.some(x=>/HAD_AVAILABLE|FBS_M/.test(x))&&texts.some(x=>/: 42$/.test(x))&&texts.some(x=>/: 55$/.test(x)),'(1.4.52) the sounds by number, no names');
 assert(texts.some(x=>/(every 5 s|5초마다)/.test(x))&&texts.some(x=>/(0\.5 s|0\.5초)/.test(x)),'the door and the headway notes');
 const tap=id=>{const x=draw().t.find(z=>z.id===id);assert(x,id);(x.run||x.act)();};
 tap('soundBlind-on');assert.strictEqual(values.soundBlind,'on');values.gongTestAt=0;tap('soundBlind-listen');assert(values.gongTestAt>0&&values.gongTestId===29,'Listen: its sound');values.gongTestAt=0;tap('soundBlind-next');assert(typeof values.soundBlindId==='number'&&values.soundBlindId!==29,'> keeps the next number at once');assert(values.gongTestAt>0&&values.gongTestId===values.soundBlindId,'> plays it');const kept=values.soundBlindId;tap('soundBlind-prev');assert.strictEqual(values.soundBlindId,29,'< goes back');void kept;}
// (1.7.30, the user) the same chooser in each alert's own window: one setting with the Alert sounds screen
for(const [sub,row,key,on] of [['hudDanger','hudCutin','soundCutin',{}],['hudDanger','hudVru','soundVru',{}],['hudDanger','hudTpms','soundTpms',{hudTpms:'on'}],['hudDanger','hudIce','soundIce',{hudIce:'on'}],['hudDanger','hudRest','soundRest',{hudRest:'on'}],['hudDanger','hudBattery','soundBattery',{hudBattery:'on'}],['hudAlerts','hudDoorAlert','soundDoor',{}]]){
 const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});Object.assign(values,on);const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{doors:{received:true,lids:{hood:'a',trunk:'b'},names:['c']}});return cv.targets;},tap=id=>{const x=draw().find(z=>z.id===id);assert(x,row+': '+id);(x.run||x.act)();};
 page.sub=sub;page.activate(page.keys().indexOf(row));const t=draw();
 for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];assert(a.x+a.w<=1600&&!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),row+': '+a.id+' over '+b.id);}
 const first=settings({})[key+'Id'];assert.strictEqual(values[key]||'off','off');tap(key+'-on');assert.strictEqual(values[key],'on',row);
 tap(key+'-next');assert.strictEqual(values[key+'Id'],(first+1)%256,row+': >');assert(values.gongTestAt>0&&values.gongTestId===values[key+'Id'],row+': > plays it');
 tap(key+'-prev');assert.strictEqual(values[key+'Id'],first,row+': <');values.gongTestAt=0;tap(key+'-listen');assert(values.gongTestAt>0&&values.gongTestId===first,row+': Listen');
 tap(key+'-next');page.back();page.carGo('cgSound','alertSounds');page.activate();tap(key+'-listen');assert.strictEqual(values.gongTestId,(first+1)%256,row+': the Alert sounds screen has the same sound');tap(key+'-off');assert.strictEqual(values[key],'off');}
// the worker: each warning's moment handed to the sounds
{const src=fs.readFileSync(root+'/worker.js','utf8');['door: live && config.appEnabled && doors.open.length > 0','blind: red(\'left\') || red(\'right\')',"cutin: !!(roadHit && roadHit.kind === 'cutin')","vru: !!(roadHit && roadHit.kind === 'vru')","lane: !!(lv && (lv.left === 'over' || lv.right === 'over'))",'light: live && lightGoNow','lead: !!(live && departureOn && going)','leadNow.headway < 0.5'].forEach(x=>assert(src.includes(x),x));}
console.log('PASS: the alert sounds: the user\'s sounds, off by default; once as each warning starts, the door every 5 s, held back sounds played after the gap; the screen and Listen');
