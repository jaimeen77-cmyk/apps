'use strict';
// The HUD headway badge (lead-vehicle.js): the time gap to the car ahead, big, in its colour step (under 1.0 s red,
// under 1.5 s amber, else cyan), with its distance and (in Detailed) how fast we close in on it (negative) or fall back.
// Below 12 km/h the distance takes the big place (a time gap means little at a crawl). Drawn as the user's chosen
// mock-up (1.7.64): the car ahead from behind, the time gap beside it, a bar, the distance and the closing speed under. Its own overlay layer above
// whatever the HUD shows; nothing else gives way. Placed by display-config headwayRect (between the turn arrows, under
// the RPM face, by default; HUD tab → Lead-car headway → Position / size). Redrawn only when what it shows changes.
const W=112,H=60;
const COLORS={red:'#ff2b3a',amber:'#ff9a1f',ok:'#3ec8f5'},WHITE='#f4f7fb',DIST='#a9c4e6',CLOSE='#f5a742',AWAY='#a9c4e6';
const fmtClosing=(k)=>{const r=Math.round(k);return (r>0?'+':r<0?'-':'')+Math.abs(r)+' km/h';};
/** What the badge shows: { big (with its unit), dist, closing, color } (mode: 'simple' or 'detail'). (1.8.10, the user)
 *  Simple has no seconds and so nothing beside the car: the distance under a line. 'Moving off' is the same picture in both. */
