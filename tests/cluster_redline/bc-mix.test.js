'use strict';
// 1.6.94: BC mode's screens stay out of the common screen and out of another driver's settings.
//  1. the driver changes in BC mode: each gets their own common screen back, and it is what is kept for them;
//  2. a place never changed on the common screen, moved on a BC page: back at its default, not in a favourite either;
//  3. a page set up while BC mode is off: the common screen stays as it was; set up again it starts from the page.
// Usage: node bc-mix.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),path=require('path');
const stage=process.argv[2];if(!stage){console.log('SKIP: bc-mix needs a built stage');process.exit(0);}
const js=path.join(path.resolve(stage),'source/javascript'),BC=require(path.join(js,'bc-follow')),D=require(path.join(js,'display-config'));
const {SettingsPage,driverKeys}=require(path.join(js,'settings-ui')),{DriverProfiles,IFACE,FIELD}=require(path.join(js,'driver-profiles')),{Canvas}=require(path.join(js,'kit/canvas'));
const spec=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8')),FILE='/driver-profiles.json',M=require('./screens-menu');
const settle=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
// main.js's wiring, read from it, so that the test cannot drift from the app
const main=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/main.js'),'utf8'),line=(re)=>{const m=re.exec(main);assert(m,'main.js: '+re);return m[1];};
const APPLY=line(/apply: (\(values, display\) => \{.*\}) \}\);/),LEAVE=line(/bcFollow\.beforeLeave = (.*);\n/),EDITING=line(/bcFollow\.editing = (.*);\n/),BEFORE=line(/before: (\(\) => \{.*?\}), applied/),APPLIED=line(/applied: (\(\) => \{.*?\}) \}\);/);
assert(main.indexOf("require('./bc-follow').recover(ctx.settings)")>0&&main.indexOf('.recover(ctx.settings)')<main.indexOf('new DriverProfiles('),'recovered before the drivers are read');
const wire=(src,page)=>new Function('page','return '+src)(page);
// one run of the app on the stored settings (v) and files
async function start(v,files){
 const L=[],set=(o)=>{const ks=Object.keys(o).filter(k=>v[k]!==o[k]);ks.forEach(k=>{v[k]=o[k];});ks.forEach(k=>L.slice().forEach(f=>f(k,v[k])));};
 const st={schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;L.slice().forEach(f=>f(k,x));},setMany:set,onChange:f=>L.push(f)};
 BC.recover(st);let feed=null;const signals={hasNative:()=>true,loadConfig:()=>({fields:{IndicatorSteeringColumn:{}}}),watch:(i,n,h)=>{if(i===IFACE)feed=h[FIELD];return Promise.resolve({shutdown(){}});}};
 const page=new SettingsPage(st,()=>{},'t'),io={readFileSync:f=>{if(!(f in files))throw new Error('ENOENT');return files[f];},writeFileSync:(f,t)=>{files[f]=t;}};
 const drivers=new DriverProfiles({settings:st,signals,fs:io,file:FILE,keys:()=>driverKeys(spec.settings),before:wire(BEFORE,page),applied:wire(APPLIED,page)});
 const f=new BC.BcFollow({settings:st,signals,apply:wire(APPLY,page)});page.bcFollow=f;f.beforeLeave=wire(LEAVE,page);f.editing=wire(EDITING,page);await settle();
 const tap=(id)=>{const cv=new Canvas(1600,520);page.draw(cv,'',{});const t=cv.targets.find(x=>x.id===id);assert(t,'no button '+id);t.run();};
 return {v,st,page,f,drivers,files,tap,driver:(id)=>feed(id),profile:(id)=>drivers.profiles[id],
  stop(){drivers.stop();f.stop();BC.setNow({cluster:false,hud:false});}};}
