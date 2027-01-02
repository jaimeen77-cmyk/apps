'use strict';
// (1.8.5, the user) the speed and camera badge, simplified: a choice beside the usual one (hudCarAlertLook 'simple'; alert-draw.js
// stays as it is). The sign flat, one word and one figure beside it on the same left edge, the word's top and the figure's foot
// level with the sign's; no picture, no row of lights. In Asta Sans ExtraBold (asta-glyphs.js).
// Same box (230 x 76) and same alert as alert-draw.js pick(): only what is drawn of it is less.
const {Canvas,rgba}=require('./kit/canvas');
const {tr}=require('./strings'),{pick,BW,BH}=require('./alert-draw');
const X=82,ROOM=BW-X-8;
const WHITE='#ffffff',AMBER='#ff9a1f',RED='#ff4a50',CYAN='#3ec8f5';
// ---- the letters: unpacked at the first badge, each letter's pixels at its first use
let face=null;
function open(){
 if(face)return face;
 const A=require('./asta-glyphs'),d=require('zlib').inflateSync(Buffer.from(A.z,'base64')),at=new Map();let p=A.count*8;
 for(let i=0;i<A.count;i++){const o=i*8,w=d[o+2],h=d[o+3];at.set(d.readUInt16BE(o),{w,h,ox:d.readInt8(o+4),oy:d.readInt8(o+5),adv:d.readUInt16BE(o+6)/256,from:p,atlasW:w,alpha:null});p+=(w*h+1)>>1;}
 return face={size:A.size,d,at};
}
function glyph(c){
 const f=open(),g=f.at.get(c.charCodeAt(0));if(!g)return null;
 if(!g.alpha){const n=g.w*g.h,a=g.alpha=new Uint8Array(n);for(let j=0;j<n;j++){const b=f.d[g.from+(j>>1)];a[j]=(j&1?b&15:b>>4)*17;}}
 return g;
}
const has=s=>{const at=open().at;for(const c of s)if(!at.has(c.charCodeAt(0)))return false;return true;};
const OWN={font:'bold',literal:true,heavy:true};   // a word with a letter Asta has not here (another language)
function width(cv,s,size){if(!has(s))return cv.textWidth(s,size,OWN);let w=0;for(const c of s)w+=glyph(c).adv;return w*size/open().size;}
function text(cv,s,x,y,size,col){
 if(!has(s)){cv.text(s,x,y,size,col,OWN);return;}
 const q=size/open().size,c=rgba(col);
 for(const ch of s){const g=glyph(ch);if(g.w)cv._blit(g,0,0,g.w,g.h,x+g.ox*q,y+g.oy*q,q,c);x+=g.adv*q;}
}
// ---- what is shown
/** From pick()'s alert: {limit, word, figure, unit, over, zone}. */
function content(p){
 const word=p.kind==='section'?tr('Section camera'):p.kind==='camera'?p.title.split(' · '+tr('Slow down'))[0]:p.title;
 if(p.kind==='section'&&/\d$/.test(p.main))return {limit:p.limit,word:word+' '+tr('Average'),figure:/\d+$/.exec(p.main)[0],unit:'km/h',over:p.over,zone:false};
 const m=/^(.*\d)\s*(km\/h|km|m)$/.exec(p.main);
 return {limit:p.limit,word,figure:m?m[1]:p.main,unit:m?m[2]:'',over:p.over,zone:!!p.zone};
}
/** By what is seen, as alert-draw.js key(): the same, nothing drawn or sent anew. */
function key(v){const p=pick(v);return p?'simple'+JSON.stringify(content(p))+require('./badge-box').key('car'):'';}
function sign(cv,x,y,r,limit){
 cv.circle(x,y,r,[226,30,42,255]);cv.circle(x,y,r*0.76,[255,255,255,255]);
 const s=limit?String(limit):'!',size=r*(s.length>2?0.78:1.06);text(cv,s,x-width(cv,s,size)/2,y+size*0.36,size,'#10151b');
}
const SIGN={x:38,y:38,r:30},TOP=SIGN.y-SIGN.r,FOOT=SIGN.y+SIGN.r;
/** What stays while the figure changes, the box and the sign: kept for the last badge. */
let kept=null;
function ground(c,w,h,k,ox,oy){
 const edge=require('./badge-box').on('car')?c.over?RED:c.zone?AMBER:CYAN:'',id=[w,h,edge,c.limit].join();if(kept&&kept.id===id)return kept.cv;
 const cv=new Canvas(w,h).clear([0,0,0,0]),box=[ox+k,oy+k,(BW-2)*k,(BH-2)*k,10*k];
 cv.roundRect(...box,[0,0,0,255]);if(edge)cv.strokeRoundRect(...box,1.5*k,rgba(edge));
 sign(cv,ox+SIGN.x*k,oy+SIGN.y*k,SIGN.r*k,c.limit);kept={id,cv};return cv;
}
/** The alert at w x h, as alert-draw.js drawSized: the 230 x 76 badge in its middle. */
function drawSized(v,w,h){
 const p=pick(v),cv=new Canvas(w,h);if(!p)return cv.clear([0,0,0,0]);
 const k=Math.min(w/BW,h/BH),ox=(w-BW*k)/2,oy=(h-BH*k)/2,c=content(p),Y=y=>oy+y*k,left=ox+X*k,room=ROOM*k;
 cv.d.set(ground(c,w,h,k,ox,oy).d);
 let small=18*k,big=(/\d/.test(c.figure)?44:26)*k;
 const wide=width(cv,c.word,small);if(wide>room)small*=room/wide;
 const all=width(cv,c.figure,big)+(c.unit?big*0.1+width(cv,c.unit,big*0.5):0);if(all>room)big*=room/all;
 text(cv,c.word,left,Y(TOP+15.5),small,c.zone&&!c.over?AMBER:WHITE);
 const col=c.over?RED:WHITE,y=Y(/\d/.test(c.figure)?FOOT-1:FOOT-4);text(cv,c.figure,left,y,big,col);
 if(c.unit)text(cv,c.unit,left+width(cv,c.figure,big)+big*0.1,y,big*0.5,col);
 return cv;
}
module.exports={drawSized,key,content,has,X};
