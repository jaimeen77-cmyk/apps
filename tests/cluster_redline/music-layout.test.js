'use strict';
// 1.5.53 / helper 0.13.22 (the user chose both drafts: a line under any layout and a Music layout of its own): the song now
// from the helper's probe (the instance playing, else the one changed last; Android Auto's own name skipped), its cover
// (a PNG made small by the helper, handed over once for each new one), the Music layout (HUD only) and the music line.
// Usage: node music-layout.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),zlib=require('zlib');
const root=path.join(path.resolve(process.argv[2]),'source/javascript'),repo=path.join(__dirname,'../..');
const PR=require(path.join(repo,'native/redline-lead/probe')),PNG=require(path.join(repo,'native/redline-lead/png'));
const RL=require(root+'/redline-hud'),{settings}=require(root+'/policy'),D=require(root+'/display-config'),MD=require(root+'/music-draw');
// an item as the car sends it: [u32 length] then [u8 key][u32 length][u32 type 2][u32 length][UTF-16 BE with BOM, 0-ended]
const str=(k,s)=>{const t=Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(s,'utf16le').swap16(),Buffer.from([0,0])]),b=Buffer.alloc(4);b.writeUInt32BE(t.length);const v=Buffer.concat([b,t]),h=Buffer.alloc(9);h[0]=k;h.writeUInt32BE(v.length,1);h.writeUInt32BE(2,5);return Buffer.concat([h,v]);};
const item=(o)=>{const body=Buffer.concat([str(3,o.title),str(5,o.artist)].concat(o.cover?[str(0x11,o.cover)]:[])),l=Buffer.alloc(4);l.writeUInt32BE(body.length);return Buffer.concat([l,body]).toString('hex');};
const val=(hex,at)=>({n:1,hex,at});
// the song now: the playing one first, else the last changed; Android Auto's own name while nothing plays left out
{const v={'currentItemMetadata@2':val(item({title:'봄날',artist:'방탄소년단'}),100),'playerState@2':val('02',100),
  'currentItemMetadata@41':val(item({title:'River Flows in You',artist:'이루마',cover:'/var/cache/projectedmodes/aapd-cover-art-1.png'}),50),'playerState@41':val('01',60)};
 let s=PR.songOf(v);assert.deepStrictEqual([s.inst,s.source,s.playing,s.title,s.artist],[41,'Android Auto',true,'River Flows in You','이루마']);
 v['playerState@41']=val('03',200);v['playerState@2']=val('01',210);s=PR.songOf(v);assert.deepStrictEqual([s.source,s.title,s.playing],['USB','봄날',true]);
 v['playerState@2']=val('02',300);v['currentItemMetadata@41']=val(item({title:'Android Auto',artist:''}),400);s=PR.songOf(v);assert.strictEqual(s.title,'봄날','the paused USB song, not Android Auto\'s own name');assert.strictEqual(s.playing,false);
 assert.strictEqual(PR.songOf({currentItemMetadata:val('00000000',1)}),null);}
// a PNG as Android Auto keeps it, read and made small (any colour type the encoder may give)
const png=(w,h,type,px)=>{const ch={0:1,2:3,6:4}[type],rows=[];for(let y=0;y<h;y++){rows.push(Buffer.from([y%5]));const r=Buffer.alloc(w*ch);for(let x=0;x<w;x++)for(let c=0;c<ch;c++)r[x*ch+c]=px(x,y)[c];
  // the filter applied as written (Sub, Up, Average, Paeth), so the reader has each to undo
  const f=y%5,prev=y?rows.raw:Buffer.alloc(w*ch),out=Buffer.alloc(r.length);for(let i=0;i<r.length;i++){const a=i>=ch?r[i-ch]:0,b=prev[i],c=i>=ch?prev[i-ch]:0,p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
   out[i]=(r[i]-(f===1?a:f===2?b:f===3?(a+b)>>1:f===4?(pa<=pb&&pa<=pc?a:pb<=pc?b:c):0))&255;}rows.raw=r;rows.push(out);}
 const chunk=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);return Buffer.concat([l,Buffer.from(t,'latin1'),d,Buffer.alloc(4)]);},ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=type;
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ih),chunk('IDAT',zlib.deflateSync(Buffer.concat(rows.filter(Buffer.isBuffer)))),chunk('IEND',Buffer.alloc(0))]);};
{const f=(x,y)=>[x*3&255,y*5&255,(x+y)&255,255];
 [2,6,0].forEach(t=>{const im=PNG.decode(png(40,30,t,f)),i=(12*40+17)*3;assert.deepStrictEqual([im.w,im.h],[40,30]);
  if(t)assert.deepStrictEqual([im.rgb[i],im.rgb[i+1],im.rgb[i+2]],[51,60,29],'type '+t);else assert.strictEqual(im.rgb[i],51);});
 const th=PNG.thumb(PNG.decode(png(40,30,2,()=>[200,10,10])),16);assert.strictEqual(th.length,16*16*3);assert.deepStrictEqual([th[0],th[1],th[2]],[200,10,10]);
 assert.throws(()=>PNG.decode(Buffer.from('ffd8ffe0','hex')));}
