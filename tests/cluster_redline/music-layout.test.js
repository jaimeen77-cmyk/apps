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
   assert.strictEqual(Buffer.from(m.cover.data,'base64').length,m.cover.w*m.cover.h*3);}
  else assert(m.cover.error,'no cover file: said so');
  assert(/song now: \{"inst":41/.test(p.text(2000)));}
 finally{if(file)try{fs.unlinkSync(file);}catch(e){}}}
// the Music layout: HUD only, its elements, the picture follows the song and the cover; nothing playing says so
{const cfg=settings({hudDesign:'rl-music'});assert.strictEqual(RL.style(cfg,'hud'),'music');assert(RL.HUD_ONLY.includes('music'));
 assert.strictEqual(settings({clusterDesign:'rl-music'}).clusterDesign,'own');
 assert.deepStrictEqual(RL.elements(cfg,'hud').map(e=>e.key),['RlGauge','RlGear','RlMark']);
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
{assert.strictEqual(settings({}).hudMusic,'off');assert.strictEqual(settings({hudMusic:'on'}).hudMusic,'on');assert.strictEqual(settings({hudMusic:'x'}).hudMusic,'off');
 const r=D.musicRect(settings({}));assert.deepStrictEqual([r.w,r.h,r.x],[420,72,190]);assert(!D.designKey('hudMusicOffsetX'));
 const L=MD.drawLine(MD.sample(),420,72);assert.strictEqual(L.w,420);assert(L.d.some((v,i)=>i%4===3&&v>0));
 assert.notStrictEqual(MD.key({title:'a',artist:'b'}),MD.key({title:'a',artist:'c'}));}
// the worker: the probe asked for while either shows, the cover it has said, the line not over the Music layout
{const src=fs.readFileSync(path.join(repo,'apps/cluster_redline/worker.js'),'utf8');
 assert(/c\[d\+'Design'\]==='rl-music'/.test(src)&&/config\.hudMusic==='on'/.test(src)&&/\|\| musicOn\)/.test(src));
 assert(/cmd\.coverSeq = musicCoverSeq/.test(src)&&/config\.hudDesign !== 'rl-music' && musicNow/.test(src)&&/musicOverlay\.close\(\)/.test(src));
 const lead=fs.readFileSync(path.join(repo,'native/redline-lead/redline-lead.js'),'utf8');assert(/probe\.coverWant = c\.coverSeq/.test(lead));}
// png.js goes to the car with the helper
{const comp=JSON.parse(fs.readFileSync(path.join(repo,'native/redline-lead/component.json'),'utf8'));assert(comp.files.some(f=>f.path==='png.js'),'png.js installed');}
// (1.5.54) still too long on two lines: smaller, on three (or four), whole
{const cfg=settings({hudDesign:'rl-music'}),out=[],{Canvas}=require(root+'/kit/canvas'),t0=Canvas.prototype.text;Canvas.prototype.text=function(x,a,b,size){out.push([String(x),size]);return t0.apply(this,arguments);};
 try{RL.drawSized({config:cfg,rpm:900,gear:'D3',aux:{music:{title:'꽃날(Flower Day) - 황진이(Hwang Jin Yi) OST (서웅석) | 피아노 커버',artist:'PianiCast',source:'Android Auto',playing:true}},renderRpm:true},400,176);}finally{Canvas.prototype.text=t0;}
 const t=out.filter((x,i)=>!['PianiCast','Android Auto'].includes(x[0])&&!/^[0-9D]+$/.test(x[0])&&out.findIndex(y=>y[0]===x[0])===i);assert(t.length>=3&&!t.some(x=>/…$/.test(x[0])),'three lines or more, smaller, nothing cut: '+t.map(x=>x[0]).join(' | '));assert(t.join(' ').indexOf('피아노')>=0||t.map(x=>x[0]).join(' ').indexOf('커버')>=0);}
console.log('PASS: music on the HUD: the song now and its cover from the helper, the Music layout and the music line');
