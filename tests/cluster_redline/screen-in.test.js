'use strict';
// 1.7.8 / redline-lead 0.15.32 (the user, from a mock-up): a shared HUD screen without the phone app. The helper's /screen page
// takes a code only while the car's screen asks; the car shows it, changes nothing until pressed, and puts it where asked.
// Usage: node screen-in.test.js <built stage>
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), Module = require('module'), repo = path.resolve(__dirname, '../..'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const { Engine } = require('../../native/hud-message/web/engine'), S = require('../../native/hud-message/web/share'), R = (f) => require(path.join(root, f)), lead = (f) => require(path.join(repo, 'native/redline-lead', f));
const IN = lead('screen-in'), { Share } = lead('share'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), P = R('policy'), D = R('display-config'), BC = R('bc-follow'), schema = R('kit/app-spec.json').settings;
const code = (f, small) => { const e = new Engine(null, !!small); f(e); const c = S.encode(e.values(), !!small); e.close && e.close(); D.setSmallHud(false); return c.slice(c.indexOf('#')); };
const calm = code((e) => { e.setDesign('calm'); e.toggle('f:Weather', true); }), needle = code((e) => e.setDesign('needle')), tiny = code((e) => e.setDesign('calm'), true);
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'screen-in-')), kept = path.join(dir, IN.NAME);
    // ---- the helper: closed unless asked; only a code is kept, and nothing gives it out
    const share = new Share(() => {}); share.dir = dir; share.logs = true; const server = http.createServer((q, r) => share.serve(q, r)); await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const req = (method, p, body) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port: server.address().port, method, path: p, agent: false }, (r) => { const l = []; r.on('data', (d) => l.push(d)); r.on('end', () => ok({ code: r.statusCode, t: Buffer.concat(l).toString() })); }); q.on('error', no); q.end(body); });
    try {
        assert(!/type="file"/.test((await req('GET', '/screen')).t)); assert.strictEqual((await req('GET', '/screen/jsqr.js')).code, 404); assert.strictEqual((await req('POST', '/screen/up', calm)).code, 403); assert(!fs.existsSync(kept));
        share.screen = true; const page = (await req('GET', '/screen')).t; assert(/type="file"/.test(page)); assert(!/(src|href)="http/.test(page), 'nothing from the internet'); new Function(/<script>([\s\S]*)<\/script>/.exec(page)[1]);
        const js = await req('GET', '/screen/jsqr.js'); assert(js.code === 200 && /jsQR/.test(js.t)); assert.strictEqual((await req('POST', '/screen/up', calm)).code, 200); assert.strictEqual(fs.readFileSync(kept, 'utf8'), calm); assert.strictEqual(fs.statSync(kept).mode & 0o777, 0o600);
        for (const b of ['', 'hello', '#hr1.', '#hr1.<script>alert(1)</script>', calm + '\n' + calm, '#hr1.' + 'A'.repeat(7000), 'x'.repeat(200000)]) assert.strictEqual((await req('POST', '/screen/up', b)).code, 400, b.slice(0, 20)); assert.strictEqual(fs.readFileSync(kept, 'utf8'), calm, 'what was there stays');
        for (const u of ['/screen-in.txt', '/screen/screen-in.txt', '/screen/up', '/screen/../screen-in.txt']) assert.strictEqual((await req('GET', u)).code, 404, u); assert(!/hr1/.test((await req('GET', '/')).t));
        const v = path.join(dir, 'victim'); fs.writeFileSync(v, 'keep'); fs.unlinkSync(kept); fs.symlinkSync(v, kept); assert(IN.save(dir, calm).ok); assert.strictEqual(fs.readFileSync(v, 'utf8'), 'keep', 'not written through a link'); fs.unlinkSync(v); fs.unlinkSync(kept);
    } finally { server.close(); }
    { const s = new Share(() => {}); s.server = { close() {} }; const d = '/var/opt/public/oap/oap_1/data'; s.sync(true, { share: true, dir: d, screen: true }); assert.strictEqual(s.status().screen, true); s.sync(true, { share: true, dir: d }); assert.strictEqual(s.status().screen, false); s.server = null; }
    { const files = JSON.parse(fs.readFileSync(path.join(repo, 'native/redline-lead/component.json'), 'utf8')).files.map((f) => f.path); ['screen-in.js', 'jsqr.js', 'LICENSE-jsQR.txt'].forEach((f) => { assert(files.includes(f), f); assert(fs.existsSync(path.join(repo, 'native/redline-lead', f))); }); }
    // ---- the car
    const M = require('./screens-menu');
    const send = (c) => { assert(IN.save(dir, c).ok); const t = new Date(Date.now() + (send.n = (send.n || 0) + 1000)); fs.utimesSync(kept, t, t); };
    const make = (o) => {
        const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { hudDesign: 'rl-gg', hudWeather: 'off', linkTel: 'off', engineProfile: 'diesel' }, o); const live = { smallHud: false, navShare: { state: 'connected', listening: true, urls: [{ url: 'http://10.0.0.1:8099/' }], screen: true } };
        const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (x) => Object.assign(v, x), onChange() {} }, () => {}, '1.7.8'); p.dataDir = dir;
        const draw = () => { const cv = new Canvas(1600, 520); p.draw(cv, '', live); cv.targets.forEach((a, i) => cv.targets.slice(i + 1).forEach((b) => assert(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), a.id + ' on ' + b.id))); return cv.targets; };
        const has = (id) => draw().some((t) => t.id === id), tap = (id) => { const t = draw().find((x) => x.id === id); assert(t, 'no ' + id); (t.act || t.run)(); }; return { p, v, live, draw, has, tap, view: () => { draw(); return p.phoneGet.view; } };
    };
    const place = (x) => { x.p.selectTab(0); x.p.focus = x.p.keys().indexOf('hudPlace'); x.p.activate(); x.tap('place-phone'); return x; };
    let o = place(make()); assert.strictEqual(o.view(), 'code'); assert(o.v.screenPageUntil > Date.now() + 29 * 60000); const was = JSON.stringify(Object.keys(o.v).filter((k) => k !== 'screenPageUntil').map((k) => [k, o.v[k]]));
    send(calm); assert.strictEqual(o.view(), 'got'); assert.strictEqual(JSON.stringify(Object.keys(o.v).filter((k) => k !== 'screenPageUntil').map((k) => [k, o.v[k]])), was, 'shown, nothing changed yet');
    o.tap('screen-take'); assert.deepStrictEqual([o.v.hudDesign, o.v.linkTel, o.v.engineProfile], ['rl-calm', 'off', 'diesel']); assert.notStrictEqual(o.v.hudWeather, 'off'); assert(!o.has('screen-take')); assert(/^hud:Screen@/.test(o.v.layoutPreview));
    o.tap('phone-undo'); assert.deepStrictEqual([o.v.hudDesign, o.v.hudWeather], ['rl-gg', 'off']); assert(o.has('screen-take'));
    send(needle); assert.strictEqual(o.view(), 'got'); o.tap('screen-take'); assert.strictEqual(o.v.hudDesign, 'rl-needle', 'another picture while it is open'); o.tap('back'); assert.strictEqual(o.v.screenPageUntil, 0); assert.strictEqual(o.v.layoutPreview, ''); assert(o.has('place-before'), 'back to before, also later'); o.tap('place-before'); o.tap('place-before'); assert.strictEqual(o.v.hudDesign, 'rl-gg');
    // kept for the other places: a favourite, a drive mode, a BC page
    o = make(); o.p.selectTab(4); o.tap('fav-7'); assert.strictEqual(o.view(), 'got'); assert.strictEqual(o.v.screenPageUntil || 0, 0, 'no page for one that is there'); o.tap('screen-take'); assert.strictEqual(o.p.favValues(o.p.favorite(2)).hudDesign, 'rl-needle'); assert.strictEqual(o.v.hudDesign, 'rl-gg'); o.tap('phone-undo'); assert(!o.p.favorite(2));
    o = make(); M.open(o.p, 'hud', 'mode-sport'); o.tap('deco-phone'); o.tap('screen-take'); assert.strictEqual(D.modeSetup(o.p.config(), 'hud').sport.screen.design, 'rl-needle'); assert.strictEqual(o.v.hudDesign, 'rl-gg');
    o = make({ bcHmi: 'ID7' }); M.open(o.p, 'hud', 'page-trip'); o.tap('deco-phone'); o.tap('screen-take'); assert.strictEqual(BC.pagesOf(o.v.bcHudPages, 'ID7', 'hud').trip.design, 'rl-needle');
    // another picture; the page closed by hand and open again; left by another tab
    o = place(make()); o.tap('screen-again'); assert.strictEqual(o.view(), 'code'); assert(o.v.screenPageUntil > 0); o.tap('screen-page'); assert.strictEqual(o.v.screenPageUntil, 0); o.tap('screen-page'); assert(o.v.screenPageUntil > 0); o.p.selectTab(1); assert.strictEqual(o.v.screenPageUntil, 0);
    // made for the small HUD: its look, not its places; broken and newer ones: said, nothing to press
    send(tiny); o = place(make({ hudOffsetX: 3 })); o.tap('screen-take'); assert.strictEqual(o.v.hudDesign, 'rl-calm');
    const zlib = require('zlib'), raw = (d) => '#hr1.' + zlib.deflateSync(Buffer.from(JSON.stringify({ a: '9.9.9', s: 0, d }))).toString('base64url');
    for (const [c, e] of [[raw({ hudDesign: 'rl-tomorrow' }), 'design'], [calm.slice(0, -20), 'broken'], [raw([]), 'broken']]) { send(c); o = place(make()); assert.strictEqual(o.view(), 'got'); assert.strictEqual(o.p.qrScreen().error, e); assert(!o.has('screen-take')); assert.strictEqual(o.p.phoneTake('qr'), false); assert(o.has('screen-again')); }
    { send(raw({ hudDesign: 'rl-calm', hudTomorrow: 'on', engineProfile: 'm', linkTel: 'on', hudOffsetX: 1e9 })); o = place(make()); assert.strictEqual(o.p.qrScreen().left, 3); o.tap('screen-take'); assert.deepStrictEqual([o.v.engineProfile, o.v.linkTel, o.v.hudTomorrow], ['diesel', 'off', undefined]); }
    // with the phone app: its list first, the QR beside it; and it takes over from the QR when it connects meanwhile
    const list = { on: true, list: [{ id: 'a', name: 'A', small: false, savedAt: 1, values: S.decode(calm).values }] };
    o = make(); o.live.phoneScreens = list; o.p.liveState = o.live; place(o); assert.strictEqual(o.view(), 'list'); assert(o.has('phone-0')); o.tap('phone-0'); assert.strictEqual(o.v.hudDesign, 'rl-calm'); o.tap('phone-qr'); assert.strictEqual(o.view(), 'got');
    fs.unlinkSync(kept); o = place(make()); assert.strictEqual(o.view(), 'code'); o.live.phoneScreens = list; assert.strictEqual(o.view(), 'list'); assert.strictEqual(o.v.screenPageUntil, 0); o.tap('phone-qr'); assert.strictEqual(o.view(), 'code', 'asked for: it stays');
    // every layout, both HUDs: the car reads what the phone app wrote, the same, and draws it
    [false, true].forEach((small) => new Engine(null, small).designs().forEach((d) => { const c = code((e) => { e.setDesign(d.id); e.features().forEach((f, i) => { if (i % 2) e.toggle(f.id, !f.on); }); }, small); send(c); D.setSmallHud(small); const x = make(); x.live.smallHud = small; x.p.liveState = x.live; place(x); D.setSmallHud(small); assert.strictEqual(x.view(), 'got', d.name); assert.deepStrictEqual(x.p.qrScreen().values, S.decode(c).values, d.name); x.tap('screen-take'); assert.strictEqual(x.v.hudDesign, S.decode(c).values.hudDesign, d.name); D.setSmallHud(false); }));
    fs.rmSync ? fs.rmSync(dir, { recursive: true, force: true }) : 0; console.log('screen-in: ok');
})().catch((e) => { console.error(e); process.exit(1); });
