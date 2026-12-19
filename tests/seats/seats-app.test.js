'use strict';
// Seats 0.12.0 (the user: Comfort as it is; per driver "driver A: ignition on -> M1, driver B: -> M2"; ignition off: exit): built as the
// Store builds it (the prepared UI template, no SDK), run on the package's own kit against a fake Comfort socket (its
// JSON-lines protocol; it records what the app sends) and a fake BMW profile (SessionManager / UserAccount).
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), net = require('net'), EventEmitter = require('events');
const repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-app-'));
const doc = JSON.parse(fs.readFileSync(path.join(repo, 'mgu-repo.json'), 'utf8'));
const entry = doc.components.find((c) => c.id === 'seats_easy_access_ko');
const spec = JSON.parse(fs.readFileSync(path.join(repo, 'apps/seats_easy_access/app.json'), 'utf8'));
assert(entry, 'in the Store list');
assert.deepStrictEqual(Object.keys(entry.requires).sort(), ['iteriodev-comfort', 'mgu-deploy'], 'Comfort from its own source; 0.15.0: the Seats helper (Get logs only) optional, not required');
assert.strictEqual(entry.version, spec.version); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(repo, entry.path, 'app.json'), 'utf8')).version, spec.version);
// the package, as the Store builds it
const out = path.join(tmp, 'out'); fs.mkdirSync(out);
const args = entry.build.args.map((a) => a.replace('{id}', entry.id).replace('{version}', spec.version).replace('{dir}', entry.path));
cp.execFileSync('node', [path.join(repo, entry.build.node)].concat(args, ['--out', out]), { cwd: repo, stdio: 'pipe' });
const tgz = path.join(out, fs.readdirSync(out)[0]), x = path.join(tmp, 'x'); fs.mkdirSync(x); cp.execFileSync('tar', ['-xzf', tgz, '-C', x]);
const js = path.join(x, 'package/javascript');
assert(fs.readFileSync(path.join(js, 'app.js')).equals(fs.readFileSync(path.join(repo, 'apps/seats_easy_access/main.js'))));
['comfort.js', 'm1.js', 'seats.js', 'screen.js', 'drivers.js', 'offexit.js', 'seatlog.js', 'helper.js'].forEach((f) => assert(fs.existsSync(path.join(js, f)), f));
const manifest = fs.readFileSync(path.join(x, 'package/manifest.json'), 'utf8');
assert(/personalization\.SessionManager/.test(manifest) && /personalization\.UserAccount/.test(manifest), 'the package may read the BMW profile');

// --- a fake Comfort
const SOCK = path.join(tmp, 'ctl.sock'), sent = [];
const car = { carOn: false, parked: true, easyExit: true, exit: false, pos: { SLV: 1000, SHV: 500 }, mem: [null, null], job: null, jobSeat: null };
function stateLine() {
    return JSON.stringify({ state: { carOn: car.carOn, parked: car.parked, settings: { easyExit: car.easyExit },
        seats: { axes: { driver: ['SLV', 'SHV'], passenger: [] }, pos: { driver: car.pos, passenger: {} }, memories: { driver: [car.mem[0], car.mem[1], null], passenger: [] },
            exit: { driver: car.exit, passenger: false }, moving: null, job: car.job, jobSeat: car.job ? car.jobSeat || 'driver' : null } } }) + '\n';
}
let shortBy = 0;
const clients = new Set(), push = () => clients.forEach((c) => c.write(stateLine()));   // as Comfort pushes every change
const server = net.createServer((c) => {
    clients.add(c); c.on('close', () => clients.delete(c));
    let buf = '';
    c.on('data', (d) => {
        buf += d; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
            const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
            if (m.op !== 'get') sent.push(m);
            if (m.op === 'exit' && m.save) { car.exit = true; car.exitPos = Object.assign({}, car.pos); }
            else if (m.op === 'exit') { car.job = 'exit'; car.jobSeat = 'driver'; setTimeout(() => { car.job = null; if (car.exitPos) car.pos = Object.assign({}, car.exitPos); }, 300); }
            if (m.op === 'set') car.easyExit = m.settings.easyExit;
            if (m.op === 'stop') { car.job = null; car.jobSeat = null; }
            if (m.op === 'memory' && m.save) car.mem[m.slot] = Object.assign({}, car.pos);
            else if (m.op === 'memory') { car.job = 'memory'; car.jobSeat = 'driver'; const t = car.mem[m.slot]; setTimeout(() => { car.job = null; car.pos = { SLV: t.SLV - shortBy, SHV: t.SHV }; shortBy = 0; }, 300); }
            c.write(stateLine());
        }
    });
});
// --- a fake BMW profile: SessionManager.currentUserAccountReference, UserAccount.name
let ref = 'acct-A'; const NAMES = { 'acct-A': '서울II잼', 'acct-B': '운전자 B' };
const signals = { hasNative: () => true, proxy: (iface, inst) => Promise.resolve({ shutdown() {},
    getValue: (f) => Promise.resolve(iface.endsWith('SessionManager') ? { value: ref } : f === 'name' ? NAMES[inst] || '' : '') }) };
