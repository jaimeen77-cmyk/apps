'use strict';
// 1.7.58 (the user): On the hour, under Weather in HUD lamps: a clock that is on the HUD or the cluster (a layout's own or
// the Clock readout) is drawn in green for the hour's first minute (on by default), and a sound (off by default, chosen in
// Alert sounds too) plays once as the hour turns.
// Usage: node hour-chime.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {HourChime}=require(root+'/hour-chime'),{SoundAlerts}=require(root+'/sound-alerts'),{settings}=require(root+'/policy'),HUD=require(root+'/hud-compose'),CL=require(root+'/draw'),RL=require(root+'/redline-hud'),K=require(root+'/render-state'),{Canvas}=require(root+'/kit/canvas'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');
K.auxHold(0);
// the defaults
{const c=settings({});assert.strictEqual(c.hourClock,'on');assert.strictEqual(c.soundHour,'off');assert.strictEqual(c.soundHourId,16);assert.strictEqual(settings({hourClock:'off'}).hourClock,'off');}
const cfg=settings({clockZone:'utc9'}),T=s=>Date.parse('2026-12-31T'+s+'+09:00');
// the colour for the whole first minute; the sound only as the hour turns while running
{const h=new HourChime(),at=s=>h.tick(cfg,T(s));assert.deepStrictEqual(at('12:59:59'),{colour:false,sound:false});assert.deepStrictEqual(at('13:00:00'),{colour:true,sound:true});assert(at('13:00:09').sound);assert.deepStrictEqual(at('13:00:10'),{colour:true,sound:false});assert(at('13:00:59').colour);assert.deepStrictEqual(at('13:01:00'),{colour:false,sound:false});
 assert.deepStrictEqual(new HourChime().tick(cfg,T('13:00:02')),{colour:true,sound:false},'started just after the hour: no sound');
 const j=new HourChime();j.tick(cfg,T('09:12:00'));assert(!j.tick(cfg,T('13:00:01')).sound,'the car\'s clock set forward: no sound');const b=new HourChime();b.tick(cfg,T('13:00:30'));assert(!b.tick(cfg,T('12:00:30')).sound,'or back');
 const n=new HourChime();n.tick(cfg,T('23:59:59'));assert(n.tick(cfg,T('23:59:59')+1000).sound,'midnight');
 const o=new HourChime();o.tick(settings({clockZone:'utc9',hourClock:'off'}),T('12:59:59'));assert.deepStrictEqual(o.tick(settings({clockZone:'utc9',hourClock:'off'}),T('13:00:00')),{colour:false,sound:true},'the two are apart');}
// the sound: once, its own number; off by default; after a warning's own
{const run=(c,ev)=>{const p=[],sa=new SoundAlerts({play:n=>p.push(n)}),h=new HourChime(),t0=T('12:59:58');for(let t=0;t<20000;t+=250)sa.tick(Object.assign({hour:h.tick(c,t0+t).sound},ev&&t>=2000&&t<5000?ev:{}),c,t);return p;};
 assert.deepStrictEqual(run(settings({clockZone:'utc9'})),[]);assert.deepStrictEqual(run(settings({clockZone:'utc9',soundHour:'on',soundHourId:12})),[12]);assert.deepStrictEqual(run(settings({clockZone:'utc9',soundHour:'on',soundVru:'on'}),{vru:true}),[0,16],'the warning first');}
