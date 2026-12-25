'use strict';
// (1.6.65, the user, from a mock-up: "2-B") a phone's KakaoTalk and text messages on the HUD. A message that comes in shows
// only who sent it, on a line at the bottom; the steering wheel's right roller pressed opens it large, turned scrolls it
// (the user), pressed again goes on to the next one or closes it. Not pressed, it goes by itself. The messages come from the
// phone through the helper (native/redline-lead/messages.js) and are kept in memory only while they wait to be read.
const D = require('./display-config'), E = require('./phone-emoji');
const LINE_MS = 8000, TURN_MS = 6000, MAX = 9, SIZE = 58, STEP = 66, ROWS = 3, PAD = 14, BAR_STEPS = 40;
const VIEW = D.HUD_VIEW, OPEN = D.MSG_BOXES[0], LINE = D.MSG_BOXES[1], CALL = D.MSG_BOXES[2], CALLS = D.MSG_BOXES.slice(2), CALL_KEEP_MS = 12000, CALL_MOST_MS = 90000;   // drawn at these sizes; shown where and as large as set (D.msgRect)
// (1.6.74, the user: "hold it and choose") the roller held on an open message opens the ready replies, turned chooses, pressed sends
// after WAIT_MS, pressed again takes it back. Only for a message the phone says can be answered.
const HOLD_MS = 600, PICK_MS = 10000, WAIT_MS = 3000, SENDING_MS = 12000, DONE_MS = 2500;
// (1.6.77, the user) these three, in this order, unless the phone app sends its own (written there, with each message)
const REPLIES = ['I\'ll call you', 'I\'m driving', 'There in 10 minutes'], MOST_REPLIES = 8;
// (1.6.88, the user: "these need their own setting") the texts for a call that is declined
const CALL_REPLIES = ['I\'m driving and can\'t answer', 'I\'ll call you soon', 'Please text me'];
const wordsOf = (own, first) => { const l = Array.isArray(own) ? own.filter((s) => typeof s === 'string' && s.trim()).slice(0, MOST_REPLIES) : []; return l.length ? l : (first || REPLIES).map((s) => require('./strings').tr(s)); };
const COL = { tel: [60, 214, 110, 255], kakao: [254, 229, 0, 255], sms: [90, 170, 255, 255] }, WHITE = [255, 255, 255, 255], GREY = [175, 180, 190, 255], BOLD = { literal: true, font: 'bold' };
/** What the fonts can draw: emoji and other symbols outside them taken out; what was only those said in words. */
function plain(s, emoji) {
    const { tr } = require('./strings'), raw = emoji ? emoji.encode(s) : String(s || '').replace(/[\ue000-\uf8ff]/g, '');
    const v = raw.replace(/[\ud800-\udfff\u200b-\u200f\u2028-\u202f\u2060-\u206f\u2300-\u23ff\u2600-\u27bf\u2b00-\u2bff\ufe00-\ufe0f\ufeff]/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n\s*/g, '\n').trim();
    return v || (raw.trim() ? tr('(emoji)') : '');
}
let ruler = null;
// (1.6.84, the user) the message text's own size (hudMsgText, %): its letters, the step between the rows and how many show
// box: what the message is drawn in (openBox); its room for the text is under the name, over the time bar
const sizeOf = (pct, box) => { const h = (box || OPEN).h - 80, size = Math.min(Math.round(SIZE * (pct || 100) / 100), Math.floor(h * 0.97)), step = Math.round(size * STEP / SIZE); return { size, step, rows: Math.max(1, Math.floor(h / step)) }; };
/** The message's rows at the large size. */
function rowsOf(text, emoji, photo, pct, box) {
    require('./crisp-text'); const { Canvas } = require('./kit/canvas'), { wrap } = require('./music-draw'); ruler = ruler || new Canvas(4, 4);
    const out = []; plain(text, emoji).split('\n').forEach((p) => { out.push.apply(out, wrap(E.ruler(ruler), p, sizeOf(pct, box).size, (box || OPEN).w - 2 * PAD - 16 - (photo ? photo.w + 16 : 0), BOLD, 99)); }); return out;
}
/** Long enough to read it: 5 s and 0.08 s a letter, at most 15 s. */
const readMs = (text, photo) => Math.min(15000, (photo ? 8000 : 5000) + String(text || '').length * 80);

