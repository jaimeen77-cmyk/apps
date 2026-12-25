'use strict';
// 1.6.91 / helper 0.15.14 / phone app 1.12 (the user: "a way to register without the QR too"): the six digits on the Phone link
// screen give the phone the car's key, and nobody else in the car's Wi-Fi; the phone's side is worked out here on its own (BigInt).
// Usage: node phone-pair.test.js <built cluster_redline stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), lead = path.join(__dirname, '../../native/redline-lead');
const Q = require(lead + '/pair'), M = require(lead + '/messages'), { Share } = require(lead + '/share');
const big = (b) => BigInt('0x' + b.toString('hex')), buf = (n) => Buffer.from(n.toString(16).padStart(512, '0'), 'hex'), P = big(Q.P);
const pow = (b, e) => { let r = 1n; for (b %= P; e; e >>= 1n) { if (e & 1n) r = r * b % P; b = b * b % P; } return r; };
const phone = (code, x) => { x = x || big(crypto.randomBytes(32)) * 2n + 2n; const a = buf(pow(big(Q.baseOf(code)), x)); return { a: a.toString('base64'), with(b) { const n = Buffer.from(b, 'base64'), t = Q.sessionKey(a, n, buf(pow(big(n), x))); return { m: Q.mac(t, 'phone').toString('base64'), key: Q.mac(t, 'key') }; } }; };
const opened = (key, r) => { const b = Buffer.from(r, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key, b.slice(0, 12)); d.setAuthTag(b.slice(-16)); return JSON.parse(Buffer.concat([d.update(b.slice(12, -16)), d.final()])); };

// the same numbers as the phone app's own test (native/hud-message/test DigitsTest)
{ const a = phone('048213', 123456n), b = phone('048213', 654320n), k = a.with(b.a); assert.strictEqual(k.m + ' ' + M.web64(k.key), 'M3FnslrrYMFIw8R04rHIghnjBI5iZ/ps9wMdaD4sFbQ= MrnO_L03OVzUrwfWDj1vXzHAg5Jsv49bISlpViYZc28'); }

