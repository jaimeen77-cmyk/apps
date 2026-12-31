'use strict';
// (1.7.8; until then in the phone app alone, native/hud-message/web/share.js) The code of a shared HUD screen and back, for the
// phone app and, with a picture sent by the car's QR page (redline-lead/screen-in.js), for the car:
//   https://github.com/jaimeen77-cmyk/apps#hr1.<base64url of zlib of {a: the app's version, s: 1 on the small HUD, d: values}>
// (a phone's own camera opens the project's page with it; what follows the # is never sent). d holds only what differs from the
// defaults, so a default must never change for hr1: tests/cluster_redline/phone-share.test.js holds them; one that has to
// change gets its old value in WAS.
// Never in it: the screen's name (typed by the user), the phone link's switches, the log switch, the other layouts' places, the features' limits (tyre
// pressure, temperatures: the driver's own) and what was switched off before.
const zlib = require('zlib'), { LIMITS, ACC } = require('./phone-screens');
const LINK = 'https://github.com/jaimeen77-cmyk/apps#hr1.', LEAVE = new RegExp('^(link\\w+|navLog|hudRlLayouts|arrangeWas|' + LIMITS.join('|') + ')$'), WAS = { hudTpmsShow: 'always', hudIceShow: 'always', hudDangerOffsetY: 0 }, LONGEST = 6000;
const older = (app) => { const n = String(app || '').split('.').map(Number); return n.length === 3 && (n[0] - 1 || n[1] - 6 || n[2] - 119) < 0; };
/** all: the settings a saved screen holds; defaultOf(k); check(values): only what this app knows, or null; known(design); app: its version. */
module.exports = function shareCode({ all: every, defaultOf, check, known, app }) {
    const KEYS = every.filter((k) => !LEAVE.test(k)), base = (k) => (k in WAS ? WAS[k] : defaultOf(k));
    function encode(values, small) {
        const v = check(values), d = {}; if (!v) return null; KEYS.forEach((k) => { if (v[k] !== undefined && (v[k] !== base(k) || ACC.includes(k))) d[k] = v[k]; });
        return LINK + Buffer.from(zlib.deflateSync(Buffer.from(JSON.stringify({ a: app, s: small ? 1 : 0, d })), { level: 9 })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    /** {values, small, app, left: how many settings this app does not know} of a text with a code in it, or {error}: 'none', 'broken', 'design' (a layout this app does not have). */
    function decode(text) {
        const m = /#hr1\.([\w-]+)/.exec(String(text || '')); if (!m) return { error: 'none' }; if (m[1].length > LONGEST) return { error: 'broken' };
        let o = null; try { o = JSON.parse(Buffer.from(zlib.inflateSync(Buffer.from(m[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64'))).toString('utf8')); } catch (e) {}
        if (!o || typeof o !== 'object' || !o.d || typeof o.d !== 'object' || Array.isArray(o.d)) return { error: 'broken' };
        if (o.d.hudDesign !== undefined && !known(o.d.hudDesign)) return { error: 'design' };
        const all = {}; KEYS.forEach((k) => { if (Object.prototype.hasOwnProperty.call(o.d, k)) all[k] = o.d[k]; else if (!ACC.includes(k)) all[k] = base(k); });
        // made before the cut-in and the pedestrian alert (1.6.119): with every danger alert off there, these too
        if (o.d.hudCutin === undefined && o.d.hudVru === undefined && older(o.a) && ['hudTpms', 'hudIce', 'hudIceCold', 'hudRest', 'hudBattery'].every((k) => (o.d[k] || base(k)) === 'off')) all.hudCutin = all.hudVru = 'off';
        const values = check(all); if (!values) return { error: 'broken' }; const left = Object.keys(o.d).filter((k) => !LEAVE.test(k) && (!KEYS.includes(k) || values[k] !== o.d[k])).length;
        // one that did not pass its check: the default, not nothing
        KEYS.forEach((k) => { if (values[k] === undefined && !ACC.includes(k)) values[k] = base(k); });
        return { values, small: o.s === 1, app: String(o.a || '').slice(0, 20), left };
    }
    return { LINK, LEAVE, KEYS, WAS, base, encode, decode };
};
