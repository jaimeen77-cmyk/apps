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
console.log('more-glyphs: ok');