const withEmoji = (v, emoji, photo) => Object.assign(v, emoji ? { emoji } : {}, photo ? { photo } : {});

class MessageBox {
    // send(command): to the helper, false when it cannot be reached
    constructor(send) { this.send = send || (() => false); this.down = null; this.pick = 0; this.own = null; this.words = []; this.sent = null; this.count = 0; this.result = null; this.told = []; this.unread = []; this.now = null; this.mode = null; this.until = 0; this.span = 1; this.rows = []; this.top = 0; this.at = null; this.blocked = false; this.pct = 100; this.box = OPEN; }
    /** The text's size and the message's (openBox): a message open now is broken into rows again. */
    setText(pct, box) {
        box = box || OPEN; if (pct === this.pct && box.w === this.box.w && box.h === this.box.h) return;
        this.pct = pct; this.box = box; if (this.now) { this.rows = rowsOf(this.now.text, this.now.emoji, this.now.photo, pct, box); this.top = Math.min(this.top, Math.max(0, this.rows.length - sizeOf(pct, box).rows)); }
    }
    add(m, now) {
        if (!m || !(m.who || m.text)) return;
        // the same message again, now with its picture (the phone gets it a little later): put to it, or too late
        const emoji = E.of(m.emoji), photo = E.photoOf(m.photo);
        if (m.same && this.told.indexOf(m.same) >= 0) {
            const old = this.unread.concat(this.now || []).find((x) => x.same === m.same); if (!old || !photo || old.photo) return;
            old.photo = photo; if (old === this.now) this.rows = rowsOf(old.text, old.emoji, photo, this.pct, this.box); if (old === this.now && this.mode === 'open') { this.top = 0; this.span = readMs(old.text, photo); this.until = now + this.span; } return;
        }
        if (m.same) { this.told.push(m.same); if (this.told.length > 20) this.told.shift(); }
        if (m.reply === true && !m.test) this.own = m.replies || null;   // the test message shows them too
        this.unread.unshift({ app: m.app === 'kakao' ? 'kakao' : 'sms', who: plain(m.who, emoji).replace(/\n/g, ' '), room: plain(m.room, emoji).replace(/\n/g, ' '), text: String(m.text || ''), emoji, photo, same: m.same, reply: m.reply === true && !!(m.same || m.test), replies: m.replies, test: m.test === true });
        if (this.unread.length > MAX) this.unread.length = MAX;
        if (!this.mode || this.mode === 'line') { this.mode = 'line'; this.until = now + LINE_MS; }
    }
    next(now) {
        const m = this.unread.shift(); this.down = null; if (!m) { this.clear(); return; }
        this.now = m; this.mode = 'open'; this.rows = rowsOf(m.text, m.emoji, m.photo, this.pct, this.box); this.top = 0; this.span = readMs(m.text, m.photo); this.until = now + this.span;
    }
    /** The roller goes down. An open message that can be answered waits for release(): short closes it, long opens the replies. */
    press(now) {
        if (!this.mode || this.blocked) return;
        if (this.mode === 'open' && this.now.reply) { this.down = now; this.until = Math.max(this.until, now + HOLD_MS + 1000); return; }
        if (this.mode === 'pick') { if (this.pick >= this.words.length) this.next(now); else this.go('wait', WAIT_MS, now); return; }
        if (this.mode === 'wait') { this.go('pick', PICK_MS, now); return; }
        if (this.mode === 'sending') return;
        if (this.mode === 'done') { this.after(now); return; }
        this.next(now);
    }
    /** ms: how long it was down, as the helper measured it. */
    release(ms, now) {
        if (this.down === null) return; this.down = null; if (this.mode !== 'open' || this.blocked) return;
        if (ms >= HOLD_MS) this.replies(now); else this.next(now);
    }
    /** One of the choices as the HUD can draw it (what goes to the phone keeps its own signs); after the last, no reply. */
    say(i, m) { return i < 0 || i > this.words.length ? '' : i === this.words.length ? require('./strings').tr('No reply') : plain(this.words[i], m.emoji).replace(/\n/g, ' '); }
    replies(now) { this.down = null; this.pick = 0; this.words = wordsOf(this.now.test ? this.own : this.now.replies); this.go('pick', PICK_MS, now); }
    go(mode, ms, now) { this.mode = mode; this.span = ms; this.until = now + ms; }
    /** The wait is over: to the phone. The test message goes nowhere. */
    submit(now) {
        if (this.now.test) { this.done('test', now); return; }
        const rid = Date.now().toString(36) + '-' + (++this.count); this.sent = rid; this.go('sending', SENDING_MS, now);
        if (!this.send({ t: 'reply', rid, same: this.now.same, text: this.words[this.pick] })) this.done('failed', now);
    }
    /** What the phone (or the helper, when no phone asked for it) says of the reply. */
    replied(m, now) { if (this.mode === 'sending' && m.rid === this.sent) this.done(m.ok ? 'sent' : 'failed', now); }
    done(result, now) { this.sent = null; this.result = result; this.go('done', DONE_MS, now); }
    after(now) { this.now = null; this.rows = []; this.result = null; if (this.unread.length) this.go('line', LINE_MS, now); else this.clear(); }
    /** steps > 0: the text goes on (down), < 0: back. */
    turn(steps, now) {
        if (this.blocked) return;
        if (this.mode === 'pick') { this.pick = Math.max(0, Math.min(this.words.length, this.pick + Math.round(steps))); this.go('pick', PICK_MS, now); return; }
        if (this.mode !== 'open') return;
        this.top = Math.max(0, Math.min(Math.max(0, this.rows.length - sizeOf(this.pct, this.box).rows), this.top + Math.round(steps)));
        if (this.until - now < TURN_MS) { this.until = now + TURN_MS; this.span = Math.max(this.span, TURN_MS); }
    }
    clear() { this.down = null; this.sent = null; this.result = null; this.unread = []; this.now = null; this.mode = null; this.rows = []; this.top = 0; }
    /** What to show now, or null. blocked: something more important shows; the time left waits for it. */
    view(now, blocked) {
        if (blocked && this.mode && this.at !== null) this.until += Math.max(0, now - this.at);
        this.at = now; this.blocked = !!blocked; if (blocked) this.down = null;
        if (!blocked && this.mode === 'open' && this.down !== null && now - this.down >= HOLD_MS) this.replies(now);
        // while something more important shows, a reply does not go: it could not be taken back unseen
        if (!blocked && this.mode && now >= this.until) { if (this.mode === 'wait') this.submit(now); else if (this.mode === 'sending') this.done('unknown', now); else if (this.mode === 'pick' || this.mode === 'done') this.after(now); else this.clear(); }
        if (!this.mode || blocked) return null;
        if (this.mode === 'line') { const m = this.unread[0]; return withEmoji({ kind: 'line', app: m.app, who: m.who || m.room, more: this.unread.length - 1 }, m.emoji); }
        const m = this.now, left = Math.ceil(Math.max(0, Math.min(1, (this.until - now) / this.span)) * BAR_STEPS) / BAR_STEPS;
        // a group's reply goes to all in it: its name too
        if (this.mode !== 'open') { const v = { kind: this.mode, app: m.app, who: m.who && m.room && m.room !== m.who ? m.who + ' · ' + m.room : m.who || m.room, text: this.say(this.pick, m), left };
            if (this.mode === 'pick') Object.assign(v, { before: this.say(this.pick - 1, m), after: this.say(this.pick + 1, m) }); else if (this.mode === 'wait') v.sec = Math.max(1, Math.ceil((this.until - now) / 1000)); else if (this.mode === 'done') { v.result = this.result; v.left = 0; } else v.left = 0; return withEmoji(v, m.emoji); }
        return withEmoji({ kind: 'open', reply: m.reply || undefined, app: m.app, who: m.who || m.room, room: m.who && m.room !== m.who ? m.room : '', rows: this.rows.slice(this.top, this.top + sizeOf(this.pct, this.box).rows), text: this.pct === 100 ? undefined : this.pct, top: this.top, total: this.rows.length, more: this.unread.length,
            left }, m.emoji, m.photo);
    }
}
/** (the user, from a mock-up: "B", a band at the bottom) who calls, while it rings: the phone says it again every 4 s and once when
 *  it is answered or over. Not heard for 12 s (the end lost), or after 90 s, it goes too. */