const fresh=(more)=>{const v={};spec.settings.forEach(s=>{v[s.key]=s.default;});return Object.assign(v,{allClusterOutput:'bc',sportClusterOutput:'redline',allHudOutput:'bc',sportHudOutput:'redline',bcHmi:'ID7',bcIndex:2},more);};
const both=()=>BC.setNow({cluster:true,hud:true}),off=()=>BC.setNow({cluster:false,hud:false});
const def=(k)=>{if(/RlLayouts$/.test(k))return '{}';const s=spec.settings.find(x=>x.key===k);return s&&s.default!==undefined?s.default:D.defaults[k];},at=(v,k)=>v[k]===undefined?def(k):v[k];
(async()=>{
 // 1. two drivers with common screens of their own
 const common={A:{hudDesign:'rl-arc',clusterDesign:'rl-dial',hudRlGearOffsetX:15,clusterOffsetX:20},B:{hudDesign:'rl-classic',clusterDesign:'rl-standard',hudRlGearOffsetX:0,clusterOffsetX:0}};
 const is=(o,id,what)=>Object.keys(common[id]).forEach(k=>assert.strictEqual(at(o,k),common[id][k],what+': '+k));
 {const files={};let r=await start(fresh({driverProfiles:'on'}),files);
  r.driver('B');r.st.setMany({hudDesign:'rl-classic',clusterDesign:'rl-standard'});
  r.driver('A');r.st.setMany(common.A);
  both();assert.strictEqual(r.v.clusterDesign,'rl-tyres','A in BC mode: the page');is(r.profile('A'),'A','kept for A: the common screen, not the page');
  r.st.set('hudRlGearOffsetX',44);   // by hand, on the page
  r.driver('B');assert.strictEqual(r.v.clusterDesign,'rl-tyres','B in BC mode: the page');is(r.profile('A'),'A','A left');
  assert.strictEqual(JSON.parse(r.profile('A').bcHudPages).ID7.trip.layout.hudRlGearOffsetX,44,'the hand change is kept for A\'s page');assert(!r.v.bcHudPages,'and is not on B\'s');
  off();is(r.v,'B','BC mode ends: B\'s common screen');is(r.profile('B'),'B','kept for B');
  both();r.driver('A');off();is(r.v,'A','A again, BC mode ends');is(r.profile('B'),'B','B unharmed');
  // a driver in BC mode, the next one without it
  r.driver('B');r.st.setMany({allClusterOutput:'redline',allHudOutput:'redline'});r.driver('A');both();r.driver('B');is(r.v,'B','B has no BC mode');assert.strictEqual(r.v.bcCommon,'{}','nothing of A kept aside');off();is(r.v,'B','and stays so');r.driver('A');
  // a restart in BC mode, by the same driver and by the other
  both();r.st.set('hudRlGearOffsetX',51);r.stop();
  r=await start(r.v,files);r.driver('A');assert.strictEqual(r.v.hudRlGearOffsetX,51,'the same driver: the page as it was left');both();off();is(r.v,'A','restarted, A');
  r.st.setMany({});r.driver('B');r.st.setMany({allClusterOutput:'bc',allHudOutput:'bc'});r.driver('A');both();r.stop();
  r=await start(r.v,files);both();r.driver('B');off();is(r.v,'B','restarted with B');r.driver('A');is(r.v,'A','and A');
  // a file of a version before: the page's values are in the last driver's settings
  both();r.stop();const old=JSON.parse(files[FILE]);delete old.last;Object.keys(common.A).concat('clusterAuxConfig','hudAuxConfig','hudAlertStyle','clusterAlertStyle').forEach(k=>{old.profiles.A[k]=r.v[k];});
  for(const who of ['A','B']){const o={[FILE]:JSON.stringify(old)},n=await start(Object.assign({},r.v),o);n.driver(who);both();off();is(n.v,who,'updated, '+who);n.driver(who==='A'?'B':'A');is(n.v,who==='A'?'B':'A','updated, then the other');n.stop();}
  // a new driver in BC mode starts with the common screen
  {const n=await start(Object.assign({},r.v),{[FILE]:files[FILE]});n.driver('A');both();n.driver('C');is(n.profile('C'),'A','a new driver');n.stop();}
 }
 for(const d of ['hud','cluster']){const N=d==='hud'?'Hud':'Cluster',pk=BC.PAGES_KEY[d],only=()=>BC.setNow({cluster:d==='cluster',hud:d==='hud'});
  const moved=d==='hud'?['hudRlGearOffsetX','hudRlRpmOffsetY','hudOffsetX','hudWidthScale','hudArNavOffsetX']:['clusterRlGearOffsetX','clusterRlRpmOffsetY','clusterOffsetX','clusterWidthScale'];
  // 2. never moved on the common screen, moved on the page
  {const v=fresh({[d+'Design']:'rl-arc'}),r=await start(v,{});moved.forEach(k=>{delete v[k];});only();moved.forEach(k=>r.st.set(k,def(k)+7));
   r.page.registerFavorite(1);const fav=JSON.parse(v.favorite1).values;moved.forEach(k=>assert(!(k in fav),'not in the favourite: '+k));
   off();assert.strictEqual(at(v,d+'RlLayouts'),'{}','nor among the places each layout keeps');moved.forEach(k=>assert.strictEqual(at(v,k),def(k),'back on the common screen: '+k));
   only();moved.forEach(k=>assert.strictEqual(v[k],def(k)+7,'still the page\'s: '+k));
   // kept by a version before: what it left out was never changed
   const all=JSON.parse(v.bcCommon);delete all[d][moved[0]];v.bcCommon=JSON.stringify(all);off();assert.strictEqual(at(v,moved[0]),def(moved[0]),'kept by a version before');r.stop();}
  // 3. set up while BC mode is off
  {const v=fresh({[d+'Design']:'rl-arc',[d+'RlGearOffsetX']:5}),r=await start(v,{}),p=r.page,shown=()=>JSON.stringify(p.modeEditKeys(d).map(k=>at(v,k))),was=shown();
   const open=(key)=>M.step(p,'design',d,'page-'+key);
   const move=(x)=>{p.setValues(p.designSwitch('rl-dial',d));p.bcLayout();p.decoStep('place');r.st.set(d+'RlGearOffsetX',x);},saved=(key)=>JSON.parse(v[pk]).ID7[key];
   open('trip');move(30);r.tap('done');assert.strictEqual(saved('trip').design,'rl-dial');assert.strictEqual(saved('trip').layout[d+'RlGearOffsetX'],30);assert.deepStrictEqual(JSON.parse(shown()),JSON.parse(was),d+': Done: the common screen as it was');
   open('trip');assert.strictEqual(v[d+'Design'],'rl-dial','set up again: from the page');assert.strictEqual(v[d+'RlGearOffsetX'],30);const text=v[pk];p.back();assert.strictEqual(shown(),was,'Back');assert.strictEqual(v[pk],text);
   // the settings screen left, or another tab: kept once Position / size is reached, else cancelled
   open('trip');move(31);p.leave();assert.strictEqual(saved('trip').layout[d+'RlGearOffsetX'],31);assert.strictEqual(shown(),was,'left');assert.strictEqual(p.bcEdit,null);
   open('trip');p.selectTab(0);assert.strictEqual(shown(),was,'another tab');assert.strictEqual(p.bcEdit,null);
   // BC mode comes while it is set up: the common screen is the one before the setup
   open('media');move(33);only();assert.strictEqual(v[d+'RlGearOffsetX'],33,'the setup goes on');r.tap('done');assert.strictEqual(v[d+'RlGearOffsetX'],31,'then the page in step');off();assert.strictEqual(shown(),was,'and the common screen');
   assert.strictEqual(saved('trip').layout[d+'RlGearOffsetX'],31);assert.strictEqual(saved('media').layout[d+'RlGearOffsetX'],33);
   // in BC mode: another page than the one shown, and a BC press meanwhile
   only();open('media');move(34);r.tap('done');assert.strictEqual(v[d+'RlGearOffsetX'],31,'the page shown stays');open('trip');p.bcLayout();p.decoStep('place');r.st.set(d+'RlGearOffsetX',35);r.f.here('media');assert.strictEqual(v[d+'RlGearOffsetX'],35,'a BC press leaves the setup alone');r.tap('done');assert.strictEqual(v[d+'RlGearOffsetX'],34,'then the page in step');
   off();assert.strictEqual(saved('trip').layout[d+'RlGearOffsetX'],35);assert.strictEqual(saved('media').layout[d+'RlGearOffsetX'],34);assert.strictEqual(shown(),was);
   // a driver change while it is set up: finished for the driver leaving
   r.st.set('driverProfiles','on');await settle();r.driver('A');open('trip');move(36);r.driver('B');assert.strictEqual(p.bcEdit,null);assert.strictEqual(shown(),was);assert.strictEqual(JSON.parse(r.profile('A')[pk]).ID7.trip.layout[d+'RlGearOffsetX'],36);
   r.stop();}
  // the app stopped (no warning) while a page or a mode's own screen is being set up, only opened or already changed
  for(const kind of ['bc','mode'])for(const change of [false,true])for(const id of [null,'A'])for(const inBc of [false,true]){
   const what=[d,kind,change,id,inBc].join(' '),files={},v=fresh({[d+'Design']:'rl-arc',[d+'RlGearOffsetX']:15,driverProfiles:id?'on':'off'});let r=await start(v,files);if(id)r.driver(id);
   const p=r.page,look=()=>JSON.stringify(p.modeEditKeys(d).map(k=>at(v,k))),was=look();if(inBc)only();M.step(p,'design',d,kind==='bc'?'page-media':'mode-sport');
   if(change){p.setValues(p.designSwitch('rl-dial',d));p.bcLayout();p.decoStep('place');r.st.set(d+'RlGearOffsetX',30);}
   const text=JSON.stringify(v);r.drivers.save();r.f.stop();r.drivers.stop();BC.setNow({cluster:false,hud:false});Object.keys(v).forEach(k=>delete v[k]);Object.assign(v,JSON.parse(text));
   r=await start(v,files);if(id)r.driver(id);only();off();assert.strictEqual(look(),was,'stopped during a setup: '+what);assert(!v.bcEditBefore);if(id)assert.strictEqual(r.profile(id)[d+'Design'],'rl-arc',what);r.stop();}}
 // (1.6.96) All settings: default pressed in BC mode: the common screen too, and it stays so; each driver's own
 for(const id of [null,'A']){const moved={hudDesign:'rl-arc',clusterDesign:'rl-dial',hudRlGearOffsetX:15,clusterOffsetX:20},r=await start(fresh(Object.assign({driverProfiles:id?'on':'off'},moved)),{}),v=r.v;
  if(id){r.driver('B');r.driver('A');}both();r.page.resetAll(1000);r.page.resetAll(2000);
  const plain=(what)=>Object.keys(moved).concat('hudRlLayouts','clusterRlLayouts','hudAuxConfig','clusterAuxConfig').forEach(k=>assert.strictEqual(at(v,k),def(k),'reset in BC mode, '+what+': '+k));
  plain('at once');off();plain('BC mode ended');assert(!v.bcPages&&!v.bcHudPages,'the BC pages too');both();off();plain('later');
  if(id){r.driver('B');Object.keys(moved).forEach(k=>assert.strictEqual(at(v,k),moved[k],'B keeps theirs: '+k));r.driver('A');plain('A again');}r.stop();}
 // (1.6.96, 1.7.9) the cards of the BC pages: name and state inside their card; a page's menu: its extra values in whole words only
 for(const d of ['hud','cluster'])for(const hmi of ['ID7','ID8']){const v=fresh({bcHmi:hmi}),all={[hmi]:{}},ids=['batteryCharge','gearbox','coolant','batteryVoltage'],L=D.LABELS,{tr}=require(path.join(js,'strings'));
  BC.PAGES[hmi].forEach(([k],i)=>{all[hmi][k]={kind:'redline',design:['rl-ramp','rl-gg','rl-tyres','own'][i%4],alert:'circle',aux:JSON.stringify({mode:'values',items:ids}),layout:{a:1}};});v[BC.PAGES_KEY[d]]=JSON.stringify(all);
  const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set(){}},()=>{},'t'),shot=()=>{const cv=new Canvas(1600,520),got=[],text=cv.text;cv.text=function(s,x,y,size,c,o){got.push({s:String(s),x,y,size,o});return text.apply(this,arguments);};page.draw(cv,'',{});return {cv,got};};
  page.selectTab(d==='hud'?1:2);{const {cv,got}=shot(),cards=cv.targets.filter(t=>/^page-/.test(t.id));assert.strictEqual(cards.length,BC.PAGES[hmi].length);
   cards.forEach(c=>{const mine=got.filter(g=>g.s&&g.o&&g.o.align==='center'&&g.x===c.x+c.w/2&&g.y>c.y&&g.y<c.y+c.h);assert.strictEqual(mine.length,2,c.id);mine.forEach(g=>assert(cv.textWidth(g.s,g.size,g.o)<=c.w-10&&g.size>=13&&!/…/.test(g.s),d+' '+hmi+' '+g.s));});}
  BC.PAGES[hmi].forEach(([k])=>{M.open(page,d,'page-'+k);const b=shot().cv.targets.find(t=>t.id==='deco-aux');assert(b,k);const p=b.label.slice(b.label.indexOf(': ')+2),m=/ \+(\d)$/.exec(p),w=p.replace(/ \+\d$/,'').split(' · ');assert.deepStrictEqual(w,ids.slice(0,w.length).map(x=>tr(L[x])),p);assert.strictEqual(w.length+(m?Number(m[1]):0),4,p);});}
 // stopped in Sport with BC mode, started in Comfort without: the common screen, not the page
 {const v=fresh({allClusterOutput:'redline',sportClusterOutput:'bc',allHudOutput:'redline',sportHudOutput:'bc',hudDesign:'rl-arc',clusterDesign:'rl-dial'}),r=await start(v,{});both();r.f.stop();
  const code="const BC=require("+JSON.stringify(path.join(js,'bc-follow'))+"),v="+JSON.stringify(v)+",st={get:k=>v[k],set:(k,x)=>{v[k]=x;},onChange(){}};new BC.BcFollow({settings:st,signals:{loadConfig:()=>null},apply(){}});BC.setNow({cluster:false,hud:false});console.log(v.hudDesign+' '+v.clusterDesign);";
  assert.strictEqual(require('child_process').execFileSync(process.execPath,['-e',code]).toString().trim(),'rl-arc rl-dial','started out of BC mode');r.stop();}
 console.log('PASS: BC mode screens stay out of the common screen, the favourites and another driver\'s settings');
})().catch(e=>{console.error(e);process.exitCode=1;});
