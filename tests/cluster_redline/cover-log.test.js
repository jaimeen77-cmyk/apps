'use strict';
// 1.6.114 / helper 0.15.23 (the user: with an iPhone only the note, no album cover): probe.txt's album cover check, while the
// probe log is on. Usage: node cover-log.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const repo=path.join(__dirname,'../..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'cover-'));process.env.REDLINE_USB_FILE=path.join(tmp,'usb.json');
const CL=require(path.join(repo,'native/redline-lead/cover-log')),PR=require(path.join(repo,'native/redline-lead/probe'));
const str=(k,s)=>{const t=Buffer.concat([Buffer.from([0xfe,0xff]),Buffer.from(s,'utf16le').swap16(),Buffer.from([0,0])]),l=Buffer.alloc(4);l.writeUInt32BE(t.length);const v=Buffer.concat([l,t]),h=Buffer.alloc(9);h[0]=k;h.writeUInt32BE(v.length,1);h.writeUInt32BE(2,5);return Buffer.concat([h,v]);};
const item=(...e)=>{const b=Buffer.concat(e),l=Buffer.alloc(4);l.writeUInt32BE(b.length);return Buffer.concat([l,b]).toString('hex');};
const jpeg=(sof)=>Buffer.from([0xff,0xd8,0xff,0xe0,0,4,1,2,0xff,sof,0,17,8,1,44,2,88,3,1,0x22,0,2,0x11,1,3,0x11,1,0,0,0,0,0]);
const S='0xb042',E='0x8010',row={iface:'x',field:'currentItemMetadata',sid:0xb042,event:0x8010,inst:1,major:1,group:1,spec:'x'};
try{
 // the kinds told from a file's first bytes; nothing but plain files
 const f=(n,b)=>{const p=path.join(tmp,n);fs.writeFileSync(p,b);return p;};
 assert(/jpeg 600x300 progressive/.test(CL.fileOf(f('a',jpeg(0xc2)))));assert(/jpeg 600x300 baseline/.test(CL.fileOf(f('b',jpeg(0xc0)))));
 assert(/unknown kind/.test(CL.fileOf(f('c','hello'))));assert(/unknown kind/.test(CL.fileOf(f('empty',''))));assert.strictEqual(CL.fileOf(tmp),'not a file');assert.strictEqual(CL.fileOf(tmp+'/none'),'ENOENT');
 assert(/not looked at/.test(CL.fileOf('/a/../etc/passwd')));assert(/not looked at/.test(CL.fileOf('file:///x')));
 // off: nothing kept
 const p=new PR.Probe(tmp);p.list=[row];const cover=f('art.jpg',jpeg(0xc2)),h=item(str(3,'Secret Title'),str(5,'Some Artist'),str(0x11,cover));
 p.line('ev '+S+' '+E+' '+h,1000,10);p.music(1000);assert.deepStrictEqual(p.coverLog.songs,{});
 // on: a cover in a folder not known: its place and kind, that it was not shown, and no title or artist
 p.coverLog.sync(true);p.line('ev '+S+' '+E+' '+h,2000,10);p.line('ev '+S+' '+E+' '+h,2500,10);p.music(5000);p.music(7000);
 let t=p.coverLog.text(PR.SOURCES,[2,10,41]);assert(/source 10 CarPlay/.test(t)&&t.indexOf(cover)>0&&/progressive · shown: no \(no file\)/.test(t),t);
 assert(!/Secret|Some Artist/.test(t),'no title or artist');assert.strictEqual(p.coverLog.songs[10].length,1,'the same item once');assert.strictEqual(p.coverLog.songs[10][0].states.length,1);
 // what is shown stays as before: a file outside the known folders is still not read
 assert.strictEqual(p.music(9000).cover.data,undefined);
 // the cover entry past what the helper keeps
 p.line('ev '+S+' '+E+' '+item(str(7,'x'.repeat(600)),str(3,'T'),str(0x11,cover)),10000,10);t=p.coverLog.text(PR.SOURCES,[10]);assert(/COVER ENTRY IS CUT OFF/.test(t),t);
 // no cover entry at all; bounded; kept over a restart of the probe; off forgets
 p.line('ev '+S+' '+E+' '+item(str(3,'only title')),12000,10);p.music(20000);assert(/no cover entry/.test(p.coverLog.text(PR.SOURCES,[10])));
 for(let i=0;i<30;i++)p.line('ev '+S+' '+E+' '+item(str(3,'n'+i)),30000+i,10);assert.strictEqual(p.coverLog.songs[10].length,8);
 p.reset();assert.strictEqual(p.coverLog.songs[10].length,8);p.coverLog.sync(false);assert.deepStrictEqual(p.coverLog.songs,{});
 // bytes cut anywhere do not throw
 for(let n=0;n<=h.length;n+=2)CL.entriesOf(h.slice(0,n));
 // in probe.txt with the probe log on, installed with the helper
 const L=require(path.join(repo,'native/redline-lead/redline-lead'));assert(!/album cover check/.test(L.probeText()));L.command(JSON.stringify({t:'cmd',probeLog:true}));assert(/## album cover check/.test(L.probeText()));
 assert(JSON.parse(fs.readFileSync(path.join(repo,'native/redline-lead/component.json'),'utf8')).files.some((x)=>x.path==='cover-log.js'));
 // 1.6.115 / helper 0.15.24: CarPlay's own folder (the user's probe.txt) read and handed over, a 544 x 544 baseline JPEG
 {const dir='/tmp/mediaramdisk_hu/covers/',had=fs.existsSync('/tmp/mediaramdisk_hu'),file=dir+'cover_test_'+process.pid+'.jpg',q=new PR.Probe(tmp);q.list=[row];
  try{fs.mkdirSync(dir,{recursive:true});fs.copyFileSync(path.join(__dirname,'fixtures/carplay-cover-544.jpg'),file);
   q.line('ev '+S+' '+E+' '+item(str(5,'A'),str(3,'T'),str(0x11,file)),1000,10);const c=q.music(1000).cover;assert.deepStrictEqual([c.kind,c.from,c.error],['jpeg','544x544',undefined]);
   const d=Buffer.from(c.data,'base64'),px=(x,y)=>[0,1,2].map(k=>d[(y*c.w+x)*3+k]),near=(a,b)=>a.every((v,k)=>Math.abs(v-b[k])<12);assert(near(px(20,20),[200,40,40])&&near(px(75,75),[40,60,200]),'the picture\'s colours: '+px(20,20)+' / '+px(75,75));}
  finally{fs.rmSync(had?file:'/tmp/mediaramdisk_hu',{recursive:true,force:true});}}
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
console.log('PASS: the album cover check: where a song\'s cover is and of what kind, in probe.txt with the probe log on');process.exit(0);
