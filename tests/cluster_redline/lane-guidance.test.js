'use strict';
const assert=require('assert'),{LaneGuidance,decode,FIELD}=require('../../apps/cluster_redline/lane-guidance');
const row={rows:[{lanes:[{directionToFollow:'NONE',directionsToFollow:[],otherDirections:['LEFT','STRAIGHT_ON'],isHighlighted:false,additionalLaneInfo:'NONE'},{directionToFollow:'RIGHT',directionsToFollow:['RIGHT'],otherDirections:[],isHighlighted:true,additionalLaneInfo:'NONE'}],recommendedCarPositionLaneIndex:1}],carPositionLaneIndex:255};
const value=decode(row);assert.strictEqual(value.lanes.length,2);assert(!value.lanes[0].highlighted&&value.lanes[1].highlighted);assert.deepStrictEqual(value.lanes[0].other,['LEFT','STRAIGHT_ON']);
const numeric=JSON.parse(JSON.stringify(row));numeric.rows[0].lanes[1].directionToFollow=5;numeric.rows[0].lanes[1].directionsToFollow=[5];assert.deepStrictEqual(decode(numeric),value);
assert.strictEqual(decode({rows:[]}),null);assert.strictEqual(decode({rows:[{lanes:[]},row.rows[0]]}),null,'do not show a later lane group');
assert.strictEqual(decode({rows:[{lanes:Array(9).fill(row.rows[0].lanes[1])}]}),null,'do not crop road lanes');
assert.strictEqual(decode({rows:[{lanes:[{}]}]}),null);
const blocked=JSON.parse(JSON.stringify(row));blocked.rows[0].lanes[1].additionalLaneInfo='BLOCKED';assert(!decode(blocked).lanes[1].highlighted,'blocked lane cannot be recommended');
// (1.7.17) the preferred lane: only among several highlighted ones, and only a highlighted one
{const L=(d,h,o)=>Object.assign({directionToFollow:h?d:'NONE',directionsToFollow:h?[d]:[],otherDirections:h?[]:[d],isHighlighted:h,additionalLaneInfo:'NONE'},o),of=(lanes,i)=>decode({rows:[{lanes,recommendedCarPositionLaneIndex:i}]}).lanes.map(l=>!!l.best);
 const two=[L('STRAIGHT_ON',false),L('RIGHT',true),L('RIGHT',true)];
 assert.deepStrictEqual(of(two,1),[false,true,false]);
 // (1.7.82) the rightmost lane to take is what the car says whatever the phone prefers: not marked, all lit alike
 assert.deepStrictEqual(of(two,2),[false,false,false]);
 const naver=[L('LEFT',false),L('STRAIGHT_ON',true,{otherDirections:['LEFT']}),L('STRAIGHT_ON',true),L('STRAIGHT_ON',true),L('RIGHT',false)];
 assert.deepStrictEqual(of(naver,3),[false,false,false,false,false],'the cafe photo');assert.deepStrictEqual(of(naver,1),[false,true,false,false,false]);
 assert.deepStrictEqual(decode({rows:[{lanes:naver,recommendedCarPositionLaneIndex:3}]}).lanes.map(l=>l.highlighted),[false,true,true,true,false]);
 for(const i of [0,3,255,-1,null,undefined,'1',1.5])assert.deepStrictEqual(of(two,i),[false,false,false],'index '+i);
 assert.deepStrictEqual(of([L('STRAIGHT_ON',false),L('RIGHT',true)],1),[false,false],'one lane to take: as before');
 assert.deepStrictEqual(of([L('RIGHT',true),L('RIGHT',true),L('RIGHT',true,{additionalLaneInfo:'BLOCKED'})],2),[false,false,false],'a blocked lane is not preferred');
 // the car's own navigation: no index (255), one highlighted, the other lanes to take only with their directions
 const own=(d,f,h)=>({directionToFollow:0,otherDirections:d,isHighlighted:h,additionalLaneInfo:0,directionsToFollow:f}),lit=v=>v.lanes.map(l=>(l.highlighted?'1':'0')+(l.best?'*':''));
 const row0=lanes=>decode({rows:[{lanes,recommendedCarPositionLaneIndex:255}],carPositionLaneIndex:255});
 assert.deepStrictEqual(lit(row0([own([2],[2],true),own([2],[2],false),own([1],[],false),own([1,5],[],false)])),['1*','1','0','0'],'two left turns, the left one preferred');
 assert.deepStrictEqual(lit(row0([own([2],[],false),own([1],[1],true),own([1,5],[1],false)])),['0','1*','1']);
 assert.deepStrictEqual(lit(row0([own([1,2],[],false),own([5],[5],true)])),['0','1'],'one lane to take: as before');
 assert.deepStrictEqual(lit(row0([own([1],[],false),own([1],[],false)])),['0','0']);}
const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve();};
(async()=>{
 let now=0,requests=[];const s={available:true,proxy:{getValue(field,timeout){assert.strictEqual(field,FIELD);assert.strictEqual(timeout,1000);return new Promise((resolve,reject)=>requests.push({resolve,reject}));}}};
 const l=new LaneGuidance(()=>now);l.attach(s);l.tick(now,null);await flush();assert.strictEqual(requests.length,0);
 l.tick(now,'1:CAR_PLAY');await flush();assert.strictEqual(requests.length,1);l.sample(row);assert.strictEqual(l.read(now,'1:CAR_PLAY'),null,'new provider requires its own fresh getter');
 requests[0].resolve(row);await flush();assert(l.read(now,'1:CAR_PLAY').visible);
 now=1999;l.tick(now,'1:CAR_PLAY');await flush();assert.strictEqual(requests.length,1);
 now=2000;l.tick(now,'1:CAR_PLAY');await flush();l.sample({rows:[]});requests[1].resolve(row);await flush();assert.strictEqual(l.read(now,'1:CAR_PLAY'),null,'old getter cannot restore lanes cleared by a newer notification');
 l.sample(row);assert(l.read(now,'1:CAR_PLAY'));now=7001;assert.strictEqual(l.read(now,'1:CAR_PLAY'),null,'old lanes expire independently of RPM');
 l.tick(now,'1:CAR_PLAY');await flush();assert.strictEqual(requests.length,3);l.tick(now+1,'1:CAR_PLAY');await flush();assert.strictEqual(requests.length,3,'one request at a time');
 l.context(null);requests[2].resolve(row);await flush();assert.strictEqual(l.read(now,'1:CAR_PLAY'),null,'late response after route end stays hidden');
 now+=2000;l.tick(now,'2:CAR_PLAY');await flush();requests[3].reject(new Error('timeout'));await flush();assert.strictEqual(l.status(now).state,'read_failed');
 now+=2000;l.tick(now,'2:CAR_PLAY');await flush();l.stop();requests[4].resolve(row);await flush();assert.strictEqual(l.read(now,'2:CAR_PLAY'),null,'late response after stop stays hidden');
 console.log('PASS: lane schema/numeric decoding, recommendation fidelity, first-group-only bounds, independent freshness, route/notification races, one bounded getter per 2s and stop');
})().catch(e=>{console.error(e);process.exitCode=1;});
