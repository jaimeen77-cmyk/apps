'use strict';
// 1.6.116 (the user, from mock-ups: "the phone's battery in the auxiliary info", "more like a phone"): the phone's battery as a readout
const assert=require('assert'),root=process.argv[2]+'/source/javascript',R=f=>require(root+'/'+f);
const {settings}=R('policy'),{Canvas}=R('kit/canvas'),D=R('display-config'),A=R('aux-draw'),{Link}=R('phone-link'),K=R('render-state'),spec=R('kit/app-spec.json');
const base={};spec.settings.forEach(s=>base[s.key]=s.default);const cfg=o=>settings(Object.assign({},base,o));
const aux=(mode)=>JSON.stringify({mode,items:['oil','phoneCharge']});
assert(D.METRICS.includes('phoneCharge'));assert.deepStrictEqual(D.auxConfig(aux('gauges')).items,['oil','phoneCharge']);
// what the phone said, for half an hour
const l=new Link(),t=1e12;assert.strictEqual(l.charge(t),null);l.set({battery:{p:62.4,charging:true}},t);
assert.deepStrictEqual(l.charge(t+29*60000),{p:62,charging:true});assert.strictEqual(l.charge(t+30*60000),null,'not heard for half an hour: not known');
// drawn on the HUD: the level's colour, the lightning, nothing filled without a value
const draw=(d,p,ch,mode)=>{const c=cfg({[d+'AuxConfig']:aux(mode||'gauges')}),s={config:c,rpm:2400,gear:'D4',mode:'COMFORT',torqueNm:250,aux:{oil:96,phoneCharge:p,phoneCharging:ch}};
 const v=d==='hud'?R('hud-draw').draw(s):R('draw').draw(s),k=new Canvas(v.width||v.w,v.height||v.h);k.clear('#000000');k.blit(v,0,0);return k;};
const near=(k,c)=>{let n=0;for(let i=0;i<k.d.length;i+=4)if(Math.abs(k.d[i]-c[0])<12&&Math.abs(k.d[i+1]-c[1])<12&&Math.abs(k.d[i+2]-c[2])<12)n++;return n;},GREEN=[0x19,0xee,0x67],YEL=[0xff,0xd5,0x22];
for(const d of ['hud','cluster']){
 const none=draw(d,null,false),g=n=>near(draw(d,n,false),GREEN);assert(g(62)>150,d+' filled '+g(62));assert(g(100)>g(62)&&g(62)>g(35),d+' by the level');
 assert.strictEqual(near(none,GREEN),0,d+' no value: empty');assert.strictEqual(g(30),0);assert(near(draw(d,30,false),YEL)>60,d+' yellow to 30');assert.strictEqual(near(draw(d,15,false),YEL),0,d+' red from 15');
 assert.notStrictEqual(Buffer.compare(Buffer.from(draw(d,62,true).d),Buffer.from(draw(d,62,false).d)),0,d+' lightning while charging');
 [0,1,5,99].forEach(p=>draw(d,p,true));draw(d,62,false,'values');
}
// drawn again only when what it shows changes
const look=(p,ch)=>JSON.stringify(A.look({config:cfg({}),aux:{phoneCharge:p,phoneCharging:ch}},'phoneCharge',true));
assert.strictEqual(look(62,false),look(62,false));assert.notStrictEqual(look(62,false),look(62,true));assert.notStrictEqual(look(62,false),look(61,false));
assert(K.auxiliary);
// every other layout shows its value too, red when low
const RL=R('redline-hud');RL.stylesFor('hud').forEach(st=>{const design="rl-"+st,c=cfg({hudDesign:design,hudAuxConfig:aux('values')}),s={config:c,rpm:2400,gear:'D4',mode:'COMFORT',aux:{oil:96,phoneCharge:12}};
 const r=RL.readouts(s,'hud').find(x=>x.id==='phoneCharge');assert(r&&r.value==='12%'&&r.tone==='hot',design);R('hud-draw').draw(s);});
assert(/neededAux\.has\('phoneCharge'\)&&config\.hudMsg==='on'\?phoneLink\.charge/.test(require('fs').readFileSync(root+'/worker.js','utf8')),'Phone link off: not known');
// the picker: sixteen items, none on another button
{const {SettingsPage}=R('settings-ui'),vals=Object.assign({},base),page=new SettingsPage({schema:spec.settings,get:k=>vals[k],set:(k,v)=>{vals[k]=v;}});page.open='auxSelect';page.draft={mode:'values',items:['phoneCharge']};
 const targets=[],seen=[];page.button=(cv,ts,label,x,y,w,h,fn,on,id)=>seen.push({x,y,w,h,id});page.drawAuxSelect(new Canvas(1600,520),page.config(),targets);
 seen.forEach((a,i)=>seen.slice(i+1).forEach(b=>assert(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y,a.id+' / '+b.id)));assert(seen.length>=17);}
console.log('phone readout ok');
