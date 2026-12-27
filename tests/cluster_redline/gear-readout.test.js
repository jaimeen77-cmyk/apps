'use strict';
// 1.7.27 (the user: "D4 S1 M1" among the auxiliary items; nixie digits on the Readouts only layout): the gear as a readout, and
// the Readouts only layout's values as nixie digits, its names and a hot or cold value as before.
const assert=require('assert');if(!process.argv[2]){console.log('SKIP: gear-readout needs a built stage');process.exit(0);}
const root=require('path').resolve(process.argv[2])+'/source/javascript',R=f=>require(root+'/'+f);
const {settings}=R('policy'),{Canvas}=R('kit/canvas'),D=R('display-config'),A=R('aux-draw'),RL=R('redline-hud'),HUD=R('hud-compose'),NX=R('nixie'),{demand}=R('data-demand'),spec=R('kit/app-spec.json');
const base={};spec.settings.forEach(s=>base[s.key]=s.default);const cfg=o=>settings(Object.assign({},base,o)),aux=(items,mode)=>JSON.stringify({mode:mode||'values',items});
const state=(o,gear,x)=>({renderRpm:true,rpm:2400,gear,mode:'COMFORT',torqueNm:250,now:1e6,config:cfg(o),aux:Object.assign({night:0,boost:1.1,oil:96,coolant:90,outside:18,batteryCharge:84},x)});
// chosen as text and in the gauges' place
assert(D.metricsNow().includes('gear'));assert.deepStrictEqual(D.auxConfig(aux(['gear','oil'])).items,['gear','oil']);assert.deepStrictEqual(D.auxConfig(aux(['gear'],'gauges')).items,['gear']);
// what it says: the layouts' own gear, nothing else
for(const [g,t] of [['D4','D4'],['S1','S1'],['M1','M1'],['D10','D10'],['P','P'],['R','R'],['N','N'],['D','D'],['--','--'],[undefined,'--'],[null,'--'],['D0','--'],['X4','--']])for(const mode of ['values','gauges']){
 assert.strictEqual(A.metric(state({},g),'gear').text,t);const r=RL.readouts(state({hudDesign:'rl-aux',hudAuxConfig:aux(['gear'],mode)},g),'hud');assert.strictEqual(r[0].value,t);assert.strictEqual(r[0].frac,null);}
// every layout of both displays draws it; the upright gauges leave it out, as the clock
for(const d of ['hud','cluster'])for(const st of ['own'].concat(RL.stylesFor(d).map(x=>'rl-'+x)))for(const mode of ['values','gauges']){const s=state({[d+'Design']:st,[d+'AuxConfig']:aux(['gear','oil'],mode)},'M3');(d==='hud'?HUD:R('draw')).draw(s);
 if(st!=='own'&&mode==='gauges'&&RL.VERTICAL_GAUGES.includes(st.slice(3)))assert(!RL.readouts(s,d).some(x=>x.id==='gear'),st);}
// drawn again with the gear, on the default design too, where its own gear is hidden
for(const mode of ['values','gauges']){const o={hudDesign:'own',hudGearHidden:true,hudAuxConfig:aux(['gear','oil'],mode)},px=g=>Buffer.from(HUD.draw(state(o,g)).d);assert(!px('D4').equals(px('D5')),mode);assert.notStrictEqual(JSON.stringify(A.look(state(o,'D4'),'gear',mode==='gauges')),JSON.stringify(A.look(state(o,'S4'),'gear',mode==='gauges')));}
{const K=R('render-state');K.auxHold(0);for(const design of ['own','rl-aux']){const k=g=>K.key(state({hudDesign:design,hudGearHidden:true,hudAuxConfig:aux(['gear','oil'])},g),'hud');assert.notStrictEqual(k('D4'),k('D5'),design);assert.strictEqual(k('D4'),k('D4'));}K.auxHold(250);}
// the gear is asked of the car for the readout alone
{const o={hudDesign:'rl-aux',hudGearHidden:true,clusterGearHidden:true,allHudOutput:'redline'},on=x=>demand(cfg(Object.assign({},o,x)),'COMFORT').gear;assert.strictEqual(on({hudAuxConfig:aux(['oil'])}),false);assert.strictEqual(on({hudAuxConfig:aux(['gear'])}),true);}
// the picker: offered for text, dimmed for upright gauges
{const {SettingsPage}=R('settings-ui'),v=Object.assign({},base),p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}});p.open='auxSelect';p.draft={mode:'values',items:[]};assert(!p.auxBlocked('gear',cfg({hudDesign:'rl-hexagon'})));assert(p.auxBlocked('clock',cfg({})));
 p.draft={mode:'gauges',items:[]};assert(!p.auxBlocked('gear',cfg({hudDesign:'rl-aux'})));}
// nixie digits on Readouts only: every kind of value
for(const t of ['1.10','-0.35','96°','-5°','84%','100%','250','1:23','--:--','--','14.2','D4','S','M10'])assert(NX.mine(t,72,'#f4f7fb','readA',true),t);
for(const t of ['오일','G','BOOST','96 °C',''])assert(!NX.mine(t,72,'#f4f7fb','readA',true),t);
assert(!NX.mine('96°',72,'#ff5a3a','readA',true)&&!NX.mine('45°',72,'#5ab0ff','readA',true),'hot and cold stay');assert(!NX.mine('96°',72,'#f4f7fb','readA')&&!NX.mine('96°',72,'#f4f7fb'),'other layouts: as before');
for(const ch of '.%°')for(const [w,h] of [[8,16],[20,40],[45,110]]){const g=NX.glyph(ch,w,h,0).cv;let n=0;for(let i=3;i<g.d.length;i+=4)if(g.d[i]>200)n++;assert(n>=2,ch+' '+w);}
const AUX={hudDesign:'rl-aux',hudAuxConfig:aux(['gear','boost','outside','batteryCharge'])},shot=(on,x,gear)=>HUD.draw(state(Object.assign({hudRlNixieHidden:!on},AUX,x&&x.o),gear||'S1',x&&x.aux));
assert(!Buffer.from(shot(true).d).equals(Buffer.from(shot(false).d)));
// a hot and a cold value alone: not a pixel changes
{const o={o:{hudAuxConfig:aux(['oil','coolant'])},aux:{oil:134,coolant:45}};assert(Buffer.from(shot(true,o).d).equals(Buffer.from(shot(false,o).d)));}
// the names keep their colour: a value not in white leaves no orange
{const orange=c=>{let n=0;for(let i=0;i<c.d.length;i+=4)if(c.d[i+3]>150&&c.d[i]>c.d[i+2]+60)n++;return n;};assert(orange(shot(true))>50);assert.strictEqual(orange(shot(false)),0);}
console.log('gear readout ok');