// every layout on both displays, text and gauges: wherever the clock shows its colour changes, only the clock's; the kept picture follows
{let step=0;   // (Music's readouts wait 250 ms, cover-fill.js)
 const now=T('13:00:20'),st=(d,design,mode,hour,clock,o)=>Object.assign({renderRpm:true,rpm:2100,gear:'D4',mode:'COMFORT',torqueNm:120,now:design==='rl-music'?now+(step+=300):clock==='--:--'?now+3600000*3:now,config:settings(Object.assign({clockZone:'utc9',hudAnimation:'on',[d+'Design']:design,[d+'AuxConfig']:JSON.stringify({mode,items:o&&o.first?['clock','oil','outside','boost']:['oil','clock','outside','boost']})},o)),aux:{night:0,boost:.4,oil:96,outside:8,speedNow:62,clock,hour}});
 let seen=0;const without=[];
 for(const d of ['hud','cluster'])for(const design of ['own'].concat(RL.stylesFor(d,{hudAnimation:'on'}).map(x=>'rl-'+x)))for(const mode of ['values','gauges'])for(const O of [{},{first:true}]){
  const draw=d==='hud'?HUD:CL,px=(h,c)=>Buffer.from(draw.draw(st(d,design,mode,h,c,O)).d),a=px(false,'13:00'),b=px(true,'13:00'),name=d+' '+design+' '+mode+(O.first?' first':'');
  if(a.equals(px(false,'--:--'))){assert(b.equals(a),name+': no clock, nothing changes');without.push(name);continue;}
  seen++;let n=0,odd=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]){n++;if(design!=='rl-vfd'&&design!=='rl-classic'&&b[i+3]>200&&b[i+1]<b[i]-6)odd++;}
  assert(n>40,name+': the clock changes colour ('+n+')');assert(odd<n*.05,name+': to green ('+odd+' of '+n+')');
  assert.notStrictEqual(K.key(st(d,design,mode,true,'13:00',O),d),K.key(st(d,design,mode,false,'13:00',O),d),name+': drawn again');
  const cache=draw.createCache(),kept=h=>{const s=st(d,design,mode,h,'13:00',O);Object.defineProperty(s,'renderCache',{value:cache});return Buffer.from(draw.draw(s).d);};kept(false);const k=kept(true),c2=draw.createCache(),s2=st(d,design,mode,true,'13:00',O);Object.defineProperty(s2,'renderCache',{value:c2});assert(k.equals(Buffer.from(draw.draw(s2).d)),name+': the kept picture follows');}
 console.log(seen+' with a clock; none on: '+without.join(', '));assert(seen>40);}
// the settings: under Weather; both switches; the sound shared with Alert sounds; nothing over another
{const values={};spec.settings.forEach(x=>{values[x.key]=x.default;});const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 page.sub='hudLamps';const keys=page.keys();assert.strictEqual(keys.indexOf('hourAlert'),keys.indexOf('hudWeather')+1);
 const draw=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});return cv.targets;},tap=id=>{const x=draw().find(z=>z.id===id);assert(x,id);(x.run||x.act)();};
 const free=()=>{const t=draw();for(let i=0;i<t.length;i++)for(let j=i+1;j<t.length;j++){const a=t[i],b=t[j];assert(a.x+a.w<=1600&&a.y+a.h<=520&&!(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h),a.id+' over '+b.id);}};free();
 page.activate(keys.indexOf('hourAlert'));assert.strictEqual(page.open,'hourAlert');free();tap('hourClock-off');assert.strictEqual(values.hourClock,'off');tap('hourClock-on');assert.strictEqual(values.hourClock,'on');
 tap('soundHour-on');assert.strictEqual(values.soundHour,'on');tap('soundHour-next');assert.strictEqual(values.soundHourId,17);assert.strictEqual(values.gongTestId,17);
 page.back();assert.strictEqual(page.sub,'hudLamps');assert.strictEqual(page.keys()[page.focus],'hourAlert');page.carGo('cgSound','alertSounds');page.activate();free();tap('soundHour-listen');assert.strictEqual(values.gongTestId,17,'the same sound');tap('soundHour-off');assert.strictEqual(values.soundHour,'off');}
{const src=fs.readFileSync(root+'/worker.js','utf8');['hourChime.tick(config,Date.now())','{hour:hourNow.colour}','hour: live && config.appEnabled && hourNow.sound'].forEach(x=>assert(src.includes(x),x));}
console.log('PASS: on the hour: the shown clock in green for a minute on every layout, the sound once and off by default, the settings');
