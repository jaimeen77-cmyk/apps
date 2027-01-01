'use strict';
// 1.5.30 (the user: the app closes while moving or resizing items on the HUD / cluster, and while resizing the animation):
// a part's picture is taken from the pool by room (a bigger kept buffer cut to the size; a new one made with room to grow),
// the old one given back first; the animation's frames share one cache under 12 MB and are not kept while their size is
// changing. Before, on a PC: own design resize 50 steps 16.7 MB, Redline gauge resize 8.8 MB, animation resize 52.8 MB.
// Usage: node edit-reuse.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),crypto=require('crypto'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
let bytes=0,counting=false;
for(const T of ['Uint8ClampedArray','Uint8Array','Uint32Array','Int32Array']){const O=global[T];global[T]=new Proxy(O,{construct(t,a){if(counting&&typeof a[0]==='number')bytes+=a[0]*O.BYTES_PER_ELEMENT;return Reflect.construct(t,a);}});}
const CL=require(root+'/draw'),HC=require(root+'/hud-compose'),{settings}=require(root+'/policy'),CM=require(root+'/car-meter'),MB=1048576;
const md5=c=>crypto.createHash('md5').update(Buffer.from(c.d.buffer,c.d.byteOffset,c.d.length)).digest('hex');
function run(base,steps,change,frames){
 const hc=HC.createCache(),cc=CL.createCache(),raw=Object.assign({},base);let last=null;
 const frame=i=>{const cfg=settings(raw),st={config:cfg,rpm:3000+i*7,gear:'3',speed:60,aux:{oil:90,boost:0.4},now:i*40};last=[HC.draw(Object.assign({renderCache:hc},st)),CL.draw(Object.assign({renderCache:cc},st)),st];};
 for(let i=0;i<5;i++)frame(i);
 counting=true;bytes=0;for(let s=0;s<steps;s++){change(raw,s);for(let f=0;f<(frames||1);f++)frame(100+s*3+f);}counting=false;
 // the same picture as one drawn afresh (a cut buffer draws the same pixels)
 const st=last[2],fresh=[HC.draw(Object.assign({renderCache:HC.createCache()},st)),CL.draw(Object.assign({renderCache:CL.createCache()},st))];
 return {bytes,same:md5(last[0])===md5(fresh[0])&&md5(last[1])===md5(fresh[1])};
}
const own={hudDesign:'own',clusterDesign:'own'},std={hudDesign:'rl-standard',clusterDesign:'rl-standard'};
let r=run(own,50,(x,s)=>{x.hudRpmGaugeWidthScale=100+s;x.clusterRpmGaugeWidthScale=100+s;});assert(r.bytes<5*MB,'own design resize: '+(r.bytes/MB).toFixed(1)+' MB');assert(r.same,'own design resize: the same picture as drawn afresh');
r=run(own,50,(x,s)=>{x.hudRpmGaugeWidthScale=150-s;x.clusterRpmGaugeWidthScale=150-s;});assert(r.bytes<5*MB,'own design shrinking (its first step a jump to 150 %): '+(r.bytes/MB).toFixed(1)+' MB');assert(r.same,'shrinking: the same picture');
r=run(own,50,(x,s)=>{x.hudRpmGaugeOffsetX=(s%2?2:-2)*s;x.clusterRpmGaugeOffsetX=(s%2?2:-2)*s;});assert(r.bytes<2*MB,'own design move: '+(r.bytes/MB).toFixed(1)+' MB');assert(r.same,'move: the same picture');
r=run(std,50,(x,s)=>{x.hudRlGaugeWidthScale=100+s;x.hudRlGaugeHeightScale=100+s;x.clusterRlGaugeWidthScale=100+s;x.hudRlGearWidthScale=100+s;});assert(r.bytes<9*MB,'Redline resize: '+(r.bytes/MB).toFixed(1)+' MB');assert(r.same,'Redline resize: the same picture');
// (1.7.84) the kept gauge pixels (lit.js) grow a few times on the way to 150 %, on both displays; the same resize again takes what a new scene does
{const c=(x,s)=>{x.hudRlGaugeWidthScale=100+s;x.hudRlGaugeHeightScale=100+s;x.clusterRlGaugeWidthScale=100+s;x.hudRlGearWidthScale=100+s;};run(std,50,c);r=run(std,50,c);assert(r.bytes<5*MB,'the same resize again: '+(r.bytes/MB).toFixed(1)+' MB');assert(require(root+'/lit').bytes()<4*MB,'the kept gauges: '+(require(root+'/lit').bytes()/MB).toFixed(1)+' MB');}
const car={hudDesign:'rl-car',clusterDesign:'rl-car',hudAnimation:'on'};
r=run(car,30,(x,s)=>{x.hudRlCarPicWidthScale=100+s*3;x.hudRlCarPicHeightScale=100+s*3;x.clusterRlCarPicWidthScale=100+s*3;x.clusterRlCarPicHeightScale=100+s*3;},3);assert(r.bytes<20*MB,'animation resize: '+(r.bytes/MB).toFixed(1)+' MB');
// the animation's cache stays under its cap however many sizes
{const {Canvas}=require(root+'/kit/canvas'),now0=Date.now;let fake=Date.now();Date.now=()=>fake;CM.reset();for(let k=0;k<20;k++){fake+=4000;   // (1.5.31: a size drawn in the last 3 s stays; each size here 4 s after the last)
 const w=200+k*40,h=Math.round(w*9/16),cv=new Canvas(w,h);for(let i=0;i<8;i++)CM.draw(cv,{state:'cruise',i,set:'hud',next:(i+1)%8},0,0,w,h);}
 Date.now=now0;const c=CM.cacheStats(),last=(200+19*40)*Math.round((200+19*40)*9/16)*4*8*2;assert(c.bytes<=c.cap+last,'the animation cache: '+(c.bytes/MB).toFixed(1)+' MB of '+(c.cap/MB)+' + the size in use');
 assert(c.entries<=6,'the older sizes gone: '+c.entries+' entries');}
// the drive-mode setup read once per text, the same answers, a new text read again
{const D=require(root+'/display-config'),a={hudModeSetup:JSON.stringify({sport:{out:'bc'}})},b={hudModeSetup:JSON.stringify({sport:{out:'redline'}})};
 assert.strictEqual(D.modeSetup(a,'hud').sport.out,'bc');assert.strictEqual(D.modeSetup(a,'hud').sport.out,'bc');assert.strictEqual(D.modeSetup(b,'hud').sport.out,'redline');
 const s1=D.modeSetupCopy({hudModeSetup:JSON.stringify({sport:{out:'redline',screen:{design:'own',layout:{hudRpmGaugeOffsetX:3}}}})},'hud');s1.sport.screen.layout.hudRpmGaugeOffsetX=99;   // (1.5.31: shared; a copy to change)
 assert.strictEqual(D.modeSetup({hudModeSetup:JSON.stringify({sport:{out:'redline',screen:{design:'own',layout:{hudRpmGaugeOffsetX:3}}}})},'hud').sport.screen.layout.hudRpmGaugeOffsetX,3,'a caller changing it changes no other');}
console.log('PASS: moving / resizing items and the animation reuse their memory (the same pictures as drawn afresh)');