class CallState {
    constructor() { this.now = null; this.last = 0; this.since = 0; }
    set(m, at) {
        if (m.call !== 'ring') { this.now = null; return; }
        const emoji = E.of(m.emoji), c = withEmoji({ kind: 'call', app: m.app === 'kakao' ? 'kakao' : 'tel', who: plain(m.who, emoji).replace(/\n/g, ' '), video: m.video === true }, emoji);
        // (1.6.88) what the phone can do with it, and whether the roller is kept from the car meanwhile
        if (m.decline === true && m.same) Object.assign(c, { same: m.same, decline: true, answer: m.answer === true && m.gate === true, text: m.text === true }, Array.isArray(m.replies) ? { replies: m.replies } : {});
        if (!this.now || at - this.last >= CALL_KEEP_MS || JSON.stringify(c) !== JSON.stringify(this.now)) this.since = at;
        this.now = c; this.last = at;
    }
    clear() { this.now = null; }
    view(at) { if (this.now && at - this.last >= CALL_KEEP_MS) this.now = null; return this.now && at - this.since < CALL_MOST_MS ? this.now : null; }
}
/** (1.6.88, the user, from a mock-up: "holding it, not answer but send a message") the caller, and the roller held while it rings.
 *  With the controller gate the roller is the app's meanwhile: short answers (the phone does it), held opens the texts while it
 *  rings on, and the text chosen declines the call and goes after WAIT_MS. Without the gate the car hears the roller too, and a
 *  press to choose could answer: there the call is declined as soon as it was held, and the text is chosen after that. */
