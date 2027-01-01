'use strict';
// 1.7.98 (a cafe report: iPhone, Naver Map, the turn came on the HUD only once the design was on No layout): the guidance shows
// without the HUD face when the face cannot be drawn: no engine rpm, or no memory at the renderer for the picture with both.
const assert=require('assert'),path=require('path'),{EventEmitter}=require('events');
const stage=process.argv[2];if(!stage){console.log('guidance alone: needs a build');process.exit(0);}
const js=path.join(stage,'source/javascript'),{Controller}=require(js+'/controller'),{Outputs}=require(js+'/outputs'),HUD=require(js+'/hud-compose'),{settings}=require(js+'/policy');
const FULL="the service's pixel memory is full";
// a renderer with so many bytes for this app (a picture counts twice its size); a refusal comes after the frame
class Client extends EventEmitter{constructor(room){super();this.room=room;this.ready=true;this.targets='map:1088x480,hud:800x480';this.next=0;this.live=new Map();this.no=[];this.made=0;}
 image(o){const ref=++this.next,n=o.iw*o.ih*8;this.made++;let used=0;this.live.forEach(l=>{used+=l.iw*l.ih*8;});if(used+n>this.room)this.no.push(ref);else this.live.set(ref,o);return ref;}
 pixels(){}set(){}drop(ref){this.live.delete(ref);}close(){}answer(){const q=this.no;this.no=[];q.forEach(r=>this.emit('refused','layer',r,FULL));}}
