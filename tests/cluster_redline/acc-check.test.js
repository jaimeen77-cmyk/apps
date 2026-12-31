'use strict';
// 1.7.62 / helper 0.15.61 (the user: another user's G30, ID6.5, shows ACC off with no bytes): the ACC value check. With the probe log
// on, probe.txt says whether the car offers the ACC display, on which instance, its bytes and what the app takes them for, and the
// car's other cruise control values; the helper run with a stand-in redline-someip.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'acc-check-')), f = (id, g) => ({ notifier: { id, eventgroups: [g || 1] } });
const fas = { displayDriverAssistenceSystemLongitudinalGuidance: f(0x8002, 2), displayDrivingAssistentSystemsMode: f(0x8044), statusFAS: f(0x8043), statusIDriveFAS: f(0x8001), statusPDCDistanceFront2: f(0x8025), statusDistanceSideProtectionLeft: f(0x8022) };
for (let i = 0; i < 20; i++) fas['statusOther' + i] = f(0x8100 + i);
fs.writeFileSync(path.join(tmp, 'cat.json'), JSON.stringify({ interfaces: [
    { name: 'de.bmw.infotainment.fasus.FASuS', serviceId: 0xb50e, version: { major: 1 }, instances: { 1: 1 }, fields: fas },
    { name: 'de.bmw.dass.driverassistanceapplications.TrafficSignDisplayControl', serviceId: 0x33f5, version: { major: 1 }, instances: { 1: 1 }, fields: { displayDriverAssistanceLongitudinal: f(0x8003), displayColorLabel: f(0x8001) } },
    { name: 'de.bmw.dass.GapVehicleAhead', serviceId: 0x3539, version: { major: 1 }, instances: { 1: 1 }, fields: { GapVehicleDrivingAhead: f(0x8001) } },
    { name: 'de.bmw.navigation.SpeedLimitMap', serviceId: 0x7777, version: { major: 1 }, instances: { 1: 1 }, fields: { currentSpeedLimit: f(0x8001) } },
    { name: 'de.bmw.infotainment.vehicle.CDS2', serviceId: 0xb514, version: { major: 1 }, instances: { 1: 1 }, fields: { statusLongitudinalAccelerationMassCenter: f(0x8001) } },
    { name: 'de.bmw.infotainment.navigation.positioning.Positioning', serviceId: 0xfb0c, version: { major: 4 }, fields: { currentLocation: f(0x8001) } }] }));
// the stand-in: this car offers the ACC display on instance 3 only, and the traffic sign display's value
const args = path.join(tmp, 'args'), bin = path.join(tmp, 'someip');
fs.writeFileSync(bin, '#!/bin/sh\necho "$@" >> ' + args + '\necho ok\nfor s in "$@"; do case $s in\n' +
    '0xb50e:1:1:2:*) echo "av 0xb50e 1 0";;\n0xb50e:65535:*) echo "av 0xb50e 65535 0"; echo "av 0xb50e 3 1";;\n' +
    '0xb50e:3:*) echo "av 0xb50e 3 1"; echo "ev 0xb50e 0x8002 d548000040000000"; echo "ev 0xb50e 0x8002 d649001340800000";;\n' +
    '0x33f5:1:1:1:0x8003*) echo "av 0x33f5 1 1"; echo "ev 0x33f5 0x8003 0100"; echo "ev 0x33f5 0x8003 0102";;\nesac; done\ncat >/dev/null\n', { mode: 0o755 });
