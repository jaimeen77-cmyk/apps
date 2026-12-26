'use strict';
// (1.19, the user, from a mock-up: "share a HUD screen by code or QR") A saved screen as a picture with a QR code, or as the
// code alone, and back. Nothing goes over a server: the code is the screen itself.
//   https://github.com/jaimeen77-cmyk/apps#hr1.<base64url of zlib of {a: the app's version, s: 1 on the small HUD, d: values}>
// (a phone's own camera opens the project's page with it; what follows the # is never sent). d holds only what differs from the
// defaults, so a default must never change for hr1: tests/cluster_redline/phone-share.test.js holds them; one that has to
// change gets its old value in WAS.
// Never in it: the screen's name (typed by the user), the phone link's switches, the log switch, the other layouts' places, the features' limits (tyre
// pressure, temperatures: the driver's own) and what was switched off before.
const zlib = require('zlib'), { Engine } = require('./engine'), { LIMITS } = require('car/phone-screens');
const LINK = 'https://github.com/jaimeen77-cmyk/apps#hr1.', LEAVE = new RegExp('^(link\\w+|navLog|hudRlLayouts|arrangeWas|' + LIMITS.join('|') + ')$'), WAS = { hudTpmsShow: 'always', hudIceShow: 'always' }, LONGEST = 6000;
const KEYS = Engine.keys.filter((k) => !LEAVE.test(k)), base = (k) => (k in WAS ? WAS[k] : Engine.defaultOf(k));
const older = (app) => { const n = String(app || '').split('.').map(Number); return n.length === 3 && (n[0] - 1 || n[1] - 6 || n[2] - 119) < 0; };
function encode(values, small) {
    const v = Engine.check(values), d = {}; if (!v) return null; KEYS.forEach((k) => { if (v[k] !== undefined && (v[k] !== base(k) || Engine.ACC.includes(k))) d[k] = v[k]; });
    return LINK + Buffer.from(zlib.deflateSync(Buffer.from(JSON.stringify({ a: Engine.app, s: small ? 1 : 0, d })), { level: 9 })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** {values, small, app, left: how many settings this app does not know} of a text with a code in it, or {error}: 'none', 'broken', 'design' (a layout this app does not have). */
function decode(text) {
    const m = /#hr1\.([\w-]+)/.exec(String(text || '')); if (!m) return { error: 'none' }; if (m[1].length > LONGEST) return { error: 'broken' };
    let o = null; try { o = JSON.parse(Buffer.from(zlib.inflateSync(Buffer.from(m[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64'))).toString('utf8')); } catch (e) {}
    if (!o || typeof o !== 'object' || !o.d || typeof o.d !== 'object' || Array.isArray(o.d)) return { error: 'broken' };
    if (o.d.hudDesign !== undefined && !Engine.known(o.d.hudDesign)) return { error: 'design' };
    const all = {}; KEYS.forEach((k) => { if (Object.prototype.hasOwnProperty.call(o.d, k)) all[k] = o.d[k]; else if (!Engine.ACC.includes(k)) all[k] = base(k); });
    // made before the cut-in and the pedestrian alert (1.6.119): with every danger alert off there, these too
    if (o.d.hudCutin === undefined && o.d.hudVru === undefined && older(o.a) && ['hudTpms', 'hudIce', 'hudIceCold', 'hudRest', 'hudBattery'].every((k) => (o.d[k] || base(k)) === 'off')) all.hudCutin = all.hudVru = 'off';
    const values = Engine.check(all); if (!values) return { error: 'broken' }; const left = Object.keys(o.d).filter((k) => !LEAVE.test(k) && (!KEYS.includes(k) || values[k] !== o.d[k])).length;
    // one that did not pass its check: the default, not nothing
    KEYS.forEach((k) => { if (values[k] === undefined && !Engine.ACC.includes(k)) values[k] = base(k); });
    return { values, small: o.s === 1, app: String(o.a || '').slice(0, 20), left };
}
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
