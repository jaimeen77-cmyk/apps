'use strict';
// 1.7.43 (the user): Android app download at the top of Basic settings, under the first setup helper: a QR for the APK and, beside it, the linking with the car (the
// Phone link page's QR and digits). The pairing page is open only while this screen (or Phone link) is.
// Usage: node phone-app-menu.test.js <built cluster_redline stage>
const assert = require('assert'), fs = require('fs'), path = require('path'), js = path.join(path.resolve(process.argv[2]), 'source/javascript');
const { SettingsPage } = require(js + '/settings-ui'), { Canvas } = require(js + '/kit/canvas'), S = require(js + '/strings'), qr = require(path.join(__dirname, '../../native/redline-lead/jsqr'));
const spec = JSON.parse(fs.readFileSync(js + '/kit/app-spec.json', 'utf8')), v = {}; spec.settings.forEach((x) => { v[x.key] = x.default; }); v.hudMsg = 'off';   // (on from the start since 1.8.15: phone-auto)
const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, 't');
const KEY = 'k'.repeat(43), URL = 'https://github.com/jaimeen77-cmyk/apps/raw/main/native/redline-lead/hud-message.apk';
const live = (o) => ({ navShare: Object.assign({ state: 'connected', listening: true, urls: [{ url: 'http://192.168.1.1:18889/' }], msg: { on: true, key: KEY, count: 0, bad: 0, digits: { code: '048213' } } }, o) });
function see(state) {
    const cv = new Canvas(1600, 520), said = [], t = cv.text; cv.text = function (s, x, y, z, c, o) { s = String(s); const w = this.textWidth(s, z, o || {}), a = o && o.align; said.push({ s, x0: a === 'center' ? x - w / 2 : a === 'right' ? x - w : x, w, y, z }); return t.apply(this, arguments); };
    p.draw(cv, '', state || {}); cv.targets.forEach((a) => assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, a.id));
    // each QR as a phone's camera reads it
    const read = (x0, w) => { const h = 260, y0 = 182, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let i = 0; i < 4; i++) d[(y * w + x) * 4 + i] = i === 3 ? 255 : cv.d[((y0 + y) * 1600 + x0 + x) * 4 + i]; const c = (qr.default || qr)(d, w, h); return c && c.data; };
    return { said, all: said.map((q) => q.s).join('\n'), app: read(90, 265), car: read(665, 250), ids: cv.targets.map((a) => a.id), tap: (id) => cv.targets.find((a) => a.id === id).run() };
}
p.selectTab(0); assert.deepStrictEqual(p.keys().slice(0, 2), ['setupHelper', 'phoneApp'], 'at the top, under the first setup helper');
p.activate(1); assert.strictEqual(p.open, 'phoneApp'); assert(v.msgPageUntil > Date.now(), 'the pairing page opens');
let o = see(); assert.strictEqual(o.app, URL); assert.strictEqual(o.car, null, 'Phone link off: no QR of the car'); assert.notStrictEqual(v.hudMsg, 'on', 'opening the screen switches nothing on');
assert.strictEqual(p.choice, 0, 'on what is set'); p.choose(1); assert.strictEqual(v.hudMsg, 'on', 'On, with the controller');
o = see(live()); assert.strictEqual(o.app, URL); assert.strictEqual(o.car, 'http://192.168.1.1:18889/msg#k=' + KEY); assert(o.all.includes('048 213'));
assert(!o.all.includes(KEY), 'the key is in the QR only'); o.tap('msg-off'); assert(v.hudMsg === 'off' && v.planClearAt > 0, 'Off forgets the kept schedule'); assert(!see(live()).all.includes('048 213')); see(live()).tap('msg-on'); p.back(); p.activate(1); assert.strictEqual(p.choice, 1, 'opened again: on On, a press changes nothing');
assert(o.all.includes(S.tr('Waiting for the phone'))); assert(see(Object.assign(live(), { phoneLink: { age: 5000 } })).all.includes(S.tr('Phone connected')));
o = see(live({ urls: [{ url: 'http://192.168.1.1:18889/' }, { url: 'http://192.168.43.12:18889/' }] })); o.tap('msg-next'); assert.strictEqual(see(live({ urls: [{ url: 'http://192.168.1.1:18889/' }, { url: 'http://192.168.43.12:18889/' }] })).car, 'http://192.168.43.12:18889/msg#k=' + KEY);
o = see({ navShare: { state: 'missing' } }); assert.strictEqual(o.app, URL, 'no helper: the app still downloads'); assert.strictEqual(o.car, null);
// the words stay inside their halves
see(live()).said.filter((q) => q.y > 142 && q.y < 438).forEach((q) => assert(q.x0 + q.w <= (q.x0 < 650 ? 640 : 1532), q.s));
// Back, another tab, Home: the pairing page closes with the screen
p.back(); assert.strictEqual(p.open, null); assert.strictEqual(v.msgPageUntil, 0);
p.activate(1); p.selectTab(1); assert.strictEqual(v.msgPageUntil, 0); p.selectTab(0); p.activate(1); p.leave(); assert.strictEqual(v.msgPageUntil, 0); assert.strictEqual(p.open, null);
console.log('phone-app-menu: ok');
