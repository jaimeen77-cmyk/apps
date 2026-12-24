'use strict';
// The smaller HUD (1.6.76, a G29 Z4): the renderer's "hud:480x240". Real client, controller and overlays, on the wire.
const assert = require('assert'), net = require('net'), { EventEmitter } = require('events');
// the kit's canvas is not loaded on the host
const Module = require('module'), load = Module._load;
Module._load = function (n) { if (n === './kit/canvas') return { Canvas: class { constructor(w, h) { this.d = new Uint8Array(w * h * 4); } clear() {} polyline() {} text() {} } }; return load.apply(this, arguments); };
const dir = '../../apps/cluster_redline/', D = require(dir + 'display-config'), SH = require(dir + 'small-hud');
const { ClusterRender } = require(dir + 'cluster_render_client'), { Controller } = require(dir + 'controller');
const { AccOverlay } = require(dir + 'acc-overlay');
const packet = (v) => { const b = Buffer.from(JSON.stringify(v)), r = Buffer.alloc(b.length + 5); r.writeUInt32LE(b.length + 1, 0); r[4] = 0x4a; b.copy(r, 5); return r; };
const real = net.connect;
function rig() {
    const r = { sent: [], socks: [] };
    net.connect = () => { const s = new EventEmitter(); s.write = (b) => { r.sent.push(b[4] === 0x4a ? JSON.parse(b.slice(5).toString()) : { op: 'frame' }); return true; }; s.destroy = () => s.emit('close'); r.socks.push(s); r.sock = s; return s; };
    return r;
}
const hello = (r, hud) => r.sock.emit('data', packet({ ev: 'hello', backend: 'id7', targets: 'map:1088x480,panel:1920x720,' + hud }));
const paint = (W, H) => ({ W, H, fullTarget: true, draw: () => ({ d: Buffer.alloc(W * H * 4) }), difference: () => ({ rects: [], pixels: Buffer.alloc(0) }) });
function start(hud, wrap) {
    const r = rig(); r.client = new ClusterRender('t'); if (wrap) SH.fit(r.client);
    r.controller = new Controller(r.client, paint(8, 8), paint(800, 480)); r.client.connect(); r.sock.emit('connect'); hello(r, hud);
    r.tick = (now) => { r.controller.policy.modeSample(1, now - 1000); r.controller.policy.rpmSample(4200, now); return r.controller.tick(now, { displayTarget: 'hud' }); };
    return r;
}
const FULL = [50, 6, 380, 228], S = SH.SEEN, inSeen = (r) => r.x >= S.x && r.y >= S.y && r.x + r.w <= S.x + S.w && r.y + r.h <= S.y + S.h;
const box = (m) => [m.x, m.y, m.w, m.h], made = (r) => r.sent.filter((m) => m.op === 'layer');
try {
    // what the owner saw: refused
    { const r = start('hud:480x240', false); assert.strictEqual(r.tick(1000).reason, 'target_unavailable'); r.client.close(); }
    // now: shown, what the windscreen shows of 800 x 480 inside what a Z4's windscreen shows of the small one
    {
        const r = start('hud:480x240', true), d = r.tick(1000); assert.strictEqual(d.requested, true, d.reason);
        assert.strictEqual(r.client.smallHud, true); const m = made(r)[0];
        assert.deepStrictEqual([m.target, m.iw, m.ih], ['hud', 800, 480]); assert.deepStrictEqual(box(m), FULL);
        const v = SH.place(D.HUD_VIEW); assert(inSeen(v), JSON.stringify(v)); assert(v.x === 36 && v.x + v.w >= 443, 'all the width seen (1.6.82), ' + JSON.stringify(v)); assert(SH.place(D.VIEW_USUAL).x > 83, 'the usual view right of the car\'s limit sign, as before');
        // a feature (its own layer) to either end; the navigation (drawn into the 800 px picture) not past the picture
        const far = (o) => require('../../apps/cluster_redline/policy').settings(Object.assign({ hudHeadway: 'simple' }, o)), hl = SH.place(D.headwayRect(far({ hudHeadwayOffsetX: -900 }))), hr = SH.place(D.headwayRect(far({ hudHeadwayOffsetX: 900 })));
        assert.strictEqual(hl.x, 36); assert(hr.x + hr.w >= 443 && hr.x + hr.w <= 444);
        for (const x of [-900, 900]) for (const k of ['Direction', 'Text', 'Lanes', 'Then']) { const n = D.navRect(far({ hudNavOffsetX: x, hudTextOffsetX: x, hudLanesOffsetX: x, hudDestOffsetX: x, hudThenOffsetX: x }), k); assert(n.x >= 0 && n.x + n.w <= 800, k); }
        const { GridOverlay } = require('../../apps/cluster_redline/grid-overlay'), go = new GridOverlay(r.client); go.tick(true); const gm = made(r).pop(); assert(gm.x <= 36 && gm.x + gm.w >= 444 && gm.iw === 900, JSON.stringify(gm)); go.close(); r.sent.splice(r.sent.findIndex((q) => q.ref === gm.ref && q.op === 'layer'), 1);
        // the Stock ACC area (cut off at the bottom right before): all of it on the small HUD, in the middle
        const acc = D.accRect({}); assert(acc.x < 480 && acc.x + acc.w <= 480 && acc.y + acc.h > 240, 'cut off before');
        new AccOverlay(r.client).tick({}, true); const a = made(r)[1]; assert(inSeen(a), JSON.stringify(a)); assert.strictEqual(a.sampling, 'bilinear');
        assert(Math.abs(a.x + a.w / 2 - 240) <= 1);
        // moved later; the cluster's layers are never touched
        const ref = r.client.image({ target: 'map', x: 109, y: 48, w: 870, h: 384 }); r.client.set(ref, { x: 10, y: 20, w: 30, h: 40 });
        assert.deepStrictEqual(box(made(r)[2]), [109, 48, 870, 384]); assert.deepStrictEqual(box(r.sent[r.sent.length - 1]), [10, 20, 30, 40]);
        r.client.set(m.ref, { visible: true }); assert.deepStrictEqual(r.sent[r.sent.length - 1], { op: 'set', ref: m.ref, visible: 1 });
        r.client.close();
    }
    // the usual HUD, and any other size: byte for byte what went without it
    for (const hud of ['hud:800x480', 'hud:353x203', 'hud:640x320']) {
        const run = (wrap) => { const r = start(hud, wrap), d = r.tick(1000); new AccOverlay(r.client).tick({}, true); const s = JSON.stringify([d.reason, r.client.targets, r.sent]); r.client.close(); return s; };
        assert.strictEqual(run(true), run(false), hud);
    }
    // the renderer changes over while running: a new connection, an overlay made before it is put in its new place
    {
        const r = start('hud:800x480', true); assert(r.tick(1000).requested); const o = new AccOverlay(r.client); o.tick({}, true);
        const ref = o.layer.ref, acc = D.accRect({}); assert.deepStrictEqual(box(made(r)[1]), [acc.x, acc.y, acc.w, acc.h]);
        r.sock.emit('close'); clearTimeout(r.client.timer); r.client.timer = null; r.client._open(); r.sent.length = 0; r.sock.emit('connect'); hello(r, 'hud:480x240');
        const moved = r.sent.filter((m) => m.op === 'set' && m.ref === ref).pop(); assert.deepStrictEqual(box(moved), box(SH.place(acc)));
        r.sent.length = 0; assert(r.tick(3000).requested || r.tick(5000).requested); assert.deepStrictEqual(box(made(r)[0]), FULL);
        r.client.close();
    }
} finally { net.connect = real; }
console.log('PASS: the smaller HUD (480x240): RPM screen and overlays inside it, changed over while running; other sizes unchanged');
