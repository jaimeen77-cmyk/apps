'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),os=require('os');
const {ProcessUsage,parseStat,parseStatus}=require('../apps/storage/process-usage');
const {appTrend}=require('../apps/storage/usage');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'storage-proc-'));
const stat=(pid,user,system,start)=>{const f=Array(22).fill('0');f[0]='S';f[11]=user;f[12]=system;f[19]=start;return pid+' (odd) process) '+f.join(' ');};
const proc=path.join(root,'proc'),oap=path.join(root,'oap');fs.mkdirSync(proc);fs.mkdirSync(oap);
function process(pid,uid,user,system,rss,start){const dir=path.join(proc,String(pid));fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'status'),`Name: fixture\nUid: ${uid} ${uid} ${uid} ${uid}\nVmRSS: ${rss} kB\n`);fs.writeFileSync(path.join(dir,'stat'),stat(pid,user,system,start));}
function total(user,idle){fs.writeFileSync(path.join(proc,'stat'),`cpu ${user} 0 0 ${idle} 0 0 0 0 999 999\nbtime 12345\n`);}
(async()=>{
    for(const [uid,name]of [[12210,'Example app'],[12211,'Memory app']]){const dir=path.join(oap,'oap_'+uid);fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({name}));}
    assert.deepStrictEqual(parseStat(stat(100,20,10,42)),{ticks:30,start:42});
    assert.strictEqual(parseStat('bad'),null);
    assert.deepStrictEqual(parseStatus('Uid: 1 12210 1 1\nVmRSS: 512 kB'),{uid:12210,rss:524288});
    total(400,600);process(101,12210,10,10,1024,1);process(102,12210,20,10,2048,2);process(103,12211,5,5,4096,3);process(104,0,999,999,9999,4);
    const sampler=new ProcessUsage(oap,proc),first=await sampler.sample();
    assert.strictEqual(first.apps.length,2);assert.strictEqual(first.apps[0].cpu,null);assert.strictEqual(first.apps[0].rss,3*1048576);
    total(500,700);process(101,12210,20,20,1024,1);process(102,12210,30,20,2048,2);process(103,12211,10,10,8192,3);
    const second=await sampler.sample();
    assert.strictEqual(second.apps[0].cpu,20);assert.strictEqual(second.apps[0].processes,2);assert(!second.apps[0].partial);
    assert.strictEqual(second.apps[1].cpu,5);assert.strictEqual(second.apps[1].rss,8*1048576);
    // PID reuse cannot turn a new process's lifetime ticks into a CPU spike.
    total(600,800);process(101,12210,9000,9000,1024,99);
    const reused=await sampler.sample();assert.strictEqual(reused.apps[0].cpu,0);assert(reused.apps[0].partial);
    // A disappearing /proc entry is reported, and cannot kill the whole scan.
    fs.mkdirSync(path.join(proc,'105'));total(700,900);
    const gone=await sampler.sample();assert(gone.skipped>0&&gone.apps.length===2);
    fs.chmodSync(path.join(proc,'103/status'),0);total(800,1000);
    const denied=await sampler.sample();if(global.process.getuid()!==0)assert(denied.denied>0);// root reads a mode-0 file anywayassert(denied.apps.some(a=>a.uid===12210));
    fs.chmodSync(path.join(proc,'103/status'),0o600);
    // (1.1.11, mgu-monitor-names 0.2.0) the root helper's snapshot: every process, summed by app, the CPU between two
    {const P=require('../apps/storage/process-usage'),snap=(t,u1,u2,u3)=>['@ '+t+' 4096','cpu  '+u1+' 0 0 1000 0 0 0 0 0 0','btime 777','## ls','total 0',
        'dr-xr-xr-x  9 12210 12210 0 Dec  6 14:19 201','dr-xr-xr-x  9 12210 12210 0 Dec  6 14:19 202','dr-xr-xr-x  9 12211 12211 0 Dec  6 14:19 203','dr-xr-xr-x  9 0 0 0 Dec  6 14:19 1','-r--r--r--  1 0 0 0 Dec  6 14:19 stat','## stat',
        stat(201,u2,0,5).replace(/ 0$/,' 256'),stat(202,1,1,6).replace(/ 0$/,' 512'),stat(203,u3,0,7).replace(/ 0$/,' 1024'),stat(1,999,999,1).replace(/ 0$/,' 9999'),''].join('\n');
     const parsed=P.parseRoot(snap(100,400,10,5));assert.deepStrictEqual(parsed.uids,{201:12210,202:12210,203:12211,1:0});assert.strictEqual(parsed.procs.find(p=>p.pid==='203').rss,1024*4096);
     assert.strictEqual(P.parseRoot('no header'),null);
     const rf=path.join(root,'procs.txt'),ru=new ProcessUsage(oap,path.join(root,'none'),rf);
     fs.writeFileSync(rf,snap(100,400,10,5));const owned=fs.statSync(rf).uid===0;
     if(owned){const a=await ru.sample();assert(a.root&&a.denied===0,'from the snapshot');const e=a.apps.find(x=>x.uid===12210);assert.strictEqual(e.processes,2);assert.strictEqual(e.rss,(256+512)*4096);assert.strictEqual(e.cpu,null);
      assert.deepStrictEqual(await ru.sample(),a,'the same snapshot: the same result (a copy)');
      fs.writeFileSync(rf,snap(105,500,30,15));const b=await ru.sample();assert.strictEqual(b.apps.find(x=>x.uid===12210).cpu,20);assert.strictEqual(b.apps.find(x=>x.uid===12211).cpu,10);
      fs.utimesSync(rf,new Date(Date.now()-60000),new Date(Date.now()-60000));const c=await ru.sample();assert(!c.root,'an old snapshot: /proc as before');
      fs.writeFileSync(rf,snap(110,600,40,20));fs.chmodSync(rf,0o666);assert(!(await ru.sample()).root,'writable by others: not taken');}
     const sh=fs.readFileSync(path.join(__dirname,'../native/mgu-monitor-names/usage.sh'),'utf8');assert(!/^[^#\n]*\bawk\b/m.test(sh)&&/ls -ln \/proc/.test(sh)&&/cat \/proc\/\[0-9\]\*\/stat/.test(sh)&&/mv -f "\$TMP" "\$FILE"/.test(sh),'the collector: cat and ls only, written whole');
     const comp=JSON.parse(fs.readFileSync(path.join(__dirname,'../native/mgu-monitor-names/component.json'),'utf8'));assert(comp.units.some(u=>u.name==='mgu-monitor-usage.service')&&comp.enable.some(e=>e.unit==='mgu-monitor-usage.service'));}
    const base=Date.parse('2026-11-17T00:00:00Z');
    const history=Array.from({length:91},(_,i)=>({time:base+i*10000,apps:[{uid:12210,name:'growing',cpu:20+i/3,rss:(32+i*2/3)*1048576,partial:false}]}));
    const trend=appTrend(history,history[90].apps[0]);assert(trend.memoryRising&&trend.leakSuspected);assert.strictEqual(trend.memoryDelta,20);
    history[15].apps[0].partial=true;assert(!appTrend(history,history[90].apps[0]).leakSuspected);
    console.log('PASS: per-app UID grouping, summed RSS/helpers, normalized CPU, PID reuse, inaccessible/disappearing processes and app memory-growth indicators, the root helper\'s snapshot');
})().catch(e=>{console.error(e);global.process.exitCode=1;}).finally(()=>fs.rmSync(root,{recursive:true,force:true}));
