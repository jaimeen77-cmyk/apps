'use strict';
// (1.6.76, a G29 Z4's owner) the smaller HUD. cluster-render 0.8.21+ finds it by itself (slot 0x373, first seen on an F40)
// and then says "hud:480x240" in its hello instead of "hud:800x480". Every HUD part here is placed on the 800 x 480 picture,
// of which the windscreen shows HUD_VIEW (562 x 280): on such a car the RPM screen was refused (target_unavailable) and the
// other parts were cut off, only what lies in the picture's top left 480 x 240 showing.
//
// fit(client): the app goes on placing on 800 x 480; what leaves for the renderer is moved and scaled so that HUD_VIEW fills
// the small HUD (0.85 x, the same shape). With any other size nothing is changed. The settings' places stay the same.
const { HUD_VIEW } = require('./display-config');
const SMALL = { w: 480, h: 240 }, SMALL_NAME = 'hud:480x240', FULL_NAME = 'hud:800x480';
const K = Math.min(SMALL.w / HUD_VIEW.w, SMALL.h / HUD_VIEW.h);
const OX = SMALL.w / 2 - (HUD_VIEW.x + HUD_VIEW.w / 2) * K, OY = SMALL.h / 2 - (HUD_VIEW.y + HUD_VIEW.h / 2) * K;
/** A message's x, y, w, h (those it has) from the 800 x 480 picture to the small HUD: a copy, the rest as it is. */
function place(m) {
    const o = Object.assign({}, m);
    if (typeof m.x === 'number') o.x = Math.round(m.x * K + OX);
    if (typeof m.y === 'number') o.y = Math.round(m.y * K + OY);
    if (typeof m.w === 'number') o.w = Math.max(1, Math.round(m.w * K));
    if (typeof m.h === 'number') o.h = Math.max(1, Math.round(m.h * K));
    return o;
}
function fit(client) {
    if (typeof client._send !== 'function' || typeof client._event !== 'function' || !client.layers) return client;   // (a test's client)
    const send = client._send, event = client._event;
    const onHud = (ref) => { const l = client.layers.get(ref); return !!(l && l.kind !== 'asset' && l.opts.target === 'hud'); };
    client.smallHud = false;
    client._send = function (m) {
        return send.call(client, client.smallHud && (m.op === 'layer' || m.op === 'set') && onHud(m.ref) ? place(m) : m);
    };
    client._event = function (ev) {
        if (ev.ev !== 'hello') return event.call(client, ev);
        const list = String(ev.targets || '').split(','), small = list.indexOf(SMALL_NAME) >= 0;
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
module.exports = { fit, place, K, SMALL };
