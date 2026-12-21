'use strict';
// Install time (Store build on the head unit, with the car's own SOME/IP catalog): the fields the Fuel economy check
// (economy-check.js, 1.5.40) reads, added to our manifest read-only wherever this unit's catalog has them with a valid
// getter or notifier (fields notified or read, never set). An interface the app already has keeps everything it has;
// only a missing field is added to it. The list goes into the package as economy-candidates.json.
const {CANDIDATES}=require('./economy-check');
const validId=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
function filterEconomy(manifest,cat){
 const proxies=manifest.proxies||(manifest.proxies={}),defs=cat&&cat.interfaces||{},ids=cat&&cat.instanceIDs||{},list=[];
 CANDIDATES.forEach((c)=>{const d=defs[c.iface],f=d&&d.fields&&d.fields[c.name],insts=ids[c.iface];
  if(!f||!insts||typeof insts!=='object')return;
  const names=Object.keys(insts).filter((k)=>!!insts[k]);if(!names.length)return;
  const get=f.getter&&validId(f.getter.id,1,32767),notify=f.notifier&&validId(f.notifier.id,32768,65535);if(!get&&!notify)return;
  const had=proxies[c.iface],inst=had&&had.instances||(names.indexOf('1')>=0?'1':names[0]);
  const p=had||(proxies[c.iface]={instances:inst});p.attributes=p.attributes||{};
  if(p.attributes[c.name]===undefined)p.attributes[c.name]=(get?'r':'')+(notify?'s':'');
  list.push({id:c.id,iface:c.iface,name:c.name,inst:String(inst)});});
 return list;
}
module.exports={filterEconomy};
