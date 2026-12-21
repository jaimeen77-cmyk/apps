'use strict';
// 1.5.45 / helper 0.13.17 (the user: a BMW-like economy gauge, its live km/L and the trip average Ø; the car sends no km/L
// in the fields read so far): the cluster's trip average (KombiIF statusBordcomputerAverage) and the injected fuel (CDS2
// statusInjectionVolume) read as the app and as root. Each app folder's description holds only the fields that app asked
// for (on the user's car the first KombiIF one had statusRangeTankStatus only), so the helper takes each field's numbers
// from the first folder that describes that field.
// Usage: node economy-sources.test.js <built cluster_redline stage>
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path'),root=path.join(path.resolve(process.argv[2]),'source/javascript');
const repo=path.join(__dirname,'../..'),PR=require(path.join(repo,'native/redline-lead/probe')),EC=require(root+'/economy-check');
// a car's folders: oap_1 describes KombiIF with the tank status only, oap_2 with the trip average too, oap_3 CDS2
const d=fs.mkdtempSync(path.join(os.tmpdir(),'oap-'));
function put(app,iface,fields){const dir=path.join(d,app,'someipInterfaces');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,iface.replace(/\./g,'_')+'.json'),JSON.stringify({name:iface.split('.').pop(),serviceId:iface.indexOf('CDS2')>=0?46356:46363,version:{major:1,minor:0},fields}));}
put('oap_1','de.bmw.infotainment.KombiIF',{statusRangeTankStatus:{event:{id:32797,groups:[1]}}});
put('oap_2','de.bmw.infotainment.KombiIF',{statusRangeTankStatus:{event:{id:32797,groups:[1]}},statusBordcomputerAverage:{event:{id:32790,groups:[2]}}});
put('oap_3','de.bmw.infotainment.vehicle.CDS2',{statusInjectionVolume:{event:{id:32784,groups:[1]}}});
try{
 const r=PR.specs(d),by=(f)=>r.list.find((s)=>s.field===f);
 assert.strictEqual(by('statusRangeTankStatus').spec,'0xb51b:1:1:1:0x801d:f');
 assert(by('statusBordcomputerAverage'),'the trip average from the folder that describes it: '+r.missing.join(', '));
 assert.strictEqual(by('statusBordcomputerAverage').spec,'0xb51b:1:1:2:0x8016:f');
 assert.strictEqual(by('statusInjectionVolume').spec,'0xb514:1:1:1:0x8010:f');
 // probe.txt shows each folder the fields came from
 const p=new PR.Probe(d);p.start(1);const t=p.text?p.text():null;
 if(t){assert(/KombiIF \[oap_1\]/.test(t)&&/KombiIF \[oap_2\]/.test(t),'both KombiIF descriptions in probe.txt');assert(/CDS2 \[oap_3\]/.test(t));}
 // the helper's values reach the check (and economy.log) under their ids
 const e=new EC.EconomyCheck(null,null,()=>0,null);e.on=true;
 e.fromHelper({values:{statusBordcomputerAverage:{n:3,hex:'7a0003',at:5},statusInjectionVolume:{n:9,hex:'1234',at:5}}},'connected',10);
 const st=e.status(10),c=(id)=>st.candidates.find((x)=>x.id===id);
 assert.strictEqual(c('tripAverage').root.hex,'7a0003');assert.strictEqual(c('injection').root.hex,'1234');
 assert(EC.CANDIDATES.some((x)=>x.id==='tripAverage'&&x.name==='statusBordcomputerAverage'));
}finally{fs.rmSync(d,{recursive:true,force:true});}
console.log('PASS: the trip average and the injected fuel, as the app and as root (each field from the folder that describes it)');
