'use strict';
// (1.5.111, the user: "the goodbye with carOn") with IterioDev's Comfort installed the goodbye comes when its carOn goes
// off (the user's power.log: on through an auto start-stop stop, off 5.5 s after the engine); without it, the engine's
// goodbye (stopped in P) as before. Comfort's socket is read only: one {op:'get'}.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const G = require('../../apps/cluster_redline/driver-greeting'), { ComfortPower } = require('../../apps/cluster_redline/comfort-power');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caron-')), SOCK = path.join(dir, 'ctl.sock'), got = []; let peer = null;
const line = (on) => JSON.stringify({ state: { carOn: on, parked: true, seats: {}, ambient: {} } }) + '\n';
const server = net.createServer((c) => { peer = c; let b = ''; c.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { got.push(JSON.parse(b.slice(0, i))); b = b.slice(i + 1); c.write(line(true)); } }); });
server.listen(SOCK, async () => {
    try {
        // the logic alone: carOn known -> the engine's goodbye is not used; carOn on -> off: the goodbye
        G.reset(); G.setEnabled(true); G.setOptions(false, true); G.power(true, 0);   // (the greeting at the start off here: only the goodbye looked at)
        G.engine(800, true, 1000, 'D'); G.engine(0, true, 2000, 'D'); G.engine(0, true, 2100, 'P');
        assert.strictEqual(G.read(true, 2200), null, 'stopped in P with carOn known: no goodbye from the engine');
        G.engine(800, true, 5000, 'D'); G.engine(0, true, 6000, 'D'); G.power(true, 6500); G.engine(800, true, 9400, 'D');
        assert.strictEqual(G.read(true, 9500), null, 'auto start-stop (carOn stays on): no goodbye');
        G.engine(0, true, 20000, 'P'); G.power(true, 21000); assert.strictEqual(G.read(true, 21000), null);
        G.power(false, 25500); const r = G.read(true, 25600); assert(r && r.bye, 'carOn off: the goodbye'); assert.strictEqual(G.status().last.what, 'bye');
        G.power(false, 26000); G.read(true, 31000); G.power(false, 32000); assert.strictEqual(G.read(true, 32000), null, 'once');
        // the goodbye off, or settings per driver off: nothing; and the socket not wanted
        G.setOptions(false, false); assert.strictEqual(G.wantsPower(), false); G.power(true, 40000); G.power(false, 41000); assert.strictEqual(G.read(true, 41000), null);
        G.setOptions(true, true);
        // without Comfort (null): the engine's goodbye, as before
        G.reset(); G.setEnabled(true); G.setOptions(false, true); G.power(null, 0); G.engine(800, true, 1000, 'D'); G.engine(0, true, 2000, 'D'); G.engine(0, true, 2500, 'P');
        assert(G.read(true, 2600) && G.read(true, 2600).bye, 'no Comfort: the engine goodbye');
        // the socket: {op:'get'} only, the carOn pushed by Comfort
        const cp = new ComfortPower({ socketPath: SOCK }); let changes = [];
        cp.onChange = (v) => changes.push(v);
        cp.sync(true); await wait(200);
        assert.deepStrictEqual(got, [{ op: 'get' }]); assert(cp.known() && cp.carOn === true);
        peer.write(line(true)); peer.write(line(false)); await wait(100);
        assert.strictEqual(cp.carOn, false); assert.deepStrictEqual(changes, [true, false], 'a change each, not every line');
        cp.sync(true); assert.strictEqual(got.length, 1, 'nothing more sent');
        // (1.6.24) Comfort moving a seat: seatsBusy() while its job runs and 3 s after (the gateway reads wait)
        let t = 1000; const cb = new ComfortPower({ socketPath: SOCK, now: () => t });
        const seat = (job) => JSON.stringify({ state: { carOn: true, parked: true, seats: { job, moving: null }, ambient: {} } }) + '\n';
        cb.sync(true); await wait(200); assert.strictEqual(cb.seatsBusy(), false, 'idle');
        peer.write(seat('exit')); await wait(100); assert.strictEqual(cb.seatsBusy(), true, 'a job');
        t = 5000; peer.write(seat(null)); await wait(100); assert.strictEqual(cb.seatsBusy(), true, 'just done');
        t = 7999; assert.strictEqual(cb.seatsBusy(), true); t = 8001; assert.strictEqual(cb.seatsBusy(), false, '3 s after');
        cb.close(); assert.strictEqual(cb.seatsBusy(), false, 'closed: never busy');
        got.length = 1;
        cp.sync(false); assert.strictEqual(cp.known(), false);
        // no Comfort: not known, tried again only after 10 s
        let tries = 0; const none = new ComfortPower({ socketPath: path.join(dir, 'none.sock'), connect: (p) => { tries++; return net.createConnection(p); } });
        none.sync(true); await wait(100); none.sync(true); none.sync(true);
        assert.strictEqual(none.known(), false); assert.strictEqual(none.state, 'none'); assert.strictEqual(tries, 1, 'retried at most every 10 s');
        none.close();
        // the worker: Comfort's carOn into the goodbye, the socket closed on stop; Delete logs takes ar.log and power.log too
        const w = fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8');
        assert(/comfortPower\.sync\(config\.appEnabled && \(driverGreeting\.wantsPower\(\) \|\| neededAux\.has\('batteryVoltage'\) \|\| collectionKey\.brief \|\| neededAux\.has\('gearbox'\) \|\| neededAux\.has\('hvCharge'\) \|\| hvBattery\.busy \|\| powerOn \|\| .*dpf\.busy \|\| blindOn \|\| sidesOn\)\);\s*driverGreeting\.power\(comfortPower\.known\(\) \? comfortPower\.carOn : null\);/.test(w));
        assert(/comfortPower\.close\(\)/.test(w));
        assert(/if\(!seatsBusy\)batteryVoltage\.tick\(/.test(w) && /if\(!seatsBusy\)gearboxTemp\.tick\(/.test(w) && /if \(!comfortPower\.seatsBusy\(\)\) blindSpot\.tick\(/.test(w), '(1.6.24) no gateway reads while Comfort moves a seat');
        assert(/roadLog\.clear\(\['nav-probe\.log','economy\.log','ar\.log','power\.log','nav-capture\.log','message\.log','phone-check\.log','report\.txt'\]\)/.test(w), 'Delete logs: ar.log and power.log');
        const RL = require('../../apps/cluster_redline/road-log'), d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'caron-logs-'));
        ['ar.log', 'ar.log.1', 'power.log', 'power.log.1', 'road-alerts.log'].forEach((f) => fs.writeFileSync(path.join(d2, f), 'x'));
        const rl = new RL.RoadLog({ dir: d2 }); rl.clear(['nav-probe.log', 'economy.log', 'ar.log', 'power.log']);
        assert.deepStrictEqual(fs.readdirSync(d2), [], 'all deleted');
        server.close(); console.log('PASS: the goodbye by Comfort\'s carOn (not at auto start-stop, once), the engine\'s without Comfort; get only; Delete logs takes ar.log and power.log');
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
});
