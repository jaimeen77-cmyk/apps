'use strict';
// (1.6.50, the user's mock-up) The HUD's Music layout in the album cover's colour: the colour found, Off / Song line / Line +
// lyrics, a black-and-white cover as before, the cluster unchanged, the button and its pictures.
// Usage: node cover-colour.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const MD=require(root+'/music-draw'),RL=require(root+'/redline-hud'),DR=require(root+'/draw'),{settings}=require(root+'/policy');
let seq=0;const pic=(f,n)=>{n=n||96;const rgb=Buffer.alloc(n*n*3);for(let y=0;y<n;y++)for(let x=0;x<n;x++)f(x/n,y/n).forEach((v,i)=>rgb[(y*n+x)*3+i]=v);return {seq:++seq,w:n,h:n,rgb};};
const near=(a,b)=>Math.abs((a-b+540)%360-180),lum=c=>(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])/255;
const red=pic(()=>[180,20,20]),blue=pic((x,y)=>y>0.5?[10,40,130]:[20,90,220]),green=pic(()=>[20,120,60]),grey=pic((x,y)=>{const g=Math.round(255*x*y);return [g,g,g];}),black=pic(()=>[0,0,0]);
const mostly=pic((x,y)=>x<0.75?[20,130,60]:[230,120,20]),onGrey=pic((x,y)=>x>0.4&&x<0.6?[30,90,230]:[190,190,190],192);
// the hue
[[red,0],[blue,218],[green,144],[mostly,142],[onGrey,222]].forEach(([p,h],i)=>assert(near(MD.hueOf(p),h)<12,i+': '+MD.hueOf(p)));
for(const p of [grey,black,null,{seq:9}])assert.strictEqual(MD.hueOf(p),null);
// light enough on the HUD whatever the cover
for(const p of [red,blue,green,onGrey,mostly]){const t=MD.tint(p,'words');assert(lum(t.line)>=0.42&&lum(t.word)>=0.6,JSON.stringify(t));assert.strictEqual(MD.tint(p,'line').word,null);assert.strictEqual(MD.tint(p,'off'),null);}
{let reads=0;const p=pic(()=>[20,90,220]),rgb=p.rgb;Object.defineProperty(p,'w',{get(){reads++;return 96;}});p.rgb=rgb;MD.hueOf(p);const first=reads;for(let i=0;i<50;i++)MD.hueOf(p);assert(reads-first<=50,'worked out once for a cover');const t0=Date.now();for(let i=0;i<20;i++)MD.hueOf(pic(()=>[20,90,220],192));assert(Date.now()-t0<2000);}
// the setting
assert.strictEqual(settings({}).musicTint,'words');['off','line','words'].forEach(k=>assert.strictEqual(settings({musicTint:k}).musicTint,k));assert.strictEqual(settings({musicTint:'x'}).musicTint,'words');
// the HUD: how many pixels are blue, red
const ly={prev:'one',now:'two three four',next:'five six',dots:null},song=c=>Object.assign({},MD.sample(),{title:'Night Walk',artist:'The Artist',cover:c});
const hud=(look,tint,c,o)=>RL.drawSized({config:settings({hudDesign:'rl-music',musicLook:look,musicTint:tint}),rpm:900,gear:'D3',renderRpm:true,aux:{music:Object.assign(song(c),['title','full'].includes(look)?{}:{lyrics:Object.assign({style:look},ly)},o)}},400,176);
const count=(cv,x0)=>{let b=0,r=0;for(let y=0;y<cv.h;y++)for(let x=x0||0;x<cv.w;x++){const i=(y*cv.w+x)*4,d=cv.d;if(d[i+3]<128)continue;if(d[i+2]>d[i]+60&&d[i+2]>150)b++;if(d[i]>d[i+2]+90&&d[i]>150)r++;}return {b,r};},same=(a,b)=>Buffer.from(a.d).equals(Buffer.from(b.d));
{const off=count(hud('big','off',blue)),line=count(hud('big','line',blue)),words=count(hud('big','words',blue));assert(off.b===0&&off.r>50,JSON.stringify(off));assert(line.r===0&&line.b>50);assert(words.r===0&&words.b>line.b+100,JSON.stringify([line,words]));}
assert(count(hud('only','line',blue)).b===0,'no song line there');assert(count(hud('only','words',blue)).b>100);assert(count(hud('lines','words',blue)).b>100);
assert(!same(hud('title','off',blue),hud('title','line',blue)));assert(same(hud('title','line',blue),hud('title','words',blue)),'no lyrics: the title stays white');
for(const c of [grey,null])for(const l of ['big','title','only'])assert(same(hud(l,'off',c),hud(l,'words',c)),'as before: '+l);
assert(same(hud('full','off',blue),hud('full','words',blue)));assert(same(hud('big','off',blue,{playing:false}),hud('big','words',blue,{playing:false})),'paused: grey');
{const n={lyrics:require(root+'/lyrics').without(song(blue),'name')};assert(same(hud('only','off',blue,n),hud('only','words',blue,n)),'a title in the lyrics\' place stays white');}
// the cluster stays
{const f=t=>DR.draw({config:settings({clusterDesign:'rl-music',clusterMusicLook:'cover',musicTint:t,clusterAuxConfig:{mode:'off',items:[]}}),rpm:900,gear:'D3',renderRpm:true,now:1e12,aux:{music:Object.assign(song(blue),{clusterLyrics:ly})}});assert(same(f('off'),f('words')));}
// the button: each press the next, the pictures follow (as the car draws them: kept layers), nothing over anything
{const {SettingsPage}=require(root+'/settings-ui'),spec=require(root+'/kit/app-spec.json'),{Canvas}=require(root+'/kit/canvas'),{Recorder,play}=require(root+'/kit/record'),values={};spec.settings.forEach(s=>values[s.key]=s.default);Object.assign(values,{hudDesign:'rl-music',musicLook:'cover'});
 const p=new SettingsPage({schema:spec.settings,get:k=>values[k],set:(k,v)=>{values[k]=v;}},null,'x'),all=()=>{const cv=new Canvas(1600,520);p.draw(cv,null,{lyrics:{net:'ok'}});return p.layoutActions;},shot=()=>{const r=new Recorder(1600,520);p.draw(r,null,{lyrics:{net:'ok'}});const b=new Canvas(1600,520);play(r.words(),b);return b;};
 p.selectTab(1);p.open='lyrics';p.choice=0;const seen=[],shots=[];for(let i=0;i<4;i++){seen.push(settings(values).musicTint);shots.push(shot());all().find(x=>x.id==='look-tint').act();}
 assert.deepStrictEqual(seen,['words','off','line','words']);const area=c=>{const o=[];for(let y=304;y<420;y++)o.push(Buffer.from(c.d.slice((y*1600+94)*4,(y*1600+378)*4)));return Buffer.concat(o);};
 assert(!area(shots[0]).equals(area(shots[1]))&&!area(shots[2]).equals(area(shots[0])),'the pictures follow (1.6.84: the time line has the drive mode\'s colour)');assert(area(shots[0]).equals(area(shots[3])));
 for(const look of ['title','cover','only']){values.musicLook=look;const row=all().filter(x=>x.y===448).concat([{x:1210,w:326}]).sort((a,b)=>a.x-b.x);row.forEach((b,i)=>{if(i)assert(row[i-1].x+row[i-1].w<=b.x,look+': buttons over each other');});}
 values.musicLook='full';assert(!all().some(x=>x.id==='look-tint'),'nothing to colour');values.musicLook='cover';p.display=()=>'cluster';assert(!all().some(x=>x.id==='look-tint'),'the cluster has none');}
console.log('PASS: the cover\'s colour: found, drawn, off, the cluster as before, the button');
