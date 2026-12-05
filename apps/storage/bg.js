'use strict';
// The small "동이/카자미/잼님" mark (Korean edition) drawn only where a page leaves room (see main.js).
// (1.1.11) The background photo is gone: its 480 x 156 picture, unpacked and enlarged or recorded as a layer, cost
// about 5 MB of memory for a decoration; the pages are drawn on the theme's plain background again.
// The Korean edition (its locale says ko) shows the Korean watermark. The Store runtime's kit/fonts has no
// has(), so the Korean atlas is checked with get() (which falls back to 'label' when it is missing).
function korean(){try{return require('./kit/i18n').getLanguage()==='ko';}catch(e){return false;}}
// The mark, right-aligned at (right, base): "동이/카자미/잼님" (Korean edition only; the English edition has none).
// (1.1.9: the cafe name and the blog address are no longer shown.)
function watermark(cv,right,base){
 if(!korean())return;
 cv.text('동이/카자미/잼님',right,base,20,[230,236,242,165],{align:'right',literal:true});
}
// The mark at (right, base); on the car recorded once as a layer.
let marks={};
function mark(cv,right,base){
 if(typeof cv.drawImage==='function'||typeof cv.blit!=='function'){watermark(cv,right,base);return true;}
 try{const w=420,h=60,k=w+'|'+(cv.textScale||1);if(!marks[k])marks[k]=require('./kit/record').makeLayer(w,h,r=>watermark(r,w,h-10),cv.textScale||1);cv.blit(marks[k],right-w,base-h+10);return true;}catch(e){watermark(cv,right,base);return false;}
}
module.exports={mark};
