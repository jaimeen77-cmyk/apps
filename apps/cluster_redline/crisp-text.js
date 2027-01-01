'use strict';
// Sharper small text for this app's canvases.
// The kit bakes Korean glyphs at one size (36 px, regular weight) and scales them
// bilinearly; below half size that skips source pixels and breaks thin strokes.
// Area-average the glyph instead when it is reduced. Idempotent.
// (1.7.102, the user) Korean text that asks for the bold face is drawn once in the black face of more-glyphs.pack (before: the
// regular face twice, the Korean atlas has no bold weight). opts.pair (bold-text.js and others that draw a text again a little
// beside itself): 1 the first of two, drawn for both; 2 one more, not drawn then.
// (1.7.42) Letters no atlas has (Japanese and others) come from more-glyphs.js; opts.heavy: the black face, Hangul or not.
let Canvas=null,rgba=null,fonts=null,words=null;
try{({Canvas,rgba}=require('./kit/canvas'));fonts=require('./kit/fonts');words=require('./kit/i18n').t;}catch(e){/* host tests load sources without the kit */}
const KOREAN=/[ᄀ-ᇿ㄰-㆏가-힣]/;
if(Canvas&&Canvas.prototype&&Canvas.prototype._blit&&!Canvas.prototype._redlineCrispText){
 const blit=Canvas.prototype._blit,text=Canvas.prototype.text,textWidth=Canvas.prototype.textWidth,MORE=require('./more-glyphs');
 const planOf=(str,size,o)=>fonts&&rgba&&words?MORE.plan(fonts,o&&o.font||'label',size,o&&o.literal?String(str):words(str),heavyOf(str,o)):null;
 const heavyOf=(str,o)=>!!(o&&(o.heavy||o.font==='bold'&&KOREAN.test(String(str))));
 // what was see-through came out as strong as the two or four drawings over each other made it
 const ink=(c,n)=>c.length>3&&c[3]<255&&c[3]>0?[c[0],c[1],c[2],Math.round(255*(1-Math.pow(1-c[3]/255,n)))]:c;
 Canvas.prototype._blit=function(f,gx,gy,gw,gh,dx,dy,scale,c){
  if(!(scale<0.95))return blit.call(this,f,gx,gy,gw,gh,dx,dy,scale,c);
  const A=f.alpha,AW=f.atlasW,inv=1/scale,norm=scale*scale;
  const py0=Math.max(0,Math.floor(dy)),py1=Math.min(this.h,Math.ceil(dy+gh*scale)),px0=Math.max(0,Math.floor(dx)),px1=Math.min(this.w,Math.ceil(dx+gw*scale));
  for(let py=py0;py<py1;py++){
   const y0=(py-dy)*inv,y1=y0+inv,sy0=Math.max(0,Math.floor(y0)),sy1=Math.min(gh,Math.ceil(y1));
   for(let px=px0;px<px1;px++){
    const x0=(px-dx)*inv,x1=x0+inv,sx0=Math.max(0,Math.floor(x0)),sx1=Math.min(gw,Math.ceil(x1));let sum=0;
    for(let sy=sy0;sy<sy1;sy++){const wy=Math.min(y1,sy+1)-Math.max(y0,sy),row=(gy+sy)*AW+gx;
     for(let sx=sx0;sx<sx1;sx++)sum+=A[row+sx]*wy*(Math.min(x1,sx+1)-Math.max(x0,sx));}
    const v=sum*norm;if(v>0)this._blend(px,py,c,v>=255?1:v/255);
   }
  }
 };
 Canvas.prototype.text=function(str,x,y,size,c,opts){
  const p=planOf(str,size,opts);
  if(p){const o=opts||{};if(o.heavy||!heavyOf(str,o)||!MORE.black())return drawPlan(this,p,x,y,size,rgba(c),o);
   return o.pair===2?MORE.widthOf(p,size,o.spacing):drawPlan(this,p,o.pair?x+size*0.011:x,y,size,ink(rgba(c),o.pair?4:2),o);}
  const w=text.call(this,str,x,y,size,c,opts);
  if(opts&&opts.font==='bold'&&KOREAN.test(String(str)))text.call(this,str,x+Math.max(0.5,size*0.045),y,size,c,opts);
  return w;
 };
 Canvas.prototype.textWidth=function(str,size,opts){const p=planOf(str,size,opts);return p?MORE.widthOf(p,size,opts&&opts.spacing):textWidth.call(this,str,size,opts);};
 const drawPlan=(cv,p,x,y,size,c,o)=>{
  const w=MORE.widthOf(p,size,o.spacing),k=size/p.f.size,twice=o.font==='bold'&&p.f.family==='korean'&&!MORE.black()?Math.max(0.5,size*0.045):0;
  let pen=o.align==='center'?x-w/2:o.align==='right'?x-w:x;
  for(const [a,g] of p.run){
   if(a){
    if(a[2]&&a[3]){cv._blit(p.f,a[0],a[1],a[2],a[3],pen+a[4]*k,y+a[5]*k,k,c);if(twice)cv._blit(p.f,a[0],a[1],a[2],a[3],pen+twice+a[4]*k,y+a[5]*k,k,c);}
    pen+=a[6]*k;
   }else{const q=size/g.size;if(g.w&&g.h)cv._blit(g,0,0,g.w,g.h,pen+g.ox*q,y+g.oy*q,q,c);pen+=g.adv*q;}
   pen+=o.spacing||0;
  }
  return w;
 };
 Canvas.prototype._redlineCrispText=true;
}
module.exports={KOREAN};
