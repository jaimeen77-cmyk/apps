'use strict';
// 1.7.42 (the user): a Japanese song title came out as '??', signs broken too; the camera badge's letters bolder.
const assert=require('assert'),path=require('path');
const js=path.join(path.resolve(process.argv[2]),'source/javascript');
const {Canvas}=require(js+'/kit/canvas');const kitText=Canvas.prototype.text;require(js+'/crisp-text');
const M=require(js+'/more-glyphs'),fonts=require(js+'/kit/fonts'),A=require(js+'/alert-draw'),{tr}=require(js+'/strings');
const all=s=>Array.from(s).every(c=>M.has(c.codePointAt(0)));
assert(all('夜に駆ける檸檬薔薇鬱アイドルｱｲﾄﾞﾙー々〜「」'),'Japanese');assert(all('éàñöÖøΩКино☆★♪♥□■①→←ㅋㅠ＠'),'accents and signs');assert(!M.has(0x0e01)&&!M.has(65));
const B={font:'bold',literal:true},plan=(s,h)=>M.plan(fonts,'bold',30,s,h);
// what the atlases have goes as before
['Hello','봄날 (Spring) · 3°','…'].forEach(s=>assert.strictEqual(plan(s),null,s));
// each letter from the atlas that has it
{const p=plan('아이유 × さくら @ Lemon');assert.strictEqual(p.f.family,'korean');assert.strictEqual(p.run.filter(r=>r[1]).length,3);assert.strictEqual(p.run.length,17);assert(!p.run.some(r=>r[0]===p.f.glyphs[63]));}
{const p=plan('檸檬 Lemon');assert.strictEqual(p.f.family,'bold');assert.strictEqual(p.run.filter(r=>r[1]).length,2);}
// an arrow is a box in the Latin atlas; an emoji is left out; a letter nobody has stays '?'
{const p=plan('a→b');assert(p.run[1][1]);assert.strictEqual(plan('a😀b').run.length,2);const q=plan('aกb');assert.strictEqual(q.run[1][0],q.f.glyphs[63]);}
// NFD (an Apple device's names) is put together
if('が'.normalize)assert.strictEqual(plan('か\u3099').run.length,1);
// width is what is drawn, whatever the alignment
{const box=(s,o,x)=>{const c=new Canvas(400,60);c.clear([0,0,0,255]);const w=c.text(s,x,40,30,[255,255,255,255],Object.assign({},B,o));let a=400,b=-1;for(let y=0;y<60;y++)for(let i=0;i<400;i++)if(c.d[(y*400+i)*4]>60){a=Math.min(a,i);b=Math.max(b,i);}return {w,a,b};},s='夜に駆ける';
 const l=box(s,{},50),r=box(s,{align:'right'},350),m=box(s,{align:'center'},200);
 assert(Math.abs(l.w-new Canvas(4,4).textWidth(s,30,B))<1e-9);assert(Math.abs(l.w-150)<2);assert(l.a>=49&&l.b<=50+l.w+1);assert(r.b<=351&&r.a>=348-l.w);assert(Math.abs((m.a+m.b)/2-200)<4);}
