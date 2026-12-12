'use strict';
// Seats 0.9.2 (the user: use Comfort as it is; the app only saves the exit position and calls M1 on ignition):
// built as the Store builds it (the prepared UI template, no SDK), run on the package's own kit against a fake
// Comfort socket that answers like Comfort's JSON-lines protocol and records what the app sends.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), net = require('net'), EventEmitter = require('events');
const repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-app-'));
const doc = JSON.parse(fs.readFileSync(path.join(repo, 'mgu-repo.json'), 'utf8'));
const entry = doc.components.find((c) => c.id === 'seats_easy_access_ko');
const spec = JSON.parse(fs.readFileSync(path.join(repo, 'apps/seats_easy_access/app.json'), 'utf8'));
assert(entry, 'in the Store list');
assert.deepStrictEqual(Object.keys(entry.requires).sort(), ['iteriodev-comfort', 'mgu-deploy'], 'Comfort from its own source, no seats-helper');
assert.strictEqual(entry.version, spec.version); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(repo, entry.path, 'app.json'), 'utf8')).version, spec.version);
// the package, as the Store builds it
const out = path.join(tmp, 'out'); fs.mkdirSync(out);
const args = entry.build.args.map((a) => a.replace('{id}', entry.id).replace('{version}', spec.version).replace('{dir}', entry.path));
cp.execFileSync('node', [path.join(repo, entry.build.node)].concat(args, ['--out', out]), { cwd: repo, stdio: 'pipe' });
const tgz = path.join(out, fs.readdirSync(out)[0]), x = path.join(tmp, 'x'); fs.mkdirSync(x); cp.execFileSync('tar', ['-xzf', tgz, '-C', x]);
const js = path.join(x, 'package/javascript');
assert(fs.readFileSync(path.join(js, 'app.js')).equals(fs.readFileSync(path.join(repo, 'apps/seats_easy_access/main.js'))));
['comfort.js', 'm1.js', 'seats.js', 'screen.js'].forEach((f) => assert(fs.existsSync(path.join(js, f)), f));
assert(!/seats-helper|seats\.sock/.test(fs.readFileSync(path.join(js, 'seats.js'), 'utf8')), 'no seats-helper');

// --- a fake Comfort
const SOCK = path.join(tmp, 'ctl.sock'), sent = [];
const car = { carOn: false, parked: true, easyExit: false, exit: false, pos: { SLV: 1000, SHV: 500 }, m1: { SLV: 3000, SHV: 520 }, job: null, moveTo: null };
function stateLine() {
    return JSON.stringify({ state: { carOn: car.carOn, parked: car.parked, settings: { easyExit: car.easyExit },
        seats: { axes: { driver: ['SLV', 'SHV'], passenger: [] }, pos: { driver: car.pos, passenger: {} }, memories: { driver: [car.m1, null, null], passenger: [] },
            exit: { driver: car.exit, passenger: false }, moving: null, job: car.job, jobSeat: car.job ? car.jobSeat || 'driver' : null } } }) + '\n';
}
let shortBy = 0;
const server = net.createServer((c) => {
    let buf = '';
    c.on('data', (d) => {
        buf += d; let i;
        while ((i = buf.indexOf('\n')) >= 0) {
            const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1);
            if (m.op !== 'get') sent.push(m);
            if (m.op === 'exit' && m.save) car.exit = true;
            if (m.op === 'set') car.easyExit = m.settings.easyExit;
            if (m.op === 'stop') { car.job = null; car.jobSeat = null; }
            if (m.op === 'memory' && m.save) { car.m1 = Object.assign({}, car.pos); c.write(stateLine()); continue; }
            if (m.op === 'memory') { car.job = 'memory'; setTimeout(() => { car.job = null; car.pos = { SLV: car.m1.SLV - shortBy, SHV: car.m1.SHV }; shortBy = 0; }, 300); }
            c.write(stateLine());
        }
    });
});
// a clock the M1 logic runs on (the poll timer is real, the waits are moved forward)
let offset = 0; const now = () => Date.now() + offset;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) { const end = Date.now() + (ms || 5000); while (!fn()) { if (Date.now() > end) throw new Error('timeout: ' + what); await wait(50); } }

