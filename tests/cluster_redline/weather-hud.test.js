'use strict';
// 1.4.32 (the user: the weather as a HUD feature, only a small box, with an on / off): the car's weather recognition
// (the helper's bytes, or the app's value), settled, shown always or only when it turns to rain / snow / fog / glare, with
// the outside temperature; off by default; its own screen in HUD features and a part in Position / size.
// Usage: node weather-hud.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const {WeatherHud,fromApp,SETTLE_MS,STALE_MS,ALERT_MS}=require(root+'/weather-hud'),draw=require(root+'/weather-draw'),D=require(root+'/display-config'),PD=require(root+'/park-distance');
const {SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');
// the readings: the helper's bytes (the user's ff0400 = clear) and the app's value
assert.deepStrictEqual(PD.weatherOf('ff0400'),{weather:'clear',sight:null,intensity:0});
assert.deepStrictEqual(fromApp({rangeOfSightCamera:3,statusWeatherCamera:0,statusWeatherIntensityCamera:5}),{kind:'rain',intensity:5});
assert.deepStrictEqual(fromApp({statusWeatherCamera:255}),{kind:null,intensity:null});
// settled after SETTLE_MS; a moment's other value not taken; stale after STALE_MS
{const w=new WeatherHud();w.sample({kind:'clear',intensity:0},0);assert.strictEqual(w.view(100,'always',6),null,'not yet settled');
 w.sample({kind:'clear',intensity:0},SETTLE_MS);assert.deepStrictEqual(w.view(SETTLE_MS,'always',6.4),{kind:'clear',intensity:0,temp:6.4,alert:false});
 assert.strictEqual(w.view(SETTLE_MS,'change',6),null,'clear: nothing when it changes only');
 w.sample({kind:'glare',intensity:0},4000);w.sample({kind:'clear',intensity:0},5000);w.sample({kind:'clear',intensity:0},9000);assert.strictEqual(w.view(9000,'always',6).kind,'clear','a moment of glare not taken');
 // it turns to rain: the alert for ALERT_MS, in both modes
 w.sample({kind:'rain',intensity:3},10000);w.sample({kind:'rain',intensity:3},10000+SETTLE_MS);const t=10000+SETTLE_MS;
 assert.deepStrictEqual(w.view(t,'change',6),{kind:'rain',intensity:3,temp:6,alert:true});assert.strictEqual(w.view(t,'always',6).alert,true);
 assert.strictEqual(w.view(t+ALERT_MS+1,'change',6),null,'gone after the alert');w.sample({kind:'rain',intensity:4},t+ALERT_MS+1);assert.deepStrictEqual(w.view(t+ALERT_MS+1,'always',6),{kind:'rain',intensity:4,temp:6,alert:false});
 assert.strictEqual(w.view(t+ALERT_MS+1+STALE_MS+1,'always',6),null,'no value for 15 s: none');assert.strictEqual(w.view(t,'off',6),null);
 // unknown (255): nothing shown
 const u=new WeatherHud();u.sample({kind:null},0);u.sample({kind:null},SETTLE_MS);assert.strictEqual(u.view(SETTLE_MS,'always',6),null);}
// the badge: a picture for each, different, the key changing with what it shows
{const pics=['clear','rain','snow','fog','glare'].map(k=>draw.drawSized({kind:k,intensity:2,temp:6},150,40));
 pics.forEach(p=>{let n=0;for(let i=3;i<p.d.length;i+=4)if(p.d[i])n++;assert(n>800,'drawn');});
 assert.notDeepStrictEqual(Buffer.from(pics[0].d),Buffer.from(pics[1].d));
 assert.notStrictEqual(draw.key({kind:'rain',intensity:2,temp:6}),draw.key({kind:'rain',intensity:2,temp:6,alert:true}));assert.notStrictEqual(draw.key({kind:'rain',temp:6.2}),draw.key({kind:'rain',temp:7.4}));}
// the setting: off by default, always / change kept, anything else off; placed right of the traffic light, inside the HUD's view
{const c={};D.normalize({},c);assert.strictEqual(c.hudWeather,'off');const a={};D.normalize({hudWeather:'change',hudWeatherOffsetX:-20,hudWeatherScale:120},a);assert.strictEqual(a.hudWeather,'change');
 const r=D.weatherRect(c),l=D.lightRect(c),V=D.HUD_VIEW;assert(r.x>=l.x+l.w&&r.y+r.h===l.y+l.h,'right of the light, bottoms level');assert(r.x>=V.x&&r.x+r.w<=V.x+V.w&&r.y>=V.y&&r.y+r.h<=V.y+V.h,'inside the view');
 const b=D.weatherRect(a);assert.strictEqual(b.w,180);assert.strictEqual(b.x,r.x-20);}
// the screen: HUD features → Weather → Off / Always / When it changes, Position / size
{const values={};spec.settings.forEach(s=>{values[s.key]=s.default;});D.normalize({},values);
 const page=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;},onChange(){}},null,'test');
 const {Canvas}=require(root+'/kit/canvas');const shot=()=>{const cv=new Canvas(1600,520);page.draw(cv,'',{weatherHud:{mode:values.hudWeather,kind:'rain',intensity:3,age:200},parkDistance:{helper:{child:'registered'}}});return cv;};
 page.sub='hudLamps';assert(page.keys().includes('hudWeather'),'in HUD features');
 page.activate(page.keys().indexOf('hudWeather'));assert.strictEqual(page.open,'weather');
 const tap=id=>{const t=shot().targets.find(x=>x.id===id);assert(t,id);(t.run||t.act)();};
 tap('weather-always');assert.strictEqual(values.hudWeather,'always');assert.strictEqual(page.config().hudWeather,'always','the screen reads it back');tap('weather-change');assert.strictEqual(values.hudWeather,'change');tap('weather-off');assert.strictEqual(values.hudWeather,'off');
 tap('weather-place');assert.strictEqual(page.open,'layout');assert.strictEqual(page.layoutParts()[page.layoutPart].key,'Weather','the Weather part chosen');
 page.back();assert.strictEqual(page.open,'weather','back to the Weather screen');}