Object.assign(process.env, { REDLINE_SOMEIP: bin, REDLINE_CATALOG: path.join(tmp, 'cat.json'), REDLINE_OAP_ROOT: path.join(tmp, 'none'), REDLINE_BUS_MS: '20', REDLINE_SWEEP_MS: '300' });
const L = require(repo + '/native/redline-lead/redline-lead'), { AccCheck, CHANGES } = require(repo + '/native/redline-lead/acc-check');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    try {
        // by itself: the specs, the changes, the masks
        const c = new AccCheck(process.env.REDLINE_CATALOG, process.env.REDLINE_OAP_ROOT, L.decodeAcc), sp = c.start(1e12);
        assert.strictEqual(sp[0], L.ACC_SPECS[0], 'the one the app reads first');
        assert.deepStrictEqual(sp.slice().sort(), ['0xb50e:1:1:2:0x8002:f', '0xb50e:1:1:1:0x8044:f', '0xb50e:1:1:1:0x8043:f', '0xb50e:1:1:1:0x8001:f', '0x33f5:1:1:1:0x8003:f', '0x33f5:1:1:1:0x8001:f', '0x3539:1:1:1:0x8001:f'].concat(Array.from({ length: 20 }, (x, i) => '0xb50e:1:1:1:0x81' + (i < 16 ? '0' : '') + i.toString(16) + ':f')).sort(), 'the cruise control ones and the wider look: the rest of FASuS, the gap; no position, no navigation, no accelerations, no parking distances');
        assert(sp.indexOf('0x33f5:1:1:1:0x8003:f') < sp.indexOf('0x3539:1:1:1:0x8001:f'), 'the cruise control ones first');
        assert(/offered \? · nothing received/.test(c.text(1e12 + 1000)));
        c.line('av 0xb50e 1 1', 1e12); [['8f47000000000200', 5], ['d54800130020e601', 5], ['8f47000000000200', 1]].forEach(([h, n]) => { for (let i = 0; i < n; i++) c.line('ev 0xb50e 0x8002 ' + (i + 16).toString(16) + h.slice(2), 1e12 + 1000); });
        c.line('av 0x3539 1 0', 1e12); let t = c.text(1e12 + 3000); assert(/read: 27 · came: 1\n/.test(t), t); assert(/offered, nothing received \(23\): 0xb50e 0x8001 |offered, nothing received \(23\): .*0xb50e 0x8001 FASuS\.statusIDriveFAS/.test(t) && /not offered \(1\): 0x3539 0x8001 GapVehicleAhead/.test(t) && /not known if offered \(2\): 0x33f5/.test(t), t); assert(/instance 1\): offered yes · 11 received, the last 2 s ago/.test(t), t);
        assert.deepStrictEqual(t.split('\n').filter((l) => / -> /.test(l)).map((l) => l.trim().slice(9)), ['00 00 00 -> ACC off', '13 00 20 -> ACC on', '00 00 00 -> ACC off'], 'each change once, in order');
        for (let i = 0; i < 300; i++) c.line('ev 0x33f5 0x8001 ' + (i % 256).toString(16).padStart(2, '0') + (i < 200 ? '00' : '01'), 1e12 + 4000);
        assert(c.seen['0x33f5 0x8001'].changes.length <= 8, 'a counter does not fill it'); assert(c.seen['0x33f5 0x8001'].changes.some((x) => / \.\.01$/.test(x)));
        for (let i = 0; i < 700; i++) c.line('ev 0xb50e 0x8002 000000' + (i % 2 ? '130020' : '000000'), 1e12); assert.strictEqual(c.seen['0xb50e 0x8002'].changes.length, CHANGES);
        ['', 'ev', 'ev 0xb50e 0x8002 d548', 'ev 0xb50e 0x8002 zz', 'av x', 'error no route'].forEach((l) => c.line(l, 1e12)); assert(/too short/.test(c.text(1e12)) && /error: .*no route/.test(c.text(1e12)));
        // no catalog: still the one the app reads
        const n = new AccCheck(path.join(tmp, 'no.json'), path.join(tmp, 'none'), L.decodeAcc); assert.deepStrictEqual(n.start(), [L.ACC_SPECS[0]]); assert(/no catalog/.test(n.text()));

        // the helper: off at first; with the probe log on it reads, finds instance 3, and probe.txt has it
        assert(!/ACC check/.test(L.probeText())); L.command(JSON.stringify({ t: 'cmd', probeLog: true }));
        for (let i = 0; i < 100 && !/13 40 80/.test(L.probeText()); i++) await wait(50);
        t = L.probeText(); assert(/## ACC check/.test(t)); assert(/the app: not asked/.test(t));
        assert(/instance 1\): offered NO · nothing received · offered on other instances: 3/.test(t), t);
        assert(/0xb50e 0x8002@3 .*offered yes · 2 received/.test(t) && /00 40 00 -> ACC off/.test(t) && /13 40 80 -> ACC on/.test(t), t);
        assert(/TrafficSignDisplayControl\.displayDriverAssistanceLongitudinal: offered yes · 2 received/.test(t), t);
        assert(!/fb0c/.test(fs.readFileSync(args, 'utf8')), 'no position');
        // asked every second: not started again; off: ended, what was read kept for when it is on again
        const runs = fs.readFileSync(args, 'utf8'); L.command(JSON.stringify({ t: 'cmd', probeLog: true })); await wait(200); assert.strictEqual(fs.readFileSync(args, 'utf8'), runs);
        L.command(JSON.stringify({ t: 'cmd', probeLog: false })); assert(!L.accCheck.on); assert(!/ACC check/.test(L.probeText()));
        assert(/ended /.test(L.accCheck.text()) && /13 40 80 -> ACC on/.test(L.accCheck.text()));
        L.command(JSON.stringify({ t: 'cmd', probeLog: true })); t = L.probeText(); assert(/the run before[\s\S]*13 40 80 -> ACC on/.test(t) && t.match(/## ACC check/g).length === 2, 'on again: the run before too'); L.command(JSON.stringify({ t: 'cmd', probeLog: false }));
        await wait(100); assert(!L.bus.list().some((p) => /acc check/.test(p.readers.join())), 'its readers are gone');
        console.log('PASS: ACC value check (helper 0.15.65): offered or not, on which instance, the bytes and what the app takes them for, the other cruise control values, nothing with the probe log off');
    } catch (e) { console.error(e); process.exitCode = 1; } finally { fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 200); }
})();