function content(v,mode) {
    // the car ahead pulling away (lead-departure.js, 1.3.87): 'Moving off' in green, the distance under it
    if(v.go)return {big:require('./strings').tr('Moving off'),dist:Math.round(v.gap||0)+' m',closing:null,color:'#3ddc6a'};
    // (1.5.25, the user) Usual colour white: the safe step white, amber and red as before
    const color=v.level!=='red'&&v.level!=='amber'&&v.white?WHITE:COLORS[v.level]||COLORS.ok,gap=Math.round(v.gap)+' m';
    const closing=mode==='detail'&&v.closing!==null&&Math.abs(v.closing)>=0.5?fmtClosing(v.closing):null;
    if(mode!=='detail')return {big:null,dist:gap,closing:null,color};
    // below 12 km/h there is no time gap: the distance takes the big place
    return v.headway!==null?{big:v.headway.toFixed(1)+'s',dist:gap,closing,color}:{big:gap,dist:null,closing,color};
}
// The car ahead seen from behind in the colour step, the time gap
// beside it; the gap as a bar under them, then the distance and the
// closing speed (in the colour). Red (under 1.0 s) adds the gap bars under the car.
const RGB={red:[255,52,58],amber:[255,154,31],ok:[62,200,245]};
// (1.7.11, the user) the Position / size preview: what comes only at times, faintly: 'Moving off' (it takes the time gap's
// place then; beside it here, a word a line, as both could not be read) and the two bars under a car too close
function faintParts(cv,v,x) {
    const a=Math.round(255*require('./faint').ALPHA),o={font:'bold',literal:true};
    if(x!==80)[36.5,39.5].forEach((y,i)=>cv.fillRect(6+i*2,y,22-i*4,1.6,RGB.red.concat([a])));   // (80: Simple, which has none)
    if(!v.depart)return;
    const words=require('./strings').tr('Moving off').split(' ');let size=14;
    while(size>7&&Math.max(...words.map(t=>cv.textWidth(t,size,o)))>W-x)size-=0.5;
    words.forEach((t,i)=>cv.text(t,x,31-(words.length-1-i)*(size+1),size,[61,220,106,a],o));
}
// (1.8.10, the user) Simple: the car in the middle (DX further right), a line as wide as the car, always whole, whose colour
// says how close (three in the red step, each longer than the one above), and the distance under it
const DX=36,LINE={new:34,old:21,flat:36,basic:30,plus:34,'8bit':33};
function under(cv,c,v) {
    const n=LINE[v.old?'old':v.car||'new'];(v.level==='red'?[[34,0.45,2],[38,0.72,2],[42,1,2]]:[[40,1,2.4]]).forEach(([y,p,h])=>cv.roundRect((W-n*p)/2,y,n*p,h,h/2,c.color));
    const o={font:'bold',literal:true};let size=16;while(size>9&&cv.textWidth(c.dist,size,o)>W-4)size--;
    require('./bold-text').text(cv,c.dist,(W-cv.textWidth(c.dist,size,o))/2,58,size,'#eef2f6',o);
    if(v.faint)faintParts(cv,v,80);
    return cv;
}
// (1.8.3, the user: the earlier picture to choose too) as before 1.7.64: the car cut from the user's reference picture, its
// glow included, and a thin rule with a short stroke of the colour in the bar's place
function paintOld(cv,v,mode) {
    const c=content(v,mode),col=c.color,art=require('./hud-art'),name=v.level==='red'||v.level==='amber'?v.level:'ok',sz=art.size(name),iw=34,ih=iw*sz.h/sz.w,one=mode!=='detail'&&!v.go,dx=one?DX+3:0;
    art.paint(cv,name,dx,35-ih,iw,ih,v.go?{tint:'#3ddc6a'}:name==='ok'&&v.white?{tint:'#ffffff'}:undefined);
    if(one)return under(cv,c,v);
    if(v.level==='red')[36.5,39.5].forEach((y,i)=>cv.fillRect(6+i*2,y,22-i*4,1.6,col));
    const B=require('./bold-text'),bold={font:'bold',literal:true};
    let size=30;while(size>14&&cv.textWidth(c.big,size,bold)>W-40)size--;
    B.text(cv,c.big,38,31,size,col,bold);
    cv.fillRect(4,43,104,0.8,[90,100,112,255]);cv.fillRect(4,42.6,22,1.6,col);
    let x=6;
    if(c.dist){B.text(cv,c.dist,x,57,14,'#eef2f6',bold);x+=cv.textWidth(c.dist,14,bold)+9;}
    if(c.closing)B.text(cv,c.closing,x,57,14,col,bold);
    if(v.faint)faintParts(cv,v,38+cv.textWidth(c.big,size,bold)+5);
    return cv;
}
// (1.8.9, the user: choose the car) v.car: the lane picture's cars in the new picture's place. 'flat' (the white car) takes
// the step's colour itself; 'basic', 'plus' and '8bit' keep their own, only the light under them and the figures take it.
// Basic+ and 8-bit light their brake lamps in red, as on the lane picture.
function paintCar(cv,v,rgb,dx) {
    const k=cv.k||1,art=require('./hud-art'),red=v.level==='red'&&!v.go,foot=32.6,cx=20+dx;
    if(v.car==='flat'){require('./lane-lines').whiteCar(cv,cx-17,foot-24,34,24,rgb);return;}
    if(v.car==='8bit'){
        const {SPRITE,VIOLET:g}=require('./lane-8bit'),m=SPRITE.near,U=Math.max(1,Math.round(2.6*k)),X=Math.round(cx*k-m[0].length*U/2),Y=Math.round(foot*k)-m.length*U;
        const C={W:g[0],B:g[1],b:g[2],G:[18,38,63],g:[127,180,221],R:red?[255,74,74]:[224,36,48],r:[255,138,128],P:[243,246,250],K:[74,80,94],d:[42,48,60]};
        m.forEach((l,j)=>{for(let i=0;i<l.length;i++)if(l[i]!=='.')cv.canvas.fillRect(X+i*U,Y+j*U,U,U,C[l[i]].concat([255]));});return;
    }
    const plus=v.car==='plus',w=plus?36:31,name=plus?'lane/car'+(red?'-brake':'')+'-'+(w*k<=44?40:80):'veh/car',sz=art.size(name),h=w*sz.h/sz.w;
    art.paint(cv,name,cx-w/2,foot-h+(plus?0.8:0),w,h);
}
function paint(cv,v,mode) {
    if(v.old)return paintOld(cv,v,mode);
    const c=content(v,mode),col=c.color,rgb=v.go?[61,220,106]:RGB[v.level]||RGB.ok;
    // (1.7.64, the user's chosen mock-up) the car ahead with light and shade in the step's colour, on its own light
    const px=cv.canvas,k=cv.k||1,name=v.go?'go':v.level==='red'||v.level==='amber'?v.level:v.white?'white':'blue',iw=36,one=mode!=='detail'&&!v.go,dx=one?DX:0;
    if(px&&px.d)require('./lane-plus').shine(px,(20+dx)*k,32*k,22*k,9*k,name==='white'?[223,234,246]:rgb,0.95);
    if(v.car)paintCar(cv,v,name==='white'?[244,246,249]:rgb,dx);
    else require('./hud-art').paint(cv,'lane/lead-'+name+'-'+(iw*k<=44?40:80),2+dx,4.4,iw,iw*0.75);
    if(one)return under(cv,c,v);
    if(v.level==='red'&&!v.go)[36,39.2].forEach((y,i)=>cv.roundRect(5+i*3,y,30-i*6,1.8,0.9,col));
    // (1.3.92) the thin figures' atlas held digits and units only, so a word went in the bold face; (1.5.95, the user:
    // "make the headway's text bolder") every line now in the bold face, drawn twice a little apart (bold-text.js, as
    // the HUD layouts' letters), the distance and the closing speed a size up and the distance brighter
    const B=require('./bold-text'),bold={font:'bold',literal:true};
    let size=30;while(size>14&&cv.textWidth(c.big,size,bold)>W-43)size--;
    B.text(cv,c.big,41,31,size,col,bold);
    // the gap as a bar: full from 2.4 s, below 12 km/h (no time gap) from 40 m; full in green as the car ahead moves off
    const part=v.go?1:Math.max(0.06,Math.min(1,v.headway!==null&&v.headway!==undefined?v.headway/2.4:(v.gap||0)/40)),bw=106*part,n=Math.ceil(bw/2);
    cv.roundRect(3,43.2,106,1,0.5,[59,70,85,255]);cv.roundRect(3,42.5,bw,2.2,1.1,col);
    for(let i=1;i<n;i++){const x=3+i*2;if(x<2+bw)cv.fillRect(x,42.5,Math.min(2,2+bw-x),2.2,[255,255,255,Math.round(140*i/n)]);}
    let x=6;
    if(c.dist){B.text(cv,c.dist,x,57,14,'#eef2f6',bold);x+=cv.textWidth(c.dist,14,bold)+9;}
    if(c.closing)B.text(cv,c.closing,x,57,14,col,bold);
    if(v.faint)faintParts(cv,v,41+cv.textWidth(c.big,size,bold)+3);
    return cv;
}
// hold (1.5.11): the caller's object, its canvas reused while the size is the same
function draw(v,mode,w,h,hold){const {ScaledCanvas}=require('./kit/canvas'),k=Math.min((w||W)/W,(h||H)/H),old=hold&&hold.cv;const cv=old&&old.k===k?old:new ScaledCanvas(W,H,k);if(hold)hold.cv=cv;cv.clear([0,0,0,0]);paint(cv,v,mode);return cv.canvas;}
// the Position / size preview
const SAMPLE={gap:36,headway:1.8,closing:-6,level:'ok'};
/** A value with the usual colour (1.5.25) and the car (1.8.3, 1.8.9) chosen in cfg. */
function looked(v,cfg){const look=cfg.hudHeadwayLook||'new';return Object.assign({},v,{white:cfg.hudHeadwayColor==='white',old:look==='old',car:look==='new'||look==='old'?null:look});}
class HeadwayOverlay {
    constructor(client){this.client=client;this.layer=null;}
    // value: lead-vehicle read() or null; mode: 'simple' / 'detail'; preview: the sample, whatever the car says
    tick(value,cfg,mode,preview) {
        const v0=preview?require('./faint').on()?Object.assign({faint:true,depart:cfg.hudHeadwayDepart!=='off'},SAMPLE):SAMPLE:value,v=v0&&looked(v0,cfg);
        if(!v||(cfg.hudHeadwayHidden&&!preview)){this.hide();return false;}
        const g=require('./display-config').headwayRect(cfg),r={x:g.x,y:g.y,w:g.iw||g.w,h:g.ih||g.h};let l=this.layer;
        if(l&&(l.w!==r.w||l.h!==r.h)){this.client.drop(l.ref);l=this.layer=null;}
        if(!l){const ref=this.client.image({target:'hud',klass:'overlay',z:12,x:g.x,y:g.y,w:g.w,h:g.h,iw:r.w,ih:r.h,visible:false});if(!ref)return false;l=this.layer={ref,x:g.x,y:g.y,dw:g.w,dh:g.h,w:r.w,h:r.h,key:null,visible:false};}
        const c=content(v,mode),key=[v.old?'old':v.car||'',mode,c.big,c.dist,c.closing,c.color,v.faint?v.depart?'faint-go':'faint':''].join('/');
        if(l.key!==key){const im=draw(v,mode,r.w,r.h,l),px=l.px&&l.px.length===r.w*r.h*4?l.px.fill(0):(l.px=Buffer.alloc(r.w*r.h*4));
            for(let y=0;y<Math.min(r.h,im.h);y++)Buffer.from(im.d.buffer,im.d.byteOffset+y*im.w*4,Math.min(r.w,im.w)*4).copy(px,y*r.w*4);
            this.client.pixels(l.ref,null,px);l.key=key;}
        if(l.x!==g.x||l.y!==g.y||l.dw!==g.w||l.dh!==g.h){this.client.set(l.ref,{x:g.x,y:g.y,w:g.w,h:g.h});l.x=g.x;l.y=g.y;l.dw=g.w;l.dh=g.h;}
        if(!l.visible){this.client.set(l.ref,{visible:true});l.visible=true;}
        return true;
    }
    hide(){const l=this.layer;if(l&&l.visible){this.client.set(l.ref,{visible:false});l.visible=false;}}
    close(){if(this.layer)this.client.drop(this.layer.ref);this.layer=null;}
}
module.exports={HeadwayOverlay,looked,content,draw,paint,SAMPLE,COLORS,W,H};
