'use strict';
// helper 0.14.18 (app 1.6.19; Seats 0.12.0, the user: the seat went back and forth after a driver change): QR log
// collection also gives Comfort's own comfort.log and the Seats app's seats.log (its data folder found as
// oap_<n>/data/seats.log), each with its older part first, on the page and in redline-logs.tar.gz. Read only.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-share-'));
const comfortDir = path.join(tmp, 'comfort'), oap = path.join(tmp, 'oap');
[comfortDir, path.join(oap, 'oap_3', 'data'), path.join(oap, 'oap_7', 'data')].forEach((d) => fs.mkdirSync(d, { recursive: true }));
process.env.REDLINE_COMFORT_LOG = path.join(comfortDir, 'comfort.log'); process.env.REDLINE_OAP_ROOT = oap;
const { Share, OTHER } = require('../../native/redline-lead/share');
const s = new Share(() => {}, { read: () => null }); s.dir = path.join(oap, 'oap_3', 'data');
assert.strictEqual(s.read('comfort.log'), null, 'none yet'); assert.strictEqual(s.read('seats.log'), null);
fs.writeFileSync(path.join(comfortDir, 'comfort.log.1'), 'old\n'); fs.writeFileSync(path.join(comfortDir, 'comfort.log'), 'back driver: "done"\n');
fs.writeFileSync(path.join(oap, 'oap_7', 'data', 'seats.log'), '{"k":"send"}\n');
assert.strictEqual(String(s.read('comfort.log')), 'old\nback driver: "done"\n', 'the older part first');
assert.strictEqual(String(s.read('seats.log')), '{"k":"send"}\n', 'found in the Seats app\'s folder');
assert.deepStrictEqual(Object.keys(OTHER), ['comfort.log', 'seats.log']);
// a symlink is not followed
fs.unlinkSync(path.join(comfortDir, 'comfort.log')); fs.symlinkSync('/etc/hostname', path.join(comfortDir, 'comfort.log'));
assert.strictEqual(String(s.read('comfort.log')), 'old\n', 'a link is not read');
// served on the page and in the archive
const res = () => { const r = { code: 0, body: null, headers: {} }; r.writeHead = (c, h) => { r.code = c; r.headers = h || {}; }; r.end = (b) => { r.body = b; }; return r; };
let r = res(); s.serve({ url: '/', method: 'GET' }, r); assert(/comfort\.log 받기/.test(r.body) && /seats\.log 받기/.test(r.body), 'on the page');
r = res(); s.serve({ url: '/seats.log', method: 'GET' }, r); assert.strictEqual(r.code, 200); assert.strictEqual(String(r.body), '{"k":"send"}\n');
r = res(); s.serve({ url: '/redline-logs.tar.gz', method: 'GET' }, r); const t = zlib.gunzipSync(r.body).toString('latin1');
assert(/comfort\.log/.test(t) && /seats\.log/.test(t), 'in the archive');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS: Seats logs (helper 0.14.18): comfort.log and seats.log given by QR log collection, read only, older part first, no link followed');
