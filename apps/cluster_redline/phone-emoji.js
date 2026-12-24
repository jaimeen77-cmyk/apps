'use strict';
// (1.6.71, the user, from a mock-up) the emoji of a phone's message, between its letters on the HUD. The fonts here have none:
// the phone app (1.2) draws each with the phone's own and sends it as a small picture (44 x 44 RGBA, deflated, base64). In the
// texts each stands as one character of the private use area, its number in the list; width and drawing know it.
const zlib = require('zlib');
const PX = 44, BYTES = PX * PX * 4, MOST = 12, FIRST = 0xe000, MARK = /[\ue000-\ue00b]/, WIDE = 1.12, TALL = PX / 42;
class Emoji {
    /** map: {emoji: picture}; what cannot be read is left out (the emoji then goes as before 1.6.71). */
    constructor(map) {
        this.list = [];
        Object.keys(map && typeof map === 'object' ? map : {}).slice(0, MOST).forEach((key) => {
            try { const px = zlib.inflateSync(Buffer.from(String(map[key]), 'base64'), { maxOutputLength: BYTES }); if (key && px.length === BYTES) this.list.push({ key, px }); } catch (e) {}
        });
        // the longest first: a family or a flag before the parts it is made of
        this.list.sort((a, b) => b.key.length - a.key.length);
    }
    encode(s) { let v = String(s || '').replace(/[\ue000-\uf8ff]/g, ''); this.list.forEach((e, i) => { v = v.split(e.key).join(String.fromCharCode(FIRST + i)); }); return v; }
    toJSON() { return this.list.map((e) => e.key).join(' '); }   // the same emoji, the same pictures
}
/** null when there are none: nothing about the message changes then. */
const of = (map) => { const e = new Emoji(map); return e.list.length ? e : null; };
function parts(s) { return String(s).split(/([\ue000-\ue00b])/).filter(Boolean); }
function width(cv, s, size, o) { return MARK.test(s) ? parts(s).reduce((w, p) => w + (MARK.test(p) ? size * WIDE : cv.textWidth(p, size, o)), 0) : cv.textWidth(s, size, o); }
/** What fit() and wrap() (music-draw.js) measure with. */
const ruler = (cv) => ({ textWidth: (s, size, o) => width(cv, s, size, o) });
/** One picture in a box of n x n at (x, y), averaged where it is made smaller. */
function picture(cv, px, x, y, n) {
    const f = PX / n; x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        if (x + i < 0 || y + j < 0 || x + i >= cv.w || y + j >= cv.h) continue;
        let r = 0, g = 0, b = 0, a = 0, k = 0;
        for (let sy = Math.floor(j * f); sy < Math.min(PX, Math.max(Math.floor(j * f) + 1, Math.ceil((j + 1) * f))); sy++) for (let sx = Math.floor(i * f); sx < Math.min(PX, Math.max(Math.floor(i * f) + 1, Math.ceil((i + 1) * f))); sx++) {
            const q = (sy * PX + sx) * 4, v = px[q + 3]; r += px[q] * v; g += px[q + 1] * v; b += px[q + 2] * v; a += v; k++;
        }
        if (a) cv._blend(x + i, y + j, [Math.round(r / a), Math.round(g / a), Math.round(b / a), 255], a / k / 255);
    }
}
/** cv.text() with the emoji in their places; y is the letters' base line. */
function text(cv, s, x, y, size, c, o, emoji) {
    if (!emoji || !MARK.test(s)) { cv.text(s, x, y, size, c, o); return; }
    parts(s).forEach((p) => {
        if (!MARK.test(p)) { cv.text(p, x, y, size, c, o); x += cv.textWidth(p, size, o); return; }
        const e = emoji.list[p.charCodeAt(0) - FIRST], n = Math.round(size * TALL); if (e) picture(cv, e.px, x + (size * WIDE - n) / 2, y - size * 0.88, n); x += size * WIDE;
    });
}
/** The message's picture ({w, h, z: RGB rows deflated, base64}), or null when it cannot be read. */
class Photo {
    constructor(p) { this.w = p.w; this.h = p.h; this.id = p.w + 'x' + p.h + ':' + p.z.length + ':' + p.z.slice(-24); this.px = zlib.inflateSync(Buffer.from(p.z, 'base64'), { maxOutputLength: p.w * p.h * 3 }); if (this.px.length !== p.w * p.h * 3) throw new Error('size'); }
    toJSON() { return this.id; }
    /** Its right upper corner at (x, y), the corners rounded. */
    draw(cv, x, y) {
        const R = 10, { w, h, px } = this; x = Math.round(x - w); y = Math.round(y);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            const dx = Math.max(R - i - 0.5, i + 0.5 - (w - R), 0), dy = Math.max(R - j - 0.5, j + 0.5 - (h - R), 0), a = w > 3 * R && h > 3 * R && dx && dy ? Math.max(0, Math.min(1, R + 0.5 - Math.hypot(dx, dy))) : 1, q = (j * w + i) * 3;
            if (a && x + i >= 0 && y + j >= 0 && x + i < cv.w && y + j < cv.h) cv._blend(x + i, y + j, [px[q], px[q + 1], px[q + 2], 255], a);
        }
    }
}
const photoOf = (p) => { try { return p ? new Photo(p) : null; } catch (e) { return null; } };
module.exports = { photoOf, Emoji, of, width, ruler, text, PX, BYTES, MOST };