class CallBox extends MessageBox {
    constructor(send) { super(send); this.calls = new CallState(); this.seen = null; this.held = null; this.gone = null; this.refused = null; this.taken = null; this.only = false; }
    set(m, at) {
        this.calls.set(m, at);
        // taken on the phone while a text was being chosen
        if (m.call !== 'ring' && m.answered && !this.refused && (this.mode === 'pick' || this.mode === 'wait')) this.clear();
    }
    clear() { super.clear(); this.held = this.refused = null; this.only = false; }
    drop() { this.clear(); this.calls.clear(); this.seen = null; }
    /** Whether the roller is for this now. */
    takes() { return !!this.mode || !!(this.seen && this.seen.decline); }
    /** Whether it is kept from the car. */
    keeps() { return !!this.mode || !!(this.seen && this.seen.answer); }
    ask(act, same, text) { const rid = 'c' + Date.now().toString(36) + '-' + (++this.count); return this.send({ t: 'reply', act, rid, same, text: text || '' }) ? rid : null; }
    /** The call declined, once; false: the helper cannot be reached. */
    refuse(now) {
        if (this.refused) return true; this.refused = this.ask('decline', this.now.same);
        if (!this.refused) { this.done('nodecline', now); return false; } this.gone = this.now.same; return true;
    }
    say(i, m) { return i === this.words.length && i >= 0 ? require('./strings').tr(this.refused ? 'No message' : 'Only decline') : super.say(i, m); }
    press(now) {
        if (!this.mode) { if (this.seen && this.seen.decline && !this.blocked) { this.down = now; this.held = this.seen; } return; }
        if (this.mode !== 'pick' || this.blocked) { super.press(now); return; }
        if (!this.refuse(now)) return;
        if (this.pick >= this.words.length) this.end(now); else this.go('wait', WAIT_MS, now);
    }
    release(ms, now) {
        if (this.down === null) return; const c = this.held; this.down = null; if (this.mode || this.blocked || !c) return;
        if (ms >= HOLD_MS) this.hold(now); else if (c.answer) { this.taken = this.ask('answer', c.same); if (!this.taken) { this.now = c; this.done('noanswer', now); } }
    }
    hold(now) {
        const c = this.held; this.down = null; this.now = c; this.refused = null; this.only = false; this.pick = 0; this.words = c.text ? wordsOf(c.replies, CALL_REPLIES) : [];
        if (c.text && c.answer) this.go('pick', PICK_MS, now); else if (this.refuse(now)) { if (c.text) this.go('pick', PICK_MS, now); else this.end(now); }
    }
    /** Declined without a message: said when the phone says so. */
    end(now) { this.only = true; if (this.refused === true) this.done('declined', now); else this.go('sending', SENDING_MS, now); }
    submit(now) {
        if (/^test/.test(this.now.same)) { this.done('test', now); return; }
        this.sent = this.ask('text', this.now.same, this.words[this.pick]); if (this.sent) this.go('sending', SENDING_MS, now); else this.done('failed', now);
    }
    replied(m, now) {
        if (this.taken && m.rid === this.taken) { this.taken = null; if (!m.ok && !this.mode && this.seen) { this.now = this.seen; this.done('noanswer', now); } return; }
        if (this.refused && m.rid === this.refused) {
            if (!m.ok) { this.gone = null; if (this.mode !== 'done') this.done('nodecline', now); return; }
            this.refused = true; if (this.mode === 'sending' && this.only) this.done('declined', now); return;
        }
        super.replied(m, now);
    }
    done(result, now) { super.done(result === 'unknown' && this.only ? 'nodecline' : result, now); }
    view(now, blocked) {
        const v = super.view(now, blocked); if (blocked) { this.seen = null; return null; }
        if (v) { v.call = true; if (this.only) v.only = true; return v; }
        const c = this.calls.view(now); this.seen = c && !(this.gone && c.same === this.gone) ? c : null;
        if (!this.seen) this.down = null; else if (this.down !== null && now - this.down >= HOLD_MS) { this.hold(now); return this.view(now, blocked); }
        return this.seen;
    }
}
const SAMPLE = () => { const { tr } = require('./strings'); return { app: 'kakao', reply: true, test: true, who: tr('Test'), room: '', text: tr('This is a test message. Turn the roller on the right of the steering wheel and the text moves up and down. Press it to close, hold it to choose a reply; nothing is sent. Is every line easy to read on the HUD?') }; };
// (1.6.73) kind 'plan': the phone's schedule changed (phone-plan.js); (1.6.83) kind 'link': rain or snow ahead, the phone's
// battery (phone-link.js): both in the caller's place
const P = require('./phone-plan'), isLarge = (v) => ['open', 'pick', 'wait', 'sending', 'done'].indexOf(v.kind) >= 0, baseOf = (v) => (isLarge(v) ? OPEN : v.kind === 'line' ? LINE : v.kind === 'call' && v.decline ? CALLS[v.answer ? 2 : 1] : CALL);
// (1.6.86, the user in the car: "only the reply to be sent was seen") the ready replies need the room of 100 %: a message made
// smaller opens them at that size, so the ones above and below the chosen one always show
const rectOf = (v, cfg) => D.msgRect(isLarge(v) && v.kind !== 'open' && cfg && cfg.hudMsgScale < 100 ? Object.assign({}, cfg, { hudMsgScale: 100 }) : cfg || {}, baseOf(v).key);
/** What it is drawn in: its place on the HUD at the scale of 100 %, so that the letters are as large whatever its size. */
const boxOf = (v, cfg) => { const r = rectOf(v, cfg), k = OPEN.w / D.MSG_W; return { w: Math.round(r.w * k), h: Math.round(r.h * k) }; }, openBox = (cfg) => boxOf({ kind: 'open' }, cfg);
/** What is black behind it, to read it well: its own place and a little around it (1.6.84; the whole HUD before, when it filled it). */
function coverOf(v, cfg) {
    const r = rectOf(v, cfg), M = 4, x = Math.max(VIEW.x, r.x - M), y = Math.max(VIEW.y, r.y - M);
    return { x, y, w: Math.min(VIEW.x + VIEW.w, r.x + r.w + M) - x, h: Math.min(VIEW.y + VIEW.h, r.y + r.h + M) - y };
}
/** Shown while its place is set. */
const preview = (kind, pct, box) => { if (kind === 'call') return { kind, app: 'tel', who: require('./strings').tr('Test'), video: false }; const b = new MessageBox(); b.setText(pct || 100, box); b.add(SAMPLE(), 0); if (kind === 'open') b.next(0); return b.view(0); };

