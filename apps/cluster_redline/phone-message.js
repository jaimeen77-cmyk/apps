'use strict';
// (1.6.65, the user, from a mock-up: "2-B") a phone's KakaoTalk and text messages on the HUD. A message that comes in shows
// only who sent it, on a line at the bottom; the steering wheel's right roller pressed opens it large, turned scrolls it
// (the user), pressed again goes on to the next one or closes it. Not pressed, it goes by itself. The messages come from the
// phone through the helper (native/redline-lead/messages.js) and are kept in memory only while they wait to be read.
const D = require('./display-config');
const LINE_MS = 8000, TURN_MS = 6000, MAX = 9, SIZE = 42, STEP = 52, ROWS = 3, PAD = 24, BAR_STEPS = 40;
const OPEN = D.HUD_VIEW, LINE = { x: 160, y: 322, w: 480, h: 44 };
const COL = { kakao: [254, 229, 0, 255], sms: [90, 170, 255, 255] }, WHITE = [255, 255, 255, 255], GREY = [175, 180, 190, 255], BOLD = { literal: true, font: 'bold' };
/** What the fonts can draw: emoji and other symbols outside them taken out; what was only those said in words. */
function plain(s) {
    const { tr } = require('./strings'), raw = String(s || '');
    const v = raw.replace(/[\ud800-\udfff\u200b-\u200f\u2028-\u202f\u2060-\u206f\u2300-\u23ff\u2600-\u27bf\u2b00-\u2bff\ufe00-\ufe0f\ufeff]/g, '').replace(/[ \t]+/g, ' ').replace(/ *\n\s*/g, '\n').trim();
    return v || (raw.trim() ? tr('(emoji)') : '');
}
let ruler = null;
/** The message's rows at the large size. */
function rowsOf(text) {
    require('./crisp-text'); const { Canvas } = require('./kit/canvas'), { wrap } = require('./music-draw'); ruler = ruler || new Canvas(4, 4);
    const out = []; plain(text).split('\n').forEach((p) => { out.push.apply(out, wrap(ruler, p, SIZE, OPEN.w - 2 * PAD - 14, BOLD, 99)); }); return out;
}
/** Long enough to read it: 5 s and 0.08 s a letter, at most 15 s. */
const readMs = (text) => Math.min(15000, 5000 + String(text || '').length * 80);

class MessageBox {
    constructor() { this.unread = []; this.now = null; this.mode = null; this.until = 0; this.span = 1; this.rows = []; this.top = 0; this.at = null; this.blocked = false; }
    add(m, now) {
        if (!m || !(m.who || m.text)) return;
        this.unread.unshift({ app: m.app === 'kakao' ? 'kakao' : 'sms', who: plain(m.who).replace(/\n/g, ' '), room: plain(m.room).replace(/\n/g, ' '), text: String(m.text || '') });
        if (this.unread.length > MAX) this.unread.length = MAX;
        if (this.mode !== 'open') { this.mode = 'line'; this.until = now + LINE_MS; }
    }
    next(now) {
        const m = this.unread.shift(); if (!m) { this.clear(); return; }
        this.now = m; this.mode = 'open'; this.rows = rowsOf(m.text); this.top = 0; this.span = readMs(m.text); this.until = now + this.span;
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
        if (this.mode === 'line') { const m = this.unread[0]; return { kind: 'line', app: m.app, who: m.who || m.room, more: this.unread.length - 1 }; }
        const m = this.now; return { kind: 'open', app: m.app, who: m.who || m.room, room: m.who && m.room !== m.who ? m.room : '', rows: this.rows.slice(this.top, this.top + ROWS), top: this.top, total: this.rows.length, more: this.unread.length,
            left: Math.ceil(Math.max(0, Math.min(1, (this.until - now) / this.span)) * BAR_STEPS) / BAR_STEPS };
    }
}
const SAMPLE = () => { const { tr } = require('./strings'); return { app: 'kakao', who: tr('Test'), room: '', text: tr('This is a test message. Turn the roller on the right of the steering wheel and the text moves up and down. Press it once more to close. Is every line easy to read on the HUD?') }; };
const rectOf = (v) => (v.kind === 'open' ? OPEN : LINE);

