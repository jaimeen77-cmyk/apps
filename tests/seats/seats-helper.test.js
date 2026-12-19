'use strict';
// seats-helper 0.2.0 (Seats 0.12.0; the user: "the Seats app's log from the Seats app"): log download only. While the
// app asks once a second with its data folder, a page on its port (one firewall rule of its own) gives seats.log from
// that folder and Comfort's comfort.log, each with its older part first, read only, no link followed; 5 s without an
// ask closes the page and takes the rule off. A folder that is not an app's data folder is not taken.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), net = require('net'), http = require('http');
const repo = path.join(__dirname, '../..'), H = path.join(repo, 'native/seats-helper');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-helper-'));
const appData = path.join(tmp, 'oap', 'oap_12212', 'data'), comfortDir = path.join(tmp, 'comfort');
fs.mkdirSync(path.join(tmp, 'oap')); fs.mkdirSync(path.join(tmp, 'oap', 'oap_12212')); fs.mkdirSync(appData); fs.mkdirSync(comfortDir);
fs.writeFileSync(path.join(appData, 'seats.log.1'), '{"k":"old"}\n'); fs.writeFileSync(path.join(appData, 'seats.log'), '{"k":"send"}\n');
fs.writeFileSync(path.join(comfortDir, 'comfort.log'), 'back driver: "done"\n');
// nft stand-in: records its calls, lists one rule of ours
const nftLog = path.join(tmp, 'nft.log'), nft = path.join(tmp, 'nft');
fs.writeFileSync(nft, '#!/bin/sh\necho "$@" >> ' + nftLog + '\nif [ "$1" = "-a" ]; then echo \'ip saddr { 10.0.0.0/8 } tcp dport 18891 accept comment "seats-helper-share" # handle 7\'; fi\n', { mode: 0o755 });
// seats-someip stand-in (0.4.0): registers, the occupancy service offered, one value, a second one a little later
const someip = path.join(tmp, 'seats-someip'), someipArgs = path.join(tmp, 'someip.args');
fs.writeFileSync(someip, '#!/bin/sh\necho "$@" > ' + someipArgs + '\necho ok\necho "av 0x1030 1 1"\necho "ev 0x1030 0x8001 0001000000"\nsleep 0.5\necho "ev 0x1030 0x8001 0101000000"\ncat > /dev/null\n', { mode: 0o755 });
Object.assign(process.env, { SEATS_SOMEIP: someip, SEATS_HELPER_DIR: path.join(tmp, 'run'), SEATS_PORT: '18891', SEATS_COMFORT_LOG: path.join(comfortDir, 'comfort.log'),
    SEATS_DIR_OK: '^' + path.join(tmp, 'oap').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/oap_\\d+/data$', SEATS_NFT: nft });
const helper = require(path.join(H, 'seats-helper'));
const get = (u) => new Promise((res, rej) => http.get('http://127.0.0.1:18891' + u, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => res({ code: r.statusCode, body: b, type: r.headers['content-disposition'] })); }).on('error', rej));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    try {
        assert.strictEqual(helper.VERSION, '0.4.0');
        const server = helper.serveSocket(); await wait(200);
        const c = net.createConnection(path.join(tmp, 'run', 'seats.sock')); let got = '';
        c.setEncoding('utf8'); c.on('data', (d) => { got += d; });
        await wait(200);
        const first = JSON.parse(got.split('\n')[0]); assert.strictEqual(first.t, 'seats'); assert.strictEqual(first.page.listening, false, 'no page until asked');
        // a folder that is not an app's: not taken (seats.log not found), the page still opens
        c.write(JSON.stringify({ t: 'cmd', logs: true, dir: '/etc' }) + '\n'); await wait(300);
        assert.strictEqual((await get('/seats.log')).code, 404, 'not from /etc');
        c.write(JSON.stringify({ t: 'cmd', logs: true, dir: appData }) + '\n'); await wait(300);
        let r = await get('/'); assert(/seats\.log 받기/.test(r.body) && /comfort\.log 받기/.test(r.body), r.body);
        r = await get('/seats.log'); assert.strictEqual(r.body, '{"k":"old"}\n{"k":"send"}\n', 'the older part first'); assert(/attachment/.test(r.type));
        r = await get('/comfort.log'); assert.strictEqual(r.body, 'back driver: "done"\n');
        // 0.2.1: Delete logs - with since, comfort.log from then on (a line without a time goes with the one before); the file kept
        const cl = path.join(comfortDir, 'comfort.log'), was = fs.readFileSync(cl, 'utf8');
        fs.writeFileSync(cl, '2026-12-19T16:00:00.000Z old\n  more old\n2026-12-19T16:30:00.000Z new\n  more new\n');
        c.write(JSON.stringify({ t: 'cmd', logs: true, dir: appData, since: Date.parse('2026-12-19T16:10:00Z') }) + '\n'); await wait(300);
        r = await get('/comfort.log'); assert.strictEqual(r.body, '2026-12-19T16:30:00.000Z new\n  more new\n');
        assert(/16:00:00.000Z old/.test(fs.readFileSync(cl, 'utf8')), 'Comfort\'s file left as it is');
        c.write(JSON.stringify({ t: 'cmd', logs: true, dir: appData }) + '\n'); await wait(300);
        r = await get('/comfort.log'); assert(/old/.test(r.body), 'no since: all of it');
        fs.writeFileSync(cl, was);
        assert.strictEqual((await get('/../../etc/passwd')).code, 404);
        // 0.3.0 (Seats 0.13.0): the driver door from comfort.log while asked ({doors:true}); the lines already there give
        // the state to start from (no change told for them), new lines told at once; the file never changed
        fs.writeFileSync(cl, ['2026-12-19T17:00:00.000Z car on (0800011202080e)', '2026-12-19T17:10:00.000Z car off (0c000112020c0e)',
            '2026-12-19T17:10:05.000Z driver door open', '2026-12-19T17:10:05.030Z car standby, nobody in the car (0300010201030e)',
            '2026-12-19T17:10:09.000Z driver door closed', ''].join('\n'));
        const lines = () => got.trim().split('\n').map((l) => JSON.parse(l)), doorNow = () => lines().pop().door;
        c.write(JSON.stringify({ t: 'cmd', doors: true }) + '\n'); await wait(400);
        const T = (s) => Date.parse('2026-12-19T' + s + 'Z');
        assert.deepStrictEqual(doorNow(), { driver: 'closed', at: T('17:10:09.000'), off: T('17:10:00.000'), on: T('17:00:00.000'), closes: 1, opened: T('17:10:05.000'), standby: T('17:10:05.030') });
        // 0.4.0: the seat occupancy (seats-someip, subscribe only) while the door is followed, its raw bytes
        await wait(800); let oc = lines().pop().occ;
        assert.strictEqual(fs.readFileSync(someipArgs, 'utf8').trim(), '0x1030:1:1:1:0x8001:f', 'SeatInformation.seatOccupancyStatusForEachSeat, a field');
        assert.strictEqual(oc.offered, true); assert.strictEqual(oc.hex, '0101000000'); assert.strictEqual(oc.n, 2);
        const n0 = lines().length;
        fs.appendFileSync(cl, '2026-12-19T17:40:00.000Z driver door open\n2026-12-19T17:40:00.040Z car residing (0500090200050e)\n'); await wait(500);
        assert(lines().length > n0, 'told at once'); assert.strictEqual(doorNow().driver, 'open');
        fs.appendFileSync(cl, '2026-12-19T17:40:04.000Z driver door closed\n'); await wait(500);
        assert.deepStrictEqual(doorNow(), { driver: 'closed', at: T('17:40:04.000'), off: T('17:10:00.000'), on: T('17:00:00.000'), closes: 2, opened: T('17:40:00.000'), standby: T('17:10:05.030') });
        fs.appendFileSync(cl, '2026-12-19T17:40:10.000Z car on (0800011202080e)\n2026-12-19T17:40:10.000Z driver door closed, car on\n'); await wait(500);
        assert.strictEqual(doorNow().closes, 2, 'not counted with the car on'); assert.strictEqual(doorNow().on, T('17:40:10.000'));
        // not asked for 5 s: no longer followed
        await wait(5600); assert.strictEqual(helper.door.timer, null); assert.strictEqual(doorNow(), null);
        assert.strictEqual(lines().pop().occ, null, 'the occupancy reader stopped with it'); assert.strictEqual(helper.occ.child, null);
        fs.writeFileSync(cl, was);
        c.write(JSON.stringify({ t: 'cmd', logs: true, dir: appData }) + '\n'); await wait(300);   // the page again
        // a link is not followed
        fs.unlinkSync(path.join(comfortDir, 'comfort.log')); fs.symlinkSync('/etc/hostname', path.join(comfortDir, 'comfort.log'));
        assert.strictEqual((await get('/comfort.log')).code, 404, 'a link is not read');
        assert(/insert rule ip filter input ip saddr .* tcp dport 18891 accept comment "seats-helper-share"/.test(fs.readFileSync(nftLog, 'utf8')), 'the firewall rule');
        // the status the app shows: the addresses and the sizes
        await wait(1100); const m = JSON.parse(got.trim().split('\n').pop());
        assert.strictEqual(m.page.listening, true); assert.strictEqual(m.files['seats.log'], 25); assert.strictEqual(m.files['comfort.log'], null);
        // not asked for 5 s: closed, the rule taken off
        await wait(6200);
        assert.strictEqual(helper.page.server, null, 'closed when no longer asked');
        assert(/delete rule ip filter input handle 7/.test(fs.readFileSync(nftLog, 'utf8')), 'the rule taken off');
        // asked again, then {logs:false}: closed at once
        c.write(JSON.stringify({ t: 'cmd', logs: true, dir: appData }) + '\n'); await wait(300); assert(helper.page.server);
        c.write(JSON.stringify({ t: 'cmd', logs: false }) + '\n'); await wait(300); assert.strictEqual(helper.page.server, null);
        // the component: one file, no SOME/IP reader any more; nothing of redline-lead or Comfort's code
        const comp = JSON.parse(fs.readFileSync(path.join(H, 'component.json'), 'utf8'));
        assert.strictEqual(comp.version, '0.4.0'); assert.deepStrictEqual(comp.files.map((f) => f.path), ['seats-helper.js', 'seats-someip']);
        assert.strictEqual(comp.files[1].mode, '0755'); assert(fs.statSync(path.join(H, 'seats-someip')).size > 10000, 'the reader binary');
        assert(!fs.readdirSync(H).some((f) => /hmictl/i.test(f)) && !/hmictl'|"hmictl|\/hmictl/.test(fs.readFileSync(path.join(H, 'seats-helper.js'), 'utf8')), 'nothing of Comfort\'s hmictl');
        assert(!/require\(['"][^'"]*(redline|comfort|someip)/.test(fs.readFileSync(path.join(H, 'seats-helper.js'), 'utf8')));
        const entry = JSON.parse(fs.readFileSync(path.join(repo, 'mgu-repo.json'), 'utf8')).components.find((x) => x.id === 'seats-helper');
        assert.strictEqual(entry.version, comp.version, 'the Store list');
        c.destroy(); server.close(); helper.pageOff();
        fs.rmSync(tmp, { recursive: true, force: true });
        console.log('PASS: seats-helper 0.4.0 (seat occupancy via its own seats-someip, raw; 0.3.0 the driver door from comfort.log while asked; 0.2.1 Delete logs: comfort.log from since on): seats.log (the app\'s folder only) and comfort.log on a page while asked, older part first, no link followed, its firewall rule on and off');
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
})();
