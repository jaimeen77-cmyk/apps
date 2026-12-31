'use strict';
// 1.7.66 / helper 0.15.65 (the user: nothing else to look at?): the ACC value check's look at every service the car offers: which are
// offered, in batches; those often or large left out; the changes with their times; nothing of a person, a phone or a place; the drive
// a line a second. With a stand-in redline-someip, whose car has a switch under a name that says nothing.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'acc-sweep-')), f = (id, g) => ({ notifier: { id, eventgroups: [g || 1] } });
const I = (name, sid, fields, inst) => ({ name, serviceId: sid, version: { major: 1 }, instances: inst || { 1: 1 }, fields });
const list = [I('de.bmw.other.Strange', 0x4001, { oddity: f(0x8001), constant: f(0x8002, 2), chatter: f(0x8003), wide: f(0x8004), words: f(0x8005) }), I('de.bmw.chassis.Second', 0x4002, { flag: f(0x8001) }, { 1: 1, 2: 1 }), I('de.bmw.body.Absent', 0x4003, { flag: f(0x8001) }),
    I('de.bmw.infotainment.vehicle.Vehicle2', 0xb519, { statusCarSpeed2: f(0x8001) }), I('de.bmw.powertrain.AcceleratorPedal', 0x9531, { AngleAcceleratorPedal: f(0x8001) }),
    I('de.bmw.infotainment.navigation.positioning.Positioning', 0xfb0c, { currentLocation: f(0x8001) }), I('de.bmw.phone.Calls', 0x4004, { state: f(0x8001) }), I('de.bmw.infotainment.KombiIF', 0xb51b, { statusTimeDate: f(0x8001), statusUserName: f(0x8002), statusMode: f(0x8003) })];
for (let i = 0; i < 200; i++) list.push(I('de.bmw.zz.Filler' + i, 0x5000 + i, { flag: f(0x8001) }));
fs.writeFileSync(path.join(tmp, 'cat.json'), JSON.stringify({ interfaces: list }));
const args = path.join(tmp, 'args'), bin = path.join(tmp, 'someip');
fs.writeFileSync(bin, '#!' + process.execPath + '\nconst fs=require("fs"),a=process.argv.slice(2),o=(l)=>console.log(l);fs.appendFileSync(' + JSON.stringify(args) + ',a.length+" "+a.join(" ")+"\\n");o("ok");' +
    'const has=(s,i,e)=>a.some((x)=>{const p=x.split(":");return +p[0]===s&&+p[1]===i&&p[4].split(",").some((y)=>+y===e)});' +
    'a.forEach((x)=>{const p=x.split(":"),off=+p[0]===0x4003||(+p[0]>=0x5000&&+p[0]<0x6000)||(+p[0]===0x4002&&p[1]==="1");o("av "+p[0]+" "+p[1]+" 0");if(!off)o("av "+p[0]+" "+p[1]+" 1")});' +
    'if(has(0x4001,1,0x8002))o("ev 0x4001 0x8002 07");if(has(0x4001,1,0x8004))o("ev 0x4001 0x8004 "+"00".repeat(300));if(has(0x4001,1,0x8005))o("ev 0x4001 0x8005 "+Buffer.from("\\u0000\\ufeffKim").toString("hex"));' +
    'let n=0;setInterval(()=>{n++;if(has(0x4001,1,0x8001)&&n%30===0)o("ev 0x4001 0x8001 "+(n%60<30?"00":"01"));if(has(0x4001,1,0x8003))o("ev 0x4001 0x8003 "+(n%256).toString(16).padStart(2,"0"));if(has(0xb519,1,0x8001)&&n%10===0)o("ev 0xb519 0x8001 0"+(n%90/10|0)+"00");if(has(0x9531,1,0x8001))o("ev 0x9531 0x8001 aabb1020ffff0000");if(has(0x4002,2,0x8001)&&n===5)o("ev 0x4002 0x8001 02")},10);process.stdin.on("end",()=>process.exit(0));process.stdin.resume();', { mode: 0o755 });