const nav={visible:true,maneuverVisible:true,kind:'intersection',maneuver:'LEFT',distanceText:'120 m',description:'Road',provider:'CAR_PLAY'};
const MB=1048576;
{// no memory
 const make=(room,design)=>{const client=new Client(room),c=new Controller(client,HUD,HUD);let at=1000;const t={client,c,last:null,cfg:null,
  set(d){t.cfg=Object.assign(settings({appEnabled:true,hudNavigationEnabled:true,navDisplayMode:'all',hudDesign:d}),{displayTarget:'hud',displayMode:'all'});},
  run(s,n){let up=0;for(let i=0;i<s*2;i++){at+=500;c.renderRpm=c.requiresRpm=t.cfg.hudDesign!=='rl-none';c.policy.modeSample(4,at);c.policy.rpmSample(900+i%5*60,at);c.navigation=n;t.last=c.tick(at,t.cfg);client.answer();if(c.ref&&client.live.has(c.ref))up++;}return up/(s*2);}};t.set(design);return t;};
 ['own','rl-standard','rl-hexagon'].forEach(d=>{
  let t=make(3.2*MB,d);assert.strictEqual(t.run(20,nav),1);assert(t.last.renderRpm&&!t.last.faceOff,d+': room for all, as before');
  t=make(1.6*MB,d);t.run(20,nav);assert(t.last.renderRpm&&t.last.requested,d+': small, the face too');
  t=make(0.6*MB,d);t.run(20,nav);assert(t.last.requested&&!t.last.renderRpm&&t.last.faceOff==='memory',d+': the guidance alone');const made=t.client.made;
  assert.strictEqual(t.run(120,nav),1,d+': it stays');assert.strictEqual(t.client.made,made,d+': the same picture, nothing asked again and again');
  t.run(40,null);assert.strictEqual(t.last.faceOff,null);assert(t.client.made-made<10,d+': the face asked for now and then');assert(t.run(3,nav)>0.8,d+': the next turn at once');
  t.client.room=3.2*MB;t.run(40,null);assert(t.last.requested&&t.last.renderRpm,d+': the face back once there is room');t.run(5,nav);assert(t.last.renderRpm&&!t.client.no.length,d);
 });
 const t=make(0.6*MB,'own');t.run(20,nav);t.set('rl-none');t.run(20,nav);assert(t.last.requested&&!t.last.faceOff,'No layout after it');
 t.client.emit('ready');assert.strictEqual(t.c.lean,'','a new renderer: all again');}
{// no rpm
 const client=new Client(64*MB),o=new Outputs(client,HUD,HUD);o.hudPainter=HUD;let at=1000,last;
 const raw={appEnabled:true,allHudOutput:'redline',sportHudOutput:'redline',hudNavigationEnabled:true,navDisplayMode:'all',hudDesign:'rl-standard',engineProfile:'petrol'};
 const tick=(rpm,n,s)=>{for(let i=0;i<(s||1)*2;i++){at+=500;o.policy.modeSample(4,at);if(rpm!==undefined)o.policy.rpmSample(rpm,at);o.navigation=n;last=o.tick(at,raw).outputs.hud;client.answer();}return last;};
 tick(undefined,null,3);assert(!last.requested,'no rpm, no turn: nothing, as before');assert.strictEqual(last.reason,'rpm_unknown');
 tick(undefined,nav,3);assert(last.requested&&!last.renderRpm&&last.faceOff==='rpm_unknown','no rpm: the turn alone');
 tick(0,nav,3);assert(last.requested&&last.faceOff==='engine_stopped','the engine not started yet');
 tick(900,nav);assert(!last.renderRpm,'not at the first rpm');tick(900,nav,3);assert(last.requested&&last.renderRpm&&!last.faceOff,'the face with it');
 tick(0,nav,5);assert(last.renderRpm,'auto start/stop: the face stays, as before');
 tick(null,nav,3);assert(last.requested&&!last.renderRpm,'the rpm lost: the turn stays');tick(null,null,3);assert(!last.requested);}
{// not shown, why: in words (a cafe photo: mode_unknown)
 const client=new Client(64*MB),o=new Outputs(client,HUD,HUD),{SettingsPage:P}=require(js+'/settings-ui');o.hudPainter=HUD;let at=1000;
 const raw={appEnabled:true,allHudOutput:'redline',sportHudOutput:'redline',hudNavigationEnabled:true,navDisplayMode:'all',hudDesign:'rl-standard',engineProfile:'petrol'};
 const say=(mode,rpm)=>{let s;for(let i=0;i<4;i++){at+=500;o.policy.modeSample(mode,at);o.policy.rpmSample(rpm,at);o.navigation=nav;s=o.tick(at,raw).outputs.hud;}return P.prototype.hudStatus.call({liveState:{outputs:{hud:JSON.parse(JSON.stringify(s))}}});};
 const off=say(null,null),run=say(undefined,900),odd=say(99,900);
 assert(/시동을 걸어|start the engine/.test(off)&&/\(mode_unknown\)$/.test(off),off);assert(/엔진은 도는데|the engine runs/.test(run),run);assert(/99 \(mode_unknown\)$/.test(odd),odd);
 assert(!/mode_unknown/.test(say(4,900)),'a mode again');}
{// the engine runs, no drive mode the app knows (none sent, or value 99): the layout and the turn all the same, as Comfort
 [undefined,null,0,99,'INITIALISING'].forEach(mode=>['rl-standard','rl-none'].forEach(design=>{
  const client=new Client(64*MB),o=new Outputs(client,HUD,HUD);o.hudPainter=HUD;let at=1000,s;
  const raw={appEnabled:true,allHudOutput:'redline',sportHudOutput:'redline',hudNavigationEnabled:true,navDisplayMode:'all',hudDesign:design,engineProfile:'petrol'};
  const tick=(m,rpm,n,sec)=>{for(let i=0;i<sec*2;i++){at+=500;o.policy.modeSample(m,at);o.policy.rpmSample(rpm,at);o.navigation=n;s=o.tick(at,raw).outputs.hud;}return s;};
  const on=String(mode)+' '+design;
  tick(mode,null,nav,20);assert(!s.requested,on+': no sign of the engine, nothing');tick(mode,0,nav,20);assert(!s.requested,on+': the engine not started, nothing');
  tick(mode,900,nav,3);assert(!s.requested,on+': the mode waited for');tick(mode,900,nav,6);assert(s.requested&&s.modeGuess&&s.mode==='COMFORT',on+': shown');assert.strictEqual(s.renderRpm,design!=='rl-none',on);
  for(let i=0;i<30;i++){tick(mode,900,nav,1);assert(s.requested,on+': it stays');}tick(mode,0,nav,5);assert(s.requested,on+': auto start/stop');
  tick(1,900,nav,1);assert(s.mode==='SPORT'&&!s.modeGuess,on+': the car\'s mode as soon as it comes');
  tick(mode,null,nav,10);assert(!s.requested,on+': the car off, nothing');}));}
{// the engine speed is asked for while the mode is not known, whatever the layout
 const demand=require(js+'/data-demand').demand,c=settings({appEnabled:true,hudDesign:'rl-none',hudNavigationEnabled:true,navDisplayMode:'all',hudTurnBlindSpot:'off',hudLaneLines:'off',hudDpf:'off',clusterModeSetup:JSON.stringify({sport:{out:'stock'},comfort:{out:'stock'},eco:{out:'stock'},other:{out:'stock'}})}),q=(m,x)=>demand(c,m,false,x).rpm;
 assert(!q(null)&&q(null,true)&&q('COMFORT',true),'asked once it is missing for a while');}
console.log('PASS: the guidance shows when the HUD face cannot');
