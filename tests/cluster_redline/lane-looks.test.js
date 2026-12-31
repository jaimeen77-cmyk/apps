'use strict';
// 1.6.63 (the user's mock-ups): the lane picture's looks: Basic (as before), Basic+ (the bend, a frame round the car
// ahead, the road up to a near one, turn arrows) and 8-bit (the same in large dots), the hidden opposite lane, the cards.
// Usage: node lane-looks.test.js <built cluster_redline stage>
const assert=require('assert'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const R=(f)=>require(root+'/'+f),LL=R('lane-lines'),{settings}=R('policy'),same=(a,b)=>Buffer.from(a.d).equals(Buffer.from(b.d));
assert.deepStrictEqual([undefined,'plus','8bit','x'].map(v=>settings({hudLaneLook:v}).hudLaneLook),['basic','plus','8bit','basic']);
const line={type:'dashed',color:'white'},base={wide:true,left:line,right:line,levels:{left:'ok',right:'ok'},surface:'dark',cars:'grey'},pic=(o,w,h)=>{const v=Object.assign({},base,o);return LL.draw(v,w||(v.wide?200:112),h||84);};
const count=(im,f,x0,x1,y0,y1)=>{let n=0;for(let y=y0||0;y<(y1||im.h);y++)for(let x=x0||0;x<(x1||im.w);x++){const i=(y*im.w+x)*4;if(im.d[i+3]>150&&f(im.d[i],im.d[i+1],im.d[i+2]))n++;}return n;},red=(r,g,b)=>r>150&&g<90&&b<90,amber=(r,g,b)=>r>220&&g>130&&g<200&&b<90,lit=()=>true;
const lead=(level,o)=>({lead:Object.assign({gap:15,level,type:3,closing:-12},o)});
// Basic: nothing new, whatever the bend and the level
assert(same(pic(Object.assign({bend:-32},lead('red'))),pic(lead('red'))));
['plus','8bit'].forEach(look=>{const p=(o)=>pic(Object.assign({look},o));
 // the road goes the bend's way at the top
 const l=p({bend:-32}),r=p({bend:32});assert(count(l,lit,0,85,8,20)>count(r,lit,0,85,8,20)+40,look+': left');assert(count(r,lit,115,200,8,20)>count(l,lit,115,200,8,20)+40,look+': right');
 // a red lead: the road up to it red; a safe one not
 assert(count(p(lead('red',{closing:0})),red,70,130,36,60)>count(p(lead('ok',{closing:0})),red,70,130,36,60)+100,look+': the floor');
 // the numbers leave the right corner on a right bend
 const nr=p(Object.assign({bend:32},lead('red'))),nl=p(lead('red'));const kerb=(o,...a)=>count(p(o),red,...a);assert(count(nr,red,0,50,0,30)>30&&count(nr,red,150,200,0,30)-kerb({bend:32},150,200,0,30)<5&&count(nl,red,140,200,0,30)>30,look+': the numbers');   // (the 8-bit kerb has red blocks)
 // three arrows on the signal's side, both with the hazards
 const a=(ind)=>{const im=p({turn:{indicator:ind,lit:true}});return [count(im,amber,0,78),count(im,amber,122,200)];},L=a('left'),B=a('both');assert(L[0]>40&&L[1]===0&&B[0]>40&&B[1]>40,look+': '+L+' / '+B);
 // moving off: green, no floor
 const g=p(lead('red',{gap:6,go:true}));assert(count(g,(x,y,z)=>y>200&&x<120&&z<160)>40&&count(g,red,70,130,36,50)<40,look+': moving off');});
// the opposite carriageway not drawn, in every look; our lane stays where it was
['basic','plus','8bit'].forEach(look=>{const f=pic({look}),c=pic({look,cut:{left:true,right:false}});assert(count(f,lit,0,55)>300&&count(c,lit,0,55)<20,look+': the left lane gone '+count(c,lit,0,55));
 assert.strictEqual(count(c,lit,110,200),count(f,lit,110,200),look+': the rest as it was');assert(count(pic({look,cut:{left:true},blind:{left:2,right:0}}),red,0,70)>40,look+': a car the mirror warns of is still drawn');});
// 8-bit: whole dots at 2 px, any size drawn; a yellow line, a warned half, an alert's car
{const im=pic(Object.assign({look:'8bit'},lead('red')));for(let y=0;y<84;y+=2)for(let x=0;x<200;x+=2){const at=(a,b)=>Array.from(im.d.slice((b*200+a)*4,(b*200+a)*4+4)).join();assert(at(x,y)===at(x+1,y)&&at(x,y)===at(x+1,y+1),'a dot at '+x+','+y);}
 [[150,70],[333,140],[112,84]].forEach(([w,h])=>{const q=LL.draw(Object.assign({},base,{look:'8bit',wide:w!==112}),w,h);assert.deepStrictEqual([q.w,q.h],[w,h]);});
 const y=(c)=>count(pic({look:'8bit',left:{type:'solid',color:c}}),(r,g,b)=>r>240&&g>190&&g<220&&b<80);assert(y('yellow')>60&&!y('white'));
 assert(count(pic({look:'8bit',levels:{left:'ok',right:'over'}}),red,102,150,30,84)>count(pic({look:'8bit'}),red,102,150,30,84)+80);
 [0,1,2,3,4].forEach(type=>assert(count(pic({look:'8bit',alert:{type,x:12,y:3,level:'red',dir:-1,label:'Pedestrian'}}),red,20,100)>60,'type '+type));}
// (1.6.64) a person, a cyclist and a motorbike are three figures, near and far; the lead's frame goes round them
[14,34].forEach(gap=>{const f=[0,1,2].map(type=>pic({look:'8bit',lead:{gap,level:'ok',type}}));assert(!same(f[0],f[1])&&!same(f[1],f[2])&&!same(f[0],f[2]),'at '+gap+' m');
 const none=count(pic({look:'8bit'}),red,90,110,10,48),lamp=(im)=>Math.max(0,count(im,red,90,110,10,48)-none);assert(lamp(f[2])>0&&lamp(f[0])===0&&lamp(f[1])===0,'only the motorbike has a rear lamp');});
// drawn again only when what shows changes; the bend waits as the places do, a lane that goes does not
{let up=0;const O=new LL.LaneOverlay({image:()=>1,pixels(){up++;},set(){},drop(){}}),cfg=(k)=>settings({hudLaneLines:'on',hudLaneSides:'on',hudLaneLook:k}),v=(o)=>Object.assign({},base,{others:[],blind:{left:0,right:0},bend:0},o);
 O.tick(v(),cfg('basic'),false,null,0);O.tick(v({bend:-20}),cfg('basic'),false,null,2000);assert.strictEqual(up,1,'Basic: no bend');O.tick(v(),cfg('8bit'),false,null,2010);assert.strictEqual(up,2);
 O.tick(v({bend:-20}),cfg('8bit'),false,null,2100);assert.strictEqual(up,2,'waits');O.tick(v({bend:-20}),cfg('8bit'),false,null,2600);assert.strictEqual(up,3);O.tick(v({bend:-20,cut:{left:true,right:false}}),cfg('8bit'),false,null,2700);assert.strictEqual(up,4,'at once');}
// (1.6.90) the turn arrows off: only they go, the rear lamp still flashes; on unless switched off; drawn at once
assert.deepStrictEqual([undefined,'off','on','x'].map(v=>settings({hudLaneArrows:v}).hudLaneArrows),['on','off','on','on']);
['plus','8bit'].forEach(look=>['left','right','both'].forEach(ind=>{const p=(o)=>pic(Object.assign({look,wide:true},lead('ok'),o)),turn={indicator:ind,lit:true},on=p({turn}),off=p({turn,arrows:false}),none=p({});
 const far=(im)=>count(im,amber,0,78)+count(im,amber,122,200);assert(far(on)>40&&far(off)===0,look+' '+ind+': '+far(on)+' / '+far(off));
 assert(count(off,amber,78,122)>count(none,amber,78,122),look+' '+ind+': the lamp stays');assert(same(p({arrows:false}),none),look+': nothing else changes');}));
{const t={indicator:'left',lit:true};assert(same(pic({look:'basic',turn:t}),pic({look:'basic',turn:t,arrows:false})),'Basic has none');}
{let up=0,last=null;const O=new LL.LaneOverlay({image:()=>1,pixels(r,n,b){up++;last=Buffer.from(b);},set(){},drop(){}}),cfg=(a)=>settings({hudLaneLines:'on',hudLaneSides:'on',hudLaneLook:'plus',hudLaneArrows:a}),v=Object.assign({},base,{others:[],blind:{left:0,right:0},bend:0}),t={indicator:'left',lit:true};
 O.tick(v,cfg('on'),false,t,0);const a=last;O.tick(v,cfg('off'),false,t,100);assert.strictEqual(up,2,'at once');assert(!a.equals(last));}
{const {SettingsPage,favKeys}=R('settings-ui'),{Canvas}=R('kit/canvas'),spec=R('kit/app-spec.json'),v={};spec.settings.forEach(s=>{v[s.key]=s.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');page.open='laneMore';
 const tap=(id)=>{const t=page.draw(new Canvas(1600,520),'',{}).targets.find(x=>x.id===id);assert(t,id);t.act();};
 tap('lanearrows-off');assert.strictEqual(v.hudLaneArrows,'off');assert.strictEqual(page.config().hudLaneArrows,'off');tap('lanearrows-on');assert.strictEqual(v.hudLaneArrows,'on');assert(favKeys([]).includes('hudLaneArrows'));}
// (1.6.97, a user: Off did nothing) the background app reads only the settings with a default: every one normalised has it,
// and Off read that way draws no arrows
{const {DEFAULTS}=R('policy'),fs=require('fs'),src=['display-config','policy'].map(f=>fs.readFileSync(root+'/'+f+'.js','utf8')).join('\n'),OLD=['autoSport'];   // OLD: read from an old setup only
 assert(fs.readFileSync(root+'/worker.js','utf8').includes('const SETTING_KEYS = Object.keys(DEFAULTS)'));
 const keys=Array.from(new Set((src.match(/\braw\.[A-Za-z]\w*/g)||[]).map(k=>k.slice(4))));assert(keys.length>100);
 assert.deepStrictEqual(keys.filter(k=>!(k in DEFAULTS)&&!OLD.includes(k)),[],'without a default the HUD never hears of them');
 ['plus','8bit'].forEach(look=>{const kept={hudLaneLines:'on',hudLaneSides:'on',hudLaneLook:look},drawn=(a)=>{const stored=Object.assign({},kept,a),raw={};Object.keys(DEFAULTS).forEach(k=>{raw[k]=stored[k];});let im=null;
   const O=new LL.LaneOverlay({image:(o)=>{im={w:o.iw,h:o.ih};return 1;},pixels(r,n,b){im.d=Buffer.from(b);},set(){},drop(){}});O.tick(Object.assign({},base,{others:[],blind:{left:0,right:0},bend:0}),settings(raw),false,{indicator:'left',lit:true},0);return count(im,amber,0,78);};
  assert(drawn({})>40&&drawn({hudLaneArrows:'off'})===0,look+': '+drawn({})+' / '+drawn({hudLaneArrows:'off'}));});}
// (1.6.102, the user) the closing speed off: the picture is the one of a car ahead without it, in every look, its distance
// and colour stay; no redraw when only the speed changes; on unless switched off; the switch, also from a stored setup
assert.deepStrictEqual([undefined,'off','on','x'].map(v=>settings({hudLaneClosing:v}).hudLaneClosing),['on','off','on','on']);
{const {DEFAULTS}=R('policy');assert.strictEqual(DEFAULTS.hudLaneClosing,'on');
 ['basic','plus','8bit'].forEach(look=>{const run=(a,ld)=>{let up=0,last=null;const O=new LL.LaneOverlay({image:()=>1,pixels(r,n,b){up++;last=Buffer.from(b);},set(){},drop(){}}),c=settings(Object.assign({hudLaneLines:'on',hudLaneSides:'on',hudLaneLook:look},a));
   ld.forEach((l,i)=>O.tick(Object.assign({},base,{others:[],blind:{left:0,right:0},bend:0,lead:l}),c,false,null,i*2000));return {up,last};},L=(closing,gap)=>({gap:gap||15,level:'red',type:3,closing});
  const on=run({},[L(-12)]).last,off=run({hudLaneClosing:'off'},[L(-12)]).last;assert(!on.equals(off),look);assert(off.equals(run({},[L(null)]).last),look+': only the speed goes');
  assert(!off.equals(run({hudLaneClosing:'off'},[L(-12,25)]).last),look+': the distance stays');
  assert.strictEqual(run({hudLaneClosing:'off'},[L(-12),L(-20)]).up,1,look);assert.strictEqual(run({},[L(-12),L(-20)]).up,2,look);});
 const {SettingsPage,favKeys}=R('settings-ui'),{Canvas}=R('kit/canvas'),spec=R('kit/app-spec.json'),v={};spec.settings.forEach(s=>{v[s.key]=s.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');page.open='laneMore';
 const tap=(id)=>{const t=page.draw(new Canvas(1600,520),'',{}).targets.find(x=>x.id===id);assert(t,id);t.act();};
 tap('laneclosing-off');assert.strictEqual(v.hudLaneClosing,'off');assert.strictEqual(page.config().hudLaneClosing,'off');tap('laneclosing-on');assert.strictEqual(v.hudLaneClosing,'on');assert(favKeys([]).includes('hudLaneClosing'));}
// the cards: one press; Off keeps the look for the next time; kept in a favourite
{const {SettingsPage,favKeys}=R('settings-ui'),{Canvas}=R('kit/canvas'),spec=R('kit/app-spec.json'),v={};spec.settings.forEach(s=>{v[s.key]=s.default;});
 const page=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');page.selectTab(0);page.sub='hudLamps';const i=page.keys().indexOf('hudLaneLines');page.activate(i);
 const tap=(id)=>{const c=page.draw(new Canvas(1600,520),'',{}),t=c.targets.find(x=>x.id===id);assert(t,id);t.act();};
 tap('lanes-8bit');assert.deepStrictEqual([v.hudLaneLines,v.hudLaneLook],['on','8bit']);tap('lanes-off');assert.deepStrictEqual([v.hudLaneLines,v.hudLaneLook],['off','8bit']);tap('lanes-plus');assert.strictEqual(v.hudLaneLook,'plus');tap('lanes-basic');assert.strictEqual(v.hudLaneLook,'basic');
 page.back();assert.strictEqual(page.value(page.itemOf('hudLaneLines'),page.config()),R('strings').tr('Basic'));assert(favKeys([]).includes('hudLaneLook'));}
// (1.6.68, the user's photo) the car's canvas is a recorder, without drawImage: the cards' and the badges' pictures there too
{const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),{Recorder,play}=R('kit/record'),spec=R('kit/app-spec.json'),v={};spec.settings.forEach(s=>{v[s.key]=s.default;});
 const show=(open)=>{const p=new SettingsPage({schema:spec.settings,get:k=>v[k],set:(k,x)=>{v[k]=x;}},null,'t');p.open=open;const r=new Recorder(1600,520);assert.strictEqual(typeof r.drawImage,'undefined');p.draw(r,'',{});assert(!r.images||!r.images.size,'no pixel images: the Store renderer drops them');const c=new Canvas(1600,520);play(r.words(),c);return c;};
 let c=show('laneLines');if(process.env.SHOT)require('fs').writeFileSync(process.env.SHOT,c.png());
 [1,2,3].forEach(i=>{const x=84+i*367+25;assert(count(c,lit,x,x+300,169,295)>200&&count(c,red,x,x+300,169,295)>60,'card '+i+': '+count(c,lit,x,x+300,169,295)+' / '+count(c,red,x,x+300,169,295));});
 c=show('carAlerts');assert(count(c,(r,g,b)=>r+g+b>300,105,335,306,388)>150,'the badge, drawn from words');}
console.log('PASS: the lane picture\'s looks (Basic as before, Basic+, 8-bit), the opposite lane not drawn, the picture cards');