Object.assign(process.env, { REDLINE_SOMEIP: bin, REDLINE_CATALOG: path.join(tmp, 'cat.json'), REDLINE_OAP_ROOT: path.join(tmp, 'none'), REDLINE_BUS_MS: '20', REDLINE_SWEEP_MS: '500' });
const L = require(repo + '/native/redline-lead/redline-lead'), { NEVER, hasText, BATCH } = require(repo + '/native/redline-lead/acc-sweep'), S = L.accSweep;
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), cmd = (on) => L.command(JSON.stringify({ t: 'cmd', probeLog: on }));
(async () => {
    try {
        ['de.bmw.infotainment.navigation.x', 'de.bmw.phone.Calls', 'statusUserName', 'InternalVIN', 'currentLocation', 'mediaPlayer', 'securityLevel'].forEach((n) => assert(NEVER.test(n), n));
        ['de.bmw.infotainment.KombiIF', 'de.bmw.infotainment.vehicle.CDS2', 'de.bmw.dass.GapVehicleAhead', 'de.bmw.infotainment.vehicle.Vehicle2', 'statusActiveCCMessage', 'displayXCC', 'de.bmw.chassis.DrivingVector', 'de.bmw.infrastructure.VehicleCondition', 'de.bmw.infotainment.fasus.FASuS'].forEach((n) => assert(!NEVER.test(n), n));
        assert(hasText(Buffer.from('WBA12345')) && hasText(Buffer.from('efbbbf41', 'hex')) && !hasText(Buffer.from('0a0102020101010002', 'hex')));
        assert(!/every offered/.test(L.probeText())); cmd(true); await wait(150); assert(/still finding out what the car offers: part 1 of 2/.test(L.probeText()), L.probeText());
        for (let i = 0; i < 100 && S.step !== 'read'; i++) { await wait(50); cmd(true); } assert.strictEqual(S.step, 'read');
        for (let i = 0; i < 30; i++) { await wait(100); cmd(true); } const t = L.probeText().split('### every offered service')[1]; assert(t);
        assert(/reading the changes since \d\d:/.test(t), t); assert(/services asked for: 206 · offered: 5 · /.test(t), t);
        const odd = /- 0x4001 0x8001 Strange\.oddity: \d+ received\n((?: {4}.*\n)+)/.exec(t); assert(odd, t); assert(odd[1].trim().split('\n').length >= 3 && /^ {4}\d\d:\d\d:\d\d 0[01]$/m.test(odd[1]), 'on and off, each with its time');
        assert(/came, never changed \(\d+\): [^\n]*Strange\.constant 07/.test(t) && /left out, too often or too large \(3\): .*Strange\.(chatter|wide)/.test(t) && /left out, holds text \(1\): Strange\.words/.test(t), t);
        assert(!/Absent|Filler|4b696d|UserName/.test(t));
        assert(/### the drive[^\n]*speed, pedal; bytes\)\n(\d\d:\d\d:\d\d 0\d00 1020ffff0000\n){2,}/.test(t), t);
        const a = fs.readFileSync(args, 'utf8'); assert(!/0xfb0c|0x4004|0xb51b:1:1:1:0x800[12]/.test(a), 'no place, no phone, no person'); assert(a.trim().split('\n').every((l) => Number(l.split(' ')[0]) <= BATCH));
        // off: its processes end, what was read stays for the next time; on again: asked anew
        cmd(false); await wait(300); assert(!L.bus.list().some((p) => /sweep/.test(p.readers.join()))); assert(!S.on);
        cmd(true); assert.strictEqual(S.step, 0); assert(/the run before[\s\S]*Strange\.oddity/.test(L.probeText())); cmd(false); await wait(100);
        console.log('PASS: ACC sweep (helper 0.15.65): the offered services in batches, often and large and text left out, changes with their times, the drive a line a second, nothing personal');
    } catch (e) { console.error(e); process.exitCode = 1; } finally { cmd(false); setTimeout(() => { fs.rmSync(tmp, { recursive: true, force: true }); process.exit(); }, 300); }
})();
