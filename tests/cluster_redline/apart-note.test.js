'use strict';
// 1.7.35 (the user): where the HUD's features are set, a note that BC mode and the drive modes set apart are set separately; it
// lies on no other text and no button, in Korean and in English.
const assert=require('assert'),path=require('path'),fs=require('fs'),js=path.join(path.resolve(process.argv[2]),'source/javascript'),R=f=>require(path.join(js,f));
const {SettingsPage}=R('settings-ui'),{Canvas}=R('kit/canvas'),S=R('strings');
const schema=JSON.parse(fs.readFileSync(path.join(js,'kit/app-spec.json'),'utf8')).settings,EN='BC mode and modes set apart: set them in HUD display setting',KO=S.tr(EN);
assert(/^BC 모드.*따로 설정해야 합니다$/.test(KO),KO);
const v={};schema.forEach(s=>{v[s.key]=s.default;});v.engineProfile='diesel';
const p=new SettingsPage({schema,get:k=>v[k],set:(k,x)=>{v[k]=x;},setMany:c=>Object.assign(v,c),onChange(){}},()=>{},'t');
function look(f,text){p.open=null;p.sub=null;f();const cv=new Canvas(1600,520),T=[],t=cv.text;
 cv.text=function(s,x,y,z,c,o){s=String(s);if(s===KO&&text)s=text;const w=this.textWidth(s,z,o||{}),a=o&&o.align,x0=a==='right'?x-w:a==='center'?x-w/2:x;T.push({s,x0,x1:x0+w,y,z});return t.call(this,s,x,y,z,c,o);};
 p.draw(cv,'',{});const n=T.find(q=>q.s===(text||KO));if(!n)return null;
 const hits=T.filter(q=>q!==n&&q.s.trim()&&q.x1>n.x0-10&&q.x0<n.x1+10&&q.y>n.y-n.z&&q.y-q.z<n.y).map(q=>q.s).concat(cv.targets.filter(q=>q.x<n.x1&&q.x+q.w>n.x0&&q.y<n.y+3&&q.y+q.h>n.y-n.z*0.8).map(q=>q.label));
 assert(n.x0>=80&&n.x1<=1540,'inside');return hits;}
const open=o=>()=>{p.selectTab(3);p.open=o;},sub=s=>()=>{p.selectTab(0);p.sub=s;};
const at={list:()=>p.selectTab(3),lamps:sub('hudLamps'),alerts:sub('hudAlerts')};
['light','weather','warm','tpms','ice','rest','battery','dpf','msg','music','pdc','carAlerts','laneLines','laneMore','headway','headwayCar','turn','door','navMode','navDest','navColor','hudCutin','hudVru'].forEach(o=>{at[o]=open(o);});
Object.keys(at).forEach(k=>[null,EN].forEach(t=>assert.deepStrictEqual(look(at[k],t),[],k+(t?' en':' ko'))));
// not where it does not apply
assert.strictEqual(look(()=>p.selectTab(0)),null);assert.strictEqual(look(()=>p.selectTab(1)),null);assert.strictEqual(look(sub('cgCar')),null);
console.log('apart-note ok');
