'use strict';
// seats-helper 0.2.0 (Seats 0.12.0; the user: "the Seats app's log from the Seats app"): log download only. While the
// app asks once a second with its data folder, a page on its port (one firewall rule of its own) gives seats.log from
// that folder and Comfort's comfort.log, each with its older part first, read only, no link followed; 5 s without an
// ask closes the page and takes the rule off. A folder that is not an app's data folder is not taken.
// 0.6.0 (Seats 0.16.0): the seat occupancy check - while asked, the catalog's occupancy and belt interfaces (and always
// SeatInformation 0x1030) subscribed by seats-someip; their offered state and last bytes in the status; 5 s without an ask
// or {occ:false} stops it.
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
// 0.6.0: a catalog and a seats-someip stand-in (prints what a car would, records its arguments and its end)
const catalog = path.join(tmp, 'someip-interfaces.json'), someipArgs = path.join(tmp, 'someip.args'), someip = path.join(tmp, 'seats-someip');
fs.writeFileSync(catalog, JSON.stringify({ interfaces: [
    { name: 'de.bmw.body.SeatBelt', serviceId: '0x1040', version: { major: 1 }, fields: { statusBuckleDriver: { notifier: { id: '0x8002', groups: [2] } } } },
    { name: 'de.bmw.body.Light', serviceId: '0x5532', version: 1, fields: { dim: { id: '0x8001' } } },
    { name: 'de.bmw.infotainment.climate.Climate', serviceId: '0xb511', version: 1, fields: { seatHeatingOccupant: { id: '0x8003' } } }] }));
fs.writeFileSync(someip, '#!/bin/sh\ntrap \'echo stopped >> ' + someipArgs + '; exit 0\' TERM\necho "$@" > ' + someipArgs + '\necho ok\necho "av 0x1030 1 1"\necho "av 0x1040 1 0"\necho "ev 0x1030 0x8001 0000"\necho "ev 0x1030 0x8001 0100"\ncat > /dev/null\necho stopped >> ' + someipArgs + '\n', { mode: 0o755 });
Object.assign(process.env, { SEATS_CATALOG: catalog, SEATS_OAP_ROOT: path.join(tmp, 'none'), SEATS_SOMEIP: someip });
Object.assign(process.env, { SEATS_HELPER_DIR: path.join(tmp, 'run'), SEATS_PORT: '18891', SEATS_COMFORT_LOG: path.join(comfortDir, 'comfort.log'),
    SEATS_DIR_OK: '^' + path.join(tmp, 'oap').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/oap_\\d+/data$', SEATS_NFT: nft });
const helper = require(path.join(H, 'seats-helper'));
const get = (u) => new Promise((res, rej) => http.get('http://127.0.0.1:18891' + u, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => res({ code: r.statusCode, body: b, type: r.headers['content-disposition'] })); }).on('error', rej));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    try {
        assert.strictEqual(helper.VERSION, '0.6.0');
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
        // 0.5.0: the door asks of 0.3.0-0.4.0 are no longer taken (Seats 0.15.0 reads the door itself)
        c.write(JSON.stringify({ t: 'cmd', doors: true }) + '\n'); await wait(300);
        assert(!('door' in JSON.parse(got.trim().split('\n').pop())) && JSON.parse(got.trim().split('\n').pop()).occ === null, 'no door; no occupancy unless asked');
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
        // 0.6.0: the occupancy check - SeatInformation always, the belt from the catalog, not the light nor the seat heating
        c.write(JSON.stringify({ t: 'cmd', occ: true }) + '\n'); await wait(600);
        assert.strictEqual(fs.readFileSync(someipArgs, 'utf8').trim(), '0x1030:1:1:1:0x8001:f 0x1040:1:1:2:0x8002:f', 'what is subscribed');
        let o = JSON.parse(got.trim().split('\n').pop()).occ;
        for (let i = 0; i < 20 && !(o && o.items[0].n === 2); i++) { c.write(JSON.stringify({ t: 'cmd', occ: true }) + '\n'); await wait(150); o = JSON.parse(got.trim().split('\n').pop()).occ; }
        assert.strictEqual(o.catalog, true); assert.strictEqual(o.found, 1); assert.strictEqual(o.specs, 2); assert.strictEqual(o.child, 'registered');
        assert.deepStrictEqual(o.items.map((i) => [i.name, i.offered, i.hex, i.n]), [['SeatInformation.seatOccupancyStatusForEachSeat', true, '0100', 2], ['SeatBelt.statusBuckleDriver', false, null, 0]]);
        await wait(6500); assert.strictEqual(helper.occ.check.on, false, 'not asked for 5 s: stopped'); assert(/stopped/.test(fs.readFileSync(someipArgs, 'utf8')), 'the reader ended');
        assert.strictEqual(JSON.parse(got.trim().split('\n').pop()).occ, null);
        c.write(JSON.stringify({ t: 'cmd', occ: true }) + '\n'); await wait(300); assert(helper.occ.check.on);
        c.write(JSON.stringify({ t: 'cmd', occ: false }) + '\n'); await wait(300); assert.strictEqual(helper.occ.check.on, false, '{occ:false}: stopped at once'); assert.strictEqual(helper.occ.child, null);
        // the component: its files and its own SOME/IP reader (0.6.0); nothing of redline-lead or Comfort's code
        const comp = JSON.parse(fs.readFileSync(path.join(H, 'component.json'), 'utf8'));
        assert.strictEqual(comp.version, '0.6.0'); assert.deepStrictEqual(comp.files.map((f) => f.path), ['seats-helper.js', 'occ-check.js', 'seats-someip']);
        comp.files.forEach((f) => assert(fs.existsSync(path.join(H, f.path)), f.path));
        assert.strictEqual(fs.statSync(path.join(H, 'seats-someip')).mode & 0o111, 0o111, 'the reader executable');
        assert(/read only|it never sends a request or sets a field/.test(fs.readFileSync(path.join(H, 'src/seats-someip.cpp'), 'utf8')), 'its source: subscribe only');
        assert(!/hmictl'|"hmictl|\/hmictl/.test(fs.readFileSync(path.join(H, 'occ-check.js'), 'utf8')));
        assert(!fs.readdirSync(H).some((f) => /hmictl/i.test(f)) && !/hmictl'|"hmictl|\/hmictl/.test(fs.readFileSync(path.join(H, 'seats-helper.js'), 'utf8')), 'nothing of Comfort\'s hmictl');
        assert(!/require\(['"][^'"]*(redline|comfort|someip)/.test(fs.readFileSync(path.join(H, 'seats-helper.js'), 'utf8')));
        const entry = JSON.parse(fs.readFileSync(path.join(repo, 'mgu-repo.json'), 'utf8')).components.find((x) => x.id === 'seats-helper');
        assert.strictEqual(entry.version, comp.version, 'the Store list');
        c.destroy(); server.close(); helper.pageOff();
        fs.rmSync(tmp, { recursive: true, force: true });
        console.log('PASS: seats-helper 0.6.0 (0.6.0: the seat occupancy check while asked - catalog search, own reader, offered and bytes, stopped when not asked; 0.5.0 no door; 0.2.1 Delete logs: comfort.log from since on): seats.log (the app\'s folder only) and comfort.log on a page while asked, older part first, no link followed, its firewall rule on and off');
        process.exit(0);
    } catch (e) { console.error(e); process.exit(1); }
})();
