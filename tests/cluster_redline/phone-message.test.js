'use strict';
// 1.6.65 / helper 0.15.0 (the user: KakaoTalk and text messages on the HUD, "2-B", the roller turned scrolls the text): the
// sealed message from the phone, the roller's bytes, the hold of the car's list, the box, its pictures, the settings screen.
// Usage: node phone-message.test.js <built cluster_redline stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), lead = path.join(__dirname, '../../native/redline-lead');
const M = require(lead + '/messages'), { Share } = require(lead + '/share'), PM = require(root + '/phone-message'), D = require(root + '/display-config');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'msg-'));
const seal = (key, o) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); return Buffer.concat([iv, c.update(JSON.stringify(o)), c.final(), c.getAuthTag()]).toString('base64'); };

// the box: only the sender first; pressed: large; turned: the text moves, not past its ends; pressed again: the next, then closed
{
    const b = new PM.MessageBox(), long = '가나다라 마바사아 '.repeat(30);
    b.add({ app: 'kakao', who: '홍길동', text: long }, 0); b.add({ app: 'sms', who: '김영희', text: '도착했어요 😀' }, 1000);
    let v = b.view(1100); assert.deepStrictEqual([v.kind, v.app, v.who, v.more], ['line', 'sms', '김영희', 1]); assert(!('text' in v) && !('rows' in v), 'the line does not hold the text');
    b.press(1200); v = b.view(1200); assert.deepStrictEqual([v.kind, v.rows, v.more, v.left], ['open', ['도착했어요'], 1, 1], 'an emoji the fonts cannot draw is left out');
    b.press(1300); v = b.view(1300); assert.strictEqual(v.who, '홍길동'); assert(v.total > PM.ROWS); assert.strictEqual(v.top, 0);
    b.turn(-1, 1400); assert.strictEqual(b.view(1400).top, 0); b.turn(2, 1500); assert.strictEqual(b.view(1500).top, 2);
    b.turn(99, 1600); v = b.view(1600); assert.strictEqual(v.top, v.total - PM.ROWS); assert.strictEqual(v.rows.length, PM.ROWS); b.turn(-1, 1700); assert.strictEqual(b.view(1700).top, v.top - 1);
    b.add({ app: 'sms', who: '새 사람', text: 'x' }, 1800); v = b.view(1800); assert.deepStrictEqual([v.who, v.more], ['홍길동', 1], 'a new one does not replace the one being read');
    b.press(1900); b.press(2000); assert.strictEqual(b.view(2000), null);
}
// not pressed: gone after 8 s, not kept; turning gives time to read; an alert hides it, takes no press, and its time waits
{
    const b = new PM.MessageBox(); b.add({ app: 'sms', who: 'a', text: 'b' }, 0); b.view(0); assert(b.view(PM.LINE_MS - 1)); assert.strictEqual(b.view(PM.LINE_MS), null); b.press(9000); assert.strictEqual(b.view(9000), null);
    b.add({ app: 'sms', who: 'a', text: 'b' }, 10000); b.press(10000); b.view(10000); b.turn(1, 14900); assert(b.view(14900 + PM.TURN_MS - 1)); assert.strictEqual(b.view(14900 + PM.TURN_MS), null);
    b.add({ app: 'sms', who: 'a', text: 'b' }, 30000); b.view(30000); for (let t = 30100; t <= 50000; t += 100) assert.strictEqual(b.view(t, true), null); b.press(50000); assert.strictEqual(b.view(50050).kind, 'line');
    assert.strictEqual(PM.plain('😀😀'), '(이모티콘)'); assert.deepStrictEqual(PM.rowsOf('가\n나'), ['가', '나']);
}
// the pages opened for a while reach the background app (1.6.43-1.6.64: normalize put these back to 0)
{
    const P = require(root + '/policy'); ['setupPageUntil', 'reportPageUntil', 'msgPageUntil', 'msgTestAt'].forEach((k) => { assert.strictEqual(P.settings({ [k]: 5 })[k], 5, k); assert.strictEqual(P.settings({ [k]: 'x' })[k], 0, k); });
}
// the pictures: inside the HUD the driver sees; the layer made once a kind, repainted only when something changes, dropped after
{
    const V = D.HUD_VIEW, P = require(root + '/policy'), inside = (r) => r.x >= V.x && r.y >= V.y && r.x + r.w <= V.x + V.w && r.y + r.h <= V.y + V.h, box = (r) => [r.x, r.y, r.w, r.h], c0 = P.settings({});
    assert.deepStrictEqual(box(D.msgRect(c0, 'Msg')), [452, 100, 229, 114], '(1.6.84, the user) a sixth of the HUD, at its upper right'); assert(Math.abs(229 * 114 / (V.w * V.h) - 1 / 6) < 0.002); assert.deepStrictEqual(box(D.msgRect(c0, 'MsgLine')), [452, 100, 229, 31], 'at the text\'s top left corner');
    const small = P.settings({ hudMsgScale: 150, hudMsgOffsetX: -500, hudMsgOffsetY: 86, hudMsgLineScale: 140, hudMsgLineOffsetY: -120 }); assert.deepStrictEqual(box(D.msgRect(small, 'Msg')), [119, 186, 344, 171]); assert(inside(D.msgRect(small, 'MsgLine'))); assert.deepStrictEqual(box(D.msgRect(small, 'MsgLine')), [119, 186, 344, 31], 'one place for the three, the letters as large'); assert.deepStrictEqual(box(D.msgRect(P.settings({ hudMsgScale: 50 }), 'Msg')), [452, 100, 115, 57], 'made smaller from that corner'); for (const s of [50, 100, 200]) for (const x of [-1000, 0, 1000]) ['Msg', 'MsgLine', 'MsgCall'].forEach((k) => assert(inside(D.msgRect(P.settings({ hudMsgScale: s, hudMsgOffsetX: x, hudMsgOffsetY: x }), k)))); assert.strictEqual(P.settings({ hudMsgScale: 10 }).hudMsgScale, 50);
    // covered: its own place and a little around it, the layout beside it stays (the whole HUD before 1.6.84)
    assert.deepStrictEqual(box(PM.coverOf({ kind: 'open' }, c0)), [448, 100, 233, 118]); assert.deepStrictEqual(box(PM.coverOf({ kind: 'line' }, c0)), [448, 100, 233, 35]); assert.deepStrictEqual(box(PM.coverOf({ kind: 'line' }, small)), [119, 182, 348, 39]);
    let n = 0, dropped = 0; const moved = P.settings({ hudMsgOffsetX: -200, hudMsgOffsetY: 50 }), px = {}, place = {}, o = new PM.MessageOverlay({ image(q) { place[++n] = q; return n; }, pixels(ref, r, b) { px[ref] = (px[ref] || 0) + 1; if (place[ref].z === 13) { assert.strictEqual(b.length, place[ref].iw * place[ref].ih * 4); for (let i = 0; i < b.length; i += 4) assert.deepStrictEqual([b[i], b[i + 1], b[i + 2], b[i + 3]], [0, 0, 0, 255], 'black, nothing through it'); } else assert(b.some((x) => x)); }, set(ref, q) { Object.assign(place[ref], q); }, drop() { dropped++; } }), b = new PM.MessageBox();
    b.add({ app: 'kakao', who: '아주 긴 이름의 단체 대화방에 있는 사람 이름입니다 정말로', text: '안녕' }, 0); assert(o.tick(b.view(0), c0)); o.tick(b.view(66), c0); assert.deepStrictEqual([n, px], [2, { 1: 1, 2: 1 }]); assert(place[1].z < place[2].z && place[1].visible);
    b.press(100); o.tick(b.view(100), c0); assert.deepStrictEqual([n, px, dropped], [3, { 1: 1, 2: 1, 3: 1 }, 1]); assert.deepStrictEqual(box(place[1]), [448, 100, 233, 118]); assert.deepStrictEqual([place[3].iw, place[3].ih], [229, 114], 'made at the size it shows'); o.tick(b.view(100), moved); assert.deepStrictEqual([box(place[3]), px[3], box(place[1])], [[252, 150, 229, 114], 1, [248, 146, 237, 122]], 'moved without a new picture'); assert.deepStrictEqual([n, dropped], [3, 1]);
    assert.strictEqual(o.tick(null), false); assert.strictEqual(dropped, 3);
}
// (1.6.84, the user) the text's size: more or fewer letters and rows, inside the message; changed while one is open too
{
    const b = new PM.MessageBox(), long = '가나다라 마바사아 '.repeat(30), at = (pct) => { b.setText(pct); return b.view(200); }; b.add({ app: 'kakao', who: '홍길동', text: long }, 0); b.press(100);
    const v = at(100), more = at(60), less = at(150); assert(more.total < v.total && v.total < less.total); assert.deepStrictEqual([more.rows.length, v.rows.length, less.rows.length], [5, 3, 2]); b.turn(999, 300); assert.strictEqual(b.view(300).top, less.total - 2); assert.strictEqual(at(60).top, more.total - 5, 'still at the end');
    // (the user) the message made larger or smaller: the letters stay as large, more or fewer of them fit; the scroll and the reply too
    const P = require(root + '/policy'), boxAt = (z) => PM.openBox(P.settings({ hudMsgScale: z, hudMsgOffsetX: -229 })); assert.deepStrictEqual(boxAt(100), { w: 562, h: 280 }); assert.strictEqual(PM.sizeOf(100, boxAt(200)).size, PM.SIZE);
    b.setText(100, boxAt(200)); const wide = b.view(200); assert(wide.rows.length === 7 && wide.total < v.total); b.setText(100, boxAt(50)); assert.strictEqual(b.view(200).rows.length, 1); b.setText(100);
    for (const z of [50, 70, 100, 150, 200]) { const c = P.settings({ hudMsgScale: z, hudMsgOffsetX: -229 }); for (const q of [{ kind: 'line' }, { kind: 'call' }, { kind: 'pick', text: '운전 중이에요', before: 'a', after: 'b', left: 1 }, { kind: 'wait', text: '운전 중이에요', sec: 2, left: 1 }, { kind: 'done', text: 'a', result: 'sent' }, { kind: 'done', text: 'a', result: 'failed' }]) { const g = PM.boxOf(q, c), im = PM.draw(Object.assign({ app: 'kakao', who: '홍길동' }, q), g), at = PM.rectOf(q, c); assert.deepStrictEqual([im.w, im.h], [g.w, g.h]); assert(at.x >= 119 && at.x + at.w <= 681 && at.w >= (PM.isLarge(q) ? 0 : 229)); for (let y = 0; y < im.h; y++) assert.strictEqual(im.d[(y * im.w + im.w - 1) * 4 + 3], 0, q.kind + ' ' + z + ' %: not cut off'); } }
    // (1.6.86, the user in the car) choosing a reply: the ones before and after it always show, whatever the message's size
    for (const z of [50, 90, 100, 200]) { const c = P.settings({ hudMsgScale: z }), q = { kind: 'pick', app: 'kakao', who: '홍길동', text: '운전 중이에요', left: 1 }, g = PM.boxOf(q, c), a = PM.draw(Object.assign({ before: '전화할게요', after: '10분 뒤 도착해요' }, q), g), n = PM.draw(q, g), mid = g.h / 2, diff = (y0, y1) => { let k = 0; for (let i = y0 * g.w * 4 + 3; i < y1 * g.w * 4; i += 4) if (a.d[i] !== n.d[i]) k++; return k; };
        assert(g.w >= 562 && diff(60, Math.round(mid) - 30) > 200 && diff(Math.round(mid) + 60, g.h) > 200, z + ' %'); assert.deepStrictEqual(PM.rectOf(Object.assign({}, q, { kind: 'open' }), c), D.msgRect(c, 'Msg'), 'the message itself as set'); }
    [60, 80, 100, 130, 150].forEach((pct) => { const im = PM.draw(at(pct)); for (let y = 263; y < 266; y++) for (let x = 0; x < 540; x++) assert.strictEqual(im.d[(y * im.w + x) * 4 + 3], 0, pct + ' %: clear of the time bar'); });
    const im = PM.draw(at(100)), s = PM.sized(im, 229, 114), sum = (q) => { let n = 0; for (let i = 3; i < q.d.length; i += 4) n += q.d[i]; return n / q.w / q.h; }; assert.deepStrictEqual([s.w, s.h], [229, 114]); assert(Math.abs(sum(s) - sum(im)) < 1, 'nothing lost made smaller'); assert.strictEqual(PM.sized(im, 562, 280), im);
}
// (1.6.88, the user: "holding it, not answer but send a message") the caller's own box: with the gate short answers and held opens the
// texts while it rings on; without it the call is declined as soon as the roller was held, and the text chosen after that
{
    const make = (gate, more) => { const out = [], c = new PM.CallBox((o) => { out.push(o); return true; }), ring = Object.assign({ call: 'ring', app: 'tel', who: '홍길동', same: 'k1', decline: true, answer: true, text: true, gate }, more); c.set(ring, 0); return { c, out, ring, acts: () => out.map((o) => o.act + (o.text ? ' ' + o.text : '')) }; };
    let { c, out, ring, acts } = make(true), v = c.view(0); assert.deepStrictEqual([v.kind, v.answer, v.text, c.takes(), c.keeps()], ['call', true, true, true, true]);
    c.press(100); c.release(200, 300); assert.deepStrictEqual(acts(), ['answer'], 'short: answered by the phone'); assert.strictEqual(out[0].same, 'k1'); c.replied({ rid: out[0].rid, ok: true }, 400); assert.strictEqual(c.view(400).kind, 'call'); c.set({ call: 'end', app: 'tel', answered: true }, 500); assert.strictEqual(c.view(500), null); assert(!c.takes() && !c.keeps());
    ({ c, out, ring, acts } = make(true)); c.view(0); c.press(100); assert.strictEqual(c.view(600).kind, 'call'); v = c.view(700); assert.deepStrictEqual([v.kind, v.text, v.after, v.call], ['pick', '운전 중이라 못 받아요', '곧 전화할게요', true]); assert.deepStrictEqual(acts(), [], 'it rings on while choosing'); c.release(900, 1000); assert.strictEqual(c.view(1000).kind, 'pick');
    c.turn(1, 1100); c.press(1200); c.release(50, 1250); assert.deepStrictEqual(acts(), ['decline']); v = c.view(1300); assert.deepStrictEqual([v.kind, v.text, v.sec], ['wait', '곧 전화할게요', 3]); c.replied({ rid: out[0].rid, ok: true }, 1400); c.set({ call: 'end', app: 'tel' }, 1500);
    v = c.view(4300); assert.strictEqual(v.kind, 'sending'); assert.deepStrictEqual(acts(), ['decline', 'text 곧 전화할게요']); c.replied({ rid: out[1].rid, ok: true }, 4500); assert.deepStrictEqual([c.view(4500).kind, c.view(4500).result], ['done', 'sent']); assert.strictEqual(c.view(4500 + PM.DONE_MS), null); assert(!c.takes());
    // taken back in the 3 s: declined all the same, and no text
    ({ c, out, ring, acts } = make(true)); c.view(0); c.press(0); c.view(700); c.press(800); c.press(900); assert.strictEqual(c.view(900).kind, 'pick'); c.turn(9, 1000); assert.strictEqual(c.view(1000).text, '문자 안 보냄'); c.press(1100); c.replied({ rid: out[0].rid, ok: true }, 1200); assert.deepStrictEqual([c.view(1200).result, acts()], ['declined', ['decline']]);
    // not chosen in time: still ringing, nothing done; the last one declines without a text
    ({ c, out, ring, acts } = make(true)); c.view(0); c.press(0); c.view(700); c.set(ring, 8000); c.view(700 + PM.PICK_MS); assert.strictEqual(c.view(700 + PM.PICK_MS + 1).kind, 'call'); assert.deepStrictEqual(acts(), []); c.press(11000); c.view(11700); c.turn(9, 11700); assert.strictEqual(c.view(11700).text, '문자 없이 거절'); c.press(11800); assert.deepStrictEqual([c.view(11800).kind, c.view(11800).only], ['sending', true]); assert.strictEqual(c.view(11800 + PM.SENDING_MS).result, 'nodecline', 'no word from the phone');
    // answered on the phone while choosing: gone; the phone could not decline: said, and no text goes
    ({ c, out, ring, acts } = make(true)); c.view(0); c.press(0); c.view(700); c.set({ call: 'end', app: 'tel', answered: true }, 900); assert.strictEqual(c.view(900), null);
    ({ c, out, ring, acts } = make(true)); c.view(0); c.press(0); c.view(700); c.press(800); c.replied({ rid: out[0].rid, ok: false }, 900); assert.strictEqual(c.view(900).result, 'nodecline'); c.set(ring, 4000); assert.strictEqual(c.view(5000).kind, 'call'); assert.deepStrictEqual(acts(), ['decline']);
    // no gate: a short press is the car's, held declines first
    ({ c, out, ring, acts } = make(false)); v = c.view(0); assert(!v.answer && v.decline && !c.keeps()); c.press(0); c.release(200, 200); assert.deepStrictEqual(acts(), []); c.press(1000); c.release(800, 1800); assert.deepStrictEqual(acts(), ['decline']); assert.strictEqual(c.view(1800).kind, 'pick'); c.press(1900); c.view(4900); assert.deepStrictEqual(acts(), ['decline', 'text 운전 중이라 못 받아요']);
    // no text possible: held only declines; the user's own texts; a warning shows: the roller does nothing; the test sends nothing; no helper
    ({ c, out, ring, acts } = make(true, { text: false })); c.view(0); c.press(0); assert.strictEqual(c.view(700).only, true); c.replied({ rid: out[0].rid, ok: true }, 800); assert.strictEqual(c.view(800).result, 'declined'); c.view(4000); assert.strictEqual(c.view(4001), null, 'the declined call does not come back');
    ({ c, out, ring, acts } = make(true, { replies: ['나중에요'] })); c.view(0); c.press(0); assert.strictEqual(c.view(700).text, '나중에요'); assert.strictEqual(c.view(800, true), null); c.press(850); assert.deepStrictEqual(acts(), []);
    ({ c, out, ring, acts } = make(true)); assert.strictEqual(c.view(0, true), null); c.press(10); assert(!c.takes()); c.release(900, 900); assert.deepStrictEqual(acts(), []);
    ({ c, out, ring, acts } = make(true, { same: 'test1' })); c.view(0); c.press(0); c.view(700); c.press(800); assert.strictEqual(c.view(3800).result, 'test'); assert.deepStrictEqual(acts(), ['decline']);
    { const n = new PM.CallBox(() => false); n.set(ring, 0); n.view(0); n.press(0); n.view(700); n.press(800); assert.strictEqual(n.view(800).result, 'nodecline'); }
    // an ordinary call without any of it: as before
    { const n = new PM.CallBox(() => true); n.set({ call: 'ring', app: 'tel', who: '홍길동' }, 0); assert.deepStrictEqual(n.view(0), { kind: 'call', app: 'tel', who: '홍길동', video: false }); n.press(0); assert(!n.takes() && !n.keeps()); n.release(900, 900); assert.strictEqual(n.view(900).kind, 'call'); }
    // the pictures: inside the HUD at every size, nothing cut off
    const P = require(root + '/policy'), V = D.HUD_VIEW;
    for (const z of [50, 100, 200]) for (const q of [{ kind: 'call', decline: true, answer: true, text: true }, { kind: 'call', decline: true, text: true }, { kind: 'call', decline: true }, { kind: 'sending', only: true }, { kind: 'done', result: 'declined' }, { kind: 'done', result: 'nodecline' }, { kind: 'done', result: 'noanswer' }]) {
        const cfg = P.settings({ hudMsgScale: z, hudMsgOffsetX: -229, hudMsgOffsetY: 160 }), w = Object.assign({ app: 'tel', who: '아주 긴 이름의 거래처 담당자 이름입니다', left: 0 }, q), r = PM.rectOf(w, cfg), g = PM.boxOf(w, cfg), im = PM.draw(w, g); assert(r.x >= V.x && r.y >= V.y && r.x + r.w <= V.x + V.w && r.y + r.h <= V.y + V.h, z + JSON.stringify(q) + JSON.stringify(r)); assert.deepStrictEqual([im.w, im.h], [g.w, g.h]);
        for (let y = 0; y < im.h; y++) assert.strictEqual(im.d[(y * im.w + im.w - 1) * 4 + 3], 0, 'not cut off'); for (let x = 0; x < im.w; x++) assert.strictEqual(im.d[((im.h - 1) * im.w + x) * 4 + 3], 0, 'nor below'); }
}
// a call: while the phone says it rings; the end lost, or too long, gone too; the band's picture
{
    const c = new PM.CallState(), ring = { call: 'ring', app: 'tel', who: '홍길동' }; c.set(ring, 0); assert.deepStrictEqual(c.view(0), { kind: 'call', app: 'tel', who: '홍길동', video: false }); c.set({ call: 'end' }, 100); assert.strictEqual(c.view(100), null);
    c.set(ring, 1000); assert(c.view(1000 + PM.CALL_KEEP_MS - 1)); assert.strictEqual(c.view(1000 + PM.CALL_KEEP_MS), null);
    for (let t = 50000; t < 150000; t += 4000) c.set(ring, t); assert.strictEqual(c.view(147000), null, 'after 90 s'); c.set(Object.assign({}, ring, { who: '김영희' }), 147500); assert(c.view(147500), 'another caller');
    const r0 = D.msgRect({}, 'MsgCall'); assert.deepStrictEqual([r0.x, r0.y, r0.w, r0.h], [452, 100, 229, 47]); const k = PM.coverOf({ kind: 'call' }, {}); assert.deepStrictEqual([k.x, k.y, k.w, k.h], [448, 100, 233, 51]);
    [['tel', '아주 긴 이름의 거래처 담당자 이름입니다'], ['kakao', '홍길동'], ['tel', '']].forEach(([app, who]) => { const im = PM.draw({ kind: 'call', app, who, video: true }); assert(im.d.some((x) => x)); for (let y = 0; y < im.h; y++) assert.strictEqual(im.d[(y * im.w + im.w - 1) * 4 + 3], 0, 'not cut off'); });
}
// (1.6.71) the phone's emoji between the letters and the message's picture at the right (phone-picture.json: made by the phone app's own code, PictureTest.java)
{
    const E = require(root + '/phone-emoji'), { Canvas } = require(root + '/kit/canvas'), F = JSON.parse(fs.readFileSync(path.join(__dirname, 'phone-picture.json'), 'utf8')), B = { literal: true, font: 'bold' }, b = new PM.MessageBox();
    const colours = (im, x0, x1, y0, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const q = (y * im.w + x) * 4, d = im.d; if (d[q + 3] && Math.max(d[q], d[q + 1], d[q + 2]) - Math.min(d[q], d[q + 1], d[q + 2]) > 60) n++; } return n; };
    b.add({ app: 'kakao', who: '홍길동 😀', text: '오늘 저녁 뭐 먹을까? 🍕\n도착해 🚗❤️🤖', emoji: F.emoji }, 0); let v = b.view(0), im = PM.draw(v); assert(/^홍길동 [\ue000-\ue00b]$/.test(v.who)); assert(colours(im, 150, im.w, 0, im.h) > 100, 'on the sender line');
    b.setText(80); b.press(100); v = b.view(100); assert.strictEqual(v.rows.length, 2); assert(/까\? [\ue000-\ue00b]$/.test(v.rows[0]) && /해 [\ue000-\ue00b]{2}$/.test(v.rows[1]), 'one the phone did not send is left out'); im = PM.draw(v); if (process.env.SHOT_MSG) fs.writeFileSync(process.env.SHOT_MSG + '-emoji.png', im.png());
    assert(colours(im, 14, 540, 66, 116) > 300 && colours(im, 14, 540, 120, 172) > 500, 'in both rows'); assert(JSON.stringify(v).length < 400, 'the pictures not in the key that says whether to repaint');
    const cv = new Canvas(4, 4), e = E.of(F.emoji), w = E.width(cv, e.encode('가🍕'), 42, B) - cv.textWidth('가', 42, B); assert(w > 44 && w < 50);
    const many = PM.rowsOf('🍕'.repeat(40), e); assert(many.length > 2 && many.every((r) => E.width(cv, r, PM.SIZE, B) <= PM.OPEN.w - 2 * PM.PAD - 16), 'broken into rows'); assert.strictEqual(e.encode('\ue000가'), '가', 'a private character of the text itself is not taken for one');
    [null, 5, { '🍕': 'xx' }, { '🍕': require('zlib').deflateSync(Buffer.alloc(9)).toString('base64') }].forEach((x) => assert.strictEqual(E.of(x), null)); [null, {}, { w: 5, h: 5, z: 'AA' }, Object.assign({}, F.photo, { h: 9 })].forEach((x) => assert.strictEqual(E.photoOf(x), null));
    // the picture: comes with a second telling, waiting, being read, or too late
    const msg = (same, o) => Object.assign({ app: 'kakao', who: '홍길동', text: '사진을 보냈습니다.', same }, o), p = { photo: F.photo }, c = new PM.MessageBox();
    c.add(msg('a'), 0); c.add(msg('a', p), 500); assert.strictEqual(c.view(500).more, 0, 'not a second message'); c.press(600); v = c.view(600); assert(v.photo && v.rows.length >= 2, 'narrower beside it'); im = PM.draw(v); if (process.env.SHOT_MSG) fs.writeFileSync(process.env.SHOT_MSG + '-photo.png', im.png());
    const x1 = PM.OPEN.w - PM.PAD - 16; assert(colours(im, x1 - F.photo.w, x1, 70, 70 + F.photo.h - 4) > F.photo.w * F.photo.h * 0.4); assert(v.rows.every((r) => PM.PAD + cv.textWidth(r, PM.SIZE, B) < x1 - F.photo.w), 'the words clear of it');
    c.press(700); c.add(msg('a', p), 800); assert.strictEqual(c.view(800), null, 'read and closed: not again'); c.add(msg('b'), 900); c.press(1000); assert(!c.view(1000).photo); c.add(msg('b', p), 1100); v = c.view(1100); assert(v.photo && v.left === 1, 'while it is read'); c.press(1200); assert.strictEqual(c.view(1200), null);
    c.add(msg('c', { photo: { w: 1 } }), 2000); assert(c.view(2000), 'a picture that cannot be read: the words alone');
    const k = new PM.CallState(); k.set({ call: 'ring', app: 'tel', who: '엄마❤️', emoji: F.emoji }, 0); im = PM.draw(k.view(0)); assert(/^엄마[\ue000-\ue00b]$/.test(k.view(0).who) && colours(im, 200, im.w, 0, im.h) > 100, 'the caller too'); const s0 = k.since; k.set({ call: 'ring', app: 'tel', who: '엄마❤️', emoji: F.emoji }, 4000); assert.strictEqual(k.since, s0, 'the same call');
}
// the roller's bytes: 127 at rest, 255 / 3 not valid, one press for each time it goes down
{
    const sent = [], m = new M.Messages((x) => sent.push(x)); m.list = [{ field: 'statusRotarySteps', sid: 0xb505, event: 0x8007 }, { field: 'statusRotaryPress', sid: 0xb505, event: 0x8008 }];
    ['0x8007 7f', '0x8007 80', '0x8007 7d', '0x8007 ff', '0x8008 00', '0x8008 01', '0x8008 01', '0x8008 03', '0x8008 00', '0x8008 01', '0x8005 01'].forEach((l) => m.line('ev 0xb505 ' + l));
    assert.deepStrictEqual(sent.filter((x) => !x.up), [{ t: 'roller', steps: 1 }, { t: 'roller', steps: -2 }, { t: 'roller', press: true }, { t: 'roller', press: true }]);
    const d = path.join(tmp, 'oap_12207/someipInterfaces'); fs.mkdirSync(path.join(tmp, 'oap_12207')); fs.mkdirSync(d);
    fs.writeFileSync(path.join(d, M.IFACE.replace(/\./g, '_') + '.json'), JSON.stringify({ serviceId: 0xb505, version: { major: 1 }, fields: { statusRotarySteps: { notifier: { id: 0x8007, eventGroups: [7] } }, statusRotaryPress: { notifier: { id: 0x8008, eventGroups: [8] } } } }));
    assert.deepStrictEqual(m.specs(tmp), ['0xb505:1:1:7:0x8007:f', '0xb505:1:1:8:0x8008:f'], 'the numbers from the car'); assert.deepStrictEqual(m.specs(path.join(tmp, 'none')), []);
}
// the settings: on by default (1.8.15), kept values, the screen
{
    const { settings } = require(root + '/policy'), { SettingsPage } = require(root + '/settings-ui'), { Canvas } = require(root + '/kit/canvas'), spec = require(root + '/kit/app-spec.json'), v = {};
    assert.strictEqual(settings({}).hudMsg, 'on'); assert.strictEqual(settings({ hudMsg: 'off' }).hudMsg, 'off'); assert.strictEqual(settings({ hudMsg: 'on' }).hudMsg, 'on'); assert.strictEqual(settings({ hudMsg: 'x' }).hudMsg, 'on');
    const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; } }, null, 't'); p.carGo('cgSound', 'carPhone'); p.activate(); assert.strictEqual(p.open, 'carPhone'); assert(v.msgPageUntil > Date.now());
    const go = (id) => { const c = new Canvas(1600, 520); p.draw(c, '', { navShare: { state: 'connected', listening: true, urls: [{ url: 'http://192.168.1.1:18889/' }], msg: { on: true, key: 'k'.repeat(43), count: 1, bad: 0, roller: { rx: 2, child: 'registered' }, gate: false } } }); if (process.env.SHOT) fs.writeFileSync(process.env.SHOT, c.png()); return c; };
    const texts = []; const t0 = Canvas.prototype.text; Canvas.prototype.text = function (x) { texts.push(String(x)); return t0.apply(this, arguments); }; v.hudMsg = 'on'; go(); Canvas.prototype.text = t0;
    assert(texts.includes('192.168.1.1:18889/msg'), 'the key is only in the QR, not written on the screen'); assert(!texts.some((x) => /kkkk/.test(x)));
    p.back(); assert.strictEqual(v.msgPageUntil, 0, 'the pairing closed with the screen');
    p.selectTab(0); p.activate(p.keys().indexOf('hudLamps'));
    // (1.6.84, the user) the text's own size here, a sample on the HUD for 8 s; the size kept within 60-150 %
    p.activate(p.keys().indexOf('hudMsg')); { const press = (id) => { go(); p.layoutActions.find((t) => t.id === id).act(); }; press('msg-text-more'); assert(!p.layoutActions.some((t) => /^msg-flip/.test(t.id)), 'no roller direction to choose'); assert.strictEqual(p.config().hudMsgText, 110); assert(D.layoutPreview(p.config()) && !D.layoutPreview(p.config(), Date.now() + 8500), '8 s'); press('msg-test'); assert.strictEqual(v.layoutPreview, '', 'the test message does not wait for the sample');
        for (let i = 0; i < 9; i++) press('msg-text-more'); assert.strictEqual(v.hudMsgText, 150); for (let i = 0; i < 12; i++) press('msg-text-less'); assert.strictEqual(v.hudMsgText, 60); p.back(); assert.strictEqual(v.layoutPreview, ''); v.hudMsgText = 100; }
    // Position / size: both parts, no Hide there, and back to this screen
    p.activate(p.keys().indexOf('hudMsg')); go(); p.layoutActions.find((t) => t.id === 'msg-place').act(); assert.strictEqual(p.open, 'layout'); assert(/^hud:Msg@/.test(v.layoutPreview)); if (process.env.SHOT) process.env.SHOT = process.env.SHOT.replace('.png', '-place.png'); go();
    assert(p.arranging() && p.layoutActions.some((t) => t.id === 'toggle-Hidden'), '(1.6.84, the user) in HUD arrangement, Calls / messages selected'); p.adjust(2, 1); assert.strictEqual(v.hudMsgScale, 105, 'from the edge it grows inwards'); assert(v.hudMsgOffsetX < 0); { const x = v.hudMsgOffsetX; p.adjust(0, -1); assert(v.hudMsgOffsetX < x); } p.adjust(2, -1); p.back(); assert.strictEqual(p.open, 'msg');
    // (1.6.78, the user) Basic, HUD position / size, HUD features: there too, moved the same way, without Hide
    p.back(); while (p.open) p.back(); p.openLayout('features', 'Msg'); assert(/^hud:Msg@/.test(v.layoutPreview)); go(); assert(p.layoutActions.some((t) => t.id === 'up')); assert(p.layoutActions.some((t) => t.id === 'toggle-Hidden'), '(1.6.84, the user) switched on and off here too');
    v.hudMsgScale = 70; v.hudMsgOffsetY = 50; p.adjust(1, -1); assert(v.hudMsgOffsetY < 50); assert.strictEqual(p.layoutParts().filter((x) => x.kind === 'msg').length, 3, '(1.7.10, the user) KakaoTalk, texts and calls each a feature'); p.openLayout('features', 'Headway'); go(); assert(p.layoutActions.some((t) => t.id === 'toggle-Hidden')); assert(p.layoutParts().filter((x) => x.kind === 'msg').every((x) => p.featureOn(p.config(), x) && x.prefix === 'hudMsg'));
}
/** The real background loop (worker.js) with a pretend renderer, helper and car. */
function loop() {
    const vm = require('vm'), { EventEmitter } = require('events'), config = require(root + '/policy').settings({ hudMsg: 'on' }), sent = [], layers = {}, feeds = {}, hud = []; let time = 0, timer = null, helper = null, next = 0;
    config.roadLog = 'on'; config.sportHudOutput = config.allHudOutput = 'redline'; assert.strictEqual(require(root + '/policy').settings({ roadLog: 'on' }).roadLog, 'off', '1.6.104: always off, so no message.log');
    // (1.6.104) the switch put back here, for the message log's code kept
    const P = require(root + '/policy'), policy = Object.assign({}, P, { settings: (c) => Object.assign({}, P.settings(c), { roadLog: config.roadLog }) });
    class Client extends EventEmitter { constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,hud:800x480'; } connect() { this.ready = true; this.emit('ready'); } image(o) { layers[++next] = Object.assign({}, o); return next; } pixels() {} set(r, o) { Object.assign(layers[r], o); } drop(r) { delete layers[r]; } close() {} }
    class LeadHelper { constructor() { helper = this; this.state = 'off'; } sync(on) { this.state = on ? 'connected' : 'off'; } send(o) { sent.push(o); return true; } status() { return { state: this.state }; } }
    const compose = require(root + '/hud-compose'), box = { module: { exports: {} }, Buffer, console, setTimeout: (fn) => { timer = fn; return 1; }, clearTimeout: () => { timer = null; }, process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {}, memoryUsage: process.memoryUsage, pid: 1 },
        require: (n) => n === './policy' ? policy : n === 'fs' ? Object.assign({}, fs, { readFileSync: (p, o) => (/cluster-render/.test(String(p)) ? JSON.stringify({ id: 'cluster-render', version: '0.4.2' }) : fs.readFileSync(p, o)) }) : n === './cluster_render_client' ? { ClusterRender: Client } : n === './lead-helper' ? { LeadHelper } : n === './hud-compose' ? Object.assign({}, compose, { draw: (st) => { hud.push(st.alertAvoid); return compose.draw(st); } }) : require(n[0] === '.' ? path.join(root, n) : n) };
    vm.runInNewContext(fs.readFileSync(root + '/worker.js', 'utf8'), box, { filename: 'worker.js' });
    const w = box.module.exports.start({ dataDir: tmp, app: new EventEmitter(), settings: { get: (k) => config[k] }, log: { info() {}, warn() {}, error() {} }, signals: { hasNative: () => true, loadConfig: () => ({ fields: {} }), watch: (i, n, h) => { feeds[i] = h; return Promise.resolve({ available: true, shutdown() {} }); }, call: () => Promise.reject(new Error('none')), on: () => Promise.resolve() } });
    return { w, config, sent, feeds, hud, event: (m) => helper.onEvent(m), run: async (ms) => { for (const end = time + ms; time < end;) { time += 66; const c = feeds['de.bmw.infotainment.vehicle.CDS'], d = feeds['de.bmw.infotainment.drivingexcitement.FES']; if (c) c.statusEngineSpeed2({ actualValueRPMEngineCrankshaft: 8000 }); if (d) d.statusFESVehicleDynamicSwitchHMI({ actualValueModeDrivingExperience: 'SPORT_DYNAMIC' }); const f = timer; timer = null; f(); await Promise.resolve(); } }, cover: () => Object.keys(layers).some((k) => layers[k].z === 13 && layers[k].visible), layers, shown: () => Object.keys(layers).map((k) => layers[k]).filter((l) => l.z === 14 && l.visible && l.w === 229) };
}
(async () => {
    // (1.6.86, the user in the car) a feature really on while another one is placed: its layer faint, whole when it is the one
    {
        const L = loop(); Object.assign(L.config, { hudWeather: 'always', linkWeather: 'on' }); await L.run(12000); const now = Date.now(); L.event({ t: 'link', weather: { at: now, tz: 540, code: 3, temp: 5, hours: [] } }); await L.run(2000);
        const r = D.weatherRect(L.config), at = () => { const l = Object.keys(L.layers).map((k) => L.layers[k]).find((q) => q.visible && q.x === r.x && q.y === r.y); assert(l, 'the weather shows'); return l.opacity === undefined ? 1 : l.opacity; }, look = async (m) => { L.config.layoutPreview = m; await L.run(400); return at(); };
        assert.strictEqual(at(), 1); const t = Date.now(); assert.strictEqual(await look('hud:Headway@' + t), D.FAINT, 'one at a time'); assert.strictEqual(await look('hud:Headway@' + t + '~boxon'), 0, 'outlines only'); assert.strictEqual(await look('hud:Headway@' + t + '~dimon'), D.FAINT);
        assert.strictEqual(await look('hud:RlGear@' + t), D.FAINT); assert.strictEqual(await look('hud:Headway+Weather@' + t), 1, 'one of the two selected'); assert.strictEqual(await look('hud:Weather@' + t), 1); assert.strictEqual(await look('hud:Headway@' + t), D.FAINT); assert.strictEqual(await look(''), 1, 'and back'); L.w.stop();
    }
    {
        const L = loop(); await L.run(200); await L.run(12000);
        const cmd = L.sent.filter((c) => c.t === 'cmd').pop(); assert.deepStrictEqual([cmd.share, cmd.msg, cmd.msgPair, cmd.logs, cmd.dir], [true, true, false, false, tmp]); assert.strictEqual(cmd.msgRec, true); assert.strictEqual(L.shown().length, 0);
        const held = () => L.sent.filter((c) => c.t === 'hold').map((c) => c.ms); assert.deepStrictEqual(held(), []);
        L.event({ t: 'msg', app: 'kakao', who: '홍길동', text: '가 '.repeat(200) }); await L.run(200); assert.deepStrictEqual(L.shown().map((l) => l.h), [31]); assert.strictEqual(held()[0], 1500, 'the roller held from the car');
        L.hud.length = 0; L.event({ t: 'roller', press: true }); await L.run(300); assert.deepStrictEqual(L.shown().map((l) => l.h), [114]); assert(!L.hud.some((r) => r), '(1.6.84) the layout stays beside it');
        L.event({ t: 'roller', steps: 2 }); await L.run(100); L.event({ t: 'roller', press: true }); await L.run(200); assert.strictEqual(L.shown().length, 0); assert.strictEqual(held().pop(), 0, 'and given back'); const n = held().length; await L.run(1000); assert.strictEqual(held().length, n);
        L.event({ t: 'msg', app: 'sms', who: 'a', text: 'b' }); await L.run(200); assert(L.cover()); L.event({ t: 'roller', press: true }); L.event({ t: 'roller', press: true }); await L.run(200); assert(!L.cover(), 'the black gone with the message');
        // (1.6.88) a call the phone can decline: the roller is kept from the car, held it opens the texts, chosen it declines
        L.event({ t: 'call', call: 'ring', app: 'tel', who: '홍길동', same: 'k9', decline: true, answer: true, text: true, gate: true }); await L.run(200); assert.deepStrictEqual(L.shown().map((l) => l.h), [96]); assert(held().pop() > 0, 'kept from the car');
        L.event({ t: 'roller', press: true }); await L.run(900); L.event({ t: 'roller', up: true, ms: 900 }); await L.run(100); assert.deepStrictEqual(L.shown().map((l) => l.h), [114]); L.event({ t: 'roller', steps: 1 }); L.event({ t: 'roller', press: true }); await L.run(100);
        { const r = L.sent.filter((x) => x.t === 'reply' && x.act); assert.deepStrictEqual(r.map((x) => [x.act, x.same]), [['decline', 'k9']]); L.event({ t: 'replied', rid: r[0].rid, ok: true }); L.event({ t: 'call', call: 'end', app: 'tel' }); await L.run(3300); const t = L.sent.filter((x) => x.t === 'reply' && x.act === 'text'); assert.deepStrictEqual([t.length, t[0].text], [1, '곧 전화할게요']); L.event({ t: 'replied', rid: t[0].rid, ok: true }); await L.run(3000); assert.strictEqual(L.shown().length, 0); assert.strictEqual(held().pop(), 0, 'given back'); }
        // a call that rings comes before the open message, which waits and comes back
        L.event({ t: 'msg', app: 'sms', who: 'a', text: '가 '.repeat(200) }); L.event({ t: 'roller', press: true }); await L.run(200); L.event({ t: 'call', call: 'ring', app: 'kakao', who: '김영희' }); await L.run(200); assert.deepStrictEqual(L.shown().map((l) => l.h), [47]); L.event({ t: 'roller', press: true }); assert.strictEqual(held().pop(), 0, 'the roller is the car\'s while it rings');
        L.event({ t: 'call', call: 'end', app: 'kakao' }); await L.run(200); assert.deepStrictEqual(L.shown().map((l) => l.h), [114]); L.event({ t: 'roller', press: true }); await L.run(200); assert.strictEqual(L.shown().length, 0);
        { const said = L.sent.filter((c) => c.t === 'msgLog').map((c) => c.s); ['kakao sender shown', 'kakao opened, row 1 of', 'kakao call shown'].forEach((x) => assert(said.some((s) => s.indexOf(x) === 0), x + said)); assert.strictEqual(said.pop(), 'nothing'); assert(!said.some((s) => /[^ -~]/.test(s))); }
        // (1.6.74) held: the replies on the same layer; pressed: after 3 s to the helper, and what the phone says of it
        { L.event({ t: 'msg', app: 'kakao', who: '홍길동', text: '어디야', same: 'a1', reply: true }); L.event({ t: 'roller', press: true }); L.event({ t: 'roller', up: true, ms: 90 }); await L.run(200); L.event({ t: 'roller', press: true }); await L.run(800); L.event({ t: 'roller', up: true, ms: 800 }); assert.deepStrictEqual(L.shown().map((l) => l.h), [114]); L.event({ t: 'roller', steps: 1 }); L.event({ t: 'roller', press: true }); await L.run(2500);
          const r = () => L.sent.filter((c) => c.t === 'reply' && !c.act); assert.strictEqual(r().length, 0); await L.run(800); assert.strictEqual(r().length, 1); assert.deepStrictEqual([r()[0].same, r()[0].text], ['a1', '운전 중이에요']); L.event({ t: 'replied', rid: r()[0].rid, ok: true }); await L.run(200); assert.strictEqual(L.shown().length, 1); await L.run(3000); assert.strictEqual(L.shown().length, 0); assert.strictEqual(r().length, 1);
          const said = L.sent.filter((c) => c.t === 'msgLog').map((c) => c.s); ['kakao reply pick shown', 'kakao reply wait shown', 'kakao reply done sent shown'].forEach((x) => assert(said.some((s) => s.indexOf(x) === 0), x)); assert(!said.some((s) => /[^ -~]/.test(s))); }
        { L.config.roadLog = 'off'; L.sent.length = 0; L.config.msgTestAt = 5; await L.run(2200); assert.strictEqual(L.shown().length, 1, 'the test message'); assert(!L.sent.some((c) => c.t === 'msgLog') && L.sent.filter((c) => c.t === 'cmd').pop().msgRec === false, '1.6.70: nothing recorded unless switched on'); } L.config.hudMsg = 'off'; await L.run(2200); assert.strictEqual(L.shown().length, 0);
        L.event({ t: 'msg', app: 'sms', who: 'a', text: 'b' }); await L.run(200); assert.strictEqual(L.shown().length, 0); L.w.stop();
    }
    // the hold: only with a gate that knows the wheel; fresh while asked, old at once when given back
    const proc = path.join(tmp, 'proc'), lib = path.join(tmp, 'mgu-inputgate.so'), gate = path.join(tmp, 'wheelgate'); fs.mkdirSync(proc); fs.mkdirSync(path.join(proc, '42')); fs.writeFileSync(path.join(proc, '42/comm'), 'HmiMain3D\n'); fs.writeFileSync(path.join(proc, '42/maps'), '7f-80 r-xp 0 0:0 1   ' + lib + '\n');
    const mk = (mark) => { fs.writeFileSync(lib, 'x' + mark); const m = new M.Messages(null, { gateFile: gate, proc }); m.on = true; return m; };
    { const m = mk('old gate'); m.hold(1000); assert.strictEqual(m.gate, false); assert(!fs.existsSync(gate)); }
    { const m = mk('mgu-inputgate-wheel: menu roller'); m.hold(300); assert.strictEqual(fs.readFileSync(gate, 'utf8'), 'roller'); assert(Date.now() - fs.statSync(gate).mtimeMs < 700); await new Promise((r) => setTimeout(r, 800)); assert.strictEqual(m.timer, null, 'not repeated: let go'); assert.strictEqual(fs.statSync(gate).mtimeMs, 1000); m.hold(1500); m.hold(0); assert.strictEqual(fs.statSync(gate).mtimeMs, 1000); }
    // the phone's side over http: the page, the app, a sealed message once, another key refused, nothing while off
    const got = [], share = new Share(), m = share.messages = new M.Messages((x) => got.push(x)), srv = http.createServer((q, r) => share.serve(q, r)); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const ask = (method, p, body) => new Promise((ok, no) => { const q = http.request({ port: srv.address().port, host: '127.0.0.1', method, path: p }, (r) => { const b = []; r.on('data', (d) => b.push(d)); r.on('end', () => ok({ code: r.statusCode, body: Buffer.concat(b) })); }); q.on('error', no); q.end(body); });
    assert.strictEqual((await ask('GET', '/msg')).code, 403); m.sync(true, tmp, false); assert.strictEqual(m.status().key, undefined, 'the key only while the pairing screen is open');
    {   // 1.6.70 (the user: not piled up): not asked for, what was kept goes and nothing is written
        const logs = () => fs.readdirSync(tmp).filter((f) => f.startsWith(M.LOG)), old = () => ['', '.1'].forEach((x) => fs.writeFileSync(path.join(tmp, M.LOG + x), 'old'));
        old(); m.sync(false); m.sync(true, tmp, false); assert.deepStrictEqual(logs(), []); m.note('car', 'x'); assert.deepStrictEqual(logs(), []); m.sync(true, tmp, false, true); m.note('car', 'x'); assert.deepStrictEqual(logs(), [M.LOG]);
        m.sync(false); m.sync(true, tmp, false, true); assert(/recording on/.test(fs.readFileSync(path.join(tmp, M.LOG), 'utf8')), 'kept while it stays on'); old(); m.sync(true, tmp, false, false); assert.deepStrictEqual(logs(), [], 'gone when switched off');
        m.sync(false); m.sync(true, tmp, false, true); }
    m.sync(true, tmp, true, true);
    const key = Buffer.from(m.status().key.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); assert.strictEqual(key.length, 32); assert.strictEqual(fs.statSync(path.join(tmp, M.KEY)).mode & 0o777, 0o600); assert(M.keyOf(tmp).equals(key), 'the same after a restart');
    fs.chmodSync(path.join(tmp, M.KEY), 0o644); assert.strictEqual(M.keyOf(tmp), null, 'a key others can read is not used'); fs.chmodSync(path.join(tmp, M.KEY), 0o600);
    const page = String((await ask('GET', '/msg')).body); assert(/app\.apk/.test(page) && page.indexOf(m.status().key) < 0, 'the page itself does not hold the key');
    assert.strictEqual((await ask('GET', '/msg/app.apk')).body.slice(0, 2).toString(), 'PK');
    const one = seal(key, { id: '1', app: 'kakao', who: '홍길동', room: '', text: '안녕\u0007' }); assert.strictEqual((await ask('POST', '/msg/send', one)).code, 200); await ask('POST', '/msg/send', one);
    assert.deepStrictEqual(got, [{ t: 'msg', id: '1', app: 'kakao', who: '홍길동', room: '', text: '안녕' }], 'once');
    // (helper 0.15.13) a call that can be declined; what the driver chose goes to the phone that waits, a decline without any text
    { const more = { same: 'k1', decline: true, answer: true, text: true, replies: ['나중에요'] }; assert.strictEqual((await ask('POST', '/msg/send', seal(key, Object.assign({ id: 'rd', call: 'ring', app: 'tel', who: '홍길동', video: false }, more)))).code, 200); const g = got.pop(); assert.strictEqual(typeof g.gate, 'boolean'); delete g.gate; assert.deepStrictEqual(g, Object.assign({ t: 'call', id: 'rd', call: 'ring', app: 'tel', who: '홍길동', video: false }, more));
        const w = ask('POST', '/msg/wait', seal(key, { id: 'w9', wait: true })); await new Promise((r) => setTimeout(r, 50)); m.replyTo({ rid: 'x', same: 'k1', act: 'text', text: '' }); m.replyTo({ rid: 'c1', same: 'k1', act: 'decline', text: '' }); const b = Buffer.from(JSON.parse((await w).body).r, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key, b.slice(0, 12)); d.setAuthTag(b.slice(-16)); assert.deepStrictEqual(JSON.parse(d.update(b.slice(12, -16)) + d.final()), { for: 'w9', rid: 'c1', same: 'k1', text: '', act: 'decline' });
        await ask('POST', '/msg/send', seal(key, { id: 'rde', call: 'end', app: 'tel', who: '홍길동', video: false, answered: true })); assert.strictEqual(got.pop().answered, true); }
    { const n = m.status().count; for (const call of ['ring', 'end']) assert.strictEqual((await ask('POST', '/msg/send', seal(key, { id: call, call, app: 'tel', who: '010-1234-5678', video: false }))).code, 200); assert.deepStrictEqual(got.splice(1), [{ t: 'call', id: 'ring', call: 'ring', app: 'tel', who: '010-1234-5678', video: false }, { t: 'call', id: 'end', call: 'end', app: 'tel', who: '010-1234-5678', video: false }]); assert.strictEqual(m.status().count, n, 'not counted as a message'); }
    {   // 1.6.71 (helper 0.15.4): the pictures go through as they are; what is not one is left out, the message stays
        const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'phone-picture.json'), 'utf8')), put = async (o) => { assert.strictEqual((await ask('POST', '/msg/send', seal(key, Object.assign({ app: 'kakao', who: 'a', text: 'b' }, o)))).code, 200); return got.pop(); };
        let g = await put({ id: 'p1', same: 'ab12', emoji: F.emoji, photo: F.photo }); assert.deepStrictEqual([g.emoji, g.photo, g.same], [F.emoji, F.photo, 'ab12']);
        g = await put({ id: 'p2', emoji: { x: 'no base64!', y: 5 }, photo: { w: 191, h: 5, z: 'AA' } }); assert(!g.emoji && !g.photo && !('same' in g)); assert(/received kakao, text 1, name 1, emoji 4, picture 190 x 127/.test(fs.readFileSync(path.join(tmp, M.LOG), 'utf8')));
    }
    {   // message.log: every step, never a name, a number, a text or the key
        const f = path.join(tmp, M.LOG), secret = seal(key, { id: 'log', app: 'kakao', who: '비밀이름', text: 'secret words', log: ['12-24 20:09:01 kakao notification: name 4 letters 비밀', 5] }); await ask('POST', '/msg/send', secret); got.pop(); m.line('ok'); await ask('POST', '/msg/send', 'nonsense');
        const t = fs.readFileSync(f, 'utf8'); ['phone messages on', 'pairing screen open', 'pairing page opened', 'phone app downloaded', 'received kakao, text 2, name 3', 'received tel call ring', 'received tel call end', 'phone 12-24 20:09:01 kakao notification', 'roller: asked for', 'refused: not from the paired phone'].forEach((x) => assert(t.indexOf(x) >= 0, x + '\n' + t));
        assert(!/[^ -~\n]/.test(t) && t.indexOf('secret') < 0 && t.indexOf('1234') < 0 && t.indexOf(m.status().key) < 0, t);
        fs.writeFileSync(f, 'x'.repeat(M.LOG_PART + 1)); m.note('car', 'next'); assert(/next\n$/.test(fs.readFileSync(f, 'utf8')) && fs.statSync(f).size < 100 && fs.existsSync(f + '.1')); fs.unlinkSync(f); fs.symlinkSync(path.join(tmp, 'elsewhere'), f); m.note('car', 'x'); assert(!fs.existsSync(path.join(tmp, 'elsewhere')), 'no link followed'); fs.unlinkSync(f);
    }
    if (process.env.SEAL) { const s = require('child_process').execFileSync('java', ['-cp', process.env.SEAL, 'kr.hudredline.message.Try', m.status().key, '{"id":"j","app":"sms","who":"자바","text":"봉투"}'], { stdio: ['ignore', 'pipe', 'ignore'], env: Object.assign({}, process.env, { LC_ALL: 'C.UTF-8' }) }).toString(); assert.strictEqual((await ask('POST', '/msg/send', s)).code, 200); assert.strictEqual(got.pop().text, '봉투'); console.log('the phone app\'s own seal opened'); }
    const bad = await ask('POST', '/msg/send', seal(crypto.randomBytes(32), { id: '2', who: 'x', text: 'y' })); assert.deepStrictEqual([bad.code, JSON.parse(bad.body).error, got.length], [403, 'key', 1]);
    assert.strictEqual((await ask('POST', '/msg/send', 'x'.repeat(530000))).code, 413);
    m.sync(false); assert.strictEqual((await ask('POST', '/msg/send', one)).code, 403); srv.close();
    console.log('PASS: phone messages (1.6.65, helper 0.15.0): sealed, once, the line, the large text, the roller, the hold, the settings');
})().catch((e) => { console.error(e); process.exit(1); });
