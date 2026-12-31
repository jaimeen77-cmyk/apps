'use strict';
// 1.7.38 / helper 0.15.50 / phone app 1.44 (the user: "the car is connected, yet: waiting for the internet, no lyrics"): the lyrics'
// site asked over the phone app when the car has no hotspot, or that does not get through. The app's and the helper's code with a
// phone played over real HTTP; the words are made up.
// Usage: node lyrics-phone.test.js <built stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), repo = path.join(__dirname, '../..');
const L = require(root + '/lyrics'), N = require(root + '/lyrics-net'), M = require('../../native/redline-lead/messages'), W = require('../../native/redline-lead/lyrics-way'), { resetShared, LeadHelper } = require(root + '/lead-helper');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lyrics-phone-')), sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const LRC = '[00:10.00]첫 번째 줄\n[00:12.50]두 번째 줄\n[00:20.00]\n[00:30.00]세 번째 줄\n', song = (t) => ({ title: t, artist: '가수', playing: true, time: { pos: 11000, dur: 200000 } });
(async () => {
    const dir = tmp(), data = tmp(), m = new M.Messages((o) => way.event(JSON.parse(JSON.stringify(o)))), sent = [];
    const way = new N.PhoneWay((o) => { sent.push(o); m.lyrics.ask(JSON.parse(JSON.stringify(o))); }), none = path.join(data, 'none.json'), net = new N.LyricsNet(data, { system: none, phone: way });
    m.sync(true, dir, false, false); const srv = http.createServer((q, r) => m.serve(q, r, q.url.slice(1))); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const unseal = (t) => { const b = Buffer.from(t, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', m.key, b.slice(0, 12)); d.setAuthTag(b.slice(-16)); return JSON.parse(Buffer.concat([d.update(b.slice(12, -16)), d.final()])); };
    let n = 0; const ask = (page, o, key) => new Promise((ok, no) => { const id = o.id || 'q' + ++n, q = http.request({ port: srv.address().port, path: '/msg/' + page, method: 'POST', agent: false }, (r) => { let s = ''; r.on('data', (d) => { s += d; }); r.on('end', () => { const v = JSON.parse(s); ok(Object.assign({ code: r.statusCode }, v.r ? unseal(v.r) : v)); }); }); q.on('error', no); q.end(M.seal(key || m.key, Object.assign({ id }, o))); });
    const poll = (o) => ask('lyrics', Object.assign({ lyrics: true, phone: 'p1' }, o)), there = () => way.there(m.status().lyrics, 0);
    // not wanted: the phone is not told of it, and one that asks stops
    assert.strictEqual((await ask('link', { link: true })).lyrics, undefined); assert.strictEqual((await poll({})).lyrics, false); there(); assert.strictEqual(net.ready(), 'offline'); await assert.rejects(net.get('/api/search?q=a'), { code: 'offline' });
    // wanted: told in the phone's own round; a held request; then the app sees the phone
    assert.strictEqual(net.needPhone(), true); m.lyrics.sync(true); assert.strictEqual((await ask('link', { link: true })).lyrics, true); there(); assert.strictEqual(net.ready(), 'offline', 'no phone app of 1.44 yet');
    let held = poll({}); await sleep(60); assert(m.lyrics.waiting); there(); assert.strictEqual(net.ready(), 'phone');
    assert.strictEqual((await poll({ phone: 'p2' })).lyrics, false, 'one phone is enough'); assert(m.lyrics.waiting);
    assert.strictEqual((await ask('lyrics', { lyrics: true, phone: 'p1' }, crypto.randomBytes(32))).code, 403); assert.strictEqual((await ask('send', { lyrics: true, phone: 'p1' })).code, 403);
    // a song: asked by the phone, its words here, kept
    const urls = []; let answer = () => ({ status: 200, body: JSON.stringify([{ trackName: '하나', artistName: '가수', duration: 200, syncedLyrics: LRC }]) }), run = true;
    const phone = (async () => { let r = await held; while (run && r.lyrics) { let got; if (r.get) { urls.push(r.get.path); got = Object.assign({ n: r.get.n }, answer()); } r = await poll(got ? { got } : {}); } return r; })();
    const y = new L.Lyrics(data, net);
    let wall = 1e12; const live = async (s, until) => { for (let i = 0; i < 200 && !until(); i++) { there(); y.tick(wall += 500, s); await sleep(10); } };
    await live(song('하나'), () => y.status().song === 'have'); assert.strictEqual(y.status().song, 'have', JSON.stringify(y.status())); assert.strictEqual(y.status().net, 'phone'); assert.strictEqual(y.view(song('하나'), 0, 'big').now, '첫 번째 줄');
    assert.deepStrictEqual(urls.map(decodeURIComponent), ['/api/search?track_name=하나&artist_name=가수'], 'the title and the artist, nothing else');
    // the phone without internet: said, tried again later
    answer = () => ({ error: 'phone offline' }); await live(song('둘'), () => y.status().error); assert.strictEqual(y.status().error, 'phone offline'); assert.strictEqual(y.status().want, 1);
    answer = () => ({ status: 200, body: JSON.stringify([{ trackName: '둘', artistName: '가수', duration: 200, syncedLyrics: LRC }]) }); y.retry(wall); await live(song('둘'), () => y.status().song === 'have'); assert.strictEqual(y.status().have, 2);
    // the hotspot there: the car's own way, the phone's only when that does not get through
    fs.writeFileSync(path.join(data, 'uplink.json'), '{"ip":"10.1.1.2","dns":["8.8.8.8"]}'); let direct = 0, bad = false; net.resolve = () => Promise.resolve('104.21.1.1'); net.request = () => { direct++; return bad ? Promise.reject(Object.assign(new Error('x'), { code: 'timeout' })) : Promise.resolve({ status: 200, body: '[]' }); };
    assert.strictEqual(net.ready(), 'ok'); assert.strictEqual(net.needPhone(), false); await net.get('/api/search?q=a'); assert.strictEqual(direct, 1); const before = urls.length; bad = true; there(); assert.strictEqual((await net.get('/api/search?q=b')).status, 200); assert.deepStrictEqual([direct, urls.length], [2, before + 1]); assert.strictEqual(net.needPhone(), true);
    there(); await net.get('/api/search?q=c'); assert.strictEqual(direct, 2, 'the phone for the next ten minutes'); net.failedAt = Date.now() - 600001; assert.strictEqual(net.needPhone(), false); fs.unlinkSync(path.join(data, 'uplink.json'));
    // not wanted any more: the phone stops; and one that does not answer does not hold the lyrics up
    run = true; m.lyrics.sync(false); assert.strictEqual((await phone).lyrics, false); assert.strictEqual(m.status().lyrics.on, false);
    { const w = new N.PhoneWay(() => true, Date.now, 30); await assert.rejects(w.get('/api/search?q=a'), { code: 'phone timeout' }); const p = w.get('/api/search?q=a'), q = w.get('/api/search?q=b'); await assert.rejects(p, { code: 'phone' }); w.event({ n: w.n - 1, status: 200, body: 'old' }); w.event({ n: w.n, status: 200, body: 'new' }); assert.strictEqual((await q).body, 'new'); await assert.rejects(new N.PhoneWay(() => false).get('/api/search?q=a'), { code: 'phone' }); }
    // another place than the site's search is not handed on
    { const w = new W.LyricsWay(() => '', () => {}); w.sync(true); ['/api/publish', '/api/search?q=a b', 'https://x/', '/api/search'].forEach((p) => { w.ask({ n: 1, path: p }); assert.strictEqual(w.want, null, p); }); w.ask({ n: 1, path: '/api/search?q=a' }); assert(w.want); }
    assert.strictEqual(W.read({ id: 'a', phone: 'p', got: { n: 1, status: 200, body: 'x'.repeat(200001) } }).got.error, 'answer');
    // the app hands the helper's line on (forgotten once: 1.6.85), asks for it, and the pieces carry the same versions
    { const { EventEmitter } = require('events'), s = new EventEmitter(); s.write = () => {}; s.destroy = () => {}; const h = new LeadHelper(null, Date.now, () => s), seen = []; h.onEvent = (x) => seen.push(x); h.sync(true, 1); s.emit('connect'); s.emit('data', '{"t":"lyrics","n":1,"status":200,"body":"[]"}\n'); assert.strictEqual(seen.length, 1); h.sync(false, 2); }
    const src = fs.readFileSync(path.join(repo, 'apps/cluster_redline/worker.js'), 'utf8'); ["m.t === 'lyrics') lyricsWay.event(m)", 'cmd.lyrics = msgOn && lyricsPhone', '{ phone: lyricsWay }', 'lyricsWay.there('].forEach((x) => assert(src.includes(x), x));
    assert(JSON.parse(fs.readFileSync(path.join(repo, 'native/redline-lead/component.json'), 'utf8')).files.some((f) => f.path === 'lyrics-way.js'));
    // the settings say which way
    { const { SettingsPage } = require(root + '/settings-ui'), { Canvas } = require(root + '/kit/canvas'), spec = require(root + '/kit/app-spec.json'), values = {}; spec.settings.forEach((s) => { values[s.key] = s.default; }); Object.assign(values, { hudDesign: 'rl-music', musicLook: 'cover' });
      const p = new SettingsPage({ schema: spec.settings, get: (k) => values[k], set() {} }, null, 'x'); p.selectTab(1); p.display = () => 'hud'; p.open = 'lyricsMore';
      const words = (net) => { const out = [], cv = new Canvas(1600, 520), text = cv.text; cv.text = function (t, x) { const s = String(t), wide = cv.textWidth ? cv.textWidth(s, arguments[3], arguments[5]) : 0; out.push(s); if (/인터넷|Internet/.test(s)) assert(x + wide < 1560, s + ' ' + wide); return text.apply(cv, arguments); }; p.draw(cv, null, { lyrics: { net, have: 0, want: 1, none: 0, song: 'want', error: null }, music: { title: 'a', artist: 'b' } }); return out.join('\n'); };
      assert(/폰 앱으로 연결됨/.test(words('phone'))); assert(/HUD 메시지 폰 앱\(1\.44\)/.test(words('offline'))); if (process.env.SHOT) for (const net of ['phone', 'offline']) { const cv = new Canvas(1600, 520); p.draw(cv, null, { lyrics: { net, have: net === 'phone' ? 5 : 0, want: net === 'phone' ? 0 : 5, none: 0, song: net === 'phone' ? 'have' : 'want', key: null, error: null }, music: { title: '그남자 그여자 (feat. 장혜진)', artist: '바이브' } }); fs.writeFileSync(process.env.SHOT + net + '.rgba', cv.d); } }
    resetShared(); srv.close(); console.log('PASS: lyrics over the phone app');
})().catch((e) => { console.error(e); process.exit(1); });
