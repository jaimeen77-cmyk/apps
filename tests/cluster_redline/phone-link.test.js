'use strict';
// 1.6.83 / helper 0.15.11 / phone app 1.9 (the user, from a mock-up: "weather from the phone, rain and snow news; put messages,
// KakaoTalk, battery and calls under Phone link"): the phone's own line (phone-link.json: written by native/hud-message/test
// LinkTest), the helper's page and the place it gives, what is said when, the badge, the worker, the settings.
// Usage: node phone-link.test.js <built stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path'), vm = require('vm'), { EventEmitter } = require('events');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), app = path.join(__dirname, '../../apps/cluster_redline');
const M = require(path.join(__dirname, '../../native/redline-lead/messages')), PL = require(root + '/phone-link'), PM = require(root + '/phone-message'), WH = require(root + '/weather-hud'), WD = require(root + '/weather-draw'), D = require(root + '/display-config'), P = require(root + '/policy');
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'phone-link.json'), 'utf8')), H = 3600000, MIN = 60000, T = 1798174800000;   // 14:00 in Korea
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'link-')), shot = (n, cv) => { if (process.env.SHOT_LINK) fs.writeFileSync(process.env.SHOT_LINK + '-' + n + '.png', cv.png()); };
const wx = (o, wall) => ({ weather: Object.assign({ at: wall === undefined ? T : wall, tz: 540, code: 1, temp: 6, hours: [] }, o) }), hour = (n, mm, cm, p) => ({ e: T + n * H, mm, cm: cm || 0, p: p === undefined ? 80 : p });
(async () => {
    // the helper: sealed both ways, the place only while the app has the weather on, rounded, fresh and valid
    {
        const got = [], pos = { map: null, raw: null }, m = new M.Messages((x) => got.push(x), { place: () => pos }); m.sync(true, tmp, false, true);
        const mine = m.key, seal = (o, k) => M.seal(k || mine, o), srv = http.createServer((q, r) => m.serve(q, r, q.url.slice(1))); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
        const post = (body, to) => new Promise((ok) => { const q = http.request({ port: srv.address().port, path: '/msg/' + (to || 'link'), method: 'POST' }, (r) => { let s = ''; r.on('data', (d) => { s += d; }); r.on('end', () => { const o = JSON.parse(s); let a = null; if (o.r) { const b = Buffer.from(o.r, 'base64'), c = crypto.createDecipheriv('aes-256-gcm', m.key, b.slice(0, 12)); c.setAuthTag(b.slice(-16)); a = JSON.parse(Buffer.concat([c.update(b.slice(12, -16)), c.final()])); } ok({ code: r.statusCode, a, raw: s }); }); }); q.end(body); });
        let r = await post(seal(F)); assert.deepStrictEqual([r.code, r.a], [200, { for: F.id, weather: false }]); assert.deepStrictEqual(got, [{ t: 'link', battery: { p: 16, charging: false } }], 'weather off here: not handed on');
        m.weather = true; r = await post(seal(Object.assign({}, F, { id: '2' }))); assert.deepStrictEqual(r.a, { for: '2', weather: true }, 'no place yet'); assert.deepStrictEqual(got[1].weather, F.weather);
        pos.map = { valid: true, lat: 37.56321, lon: 126.98765, at: Date.now() }; r = await post(seal({ id: '3', link: true })); assert.deepStrictEqual(r.a, { for: '3', weather: true, lat: 37.55, lon: 127 }); assert(!/37\./.test(r.raw), 'sealed');
        assert.deepStrictEqual(got[2], { t: 'link' }); await post(seal({ id: '3', link: true })); assert.strictEqual(got.length, 3, 'the same line again: once');
        // (1.7.23, helper 0.15.42) the battery kept for an app that connects later, also with the phone's low-battery news off
        assert.deepStrictEqual(m.known().battery, F.battery); assert(Date.now() - m.known().at < 5000); await post(seal({ id: '3b', link: true, battery: { p: 9, charging: false, quiet: true } })); assert.deepStrictEqual(got[3].battery, { p: 9, charging: false, quiet: true }); assert.strictEqual(m.known().battery.p, 9);
        assert.strictEqual(M.placeNear({ map: { valid: true, lat: 1, lon: 1, at: 0 } }, 700000), null, 'an old one'); assert.strictEqual(M.placeNear({ map: { valid: false, lat: 1, lon: 1, at: 0 } }, 1), null); assert.strictEqual(M.placeNear(null, 0), null);
        assert.strictEqual((await post(seal(F, crypto.randomBytes(32)))).code, 403); assert.strictEqual((await post(seal({ id: '5', app: 'sms', who: 'a', text: 'b' }))).code, 403, 'a message is no state'); assert.strictEqual((await post(seal({ id: '6', link: true }), 'send')).code, 403);
        const odd = M.open(m.key, seal({ id: '7', link: true, battery: { p: 'x' }, weather: { at: 5, code: '<', hours: [null, { e: 1 }, { e: 1, mm: 2, cm: 0, p: 'z' }] } })).m; assert.deepStrictEqual(odd, { id: '7', link: true, weather: { at: 5, tz: null, code: null, temp: null, hours: [{ e: 1, mm: 2, cm: 0, p: null }] } });
        assert(!/37\.|127|126/.test(fs.readFileSync(path.join(tmp, M.LOG), 'utf8').replace(/^\S+ \S+/gm, '')), 'no place in the log'); m.sync(false); assert.strictEqual((await post(seal(F))).code, 403); srv.close();
    }
    // (1.6.85) the helper's line reaches the app through the real connection (lead-helper.js left 'link' out); a helper that is late is found soon
    {
        const { LeadHelper } = require(root + '/lead-helper'), got = [], socks = []; let t = 0;
        const h = new LeadHelper(null, () => t, () => { const s = new EventEmitter(); s.write = () => {}; s.destroy = () => {}; socks.push(s); return s; }); h.onEvent = (m) => got.push(m);
        h.sync(true, t); socks[0].emit('error', new Error('ENOENT')); for (t = 0; t < 120000; t += 1000) { const n = socks.length; h.sync(true, t); if (socks.length > n) socks[n].emit('error', new Error('ENOENT')); }
        assert(socks.length >= 39 && socks.length <= 42, 'every 3 s: ' + socks.length); const n = socks.length; for (; t < 180000; t += 1000) { const k = socks.length; h.sync(true, t); if (socks.length > k) socks[k].emit('error', new Error('ENOENT')); } assert(socks.length - n <= 8, 'then every 10 s: ' + (socks.length - n));
        t += 10000; h.sync(true, t); const s = socks[socks.length - 1]; s.emit('connect'); ['msg', 'call', 'plan', 'replied', 'roller', 'link'].forEach((k) => s.emit('data', JSON.stringify({ t: k }) + '\n')); assert.deepStrictEqual(got.map((m) => m.t), ['msg', 'call', 'plan', 'replied', 'roller', 'link']);
    }
    // the phone's line as it is: cloudy now, rain from 15:00
    {
        const l = new PL.Link(), w = Object.assign({}, F.weather, { at: T, tz: 540 }); l.set({ battery: F.battery, weather: w }, T); assert.deepStrictEqual(l.current(T), { kind: 'cloudy', temp: 6.3 });
        assert.deepStrictEqual(l.ahead(T), [{ what: 'rain', from: T + H }]); l.look(T, 0, { weather: true, battery: true }); const v = l.tell(0); assert.deepStrictEqual([v.what, PL.whenOf(v.from, v.wall, v.tz)], ['rain', '1시간쯤 뒤']);
        assert.strictEqual(l.current(T + PL.NOW_MS), null, 'an hour old: the car\'s own again');
    }
    // the kinds, what counts as rain or snow, the hours in words
    {
        assert.deepStrictEqual([0, 1, 2, 3, 45, 48, 51, 61, 67, 71, 77, 80, 82, 85, 86, 95, 99, null, 7].map(PL.kindOf), ['clear', 'clear', 'cloudy', 'cloudy', 'fog', 'fog', 'rain', 'rain', 'rain', 'snow', 'snow', 'rain', 'rain', 'snow', 'snow', 'rain', 'rain', null, null]);
        assert.deepStrictEqual([hour(1, 0.1), hour(1, 1, 0, 30), hour(1, 1, 0, null), hour(1, 1, 0.7), hour(1, 1, 0.2)].map(PL.wetOf), [null, null, 'rain', 'snow', 'rain']);
        const say = (h) => PL.whenOf(T + h * H, T, 540); assert.deepStrictEqual([0, 0.5, 1, 3, 9, 10, 11].map(say), ['곧 시작', '곧 시작', '1시간쯤 뒤', '오후 5시부터', '오후 11시부터', '밤 12시부터', '내일 오전 1시부터']); assert.strictEqual(PL.whenOf(T - 2 * H, T - 5 * H, 540), '낮 12시부터');
    }
    // each once a drive and once more when near; not what falls already; snow after rain is news of its own; a new drive says it again
    {
        const l = new PL.Link(), opt = { weather: true, battery: true }, at0 = (t) => t - T, run = (t, o) => { l.look(t, at0(t), Object.assign({}, opt, o)); const v = l.tell(at0(t)); if (v) { l.tell(at0(t) + PL.SHOW_MS); return v.what; } return null; };
        l.set(wx({ hours: [hour(4, 1), hour(5, 1), hour(8, 2, 1.4)] }), T); assert.strictEqual(run(T), 'rain'); assert.strictEqual(run(T + 10000), 'snow'); assert.strictEqual(run(T + 60000), null);
        assert.strictEqual(run(T + 2 * H), null); l.at = T + 2.5 * H; l.set(wx({ hours: [hour(4, 1), hour(8, 2, 1.4)] }, T + 2.5 * H), T + 2.5 * H); assert.strictEqual(run(T + 2.5 * H), 'rain', 'near now'); assert.strictEqual(run(T + 2.6 * H), null);
        l.set(wx({ hours: [hour(9, 1)] }, T + 4 * H), T + 4 * H); assert.strictEqual(run(T + 4 * H), 'rain', 'the phone was away: a new drive');
        const n = new PL.Link(); n.set(wx({ code: 61, hours: [hour(1, 1), hour(2, 1)] }), T); assert.deepStrictEqual(n.ahead(T), [], 'it rains already'); n.set(wx({ hours: [hour(1, 1), hour(2, 1)] }), T); assert.deepStrictEqual(n.ahead(T, 'rain'), [], 'the wipers see it'); assert.deepStrictEqual(n.ahead(T)[0].from, T); n.set(wx({ hours: [hour(14, 1)] }), T); assert.deepStrictEqual(n.ahead(T), [], 'more than 12 h');
        n.set({ weather: { at: T - 4 * H, code: 61, hours: [hour(3, 1)] } }, T); assert.strictEqual(n.current(T).kind, 'clear', 'an old one is not taken');
    }
    // (1.6.87) the weather of a place far behind is dropped, a new one there counts
    {
        const l = new PL.Link(), one = wx({ hours: [hour(4, 1)] }); l.moved({ lat: 37.55, lon: 127 }); l.set(one, T); l.moved({ lat: 37.4, lon: 127.1 }); assert(l.current(T), '19 km'); l.moved({ lat: null, lon: null }); assert(l.current(T), 'no place now: as it was');
        l.look(T, 0, { weather: true }); l.moved({ lat: 37.3, lon: 127.1 }); assert.strictEqual(l.current(T), null, '29 km'); assert.deepStrictEqual(l.ahead(T), []); assert.strictEqual(l.tell(0), null); l.set(one, T); l.moved({ lat: 37.3, lon: 127.1 }); assert(l.current(T));
        const n = new PL.Link(); n.set(one, T); n.moved({ lat: 35.1, lon: 129 }); assert(n.current(T), 'its place known only now');
    }
    // (1.6.87) the car's place not known for 5 minutes: hidden, and back with it; an old place counts while the car stands
    {
        const l = new PL.Link(), M5 = 300000, at = (t, o) => ({ map: Object.assign({ valid: true, lat: 37.5, lon: 127, at: t }, o), raw: null }), bad = at(T, { valid: false }); l.place(at(T), T, false); l.set(wx({ hours: [hour(4, 1)] }), T);
        l.place(bad, T + M5, false); assert(l.current(T + M5), 'a tunnel'); l.place(bad, T + M5 + 1000, false); assert.strictEqual(l.current(T + M5 + 1000), null); assert.deepStrictEqual(l.ahead(T + M5 + 1000), []); l.place(at(T + M5 + 2000), T + M5 + 2000, false); assert(l.current(T + M5 + 2000));
        const t = T + 5 * M5; l.place(at(T), t, true); assert(l.current(t), 'standing'); l.place(at(T), t + M5 + 1, false); assert.strictEqual(l.current(t + M5 + 1), null, 'driving on an old place'); l.place(null, t + M5 + 2, true); assert.strictEqual(l.current(t + M5 + 2), null, 'no helper');
        const r = new PL.Link(); r.set(wx({}), T); r.place(null, T, false); r.place(null, T + M5 + 1, false); assert.strictEqual(r.current(T + M5 + 1), null, 'never known'); r.place({ map: null, raw: at(T + M5 + 2).map }, T + M5 + 2, false); assert(r.current(T + M5 + 2), 'the raw one');
    }
    // the battery: at 15 % once, again only after charging or 20 %; waits while something else shows, 6 s in all, two minutes at most
    {
        const l = new PL.Link(), b = (p, charging) => l.set({ battery: { p, charging: !!charging } }, T), look = (t) => l.look(T, t, { battery: true }); b(16); look(0); assert.strictEqual(l.tell(0), null); b(15); look(0); assert.strictEqual(l.tell(0, true), null);
        assert.deepStrictEqual(l.tell(1000), { kind: 'link', what: 'batt', p: 15 }); assert(l.tell(3000)); l.tell(3000, true); l.tell(9000, true); assert(l.tell(9100)); assert(l.tell(12900)); assert.strictEqual(l.tell(13100), null); b(14); look(14000); assert.strictEqual(l.tell(14000), null);
        b(14, true); look(15000); b(14); look(16000); assert(l.tell(16000)); l.tell(30000); b(20); look(31000); b(15); look(32000); for (let t = 32000; t <= 32000 + PL.WAIT_MS; t += 1000) l.tell(t, true); assert.strictEqual(l.tell(33000 + PL.WAIT_MS), null, 'too late');
        const q = new PL.Link(); q.set({ battery: { p: 5, quiet: true } }, T); q.look(T, 0, { battery: true }); assert.strictEqual(q.tell(0), null, 'the phone wants no news'); assert.strictEqual(q.charge(T).p, 5, 'its charge shows'); q.set({ battery: { p: 5 } }, T); q.look(T, 0, { battery: true }); assert(q.tell(0));
        const o = new PL.Link(); o.set({ battery: { p: 5 } }, T); o.look(T, 0, { battery: false }); assert.strictEqual(o.tell(0), null); assert.deepStrictEqual(o.status(T), { age: 0, battery: 5, weather: null });
    }
    // the badge: the phone's in the camera's place, the car's own temperature, the wipers' rain over a dry report
    {
        const w = new WH.WeatherHud(); w.sample({ kind: 'clear' }, 0); w.sample({ kind: 'clear' }, 4000); assert.strictEqual(w.view(5000, 'always', 4).kind, 'clear'); assert.deepStrictEqual(w.view(5000, 'always', 4, { kind: 'cloudy', temp: 9 }), { kind: 'cloudy', intensity: null, temp: 4, alert: false });
        assert.strictEqual(w.view(5000, 'always', null, { kind: 'cloudy', temp: 9 }).temp, 9); assert.strictEqual(w.view(5000, 'off', 4, { kind: 'rain' }), null); assert.strictEqual(w.view(5100, 'change', 4, { kind: 'cloudy' }), null); assert.strictEqual(w.view(5200, 'change', 4, { kind: 'snow' }).alert, true); assert.strictEqual(w.view(5200 + WH.ALERT_MS, 'change', 4, { kind: 'snow' }), null);
        [20000, 30000, 40000].forEach((t, i) => w.wiper('0d', i + 1, t)); assert.strictEqual(w.view(40000, 'always', 4, { kind: 'cloudy' }).kind, 'rain'); assert.strictEqual(w.view(40000, 'always', 4, { kind: 'snow' }).kind, 'snow'); shot('cloudy', WD.drawSized({ kind: 'cloudy', temp: 6 }, 450, 120));
    }
    // the pictures: in the caller band's place, clear of its sides
    for (const v of [{ kind: 'link', what: 'rain', from: T + 10 * H, wall: T, tz: 540 }, { kind: 'link', what: 'snow', from: T + H, wall: T, tz: 540 }, PL.SAMPLE]) {
        const im = PM.draw(v), c = D.msgRect({}, 'MsgCall'); shot(v.what, im); for (let y = 0; y < im.h; y++) for (const x of [0, im.w - 1]) assert.strictEqual(im.d[(y * im.w + x) * 4 + 3], 0); assert(im.d.some((n) => n > 0)); assert.deepStrictEqual(PM.rectOf(v, {}), c); assert(!PM.isLarge(v));
    }
    // the worker: the place asked for only with the weather on; the news and the battery one after the other; each kind can be off
    for (const set of [{ linkWeather: 'on', hudWeather: 'always' }, {}, { linkWeather: 'on', linkBattery: 'off', linkKakao: 'off', linkTel: 'off' }, { linkWeather: 'on', hudMsg: 'off' }]) {
        const box = await start(Object.assign({ hudMsg: 'on', hudTrafficLight: 'off', hudCarAlerts: 'off' }, set)), now = Date.now(), on = set.hudMsg !== 'off', wOn = on && set.linkWeather === 'on'; for (let t = 100; t < 1500; t += 100) await box.rpm(3200, t);
        const cmd = box.sent.filter((c) => c.t === 'cmd').pop(); assert.strictEqual(!!(cmd && cmd.position), wOn); if (on) assert.strictEqual(cmd.linkWeather, wOn);
        box.event({ t: 'link', battery: { p: 12, charging: false }, weather: { at: now, tz: 540, code: 3, temp: 5, hours: [{ e: now + 4 * H, mm: 1, cm: 0, p: 90 }] } }); for (let t = 1500; t < 16000; t += 100) await box.rpm(3200, t);
        const kinds = box.message.filter((v) => v && v.kind === 'link').map((v) => v.what).filter((v, i, a) => v !== a[i - 1]); assert.deepStrictEqual(kinds, !on ? [] : [].concat(wOn ? ['rain'] : [], set.linkBattery === 'off' ? [] : ['batt']));
        assert.strictEqual(box.weather.some((v) => v && v.kind === 'cloudy'), wOn && set.hudWeather === 'always');
        box.event({ t: 'msg', app: 'kakao', who: 'A', text: 'x', id: '1' }); await box.rpm(3200, 16100); await box.rpm(3200, 16200); const line = () => { const v = box.message[box.message.length - 1]; return v && v.kind; }; assert.strictEqual(line() === 'line', on && set.linkKakao !== 'off');
        for (let t = 16300; t < 26000; t += 100) await box.rpm(3200, t); box.event({ t: 'call', call: 'ring', app: 'tel', who: 'B', id: '2' }); await box.rpm(3200, 26100); await box.rpm(3200, 26200); assert.strictEqual(line() === 'call', on && set.linkTel !== 'off'); box.stop();
    }
    // the settings: kept, the weather off until chosen, never in the file for another car; the screen's buttons
    {
        const { SettingsPage, favKeys } = require(root + '/settings-ui'), ST = require(root + '/setup-transfer'), { Canvas } = require(root + '/kit/canvas'), spec = require(root + '/kit/app-spec.json'), vals = {}; spec.settings.forEach((x) => { vals[x.key] = x.default; });
        const s = P.settings({}); assert.deepStrictEqual(['linkKakao', 'linkSms', 'linkTel', 'linkWeather', 'linkBattery'].map((k) => s[k]), ['on', 'on', 'on', 'off', 'on']); assert.strictEqual(P.settings({ linkWeather: 'on' }).linkWeather, 'on'); assert.strictEqual(P.settings({ linkBattery: 'off' }).linkBattery, 'off');
        const k = ST.keys(spec.settings, s); assert(k.includes('linkKakao') && !k.includes('linkWeather')); assert(!favKeys(spec.settings).some((x) => /^link/.test(x)));
        const live = { phoneLink: { age: 60000, battery: 62, weather: 300000 }, navShare: { state: 'connected', listening: true, urls: [{ url: 'http://192.168.1.1:18889/' }], msg: { on: true, key: 'k'.repeat(43), count: 3, bad: 0, roller: { rx: 2 }, gate: false } } };
        const page = new SettingsPage({ schema: spec.settings, get: (x) => vals[x], set: (x, v) => { vals[x] = v; }, onChange() {} }, () => {}, 't'), scr = (n) => { const cv = new Canvas(1600, 520); page.draw(cv, '', live); if (n) shot(n, cv); return (id) => { const t = cv.targets.find((x) => x.id === id); (t.run || t.act)(); }; };
        vals.hudMsg = 'off'; page.open = 'carPhone'; scr('off')('go-phoneApp'); page.activate(); scr()('msg-on'); page.open = 'carPhone'; scr()('link-weather'); assert.deepStrictEqual([vals.linkWeather, vals.hudWeather], ['on', 'always']); vals.hudWeather = 'change'; scr()('link-weather'); scr()('link-weather'); assert.deepStrictEqual([vals.linkWeather, vals.hudWeather], ['on', 'change'], 'a choice made is kept');
        scr()('link-battery'); assert.strictEqual(vals.linkBattery, 'off'); scr()('link-battery'); scr('on'); page.open = null; page.selectTab(0); page.sub = 'hudLamps'; page.focus = 5; scr('list');
    }
    fs.rmSync(tmp, { recursive: true });
    console.log('PASS: Phone link (1.6.83, helper 0.15.11, app 1.9): the place for the weather, rain and snow news, the badge, the battery, the switches');
})().catch((e) => { console.error(e); process.exitCode = 1; });

