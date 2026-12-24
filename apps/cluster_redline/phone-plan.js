'use strict';
// (1.6.73, the user, from a mock-up: "A") today's schedule of the phone's calendar under the greeting at the engine start: the
// next two events that are not over and how many more. The phone app (native/hud-message, Plan.java) sends today and the seven
// days after it whenever it is in the car's network; the greeting comes before that, so the last list is kept here, in the
// app's data folder, readable by the app only, never logged. When the phone then tells another list than the greeting showed,
// what changed shows once at the bottom, in the caller band's place.
const fs = require('fs'), path = require('path');
const FILE = 'phone-plan.json', DAYS = 8, PER_DAY = 20, NEWS_AFTER_MS = 600000, NEWS_MS = 6000, NEWS_WAIT_MS = 60000;
const NEWS = { w: 460, h: 84 }, HOUR = [55, 198, 255, 255], WHITE = [244, 247, 251, 255], GREY = [143, 163, 187, 255], BOLD = { literal: true, font: 'bold' }, THIN = { literal: true };
const num = (v) => typeof v === 'number' && isFinite(v);
/** The days as they came, checked: [{f, t, l: [{h, e, s}]}]; null: not a list of days. */
function clean(v) {
    if (!Array.isArray(v)) return null;
    return v.slice(0, DAYS).filter((d) => d && num(d.f) && num(d.t) && d.t > d.f && Array.isArray(d.l)).map((d) => ({ f: d.f, t: d.t,
        l: d.l.slice(0, PER_DAY).filter((i) => i && num(i.e)).map((i) => ({ h: /^~?\d\d:\d\d$/.test(i.h) ? i.h : '', e: i.e, s: String(typeof i.s === 'string' ? i.s : '').slice(0, 60) })) }));
}
const keyOf = (i) => i.h + ' ' + i.s;
class Plan {
    constructor(dir) { this.file = dir ? path.join(dir, FILE) : null; this.days = []; this.at = null; this.base = null; this.news = null; this.seenAt = null;
        if (this.file) try { const o = JSON.parse(fs.readFileSync(this.file, 'utf8')); this.days = clean(o.days) || []; this.at = num(o.at) ? o.at : null; } catch (e) { /* none yet */ } }
    /** A list from the phone; an empty one (switched off there): forgotten. wall: Date.now(), at: the worker's clock. */
    set(days, wall, at) {
        const d = clean(days); if (!d) return; if (!d.length) { this.clear(); return; }
        this.days = d; this.at = wall;
        if (this.file) { const tmp = this.file + '.new'; fs.writeFile(tmp, JSON.stringify({ at: wall, days: d }), { mode: 0o600 }, (e) => { if (!e && this.days === d) fs.rename(tmp, this.file, () => {}); else fs.unlink(tmp, () => {}); }); }
        this.news = null; const b = this.base; if (!b || at - b.at > NEWS_AFTER_MS) return;
        const now = this.left(wall), had = b.list.filter((i) => i.e > wall), old = new Set(had.map(keyOf)), fresh = now.filter((i) => !old.has(keyOf(i))), keep = new Set(now.map(keyOf));
        if (!fresh.length && had.every((i) => keep.has(keyOf(i)))) return;
        const list = fresh.length ? fresh : now; this.news = { v: { kind: 'plan', first: !b.known, row: list.length ? { h: list[0].h, s: list[0].s } : null, more: Math.max(0, list.length - 1) }, came: at, until: null, seen: null };
    }
    clear() { this.days = []; this.at = null; this.news = null; this.base = null; if (this.file) [this.file, this.file + '.new'].forEach((f) => fs.unlink(f, () => {})); }
    /** Today's events that are not over. */
    left(wall) { const d = this.days.find((x) => wall >= x.f && wall < x.t); return d ? d.l.filter((i) => i.e > wall) : []; }
    /** For the greeting: {rows: [{h, s}] (two at most), more}, or null with nothing left today. */
    view(wall) { const l = this.left(wall); return l.length ? { rows: l.slice(0, 2).map((i) => ({ h: i.h, s: i.s })), more: Math.max(0, l.length - 2) } : null; }
    /** The greeting shows (each frame): what the phone tells after it is compared with this. */
    greeted(wall, at) { this.base = { list: this.left(wall), known: this.days.some((x) => wall >= x.f && wall < x.t), at }; this.news = null; }
    /** What changed, for 6 s of showing; blocked: something else shows, it waits up to a minute. */
    tell(at, blocked) {
        const n = this.news; if (!n) return null;
        if (n.seen === null && at - n.came > NEWS_WAIT_MS) { this.news = null; return null; }
        if (blocked) { if (n.seen !== null) n.until += at - n.seen; if (n.seen !== null) n.seen = at; return null; }
        if (n.until === null) n.until = at + NEWS_MS; n.seen = at;
        if (at >= n.until) { this.news = null; return null; } return n.v;
    }
    status(wall) { return { at: this.at, left: this.left(wall).length }; }
}
const words = (s) => { const { tr } = require('./strings'); return require('./phone-message').plain(s).replace(/\n/g, ' ') || tr('(no title)'); };
const hourOf = (h) => h || require('./strings').tr('All day');
const moreOf = (n) => { const S = require('./strings'); return !n ? '' : S.language() === 'ko' ? '외 ' + n + '개' : '+' + n; };
/** The rows under each other, together in the middle of x0..x0+w; y0: the first one's baseline. */
function rows(cv, p, x0, w, y0, size, step) {
    const { fit } = require('./music-draw'), more = moreOf(p.more), z = Math.round(size * 0.75), mw = more ? cv.textWidth(more, z, THIN) + size * 0.5 : 0, last = p.rows.length - 1;
    const hs = p.rows.map((r) => hourOf(r.h)), hw = Math.max.apply(null, hs.map((h) => cv.textWidth(h, size, BOLD))) + size * 0.55, ts = p.rows.map((r, i) => fit(cv, words(r.s), size, w - 16 - hw - (i === last ? mw : 0), BOLD));
    const all = Math.max.apply(null, ts.map((t, i) => hw + cv.textWidth(t, size, BOLD) + (i === last ? mw : 0))), x = x0 + (w - all) / 2;
    ts.forEach((t, i) => { const y = y0 + i * step; cv.text(hs[i], x, y, size, HOUR, BOLD); cv.text(t, x + hw, y, size, WHITE, BOLD); if (more && i === last) cv.text(more, x + hw + cv.textWidth(t, size, BOLD) + size * 0.5, y, z, GREY, THIN); });
}
/** What changed, one row under its title. */
function draw(cv, v) {
    const { tr } = require('./strings'), mid = { literal: true, align: 'center' };
    if (!v.row) { cv.text(tr('Schedule changed'), NEWS.w / 2, 24, 19, GREY, mid); cv.text(tr('Nothing left today'), NEWS.w / 2, 64, 30, WHITE, Object.assign({ font: 'bold' }, mid)); return; }
    cv.text(tr(v.first ? 'Today\'s schedule' : 'Schedule changed'), NEWS.w / 2, 24, 19, GREY, mid); rows(cv, { rows: [v.row], more: v.more }, 0, NEWS.w, 66, 32, 0);
}
module.exports = { Plan, clean, rows, draw, NEWS, FILE, NEWS_MS, NEWS_WAIT_MS, NEWS_AFTER_MS };
