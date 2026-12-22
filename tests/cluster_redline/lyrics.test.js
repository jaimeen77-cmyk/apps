'use strict';
// 1.6.45: the lyrics on the HUD's Music layout: the LRC text, the choice among the site's answers, the songs kept and
// fetched later, the way out (lyrics-net.js), the drawing, the settings and the worker. The words here are made up.
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),vm=require('vm'),{EventEmitter}=require('events');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),L=require(root+'/lyrics'),N=require(root+'/lyrics-net'),RL=require(root+'/redline-hud'),{settings}=require(root+'/policy'),{SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json');
const tmp=()=>fs.mkdtempSync(path.join(os.tmpdir(),'lyrics-')),flush=async()=>{for(let i=0;i<30;i++)await Promise.resolve();};
const LRC='[ar:Someone]\n[00:10.00]첫 번째 줄\n[00:12.50] 두 번째 <00:13.00>줄 \n[00:20.00]\n[00:30.00]세 번째 줄\n';
// the text
assert.deepStrictEqual(L.parse(LRC),[[10000,'첫 번째 줄'],[12500,'두 번째 줄'],[20000,''],[30000,'세 번째 줄']]);
assert.deepStrictEqual(L.parse('[offset:500]\n[00:05.00][00:01.5]a'),[[1000,'a'],[4500,'a']]);assert.deepStrictEqual(L.parse('no times\n[00:03]♪'),[[3000,'']]);
{const l=L.parse(LRC);assert.deepStrictEqual(L.at(l,0),{now:'',next:'첫 번째 줄',dots:0});assert.strictEqual(L.at(l,7500).dots,1);assert.strictEqual(L.at(l,8500).dots,2);assert.strictEqual(L.at(l,9500).dots,3);
 assert.deepStrictEqual(L.at(l,10000),{now:'첫 번째 줄',next:'두 번째 줄',dots:null});assert.deepStrictEqual(L.at(l,15000),{now:'두 번째 줄',next:'세 번째 줄',dots:null});assert.strictEqual(L.at(l,20000).dots,0);assert.deepStrictEqual(L.at(l,99000),{now:'세 번째 줄',next:'',dots:null});}
// names as YouTube Music writes them
assert.strictEqual(L.cleanTitle('밤 산책 (Official Video)'),'밤 산책');assert.strictEqual(L.cleanTitle('Song (feat. Someone) [MV]'),'Song');assert.strictEqual(L.cleanTitle('Song (Live)'),'Song (Live)','another version stays');assert.strictEqual(L.cleanTitle('(Official)'),'(Official)');
assert.strictEqual(L.cleanArtist('가수 이름 • 앨범'),'가수 이름');assert.strictEqual(L.cleanArtist('Someone - Topic'),'Someone');assert.strictEqual(L.cleanArtist('A, B & C'),'A');assert.strictEqual(L.shortTitle('모든 밤 (Every Night)'),'모든 밤');assert.strictEqual(L.shortTitle('(Every)'),'(Every)');
// the choice: synced, the same title, as long as the song; the Hangul one first
{const x=(o)=>Object.assign({trackName:'밤 산책',duration:200,syncedLyrics:LRC},o);assert.strictEqual(L.pick([x({duration:223})],'밤 산책',200000),null,'another version');assert.strictEqual(L.pick([x({syncedLyrics:null})],'밤 산책',200000),null);assert.strictEqual(L.pick([x({trackName:'Other'})],'밤 산책',200000),null);
 const latin=x({syncedLyrics:'[00:01.00]cheot'}),h=x({duration:202});assert.strictEqual(L.pick([latin,h],'밤 산책',200000),h);assert.strictEqual(L.pick({error:1},'a',1),null);}
assert(L.drawable(L.parse(LRC)));assert(!L.drawable([[0,'\u6f22\u5b57\u6f22\u5b57']]),'letters the fonts lack');
const song=(t,pos,o)=>Object.assign({title:t,artist:'가수',playing:true,time:{pos,dur:200000}},o),hit=t=>({trackName:t,duration:200,syncedLyrics:LRC});
(async()=>{
 {const dir=tmp();let state='offline',asked=[],answer=()=>({status:200,body:'[]'});const net={ready:()=>state,get:p=>{asked.push(decodeURIComponent(p));return Promise.resolve().then(()=>answer(p));}};
  let y=new L.Lyrics(dir,net),t=1e9;const run=async(ms,s)=>{for(let e=t+ms;t<e;t+=500){y.tick(t,s);await flush();}};
  // offline: listed, nothing asked; the next song too
  await run(1000,song('하나',0));assert.strictEqual(y.status().song,'wait');await run(6000,song('하나',0));assert.deepStrictEqual([y.status().want,y.status().song,asked.length],[1,'want',0]);await run(6000,song('둘',0));assert.strictEqual(y.status().want,2);
  // a song without a length is not listed
  await run(6000,{title:'라디오',artist:'',time:null});assert.deepStrictEqual([y.status().song,y.status().want],['length',2]);
  // the app starts again, online: the song now first, then the one waiting; the title and the artist sent, nothing else
  y=new L.Lyrics(dir,net);state='ok';answer=p=>({status:200,body:JSON.stringify([hit(decodeURIComponent(p).indexOf('하나')>=0?'하나':'둘')])});await run(12000,song('둘',11000));
  assert.deepStrictEqual(asked,['/api/search?track_name=둘&artist_name=가수','/api/search?track_name=하나&artist_name=가수']);assert.deepStrictEqual([y.status().have,y.status().want,y.status().song],[2,0,'have']);
  const v=y.view(song('둘',11000),0,'big');assert.deepStrictEqual(v,{now:'첫 번째 줄',next:'두 번째 줄',dots:null,style:'big'});assert.strictEqual(y.view(song('둘',11000),2000,'x').dots,3,'later');assert.strictEqual(y.view(song('둘',11000),-2000,'x').now,'두 번째 줄','earlier');
  // known now: shown offline, nothing asked again
  state='offline';y=new L.Lyrics(dir,net);await run(1000,song('하나',11000));assert(y.view(song('하나',11000),0));assert.strictEqual(asked.length,2);
  // the same name with another length is another version: not shown with these words
  await run(6000,song('하나',0,{time:{pos:0,dur:260000}}));
  // not there: both ways asked once, then left alone; 'fetch now' asks again
  state='ok';answer=()=>({status:200,body:'[]'});asked=[];await run(20000,song('셋',0));assert.strictEqual(y.status().song,'none');const n=asked.length;await run(60000,song('셋',0));assert.strictEqual(asked.length,n);assert(asked.some(a=>/\?q=셋 가수$/.test(a)));y.retry(t);await run(8000,song('셋',0));assert(asked.length>n);
  // trouble: fewer and fewer tries, the reason in the status, then it comes
  answer=()=>{throw Object.assign(new Error('x'),{code:'ECONNRESET'});};asked=[];await run(60000,song('넷',0));assert(asked.length>=2&&asked.length<=4,'tries '+asked.length);assert.strictEqual(y.status().error,'ECONNRESET');
  answer=()=>({status:503,body:''});y.retry(t);await run(3000,song('넷',0));assert.strictEqual(y.status().error,'HTTP 503');answer=()=>({status:200,body:JSON.stringify([hit('넷')])});y.retry(t);await run(3000,song('넷',11000));assert.strictEqual(y.status().song,'have');assert.strictEqual(y.status().error,null);
  // one song's own timing: kept with it, added to the one for all
  {const k=y.status().key;y.adjust(k+'|2500');assert.strictEqual(y.status().shift,2500);assert.strictEqual(y.view(song('넷',11000),0,'x').dots,2);const z=new L.Lyrics(dir,net);z.load();assert.strictEqual(z.songs[k].shift,2500);y.adjust(k+'|0');assert.strictEqual(y.view(song('넷',11000),0,'x').now,'첫 번째 줄');y.adjust('0123456789abcdef0123|500');y.adjust('x');}
  y.clear();assert.deepStrictEqual(fs.readdirSync(path.join(dir,'lyrics')),[]);assert.strictEqual(y.view(song('넷',11000),0),null);
  // a broken list: started anew
  fs.writeFileSync(path.join(dir,'lyrics','index.json'),'{');y=new L.Lyrics(dir,net);await run(4000,song('넷',0));assert.strictEqual(y.status().have,1);}
 // at most 500 songs, the ones not heard longest out, with their files
 {const dir=tmp(),y=new L.Lyrics(dir,{ready:()=>'offline'});y.load();fs.mkdirSync(path.join(dir,'lyrics'));for(let i=0;i<L.MAX_SONGS+5;i++)y.songs[('0000000000000000000'+i.toString(16)).slice(-20)]={state:'have',heard:i};const k='00000000000000000002';fs.writeFileSync(path.join(dir,'lyrics',k+'.lrc'),'x');y.save();assert.strictEqual(Object.keys(y.songs).length,L.MAX_SONGS);assert(!fs.existsSync(path.join(dir,'lyrics',k+'.lrc')));}
 // the way out
 {const dir=tmp(),sys=path.join(dir,'system.json'),req=[];let fail=0;const n=new N.LyricsNet(dir,{system:sys,resolve:(h,s)=>{assert.strictEqual(h,'lrclib.net');assert.deepStrictEqual(s,['8.8.8.8']);return Promise.resolve('104.21.1.1');},request:(ip,p,ca)=>{req.push([ip,p,!!ca]);return fail&&!ca?Promise.reject(Object.assign(new Error('c'),{code:'UNABLE_TO_GET_ISSUER_CERT_LOCALLY'})):Promise.resolve({status:200,body:'[]'});}});
  assert.strictEqual(n.ready(),'offline');fs.writeFileSync(sys,'{"ip":"10.1.1.2"}');assert.strictEqual(n.ready(),'unrouted');await assert.rejects(n.get('/api/search?q=a'));
  fs.writeFileSync(path.join(dir,'uplink.json'),'{"ip":"10.1.1.2","dns":["8.8.8.8"]}');assert.strictEqual(n.ready(),'ok');await n.get('/api/search?q=a');fail=1;await n.get('/api/search?q=b');await n.get('/api/search?q=c');assert.deepStrictEqual(req.map(r=>r[1].slice(-1)+r[2]),['afalse','bfalse','btrue','ctrue'],'an old Node: the newer roots');
  await assert.rejects(n.get('/other'));await assert.rejects(n.get('/api/a b'));
  ['10.0.0.1','192.168.1.1','160.48.199.1','127.0.0.1','172.20.1.1','100.64.0.1','169.254.1.1','::1'].forEach(i=>assert(!N.publicIp(i),i));assert(N.publicIp('104.21.1.1')&&N.publicIp('172.67.1.1'));
  N.ROOTS.forEach(c=>{const s=new (require('crypto').X509Certificate)(c);assert(s.ca&&s.verify(s.publicKey),'a self-signed root');});assert.doesNotThrow(()=>require('tls').createSecureContext({ca:N.ROOTS}));}
 // the drawing: both looks inside the room the song has, a repaint with a new line and not each second
 {const cfg=settings({hudDesign:'rl-music'}),MD=require(root+'/music-draw'),st=(ly,t)=>({config:cfg,rpm:900,gear:'D3',renderRpm:true,aux:{music:Object.assign({},MD.sample(),{time:{pos:t||83000,dur:214000}},ly?{lyrics:ly}:{})}}),pic=(ly,t)=>Buffer.from(RL.drawSized(st(ly,t),400,176).d).toString('base64');
  const a={now:'첫 번째 줄',next:'두 번째 줄',dots:null,style:'cover'},pics=[pic(null),pic(a),pic(Object.assign({},a,{style:'big'})),pic({now:'',next:'다음',dots:1,style:'cover'}),pic({now:'',next:'다음',dots:2,style:'cover'}),pic({now:'',next:'다음',dots:2,style:'big'}),pic(Object.assign({},a,{now:'아주 긴 가사 한 줄이 두 줄을 넘어서 세 줄까지 이어지는 경우에도 자리를 넘지 않습니다'}))];assert.strictEqual(new Set(pics).size,pics.length);
  assert.strictEqual(pic(a,83000),pic(a,83400),'not each second');assert.notStrictEqual(pic(null,83000),pic(null,84000),'without lyrics as before');assert.notStrictEqual(RL.key(st(a),'hud'),RL.key(st(Object.assign({},a,{now:'x'})),'hud'));}
 // the looks without the cover, and the whole cover: each its own picture; the whole cover repaints for a new song only
 {const MD=require(root+'/music-draw'),pic=(look,o,ly)=>Buffer.from(RL.drawSized({config:settings({hudDesign:'rl-music',musicLook:look}),rpm:900,gear:'D3',renderRpm:true,aux:{music:Object.assign({},MD.sample(),o,ly?{lyrics:ly}:{})}},400,176).d).toString('base64');
  const w={prev:'앞 줄',now:'첫 번째 줄',next:'두 번째 줄',dots:null},l=Object.assign({style:'lines'},w),n=Object.assign({style:'only'},w),all=[pic('title'),pic('full'),pic('lines',{},l),pic('only',{},n),pic('lines',{},Object.assign({},l,{prev:''})),pic('only',{},Object.assign({},n,{now:'',dots:2})),pic('full',{title:'아주 긴 제목이 여러 줄로 이어지는 노래의 이름 (Long Version)'}),pic('full',{cover:null})];assert.strictEqual(new Set(all).size,all.length);
  assert.notStrictEqual(RL.key({config:settings({hudDesign:'rl-music',musicLook:'full'}),rpm:900,gear:'D3',aux:{music:MD.sample()}},'hud'),RL.key({config:settings({hudDesign:'rl-music'}),rpm:900,gear:'D3',aux:{music:MD.sample()}},'hud'),'another look: painted again'); assert.strictEqual(pic('full',{time:{pos:1000,dur:200000}}),pic('full',{time:{pos:90000,dur:200000}}));assert.strictEqual(L.before([[0,'가'],[5,''],[9,'나'],[12,'다']],10),'가');assert.strictEqual(L.before([[0,'가'],[5,'']],6),'가');assert.strictEqual(L.before([[3,'가']],1),'');}
 // the settings
 {const values={};spec.settings.forEach(s=>values[s.key]=s.default);const p=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'1.6.45'),{Canvas}=require(root+'/kit/canvas');let live=null;
  const draw=()=>{const cv=new Canvas(1600,520);p.draw(cv,null,live);return cv.targets||p.layoutActions;},tap=id=>{const b=draw().find(x=>x.id===id);assert(b,id);(b.act||b.action||b.run).call(p);};
  p.selectTab(1);p.open='rlDesign';assert(!draw().some(x=>x.id==='music-lyrics'),'another layout: no button');tap('rl-music');assert.strictEqual(p.open,'lyrics','picked: its options');assert.strictEqual(values.hudDesign,'rl-music');p.back();assert.strictEqual(p.open,'rlDesign');tap('music-lyrics');assert.strictEqual(p.open,'lyrics');assert.strictEqual(settings(values).lyrics,'off','the look as before until another is chosen');
  ['full','title','cover','big','lines','only'].forEach((k,i)=>{tap('look-'+k);const c=settings(values);assert.strictEqual(c.musicLook,k);assert.strictEqual(c.lyrics,i>1?'on':'off',k+': the lyrics go with the look');assert.strictEqual(settings(Object.assign({},values,{hudDesign:'rl-standard'})).lyrics,'off','another layout: nothing looked for');});
  assert(!draw().some(x=>/^lyrics-(on|off)$/.test(x.id)),'no switch of its own');tap('look-more');assert.strictEqual(p.open,'lyricsMore');
  tap('lyrics-late');tap('lyrics-late');tap('lyrics-early');assert.strictEqual(values.lyricsShift,500);tap('lyrics-song-late');assert(!values.lyricsSongAt,'no song with lyrics');{const k='0123456789abcdef0123';live={lyrics:{net:'ok',song:'have',key:k,shift:1000}};tap('lyrics-song-late');tap('lyrics-song-late');assert.strictEqual(values.lyricsSongAt,k+'|2000','pressed twice before the worker answers');live.lyrics.key='1'+k.slice(1);live.lyrics.shift=0;tap('lyrics-song-early');assert.strictEqual(values.lyricsSongAt,'1'+k.slice(1)+'|-500');assert.strictEqual(settings(values).lyricsSongAt,values.lyricsSongAt);live=null;}live={lyrics:{net:'ok',have:3,want:1,none:2,error:'DNS',song:'have'},music:{title:'a',artist:'b'}};tap('lyrics-fetch');assert(values.lyricsFetchAt>0);
  tap('lyrics-clear');assert(!values.lyricsClearAt,'asked twice');tap('lyrics-clear');assert(values.lyricsClearAt>0);p.back();assert.strictEqual(p.open,'lyrics');draw();p.back();assert.strictEqual(p.open,'rlDesign');assert(draw().find(x=>x.id==='music-lyrics'));
  assert.strictEqual(settings({lyricsShift:9999}).lyricsShift,5000);assert.strictEqual(settings({musicLook:1}).musicLook,'title');}
 // (1.6.46) the cluster: its own look; the lines over the kept picture, painted again for a new line only; without lyrics the cover as before
 {const DR=require(root+'/draw'),F=require(root+'/cover-fill'),RS=require(root+'/render-state'),MD=require(root+'/music-draw'),l={prev:'앞 줄',now:'첫 번째 줄',next:'두 번째 줄',dots:null};
  const st=(look,ly,o,aux)=>({config:settings(Object.assign({clusterDesign:'rl-music',clusterMusicLook:look},aux?{}:{clusterAuxConfig:{mode:'off',items:[]}})),rpm:900,gear:'D3',renderRpm:true,now:1e12,torqueNm:200,aux:Object.assign({boost:0.5},{music:Object.assign({},MD.sample(),ly?{clusterLyrics:ly}:{},o)})}),pic=s=>Buffer.from(DR.draw(s).d).toString('base64');
  const plain=pic(st('fill')),all=[plain,pic(st('side',l)),pic(st('cover',l)),pic(st('words',l)),pic(st('cover',Object.assign({},l,{now:'다른 줄'}))),pic(st('words',{prev:'',now:'',next:'다음',dots:1})),pic(st('cover',l,{cover:null})),pic(st('side',l,{paused:true}))];assert.strictEqual(new Set(all).size,all.length);
  ['side','cover','words'].forEach(k=>{assert.strictEqual(pic(st(k,null)),plain,k+': a song without lyrics as before');assert.strictEqual(pic(st('fill',l)),plain);const s=st(k,l),a=DR.draw(s),d=Buffer.from(a.d);assert.strictEqual(DR.draw(s),a,'kept');assert(d.equals(Buffer.from(a.d)));
   assert.strictEqual(RS.key(st(k,l),'cluster'),RS.key(st(k,l,{time:{pos:1000,dur:200000}}),'cluster'),'the time repaints nothing');assert.notStrictEqual(RS.key(st(k,l),'cluster'),RS.key(st(k,Object.assign({},l,{now:'x'})),'cluster'));assert.notStrictEqual(pic(st(k,l,null,true)),pic(st(k,l)),'the readouts');});
  assert.deepStrictEqual([['rl-music','side','rl-standard','cover'],['rl-music','fill','rl-music','title'],['rl-standard','side','rl-standard','only'],['rl-standard','side','rl-music','only']].map(a=>{const c=settings({clusterDesign:a[0],clusterMusicLook:a[1],hudDesign:a[2],musicLook:a[3]});return [c.lyrics,c.lyricsCluster,c.lyricsHud].join();}),['on,true,false','off,false,false','off,false,false','on,false,true']);
  const values={};spec.settings.forEach(s=>values[s.key]=s.default);const p=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'x'),{Canvas}=require(root+'/kit/canvas'),tap=id=>{const cv=new Canvas(1600,520);p.draw(cv,null,null);const b=(cv.targets||p.layoutActions).find(x=>x.id===id);assert(b,id);(b.act||b.action||b.run).call(p);};
  p.selectTab(1);p.display=()=>'cluster';p.open='rlDesign';tap('rl-music');assert.strictEqual(p.open,'lyrics');['side','cover','words','fill','side'].forEach(k=>{tap('look-'+k);assert.strictEqual(settings(values).clusterMusicLook,k);});assert.strictEqual(settings(values).musicLook,'title','the HUD stays');tap('look-aux');assert.strictEqual(p.open,'auxMode');}
 // the package asks the Store for the internet
 assert(/template === 'cluster_redline'\) ready\.mguInternet = true/.test(fs.readFileSync(path.join(__dirname,'../../tools/store-build.js'),'utf8')));
 // the worker: off, nothing made; on, the words on the Music layout from the helper's song
 {const src=fs.readFileSync(path.join(__dirname,'../../apps/cluster_redline/worker.js'),'utf8'),dir=tmp(),config=settings({hudDesign:'rl-music',displayMode:'all',allHudOutput:'redline'}),made=[],seen=[];let time=0,timer=null;
  class FakeClient extends EventEmitter{constructor(){super();this.ready=false;this.backend='id7';this.targets='map:1088x480,hud:800x480';this.next=0;}connect(){this.ready=true;this.emit('ready');}image(){return ++this.next;}pixels(){}set(){}drop(){}close(){}}
  const painter={W:1088,H:480,draw:()=>({d:Buffer.alloc(4)}),difference:()=>({rects:[],pixels:Buffer.alloc(0)})},now=()=>1e12+time;
  const box={module:{exports:{}},Buffer,Date:class extends Date{static now(){return now();}},require:n=>{
   if(n==='fs')return {readFileSync:f=>{if(/manifest\.json$/.test(f))throw new Error('none');return JSON.stringify({id:'cluster-render',version:'0.4.0'});},writeFileSync(){},renameSync(){}};
   if(n==='path')return path;if(n==='./cluster_render_client')return {ClusterRender:FakeClient};if(n==='./draw')return painter;if(n==='./hud-compose')return Object.assign({},painter,{W:800,H:480,fullTarget:true});
   if(n==='./lyrics-net')return {LyricsNet:class{ready(){return 'ok';}get(){return Promise.resolve({status:200,body:JSON.stringify([hit('밤 산책')])});}}};
   if(n==='./lyrics')return Object.assign({},L,{Lyrics:class extends L.Lyrics{constructor(a,b){super(a,b);made.push(this);}view(a,b,c){const v=super.view(a,b,c);if(v)seen.push(v);return v;}}});
   if(n==='./lead-vehicle')return Object.assign({},require('../../apps/cluster_redline/lead-vehicle'),{LeadVehicle:class{sampleSpeed(){}sync(){}read(){return null;}frontGap(){return null;}status(){return {};}close(){}}});
   return require('../../apps/cluster_redline/'+n.slice(2));},process:{hrtime:()=>[Math.floor(time/1000),Math.floor((time%1000)*1e6)],once(){},removeListener(){},memoryUsage:process.memoryUsage},setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},console};
  // (the helper's answer stands in for its file: the worker's own reading is music-probe.test.js)
  const at=src.indexOf('{ const mv = musicOn && probeLive && probeLive.music');assert(at>0);vm.runInNewContext(src.slice(0,at)+"probeLive = { music: { title: '밤 산책', artist: '가수', playing: true, source: 'Android Auto', time: { pos: 11000, dur: 200000, at: Date.now() } } }; "+src.slice(at),box,{filename:'worker.js'});
  const worker=box.module.exports.start({dataDir:dir,app:new EventEmitter(),settings:{get:k=>config[k]},log:{warn(m){console.log(m);},info(){}},signals:{hasNative:()=>true,loadConfig:()=>{throw new Error('absent');},watch:()=>Promise.resolve({available:false,shutdown(){}})}});
  const run=async to=>{for(;time<=to;time+=100){const fn=timer;timer=null;fn();await flush();}};
  await run(5000);assert.strictEqual(made.length,0,'off');config.musicLook='cover';await run(16000);assert.strictEqual(made.length,1);assert(seen.length&&seen[seen.length-1].now==='첫 번째 줄',JSON.stringify(made[0]&&made[0].status()));
  seen.length=0;config.clusterDesign='rl-music';config.clusterMusicLook='cover';config.musicLook='title';await run(16300);assert(seen.length&&seen.every(v=>v.style==='lines'),'the cluster alone');
  config.lyricsSongAt=made[0].status().key+'|2500';await run(16700);assert.strictEqual(made[0].status().shift,2500,'this song only');
  config.lyricsClearAt=5;await run(17000);assert.deepStrictEqual(made[0].status().have,0,'deleted');worker.stop();}
 console.log('PASS: lyrics: LRC, choice, list, internet, drawing, settings and the worker');
})().catch(e=>{console.error(e);process.exitCode=1;});
