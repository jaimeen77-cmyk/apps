'use strict';
// 1.7.70 / helper 0.15.67 (the user: the probe log keeps only what it did before, the CPU and memory; the navigation log's button gone):
// the probe log on reads no value of the car, also none of a place; the navigation log is off, also where it was on, and has no row.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'probe-log-')), args = path.join(tmp, 'args'), bin = path.join(tmp, 'someip');
fs.writeFileSync(bin, '#!/bin/sh\necho "$@" >> ' + args + '\necho ok\ncat >/dev/null\n', { mode: 0o755 });
fs.writeFileSync(path.join(tmp, 'cat.json'), JSON.stringify({ interfaces: [
    { name: 'de.bmw.infotainment.navigation.NMEARawData', serviceId: 0xb51c, version: { major: 1 }, instances: { 1: 1 }, fields: { GNSSRawDataAll: { notifier: { id: 0x8001, eventgroups: [1] } } } },
    { name: 'de.bmw.infotainment.fasus.FASuS', serviceId: 0xb50e, version: { major: 1 }, instances: { 1: 1 }, fields: { statusFAS: { notifier: { id: 0x8043, eventgroups: [1] } } } }] }));
Object.assign(process.env, { REDLINE_SOMEIP: bin, REDLINE_CATALOG: path.join(tmp, 'cat.json'), REDLINE_OAP_ROOT: path.join(tmp, 'none'), REDLINE_BUS_MS: '20' });
const L = require(repo + '/native/redline-lead/redline-lead'), { settings } = require(repo + '/apps/cluster_redline/policy');
(async () => {
    try {
        assert(/probe log off/.test(L.probeText()));
        L.command(JSON.stringify({ t: 'cmd', probeLog: true, mem: { pid: process.pid, rss: 1e8, heap: 5e7, ext: 1e6 } })); await new Promise((r) => setTimeout(r, 400));
        const t = L.probeText(); assert(!/probe log off|ACC check|every offered service|the drive|NMEA|GNSS/.test(t), t); assert(/memory/i.test(t) && /cluster-render/.test(t), 'the CPU and memory, as before');
        assert(!fs.existsSync(args), 'nothing of the car is read for it: ' + (fs.existsSync(args) && fs.readFileSync(args, 'utf8'))); assert.strictEqual(L.bus.list().length, 0);
        const files = JSON.parse(fs.readFileSync(repo + '/native/redline-lead/component.json', 'utf8')).files.map((x) => x.path); files.forEach((f) => assert(fs.existsSync(repo + '/native/redline-lead/' + f), f)); assert(!files.some((f) => /^acc-/.test(f)));
        const c = settings({ navLog: 'on', phoneCapture: 'on', probeLog: 'on' }); assert.deepStrictEqual([c.navLog, c.phoneCapture, c.probeLog], ['off', 'off', 'on'], 'left on from before: off');
        console.log('PASS: probe log (app 1.7.70, helper 0.15.67): the CPU and memory only, no value of the car read; the navigation log off, also where it was on');
    } catch (e) { console.error(e); process.exitCode = 1; } finally { fs.rmSync(tmp, { recursive: true, force: true }); setTimeout(() => process.exit(), 100); }
})();
