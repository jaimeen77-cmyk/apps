'use strict';
// (1.6.65, the user, from a mock-up: "2-B") a phone's KakaoTalk and text messages on the HUD. A message that comes in shows
// only who sent it, on a line at the bottom; the steering wheel's right roller pressed opens it large, turned scrolls it
// (the user), pressed again goes on to the next one or closes it. Not pressed, it goes by itself. The messages come from the
// phone through the helper (native/redline-lead/messages.js) and are kept in memory only while they wait to be read.
const D = require('./display-config'), E = require('./phone-emoji');
const LINE_MS = 8000, TURN_MS = 6000, MAX = 9, SIZE = 42, STEP = 52, ROWS = 3, PAD = 24, BAR_STEPS = 40;
const VIEW = D.HUD_VIEW, OPEN = D.MSG_PARTS[0], LINE = D.MSG_PARTS[1], CALL = D.MSG_PARTS[2], CALL_KEEP_MS = 12000, CALL_MOST_MS = 90000;   // drawn at these sizes; shown where and as large as set (D.msgRect)
const COL = { tel: [60, 214, 110, 255], kakao: [254, 229, 0, 255], sms: [90, 170, 255, 255] }, WHITE = [255, 255, 255, 255], GREY = [175, 180, 190, 255], BOLD = { literal: true, font: 'bold' };
/** What the fonts can draw: emoji and other symbols outside them taken out; what was only those said in words. */
function plain(s, emoji) {
    const { tr } = require('./strings'), raw = emoji ? emoji.encode(s) : String(s || '').replace(/[\ue000-\uf8ff]/g, '');
    const v = raw.replace(/[\ud800-\udfff\u200b-\u200f\u2028-\u202f\u2060-\u206f\u2300-\u23ff\u2600-\u27bf\u2b00-\u2bff\ufe00-\ufe0f\ufeff]/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n\s*/g, '\n').trim();
    return v || (raw.trim() ? tr('(emoji)') : '');
}
let ruler = null;
/** The message's rows at the large size. */
function rowsOf(text, emoji, photo) {
    require('./crisp-text'); const { Canvas } = require('./kit/canvas'), { wrap } = require('./music-draw'); ruler = ruler || new Canvas(4, 4);
    const out = []; plain(text, emoji).split('\n').forEach((p) => { out.push.apply(out, wrap(E.ruler(ruler), p, SIZE, OPEN.w - 2 * PAD - 14 - (photo ? photo.w + 16 : 0), BOLD, 99)); }); return out;
}
/** Long enough to read it: 5 s and 0.08 s a letter, at most 15 s. */
const readMs = (text, photo) => Math.min(15000, (photo ? 8000 : 5000) + String(text || '').length * 80);

const withEmoji = (v, emoji, photo) => Object.assign(v, emoji ? { emoji } : {}, photo ? { photo } : {});

class MessageBox {
    constructor() { this.told = []; this.unread = []; this.now = null; this.mode = null; this.until = 0; this.span = 1; this.rows = []; this.top = 0; this.at = null; this.blocked = false; }
    add(m, now) {
        if (!m || !(m.who || m.text)) return;
        // the same message again, now with its picture (the phone gets it a little later): put to it, or too late
        const emoji = E.of(m.emoji), photo = E.photoOf(m.photo);
        if (m.same && this.told.indexOf(m.same) >= 0) {
            const old = this.unread.concat(this.now || []).find((x) => x.same === m.same); if (!old || !photo || old.photo) return;
            old.photo = photo; if (old === this.now) { this.rows = rowsOf(old.text, old.emoji, photo); this.top = 0; this.span = readMs(old.text, photo); this.until = now + this.span; } return;
        }
        if (m.same) { this.told.push(m.same); if (this.told.length > 20) this.told.shift(); }
        this.unread.unshift({ app: m.app === 'kakao' ? 'kakao' : 'sms', who: plain(m.who, emoji).replace(/\n/g, ' '), room: plain(m.room, emoji).replace(/\n/g, ' '), text: String(m.text || ''), emoji, photo, same: m.same });
        if (this.unread.length > MAX) this.unread.length = MAX;
        if (this.mode !== 'open') { this.mode = 'line'; this.until = now + LINE_MS; }
    }
    next(now) {
        const m = this.unread.shift(); if (!m) { this.clear(); return; }
        this.now = m; this.mode = 'open'; this.rows = rowsOf(m.text, m.emoji, m.photo); this.top = 0; this.span = readMs(m.text, m.photo); this.until = now + this.span;
    }
    press(now) { if (this.mode && !this.blocked) this.next(now); }
    /** steps > 0: the text goes on (down), < 0: back. */
    turn(steps, now) {
        if (this.mode !== 'open' || this.blocked) return;
        this.top = Math.max(0, Math.min(Math.max(0, this.rows.length - ROWS), this.top + Math.round(steps)));
        if (this.until - now < TURN_MS) { this.until = now + TURN_MS; this.span = Math.max(this.span, TURN_MS); }
    }
    clear() { this.unread = []; this.now = null; this.mode = null; this.rows = []; this.top = 0; }
    /** What to show now, or null. blocked: something more important shows; the time left waits for it. */
    view(now, blocked) {
        if (blocked && this.mode && this.at !== null) this.until += Math.max(0, now - this.at);
        this.at = now; this.blocked = !!blocked;
        if (this.mode && now >= this.until) this.clear();
        if (!this.mode || blocked) return null;
        if (this.mode === 'line') { const m = this.unread[0]; return withEmoji({ kind: 'line', app: m.app, who: m.who || m.room, more: this.unread.length - 1 }, m.emoji); }
        const m = this.now; return withEmoji({ kind: 'open', app: m.app, who: m.who || m.room, room: m.who && m.room !== m.who ? m.room : '', rows: this.rows.slice(this.top, this.top + ROWS), top: this.top, total: this.rows.length, more: this.unread.length,
            left: Math.ceil(Math.max(0, Math.min(1, (this.until - now) / this.span)) * BAR_STEPS) / BAR_STEPS }, m.emoji, m.photo);
    }
}
/** (the user, from a mock-up: "B", a band at the bottom) who calls, while it rings: the phone says it again every 4 s and once when
 *  it is answered or over. Not heard for 12 s (the end lost), or after 90 s, it goes too. */