function bubble(cv, x, y, s, c) {
    cv.roundRect(x, y, s * 1.15, s * 0.8, s * 0.36, c); cv.convex([[x + s * 0.28, y + s * 0.7], [x + s * 0.62, y + s * 0.7], [x + s * 0.28, y + s * 1.02]], c);
    [0.3, 0.575, 0.85].forEach((d) => cv.circle(x + s * d, y + s * 0.4, s * 0.075, [0, 0, 0, 255]));
}
function draw(v) {
    require('./crisp-text'); const { Canvas } = require('./kit/canvas'), { fit } = require('./music-draw'), { tr } = require('./strings'), g = rectOf(v), cv = new Canvas(g.w, g.h), c = COL[v.app], app = tr(v.app === 'kakao' ? 'KakaoTalk' : 'Text'); cv.clear([0, 0, 0, 0]);
    if (v.kind === 'line') {
        const more = v.more ? '+' + v.more : '', mw = more ? cv.textWidth(more, 22, BOLD) + 12 : 0, t = fit(cv, app + ' · ' + v.who, 28, g.w - 98 - mw, BOLD), tw = cv.textWidth(t, 28, BOLD), all = 44 + tw + mw + 16 + 18, x = (g.w - all) / 2;
        cv.roundRect(Math.max(0, x - 10), 0, Math.min(g.w, all + 20), g.h, 12, [0, 0, 0, 255]);   // black is clear on the HUD; it covers what is under the line
        bubble(cv, x, 8, 28, c); cv.text(t, x + 44, 32, 28, WHITE, BOLD); if (more) cv.text(more, x + 44 + tw + 12, 31, 22, c, BOLD);
        const rx = x + 44 + tw + mw + 16; cv.strokeRoundRect(rx, 8, 17, 28, 8, 2.5, GREY); [0.3, 0.5, 0.7].forEach((d) => cv.line(rx + 4.5, 8 + 28 * d, rx + 12.5, 8 + 28 * d, 2.5, GREY));
        return cv;
    }
    const more = v.more ? '+' + v.more : '', mw = more ? cv.textWidth(more, 24, BOLD) : 0, who = fit(cv, v.who, 26, 300, BOLD), ww = cv.textWidth(who, 26, BOLD), x = PAD, y0 = 38;
    bubble(cv, x, y0, 26, c); cv.text(who, x + 42, y0 + 22, 26, c, BOLD);
    cv.text(fit(cv, app + (v.room ? ' · ' + v.room : ''), 21, g.w - 2 * PAD - 54 - ww - mw - 12, { literal: true }), x + 54 + ww, y0 + 22, 21, GREY, { literal: true });
    if (more) cv.text(more, g.w - PAD - mw, y0 + 22, 24, c, BOLD);
    v.rows.forEach((s, i) => cv.text(s, x, y0 + 74 + i * STEP, SIZE, WHITE, BOLD));
    // more than fits: where in the text this is
    if (v.total > ROWS) { const h = ROWS * STEP - 12, t = Math.max(24, h * ROWS / v.total), sx = g.w - PAD - 5, sy = y0 + 42; cv.roundRect(sx, sy, 5, h, 2.5, [60, 64, 72, 255]); cv.roundRect(sx, sy + (h - t) * v.top / (v.total - ROWS), 5, t, 2.5, WHITE); }
    cv.roundRect(x, 262, g.w - 2 * PAD, 4, 2, [60, 64, 72, 255]); if (v.left > 0) cv.roundRect(x, 262, Math.max(4, (g.w - 2 * PAD) * v.left), 4, 2, c);
    return cv;
}
class MessageOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    tick(v) {
        if (!v) { this.close(); return false; }
        const g = rectOf(v); let l = this.layer;
        if (l && l.kind !== v.kind) { this.close(); l = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 13, x: g.x, y: g.y, w: g.w, h: g.h, iw: g.w, ih: g.h, visible: false }); if (!ref) return false; l = this.layer = { ref, kind: v.kind, key: null, visible: false }; }
        const ev = require('./evening').current(), key = JSON.stringify(v) + '|' + ev.key;
        if (l.key !== key) { const im = draw(v), px = Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength); this.client.pixels(l.ref, null, ev.add ? require('./evening').tint(px, ev.add) : px); l.key = key; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }   // its picture not kept between messages
}
module.exports = { MessageBox, MessageOverlay, SAMPLE, rectOf, rowsOf, plain, draw, OPEN, LINE, LINE_MS, TURN_MS, ROWS };
