'use strict';
// 1.6.14 (the user: the Glow style did not show which road to leave by): forks, triple forks, side branches and highway
// exits / entries draw the road not taken as a dim grey line (no head, no glow) and only the road to take glowing; with the
// Glow style the lanes' lit arrows are white with a glow in the colour, their other directions very faint.
// Usage: node glow-branches.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const G=require(root+'/nav-glow'),N=require(root+'/nav-draw'),L=require(root+'/lane-draw');
const br=(t,m)=>({visible:true,maneuver:m||'SLIGHT_RIGHT',kind:'branch',branchType:t,distanceText:'300 m'});
assert.deepStrictEqual(G.shapeOf(br('FORK_RIGHT')),['fork',false]);assert.deepStrictEqual(G.shapeOf(br('FORK_LEFT')),['fork',true]);
assert.deepStrictEqual(G.shapeOf(br('BRANCH_RIGHT')),['branch',false]);assert.deepStrictEqual(G.shapeOf(br('BRANCH_LEFT')),['branch',true]);
assert.deepStrictEqual(G.shapeOf(br('TRIPLE_FORK_LEFT')),['triple0',false]);assert.deepStrictEqual(G.shapeOf(br('TRIPLE_FORK_RIGHT')),['triple0',true]);
assert.deepStrictEqual(G.shapeOf(br('TRIPLE_FORK_STRAIGHT','STRAIGHT_ON')),['triple1',false]);
assert.deepStrictEqual(G.shapeOf(br('HIGHWAY_OUT_RIGHT')),['exit',false]);
// (1.6.33) the entry joins on its own side (it was mirrored the wrong way); keep-on-main-road with its main road
assert.deepStrictEqual(G.shapeOf(br('HIGHWAY_IN_LEFT')),['merge',false]);assert.deepStrictEqual(G.shapeOf(br('HIGHWAY_IN_RIGHT')),['merge',true]);
assert.deepStrictEqual(G.shapeOf({maneuver:'KEEP_RIGHT'}),['branch',false]);assert.deepStrictEqual(G.shapeOf({maneuver:'KEEP_LEFT'}),['branch',true]);
assert.deepStrictEqual(G.shapeOf({maneuver:'SLIGHT_RIGHT'}),['slightLeft',true],'a plain slight turn as before');
// the road not taken (1.6.33: drawn as a road): pixels of its dark surface (52, 58, 68) only where a road is not taken
const grey=(c)=>{let n=0;for(let i=0;i<c.d.length;i+=4)if(Math.abs(c.d[i]-52)<6&&Math.abs(c.d[i+1]-58)<6&&Math.abs(c.d[i+2]-68)<6&&c.d[i+3]>200)n++;return n;};
const glow=(st)=>N.drawSized(Object.assign({arrowStyle:'glow',color:'lime'},st),240,112);
['FORK_RIGHT','FORK_LEFT','BRANCH_RIGHT','TRIPLE_FORK_LEFT','TRIPLE_FORK_STRAIGHT','HIGHWAY_OUT_RIGHT','HIGHWAY_OUT_LEFT','HIGHWAY_IN_RIGHT','HIGHWAY_IN_LEFT'].forEach((t)=>assert(grey(glow(br(t)))>150,t+': the road not taken in grey'));
assert.strictEqual(grey(glow({visible:true,maneuver:'SLIGHT_RIGHT',distanceText:'300 m'})),0,'a plain turn has no grey road');
// a fork left and right differ, and differ from the plain slight turn
const same=(a,b)=>Buffer.from(a.d).equals(Buffer.from(b.d));
assert(!same(glow(br('FORK_RIGHT')),glow(br('FORK_LEFT'))));assert(!same(glow(br('FORK_RIGHT')),glow({visible:true,maneuver:'SLIGHT_RIGHT',distanceText:'300 m'})));
// the lanes: white arrows only with the Glow style, in the lit lane
const lanes=[{directions:['STRAIGHT_ON'],other:[],highlighted:false},{directions:['SLIGHT_RIGHT'],other:['STRAIGHT_ON'],highlighted:true}];
const white=(c)=>{let n=0;for(let i=0;i<c.d.length;i+=4)if(c.d[i]>235&&c.d[i+1]>235&&c.d[i+2]>235&&c.d[i+3]>200)n++;return n;};
const lg=L.drawSized({visible:true,color:'lime',arrowStyle:'glow',lanes},240,72),li=L.drawSized({visible:true,color:'lime',arrowStyle:'icon',lanes},240,72);
assert(white(lg)>40,'the lit lane white in the Glow style: '+white(lg));assert.strictEqual(white(li),0,'the icon style as before');
assert.strictEqual(white(L.drawSized({visible:true,color:'lime',arrowStyle:'glow',lanes:[lanes[0]]},240,72)),0,'an unlit lane stays grey');
console.log('glow branches ok');