// the cover handed over once: the helper keeps sending it until the app says it has that one (coverWant)
{const dir='/var/cache/projectedmodes/',p=new PR.Probe(fs.mkdtempSync(path.join(os.tmpdir(),'oap-')));let file=null;
 try{fs.mkdirSync(dir,{recursive:true});file=path.join(dir,'redline-test-'+process.pid+'.png');fs.writeFileSync(file,png(64,64,2,()=>[10,200,30]));}catch(e){file=null;}
 p.values={'currentItemMetadata@41':val(item({title:'Winter Moments',artist:'Morunas',cover:file||'/var/cache/projectedmodes/none.png'}),10),'playerState@41':val('01',10)};
 try{const m=p.music(1000);assert.strictEqual(m.title,'Winter Moments');
  if(file){assert.strictEqual(m.cover.kind,'png');assert(m.cover.data,'sent while the app does not have it');p.coverWant=m.cover.seq;const m2=p.music(1100);assert.strictEqual(m2.cover.seq,m.cover.seq);assert(!m2.cover.data,'not sent again');
   /* (1.6.27, helper 0.14.21) a new cover's pixels once in a light message too (the value change's), not only in the once-a-second one */
   p.coverWant=-1;p.coverArt.sent=null;/* (a new cover not sent yet) */const L1=p.music(1200,true);assert(L1.cover.data,'once in a light message');assert(!p.music(1300,true).cover.data,'then only once a second');assert(p.music(1400).cover.data,'the once-a-second one until the app has it');
   assert.strictEqual(Buffer.from(m.cover.data,'base64').length,m.cover.w*m.cover.h*3);}
  else assert(m.cover.error,'no cover file: said so');
  assert(!/song now|0xb042/.test(p.text(2000)),'0.13.23: not in probe.txt');}
 finally{if(file)try{fs.unlinkSync(file);}catch(e){}}}
// the Music layout: HUD only, its elements, the picture follows the song and the cover; nothing playing says so
{const cfg=settings({hudDesign:'rl-music'});assert.strictEqual(RL.style(cfg,'hud'),'music');assert(!RL.HUD_ONLY.includes('music'),'(1.6.17) the cluster too');
 assert.strictEqual(settings({clusterDesign:'rl-music'}).clusterDesign,'rl-music','(1.6.17) the album cover on the cluster');
 assert.deepStrictEqual(RL.elements(cfg,'hud').map(e=>e.key),['RlGauge']);
 const st=m=>({config:cfg,rpm:900,gear:'D3',aux:{music:m},renderRpm:true}),pic=m=>Buffer.from(RL.drawSized(st(m),400,176).d),s=MD.sample();
 const a={title:'봄날',artist:'방탄소년단',source:'USB',playing:true,cover:null};
 assert(!pic(a).equals(pic(Object.assign({},a,{title:'바램'}))),'the title');assert(!pic(a).equals(pic(Object.assign({},a,{cover:s.cover}))),'the cover drawn');
 assert(!pic(a).equals(pic(Object.assign({},a,{playing:false}))),'paused: the title grey');
 assert.notStrictEqual(RL.keys(st(a),'hud')('gauge'),RL.keys(st(Object.assign({},a,{cover:{seq:5,w:1,h:1,rgb:Buffer.alloc(3)}})),'hud')('gauge'),'a new cover repaints');
 const texts=m=>{const out=[],{Canvas}=require(root+'/kit/canvas'),t0=Canvas.prototype.text;Canvas.prototype.text=function(x){out.push(String(x));return t0.apply(this,arguments);};try{RL.drawSized(st(m),400,176);}finally{Canvas.prototype.text=t0;}return out;};
 assert(texts(a).includes('봄날')&&texts(a).includes('방탄소년단')&&texts(a).includes('USB'));
 assert(texts(null).some(x=>/음악 정보 없음|No music/.test(x)),'nothing playing');
 const long=texts(Object.assign({},a,{title:'꽃날(Flower Day) - 황진이(Hwang Jin Yi) OST (서웅석) | 피아노 커버'}));assert(long.some(x=>/^꽃날/.test(x))&&long.filter(x=>x!=='PianiCast'&&x!=='USB'&&x!=='방탄소년단'&&!/^[0-9D]+$/.test(x)).length>=2,'(1.5.54) a long title on more lines, smaller: '+long.join(' | '));
 {const w=MD.wrap({textWidth:(t)=>t.length*10},'River Flows in You',10,100,{},2);assert.strictEqual(w.length,2);assert(!/ $/.test(w[0]));}}
