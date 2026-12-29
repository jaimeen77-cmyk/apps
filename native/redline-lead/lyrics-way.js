'use strict';
// redline-lead 0.15.50 (app 1.7.38, phone app 1.44, the user: "the car is connected, yet: waiting for the internet") The song
// lyrics' site asked over the phone's own internet, for a car that is not on a hotspot. The car cannot call the phone, so the
// phone asks, while the app wants it ({t: 'cmd', lyrics: true}; told to the phone in /msg/link's answer):
//   POST /msg/lyrics  {id, lyrics: true, phone, got?: {n, status, body} or {n, error}}, sealed as its messages are (messages.js)
//     got: what became of the request before
//   answered sealed too, at once when there is a request, else after HOLD_MS, and the phone asks again:
//     {for: id, lyrics: true, get?: {n, path}}   path: on lrclib.net only, which the phone checks itself
//     {for: id, lyrics: false}                   not wanted (now), or another phone does it: the phone stops
// Nothing of it is kept or logged but that it was asked.
const HOLD_MS = 25000, GAP_MS = 4000, FETCH_MS = 25000, KEEP = 200, LONGEST = 200000, PATH = /^\/api\/search\?[\x21-\x7e]{1,3000}$/;
const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n) : '');
/** What a decrypted body asks for, or null. */
function read(v) {
    const id = text(v.id, 64), phone = text(v.phone, 40), g = v.got; if (!id || !phone) return null; const o = { id, lyrics: true, phone };
    if (g && Number.isInteger(g.n)) { if (Number.isInteger(g.status) && typeof g.body === 'string' && g.body.length <= LONGEST) o.got = { n: g.n, status: g.status, body: g.body }; else o.got = { n: g.n, error: text(g.error, 40) || 'answer' }; }
    return o;
}
class LyricsWay {
    // seal(object): the answer's text; send(object): a line to the app; note(text): message.log
    constructor(seal, send, note) { this.seal = seal; this.send = send; this.note = note || (() => {}); this.on = false; this.ids = []; this.waiting = null; this.want = null; this.out = null; this.phone = null; this.lastAt = -Infinity; }
    /** The app's command, each second. */
    sync(on) { if (this.on === !!on) return; this.on = !!on; if (!on) { this.want = this.out = null; this.answer({ lyrics: false }); this.phone = null; this.lastAt = -Infinity; } }
    connected(t) { return this.on && (!!this.waiting || t - this.lastAt <= GAP_MS || !!this.out && t - this.out.at <= FETCH_MS); }
    status() { return { on: this.connected(Date.now()) }; }
    answer(o) { const w = this.waiting; if (!w) return; this.waiting = null; clearTimeout(w.timer); this.lastAt = Date.now(); w.json(200, { ok: true, r: this.seal(Object.assign({ for: w.m.id, lyrics: true }, o)) }); }
    /** The next request, handed to the phone. */
    next() { const g = this.want; if (!g) return null; this.want = null; this.out = { n: g.n, at: Date.now() }; this.note('lyrics: asked of the phone'); return { get: { n: g.n, path: g.path } }; }
    /** The app's request: {n, path}; one at a time, a newer one takes its place. */
    ask(c) { if (!this.on || !Number.isInteger(c.n) || !PATH.test(String(c.path))) return; this.want = { n: c.n, path: c.path }; if (this.waiting) this.answer(this.next()); }
    /** A phone's request; r: its answer's stream, watched for the phone going away. */
    poll(m, r, json) {
        if (this.ids.indexOf(m.id) >= 0) return json(403, { error: 'again' });   // one sent again by someone else in the network
        this.ids.push(m.id); if (this.ids.length > KEEP) this.ids.shift();
        const t = Date.now(), say = (o) => json(200, { ok: true, r: this.seal(Object.assign({ for: m.id, lyrics: true }, o)) });
        if (!this.on || this.phone && this.phone !== m.phone && this.connected(t)) return say({ lyrics: false });
        this.answer({}); if (this.phone !== m.phone) this.note('lyrics: over the phone'); this.phone = m.phone; this.lastAt = t;
        if (m.got && this.out && this.out.n === m.got.n) { this.out = null; this.note('lyrics: ' + (m.got.error ? 'the phone could not, ' + m.got.error : 'answered, ' + m.got.status)); this.send(Object.assign({ t: 'lyrics' }, m.got)); }
        const g = this.next(); if (g) return say(g);
        const w = this.waiting = { m, json }; w.timer = setTimeout(() => { if (this.waiting === w) this.answer({}); }, HOLD_MS);
        r.on('close', () => { if (this.waiting === w) { this.waiting = null; clearTimeout(w.timer); this.lastAt = Date.now(); } });
    }
}
module.exports = { LyricsWay, read, HOLD_MS, GAP_MS, FETCH_MS };