/** The real worker with a stand-in for the renderer, the car's signals and the helper's connection (as worker-greeting.test.js). */
async function start(set) {
    const CDS = 'de.bmw.infotainment.vehicle.CDS', G2 = require(app + '/driver-greeting'), LH = require(app + '/lead-helper'), config = require(app + '/policy').settings(Object.assign({ hudDesign: 'rl-standard', hudRpmGaugeHidden: true, allHudOutput: 'redline', allClusterOutput: 'stock', sportHudOutput: 'redline', sportClusterOutput: 'stock' }, set));
    let time = 0, timer = null; const feeds = {}, shown = [], message = [], helpers = [], sent = [], weather = [];
    class Client extends EventEmitter { constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,panel:1920x720,hud:800x480'; this.next = 0; } connect() { this.ready = true; this.emit('ready'); } image() { return ++this.next; } pixels() {} set() {} drop() {} close() {} disconnect() {} }
    const painter = { W: 1088, H: 480, draw: () => ({ d: Buffer.alloc(4) }), difference: () => ({ rects: [], pixels: Buffer.alloc(0) }) };
    class Helper extends LH.LeadHelper { constructor(f, c) { super(f, c, () => new EventEmitter()); helpers.push(this); } sync() {} send(c) { sent.push(c); return false; } }
    const real = require(app + '/phone-message');
    const now = Date.now, wall = now(); Date.now = () => wall + time;   // the greeting goes by the wall clock
    const box = { module: { exports: {} }, Buffer, Date, require: (name) => {
        if (name === 'fs') return Object.assign({}, fs, { readFileSync: (f) => { if (/manifest\.json$/.test(f)) throw new Error('none'); return JSON.stringify({ id: 'cluster-render', version: '0.4.0' }); }, writeFileSync() {}, renameSync() {} });
        if (name === 'path') return path; if (name === './cluster_render_client') return { ClusterRender: Client }; if (name === './draw') return painter;
        if (name === './hud-compose') return Object.assign({}, painter, { W: 800, H: 480, fullTarget: true });
        if (name === './turn-overlay') return { TurnOverlay: class { tick() {} hide() {} close() {} status() { return {}; } } };
        if (name === './greeting-overlay') return { GreetingOverlay: class { tick(v) { if (v) shown.push(v); return !!v; } close() {} } };
        if (name === './weather-overlay') return { WeatherOverlay: class { tick(v) { weather.push(v || null); } close() {} } };
        if (name === './lead-helper') return Object.assign({}, LH, { LeadHelper: Helper });
        if (name === './phone-message') return Object.assign({}, real, { MessageOverlay: class { tick(v) { message.push(v || null); return !!v; } close() {} } });
        return require(app + '/' + name.slice(2)); }, process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {} }, setTimeout: (fn) => { timer = fn; return 1; }, clearTimeout: () => { timer = null; }, console };
    vm.runInNewContext(fs.readFileSync(app + '/worker.js', 'utf8'), box, { filename: 'worker.js' }); G2.reset(); G2.setEnabled(true);
    const w = box.module.exports.start({ dataDir: tmp, app: new EventEmitter(), settings: { get: (k) => config[k] }, log: { warn() {}, info() {} }, signals: { hasNative: () => true, loadConfig: () => { throw new Error('absent'); }, watch: (i, n, h) => { feeds[i] = h; return Promise.resolve({ available: true, shutdown() {} }); } } });
    const tick = async (t) => { time = t; const fn = timer; timer = null; fn(); for (let i = 0; i < 5; i++) await Promise.resolve(); }; let named = false;
    return { tick, shown, message, sent, weather, event: (m) => helpers.filter((h) => h.onEvent).forEach((h) => h.onEvent(m)), rpm: async (v, t) => { if (!named) { named = true; G2.driver('홍길동', false); } feeds[CDS].statusEngineSpeed2({ actualValueRPMEngineCrankshaft: v }); await tick(t); }, stop: () => { w.stop(); G2.reset(); Date.now = now; } };
}