// the music line: off by default, its place in HUD features, kept by a favourite, not by a screen or BC page
{assert.strictEqual(settings({}).hudMusic,'off');assert.strictEqual(settings({hudMusic:'on'}).hudMusic,'on');assert.strictEqual(settings({hudMusic:'x'}).hudMusic,'off');assert.strictEqual(settings({hudMusic:'change'}).hudMusic,'change','(1.5.93) a new song for 3 s');
 const r=D.musicRect(settings({}));assert.deepStrictEqual([r.w,r.h,r.x],[340,88,230]);assert(!D.designKey('hudMusicOffsetX'));
 const L=MD.drawLine(MD.sample(),340,88);assert.strictEqual(L.w,340);assert(L.d.some((v,i)=>i%4===3&&v>0));
 assert.notStrictEqual(MD.key({title:'a',artist:'b'}),MD.key({title:'a',artist:'c'}));}
// the worker: the probe asked for while either shows, the cover it has said, the line not over the Music layout
{const src=fs.readFileSync(path.join(repo,'apps/cluster_redline/worker.js'),'utf8');
 assert(/c\[d\+'Design'\]==='rl-music'/.test(src)&&/config\.hudMusic==='on'\|\|config\.hudMusic==='change'/.test(src)&&/musicOn \? \['music'\]/.test(src));
 assert(/cmd\.coverSeq = musicCoverSeq/.test(src)&&/config\.hudDesign !== 'rl-music' && musicNow/.test(src)&&/musicOverlay\.close\(\)/.test(src));
 const lead=fs.readFileSync(path.join(repo,'native/redline-lead/redline-lead.js'),'utf8');assert(/probe\.coverWant = c\.coverSeq/.test(lead));}
// (1.5.93, the user) 'New song, 3 s': shown for 3 s, faded out over 0.5 s (opacity only), shown again for the next song;
// the same song played again after a pause is not shown again; 'on' always; a preview always
{const MO=require(root+'/music-overlay'),sets=[],cl={image:()=>1,pixels(){},set:(r,o)=>sets.push(o),drop(){}},o=new MO.MusicOverlay(cl),c=Object.assign(settings({}),{hudMusic:'change'});
 const a={title:'Hype Boy',artist:'NewJeans',playing:true},b={title:'Ditto',artist:'NewJeans',playing:true},op=()=>{for(let i=sets.length-1;i>=0;i--)if('opacity' in sets[i])return sets[i].opacity;return 1;},vis=()=>!!(o.layer&&o.layer.visible);
 assert.strictEqual([MO.SHOW_MS,MO.FADE_MS].join(),'3000,500');
 assert(o.tick(a,c,null,1000)&&vis()&&op()===1,'a new song: shown');assert(o.tick(a,c,null,3900)&&op()===1,'still at 2.9 s');
 assert(o.tick(a,c,null,4250)&&vis()&&op()===0.5,'half faded at 3.25 s: '+op());const n=sets.length;o.tick(a,c,null,4260);assert.strictEqual(sets.length,n,'no message while the step is the same');
 assert(!o.tick(a,c,null,4500)&&!vis(),'gone at 3.5 s');assert(!o.tick(Object.assign({},a,{playing:false}),c,null,9000)&&!vis(),'paused, the same song: not again');
 assert(!o.tick(a,c,null,9500)&&!vis(),'the same song playing again: not again');
 assert(o.tick(b,c,null,10000)&&vis()&&op()===1,'the next song: shown again at full');
 assert(o.tick(b,Object.assign({},c,{hudMusic:'on'}),null,20000)&&vis()&&op()===1,'on: always');
 assert(o.tick(null,c,MD.sample(),30000)&&vis(),'the Position / size preview always');
 const w=fs.readFileSync(path.join(repo,'apps/cluster_redline/worker.js'),'utf8');assert(/musicSample\(\) : null, at\); \}/.test(w),'the worker gives the time');}
