'use strict';
// The small profile mark on the Seats screen (Korean edition: picture and 서울II잼님) in the free space (see
// screen.js). 0.7.13: the BMW Coding background photo is gone (the user's choice: less memory); the screen is
// its plain dark colour.
// Cafe profile picture (24 x 24 RGB), the same one Cluster Redline shows on its settings screen.
const AW=24,AVATAR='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';
let avatar=null;
function inflate(b){try{return require('zlib').inflateSync(Buffer.from(b,'base64'));}catch(e){return null;}}
// The Korean edition (its locale says ko) shows the Korean watermark. The Store runtime's kit/fonts has no
// has(), so the Korean atlas is checked with get() (which falls back to 'label' when it is missing).
function korean(){try{return require('./kit/i18n').getLanguage()==='ko';}catch(e){return false;}}
// The mark as on Cluster Redline's settings screen, right-aligned at (right, base). Korean edition: the profile
// picture and 서울II잼님; the English edition has none. (0.7.10: the cafe name and the blog address are no longer shown.)
const NAME='서울II잼님',NAME_SIZE=20,S=1.5;
// The picture as S-px gradient columns (two stops per pixel row: hard edges, 48 of the GPU's 64 stops),
// transparent outside the circle; native renderers take only gradients in cached layers.
let faceLayer=null;
function face(){
 if(faceLayer)return faceLayer;if(!avatar)avatar=inflate(AVATAR);if(!avatar)return null;
 faceLayer=require('./kit/record').makeLayer(AW*S,AW*S,(r)=>{
  for(let x=0;x<AW;x++){const stops=[];
   for(let y=0;y<AW;y++){const dx=x-AW/2+0.5,dy=y-AW/2+0.5,o=(y*AW+x)*3,c=dx*dx+dy*dy>(AW/2)*(AW/2)?[0,0,0,0]:[avatar[o],avatar[o+1],avatar[o+2],215];
    stops.push([y/AW+(y?0.001:0),c]);stops.push([(y+1)/AW-(y<AW-1?0.001:0),c]);}
   if(stops.some((st)=>st[1][3]>0))r.gradientRect(x*S,0,S,AW*S,stops);}
 });
 return faceLayer;
}
function watermark(cv,right,base){
 if(!korean())return;
 const nw=cv.textWidth?cv.textWidth(NAME,NAME_SIZE,{literal:true}):NAME.length*14;
 const ax=Math.round(right-nw-10-AW*S),ay=Math.round(base-AW*S+6);
 if(typeof cv.blit==='function'&&typeof cv.drawImage!=='function'){try{const L=face();if(L)cv.blit(L,ax,ay);}catch(e){}}
 else{if(!avatar)avatar=inflate(AVATAR);
  if(avatar)for(let y=0;y<AW;y++)for(let x=0;x<AW;x++){const dx=x-AW/2+0.5,dy=y-AW/2+0.5;if(dx*dx+dy*dy>(AW/2)*(AW/2))continue;const o=(y*AW+x)*3;cv.fillRect(ax+x*S,ay+y*S,S,S,[avatar[o],avatar[o+1],avatar[o+2],215]);}}
 cv.text(NAME,right,base-6,NAME_SIZE,[255,255,255,205],{align:'right',literal:true});
}
// The mark at (right, base), drawn into the frame; only the picture is a cached (gradient) layer.
function mark(cv,right,base){watermark(cv,right,base);return true;}
module.exports={mark};
