'use strict';
// redline-lead 0.15.15 (app 1.6.98, phone app 1.13, the user: up to six HUD screens, eight since 0.15.44, kept on the phone, taken over in the car
// "only while the app and the car are connected"). The car cannot call the phone, so the phone asks:
//   POST /msg/screens  {id, screens: true, phone, v, now, list?}, sealed as its messages are (messages.js)
//     phone: which phone; v: the version of its saved screens; now: the version of the car's screen it has
//     list: the saved screens [{id, name, small, savedAt, values}], sent only after the car asked for them
//   answered sealed too, at once when there is something to say, else after HOLD_MS, and the phone asks again:
//     {for: id, need: true}            the car does not have that version: send the list
//     {for: id, now: {v, small, app, values, diesel}}  the HUD screen the car shows now (diesel: a diesel car, 0.15.38)
//     {for: id, other: true}           another phone is connected
// Connected: a request is open, or the last one ended at most GAP_MS ago. The list is only in memory, forgotten
// when the phone is gone for FORGET_MS or the phone link is switched off. The app checks every value again itself.
const HOLD_MS = 10000, GAP_MS = 4000, FORGET_MS = 60000, MOST = 8, KEYS = 700, LONG = 20000, ALL = 240 * 1024, KEEP = 400;
const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n) : '');

/** The saved screens of a request, only plain values; null when there is no list in it. */
function listOf(v) {
    if (!Array.isArray(v)) return null; const out = []; let size = 0;
    v.slice(0, MOST).forEach((s) => {
        if (!s || typeof s !== 'object' || !s.values || typeof s.values !== 'object') return; const values = {};
        Object.keys(s.values).slice(0, KEYS).forEach((k) => { const x = s.values[k]; if (/^[A-Za-z]\w{0,60}$/.test(k) && (typeof x === 'boolean' || typeof x === 'number' && isFinite(x) || typeof x === 'string' && x.length <= LONG)) values[k] = x; });
        const o = { id: text(s.id, 40), name: text(s.name, 24), small: s.small === true, savedAt: Number(s.savedAt) || 0, values }; size += JSON.stringify(o).length;
        if (o.id && size <= ALL) out.push(o);
    });
    return out;
}
/** What a decrypted body asks for, or null. */
function read(v) {
    const id = text(v.id, 64), phone = text(v.phone, 40); if (!id || !phone) return null;
    const o = { id, screens: true, phone, v: text(v.v, 40), now: text(v.now, 40) }, list = listOf(v.list); if (list) o.list = list; return o;
}
class Screens {
    // seal(object): the answer's text; send(object): a line to the app; note(text): message.log
    constructor(seal, send, note) { this.seal = seal; this.send = send; this.note = note || (() => {}); this.ids = []; this.now = null; this.waiting = null; this.clear(); }
    clear() { this.phone = null; this.v = null; this.list = null; this.lastAt = -Infinity; }
    connected(t) { return !!this.waiting || t - this.lastAt <= GAP_MS; }
    /** The phone link switched off, or the app gone. */
    off() { this.answer({}); this.now = null; this.clear(); }
    status() {
        const t = Date.now(); if (!this.connected(t) && this.phone && t - this.lastAt > FORGET_MS) this.clear();
        return { on: this.connected(t) && !!this.list, v: this.list ? this.v : null, now: this.now ? this.now.v : null };
    }
    answer(o) { const w = this.waiting; if (!w) return; this.waiting = null; clearTimeout(w.timer); this.lastAt = Date.now(); w.json(200, { ok: true, r: this.seal(Object.assign({ for: w.m.id }, o)) }); }
    /** A phone's request; r: its answer's stream, watched for the phone going away. */
    poll(m, r, json) {
        if (this.ids.indexOf(m.id) >= 0) return json(403, { error: 'again' });   // one sent again by someone else in the network
        this.ids.push(m.id); if (this.ids.length > KEEP) this.ids.shift();
        const t = Date.now(), say = (o) => json(200, { ok: true, r: this.seal(Object.assign({ for: m.id }, o)) });
        if (this.phone && this.phone !== m.phone) { if (this.connected(t)) return say({ other: true }); this.clear(); }
        if (!this.phone) this.note('saved screens: a phone is connected');
        this.answer({}); this.phone = m.phone; this.lastAt = t;
        if (m.list) { this.list = m.list; this.v = m.v; this.note('saved screens received, ' + m.list.length); this.tell(); }
        if (!this.list || this.v !== m.v) return say({ need: true });
        if (this.now && this.now.v !== m.now) return say({ now: this.now });
        if (m.list) return say({});
        const w = this.waiting = { m, json }; w.timer = setTimeout(() => { if (this.waiting === w) this.answer({}); }, HOLD_MS);
        r.on('close', () => { if (this.waiting === w) { this.waiting = null; clearTimeout(w.timer); this.lastAt = Date.now(); } });
    }
    /** The saved screens to the app: as they come, and when it asks (started later than the phone). */
    tell() { if (this.list) this.send({ t: 'screens', v: this.v, list: this.list }); }
    /** The HUD screen now, from the app: {v, small, app, values, diesel}. */
    screenNow(c) {
        const v = text(c.v, 40); if (!v || !c.values || typeof c.values !== 'object') return;
        this.now = { v, small: c.small === true, app: text(c.app, 16), values: c.values, diesel: c.diesel === true };
        if (this.waiting && this.waiting.m.now !== v) this.answer({ now: this.now });
    }
}
module.exports = { Screens, read, listOf, HOLD_MS, GAP_MS, FORGET_MS, MOST };
