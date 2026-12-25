'use strict';
const {Canvas}=require('./kit/canvas'),{translated}=require('./component-canvas'),K=require('./render-state');
function intersection(a,b){const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y),right=Math.min(a.x+a.w,b.x+b.w),bottom=Math.min(a.y+a.h,b.y+b.h);return right>x&&bottom>y?{x,y,w:right-x,h:bottom-y}:null;}
function bounds(b){const x=Math.floor(b.x),y=Math.floor(b.y);return {x,y,w:Math.ceil(b.x+b.w)-x,h:Math.ceil(b.y+b.h)-y};}
function same(a,b){return a&&b&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;}
function blend(dst,tile,r,clip){
 const area=intersection(r,clip);if(!area)return;
 // Whole pixels as 32-bit words (RGBA bytes, alpha in the top byte): empty source pixels are skipped and
 // opaque ones, or any over an empty destination, copied in one write; only translucent over drawn is mixed.
 const d=dst.d,s=tile.d,D=new Uint32Array(d.buffer,d.byteOffset,d.length>>2),T=new Uint32Array(s.buffer,s.byteOffset,s.length>>2);
 for(let y=area.y;y<area.y+area.h;y++){let q=y*dst.w+area.x,j=(y-r.y)*tile.w+area.x-r.x;
  for(let x=0;x<area.w;x++,q++,j++){
   const sp=T[j];if(!sp)continue;const alpha=sp>>>24;if(!alpha)continue;
   if(alpha===255||!(D[q]>>>24)){D[q]=sp;continue;}
   const p=q*4,i=j*4,a=alpha/255,da=d[p+3]/255,oa=a+da*(1-a);
   for(let k=0;k<3;k++)d[p+k]=Math.round((s[i+k]*a+d[p+k]*da*(1-a))/oa);d[p+3]=Math.round(oa*255);
  }
 }
}
// (1.5.11, the user's car: the app closes as the shared Node memory pool fills) a part's pictures (image, tile) are reused
// by size, not dropped: a BC page or a design switch freed and allocated them again each time (14 MB a round of six BC
// pages), and the memory freed that way is not given back, so the app grew with every round. Kept up to POOL_BYTES.
// (1.5.17, probe-8/9: buffers 25 MB at rest) 12 MB a scene instead of 16 (at 10 MB or less a round of six BC pages
// allocates again, memory-reuse.test.js); a picture up to half of it is kept. trimAll()
// empties every scene's pool when the head unit runs short of memory (alloc-watch.js pressure).
const POOL_BYTES=12*1048576,SCENES=new Set();
// a picture's room: the bytes of the buffer it was cut from (cut() keeps it)
function roomOf(c){return c.room||c.d.length;}
// the picture c's memory as a w x h picture (c itself when it is that size already)
function cut(c,w,h){if(c.w===w&&c.h===h)return c;const room=roomOf(c),v=Object.create(Object.getPrototypeOf(c));v.w=w;v.h=h;v.d=new Uint8Array(c.d.buffer,c.d.byteOffset,w*h*4);v.room=room;return v;}
const {FAINT}=require('./display-config');
class RetainedScene{
 constructor(){SCENES.add(this);this.nodes=new Map();this.surface=null;this.metrics={paints:0,hits:0,composites:0,clearedPixels:0,reused:0};this.pool=[];this.poolBytes=0;}
 // (1.5.30, the user: the app closed while moving or resizing items, and resizing the animation) a picture is taken from
 // the pool by room, not by its exact size: a kept buffer as big or up to twice as big is cut to the size asked (a view
 // on the same memory, nothing allocated), so each step of a resize no longer allocates new pictures and drops the old.
 take(w,h){const need=w*h*4;let best=-1,bc=Infinity;
  for(let i=0;i<this.pool.length;i++){const c=this.pool[i],cap=roomOf(c);if(cap>=need&&cap<=need*2+65536&&cap<bc){bc=cap;best=i;if(cap===need)break;}}
  // none fits: made with room to grow (a third taller), so the next steps of a growing resize fit in it
  if(best<0)return need>=65536?cut(new Canvas(w,Math.ceil(h*4/3)+1),w,h):new Canvas(w,h);
  const c=this.pool.splice(best,1)[0];this.poolBytes-=bc;this.metrics.reused++;return cut(c,w,h);}
 give(c){if(!c||!c.d)return;const cap=roomOf(c);if(cap>POOL_BYTES/2)return;
  // over the cap: the oldest go first
  while(this.poolBytes+cap>POOL_BYTES&&this.pool.length){const o=this.pool.shift();this.poolBytes-=roomOf(o);}
  this.pool.push(c);this.poolBytes+=cap;}
 begin(w,h){if(!this.surface||this.surface.w!==w||this.surface.h!==h){this.nodes.forEach(n=>{this.give(n.image);this.give(n.tile);});this.nodes.clear();this.surface=new Canvas(w,h);}this.order=[];this.changed=[];this.seen=new Set();if(this.whole){this.whole=false;this.changed.push({x:0,y:0,w:w,h:h});}}
 add(id,key,b,paint,project){
  // (1.6.84) a tile drawn faint (hud-compose.js faintOf): its picture's opacity lowered once, as it is painted
  const faint=!!this.faint&&this.faint(id);if(faint)key=key+'|faint';
  const rawBounds=project.type==='scaled'?{x:b.x,y:b.y,w:Math.ceil(b.w),h:Math.ceil(b.h)}:bounds(b),geometry=JSON.stringify([rawBounds,project]),old=this.nodes.get(id),changed=!old||old.key!==key||old.geometry!==geometry;
  let node=old;
  if(changed){
   // (1.5.30) the old picture back to the pool first, so a move (same size) or a small resize takes its own memory again
   let image;if(old&&same(old.rawBounds,rawBounds))image=old.image;else{if(old)this.give(old.image);image=this.take(rawBounds.w,rawBounds.h);}
   if(!old||old.key!==key||!same(old.rawBounds,rawBounds)){image.clear([0,0,0,0]);paint(translated(image,-rawBounds.x,-rawBounds.y),image,rawBounds);if(faint)for(let i=3,n=image.w*image.h*4;i<n;i+=4)image.d[i]=image.d[i]*FAINT;this.metrics.paints++;}else this.metrics.hits++;
   const region=project.region(rawBounds),r=intersection(region,{x:0,y:0,w:this.surface.w,h:this.surface.h})||{x:0,y:0,w:0,h:0};
   let tile;if(old&&old.tile.w===r.w&&old.tile.h===r.h)tile=old.tile;else{if(old)this.give(old.tile);tile=this.take(r.w,r.h);}tile.clear([0,0,0,0]);
   let columns,rows;
   if(old&&old.geometry===geometry){columns=old.columns;rows=old.rows;}
   else{
    columns=new Int32Array(r.w);rows=new Int32Array(r.h);
    for(let x=0;x<r.w;x++){const sx=Math.round(project.sample(r.x+x,r.y,rawBounds)[0]-rawBounds.x);columns[x]=sx>=0&&sx<image.w?sx:-1;}
    for(let y=0;y<r.h;y++){const sy=Math.round(project.sample(r.x,r.y+y,rawBounds)[1]-rawBounds.y);rows[y]=sy>=0&&sy<image.h?sy*image.w:-1;}
   }
   const sourcePixels=new Uint32Array(image.d.buffer,image.d.byteOffset,image.d.length/4),targetPixels=new Uint32Array(tile.d.buffer,tile.d.byteOffset,tile.d.length/4);
   // An unscaled tile wholly inside the image is copied row by row; otherwise sampled pixel by pixel.
   let plain=columns.length>0&&columns[0]>=0&&columns[r.w-1]===columns[0]+r.w-1;for(let x=1;plain&&x<r.w;x++)if(columns[x]!==columns[x-1]+1)plain=false;
   for(let y=0;y<r.h;y++){const row=rows[y],offset=y*r.w;
    if(plain&&row>=0){targetPixels.set(sourcePixels.subarray(row+columns[0],row+columns[0]+r.w),offset);continue;}
    for(let x=0;x<r.w;x++)targetPixels[offset+x]=row>=0&&columns[x]>=0?sourcePixels[row+columns[x]]:0;}
   node={id,key,geometry,rawBounds,image,tile,r,columns,rows};this.nodes.set(id,node);if(old)this.changed.push(old.r);this.changed.push(r);
  }else this.metrics.hits++;
  this.seen.add(id);this.order.push(node);
 }
 face(painter,state,rect,display){
  const pending=[],scaleX=rect.w/painter.W,scaleY=rect.h/painter.H;
  const collector={clear(){},textWidth:(...a)=>Canvas.prototype.textWidth.apply(this.surface,a),part:(cfg,d,name,b,paint,sub)=>{
   if(cfg[d+name+'Hidden'])return;
   const prefix=d+name,ox=cfg[prefix+'OffsetX']||0,oy=cfg[prefix+'OffsetY']||0,sx=(cfg[prefix+'WidthScale']||100)/100,sy=(cfg[prefix+'HeightScale']||100)/100;
   const normal=!ox&&!oy&&sx===1&&sy===1,id=d+'.'+name+'.'+(sub||''),key=K.partKey(state,d,name,sub);
   if(normal){
    const project={type:'base',rect,pw:painter.W,ph:painter.H,
     region:b=>({x:Math.floor(rect.x+b.x*scaleX),y:Math.floor(rect.y+b.y*scaleY),w:Math.ceil((b.x+b.w)*scaleX)-Math.floor(b.x*scaleX),h:Math.ceil((b.y+b.h)*scaleY)-Math.floor(b.y*scaleY)}),
     sample:(x,y)=>[Math.min(painter.W-1,Math.floor((x-rect.x+.5)/scaleX)),Math.min(painter.H-1,Math.floor((y-rect.y+.5)/scaleY))]};
    this.add(id,key,b,paint,project);
   }else{
    const r={x:Math.round(rect.x+(b.x+b.w*(1-sx)/2+ox)*scaleX),y:Math.round(rect.y+(b.y+b.h*(1-sy)/2+oy)*scaleY),w:Math.max(1,Math.round(b.w*sx*scaleX)),h:Math.max(1,Math.round(b.h*sy*scaleY))};
    pending.push(()=>this.addScaled(id,key,b,paint,r));
   }
  }};
  painter.draw(state,collector);pending.forEach(fn=>fn());
 }
 addScaled(id,key,b,paint,r){
  const project={type:'scaled',r,region:()=>r,sample:(x,y,raw)=>[raw.x+Math.min(raw.w-1,Math.floor((x-r.x+.5)*raw.w/r.w)),raw.y+Math.min(raw.h-1,Math.floor((y-r.y+.5)*raw.h/r.h))]};
  this.add(id,key,b,paint,project);
 }
 navigation(id,key,painter,state,r){this.addScaled('nav.'+id,typeof key==='string'?key:JSON.stringify(key),{x:0,y:0,w:painter.W,h:painter.H},(c,image)=>{
  // A painter that can draw on the cleared tile does so; otherwise its own canvas is copied in.
  if(painter.into&&image&&image.w===painter.W&&image.h===painter.H)painter.into(image,state);else{const im=painter.draw(state);c.blit(im,0,0);}},r);}
 finish(){
  this.nodes.forEach((n,id)=>{if(!this.seen.has(id)){this.changed.push(n.r);this.nodes.delete(id);this.give(n.image);this.give(n.tile);}});
  const regions=[];this.changed.forEach(r=>{if(!r.w||!r.h)return;let current=Object.assign({},r),again=true;while(again){again=false;for(let i=regions.length-1;i>=0;i--)if(intersection(current,regions[i])){const b=regions.splice(i,1)[0],x=Math.min(current.x,b.x),y=Math.min(current.y,b.y);current={x,y,w:Math.max(current.x+current.w,b.x+b.w)-x,h:Math.max(current.y+current.h,b.y+b.h)-y};again=true;}}regions.push(current);});
  regions.forEach(r=>{for(let y=r.y;y<r.y+r.h;y++)this.surface.d.fill(0,(y*this.surface.w+r.x)*4,(y*this.surface.w+r.x+r.w)*4);this.order.forEach(n=>blend(this.surface,n.tile,n.r,r));this.metrics.clearedPixels+=r.w*r.h;});
  // (1.5.100) what changed on the surface in this frame, for the controller's comparison and copy (component-canvas.js)
  this.regions=regions;
  if(regions.length)this.metrics.composites++;return this.surface;
 }
 stats(){let bytes=this.surface?this.surface.d.length:0;this.nodes.forEach(n=>{bytes+=n.image.d.length+n.tile.d.length+n.columns.byteLength+n.rows.byteLength;});return Object.assign({nodes:this.nodes.size,bytes},this.metrics);}
 // (1.5.16, probe-5/6: a new surface and every part's pictures at each show, 30-60 MB in 30 s) an output hidden (an HMI
 // screen over it, a BC page, the renderer gone) forgets what it drew but keeps its surface (cleared) and the parts'
 // pictures in the pool, so showing it again reuses them instead of allocating anew
 // (1.5.36, the user's probes 16-18: the app restarted while switching Sport / Comfort or turning the lane lines on and off
 // in the menu, 30-45 MB of new memory in seconds) the pool is emptied when memory runs short, so each show drew every
 // part into new memory again: the parts are now kept as they are while hidden (the same pictures it was showing) and the
 // next frame only puts the whole surface together again from them; nothing is painted or allocated anew
 // (the surface still cleared: the uploader compares against it, and the new layer starts empty)
 reset(){this.whole=true;if(this.surface)this.surface.d.fill(0);}
}
/** Every scene's pool emptied; returns the bytes let go. */
// (1.5.36) the newest KEEP_BYTES of each pool stay: the head unit is short of memory nearly all the time (under LOW_MB),
// so an emptied pool made every layout change (a drive mode's own screen, a menu preview) allocate all its parts again
const KEEP_BYTES=4*1048576;
function trimAll(keep){const k=typeof keep==='number'?keep:KEEP_BYTES;let n=0;SCENES.forEach(s=>{while(s.pool.length&&s.poolBytes>k){const o=s.pool.shift(),b=roomOf(o);s.poolBytes-=b;n+=b;}});return n;}
/** The scenes there are (alloc-watch kept()). */
function scenes(){return Array.from(SCENES);}
// (1.5.100) its compositing watched for V8 optimizing it (opt-watch.js HOT)
try{require('./opt-watch').add('retained-scene.js blend',blend);}catch(e){}
module.exports={RetainedScene,trimAll,scenes,POOL_BYTES,KEEP_BYTES};
