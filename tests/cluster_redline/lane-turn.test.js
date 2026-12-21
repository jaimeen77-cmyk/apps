'use strict';
// 1.4.20 (the user): with the turn signal on, our car in the HUD lane picture flashes its rear lamp on that side in amber
// (both with the hazards), in the car's own flash; off between flashes and with the signal off.
// Usage: node lane-turn.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const LL=require(root+'/lane-lines');
const base={left:{y:1.7,type:'dashed',color:'white'},right:{y:-1.05,type:'solid',color:'white'},levels:{left:'ok',right:'ok'},surface:'dark'};
// amber pixels (the lamp and its glow) on each half of the car's row
function amber(turn){const im=LL.draw(Object.assign({},base,{turn}),224,168),n={left:0,right:0};
 for(let y=110;y<150;y++)for(let x=0;x<im.w;x++){const i=(y*im.w+x)*4,r=im.d[i],g=im.d[i+1],b=im.d[i+2];if(r>200&&g>110&&g<210&&b<90)n[x<im.w/2?'left':'right']++;}return n;}
const off=amber(null),L=amber({indicator:'left',lit:true}),R=amber({indicator:'right',lit:true}),B=amber({indicator:'both',lit:true}),dark=amber({indicator:'left',lit:false});
assert(L.left>off.left+20&&L.right<=off.right+2,'left: the left lamp amber '+JSON.stringify([off,L]));
assert(R.right>off.right+20&&R.left<=off.left+2,'right: the right lamp amber '+JSON.stringify([off,R]));
assert(B.left>off.left+20&&B.right>off.right+20,'hazards: both');
assert.deepStrictEqual(dark,off,'between flashes: as with the signal off');
// the layer is drawn again on each flash, not otherwise
{const sent=[];const c={image:()=>1,pixels:(r,rects,px)=>sent.push(px.length),set(){},drop(){}};const o=new LL.LaneOverlay(c),cfg={hudLaneLines:'on'};
 o.tick(base,cfg,false,{indicator:'left',lit:true});o.tick(base,cfg,false,{indicator:'left',lit:true});assert.strictEqual(sent.length,1,'the same flash: not sent again');
 o.tick(base,cfg,false,{indicator:'left',lit:false});o.tick(base,cfg,false,{indicator:'left',lit:true});assert.strictEqual(sent.length,3,'each flash and dark phase drawn');
 o.tick(base,cfg,false,{indicator:'off',lit:false});o.tick(base,cfg,false,null);assert.strictEqual(sent.length,4,'off: drawn once, then left');}
// the worker hands the turn signal to the lane picture
assert(/laneOverlay\.tick\([^\n]*controller\.turn, at\)/.test(require('fs').readFileSync(root+'/worker.js','utf8')),'the worker passes the turn signal');
console.log('PASS: the lane picture\'s car flashes its rear lamp in amber on the turn signal\'s side (both with the hazards), in the flash, drawn again only per flash');
