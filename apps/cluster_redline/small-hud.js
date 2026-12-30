'use strict';
// (1.6.76, a G29 Z4's owner) the smaller HUD. cluster-render 0.8.21+ finds it by itself (slot 0x373, first seen on an F40)
// and then says "hud:480x240" in its hello instead of "hud:800x480". Every HUD part here is placed on the 800 x 480 picture,
// of which the windscreen shows HUD_VIEW (562 x 280): on such a car the RPM screen was refused (target_unavailable) and the
// other parts were cut off, only what lies in the picture's top left 480 x 240 showing.
//
// A Z4's photo of the HUD grid (2026-12-24): of the 480 x 240 its windscreen shows x 36-444, y 53-186, its middle, with the
// car's own limit sign (x 37-83, y 82-131) and speed (from x 148, y 153 down) in it.
// fit(client): the app goes on placing on 800 x 480; what leaves for the renderer is moved and scaled so that all of HUD_VIEW
// lies in the part that is seen (0.475 x, the same shape, in the middle: right of the limit sign). With any other size
// nothing is changed. The settings' places stay the same.
const D = require('./display-config'), { HUD_VIEW } = D;
const SEEN = { x: 36, y: 53, w: 408, h: 133 }, SMALL_NAME = 'hud:480x240', FULL_NAME = 'hud:800x480';
// (1.6.82) the scale and the place from the usual HUD's view, as before; the smaller HUD's own view (D.HUD_VIEW there) is wider
const U = D.VIEW_USUAL, K = Math.min(SEEN.w / U.w, SEEN.h / U.h);
const OX = SEEN.x + SEEN.w / 2 - (U.x + U.w / 2) * K, OY = SEEN.y + SEEN.h / 2 - (U.y + U.h / 2) * K;
/** A message's x, y, w, h (those it has) from the 800 x 480 picture to the small HUD: a copy, the rest as it is. */
function place(m) {
    const o = Object.assign({}, m);
    if (typeof m.x === 'number') o.x = Math.round(m.x * K + OX);
    if (typeof m.y === 'number') o.y = Math.round(m.y * K + OY);
    if (typeof m.w === 'number') o.w = Math.max(1, Math.round(m.w * K));
    if (typeof m.h === 'number') o.h = Math.max(1, Math.round(m.h * K));
    if (m.op === 'layer' && m.kind === 'image' && !m.sampling) o.sampling = 'bilinear';   // drawn at half its size: smooth
    return o;
}
/** A rectangle of the small HUD's own 480 x 240 on the 800 x 480 picture. */
const back = (r) => ({ x: Math.round((r.x - OX) / K), y: Math.round((r.y - OY) / K), w: Math.round(r.w / K), h: Math.round(r.h / K) });
function fit(client) {
    if (typeof client._send !== 'function' || typeof client._event !== 'function' || !client.layers) return client;   // (a test's client)
    const send = client._send, event = client._event;
    const onHud = (ref) => { const l = client.layers.get(ref); return !!(l && l.kind !== 'asset' && l.opts.target === 'hud' && !l.opts.native); };   // (1.7.46) native: placed in the small HUD's own pixels by whoever made it (zoom-map.js)
    client.smallHud = false;
    client._send = function (m) {
        return send.call(client, client.smallHud && ((m.op === 'layer' || m.op === 'set') && onHud(m.ref) || m.op === 'host' && m.into === 'hud') ? place(m) : m);
    };
    client._event = function (ev) {
        if (ev.ev !== 'hello') return event.call(client, ev);
        const list = String(ev.targets || '').split(','), small = list.indexOf(SMALL_NAME) >= 0; D.setSmallHud(small);
        if (small !== client.smallHud) {
            // the renderer starts on 800 x 480 and changes over some 10 s later, with a new connection: the layers were made
            // again before this hello, so with the other size
            client.smallHud = small;
            client.layers.forEach((l, ref) => { if (onHud(ref)) client._send({ op: 'set', ref, x: l.opts.x, y: l.opts.y, w: l.opts.w, h: l.opts.h }); });
        }
        return event.call(client, small ? Object.assign({}, ev, { targets: list.map((t) => (t === SMALL_NAME ? FULL_NAME : t)).join(',') }) : ev);
    };
    return client;
}
// (1.6.79, the user) the suggested arrangement, for every car: the lead-car headway, the traffic light, the weather and the
// vehicle alerts larger and apart from each other, from the RPM screen and from the navigation, with one press. Changes only
// these four's place and size; returns the settings to store. The largest size it gives: 200 % on the small HUD (drawn at
// 0.475), 130 % on the usual one, where 100 % is already readable (MOST).
//   no RPM screen: round the car's own cruise control (D.ACC_AREA, left of the middle: 1.6.107) and above its speed and limit
//     sign (from y 310, the Z4's photo; below the cruise control on an ID7 photo): headway and light beside each other right of
//     it, above the navigation; weather over it, the alerts at the weather's place (hidden while one shows, "Alerts first")
//   RPM screen (the usual HUD): a row below it, as large as fits (MOST at most) of those switched on; the alerts over that row
// (1.6.82) the small HUD's left: its own limit sign and the line under it (x to 103, the Z4's second photo) kept free
const SMALL_LEFT = 105, ROW_Y = 267, STOCK_Y = 305, GAP = 5, MOST = { small: 200, usual: 130 };
const PARTS = {
    headway: { prefix: 'hudHeadway', scale: 'hudHeadwayScale', rect: (c) => D.headwayRect(c), on: (c) => c.hudHeadway !== 'off' },
    light: { prefix: 'hudLight', scale: 'hudLightScale', rect: (c) => D.lightRect(c), on: (c) => c.hudTrafficLight !== 'off' },
    weather: { prefix: 'hudWeather', scale: 'hudWeatherScale', rect: (c) => D.weatherRect(c), on: (c) => c.hudWeather !== 'off' },
    alert: { prefix: 'hudCarAlert', scale: 'hudCarAlertSize', rect: (c) => D.navRect(c, 'CarAlert'), on: () => true }
};
function sized(cfg, p, size) {
    const c = Object.assign({}, cfg); c[p.scale] = size; c[p.prefix + 'ScaleX'] = c[p.prefix + 'ScaleY'] = 100; c[p.prefix + 'OffsetX'] = c[p.prefix + 'OffsetY'] = 0;
    return D.unclamped(() => p.rect(c));
}
function rpmOnHud(cfg) { return D.faceVisible(cfg, 'hud') && Object.values(D.modeSetup(cfg, 'hud')).some((g) => g.out === 'redline'); }
function navOnHud(cfg) { return cfg.hudNavigationEnabled !== false && cfg.navDisplayMode !== 'stock'; }
function arrange(cfg) {
    const out = {}, V = HUD_VIEW, right = V.x + V.w, bottom = V.y + V.h, L = D.isSmallHud() ? SMALL_LEFT : V.x, nav = navOnHud(cfg), most = D.isSmallHud() ? MOST.small : MOST.usual;
    const put = (name, size, x, y) => {
        const p = PARTS[name], r = sized(cfg, p, size); out[p.scale] = size; out[p.prefix + 'ScaleX'] = out[p.prefix + 'ScaleY'] = 100;
        out[p.prefix + 'OffsetX'] = Math.round(x(r) - r.x); out[p.prefix + 'OffsetY'] = Math.round(y(r) - r.y);
    };
    const left = () => L, atRight = (r) => right - r.w, low = (r) => bottom - r.h;
    if (!rpmOnHud(cfg)) {
        const A = D.ACC_AREA, x0 = A.x + A.w + GAP, w = Math.floor((right - x0 - GAP) / 2), h = 225 - GAP - V.y, over = [A.y - GAP - V.y, x0 - 2 * GAP - L];
        const most2 = (name, h, w) => { let z = most; while (z > 100) { const r = sized(cfg, PARTS[name], z); if (r.w <= w && r.h <= h) break; z -= 5; } return z; };
        put('headway', most2('headway', h, w), () => x0, () => V.y); put('light', most2('light', h, w), atRight, () => V.y);
        ['weather', 'alert'].forEach((n) => put(n, most2(n, over[0], over[1]), left, () => V.y));
        return out;
    }
    const names = ['headway', 'light', 'weather'], on = names.filter((n) => PARTS[n].on(cfg)), row = on.length ? on : names;
    // (1.6.82) the small HUD: one above the other right of the RPM screen and the navigation (which end where the usual
    // view does), as wide as that is: nothing on the car's own speed or limit sign. The alerts, larger, along the bottom.
    if (D.isSmallHud()) {
        const w = right - (U.x + U.w) - GAP, all = row.concat(names.filter((n) => row.indexOf(n) < 0));
        const sizes = all.map((n) => { let z = most; while (z > 50 && sized(cfg, PARTS[n], z).w > w) z -= 5; return z; }), hs = all.map((n, i) => sized(cfg, PARTS[n], sizes[i]).h);
        const gap = Math.min(20, Math.floor((V.h - hs.reduce((n, h) => n + h, 0)) / 2)); let y = V.y;
        all.forEach((n, i) => { const at = y; put(n, sizes[i], atRight, () => at); y += hs[i] + gap; });
        put('alert', most, left, low);
        return out;
    }
    // the navigation's own parts, where they are now, end the row
    let end = right;
    if (nav) ['Direction', 'Text', 'Lanes'].forEach((k) => { const r = D.navRect(cfg, k), pre = { Direction: 'hudNav', Text: 'hudText', Lanes: 'hudLanes' }[k]; if (!cfg[pre + 'Hidden'] && r.y + r.h > ROW_Y && r.x > V.x + V.w / 2) end = Math.min(end, r.x - GAP); });
    const fits = (s) => { const rs = row.map((n) => sized(cfg, PARTS[n], s)); return rs.every((r) => r.h <= bottom - ROW_Y) && rs.reduce((n, r) => n + r.w, GAP * (row.length - 1)) <= end - L; };
    const largest = () => { let z = most; while (z > 100 && !fits(z)) z -= 5; return z; };
    let size = largest();
    const each = names.map((n) => row.indexOf(n) >= 0), free = Math.max(GAP, (end - L - row.reduce((n, k) => n + sized(cfg, PARTS[k], size).w, 0)) / Math.max(1, row.length - 1));
    let x = L; names.forEach((n, i) => { if (!each[i]) return; const at = Math.round(x); put(n, size, () => at, () => ROW_Y); x += sized(cfg, PARTS[n], size).w + Math.min(free, 40); });
    put('alert', most, left, low);
    return out;
}
module.exports = { fit, place, back, K, SEEN, arrange, rpmOnHud, navOnHud, PARTS, MOST, STOCK_Y, SMALL_LEFT };
