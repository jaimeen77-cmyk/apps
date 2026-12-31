'use strict';
const assert=require('assert');
const {RouteEvents,decodeReply}=require('../../apps/cluster_redline/route-events');
const {queryParams}=require('../../apps/cluster_redline/route-events-config');
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
function reply(direction,distance) {
    return {GuidanceEventListError:'NO_ERROR',viewContent:[{eventsInView:[{intersection:{direction:direction||'SLIGHT_LEFT',unreliable:false,formattedDistance:{distance:distance||'799',unit:'METER'}}}]}]};
}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
async function main(){
    const known=decodeReply(reply());
    assert.strictEqual(known.state,'maneuver_ready');assert.strictEqual(known.value.maneuver,'SLIGHT_LEFT');assert.strictEqual(known.value.distanceText,'799 m');
    assert.strictEqual(decodeReply({viewContent:reply().viewContent}).value,null,'a missing success status is not a success');
    assert.strictEqual(decodeReply({GuidanceEventListError:'INVALID_VIEW_PARAMS'}).state,'query_rejected');
    assert.strictEqual(decodeReply({GuidanceEventListError:0,viewContent:[]}).value,null);
    assert.strictEqual(decodeReply({GuidanceEventListError:0,viewContent:[{eventsInView:[]}]}).state,'no_route_events');
    const future=reply();future.viewContent[0].eventsInView.unshift({pointOfInterest:{category:'SERVICE_AREA'}});
    assert.strictEqual(decodeReply(future).value,null,'never skip an unreadable current event to show a later turn');
    const unsafe=reply();unsafe.viewContent[0].eventsInView[0].intersection.unreliable=true;assert.strictEqual(decodeReply(unsafe).value,null);
    // (1.7.50) what was not readable, for the guidance screen: no street name
    const noDir=reply();noDir.viewContent[0].eventsInView=[{intersection:{direction:'NONE',unreliable:true,formattedDistance:{distance:'300',unit:'METER'},description:{elements:[{text:'교차로'}]}}}];
    assert.strictEqual(decodeReply(noDir).raw,'intersection NONE 300 METER unreliable');
    const passive=reply();passive.viewContent[0].eventsInView=[{passiveManeuver:{formattedDistance:{distance:'1',unit:'KM'}}}];
    assert.deepStrictEqual([decodeReply(passive).state,decodeReply(passive).raw],['no_route_events','passiveManeuver - 1 KM']);
    assert.strictEqual(decodeReply(reply()).raw,null);
    const badDistance=reply();badDistance.viewContent[0].eventsInView[0].intersection.formattedDistance.unit='NONE';assert.strictEqual(decodeReply(badDistance).value,null);
    // (1.7.51, the user's photo: Naver Map over CarPlay) a phone's turn with its distance left out; one that cannot be read stays out
    const blank=(d,unit)=>{const x=reply(d||'LEFT');x.viewContent[0].eventsInView[0].intersection.formattedDistance={distance:' ',unit:unit||'NONE',rawDistance:500};return x;};
    assert.strictEqual(decodeReply(blank()).value,null,'the car\'s own list as before');
    assert.strictEqual(decodeReply(blank(),true).value.maneuver,'LEFT');assert.strictEqual(decodeReply(blank(),true).value.distanceText,'');
    assert.strictEqual(decodeReply(badDistance,true).value,null);assert.strictEqual(decodeReply(blank('NONE'),true).value,null);assert.strictEqual(decodeReply(blank('LEFT','METER'),true).value,null);
    let now=0;const calls=[],sub={available:true,proxy:{}};
    const reader=new RouteEvents(()=>now,(proxy,method,args,timeout)=>{
        assert.strictEqual(proxy,sub.proxy);assert.strictEqual(method,'queryContent');assert.strictEqual(timeout,1000);
        assert.deepStrictEqual(args,queryParams());const d=deferred();calls.push(d);return d.promise;
    });
    reader.attach(sub);reader.tick(now,null);await flush();assert.strictEqual(calls.length,0);
    reader.tick(now,'route1:ANDROID_AUTO');await flush();assert.strictEqual(calls.length,1);
    now=100;calls[0].resolve(reply());await flush();
    assert.strictEqual(reader.read(now,'route1:ANDROID_AUTO').source,'route_event_list');
    now=999;reader.tick(now,'route1:ANDROID_AUTO');await flush();assert.strictEqual(calls.length,1);
    now=1000;reader.tick(now,'route1:ANDROID_AUTO');await flush();assert.strictEqual(calls.length,2);
    now=1500;reader.tick(now,null);assert.strictEqual(reader.read(now,'route1:ANDROID_AUTO'),null);
    calls[1].resolve(reply('RIGHT','100'));await flush();assert.strictEqual(reader.read(now,null),null);
    now=2000;reader.tick(now,'route2:CAR_PLAY');await flush();assert.strictEqual(calls.length,3);
    sub.available=false;reader.tick(now,'route2:CAR_PLAY');sub.available=true;reader.tick(now,'route2:CAR_PLAY');
    calls[2].resolve(reply());await flush();assert.strictEqual(reader.read(now,'route2:CAR_PLAY'),null,'a pre-reconnect result must not reappear');
    now=3000;reader.tick(now,'route2:CAR_PLAY');await flush();calls[3].resolve(reply('RIGHT','120'));await flush();
    assert.strictEqual(reader.read(now,'route2:CAR_PLAY').distanceText,'120 m');
    now=5001;assert.strictEqual(reader.read(now,'route2:CAR_PLAY'),null,'stale values expire without another successful query');
    reader.tick(now,'route2:CAR_PLAY');await flush();calls[4].reject(new Error('query failed'));await flush();
    assert.strictEqual(reader.status(now).state,'read_failed');assert.strictEqual(reader.read(now,'route2:CAR_PLAY'),null);
    now=6100;reader.tick(now,'route2:CAR_PLAY');await flush();reader.stop();calls[5].resolve(reply());await flush();
    assert.strictEqual(reader.read(now,'route2:CAR_PLAY'),null);assert.strictEqual(reader.status(now).state,'stopped');
    reader.attach(sub);reader.tick(8000,'route3');await flush();assert.strictEqual(calls.length,6);
    {let t=0;const q=[],R=new RouteEvents(()=>t,()=>{const d=deferred();q.push(d);return d.promise;}),K='1:CAR_PLAY',ask=async(at,x)=>{t=at;R.tick(t,K);await flush();q.pop().resolve(x);await flush();};
     R.attach({available:true,proxy:{}});await ask(0,reply('LEFT','300'));await ask(1000,blank());assert.strictEqual(R.read(t,K).distanceText,'300 m','one blank reply keeps the distance');
     await ask(2100,blank());assert.strictEqual(R.read(t,K).distanceText,'','then without it');await ask(3200,blank('RIGHT'));assert.strictEqual(R.read(t,K).maneuver,'RIGHT');}
    console.log('PASS: queried direction/distance, strict first-event selection, bounded queries, TTL, source/route/reconnect races, failures and stop');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
