'use strict';
// app 1.6.21 (the user: "the 3D left turn is joined with the U-turn"), and the lane arrows since 1.7.54: a lane with
// several directions is one stem that branches, the same shape and height in 3D, Basic and Glow; only the directions to
// take are lit; a U-turn alone shows no left turn; no lane's arrow is lower or thinner than another's.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const L=require(root+'/lane-draw'),W=480,H=144,CELL=80;
const l=(dirs,on,other)=>({directions:dirs,highlighted:!!on,other:other||[]});
const draw=(lanes,arrowStyle)=>L.drawSized({visible:true,color:'blue',arrowStyle,lanes},W,H);
// the opaque pixels of lane i, as "x,y" from the lane's left edge; lit: only the blue ones
const cell=(im,i,n,lit)=>{const out=new Set(),left=(W-CELL*n)/2+CELL*i;for(let y=0;y<H;y++)for(let x=3;x<CELL-3;x++){const p=(y*W+left+x)*4,d=im.d;if(d[p+3]>=200&&(!lit||d[p+2]-d[p]>60))out.add(x+','+y);}return out;};
const ys=s=>[...s].map(q=>+q.split(',')[1]),top=s=>Math.min(...ys(s)),foot=s=>{const y=Math.max(...ys(s))-6;let run=0,most=0;for(let x=0;x<CELL;x++){run=s.has(x+','+y)?run+1:0;most=Math.max(most,run);}return most;};
const same=(a,b)=>{let n=0;for(const q of a)if(!b.has(q))n++;for(const q of b)if(!a.has(q))n++;return n;};
const mixed=[l(['UTURN_LEFT','LEFT']),l(['LEFT','STRAIGHT_ON']),l(['STRAIGHT_ON','RIGHT']),l(['UTURN_LEFT'],1),l(['STRAIGHT_ON'],1)];
const flat=draw(mixed,'drawn');
for(const st of ['icon','glow']){const im=draw(mixed,st);for(let i=0;i<3;i++)assert(same(cell(im,i,5),cell(flat,i,5))<=cell(flat,i,5).size*0.03,st+' lane '+i+': the same shape as Basic');}
const cells=mixed.map((_,i)=>cell(flat,i,5)),tops=cells.map(top),feet=cells.map(foot);
assert(Math.max(...tops)-Math.min(...tops)<=2,'one height: '+tops);assert(Math.max(...feet)-Math.min(...feet)<=1,'one stem, one thickness: '+feet);
// a lane of two directions: the way to take is lit, the whole lane keeps its shape
for(const [a,b] of [['STRAIGHT_ON','RIGHT'],['LEFT','STRAIGHT_ON'],['LEFT','UTURN_LEFT'],['UTURN_LEFT','STRAIGHT_ON']]){
 const im=draw([l([a],1,[b])],'drawn'),all=cell(im,0,1),lit=cell(im,0,1,true),both=cell(draw([l([a,b])],'drawn'),0,1);
 assert(lit.size>all.size*0.35&&lit.size<all.size*0.9,a+' lit, '+b+' grey');assert(same(all,both)<=both.size*0.08,a+'+'+b+': one shape, lit or not');}
assert(cell(draw([l(['UTURN_LEFT'],1)],'icon'),0,1).size<cell(draw([l(['UTURN_LEFT','LEFT'],1)],'icon'),0,1).size*1.1&&same(cell(draw([l(['UTURN_LEFT'],1)],'icon'),0,1),cell(draw([l(['UTURN_LEFT','LEFT'],1)],'icon'),0,1))>200,'a U-turn alone is not the U-turn and left turn');
// every direction in every company draws something, whole inside the board
const D=['STRAIGHT_ON','SLIGHT_LEFT','LEFT','HARD_LEFT','UTURN_LEFT','SLIGHT_RIGHT','RIGHT','HARD_RIGHT','UTURN_RIGHT'];
for(const a of D)for(const b of D)for(const c of D){const set=[...new Set([a,b,c])],s=cell(draw([l(set)],'drawn'),0,1);assert(s.size>300,set+'');for(const q of s){const [x,y]=q.split(',').map(Number);assert(x>3&&x<CELL-4&&y>=28&&y<=116,set+' at '+q);}}
console.log('PASS: lane arrows: one stem that branches, one height and thickness, the same shapes in 3D / Basic / Glow, only the way to take lit, every combination inside its lane');