server.listen(SOCK, async () => {
    try {
        const record = require(path.join(js, 'kit/record')), themes = require(path.join(js, 'kit/themes'));
        const Seats = require(path.join(js, 'seats')), store = {};
        const settings = { get: (k) => store[k], set: (k, v) => { store[k] = v; } };
        const bg = Seats.start({ app: new EventEmitter(), settings }, { socketPath: SOCK, now });
        let last = null; const hidden = [];
        const ctx = { app: new EventEmitter(), background: bg, settings, theme: () => themes.theme('dark'), log: { error(e) { throw e; } },
            canvas: (w, h) => new record.Recorder(w, h), hideButton: (id) => hidden.push(id), onLayout() {},
            ui: { isVisible: () => true, image: (n, cv) => { last = cv; }, onVisible() {} } };
        const scr = await require(path.join(js, 'screen')).start(ctx, { language: 'ko' });
        assert(hidden.includes('BTN_M1') && hidden.includes('BTN_STOP'), 'the old bar buttons hidden');
        await until(() => bg.seats.status().comfort === 'connected' && bg.seats.status().state, 3000, 'connected');
        const tap = (key) => { const t = last.targets.find((q) => q.key === key); assert(t, key); t.run(); };
        await scr.render(true);
        // 1. the exit position: saved, Comfort's Easy Access switched on
        tap('save-exit'); await until(() => !bg.seats.saving && /저장했습니다/.test(bg.seats.message), 3000, 'saved');
        assert.deepStrictEqual(sent.slice(0, 2), [{ op: 'exit', seat: 'driver', save: true }, { op: 'set', settings: { easyExit: true } }]);
        // not while driving
        car.parked = false; tap('save-exit'); await until(() => !bg.seats.saving && /안 됨/.test(bg.seats.message), 3000, 'refused'); car.parked = true;
        assert.strictEqual(sent.length, 2, 'nothing sent while moving');
        // 2. ignition M1: off by default -> nothing
        assert.strictEqual(bg.seats.m1.enabled(), false);
        tap('ignition-m1'); assert.strictEqual(bg.seats.m1.enabled(), true);
        await wait(2500); assert.strictEqual(store.m1OffSeen, true, 'off seen while parked');
        car.carOn = true; await until(() => bg.seats.m1.status === 'waiting', 3000, 'power-on seen');
        await wait(2500); assert.strictEqual(sent.length, 2, 'nothing before 8 s');
        offset += 9000; await until(() => sent.length === 3, 5000, 'M1 sent');
        assert.deepStrictEqual(sent[2], { op: 'memory', seat: 'driver', slot: 0, save: false });
        await until(() => bg.seats.m1.status === 'arrived', 5000, 'arrived');
        // again on: once per power cycle only
        await wait(2500); assert.strictEqual(sent.length, 3, 'one recall per power cycle');
        // next cycle: short the first time -> one retry, never a third
        car.carOn = false; await wait(2500); car.pos = { SLV: 0, SHV: 520 }; car.carOn = true; shortBy = 300;
        await until(() => bg.seats.m1.status === 'waiting', 3000, 'second power-on'); offset += 9000;
        await until(() => sent.length === 5, 8000, 'retry sent'); await until(() => bg.seats.m1.status === 'arrived', 5000, 'arrived after retry');
        // a cycle where the seat already is at M1 (Comfort's own way back took it there): nothing sent
        car.carOn = false; await wait(2500); car.carOn = true;
        await until(() => bg.seats.m1.status === 'waiting', 3000, 'third power-on'); offset += 9000;
        await until(() => bg.seats.m1.status === 'already', 5000, 'already there'); assert.strictEqual(sent.length, 5);
        // 0.9.1: Comfort's own way back (door shut, car on) is stopped and M1 called instead
        car.carOn = false; await wait(2500); car.pos = { SLV: 1500, SHV: 500 }; car.carOn = true; car.job = 'back';
        await until(() => sent.length === 6, 4000, 'way back stopped'); assert.deepStrictEqual(sent[5], { op: 'stop' });
        assert.strictEqual(sent.filter((m) => m.op === 'memory').length, 3, 'no M1 before 8 s');
        offset += 9000; await until(() => sent.length === 7, 8000, 'M1 after the stop'); assert.strictEqual(sent[6].op, 'memory');
        await until(() => bg.seats.m1.status === 'arrived', 5000, 'arrived after the stop');
        // a way back that starts after M1 was done (the door shut late): stopped, M1 again
        car.job = 'back'; car.pos = { SLV: 1200, SHV: 500 };
        await until(() => sent.length === 9, 8000, 'late way back: stop and M1'); assert.deepStrictEqual(sent.slice(7).map((m) => m.op), ['stop', 'memory']);
        await until(() => bg.seats.m1.status === 'arrived', 5000, 'arrived again');
        // the passenger's way back is never stopped
        car.job = 'back'; car.jobSeat = 'passenger'; await wait(2500); assert.strictEqual(sent.length, 9, 'passenger left alone'); car.job = null; car.jobSeat = null;
        // ignition M1 off: Comfort's way back left alone
        tap('ignition-m1'); car.carOn = false; await wait(2500); car.carOn = true; car.job = 'back'; await wait(2500);
        assert.strictEqual(sent.length, 9, 'option off: nothing stopped'); car.job = null;
        // 0.9.2: M1 is Comfort's own, saved from the app
        car.pos = { SLV: 2222, SHV: 480 }; const n0 = sent.length; tap('save-m1');
        await until(() => !bg.seats.saving && /M1을 저장했습니다/.test(bg.seats.message), 3000, 'M1 saved');
        assert.deepStrictEqual(sent[n0], { op: 'memory', seat: 'driver', slot: 0, save: true }); assert.deepStrictEqual(car.m1, { SLV: 2222, SHV: 480 });
        car.parked = false; tap('save-m1'); await until(() => !bg.seats.saving && /안 됨/.test(bg.seats.message), 3000, 'M1 save refused'); car.parked = true;
        assert.strictEqual(sent.length, n0 + 1, 'no M1 save while moving');
        // only the allowed commands ever left the app
        assert(sent.every((m) => ['exit', 'set', 'memory', 'stop'].indexOf(m.op) >= 0));
        await scr.render(true);
        // no Comfort: said so
        const lone = Seats.start({ app: new EventEmitter() }, { socketPath: path.join(tmp, 'nowhere.sock') });
        await until(() => lone.seats.status().comfort === 'missing', 3000, 'missing'); lone.close();
        scr.close(); bg.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true });
        console.log('PASS: Seats 0.9.2: the Store package saves the exit position and saves M1 (kept by Comfort) and calls it once per ignition through Comfort (8 s, one retry, none when already there; the driver way back stopped for M1)');
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
});