// (1.7.18, a cafe user: the radio on, a song of the USB came up now and then)
{const MO=require(root+'/music-overlay'),cl={image:()=>1,pixels(){},set(){},drop(){}},S=(o)=>Object.assign({title:'a',artist:'b',inst:2,playing:true,paused:false},o),off={playing:false,paused:true};
 const make=(mode)=>{const o=new MO.MusicOverlay(cl),c=Object.assign(settings({}),{hudMusic:mode});return (v,t)=>o.tick(v,c,null,t);};
 {const f=make('change');assert(f(S(off),0),'never seen playing: once, as before');assert(!f(S(off),4000));
  for(let t=10000;t<60000;t+=10000){assert(!f(null,t));assert(!f(S(off),t+500),'covered for a moment (ACC, an alert): not a new song');}
  assert(f(S({title:'n',inst:41}),70000));assert(!f(S(off),74000),'back to a source with its old song');assert(!f(S({title:'n',inst:41}),75000));assert(f(S({title:'m',inst:41}),76000),'another song');assert(!f(null,77000));assert(f(S({title:'m',inst:41}),78000),'still within its 3 s');assert(!f(S({title:'m',inst:41}),80000));}
 {const f=make('on');assert(f(S(),0));assert(f(S({playing:false}),1000),'the short stop between songs');assert(!f(S(off),3000),'paused: gone');assert(f(S(),9000),'goes on: again');assert(!f(null,9500));assert(f(S(),9600));assert(f(S(Object.assign({inst:41},off)),12000),'a source that never said it plays: as before');}}
// png.js goes to the car with the helper
{const comp=JSON.parse(fs.readFileSync(path.join(repo,'native/redline-lead/component.json'),'utf8'));assert(comp.files.some(f=>f.path==='png.js'),'png.js installed');}
// (1.5.54) still too long on two lines: smaller, on three (or four), whole
{const cfg=settings({hudDesign:'rl-music'}),out=[],{Canvas}=require(root+'/kit/canvas'),t0=Canvas.prototype.text;Canvas.prototype.text=function(x,a,b,size){out.push([String(x),size]);return t0.apply(this,arguments);};
 try{RL.drawSized({config:cfg,rpm:900,gear:'D3',aux:{music:{title:'꽃날(Flower Day) - 황진이(Hwang Jin Yi) OST (서웅석) | 피아노 커버',artist:'PianiCast',source:'Android Auto',playing:true}},renderRpm:true},400,176);}finally{Canvas.prototype.text=t0;}
 const t=out.filter((x,i)=>!['PianiCast','Android Auto'].includes(x[0])&&!/^[0-9D]+$/.test(x[0])&&out.findIndex(y=>y[0]===x[0])===i);assert(t.length>=3&&!t.some(x=>/…$/.test(x[0])),'three lines or more, smaller, nothing cut: '+t.map(x=>x[0]).join(' | '));assert(t.join(' ').indexOf('피아노')>=0||t.map(x=>x[0]).join(' ').indexOf('커버')>=0);}
// (1.5.55, helper 0.13.23) USB covers are JPEG: jpeg.js reads baseline JPEG (a picture made here with the pixels known)
{const JPG=require(path.join(repo,'native/redline-lead/jpeg'));
 // a 16 x 16 red (200, 40, 40) JPEG, 4:2:0, as an encoder (PIL) writes it
 const hexs='ffd8ffe000104a46494600010100000100010000ffdb0043000201010101010201010102020202020403020202020504040304060506060605060606070908060709070606080b08090a0a0a0a0a06080b0c0b0a0c090a0a0affdb004301020202020202050303050a0706070a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0affc00011080010001003012200021101031101ffc4001f0000010501010101010100000000000000000102030405060708090a0bffc400b5100002010303020403050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9faffc4001f0100030101010101010101010000000000000102030405060708090a0bffc400b51100020102040403040705040400010277000102031104052131061241510761711322328108144291a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9faffda000c03010002110311003f00f97e8a28afc4cff500ffd9';
 let img=null;try{img=JPG.decode(Buffer.from(hexs,'hex'));}catch(e){img={err:e.message};}
 assert(img&&img.w===16&&img.h===16,'jpeg size: '+JSON.stringify(img&&(img.err||[img.w,img.h])));assert(Math.abs(img.rgb[0]-200)<=4&&Math.abs(img.rgb[1]-40)<=4&&Math.abs(img.rgb[16*16*3-1]-40)<=4,'jpeg red: '+[img.rgb[0],img.rgb[1],img.rgb[2]]);
 assert.throws(()=>JPG.decode(Buffer.from('ffd8ffc2000b080010001001011100ffd9','hex')),/progressive/);
 const comp=JSON.parse(fs.readFileSync(path.join(repo,'native/redline-lead/component.json'),'utf8'));assert(comp.files.some(f=>f.path==='jpeg.js'),'jpeg.js installed');}