// an unaffected text is pixel for pixel the kit's own (Latin)
{const one=new Canvas(200,50),two=new Canvas(200,50);one.text('Lemon 12',5,35,44,[255,255,255,255],B);kitText.call(two,'Lemon 12',5,35,44,[255,255,255,255],B);assert(Buffer.from(one.d.buffer).equals(Buffer.from(two.d.buffer)));}
// the badge: its Hangul all has the bold face, and it is drawn inside its room
['Signal/speed camera','Speed camera','Section camera','School zone','Elderly zone','Slow down','Average','In the section','Sign detected','In the zone','Speeding','Over limit','Now','left'].forEach(w=>Array.from(tr(w)).forEach(c=>{if(/[가-힣]/.test(c))assert(M.has(M.HEAVY+c.codePointAt(0)),w+': '+c+' (run tools/more-glyphs/build.py)');}));
[{speed:172,camera:{m:420,signal:true,limit:60}},{speed:98,camera:{section:true,inside:true,avg:97,remain:12300,limit:100}},{speed:128,camera:{m:950,zone:'elder',limit:30}}].forEach(v=>{const c=A.draw(v);let ink=0;for(let y=14;y<48;y++){const p=(y*A.W+451)*4;if(c.d[p]>150&&c.d[p+1]>150)ink++;}assert.strictEqual(ink,0,'past the right edge');});
// 1.7.100: a bold Korean text is drawn once, each letter in the black face, also through bold-text.js and in the badges
{const h=M.HEAVY;assert(M.black());for(let c=0xac00;c<=0xd7a3;c++)assert(M.has(h+c),String.fromCharCode(c));for(let c=0x21;c<0x7f;c++)assert(M.has(h+c));
 const B0=Canvas.prototype._blit,count=f=>{let n=0;Canvas.prototype._blit=function(){n++;return B0.apply(this,arguments);};try{f();}finally{Canvas.prototype._blit=B0;}return n;},BT=require(js+'/bold-text'),cv=new Canvas(400,80);
 assert.strictEqual(count(()=>cv.text('쉬어42',5,40,30,'#ffffff',B)),4);
 assert.strictEqual(count(()=>BT.text(cv,'쉬어42',5,40,30,'#ffffff')),4,'a pair is one drawing');assert.strictEqual(count(()=>BT.text(cv,'42',5,40,30,'#ffffff')),4,'figures alone as before');
 assert.strictEqual(count(()=>cv.text('쉬어',5,40,30,'#ffffff',{literal:true})),2,'not bold: the regular face');
 assert.strictEqual(count(()=>require(js+'/ar-nav').placePainter(260,40).draw({place:'금호동2가'})),5);
 // see-through ink as strong as the two drawings were; the same width asked for and drawn
 const top=c=>{const q=new Canvas(60,60);q.clear([0,0,0,0]);q.text('ㅁ가'.slice(1),5,45,40,c,B);let m=0;for(let i=3;i<q.d.length;i+=4)m=Math.max(m,q.d[i]);return m;};assert.strictEqual(top([255,255,255,255]),255);assert(Math.abs(top([255,255,255,100])-161)<=3);
 // many letters: kept within bounds, still right
 for(let c=0xac00;c<0xac00+2000;c++)M.glyph(h+c);assert(M.glyph(h+0xac00).w>10);
 // the camera's badge by what is seen: not by the metre
 const at=m=>A.key({speed:70,camera:{limit:80,m,from:500}}),ks=new Set();for(let m=500;m>=0;m--)ks.add(at(m));assert.strictEqual(at(301),at(302));assert(ks.size<40&&ks.size>20,String(ks.size));
 // a key seen twice is the same picture
 const pic=m=>Buffer.from(A.draw({speed:70,camera:{limit:80,m,from:500}}).d);for(let m=490;m>12;m-=37)if(at(m)===at(m-1))assert(pic(m).equals(pic(m-1)),m+' m');}
// 1.7.100: a figure on the HUD in one colour from top to foot, the cluster's keeps its gradient; a layout's own tint stays
{const BT=require(js+'/bold-text'),LIT=require(js+'/lit');require(js+'/rl-hud-fine');
 const rows=(grow,look)=>{const c=new Canvas(120,120);c.clear([0,0,0,0]);BT.look(c,{grow}).lit('8',60,100,90,look,{align:'center'});const s=new Set();for(let y=0;y<120;y++)for(let x=0;x<120;x++){const i=(y*120+x)*4;if(c.d[i+3]===255)s.add([c.d[i],c.d[i+1],c.d[i+2]].join());}return s;};
 ['white','gear','yellow','red','fineAmber','fineGold'].forEach(k=>{assert.strictEqual(rows(BT.HUD_GROW,k).size,1,k);assert(rows(1,k).size>5,k+' on the cluster');});
 const amber=[...rows(BT.HUD_GROW,'fineAmber')][0].split(',').map(Number);assert(amber[0]>amber[2]+40,'still amber: '+amber);LIT.release();}
console.log('more-glyphs: ok');
