'use strict';
// 1.7.28 (a cafe report: in R the other parts went and the parking radar did not come, nor in Position / size; the user: "ask again"):
// a HUD picture the renderer refused is asked for again, whole, under its ref; what is under the radar goes only while the radar can
// be shown; Parking radar On clears a leftover Hidden. The real renderer client on a stand-in socket.
const assert=require('assert'),path=require('path'),fs=require('fs');
const stage=process.argv[2];if(!stage){console.log('layer retry: needs a build');process.exit(0);}
const js=path.join(stage,'source/javascript'),{ClusterRender}=require(js+'/cluster_render_client'),{holdable,RETRY_MS,AGAIN_MS,SETTLE_MS}=require(js+'/overlay-hold');
const {PdcOverlay}=require(js+'/pdc-overlay'),{faintClient}=require(js+'/arrange-boxes'),D=require(js+'/display-config'),{SAMPLE}=require(js+'/pdc-draw');
const FULL="the service's pixel memory is full";
function make(){
 const cr=new ClusterRender('t'),sent=[];cr.sock={write(b){for(let o=0;o<b.length;){const n=b.readUInt32LE(o),type=b[o+4];sent.push(type===0x4a?JSON.parse(b.slice(o+5,o+4+n).toString()):{op:'pixels',n});o+=4+n;}return true;}};cr.connected=cr.ready=true;
 const hold=holdable(cr),cfg={};D.normalize({hudPdc:'on'},cfg);const o=new PdcOverlay(faintClient(hold.client));
 const refuse=(op,reason)=>cr._event({ev:'error',op:op||'layer',ref:o.layer.ref,reason:reason||FULL});
 return {cr,sent,hold,cfg,o,refuse,made:()=>sent.filter(m=>m.op==='layer').length};
}
// refused: known at once, asked again after 2, 5, 10 s, then every 30 s, each time the layer (visible) and its whole picture
{const t=make();t.hold.tick(0);assert(t.o.usable(t.cfg));t.o.tick(SAMPLE,t.cfg,false);assert.strictEqual(t.made(),1);
 t.refuse();t.refuse('frame','no such layer');t.refuse('set','no such layer');assert(!t.o.usable(t.cfg),'refused: not usable');assert.strictEqual(t.o.refusal().reason,FULL);
 let now=0;[...RETRY_MS,AGAIN_MS,AGAIN_MS].forEach((ms,i)=>{t.hold.tick(now+ms-1);assert.strictEqual(t.made(),1+i,'not before '+ms);
  t.sent.length=0;t.hold.tick(now+=ms);assert.deepStrictEqual(t.sent.map(m=>m.op),['drop','layer','pixels']);
  assert(t.sent[1].visible===1&&t.sent[1].ref===t.o.layer.ref&&t.sent[2].n>240*264*4,'the whole picture');for(let k=0;k<1+i;k++)t.sent.unshift({op:'layer'});
  assert(!t.o.usable(t.cfg),'not yet known to be taken');t.refuse();t.refuse('frame','no such layer');});
 t.hold.tick(now+=AGAIN_MS);t.hold.tick(now+SETTLE_MS-1);assert(!t.o.usable(t.cfg));t.hold.tick(now+SETTLE_MS);assert(t.o.usable(t.cfg),'taken: usable again');
 const n=t.made();t.hold.tick(now+1e6);assert.strictEqual(t.made(),n,'no more asking');}
// said to be shown: usable at once
{const t=make();t.o.tick(SAMPLE,t.cfg,false);t.refuse();t.hold.tick(2000);t.cr._event({ev:'layer',ref:t.o.layer.ref,state:'shown'});assert(t.o.usable(t.cfg));}
// hidden: not asked for; asked as soon as it is wanted again
{const t=make();t.o.tick(SAMPLE,t.cfg,false);t.refuse();t.o.hide();t.hold.tick(60000);assert.strictEqual(t.made(),1);t.o.tick(SAMPLE,t.cfg,false);t.hold.tick(60050);assert.strictEqual(t.made(),2);}
// a lost layer is made again; a malformed frame, a refusal for good and another app part's refusal are not asked again
{const t=make();t.o.tick(SAMPLE,t.cfg,false);t.refuse('frame','rectangle outside the image');assert(t.o.usable(t.cfg));
 t.cr._event({ev:'error',op:'layer',ref:t.o.layer.ref+7,reason:FULL});assert(t.o.usable(t.cfg));
 t.refuse('set','no such layer');t.hold.tick(2000);assert.strictEqual(t.made(),2);}
{const t=make();t.o.tick(SAMPLE,t.cfg,false);t.refuse('layer','not supported');t.hold.tick(1e6);assert.strictEqual(t.made(),1);assert(!t.o.usable(t.cfg));}
// a new connection makes every layer again: nothing is held against it
{const t=make();t.o.tick(SAMPLE,t.cfg,false);t.refuse();t.cr.emit('ready');assert(t.o.usable(t.cfg));}
// hidden by itself: the others stay
{const t=make();t.cfg.hudPdcHidden=true;assert(!t.o.usable(t.cfg));}
// the worker goes by it, and Parking radar On clears a leftover Hidden
{const w=fs.readFileSync(js+'/worker.js','utf8');assert(/overlayHold\.tick\(at\);\s+if \(overlayHold\.full && overlayHold\.full\(\) && controller\.hud && controller\.hud\.shrink\(\)\) overlayHold\.soon\(\);[^\n]*\n\s+pdcUp = !!pdcView && pdcOverlay\.usable\(config\);/.test(w)&&w.includes('controller.pdcAvoid = pdcUp &&')&&w.includes('roadHit || pdcUp ||'));
 const {SettingsPage}=require(js+'/settings-ui'),set={},store={hudPdc:'on',hudPdcHidden:true},acts={};
 const page=Object.create(SettingsPage.prototype);Object.assign(page,{settings:{get:k=>store[k],set:(k,v)=>{store[k]=v;}},changed(){},setValues:v=>Object.assign(store,v),button:(cv,l,label,x,y,W,H,fn,on,id)=>{acts[id]=fn;},whenTitle(){},underButton(){},backButton(){}});
 page.drawPdc({text(){}},{hudPdc:'on'},[]);acts['pdc-on']();assert.deepStrictEqual(store,{hudPdc:'on',hudPdcHidden:false});acts['pdc-off']();assert.strictEqual(store.hudPdc,'off');}
console.log('layer retry ok');
process.exit(0);