function bubble(cv, x, y, s, c) {
    cv.roundRect(x, y, s * 1.15, s * 0.8, s * 0.36, c); cv.convex([[x + s * 0.28, y + s * 0.7], [x + s * 0.62, y + s * 0.7], [x + s * 0.28, y + s * 1.02]], c);
    [0.3, 0.575, 0.85].forEach((d) => cv.circle(x + s * d, y + s * 0.4, s * 0.075, [0, 0, 0, 255]));
}
function handset(cv, cx, cy, r, c) {
    const s = r / 30, K = [0, 0, 0, 255], p = []; cv.circle(cx, cy, r, c);
    for (let i = 0; i <= 14; i++) { const t = (95 + i * 5.7) * Math.PI / 180; p.push([cx + (9 + Math.cos(t) * 23) * s, cy + (Math.sin(t) * 23 - 9) * s]); }
    for (let i = 1; i < p.length; i++) cv.line(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], 7 * s, K);
    [[p[0], 0.55, -0.75], [p[14], 0.75, -0.55]].forEach(([q, x, y]) => cv.line(q[0] - x * 2 * s, q[1] - y * 2 * s, q[0] + x * 6 * s, q[1] + y * 6 * s, 11 * s, K));
}
const RED = [255, 90, 80, 255], BACK = [60, 64, 72, 255];
/** Who, at the top left, with the app's bubble in its colour (yellow KakaoTalk, blue a text message); w: the room for it. */
function head(cv, v, c, w, say, rule) {
    const { fit } = require('./music-draw'), who = fit(rule, v.who, 44, w - 66, BOLD), x = PAD + 66, ww = rule.textWidth(who, 44, BOLD); bubble(cv, PAD, 12, 46, c); say(who, x, 48, 44, c, BOLD); return x + ww;
}
function leftBar(cv, g, left, c) { const y = g.h - 14; cv.roundRect(PAD, y, g.w - 3 * PAD, 7, 3, BACK); if (left > 0) cv.roundRect(PAD, y, Math.max(7, (g.w - 3 * PAD) * left), 7, 3, c); }
/** (1.6.74, the user's mock-up "2-B") choosing a reply, the wait before it goes, and what became of it. */
function drawReply(cv, v, g, c, say, rule) {
    const o = Math.round((g.h - OPEN.h) / 2);   // in the middle of a larger message
    const { fit } = require('./music-draw'), { tr } = require('./strings'), K = [0, 0, 0, 255], mid = (s, y, big, col, small) => { const w = g.w - 2 * PAD - 24; let size = big; while (small && size > small && rule.textWidth(s, size, BOLD) > w) size -= 2; y -= Math.round((big - size) * 0.36); const t = fit(rule, s, size, w, BOLD); say(t, (g.w - rule.textWidth(t, size, BOLD)) / 2, y, size, col, BOLD); };
    if (v.kind === 'done') {
        const ok = v.result === 'sent' || v.result === 'declined';
        if (!ok) { mid(tr({ test: 'Test: nothing was sent', failed: 'The reply was not sent', unknown: 'Not known if it was sent', nodecline: 'Could not decline', noanswer: 'Could not answer' }[v.result]), 134 + o, 56, v.result === 'test' ? WHITE : RED, 30); mid(v.result === 'test' ? v.text : tr('Check on the phone'), 206 + o, 42, GREY, 36); return; }
        const t = tr(v.result === 'declined' ? 'Call declined' : 'Reply sent'), x = (g.w - 80 - cv.textWidth(t, 58, BOLD)) / 2, G = COL.tel, y = 136 + o; cv.line(x, y - 20, x + 20, y + 2, 11, G); cv.line(x + 20, y + 2, x + 56, y - 44, 11, G); cv.text(t, x + 80, y, 58, WHITE, BOLD); mid(v.who + (v.result === 'declined' ? '' : ' · ' + v.text), 206 + o, 42, GREY, 36); return;
    }
    head(cv, v, c, g.w - 2 * PAD, say, rule);
    if (v.kind === 'pick') {
        // the list: the chosen one in the middle, much larger than the one before and the one after it
        if (v.before) mid(v.before, 98 + o, 36, GREY, 28);
        cv.roundRect(PAD, 112 + o, g.w - 2 * PAD, 94, 18, c); mid(v.text, 183 + o, 70, K, 36); if (v.after) mid(v.after, 243 + o, 36, GREY, 28);
    } else if (v.only) mid(tr('Declining'), 160 + o, 58, WHITE, 30);
    else { mid(v.text, 142 + o, 58, WHITE, 30); mid(v.kind === 'wait' ? tr('Goes in {n} s · press to cancel').replace('{n}', v.sec) : tr('Sending'), 214 + o, 40, GREY, 26); }
    if (v.kind !== 'sending') leftBar(cv, g, v.left, c);
}
function draw(v, box) {
    require('./crisp-text'); const { Canvas } = require('./kit/canvas'), { fit } = require('./music-draw'), { tr } = require('./strings'), g = box || baseOf(v), cv = new Canvas(g.w, g.h), rule = E.ruler(cv), say = (s, x, y, size, col, o) => E.text(cv, s, x, y, size, col, o, v.emoji), c = COL[v.app]; cv.clear([0, 0, 0, 0]);
    if (v.kind === 'plan') { P.draw(cv, v); return cv; } if (v.kind === 'link') { require('./phone-link').draw(cv, v); return cv; }
    if (isLarge(v) && v.kind !== 'open') { drawReply(cv, v, g, c, say, rule); return cv; }
    if (v.kind === 'call') {
        handset(cv, 56, 58, 42, c); cv.text(tr(v.app === 'kakao' ? v.video ? 'FaceTalk' : 'VoiceTalk' : 'Call'), 114, 38, 34, c, BOLD);
        say(fit(rule, v.who || tr('Unknown caller'), 58, g.w - 114 - PAD, BOLD), 114, 100, 58, WHITE, BOLD);
        // what the roller does: short, held
        const does = (key, what, y, col) => { cv.text(key, 16, y, 38, col, BOLD); const x = 16 + cv.textWidth(key, 38, BOLD) + 16; cv.text(fit(cv, what, 38, g.w - x - PAD, BOLD), x, y, 38, GREY, BOLD); };
        if (v.decline) { let y = 164; if (v.answer) { does(tr('Press briefly'), tr('Answer the call'), y, WHITE); y += 54; } does(tr('Hold down'), tr(v.text ? 'Decline, send a message' : 'Decline the call'), y, c); }
        return cv;
    }
    if (v.kind === 'line') {
        const more = v.more ? '+' + v.more : '', mw = more ? cv.textWidth(more, 38, BOLD) + 18 : 0, t = fit(rule, v.who, 50, g.w - 94 - mw - 24 - 30 - PAD, BOLD), tw = rule.textWidth(t, 50, BOLD);
        bubble(cv, PAD, 12, 54, c); say(t, 94, 54, 50, WHITE, BOLD); if (more) cv.text(more, 94 + tw + 18, 53, 38, c, BOLD);
        const rx = 94 + tw + mw + 24; cv.strokeRoundRect(rx, 11, 30, 50, 14, 4, GREY); [0.3, 0.5, 0.7].forEach((d) => cv.line(rx + 8, 11 + 50 * d, rx + 22, 11 + 50 * d, 4, GREY));
        return cv;
    }
    const more = v.more ? '+' + v.more : '', mw = more ? cv.textWidth(more, 40, BOLD) + 14 : 0, end = head(cv, v, c, (g.w - 2 * PAD - mw) * (v.room ? 0.62 : 1), say, rule), free = g.w - PAD - mw - end - 16;
    if (v.room && free > 60) say(fit(rule, v.room, 34, free, { literal: true }), end + 16, 46, 34, GREY, { literal: true });
    if (more) cv.text(more, g.w - PAD - mw + 14, 47, 40, GREY, BOLD);
    const z = sizeOf(v.text, g); v.rows.forEach((s, i) => say(s, PAD, 66 + Math.round(z.size * 0.8) + i * z.step, z.size, WHITE, BOLD));
    if (v.photo) v.photo.draw(cv, g.w - PAD - 16, 66);
    // more than fits: where in the text this is
    if (v.total > z.rows) { const h = g.h - 96, t = Math.max(28, h * z.rows / v.total), sx = g.w - PAD; cv.roundRect(sx, 68, 8, h, 4, BACK); cv.roundRect(sx, 68 + (h - t) * v.top / (v.total - z.rows), 8, t, 4, WHITE); }
    leftBar(cv, g, v.left, c);
    return cv;
}
/** The picture at the size it has on the HUD, averaged (the car would only pick pixels); as it is when it is not made smaller. */
function sized(im, w, h) {
    if (w >= im.w || h >= im.h) return im;
    const d = new Uint8ClampedArray(w * h * 4), fx = im.w / w, fy = im.h / h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const x0 = x * fx, x1 = x0 + fx, y0 = y * fy, y1 = y0 + fy; let r = 0, g = 0, b = 0, a = 0;
        for (let j = Math.floor(y0); j < y1 && j < im.h; j++) { const ky = Math.min(j + 1, y1) - Math.max(j, y0);
            for (let i = Math.floor(x0); i < x1 && i < im.w; i++) { const q = (j * im.w + i) * 4, k = im.d[q + 3] * ky * (Math.min(i + 1, x1) - Math.max(i, x0)); r += im.d[q] * k; g += im.d[q + 1] * k; b += im.d[q + 2] * k; a += k; } }
        if (a > 0) { const t = (y * w + x) * 4; d[t] = r / a; d[t + 1] = g / a; d[t + 2] = b / a; d[t + 3] = a / (fx * fy); }
    }
    return { w, h, d };
}
class MessageOverlay {
    constructor(client) { this.client = client; this.layer = null; this.back = null; }
    tick(v, cfg) {
        if (!v) { this.close(); return false; }
        const at = rectOf(v, cfg), c = coverOf(v, cfg), iw = at.w, ih = at.h, kind = (isLarge(v) ? 'open' : v.kind) + iw + 'x' + ih; let l = this.layer;
        if (l && l.kind !== kind) { this.client.drop(l.ref); l = this.layer = null; }
        // black is clear on the windscreen: an own layer of it under the message covers what is there
        if (!this.back) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 13, x: c.x, y: c.y, w: c.w, h: c.h, iw: 8, ih: 8, visible: false }); if (!ref) return false; const px = Buffer.alloc(256); for (let i = 3; i < 256; i += 4) px[i] = 255; this.client.pixels(ref, null, px); this.back = { ref, place: null }; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 14, x: at.x, y: at.y, w: at.w, h: at.h, iw, ih, visible: false }); if (!ref) return false; l = this.layer = { ref, kind, key: null, place: null }; }
        const ev = require('./evening').current(), key = JSON.stringify(v) + '|' + ev.key;
        if (l.key !== key) { const im = sized(draw(v, boxOf(v, cfg)), iw, ih), px = Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength); this.client.pixels(l.ref, null, ev.add ? require('./evening').tint(px, ev.add) : px); l.key = key; }
        const put = (o, r) => { const p = [r.x, r.y, r.w, r.h].join(); if (o.place !== p) { this.client.set(o.ref, { x: r.x, y: r.y, w: r.w, h: r.h, visible: true }); o.place = p; } };
        put(this.back, c); put(l, at);
        return true;
    }
    close() { [this.layer, this.back].forEach((o) => { if (o) this.client.drop(o.ref); }); this.layer = this.back = null; }   // its picture not kept between messages
}
module.exports = { CallBox, MessageBox, CallState, CALL, CALL_KEEP_MS, MessageOverlay, isLarge, wordsOf, HOLD_MS, PICK_MS, WAIT_MS, SENDING_MS, DONE_MS, SAMPLE, rectOf, boxOf, openBox, coverOf, preview, rowsOf, plain, draw, sized, sizeOf, SIZE, PAD, OPEN, LINE, LINE_MS, TURN_MS, ROWS };
