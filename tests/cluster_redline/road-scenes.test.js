'use strict';
// 1.4.27 (the user: keep the records, even if the car does not): every recorded scene (tools/road-scenes-add.py adds a
// car's road-alerts.log to fixtures/road-scenes) is replayed through the road-alerts rules, each change of them checked
// on all of them. labels.json says what each one was: 'right' (the warning was real: it must still come, for that
// object, within 1 s of the recorded time), 'wrong' (it must not: no warning of that kind in the clip), 'quiet' (saved by
// hand for something else: nothing at all), 'unsure' / 'unknown' (only reported). 'by' says who judged it.
const assert=require('assert'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const {RoadAlerts}=require('../../apps/cluster_redline/road-alerts');
const dir=path.join(__dirname,'fixtures','road-scenes');
const scenes=zlib.gunzipSync(fs.readFileSync(path.join(dir,'scenes.jsonl.gz'))).toString('utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const labels=JSON.parse(fs.readFileSync(path.join(dir,'labels.json'),'utf8'));
const fails=[],rows=[],count={};
for(const c of scenes){
 const r=new RoadAlerts(),hits=[];
 for(const [t,v,o,ln] of c.frames){const h=r.frame(t,v,o.map(x=>({id:x[0],type:x[1],x:x[2],y:x[3]})),ln.map(l=>({y:l[0],angle:l[1]})));if(h)hits.push({t,kind:h.kind,id:h.id});}
 const l=labels[c.key]||{verdict:'unknown'},kind=c.why==='cutin'||c.why==='vru'?c.why:null;count[l.verdict]=(count[l.verdict]||0)+1;
 let ok=true;
 if(l.verdict==='right')ok=hits.some(h=>h.kind===kind&&h.id===c.id&&Math.abs(h.t)<=1000);
 else if(l.verdict==='wrong')ok=!hits.some(h=>h.kind===kind);
 else if(l.verdict==='quiet')ok=hits.length===0;
 rows.push((ok?'  ':'X ')+c.key.padEnd(28)+(c.why||'').padEnd(6)+l.verdict.padEnd(8)+(hits.map(h=>h.kind+'#'+h.id+'@'+(h.t/1000).toFixed(1)+'s').join(' ')||'-'));
 if(!ok)fails.push(c.key+' ('+l.verdict+'): '+(hits.map(h=>h.kind+'#'+h.id+'@'+h.t).join(' ')||'no warning')+(l.note?' · '+l.note:''));
}
if(process.env.SCENES_VERBOSE||fails.length)console.log(rows.join('\n'));
assert(scenes.length>=18,'the scenes are there: '+scenes.length);
assert.deepStrictEqual(fails,[],'recorded scenes against their labels');
console.log('PASS: '+scenes.length+' recorded scenes replayed against their labels ('+Object.keys(count).map(k=>count[k]+' '+k).join(', ')+')');
