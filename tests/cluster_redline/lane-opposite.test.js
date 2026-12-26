'use strict';
// 1.6.63 (the user: a car coming towards us looks like one driving beside us; once the left lane is recognised as the
// opposite one, do not show it): lane-opposite.js, on the user's recordings of 2026-12-01 and on made-up ones.
// Usage: node lane-opposite.test.js
const assert=require('assert'),fs=require('fs'),path=require('path'),zlib=require('zlib'),root=path.join(__dirname,'../../apps/cluster_redline');
const {LaneOpposite,HOLD_MS}=require(root+'/lane-opposite');
// the recordings: every road user drawn beside us now, by how it really went (its whole track, looked at afterwards)
{const S=zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/road-scenes/scenes.jsonl.gz'))).toString().trim().split('\n').map(JSON.parse),n={same:[0,0],oncoming:[0,0]},seen=new Set();
 S.forEach(s=>{const k=s.key.slice(0,18);if(seen.has(k))return;seen.add(k);
  const tracks=[],cur={};s.frames.forEach(([t,v,o],f)=>{if(v===null)return;o.forEach(([id,type,x,y])=>{if(type<2||type>6)return;let h=cur[id];if(!h||t-h[h.length-1].t>600||Math.abs(x-h[h.length-1].x)>8)tracks.push(h=cur[id]=[]);h.push({t,x,y,v:v/3.6,f,id});});});
  const truth={};tracks.forEach(h=>{const T=h[h.length-1].t-h[0].t,m=h.reduce((a,q)=>a+q.v,0)/h.length;if(h.length<5||T<450||m<2)return;const mt=h.reduce((a,q)=>a+q.t,0)/h.length,mx=h.reduce((a,q)=>a+q.x,0)/h.length;
   const g=1000*h.reduce((a,q)=>a+(q.t-mt)*(q.x-mx),0)/h.reduce((a,q)=>a+(q.t-mt)*(q.t-mt),0)+m;h.forEach(q=>{truth[q.f+':'+q.id]=g<-2.5?'oncoming':g>1.5?'same':null;});});
  const O=new LaneOpposite();s.frames.forEach(([t,v,o,ln],f)=>{O.frame(1e6+t,o.map(([id,type,x,y])=>({id,type,x,y})),v,1e6+t,(ln||[]).map(([y])=>({y})));
   o.forEach(([id,,x,y])=>{const g=truth[f+':'+id];if(!g||x<=2||x>=40||Math.abs(y)<1.6||Math.abs(y)>5.5)return;n[g][0]++;if(O.shows({id,y}))n[g][1]++;});});});
 assert(n.oncoming[0]>60&&n.oncoming[1]<=n.oncoming[0]*0.1,'oncoming cars drawn: '+n.oncoming);assert(n.same[0]>200&&n.same[1]>=n.same[0]*0.9,'cars driving our way drawn: '+n.same);console.log('oncoming '+n.oncoming+', our way '+n.same);}
// a made-up drive: 100 ms a frame, we drive 60 km/h; car(id, x, y, its speed m/s)
const mk=()=>{const O=new LaneOpposite();let t=1000;const go=(ms,cars,o)=>{o=o||{};const kmh=o.kmh===undefined?60:o.kmh;for(const e=t+ms;t<e;t+=100){cars.forEach(c=>{c.x+=(c.v-(kmh||0)/3.6)*0.1;});O.frame(t,cars.map(c=>Object.assign({type:3},c)),kmh,t,o.lines);
  const l=(y,c)=>({y,color:c||'white'});O.lines(o.noLines?null:{left:l(o.ly||1.6,o.left),right:l((o.ly||1.6)-3.2,o.right),held:!!o.held},kmh,t);}return O;};return {O,go};};
// a car coming towards us in the left lane hides that lane; another way it is drawn after ~0.25 s
{const {O,go}=mk();go(100,[{id:1,x:39,y:3.2,v:-15}]);assert(!O.shows({id:1,y:3.2}),'not drawn before its way is known');assert(!O.cut().left);
 const c={id:2,x:40,y:3.2,v:-15};go(1100,[c]);assert.deepStrictEqual(O.cut(),{left:true,right:false},'hidden');assert(!O.shows({id:2,y:3.2}));
 go(40000,[]);assert(O.cut().left,'it stays hidden between two cars');go(HOLD_MS,[],{kmh:0});assert(O.cut().left,'standing does not count');go(HOLD_MS,[]);assert(!O.cut().left,'shown again after a minute of driving without a sign');
 go(1100,[{id:3,x:40,y:3.2,v:-15}]);assert(O.cut().left);const s={id:4,x:12,y:3.2,v:18};go(900,[s]);assert(!O.cut().left&&O.shows({id:4,y:3.2}),'a car driving our way in it: shown at once');
 go(1100,[{id:5,x:40,y:3.2,v:-15}]);assert(!O.cut().left,'and one odd reading right after does not take it away');}
// a car in the lane beyond (past the side lane's far line), one crossing, a standing one: no sign
{const {O,go}=mk();go(1100,[{id:1,x:40,y:4.1,v:-15}],{lines:[{y:1.4},{y:4.2}]});assert(!O.cut().left,'the lane beyond');}
{const {O,go}=mk();const c={id:1,x:24,y:4.4,v:-6};for(let i=0;i<12;i++){c.y-=0.2;go(100,[c],{kmh:0});}assert(!O.cut().left,'crossing our way');}
{const {O,go}=mk(),c={id:1,x:35,y:-3.2,v:0};go(800,[c]);assert(O.shows({id:1,y:-3.2})&&!O.cut().right,'a standing car: drawn');}
// a yellow line: hidden after 1 s, back 3 s after it is white; a line lost for a while changes nothing
{const {O,go}=mk();go(800,[],{left:'yellow'});assert(!O.cut().left);go(400,[],{left:'yellow'});assert(O.cut().left);go(5000,[],{noLines:true});go(5000,[],{held:true});assert(O.cut().left);
 go(500,[]);go(500,[],{left:'yellow'});go(2800,[]);assert(O.cut().left,'a short white reading: still hidden');go(500,[]);assert(!O.cut().left);
 go(1200,[],{right:'yellow'});assert(O.cut().right&&!O.cut().left);}
// our own lane change: what was known of the sides goes
{const {O,go}=mk();go(1100,[{id:1,x:40,y:3.2,v:-15}]);assert(O.cut().left);go(300,[],{ly:0.2});go(100,[],{ly:3.2});assert(!O.cut().left);}
// our speed not known: drawn as before
{const {O,go}=mk();go(300,[{id:1,x:30,y:3.2,v:-15}],{kmh:null});assert(O.shows({id:1,y:3.2}));}
// the lane picture asks for our speed itself
{const {demand}=require(root+'/data-demand'),{settings}=require(root+'/policy');const f=(o)=>[...demand(settings(Object.assign({appEnabled:true,hudCutin:'off',hudVru:'off',hudCarAlerts:'off',hudHeadway:'off',greetBye:'on'},o)),'COMFORT').fields].some(x=>/Vehicle2\.statusCarSpeed2/.test(x));assert(!f({hudLaneLines:'off'})&&f({hudLaneLines:'on'}));}
console.log('PASS: oncoming cars and the opposite carriageway are told apart and not drawn, without flicker');