// (1.4.33 fix, the user: no temperature on the car) the outside temperature subscribed for the badge, also when no face shows it
{const {demand}=require(root+'/data-demand'),{SOURCES}=require(root+'/aux-info'),ext=SOURCES.find(x=>x.field==='ExteriorTemperature');
 const base=(w)=>{const c={};spec.settings.forEach(x=>{c[x.key]=x.default;});D.normalize({hudWeather:w,hudAuxConfig:JSON.stringify({mode:'values',items:['boost','torque']}),clusterAuxConfig:JSON.stringify({mode:'values',items:['boost','torque']})},c);c.appEnabled=true;return c;};
 const on=demand(base('always'),'COMFORT'),off=demand(base('off'),'COMFORT');
 assert(on.fields.has(ext.iface+'.'+ext.field)&&on.aux.has('outside'),'asked with the badge on');assert(!off.aux.has('outside'),'not with it off (no face shows it)');}
// the worker: the helper's and the app's readings, the outside temperature asked for, the probe on, the overlay with the preview
{const src=fs.readFileSync(root+'/worker.js','utf8');
 assert(/weatherHud\.sample\(WH\.fromApp\(v\)/.test(src)&&/PD\.weatherOf\(hv\.hex\)/.test(src)&&/live && config\.hudWeather !== 'off' \|\| config\.roadLog === 'on' \? \['weather'\]/.test(src)&&/weatherOverlay\.tick\(/.test(src)&&/p === 'Weather'/.test(src)&&/weatherOverlay\.close\(\)/.test(src));}
console.log('PASS: the HUD weather badge: the helper\'s and the app\'s readings settled, always / when it changes / off (off by default), the outside temperature, drawn for each weather, its screen and Position / size part');
