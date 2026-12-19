'use strict';
// app 1.6.21 (the user: "the 3D left turn is joined with the U-turn"): the icon sheet's U-turn picture is a U-turn and a
// left turn together, so a 3D lane with a U-turn (and a left turn) showed the left turn twice, and a U-turn alone with a
// left turn. A lane with a U-turn is now drawn as the drawn arrows draw it (one stem that splits); the others stay 3D.
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const L=require(root+'/lane-draw');
const l=(dirs,on,other)=>({directions:dirs,highlighted:!!on,other:other||[]});
const cases=[[l(['UTURN_LEFT','LEFT'],1),l(['LEFT'],1),l(['STRAIGHT_ON'])],[l(['UTURN_LEFT'],1,['LEFT']),l(['LEFT']),l(['STRAIGHT_ON'])],[l(['UTURN_LEFT'],1),l(['LEFT']),l(['STRAIGHT_ON'])],[l(['UTURN_LEFT','LEFT']),l(['STRAIGHT_ON'],1),l(['STRAIGHT_ON'],1)]];
// (opaque pixels only: a 3D neighbour's soft glow reaches into the cell)
const W=480,H=144,CELL=29*2,left=(W-CELL*3)/2;
const cell=(im,i)=>{const out=[];for(let y=0;y<im.h;y++)for(let x=Math.ceil(left+CELL*i)+3;x<Math.floor(left+CELL*(i+1))-3;x++){const p=(y*im.w+x)*4;if(im.d[p+3]>=128)out.push(x,y,im.d[p],im.d[p+1],im.d[p+2]);}return out;};
cases.forEach((lanes,n)=>{const icon=L.drawSized({visible:true,color:'green',arrowStyle:'icon',lanes},W,H),drawn=L.drawSized({visible:true,color:'green',arrowStyle:'drawn',lanes},W,H);
 assert.deepStrictEqual(cell(icon,0),cell(drawn,0),'case '+n+': the U-turn lane as the drawn arrows');
 assert.notDeepStrictEqual(cell(icon,1),cell(drawn,1),'case '+n+': the other lanes still 3D');});
console.log('PASS: 3D lanes (1.6.21): a lane with a U-turn drawn as one stem that splits, the other lanes 3D');
