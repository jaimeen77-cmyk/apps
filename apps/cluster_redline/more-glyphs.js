'use strict';
// (1.7.42, the user: a Japanese song title came out as '??', signs broken too) the letters the kit's atlases lack: Japanese,
// accented Latin, Greek, Cyrillic, signs and single Hangul letters, bold, from more-glyphs.pack (tools/more-glyphs/build.py).
// Only a text with such a letter takes this way, each letter from the atlas that has it; the other texts are drawn as before.
// (1.7.100) Every Hangul syllable and the ASCII signs in the black face too (heavy): a bold text with Hangul is drawn with them,
// once, instead of the regular Hangul drawn over itself. The file is opened at the first such text, read a page (16 letters) at
// a time, and the letters used last are kept. For Canvas only: the settings screen's
// GPU recorder draws from its own shared atlas texture, which has no room for these.
const fs=require('fs'),path=require('path'),zlib=require('zlib');
const FILE=path.join(__dirname,'more-glyphs.pack'),HEAVY=0x110000,PAGES_KEPT=16,GLYPHS_KEPT=800;
let pack=null;const pages=new Map(),glyphs=new Map();
function open(){
 if(pack)return pack;
 pack={count:0};
 try{
  const fd=fs.openSync(FILE,'r');
  try{
   const h=Buffer.alloc(12);fs.readSync(fd,h,0,12,0);if(h.toString('latin1',0,4)!=='RGL1')return pack;
   const size=h.readUInt16BE(4),per=h.readUInt16BE(6),count=h.readUInt32BE(8),n=Math.ceil(count/per),b=Buffer.alloc((count+n)*4);
   fs.readSync(fd,b,0,b.length,12);
   const codes=new Uint32Array(count),ends=new Uint32Array(n);
   for(let i=0;i<count;i++)codes[i]=b.readUInt32BE(i*4);for(let i=0;i<n;i++)ends[i]=b.readUInt32BE((count+i)*4);
   pack={size,per,count,codes,ends,from:12+b.length};
  }finally{fs.closeSync(fd);}
 }catch(e){/* without the file: '?' as before */}
 return pack;
}
function indexOf(cp){
 const p=open();let a=0,b=p.count-1;
 while(a<=b){const m=(a+b)>>1,c=p.codes[m];if(c===cp)return m;if(c<cp)a=m+1;else b=m-1;}
 return -1;
}
const has=cp=>indexOf(cp)>=0;
function page(n){
 const old=pages.get(n);if(old)return old;
 const p=open(),from=n?p.ends[n-1]:0,b=Buffer.alloc(p.ends[n]-from),out=[];
 try{
  const fd=fs.openSync(FILE,'r');try{fs.readSync(fd,b,0,b.length,p.from+from);}finally{fs.closeSync(fd);}
  const d=zlib.inflateSync(b),k=Math.min(p.per,p.count-n*p.per);let at=k*6;
  for(let i=0;i<k;i++){
   const o=i*6,w=d[o],h=d[o+1],alpha=new Uint8Array(w*h);
   for(let j=0;j<w*h;j++)alpha[j]=((j&1?d[at+(j>>1)]:d[at+(j>>1)]>>4)&15)*17;
   at+=(w*h+1)>>1;
   out.push({alpha,atlasW:w,w,h,ox:d.readInt8(o+2),oy:d.readInt8(o+3),adv:d.readUInt16BE(o+4)/256,size:p.size});
  }
 }catch(e){/* an unreadable page: nothing drawn for its letters */}
 if(pages.size>=PAGES_KEPT)pages.delete(pages.keys().next().value);
 pages.set(n,out);return out;
}
function glyph(cp){
 let g=glyphs.get(cp);if(g!==undefined){glyphs.delete(cp);glyphs.set(cp,g);return g;}
 const i=indexOf(cp);g=i<0?null:page(Math.floor(i/pack.per))[i%pack.per]||null;
 if(g){if(glyphs.size>=GLYPHS_KEPT)glyphs.delete(glyphs.keys().next().value);glyphs.set(cp,g);}
 return g;
}
/** Whether the pack has the black face (else the bold Korean is drawn as before 1.7.100). */
const black=()=>has(HEAVY+0xac00);

const FOREIGN=/[^\x20-\x7e°·…–—가-힣]/;
// no picture of their own: joiners, variation marks and what is beyond the first plane (emoji)
const SILENT=/[\u200b-\u200f\u2060\ufe00-\ufe0f\ufeff]/;
// the Latin atlases have an empty box for these
const BOXED=/[←↑→↓│✕]/;
/** How to draw s: null as the kit does, or {f, run: [[atlas glyph, null] or [null, our glyph]]}. heavy: Hangul and ASCII in the black face. */
function plan(fonts,name,size,s,heavy){
 if(!heavy&&!FOREIGN.test(s))return null;
 if(FOREIGN.test(s)&&s.normalize){try{s=s.normalize('NFC');}catch(e){/* no ICU */}}
 const whole=fonts.get(name,size,s);if(!whole)return null;
 const lacks=(f,c,cp)=>!f.glyphs[cp]||f.family!=='korean'&&f.family!=='cjk'&&BOXED.test(c);
 let any=false;for(const c of s){const cp=c.codePointAt(0);if(lacks(whole,c,cp)||heavy&&has(HEAVY+cp)){any=true;break;}}
 if(!any)return null;
 // the atlas of the letters that are not ours
 let rest='';for(const c of s){const cp=c.codePointAt(0);if(!has(cp)&&!(heavy&&has(HEAVY+cp)))rest+=c;}
 const f=fonts.get(name,size,rest)||whole,run=[];
 for(const c of s){
  const cp=c.codePointAt(0);
  const g=heavy&&glyph(HEAVY+cp)||(lacks(f,c,cp)?glyph(cp):null);
  if(g)run.push([null,g]);
  else if(f.glyphs[cp])run.push([f.glyphs[cp],null]);
  else if(whole!==f&&whole.glyphs[cp])run.push([null,ofAtlas(whole,cp)]);
  else if(cp<=0xffff&&!SILENT.test(c)&&f.glyphs[63])run.push([f.glyphs[63],null]);
 }
 return {f,run};
}
function ofAtlas(f,cp){
 const [x,y,w,h,ox,oy,adv]=f.glyphs[cp],alpha=new Uint8Array(w*h);
 for(let j=0;j<h;j++)alpha.set(f.alpha.subarray((y+j)*f.atlasW+x,(y+j)*f.atlasW+x+w),j*w);
 return {alpha,atlasW:w,w,h,ox,oy,adv,size:f.size};
}
function widthOf(p,size,spacing){
 let w=0;for(const [a,g] of p.run)w+=a?a[6]*size/p.f.size:g.adv*size/g.size;
 return w+(spacing||0)*Math.max(0,p.run.length-1);
}
module.exports={has,black,glyph,plan,widthOf,HEAVY,FILE};