class CallState {
    constructor() { this.now = null; this.last = 0; this.since = 0; }
    set(m, at) {
        if (m.call !== 'ring') { this.now = null; return; }
        const emoji = E.of(m.emoji), c = withEmoji({ kind: 'call', app: m.app === 'kakao' ? 'kakao' : 'tel', who: plain(m.who, emoji).replace(/\n/g, ' '), video: m.video === true }, emoji);
        if (!this.now || at - this.last >= CALL_KEEP_MS || JSON.stringify(c) !== JSON.stringify(this.now)) this.since = at;
        this.now = c; this.last = at;
    }
    clear() { this.now = null; }
    view(at) { if (this.now && at - this.last >= CALL_KEEP_MS) this.now = null; return this.now && at - this.since < CALL_MOST_MS ? this.now : null; }
}
const SAMPLE = () => { const { tr } = require('./strings'); return { app: 'kakao', who: tr('Test'), room: '', text: tr('This is a test message. Turn the roller on the right of the steering wheel and the text moves up and down. Press it once more to close. Is every line easy to read on the HUD?') }; };
// (1.6.73) kind 'plan': the phone's schedule changed (phone-plan.js), two rows where the caller band ends
const P = require('./phone-plan'), baseOf = (v) => (v.kind === 'open' ? OPEN : v.kind === 'call' ? CALL : v.kind === 'plan' ? P.NEWS : LINE);
const rectOf = (v, cfg) => { if (v.kind !== 'plan') return D.msgRect(cfg || {}, baseOf(v).key); const r = D.msgRect(cfg || {}, CALL.key), h = Math.round(r.h * P.NEWS.h / CALL.h); return { x: r.x, y: Math.max(VIEW.y, r.y + r.h - h), w: r.w, h }; };
/** (the user: all under the message covered, to read it well) What is black behind it: opened, the whole HUD the driver sees,
 *  also with the text made smaller; the line, its height over the HUD's whole width, down to the edge when it is close to it. */
