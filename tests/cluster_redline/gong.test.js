'use strict';
// 1.4.37 (the user: a sound with the welcome greeting): the car's gong player (IGPCommand) tested from Settings per
// driver → Sound test: its sample sets listed on start, one gong played on request, only standing still, its number in
// requestGong's id-like member (the others first / zero), what was sent and what came back shown.
// Usage: node gong.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Gong,IFACE,params}=require(root+'/gong'),{SettingsPage}=require(root+'/settings-ui'),{settings}=require(root+'/policy'),spec=require(root+'/kit/app-spec.json');
assert.strictEqual(IFACE,'de.bmw.infotainment.gp.gongplayer.IGPCommand');
{const app=JSON.parse(fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/app.json'),'utf8')),s=app.signals[IFACE];assert(s&&s._optional&&s._methods.join()==='getAllSampleSets,requestGong,stopGong','declared, optional, its methods');}
const def={methodId:3,in:{t:'Struct',e:[{n:'gongId',t:'UInt8'},{n:'priority',t:'Enum',e:{HIGH:2,LOW:5}},{n:'repeat',t:'Boolean'},{n:'sampleSet',t:'Enum',e:{A:0,B:7}}]}};
assert.deepStrictEqual(params(def,7),{gongId:0,priority:'HIGH',repeat:false,sampleSet:'B'},'the sound enum (sampleSet) by name, numbers 0');assert.deepStrictEqual(params(def,3).sampleSet,'A','a number the enum does not have: its lowest');assert.deepStrictEqual(params(null,3),{});
// (1.4.39) the user's car's requestGong (its photo): enums by name ("duration: Not a string"), the number picks the type
{const car={id:3,schema:{t:'Struct',e:[{n:'location',t:'UInt8'},{n:'identifier',t:'UInt8'},{n:'handle',t:'UInt8'},{n:'duration',t:'Enum',w:1,e:{INTERMITTENT:1,SINGLE:0}},{n:'type',t:'Enum',w:1,e:{ACT:35,ASILAGONG:0,CWA:1,ETC_SUCCESS:3,SAMPLE_GONG:16,SAMPLE_PDC:33,GEN:27}},{n:'distance',t:'UInt8'}]}};
 assert.deepStrictEqual(params(car,16),{location:0,identifier:0,handle:0,duration:'SINGLE',type:'SAMPLE_GONG',distance:0});
 assert.strictEqual(params(car,99).type,'ASILAGONG','a value it does not have: the lowest');
 assert.deepStrictEqual(require(root+'/gong').sounds(car).map(v=>v[1]).slice(0,4),['ASILAGONG','CWA','ETC_SUCCESS','SAMPLE_GONG']);}
// (1.4.38) the user's car's shape: {id: 3, schema: {t: 'Struct', e: [...]}}, a text member with the first sample set's name
assert.deepStrictEqual(params({id:3,schema:{t:'Struct',e:[{n:'location',t:'Enum',e:{FRONT:1,ALL:0}},{n:'sampleSet',t:'String'},{n:'gongId',t:'UInt16'}]}},4,'SET1'),{location:'ALL',sampleSet:'SET1',gongId:4},'no sound enum: the id-like number');
(async()=>{
 const calls=[];const sig={loadConfig:i=>{if(i!==IFACE)throw new Error('none');return {methods:{getAllSampleSets:{methodId:16},requestGong:def,stopGong:{methodId:4}}};},
  proxy:async()=>({shutdown(){}}),onAvailable:async(p,fn)=>fn(true),on:async()=>{},call:async(p,m,a)=>{calls.push([m,a]);if(m==='getAllSampleSets')return {listSampleNames:[{sample:'SET1',name:'Chime'}]};return {accepted:true};}};
 const g=new Gong(sig,null,()=>1000);await g.start();
 assert.strictEqual(g.status().state,'ready');assert.deepStrictEqual(g.status().methods,['getAllSampleSets','requestGong','stopGong']);assert(/Chime/.test(g.status().sets),'listed on start');
 assert.strictEqual(await g.play(7,30),false);assert(/standing still/.test(g.status().result),'not while moving');assert(!calls.some(c=>c[0]==='requestGong'));
 assert.strictEqual(await g.play(7,0),true);assert.deepStrictEqual(calls.find(c=>c[0]==='requestGong')[1],{gongId:0,priority:'HIGH',repeat:false,sampleSet:'B'});assert(/^ok .*accepted/.test(g.status().result));assert(/sampleSet":"B/.test(g.status().sent));
 // (1.4.38) parked with the speed not read: played (1.4.37 refused it on the user's car)
 assert.strictEqual(await g.play(5,null),true,'no speed known: played');
 // refused by the car: the error shown
 const bad=new Gong(Object.assign({},sig,{call:async(p,m)=>{if(m==='requestGong')throw new Error('access denied');return {};}}),null);await bad.start();await bad.play(1,0);assert(/^error access denied/.test(bad.status().result));
 const none=new Gong({loadConfig:()=>{throw new Error('no');}},null);await none.start();assert.strictEqual(none.status().state,'not_installed');
 // the settings: the number kept 0-255, the presses as times
 assert.strictEqual(settings({gongTestId:300}).gongTestId,255);assert.strictEqual(settings({gongTestId:-2}).gongTestId,0);assert.strictEqual(settings({}).gongTestAt,0);
 // the screen: Settings per driver → Sound test → - / + / Play / List again, back to Settings per driver
 const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 const {Canvas}=require(root+'/kit/canvas');const tap=id=>{const cv=new Canvas(1600,520);page.draw(cv,'',{gong:g.status()});const t=cv.targets.find(x=>x.id===id);assert(t,id);(t.run||t.act)();};
 page.open='driver';tap('driver-sounds');assert.strictEqual(page.open,'greetSounds');tap('greet-gong');assert.strictEqual(page.open,'gong');tap('gong-plus');assert.strictEqual(values.gongTestId,7,'+: the next sound value (0 → 7)');tap('gong-plus');assert.strictEqual(values.gongTestId,0,'past the last: the first');tap('gong-minus');assert.strictEqual(values.gongTestId,7,'−: before the first, the last');
 tap('gong-play');assert(values.gongTestAt>0);tap('gong-list');assert(values.gongListAt>0);
 {const cv=new Canvas(1600,520),texts=[];const t0=cv.text;cv.text=function(v){texts.push(String(v));return t0.apply(this,arguments);};page.draw(cv,'',{gong:g.status()});assert(texts.some(t=>/Chime/.test(t))&&texts.some(t=>/sampleSet/.test(t))&&texts.some(t=>/· B$/.test(t)),'the sets and what was sent shown');}
 page.back();assert.strictEqual(page.open,'greetSounds','back to Greeting sounds');
 // (1.4.40) Greeting sounds (the user's layout): the welcome's sound on / off and its sound, the goodbye's the same; Listen plays it
 {assert.strictEqual(settings({}).greetSoundHello,'off');assert.strictEqual(settings({}).greetSoundHelloId,16);assert.strictEqual(settings({greetSoundBye:'on',greetSoundByeId:900}).greetSoundByeId,255);
  values.greetSoundHello='off';values.greetSoundHelloId=0;values.greetSoundBye='off';values.greetSoundByeId=7;
  tap('greetSoundHello-on');assert.strictEqual(values.greetSoundHello,'on');tap('greetSoundHello-next');assert.strictEqual(values.greetSoundHelloId,7,'+: the next of the car\'s sounds');
  tap('greetSoundBye-prev');assert.strictEqual(values.greetSoundByeId,0,'−');values.gongTestAt=0;tap('greetSoundBye-listen');assert(values.gongTestAt>0&&values.gongTestId===0,'Listen: the test plays that sound');
  const cv=new Canvas(1600,520),texts=[];const t0=cv.text;cv.text=function(v){texts.push(String(v));return t0.apply(this,arguments);};page.draw(cv,'',{gong:g.status()});
  assert(texts.some(t=>/(Sound|소리): B \(7\)/.test(t)),'the sound by its name: '+texts.filter(t=>/7/.test(t)));
  for(const r of cv.targets)assert(r.x>=0&&r.y>=0&&r.x+r.w<=1600&&r.y+r.h<=520,'on the screen');
  page.back();assert.strictEqual(page.open,'driver','back to Settings per driver');}
 // the sounds play once as the greeting / the goodbye starts, only when on, at most one every 1.5 s
 {const {SoundAlerts}=require(root+'/sound-alerts'),played=[],sa=new SoundAlerts({play:(n,sp,o)=>played.push([n,o&&o.alert])});
  const cfg=settings({greetSoundHello:'on',greetSoundHelloId:16,greetSoundBye:'off',greetSoundByeId:27});
  sa.tick({hello:true},cfg,0);sa.tick({hello:true},cfg,100);sa.tick({hello:false},cfg,5000);assert.deepStrictEqual(played,[[16,true]],'once as it starts, while driving too');
  sa.tick({bye:true},cfg,6000);assert.strictEqual(played.length,1,'the goodbye\'s sound off');
  const cfg2=settings({greetSoundHello:'on',greetSoundHelloId:16,greetSoundBye:'on',greetSoundByeId:27});sa.tick({bye:false},cfg2,6100);sa.tick({bye:true},cfg2,6200);assert.deepStrictEqual(played[1],[27,true]);
  sa.tick({hello:true},cfg2,6300);assert.strictEqual(played.length,2,'not within 1.5 s of the last');}
 const src0=fs.readFileSync(root+'/worker.js','utf8');assert(src0.includes('soundAlerts.tick({ hello: !!(greetingNow && !greetingNow.bye && !greetingNow.brief), bye: !!(greetingNow && greetingNow.bye),'),'the worker: from the greeting shown');
 // the worker: started, the presses each once, the speed passed, its state for the screen, stopped
 const src=fs.readFileSync(root+'/worker.js','utf8');assert(/gong\.start\(\)/.test(src)&&/gong\.play\(config\.gongTestId, speedKmh\)/.test(src)&&/gong\.list\(\)/.test(src)&&/gong: Object\.assign\(gong\.status\(\), soundAlerts\.status\(\)\)/.test(src)&&/gong\.stop\(\)/.test(src));
 console.log('PASS: the sound test: the car\'s gong player listed, one gong played only standing still (its number in the id-like member), errors shown, its screen and settings');
})().catch(e=>{console.error(e);process.exit(1);});
