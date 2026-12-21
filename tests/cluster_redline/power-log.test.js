'use strict';
// helper 0.14.13 (app 1.5.110, the user: "can Comfort's carOn serve the engine-off?"): power.log, the power-off value
// check (power-log.js): Lifecycle and every VehicleCondition field as root, Comfort's carOn from its socket (only
// {op:'get'} sent), and the app's own changes, each line with its time
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const { PowerLog, KEEP_MS } = require('../../native/redline-lead/power-log');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'powerlog-')), app = path.join(root, 'oap_7'), desc = path.join(app, 'someipInterfaces'), data = fs.mkdtempSync(path.join(os.tmpdir(), 'powerlog-data-'));
fs.mkdirSync(app); fs.mkdirSync(desc);
const field = (id, g) => ({ notifier: { id, groups: [g] }, getter: { id: 1 } });
fs.writeFileSync(path.join(desc, 'de_bmw_infotainment_lifecycle_lifecycle_Lifecycle.json'), JSON.stringify({ serviceId: 0xb015, version: { major: 1 }, fields: { powerStateDetailed: field(0x8008, 8), powerStateDetailedExternal: field(0x8001, 1), rseLowPowerMode: field(0x8004, 4) } }));
fs.writeFileSync(path.join(desc, 'de_bmw_infrastructure_VehicleCondition.json'), JSON.stringify({ serviceId: 0x1531, version: { major: 1 }, fields: [{ name: 'vehicleCondition', notifier: { id: 0x8001, groups: [1] } }, { name: 'noEvent', getter: { id: 2 } }, { name: 'fastOne', notifier: { id: 0x8002, groups: [1] } }] }));
// a fake Comfort: it records what it is sent and pushes status lines
const SOCK = path.join(data, 'ctl.sock'), got = []; let peer = null;
const server = net.createServer((c) => { peer = c; let b = ''; c.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { got.push(JSON.parse(b.slice(0, i))); b = b.slice(i + 1); c.write(JSON.stringify({ state: { carOn: true, parked: true, seats: {} } }) + '\n'); } }); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
server.listen(SOCK, async () => {
    try {
        const p = new PowerLog(root, { socketPath: SOCK }), specs = p.start();
        assert.deepStrictEqual(specs.sort(), ['0x1531:1:1:1:0x8001:f', '0x1531:1:1:1:0x8002:f', '0xb015:1:1:1:0x8001:f', '0xb015:1:1:8:0x8008:f'].sort(), specs.join(' '));
        assert(p.missing.some((m) => /noEvent/.test(m)), 'a field without a notifier is named');
        // the app asks with its changes; Comfort connected, sent {op:'get'} only
        assert.strictEqual(p.ask({ ver: '1.5.110', ev: [{ t: 5000, k: 'engine', v: 'run' }, { t: 5001, k: 'gear', v: 'D' }] }, data, 5000), true);
        await wait(300);
        assert.deepStrictEqual(got, [{ op: 'get' }]); assert.strictEqual(p.status().comfort, 'connected'); assert.strictEqual(p.status().carOn, true);
        // the car's lines: a change written, the same value again not
        p.line('ok', 6000); p.line('ev 0xb015 0x8008 63', 6000); p.line('ev 0xb015 0x8008 63', 6100); p.line('ev 0x1531 0x8001 0a', 6200);
        // the app: the engine stops, the gear goes to P; Comfort: the car off
        p.ask({ ev: [{ t: 7000, k: 'engine', v: 'stop' }, { t: 7100, k: 'gear', v: 'P' }] }, data, 7100);
        peer.write(JSON.stringify({ state: { carOn: false, parked: true, seats: {} } }) + '\n'); await wait(200);
        p.line('ev 0xb015 0x8008 64', 7300);
        assert(p.write());
        const rows = fs.readFileSync(path.join(data, 'power.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
        const said = rows.filter((r) => r.k !== 'subscribed').map((r) => r.src + ' ' + r.k + ' ' + JSON.stringify(r.v));
        assert.strictEqual(rows[0].k, 'subscribed');
        ['log start "1.5.110"', 'app engine "run"', 'app gear "D"', 'comfort carOn true', 'comfort parked true', 'car Lifecycle.powerStateDetailed "63"', 'car VehicleCondition.vehicleCondition "0a"',
            'app engine "stop"', 'app gear "P"', 'comfort carOn false', 'car Lifecycle.powerStateDetailed "64"'].forEach((x) => assert(said.indexOf(x) >= 0, x + ' in ' + said.join(' | ')));
        assert.strictEqual(said.filter((x) => /powerStateDetailed "63"/.test(x)).length, 1, 'a value again is not written');
        const app = rows.filter((r) => r.src === 'app'); assert(app.every((r, i) => !i || r.t >= app[i - 1].t), 'in time order');
        assert(rows.every((r) => typeof r.at === 'string' && typeof r.t === 'number'));
        // a field changing all the time: at most every 10 s once busy
        for (let i = 0; i < 40; i++) p.line('ev 0x1531 0x8002 ' + (i % 2 ? '01' : '02'), 8000 + i * 100);
        const before = p.queue.length; p.line('ev 0x1531 0x8002 03', 12100); assert.strictEqual(p.queue.length, before, 'busy: not written within 10 s');
        assert.deepStrictEqual(p.status().busy, ['fastOne']);
        // kept for 2 minutes after the app last asked (its HUD may go first)
        assert(p.wanted(7100 + KEEP_MS - 1) && !p.wanted(7100 + KEEP_MS + 1));
        // never through a link
        fs.unlinkSync(path.join(data, 'power.log')); fs.symlinkSync('/tmp/nowhere-power', path.join(data, 'power.log'));
        p.add({ t: 9000, src: 'app', k: 'x', v: 1 }); assert.strictEqual(p.write(), false); assert(!fs.existsSync('/tmp/nowhere-power'));
        p.reset();
        // no Comfort installed: said so, the rest still written
        fs.unlinkSync(path.join(data, 'power.log'));
        const q = new PowerLog(root, { socketPath: path.join(data, 'none.sock') }); q.start(); q.ask({ ev: [] }, data, 1000); await wait(200);
        assert.strictEqual(q.status().comfort, 'none'); q.reset();
        // the QR page lists it; the helper and the app wire it
        const S = require('../../native/redline-lead/share');
        assert(S.FILES.indexOf('power.log') >= 0);
        const lead = fs.readFileSync(path.join(__dirname, '../../native/redline-lead/redline-lead.js'), 'utf8'), w = fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8');
        assert(/if \(c\.power && typeof c\.power === 'object'\) syncPower\(c\.power, c\);/.test(lead));
        assert(/cmd\.power = \{ ver: ctx\.spec && ctx\.spec\.version \|\| null, ev: powerCheck\.take\(\) \}/.test(w));
        const comp = JSON.parse(fs.readFileSync(path.join(__dirname, '../../native/redline-lead/component.json'), 'utf8'));
        assert(comp.files.some((f) => f.path === 'power-log.js'), 'installed with the helper');
        // the app's side: changes only, with their times
        const pc = require('../../apps/cluster_redline/power-check'); pc.reset();
        pc.tick(1, { engine: pc.engineOf(800, true), gear: 'D', hud: true }); pc.tick(2, { engine: pc.engineOf(800, true), gear: 'D', hud: true }); pc.tick(3, { engine: pc.engineOf(0, true), gear: 'D', hud: true });
        pc.tick(4, { engine: pc.engineOf(0, false), gear: 'P', hud: false });
        assert.deepStrictEqual(pc.take().map((e) => e.t + e.k + e.v), ['1enginerun', '1gearD', '1hudtrue', '3enginestop', '4enginenone', '4gearP', '4hudfalse']);
        assert.deepStrictEqual(pc.take(), []);
        server.close(); console.log('PASS: power.log (helper 0.14.13): Lifecycle, VehicleCondition, Comfort carOn (get only) and the app\'s changes, each with its time; busy fields thinned, kept 2 min, never through a link');
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
});