const KEY = crypto.randomBytes(32); let now = 0;
const make = () => { const p = new Q.Pairing(M.seal, { now: () => now }); p.open(); return p; }, ask = (p, o) => { now += Q.GAP_MS; return p.take(JSON.stringify(o), KEY); };
const other = (c) => String((Number(c) + 1) % 1000000).padStart(6, '0');
{
    // the right digits, whatever they are (both kinds of numbers they are hashed to); used once
    const p = make();
    for (let i = 0; i < 12; i++) { const code = p.status().code; assert(/^\d{6}$/.test(code)); const f = phone(code), one = ask(p, { a: f.a }); assert(one.ok, one.error); assert.strictEqual(pow(big(Buffer.from(one.b, 'base64')), (P - 1n) / 2n), 1n, 'a square: tells nothing of the digits'); const w = f.with(one.b), two = ask(p, { id: one.id, m: w.m }); assert(two.ok); assert.deepStrictEqual(opened(w.key, two.r), { key: M.web64(KEY) }); assert(p.status().paired && p.status().code !== code); assert.strictEqual(ask(p, { id: one.id, m: w.m }).error, 'busy', 'not twice'); }
}
{
    // wrong ones: counted, said only as wrong, and after five none until the screen is opened again
    const p = make(), code = p.status().code;
    for (let i = 1; i <= Q.TRIES; i++) { const f = phone(other(code)), one = ask(p, { a: f.a }), two = ask(p, { id: one.id, m: f.with(one.b).m }); assert.deepStrictEqual(two, { error: i < Q.TRIES ? 'code' : 'tries', left: Q.TRIES - i }); assert.strictEqual(ask(p, { id: one.id, m: f.with(one.b).m }).error, i < Q.TRIES ? 'busy' : 'tries', 'one guess to an exchange'); }
    assert.deepStrictEqual(p.status(), { code: undefined, paired: undefined }); assert.strictEqual(ask(p, { a: phone(code).a }).error, 'tries'); p.close(); assert.strictEqual(ask(p, { a: phone(code).a }).error, 'closed'); assert.strictEqual(p.status(), undefined); p.open(); assert(p.status().code);
}
{
    // numbers that would give the result away, nonsense, too fast, too late, an exchange pushed aside
    const p = make(), code = p.status().code; [0n, 1n, P - 1n, P, P + 5n].forEach((n) => assert.strictEqual(ask(p, { a: buf(n).toString('base64') }).error, 'bad')); ['', '{', '5', 'null', '{"a":5}', '{"a":"AAAA"}'].forEach((s) => assert.strictEqual(p.take(s, KEY).error, 'bad', s)); assert.strictEqual(p.take('{}', KEY).error, 'busy');
    const f = phone(code), one = ask(p, { a: f.a }); assert.strictEqual(p.take(JSON.stringify({ a: f.a }), KEY).error, 'busy'); now += Q.HOLD_MS + 1; assert.strictEqual(p.take(JSON.stringify({ id: one.id, m: f.with(one.b).m }), KEY).error, 'busy');
    const x = ask(p, { a: f.a }); ask(p, { a: phone(code).a }); assert.strictEqual(ask(p, { id: x.id, m: f.with(x.b).m }).error, 'busy'); assert.strictEqual(p.left, Q.TRIES);
}
// over the page: the car found, the key only while the pairing screen is open; no digits, no key in what is answered or logged
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pair-')), share = new Share(), m = share.messages = new M.Messages(() => {}), srv = http.createServer((q, r) => share.serve(q, r)); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const go = (u, o) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port: srv.address().port, path: '/' + u, method: o ? 'POST' : 'GET', agent: false }, (r) => { let s = ''; r.on('data', (d) => { s += d; }); r.on('end', () => ok({ code: r.statusCode, s, v: s && s[0] === '{' ? JSON.parse(s) : null })); }); q.on('error', no); q.end(o ? (typeof o === 'string' ? o : JSON.stringify(o)) : undefined); });
    assert.strictEqual((await go('msg/find')).v.error, 'off'); assert.strictEqual((await go('msg/pair', { a: 'x' })).v.error, 'off');
    m.sync(true, dir, false, true); assert.deepStrictEqual((await go('msg/find')).v, { hud: 'redline', pair: false }); assert.strictEqual(m.status().digits, undefined); assert.strictEqual((await go('msg/pair', { a: phone('123456').a })).v.error, 'closed');
    m.sync(true, dir, true, true); const code = m.status().digits.code; m.sync(true, dir, true, true); assert.strictEqual(m.status().digits.code, code, 'the same while it is open'); assert.deepStrictEqual((await go('msg/find')).v, { hud: 'redline', pair: true });
    const f = phone(code), one = await go('msg/pair', { a: f.a }), w = f.with(one.v.b), two = await go('msg/pair', { id: one.v.id, m: w.m }), key = m.status().key; assert.strictEqual(opened(w.key, two.v.r).key, key); assert.strictEqual((await go('msg/pair', 'x'.repeat(5000))).v.error, 'bad');
    const all = one.s + two.s + fs.readFileSync(path.join(dir, 'message.log'), 'utf8'); assert(/a phone paired with the digits/.test(all)); assert(!all.includes(key) && !one.s.includes('"' + code) && !fs.readFileSync(path.join(dir, 'message.log'), 'utf8').includes(code));
    m.sync(true, dir, true, true, 5); const c5 = m.status().digits.code; m.sync(true, dir, true, true, 5); assert.strictEqual(m.status().digits.code, c5); for (let i = 0; i < Q.TRIES; i++) { m.digits.lastAt = 0; const g = phone('x'), o = m.digits.take(JSON.stringify({ a: g.a }), m.key); m.digits.take(JSON.stringify({ id: o.id, m: g.with(o.b).m }), m.key); }
    assert.strictEqual(m.status().digits.code, undefined); m.sync(true, dir, true, true, 6); assert(m.status().digits.code, 'closed and opened again within a second: new digits');
    m.sync(true, dir, false, true); assert.strictEqual(m.status().digits, undefined); m.sync(false); srv.close(); fs.rmSync(dir, { recursive: true });

    // the car's screen: the digits, that a phone was registered, too many wrong ones; nothing with an older helper; nothing over another
    const { SettingsPage } = require(root + '/settings-ui'), { Canvas } = require(root + '/kit/canvas'), spec = require(root + '/kit/app-spec.json'), v = { hudMsg: 'on' }, p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; } }, null, 't');
    p.selectTab(0); p.activate(p.keys().indexOf('hudLamps')); p.activate(p.keys().indexOf('hudMsg'));
    // the pairing ends with the screen, however it is left: a tab, Home or another app, Done; opened again it is on again
    const reopen = () => { while (p.open) p.back(); p.selectTab(0); p.activate(p.keys().indexOf('hudLamps')); p.activate(p.keys().indexOf('hudMsg')); assert.strictEqual(p.open, 'msg'); assert(v.msgPageUntil > Date.now()); };
    [() => p.selectTab(1), () => p.tapBasic(), () => p.leave(), () => p.back()].forEach((out) => { out(); assert.strictEqual(v.msgPageUntil, 0, String(out)); assert.notStrictEqual(p.open, 'msg'); reopen(); });
    const see = (digits) => { const l = [], t = Canvas.prototype.text; Canvas.prototype.text = function (s, x, y, z, c, o) { l.push({ s: String(s), x, w: this.textWidth(String(s), z, o || {}), o: o || {} }); return t.apply(this, arguments); }; try { p.draw(new Canvas(1600, 520), '', { navShare: { state: 'connected', listening: true, urls: [{ url: 'http://192.168.1.1:18889/' }], msg: { on: true, key: 'k'.repeat(43), count: 0, bad: 0, digits } } }); } finally { Canvas.prototype.text = t; } return l; };
    const has = (l, s) => l.find((t) => t.s.includes(s)); let l = see({ code: '048213' }); assert(has(l, '048 213')); const base = see(undefined).map((t) => t.s); assert(!base.some((s) => /\d{3} \d{3}$/.test(s)));
    [{ code: '048213' }, { code: '111222', paired: 1 }, {}].forEach((d) => { l = see(d).filter((t) => t.o.align === 'center' && t.x === 945); assert.strictEqual(l.length, d.code ? 2 : 1); l.forEach((t) => assert(t.x - t.w / 2 > 730 && t.x + t.w / 2 < 1180, t.s)); });
    console.log('phone-pair: ok');
})().catch((e) => { console.error(e); process.exit(1); });
