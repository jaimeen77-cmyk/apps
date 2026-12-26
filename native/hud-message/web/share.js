'use strict';
// (1.19, the user, from a mock-up: "share a HUD screen by code or QR") A saved screen as a picture with a QR code, or as the
// code alone, and back. Nothing goes over a server: the code is the screen itself (the car app's share-code.js, 1.7.8).
const { Engine } = require('./engine');
const { LINK, LEAVE, KEYS, WAS, base, encode, decode } = require('car/share-code')({ all: Engine.keys, defaultOf: Engine.defaultOf, check: Engine.check, known: Engine.known, app: Engine.app });
/** What was received, for this HUD. Made on the other size: the look and what is on, its places by the suggested arrangement. */
function forHud(got, small) {
    if (got.small === !!small) return { values: got.values, same: true };
    const e = new Engine(null, small), first = e.values(); e.close(); const v = Engine.fitted({ small: got.small, values: got.values }, small); Object.keys(first).forEach((k) => { if (Engine.isPlace(k) && !LEAVE.test(k)) v[k] = first[k]; });
    const f = new Engine(v, small); f.suggest(); const all = f.values(); f.close(); Object.keys(all).forEach((k) => { if (LEAVE.test(k)) delete all[k]; }); return { values: all, same: false };
}
/** The code's squares; the stronger level first. Null: too long for one. */
function qr(text) { const { encode: make } = require('car/kit/qr'); for (const ecl of ['M', 'L']) try { return make(Buffer.from(text), { ecl }); } catch (e) {} return null; }
/** The picture's plan: the squares never under 6 pixels of 1080, so that a site that makes it smaller does not spoil it. */
function plan(size) { const n = size + 8, W = 1080; if (Math.floor(540 / n) >= 6) { const m = Math.floor(540 / n); return { W, H: 660 + m * n, m, x: 40, y: 620, beside: true }; } const m = Math.max(4, Math.min(7, Math.floor(1000 / n))), side = m * n; return { W, H: 620 + side + 290, m, x: Math.floor((W - side) / 2), y: 620, beside: false }; }
module.exports = { LINK, KEYS, WAS, base, encode, decode, forHud, qr, plan };
