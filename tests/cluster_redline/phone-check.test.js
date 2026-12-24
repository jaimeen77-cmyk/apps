'use strict';
// 1.6.66 / helper 0.15.1 (the user: messages on the HUD without an app on the phone): phone-check.log: the interfaces for
// messages, notifications, calls and Bluetooth found and subscribed, never their contents written
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const C = require('../../native/redline-lead/phone-check'), D = require('../../apps/cluster_redline/display-config'), { settings } = require('../../apps/cluster_redline/policy');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phc-')), data = fs.mkdtempSync(path.join(os.tmpdir(), 'phc-data-')), cat = path.join(root, 'c.json');
const f = (id) => ({ notifier: { id, groups: [1] }, getter: { id: 1 } });
fs.writeFileSync(cat, JSON.stringify({ interfaces: {
    'de.bmw.infotainment.messaging.MessagingService': { serviceId: 0xb001, version: { major: 1 }, fields: { newMessage: f(0x8001), contactList: f(0x8002) }, methods: { getMessage: { id: 5 } } },
    'de.bmw.infotainment.hmi.NotificationCenter': { serviceId: 0xb002, version: { major: 1 }, fields: { entries: f(0x8001) } },
    'de.bmw.infotainment.telephony.Telephony': { serviceId: 0xb003, version: { major: 1 }, fields: { callState: f(0x8001) } },
    'de.bmw.infotainment.telephony.CallHistory': { serviceId: 0xb004, version: { major: 1 }, fields: { calls: f(0x8001) } },
    'de.bmw.infotainment.sdi.Other': { serviceId: 0xb005, version: { major: 1 }, fields: { aggregatedCallState: f(0x8001), wheel: f(0x8002) } },
    'de.bmw.infotainment.connectivity.messaging.Message': { serviceId: 0xb058, version: { major: 4 }, fields: {}, events: { messageChangeEvent: { id: 0x8004, groups: [2], type: 'T.Change' } } },
    'de.bmw.infotainment.connectivity.calllist.CallList': { serviceId: 0xb013, version: { major: 1 }, fields: { calls: f(0x8001) } },
    'de.bmw.body.PdcNotification': { serviceId: 0xb006, version: { major: 1 }, fields: { a: f(0x8001) } },
    'de.bmw.body.Light': { serviceId: 0xb007, version: { major: 1 }, fields: { LowBeam: f(0x8001) } },
}, datatypes: { 'T.Change': { members: [{ name: 'id', type: 'T.Id' }] }, 'T.Id': { items: { A: 0 } }, 'T.Other': {} }, instanceIDs: { 'de.bmw.infotainment.connectivity.messaging.Message': { 1: 1 } } }));
const c = new C.PhoneCheck(cat, path.join(root, 'none'));
assert.strictEqual(c.ask({ ver: '1.6.66', mark: 0 }, data, 1000), true);
assert.deepStrictEqual(c.start(), ['0xb058:1:4:2:0x8004', '0xb001:1:1:1:0x8001:f', '0xb002:1:1:1:0x8001:f', '0xb013:1:1:1:0x8001:f', '0xb003:1:1:1:0x8001:f', '0xb005:1:1:1:0x8001:f']);
// 0.15.2: the catalog's description of the message and call list services, with the types they use and those types' own
assert.deepStrictEqual(C.describe(cat).map((x) => x.name), ['de.bmw.infotainment.connectivity.calllist.CallList', 'de.bmw.infotainment.connectivity.messaging.Message', 'T.Change', 'T.Id']);
assert.deepStrictEqual(C.describe(path.join(root, 'none')), []); assert(c.queue.some((e) => e.k === 'description T.Id'));
const hex = (s, enc) => Buffer.from(s, enc || 'utf8').toString('hex');
c.line('ok', 1100);
c.line('ev 0xb001 0x8001 ' + hex('홍길동 010-1234-5678 허드시험 비밀번호는 secret'), 1200);
c.line('ev 0xb002 0x8001 00' + hex('저녁 먹었어', 'utf16le'), 1300);
c.line('ev 0xb003 0x8001 01', 1400); c.line('ev 0xb003 0x8001 01', 1500); c.line('ev 0xb003 0x8001 00', 1600);
c.ask({ mark: 7 }, data, 1700);
assert(c.write());
const raw = fs.readFileSync(path.join(data, 'phone-check.log'), 'utf8'), rows = raw.trim().split('\n').map((l) => JSON.parse(l));
['홍길동', '1234', 'secret', '비밀', '저녁', hex('홍길동'), hex('저녁', 'utf16le')].forEach((x) => assert(raw.indexOf(x) < 0, 'no contents: ' + x));
const car = rows.filter((r) => r.src === 'car');
assert(car[0].word && car[0].number && car[0].hangul >= 9 && car[0].latin === 6 && car[0].v === null, JSON.stringify(car[0]));
assert(!car[1].word && car[1].hangul >= 4, JSON.stringify(car[1]));
assert.deepStrictEqual(car.slice(2).map((r) => [r.k, r.group, r.v]), [['Telephony.callState', 'call', '01'], ['Telephony.callState', 'call', '00']], 'a state as it is, once a change');
assert(rows.some((r) => r.k === 'methods' && /getMessage/.test(r.v[0])) && rows.some((r) => r.k === 'lists, not read' && /CallHistory/.test(r.v[0])) && rows.some((r) => r.k === 'mark' && r.v === 7));
assert.strictEqual(c.status().word, 1);
// the test word in UTF-16 as well, either way round
{ const b = Buffer.from('허드시험', 'utf16le'); assert(C.seal(b.toString('hex')).word); b.swap16(); assert(C.seal(b.toString('hex')).word); }
// the system side: names only, addresses and numbers masked, a line only when a list changes
const proc = fs.mkdtempSync(path.join(os.tmpdir(), 'phc-proc-')); [['11', '/usr/bin/obexd\0--secret'], ['12', '/usr/bin/node\0'], ['13', '/opt/BluetoothManager\0']].forEach(([n, l]) => { fs.mkdirSync(path.join(proc, n)); fs.writeFileSync(path.join(proc, n, 'cmdline'), l); });
fs.mkdirSync(path.join(proc, 'net')); fs.writeFileSync(path.join(proc, 'net/unix'), 'Num RefCount Protocol Flags Type St Inode Path\n0: 2 0 0 1 1 77 /run/bluetooth/dev_AA_BB_CC_DD_EE_FF\n0: 2 0 0 1 1 78 /run/other\n');
assert.deepStrictEqual(C.processes(proc), ['BluetoothManager', 'obexd']); assert.deepStrictEqual(C.sockets(proc), ['/run/bluetooth/dev_<address>']);
c.look(2000, proc); c.look(2500, proc); c.look(20000, proc);
assert.strictEqual(c.queue.filter((e) => e.k === 'processes').length, 1);
// the app's side: off by default, kept, and asked for only while on
assert.strictEqual(settings({}).phoneCheck, 'off'); assert.strictEqual(settings({ phoneCheck: 'on' }).phoneCheck, 'on');
const w = fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/worker.js'), 'utf8'), lead = fs.readFileSync(path.join(__dirname, '../../native/redline-lead/redline-lead.js'), 'utf8');
assert(/if \(phoneCheckOn\) \{[^\n]*cmd\.phoneCheck = /.test(w) && /syncPhoneCheck\(c\.phoneCheck, c\)/.test(lead) && /phoneCheck: slow && phoneCheck\.on/.test(lead));
if (process.argv[2]) {   // the settings screen: the four rows, inside the screen, not over each other
    const dir = path.join(path.resolve(process.argv[2]), 'source/javascript'), { SettingsPage } = require(path.join(dir, 'settings-ui')), { Canvas } = require(path.join(dir, 'kit/canvas')), spec = require(path.join(dir, 'kit/app-spec.json'));
    const v = {}; spec.settings.forEach((x) => { v[x.key] = x.default; }); const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, () => {}, 'test');
    p.selectTab(0); p.focus = p.keys().indexOf('qrLogs'); p.activate();
    const draw = () => { const cv = new Canvas(1600, 520); p.draw(cv, '', {}); return cv; }; let cv = draw();
    const on = cv.targets.find((t) => t.id === 'phonecheck-on'); (on.run || on.act)(); assert.strictEqual(v.phoneCheck, 'on'); assert.strictEqual(p.config().phoneCheck, 'on', 'shown as on'); v.navShare = 'on';
    const live = { phoneCheck: { on: true, child: 'registered', ifaces: 12, specs: 40, changed: 3, word: 1 }, navShare: { state: 'connected', listening: true, urls: [{ iface: 'wlan_bridge', url: 'http://192.168.1.1:18889/' }], sizes: { 'phone-check.log': 5000 } } }; const d2 = () => { const c2 = new Canvas(1600, 520); p.draw(c2, '', live); return c2; }; cv = d2();
    const t = cv.targets.filter((x) => /^(phonecheck|navcap|probelog|roadlog|qrlog)-/.test(x.id)); assert(t.length >= 12);
    t.forEach((a, i) => t.slice(i + 1).forEach((b) => assert(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, a.id + ' over ' + b.id)));
    if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, cv.png());
}
console.log('PASS: phone check (1.6.66, helper 0.15.1): the interfaces found, no contents written, the test word, the system names, the switch');
process.exit(0);
