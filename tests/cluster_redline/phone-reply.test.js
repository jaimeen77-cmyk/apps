'use strict';
// 1.6.74 / helper 0.15.7 / phone app 1.5 (the user: "hold it and choose"): the roller held on an open message chooses a ready reply.
// Usage: node phone-reply.test.js <built cluster_redline stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), lead = path.join(__dirname, '../../native/redline-lead');
const M = require(lead + '/messages'), PM = require(root + '/phone-message');
const msg = (o) => Object.assign({ app: 'kakao', who: '홍길동', text: '어디쯤 왔어?', same: 'a1', reply: true }, o), out = [];
const open = (o, send) => { out.length = 0; const b = new PM.MessageBox(send || ((x) => { out.push(x); return true; })); b.add(msg(o), 0); b.view(0); b.press(100); b.release(80, 180); assert.strictEqual(b.view(200).kind, 'open'); return b; };
const hold = (b, t) => { b.press(t); assert.strictEqual(b.view(t + 500).kind, 'open'); assert.strictEqual(b.view(t + 600).kind, 'pick', 'opens while still held'); b.release(900, t + 900); };
const shot = (n, v) => { const im = PM.draw(v); if (process.env.SHOT) fs.writeFileSync(process.env.SHOT + '-' + n + '.png', im.png()); return im; };
{   // held, turned, pressed, 3 s, sent
    const b = open(); shot('open', b.view(300)); hold(b, 1000); let v = b.view(2000); assert.deepStrictEqual([v.kind, v.text, v.who], ['pick', '전화할게요', '홍길동'], 'the first of the user\'s three'); assert.deepStrictEqual([v.before, v.after], ['', '운전 중이에요']);
    b.turn(2, 2100); assert.strictEqual(b.view(2100).text, '10분 뒤 도착해요'); b.turn(-9, 2200); assert.strictEqual(b.view(2200).text, '전화할게요'); b.turn(1, 2300); shot('pick', b.view(2300));
    b.press(2400); b.release(60, 2460); v = b.view(2460); assert.deepStrictEqual([v.kind, v.sec], ['wait', 3]); shot('wait', v); b.view(5300); assert.strictEqual(out.length, 0, 'not before 3 s');
    v = b.view(5400); assert.strictEqual(v.kind, 'sending'); shot('sending', v); assert.strictEqual(out.length, 1); assert.deepStrictEqual([out[0].t, out[0].same, out[0].text], ['reply', 'a1', '운전 중이에요']);
    b.press(5500); b.view(5600); b.replied({ rid: 'other', ok: true }, 5600); assert.strictEqual(b.view(5600).kind, 'sending'); b.replied({ rid: out[0].rid, ok: true }, 5700); v = b.view(5700); assert.strictEqual(v.result, 'sent'); shot('sent', v); assert.strictEqual(b.view(5700 + PM.DONE_MS), null); assert.strictEqual(out.length, 1);
}
{   // taken back; chosen again; "no reply"; left alone: nothing goes
    let b = open(); hold(b, 1000); b.press(2000); b.view(2100); b.press(3000); assert.strictEqual(b.view(3000).kind, 'pick'); b.turn(9, 3100); assert.strictEqual(b.view(3100).text, '답장 안 함'); shot('none', b.view(3100)); b.press(3200); assert.strictEqual(b.view(3200), null); assert.strictEqual(out.length, 0);
    b = open(); hold(b, 1000); assert.strictEqual(b.view(1600 + PM.PICK_MS), null); assert.strictEqual(out.length, 0);
}
{   // short: closed when let go, as before; no reply possible: at once and no hint; a turn still moves the text only
    let b = open(); b.press(1000); assert.strictEqual(b.view(1100).kind, 'open'); b.release(150, 1150); assert.strictEqual(b.view(1150), null);
    b = open({ text: '가나다라 '.repeat(60) }); b.turn(99, 500); assert.strictEqual(b.view(500).kind, 'open'); assert(b.view(500).top > 0); assert.strictEqual(b.view(500).reply, true);
    b = open({ reply: undefined }); assert(!('reply' in JSON.parse(JSON.stringify(b.view(300))))); b.press(1000); assert.strictEqual(b.view(1000), null); b = open({ same: undefined }); b.press(1000); assert.strictEqual(b.view(1000), null, 'nothing to answer to');
}
{   // a warning: the wait stands still and takes no press; then it goes on
    const b = open(); hold(b, 1000); b.press(2000); b.view(2000); for (let t = 2100; t <= 20000; t += 100) assert.strictEqual(b.view(t, true), null); b.press(20000); assert.strictEqual(out.length, 0); assert.strictEqual(b.view(20050).kind, 'wait'); b.view(23100); assert.strictEqual(out.length, 1);
    // held into a warning: not opened behind it
    const c = open(); c.press(1000); c.view(1100, true); c.view(1900, true); assert.strictEqual(c.view(2000).kind, 'open');
}
{   // not sent, not known, no helper, switched off meanwhile; a message that came in between waits
    let b = open(); hold(b, 1000); b.add(msg({ who: '김영희', same: 'b' }), 1700); assert.strictEqual(b.view(1700).kind, 'pick'); b.press(2000); b.view(5000); b.replied({ rid: out[0].rid, ok: false }, 5100); let v = b.view(5100); assert.strictEqual(v.result, 'failed'); shot('failed', v); v = b.view(8000); assert.deepStrictEqual([v.kind, v.who], ['line', '김영희']);
    b = open(); hold(b, 1000); b.press(2000); b.view(5000); v = b.view(5000 + PM.SENDING_MS); assert.strictEqual(v.result, 'unknown'); shot('unknown', v);
    b = open({}, () => false); hold(b, 1000); b.press(2000); assert.strictEqual((b.view(5000), b.view(5001)).result, 'failed');
    b = open(); hold(b, 1000); b.press(2000); b.clear(); assert.strictEqual(b.view(9000), null); assert.strictEqual(out.length, 0);
    b = open({ room: '가족' }); hold(b, 1000); v = b.view(1700); assert.strictEqual(v.who, '홍길동 · 가족', 'a group is named'); shot('group', v);
    b = new PM.MessageBox((x) => out.push(x)); out.length = 0; b.add(PM.SAMPLE(), 0); b.press(10); b.release(50, 60); hold(b, 1000); b.press(2000); b.view(5000); v = b.view(5001); assert.strictEqual(v.result, 'test'); shot('test', v); assert.strictEqual(out.length, 0, 'the test sends nothing');
}
{   // (1.6.77, the user: "let me edit them in the app") the phone's own ones, sent as written, drawn as the HUD can; emptied: the three
    const E = JSON.parse(fs.readFileSync(path.join(__dirname, 'phone-picture.json'), 'utf8')).emoji, em = Object.keys(E)[0], own = ['지금 가고 있어요 ' + em, '회의 끝나고 바로 다시 연락드릴게요. 조금만 기다려 주세요', '네'];
    let b = open({ replies: own, emoji: E }); hold(b, 1000); let v = b.view(1700); assert(/^지금 가고 있어요 [\ue000-\ue00b]$/.test(v.text), v.text); shot('own', v); b.turn(1, 1800); shot('long', b.view(1800)); assert.strictEqual(b.view(1800).after, '네'); b.turn(2, 1900); assert.strictEqual(b.view(1900).text, '답장 안 함'); b.turn(-9, 2000); b.press(2100); b.view(2100); b.view(5100); assert.strictEqual(out[0].text, own[0]);
    b.replied({ rid: out[0].rid, ok: true }, 5200); b.view(9000); b.add(PM.SAMPLE(), 9100); b.press(9100); hold(b, 9200); assert.strictEqual(b.view(9900).after.slice(0, 2), '회의', 'the test message shows them too'); assert.strictEqual(PM.wordsOf([]).length, 3); assert.deepStrictEqual(PM.wordsOf([' ', 5, 'a']), ['a']); assert.strictEqual(PM.wordsOf(Array(20).fill('x')).length, 8);
}
{   // the drawings: inside the picture, the chosen one on yellow
    const b = open(); hold(b, 1000); const im = PM.draw(b.view(1700)), at = (x, y) => Array.from(im.d.slice((y * im.w + x) * 4, (y * im.w + x) * 4 + 4)); assert.deepStrictEqual(at(40, 168), [254, 229, 0, 255]); assert.strictEqual(at(40, 110)[3], 0);
    assert(PM.isLarge(b.view(1700)) && !PM.isLarge({ kind: 'line' })); assert.strictEqual(PM.coverOf(b.view(1700), {}).h, PM.coverOf({ kind: 'open' }, {}).h);
}
// the helper: the roller let go; the phone that waits gets the reply, sealed for its own request
(async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reply-')), sent = [], m = new M.Messages((x) => sent.push(x)); m.sync(true, dir, true, true); const key = fs.readFileSync(path.join(dir, M.KEY));
    m.list = [{ field: 'statusRotaryPress', sid: 0xb505, event: 0x8008 }]; ['01', '03', '01', '00', '00'].forEach((v) => m.line('ev 0xb505 0x8008 ' + v)); assert.deepStrictEqual(sent.map((s) => [s.press, s.up]), [[true, undefined], [undefined, true]]); assert(sent[1].ms >= 0 && sent[1].ms < 1000); sent.length = 0;
    const srv = http.createServer((q, r) => m.serve(q, r, q.url.slice(1))); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    const reqs = [], post = (u, o, k) => new Promise((ok, no) => { const q = http.request({ port: srv.address().port, host: '127.0.0.1', path: '/' + u, method: 'POST' }, (r) => { let s = ''; r.on('data', (d) => { s += d; }); r.on('end', () => ok({ code: r.statusCode, v: JSON.parse(s) })); }); q.on('error', no); reqs.push(q); q.end(M.seal(k || key, o)); });
    const read = (s) => { const b = Buffer.from(s, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key, b.slice(0, 12)); d.setAuthTag(b.slice(-16)); return JSON.parse(Buffer.concat([d.update(b.slice(12, -16)), d.final()]).toString()); }, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
    assert.strictEqual((await post('msg/send', { id: '1', app: 'kakao', who: 'a', text: 'b', same: 'a1', reply: true })).code, 200); assert.strictEqual(sent.pop().reply, true); await post('msg/send', { id: '2', app: 'kakao', who: 'a', text: 'b', reply: true }); assert(!('reply' in sent.pop()), 'without its mark it cannot be answered');
    assert.strictEqual((await post('msg/wait', { id: 'x', wait: true }, crypto.randomBytes(32))).code, 403); assert.strictEqual((await post('msg/wait', { id: 'x', who: 'a' })).code, 403); assert.strictEqual((await post('msg/send', { id: 'x', wait: true })).code, 403);
    await post('msg/send', { id: '2b', app: 'sms', who: 'a', text: 'b', same: 'a1', reply: true, replies: [' 네\u0007 ', '', 5, 'x'.repeat(99)].concat(Array(9).fill('y')) }); { const r = sent.pop().replies; assert.deepStrictEqual(r.slice(0, 2), ['네', 'x'.repeat(60)]); assert(r.length <= 8); } await post('msg/send', { id: '2c', app: 'sms', who: 'a', text: 'b', same: 'a1', replies: ['네'] }); assert(!('replies' in sent.pop()));
    // it waits, then the driver chooses
    let p = post('msg/wait', { id: 'w1', wait: true }); await sleep(60); m.replyTo({ rid: 'r1', same: 'a1', text: '운전 중이에요' }); let a = await p; assert.deepStrictEqual(read(a.v.r), { for: 'w1', rid: 'r1', same: 'a1', text: '운전 중이에요' }); assert(!/r1/.test(JSON.stringify(a.v).replace(a.v.r, '')));
    await post('msg/send', { id: '3', replied: 'r1', ok: true }); assert.deepStrictEqual(sent.pop(), { t: 'replied', rid: 'r1', ok: true });
    // chosen between two requests: the next one gets it, once
    m.replyTo({ rid: 'r2', same: 'a1', text: '네' }); a = await post('msg/wait', { id: 'w2', wait: true }); assert.strictEqual(read(a.v.r).rid, 'r2'); assert.strictEqual(m.reply, null);
    // a second request answers the first with nothing; a phone that left is forgotten
    p = post('msg/wait', { id: 'w3', wait: true }); await sleep(40); const p4 = post('msg/wait', { id: 'w4', wait: true }).catch(() => null); assert.deepStrictEqual((await p).v, { ok: true }); await sleep(40); assert.strictEqual(m.waiting.id, 'w4'); reqs.pop().destroy(); await sleep(80); assert.strictEqual(m.waiting, null); await p4;
    // no phone comes: said after 8 s; switched off: the one that waits is let go
    m.replyTo({ rid: 'r5', same: 'a1', text: '네' }); await sleep(M.REPLY_MS + 100); assert.deepStrictEqual(sent.pop(), { t: 'replied', rid: 'r5', ok: false });
    m.replyTo({ rid: '', same: 'a1', text: '네' }); assert.strictEqual(m.reply, null); p = post('msg/wait', { id: 'w6', wait: true }); await sleep(40); const log = fs.readFileSync(path.join(dir, M.LOG), 'utf8'); m.sync(false); assert.deepStrictEqual((await p).v, { ok: true });
    assert(/roller: let go after \d+ ms/.test(log) && /reply handed to the phone/.test(log) && !/운전|네/.test(log)); assert.strictEqual((await post('msg/wait', { id: 'w7', wait: true })).code, 403); srv.close();
    console.log('phone-reply: ok');
})().catch((e) => { console.error(e); process.exit(1); });