function coverOf(v, cfg) {
    if (v.kind === 'open') return { x: VIEW.x, y: VIEW.y, w: VIEW.w, h: VIEW.h };
    const r = rectOf(v, cfg), end = VIEW.y + VIEW.h, y = Math.max(VIEW.y, r.y - 4), b = r.y + r.h + 4;
    return { x: VIEW.x, y, w: VIEW.w, h: (end - b < 20 ? end : b) - y };
}
/** Shown while its place is set. */
const preview = (kind) => { if (kind === 'call') return { kind, app: 'tel', who: require('./strings').tr('Test'), video: false }; const b = new MessageBox(); b.add(SAMPLE(), 0); if (kind === 'open') b.next(0); return b.view(0); };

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
function draw(v) {
    require('./crisp-text'); const { Canvas } = require('./kit/canvas'), { fit } = require('./music-draw'), { tr } = require('./strings'), g = baseOf(v), cv = new Canvas(g.w, g.h), rule = E.ruler(cv), say = (s, x, y, size, col, o) => E.text(cv, s, x, y, size, col, o, v.emoji), c = COL[v.app], app = tr(v.app === 'kakao' ? 'KakaoTalk' : 'Text'); cv.clear([0, 0, 0, 0]);
    if (v.kind === 'plan') { P.draw(cv, v); return cv; }
    if (v.kind === 'call') {
        const what = tr(v.app === 'kakao' ? v.video ? 'FaceTalk' : 'VoiceTalk' : 'Call'), a = cv.textWidth(what, 24, BOLD), t = fit(rule, v.who || tr('Unknown caller'), 40, g.w - 72 - a, BOLD), x = (g.w - 72 - a - rule.textWidth(t, 40, BOLD)) / 2;
        handset(cv, x + 21, 28, 20, c); cv.text(what, x + 56, 37, 24, c, BOLD); say(t, x + 72 + a, 42, 40, WHITE, BOLD); return cv;
    }
    if (v.kind === 'line') {
        const more = v.more ? '+' + v.more : '', mw = more ? cv.textWidth(more, 22, BOLD) + 12 : 0, t = fit(rule, app + ' · ' + v.who, 28, g.w - 98 - mw, BOLD), tw = rule.textWidth(t, 28, BOLD), all = 44 + tw + mw + 16 + 18, x = (g.w - all) / 2;
        bubble(cv, x, 8, 28, c); say(t, x + 44, 32, 28, WHITE, BOLD); if (more) cv.text(more, x + 44 + tw + 12, 31, 22, c, BOLD);
        const rx = x + 44 + tw + mw + 16; cv.strokeRoundRect(rx, 8, 17, 28, 8, 2.5, GREY); [0.3, 0.5, 0.7].forEach((d) => cv.line(rx + 4.5, 8 + 28 * d, rx + 12.5, 8 + 28 * d, 2.5, GREY));
        return cv;
    }
    const more = v.more ? '+' + v.more : '', mw = more ? cv.textWidth(more, 24, BOLD) : 0, who = fit(rule, v.who, 26, 300, BOLD), ww = rule.textWidth(who, 26, BOLD), x = PAD, y0 = 38;
    bubble(cv, x, y0, 26, c); say(who, x + 42, y0 + 22, 26, c, BOLD);
    say(fit(rule, app + (v.room ? ' · ' + v.room : ''), 21, g.w - 2 * PAD - 54 - ww - mw - 12, { literal: true }), x + 54 + ww, y0 + 22, 21, GREY, { literal: true });
    if (more) cv.text(more, g.w - PAD - mw, y0 + 22, 24, c, BOLD);
    v.rows.forEach((s, i) => say(s, x, y0 + 74 + i * STEP, SIZE, WHITE, BOLD));
    if (v.photo) v.photo.draw(cv, g.w - PAD - 14, y0 + 30);
    // more than fits: where in the text this is
    if (v.total > ROWS) { const h = ROWS * STEP - 12, t = Math.max(24, h * ROWS / v.total), sx = g.w - PAD - 5, sy = y0 + 42; cv.roundRect(sx, sy, 5, h, 2.5, [60, 64, 72, 255]); cv.roundRect(sx, sy + (h - t) * v.top / (v.total - ROWS), 5, t, 2.5, WHITE); }
    cv.roundRect(x, 262, g.w - 2 * PAD, 4, 2, [60, 64, 72, 255]); if (v.left > 0) cv.roundRect(x, 262, Math.max(4, (g.w - 2 * PAD) * v.left), 4, 2, c);
    return cv;
}
class MessageOverlay {
    constructor(client) { this.client = client; this.layer = null; this.back = null; }
    tick(v, cfg) {
        if (!v) { this.close(); return false; }
        const g = baseOf(v), at = rectOf(v, cfg), c = coverOf(v, cfg); let l = this.layer;
        if (l && l.kind !== v.kind) { this.client.drop(l.ref); l = this.layer = null; }
        // black is clear on the windscreen: an own layer of it under the message covers what is there
        if (!this.back) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 13, x: c.x, y: c.y, w: c.w, h: c.h, iw: 8, ih: 8, visible: false }); if (!ref) return false; const px = Buffer.alloc(256); for (let i = 3; i < 256; i += 4) px[i] = 255; this.client.pixels(ref, null, px); this.back = { ref, place: null }; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 14, x: at.x, y: at.y, w: at.w, h: at.h, iw: g.w, ih: g.h, visible: false }); if (!ref) return false; l = this.layer = { ref, kind: v.kind, key: null, place: null }; }
        const ev = require('./evening').current(), key = JSON.stringify(v) + '|' + ev.key;
        if (l.key !== key) { const im = draw(v), px = Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength); this.client.pixels(l.ref, null, ev.add ? require('./evening').tint(px, ev.add) : px); l.key = key; }
        const put = (o, r) => { const p = [r.x, r.y, r.w, r.h].join(); if (o.place !== p) { this.client.set(o.ref, { x: r.x, y: r.y, w: r.w, h: r.h, visible: true }); o.place = p; } };
        put(this.back, c); put(l, at);
        return true;
    }
    close() { [this.layer, this.back].forEach((o) => { if (o) this.client.drop(o.ref); }); this.layer = this.back = null; }   // its picture not kept between messages
}
module.exports = { MessageBox, CallState, CALL, CALL_KEEP_MS, MessageOverlay, SAMPLE, rectOf, coverOf, preview, rowsOf, plain, draw, OPEN, LINE, LINE_MS, TURN_MS, ROWS };