// (1.5.55) the song time: [u32 position ms][u32 length ms] (probe-2: 43.5 s of 3:14), none without a length
{assert.deepStrictEqual(PR.timeOf({hex:'0000a9d40002f60f',at:5}),{pos:43476,dur:194063,at:5});assert.strictEqual(PR.timeOf({hex:'0000000000000000'}),null);
 const v={'currentItemMetadata@2':{hex:item({title:'bad guy',artist:'Billie Eilish'}),at:10,n:1},'playerState@2':{hex:'01',at:10,n:1},'currentItemTime@2':{hex:'0000a9d40002f60f',at:20,n:1}};
 assert.strictEqual(PR.songOf(v).time.dur,194063);
 const MD=require(root+'/music-draw');assert.strictEqual(MD.clock(194063),'3:14');assert.strictEqual(MD.clock(3725000),'1:02:05');
 assert.deepStrictEqual(MD.timeNow({pos:1000,dur:5000,at:100},true,2100),{pos:3000,dur:5000});assert.deepStrictEqual(MD.timeNow({pos:1000,dur:5000,at:100},false,2100),{pos:1000,dur:5000});assert.strictEqual(MD.timeNow({pos:0,dur:0},true,1),null);
 // drawn on the Music layout: the times at both ends, nothing cut, within the layout's box
 const cfg=settings({hudDesign:'rl-music'}),out=[],{Canvas}=require(root+'/kit/canvas'),t0=Canvas.prototype.text;Canvas.prototype.text=function(x){out.push(String(x));return t0.apply(this,arguments);};
 try{RL.drawSized({config:cfg,rpm:900,gear:'D3',aux:{music:{title:'bad guy',artist:'Billie Eilish',source:'USB',playing:true,time:{pos:43476,dur:194063}}},renderRpm:true},400,176);}finally{Canvas.prototype.text=t0;}
 assert(out.includes('0:43')&&out.includes('3:14'),'the song time drawn: '+out.join(' | '));
 out.length=0;Canvas.prototype.text=function(x){out.push(String(x));return t0.apply(this,arguments);};
 try{RL.drawSized({config:cfg,rpm:900,gear:'D3',aux:{music:{title:'bad guy',artist:'Billie Eilish',source:'USB',playing:true}},renderRpm:true},400,176);}finally{Canvas.prototype.text=t0;}
 assert(!out.includes('0:00')&&!out.some(x=>/^\d+:\d\d$/.test(x)),'no length: no line');
 // the music line (any layout) stays without it
 assert(!/clock\(|timeNow/.test(fs.readFileSync(path.join(root,'music-overlay.js'),'utf8')));}
// (1.5.57, the user: the line was gone on the car in 1.5.56) drawn as the car draws the HUD (hud-compose: each part clipped
// to its box, measured once without a song): the line under the cover is inside the box
{const HC=require(root+'/hud-compose'),red=(m)=>{const r=HC.draw({renderRpm:true,rpm:900,gear:'D3',mode:'SPORT',config:settings({hudDesign:'rl-music'}),aux:{music:m}});let n=0;for(let i=0;i<r.d.length;i+=4)if(r.d[i]>200&&r.d[i+1]<90&&r.d[i+2]<70)n++;return n;};
 const base={title:'bad guy',artist:'Billie Eilish',source:'',playing:true},a=red(base),b=red(Object.assign({},base,{time:{pos:120000,dur:194063}}));
 assert(b-a>300,'the progress line drawn on the HUD: '+a+' -> '+b+' red pixels');}
console.log('PASS: music on the HUD: the song now and its cover from the helper, the Music layout and the music line');