// a clock the ignition logic runs on (the poll timer is real, the waits are moved forward)
let offset = 0; const now = () => Date.now() + offset;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) { const end = Date.now() + (ms || 5000); while (!fn()) { if (Date.now() > end) throw new Error('timeout: ' + what); await wait(50); } }
const ops = (from) => sent.slice(from).map((m) => m.op + (m.slot !== undefined ? m.slot : '') + (m.save ? '+' : ''));

server.listen(SOCK, async () => {
    try {
        const record = require(path.join(js, 'kit/record')), themes = require(path.join(js, 'kit/themes'));
        const Seats = require(path.join(js, 'seats')), store = {};
        const settings = { get: (k) => store[k], set: (k, v) => { store[k] = v; } };
        const dataDir = path.join(tmp, 'data'); fs.mkdirSync(dataDir);
        // a fake Seats helper (seats-helper 0.2.0): records the app's asks, answers with a page
        const HSOCK = path.join(tmp, 'helper.sock'), asks = [], doorAsks = [], occAsks = [];   // 0.15.0: no door asks any more
        // 0.15.0: Comfort's log, read by the app itself (doorlog.js)
        const CLOG = path.join(tmp, 'comfort.log'); fs.writeFileSync(CLOG, '2026-12-19T18:00:00.000Z car on (0800011202080e)\n'); const followed = [];
        const hserver = net.createServer((c) => { let b = ''; c.on('error', () => {}); c.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const m = JSON.parse(b.slice(0, i)); b = b.slice(i + 1); (m.doors ? doorAsks : m.occ !== undefined ? occAsks : asks).push(m);
            // 0.16.0 (seats-helper 0.6.0): the occupancy check's status while asked; its bytes change from the third ask
            const occ = m.occ ? { on: true, child: 'registered', error: null, catalog: true, total: 2281, found: 2, specs: 3, items: [
                { name: 'SeatInformation.seatOccupancyStatusForEachSeat', sid: '0x1030', id: '0x8001', offered: true, hex: occAsks.length < 3 ? '0000' : '0100', n: occAsks.length, at: 1 },
                { name: 'SeatBelt.statusBuckle\u0007', sid: '0x1040', id: '0x8002', offered: false, hex: 'zz', n: 0, at: 0 }] } : null;
            c.write(JSON.stringify({ t: 'seats', v: '0.2.0', page: { listening: m.logs === true, urls: m.logs ? [{ iface: 'wlan_bridge', url: 'http://192.168.5.1:18890/' }] : [] }, files: m.logs ? { 'seats.log': 100, 'comfort.log': null } : null, occ }) + '\n'); } }); });
        await new Promise((r) => hserver.listen(HSOCK, r));
        const bg = Seats.start({ app: new EventEmitter(), settings, signals, dataDir }, { socketPath: SOCK, now, helperSocket: HSOCK, comfortLog: CLOG });
        let last = null, visible = true; const hidden = [];
        const ctx = { app: new EventEmitter(), background: bg, settings, theme: () => themes.theme('dark'), log: { error(e) { throw e; } },
            canvas: (w, h) => new record.Recorder(w, h), hideButton: (id) => hidden.push(id), onLayout() {},
            ui: { isVisible: () => visible, image: (n, cv) => { last = cv; }, onVisible() {} } };
        const scr = await require(path.join(js, 'screen')).start(ctx, { language: 'ko' });
        assert(hidden.includes('BTN_M1') && hidden.includes('BTN_STOP'), 'the old bar buttons hidden');
        await until(() => bg.seats.status().comfort === 'connected' && bg.seats.status().state, 3000, 'connected');
        await until(() => bg.seats.status().driver && bg.seats.status().driver.name === '서울II잼', 4000, 'driver A and their name');
        const tap = async (key) => { await scr.render(true); const t = last.targets.find((q) => q.key === key); assert(t, key); t.run(); };
        const saved = async (what) => { await until(() => !bg.seats.saving && new RegExp(what + ' 저장했습니다').test(bg.seats.message), 3000, what); };
        // Comfort's own door-open Easy Access switched off once (ignition off moves the seat instead)
        await until(() => car.easyExit === false, 3000, 'door-open Easy Access off');
        assert.deepStrictEqual(sent.splice(0), [{ op: 'set', settings: { easyExit: false } }]);
        // 0.16.0 (the user): the move before the ignition on a door shut is a switch, off by default; on for what follows
        // 0.17.0: on by default again (doorMove; 0.16.0's saved early:false not read)
        assert.strictEqual(bg.seats.status().early, true, '0.17.0: door shut, before the ignition: on by default');
        await tap('early'); assert.strictEqual(bg.seats.status().early, false); await tap('early'); assert.strictEqual(bg.seats.status().early, true);
        assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8')).doorMove, true, 'kept');
        // the saves: exit, M1, M2 (Comfort's own memories)
        assert.strictEqual(bg.seats.status().exitKnown, false, 'nothing kept yet');
        const atSave = Object.assign({}, car.pos);
        await tap('save-exit'); await saved('하차 위치를');
        // 0.12.2: the counters at the save kept (Comfort's status gives none), so the exit move can be checked
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8')).exitAt, atSave, 'exitAt kept');
        assert.strictEqual(bg.seats.status().exitKnown, true);
        car.pos = { SLV: 3000, SHV: 520 }; await tap('save-m1'); await saved('M1을');
        car.pos = { SLV: 2000, SHV: 480 }; await tap('save-m2'); await saved('M2를');
        assert.deepStrictEqual(ops(0), ['exit+', 'memory0+', 'memory1+'], 'no Easy Access set with the exit save');
        car.parked = false; await tap('save-m2'); await until(() => !bg.seats.saving && /안 됨/.test(bg.seats.message), 3000, 'refused'); car.parked = true;
        assert.strictEqual(sent.length, 3, 'nothing saved while moving');
        // ignition off: exit position - the app's own switch (on by default), nothing sent to Comfort
        assert.strictEqual(bg.seats.status().offExit, true, 'on by default');
        await tap('off-exit'); assert.strictEqual(bg.seats.status().offExit, false);
        await tap('off-exit'); assert.strictEqual(bg.seats.status().offExit, true);
        assert.strictEqual(sent.length, 3); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8')).offExit, true);
        // ignition on, then off while standing: the exit position at once (0.11.1: the car's carOn stays on at an auto stop)
        car.carOn = true; await wait(2500); let n = sent.length;
        car.carOn = false; const offAt = Date.now();
        await until(() => sent.length === n + 1, 4000, 'exit sent'); assert.deepStrictEqual(sent[n], { op: 'exit', seat: 'driver', save: false });
        assert(Date.now() - offAt < 2500, 'sent with the first status that shows the car off');
        await until(() => bg.seats.offExit.status === 'arrived', 4000, 'at the exit position');
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8')).leftAt, car.pos, 'where the exit move left it');
        await wait(2500); assert.strictEqual(sent.length, n + 1, 'once per power-off');
        // off while still rolling: nothing
        car.carOn = true; await wait(2500);
        car.parked = false; car.carOn = false; await wait(4000); car.parked = true;
        assert.strictEqual(sent.length, n + 1, 'nothing while rolling');
        await tap('off-exit'); assert.strictEqual(bg.seats.status().offExit, false, 'off for the ignition-on cycles below');
        // choices: nobody chose anything -> nothing armed
        assert.strictEqual(bg.seats.move.armed(), false);
        await tap('choice-m1'); assert.strictEqual(bg.seats.status().driver.choice, 'm1');
        ref = 'acct-B'; await until(() => bg.seats.status().driver && bg.seats.status().driver.name === '운전자 B', 4000, 'driver B');
        assert.strictEqual(bg.seats.status().driver.choice, 'none', 'a new driver starts with none');
        await tap('choice-m2'); assert.strictEqual(bg.seats.status().driver.choice, 'm2');
        const kept = JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8'));
        assert.deepStrictEqual(Object.keys(kept.drivers).map((id) => kept.drivers[id].choice).sort(), ['m1', 'm2']);
        assert(!/acct-/.test(JSON.stringify(kept)), 'the profile reference kept only as a hash');
        assert.strictEqual(kept.order.length, 2, 'both drivers in the recent list');
        // hidden screen: the profile is not read (until an ignition move is prepared)
        visible = false; bg.seats.setShown(false);
        // the seat at pos through the power-off (0.12.0: where it was left); keyPos: moved while off (the car's key memory)
        const cycle = async (who, pos, keyPos) => {
            car.pos = pos; await wait(2500); followed.push(['on', bg.seats.doorLog.following()]); car.carOn = false; await wait(2500); assert.strictEqual(store.m1OffSeen, true, 'off seen while parked');
            followed.push(['off', bg.seats.doorLog.following()]);
            if (followed.length === 2) { fs.appendFileSync(CLOG, new Date().toISOString() + ' driver door open\n'); await wait(700); }
            if (keyPos) car.pos = keyPos;
            ref = who; car.carOn = true;
            await until(() => bg.seats.move.status === 'waiting', 3000, 'power-on seen');
        };
        car.carOn = true; await wait(2500);   // on, so each cycle below starts with a power-off seen
        // driver A: ignition on -> M1
        n = sent.length;
        await cycle('acct-A', { SLV: 1000, SHV: 500 });
        await wait(2500); assert.strictEqual(sent.length, n, 'nothing before 8 s');
        offset += 9000; await until(() => sent.length === n + 1, 8000, 'A: recall sent'); assert.deepStrictEqual(sent[n], { op: 'memory', seat: 'driver', slot: 0, save: false });
        await until(() => bg.seats.move.status === 'arrived', 5000, 'A arrived'); assert.strictEqual(bg.seats.move.who, '서울II잼');
        await wait(2500); assert.strictEqual(sent.length, n + 1, 'one move per power cycle');
        // driver B: ignition on -> M2, short the first time -> one retry
        n = sent.length; await cycle('acct-B', { SLV: 1000, SHV: 500 }); shortBy = 300;
        offset += 9000; await until(() => sent.length === n + 2, 10000, 'B: M2 and one retry');
        assert.deepStrictEqual(ops(n), ['memory1', 'memory1']); await until(() => bg.seats.move.status === 'arrived', 5000, 'B arrived');
        // a guest: nothing moves
        n = sent.length; await cycle('', { SLV: 1000, SHV: 500 }); offset += 9000; await wait(2500);
        assert.strictEqual(bg.seats.move.status, 'waiting', 'guest: still waiting for a profile'); offset += 60000;
        await until(() => bg.seats.move.status === 'cancelled', 5000, 'guest: given up');
        assert.strictEqual(sent.length, n, 'guest: nothing sent');
        // driver A again, Comfort's own way back running: stopped, M1 instead
        n = sent.length; await cycle('acct-A', { SLV: 1500, SHV: 500 }); await wait(3000); car.job = 'back'; car.jobSeat = 'driver';
        await until(() => sent.length === n + 1, 4000, 'way back stopped'); assert.deepStrictEqual(sent[n], { op: 'stop' });
        offset += 9000; await until(() => sent.length === n + 2, 8000, 'M1 after the stop'); assert.deepStrictEqual(ops(n + 1), ['memory0']);
        await until(() => bg.seats.move.status === 'arrived', 5000, 'arrived after the stop');
        // 0.11.2 (the user: the seat went back and forth): Comfort's way back starts with the power-on (it moves 2 s later);
        // the same driver as last time is known at once, so the stop goes before it moves
        n = sent.length; car.pos = { SLV: 1500, SHV: 500 }; await wait(2500); car.carOn = false; await wait(2500); offset += 60000;   // parked a while: the driver read before is stale
        car.job = 'back'; car.jobSeat = 'driver'; car.carOn = true; const onAt2 = Date.now(); push();
        await until(() => sent.length === n + 1, 3000, 'early stop'); assert.deepStrictEqual(sent[n], { op: 'stop' });
        assert(Date.now() - onAt2 < 1500, 'stopped within Comfort\'s 2 s settle: ' + (Date.now() - onAt2) + ' ms');
        offset += 9000; await until(() => sent.length === n + 2, 8000, 'M1 after the early stop'); assert.deepStrictEqual(ops(n + 1), ['memory0']);
        await until(() => bg.seats.move.status === 'arrived', 5000, 'arrived after the early stop');
        // the passenger's way back is never stopped
        car.job = 'back'; car.jobSeat = 'passenger'; await wait(2500); assert.strictEqual(sent.length, n + 2, 'passenger left alone'); car.job = null; car.jobSeat = null;
        // 0.12.0 (the user: another key moved the seat, then the ignition move took it somewhere odd): moved since the
        // power-off -> left where it is
        n = sent.length; await cycle('acct-A', { SLV: 1500, SHV: 500 }, { SLV: 2400, SHV: 610 });
        offset += 9000; await until(() => bg.seats.move.status === 'moved', 5000, 'moved: left there'); await wait(1500);
        assert.strictEqual(sent.length, n, 'nothing sent when the key memory moved the seat');
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8')).leftAt, { SLV: 1500, SHV: 500 }, 'where it was left, kept');
        // driver B chose none: Comfort's way back left alone, nothing sent
        visible = true; bg.seats.setShown(true); ref = 'acct-B'; await until(() => bg.seats.status().driver && bg.seats.status().driver.name === '운전자 B', 4000, 'B shown');
        await tap('choice-none'); visible = false; bg.seats.setShown(false);
        n = sent.length; await cycle('acct-B', { SLV: 1500, SHV: 500 }); await wait(3000); car.job = 'back'; car.jobSeat = 'driver'; await wait(2500);
        assert.strictEqual(sent.length, n, 'none: way back left alone'); car.job = null; car.jobSeat = null;
        offset += 9000; await until(() => bg.seats.move.status === 'skipped', 5000, 'skipped'); assert.strictEqual(sent.length, n);
        // 0.12.0: seats.log - what Comfort reported, what was sent and why, the moves' status, the driver read
        const logged = fs.readFileSync(path.join(dataDir, 'seats.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
        assert(logged.some((l) => l.k === 'door' && l.driver === 'open'), '0.15.0: the door from Comfort\'s log, read by the app');
        assert(followed.every((f) => f[1] === (f[0] === 'off')), '0.15.0: the log followed only with the car off: ' + JSON.stringify(followed));
        ['state', 'pos', 'send', 'move', 'off', 'driver'].forEach((k) => assert(logged.some((l) => l.k === k), 'seats.log has ' + k));
        assert(logged.some((l) => l.k === 'send' && l.m.op === 'exit' && l.m.save === false && l.off === 'sent'), 'the exit move, with why');
        assert(logged.some((l) => l.k === 'send' && l.m.op === 'stop'), 'the stop of the way back');
        assert(logged.some((l) => l.k === 'state' && l.job === 'back'), 'Comfort\'s way back seen');
        assert(!logged.some((l) => l.k === 'send' && l.m.op === 'get'), 'not the status asks');
        assert(!/acct-|서울|운전자 B/.test(JSON.stringify(logged)), 'no profile reference or name');
        // 0.12.0: Get logs - the helper asked once a second with the data folder, its page's address shown; off: told so
        visible = true; bg.seats.setShown(true);
        assert.strictEqual(bg.seats.status().logs.on, false, 'off at start'); assert.strictEqual(asks.length, 0, 'no logs asked while off');
        assert.strictEqual(doorAsks.length, 0, '0.15.0: the helper is not asked for the door');
        await tap('logs'); await until(() => asks.length >= 2, 4000, 'asked once a second');
        assert.deepStrictEqual(asks[0], { t: 'cmd', logs: true, dir: dataDir });
        await until(() => bg.seats.status().logs.page && bg.seats.status().logs.page.listening, 3000, 'the page');
        await scr.render(true); assert(last.targets.some((t) => t.key === 'logs'), 'the switch drawn');
        // 0.12.2 (the user): Delete logs - two taps within 4 s; seats.log removed, Comfort's log asked for from now on
        const slog = path.join(dataDir, 'seats.log'); assert(fs.existsSync(slog));
        await tap('logs-clear'); assert(fs.existsSync(slog), 'one tap: nothing deleted');
        const before = Date.now(); await tap('logs-clear');
        assert(!fs.existsSync(slog), 'seats.log removed'); assert(/기록을 지웠습니다/.test(bg.seats.message));
        const ls = JSON.parse(fs.readFileSync(path.join(dataDir, 'drivers.json'), 'utf8')).logsSince; assert(ls >= before && ls <= Date.now());
        await until(() => asks[asks.length - 1].since === ls, 3000, 'since asked'); assert.deepStrictEqual(asks[asks.length - 1], { t: 'cmd', logs: true, dir: dataDir, since: ls });
        await tap('logs'); await until(() => asks[asks.length - 1].logs === false, 2000, 'told off'); assert.deepStrictEqual(asks[asks.length - 1], { t: 'cmd', logs: false }); assert.strictEqual(bg.seats.status().logs.on, false);
        const n2 = asks.length; await wait(1500); assert.strictEqual(asks.length, n2, 'nothing asked once off');
        // 0.16.0: the door switch off: the door no longer followed with the car off, a door line moves nothing
        const offState = Object.assign({}, bg.seats.comfort.state, { carOn: false, parked: true });
        const armed = bg.seats.move.armed, seen = store.m1OffSeen; bg.seats.move.armed = () => true; store.m1OffSeen = true;
        assert.strictEqual(bg.seats.doorsWanted(offState), true);
        await tap('early'); assert.strictEqual(bg.seats.status().early, false); assert.strictEqual(bg.seats.doorsWanted(offState), false, 'switch off: not followed');
        bg.seats.move.armed = armed; store.m1OffSeen = seen;
        const mv = bg.seats.move.door; let doorMoves = 0; bg.seats.move.door = function () { doorMoves++; return mv.apply(this, arguments); };
        bg.seats.doorLog.emit('door', { driver: 'closed', at: 1, off: 1, on: 0, closes: 2, opened: 0, standby: 0 });
        assert.strictEqual(doorMoves, 0, 'switch off: a door line moves nothing'); bg.seats.move.door = mv;
        // 0.16.0 (seats-helper 0.6.0): Occupancy check - asked once a second, the door followed meanwhile, the values shown and
        // their changes (not their counts) in seats.log; Get logs turned off by it; off: told so
        await tap('logs'); assert.strictEqual(bg.seats.status().logs.on, true);
        await tap('occ'); assert.strictEqual(bg.seats.status().occ.on, true); assert.strictEqual(bg.seats.status().logs.on, false, 'Get logs off');
        await until(() => occAsks.filter((a) => a.occ).length >= 4, 6000, 'occ asked once a second'); assert.deepStrictEqual(occAsks.find((a) => a.occ), { t: 'cmd', occ: true });
        assert.strictEqual(bg.seats.doorLog.following(), true, 'the door followed during the check');
        await until(() => { const c = bg.seats.status().occ.check; return c && c.items[0].hex === '0100'; }, 3000, 'the values');
        const oc = bg.seats.status().occ.check; assert.strictEqual(oc.items[1].hex, null, 'bad bytes dropped'); assert(!/\u0007/.test(oc.items[1].name), 'control characters cleaned');
        await scr.render(true); assert(last.targets.some((t) => t.key === 'occ'), 'the check button');
        const olog = fs.readFileSync(path.join(dataDir, 'seats.log'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
        const occLines = olog.filter((l) => l.k === 'occ' && l.sid === '0x1030');
        assert.deepStrictEqual(occLines.map((l) => l.hex), ['0000', '0100'], 'only the changes logged: ' + JSON.stringify(occLines));
        assert(olog.some((l) => l.k === 'occCheck' && l.on === true) && olog.some((l) => l.k === 'occCheck' && l.total === 2281), 'the check start logged');
        await tap('occ'); await until(() => occAsks[occAsks.length - 1].occ === false, 2000, 'occ told off'); assert.strictEqual(bg.seats.status().occ.on, false);
        assert.strictEqual(bg.seats.status().occ.check, null);
        visible = false; bg.seats.setShown(false); hserver.close();
        // only the allowed commands ever left the app
        assert(sent.every((m) => ['exit', 'set', 'memory', 'stop'].indexOf(m.op) >= 0));
        assert(!sent.some((m) => m.op === 'exit' && !m.save && sent.indexOf(m) > n), 'switched off: no exit on ignition off');
        visible = true; await scr.render(true);
        scr.close(); bg.close();
        // 0.9.2's one switch on: the first driver recognised gets M1
        const d2 = path.join(tmp, 'data2'); fs.mkdirSync(d2); ref = 'acct-A';
        fs.writeFileSync(path.join(d2, 'drivers.json'), JSON.stringify({ drivers: {}, order: [], early: false }));   // 0.16.0's saved default
        const st2 = { ignitionM1: true }, mig = Seats.start({ app: new EventEmitter(), settings: { get: (k) => st2[k], set: (k, v) => { st2[k] = v; } }, signals, dataDir: d2 }, { socketPath: SOCK, now });
        assert.strictEqual(mig.seats.move.armed(), true, 'armed before the driver is known'); assert.strictEqual(mig.seats.status().early, true, '0.17.0: 0.16.0\'s early:false not kept'); mig.seats.setShown(true);
        await until(() => mig.seats.status().driver && mig.seats.status().driver.choice === 'm1', 4000, 'migrated to the first driver'); mig.close();
        // no Comfort: said so
        const lone = Seats.start({ app: new EventEmitter() }, { socketPath: path.join(tmp, 'nowhere.sock') });
        await until(() => lone.seats.status().comfort === 'missing', 3000, 'missing'); lone.close();
        server.close(); fs.rmSync(tmp, { recursive: true, force: true });
        console.log('PASS: Seats 0.17.0: the Store package saves the exit position, M1 and M2, moves to the exit position on ignition off (at once, standing; switchable), and moves each driver (BMW profile) to their choice on ignition (8 s, one retry; Comfort way back stopped before it moves; a seat moved since the power-off left there; guest and none left alone; the door asked for only with the car off; 0.16.0: the door-shut move a switch and the occupancy check; 0.17.0: the switch on by default)');
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
});
