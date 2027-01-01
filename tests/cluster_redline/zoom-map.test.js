'use strict';
// 1.7.46 (the user): the turn zoom map (zoom-map.js) - the map of the phone's navigation, cut out round the car, on the HUD
// before a turn. Not a car: a renderer and Maps on cluster made up here from their own protocols.
// Usage: node zoom-map.test.js <built stage>
const assert = require('assert'), fs = require('fs'), net = require('net'), os = require('os'), path = require('path'), { EventEmitter } = require('events');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const D = R('display-config'), Z = R('zoom-map'), P = R('policy'), SH = R('small-hud'), { ClusterRender } = R('cluster_render_client'), { OthersOff } = R('others-off'), W = R('when'), Demand = R('data-demand'), PS = R('phone-screens'), schema = R('kit/app-spec.json').settings;
const cfgOf = (o) => P.settings(Object.assign({ hudZoomMap: 'on' }, o)), nav = (text) => ({ maneuverVisible: true, distanceText: text }), V = D.HUD_VIEW, eq = assert.deepStrictEqual;

// ---- the box: off at first, three sizes (1.7.47: 20 % less and more than the normal one), at the bottom right with a little room; moved, never out of the HUD
assert.strictEqual(P.settings({}).hudZoomMap, 'off', 'off at first'); const small = D.zoomMapRect(cfgOf({})), big = D.zoomMapRect(cfgOf({ hudZoomMapSize: 'big' }));
[small, big].forEach((r) => { assert(V.x + V.w - (r.x + r.w) <= 10 && V.y + V.h - (r.y + r.h) <= 10, 'bottom right'); assert(r.x % 2 === 0 && r.y % 2 === 0); }); { const mini = D.zoomMapRect(cfgOf({ hudZoomMapSize: 'mini' })); eq([mini, small, big].map((r) => [r.w, r.h]), [[134, 130], [168, 162], [202, 194]], '20 % smaller, normal, 20 % larger');
    const part = (s) => Z.crop(cfgOf({ hudZoomMapSize: s }), Z.calOf(cfgOf({}), 'C'), 1, false).src; ['mini', 'big'].forEach((s) => assert(Math.abs(part(s).w - part('small').w) <= 4 && Math.abs(part(s).h - part('small').h) <= 4, 'the same part of the map with the same calibration')); }
for (const x of [-900, 900]) for (const s of ['mini', 'small', 'big']) { const r = D.zoomMapRect(cfgOf({ hudZoomMapSize: s, hudZoomMapOffsetX: x, hudZoomMapOffsetY: x })); assert(r.x >= V.x && r.y >= V.y && r.x + r.w <= V.x + V.w && r.y + r.h <= V.y + V.h, 'on the HUD'); }
eq([cfgOf({ hudZoomMapAt: 500 }).hudZoomMapAt, cfgOf({ hudZoomMapAt: 400 }).hudZoomMapAt, cfgOf({ hudZoomMapSize: 'huge' }).hudZoomMapSize, cfgOf({ zoomMapNavA: 'x' }).zoomMapNavA], [500, 300, 'small', 'atlan']);

// ---- when: from 300 or 500 m, not before, not after the turn; the next one near at once: it stays; a short gap: too
{
    const run = (cfg, list) => { const t = new Z.Turn(); return list.map(([at, n]) => t.tick(at, n, cfg) ? Math.round(t.factor * 100) : 0); }, c = cfgOf({});
    eq(run(c, [[0, nav('1.2 km')], [1000, nav('350 m')], [2000, nav('300 m')], [3000, nav('250 m')], [4000, nav('200 m')], [5000, nav('100 m')], [6000, nav('20 m')], [7000, nav('900 m')]]), [0, 0, 100, 105, 110, 120, 120, 0]);
    eq(run(cfgOf({ hudZoomMapAt: 500 }), [[0, nav('510 m')], [1000, nav('480 m')], [2000, nav('300 m')], [3000, nav('90 m')]]), [0, 100, 110, 120]);
    eq(run(cfgOf({ hudZoomMapAt: 1000 }), [[0, nav('1.1 km')], [1000, nav('1 km')], [2000, nav('500 m')], [3000, nav('100 m')]]), [0, 100, 110, 120], '(1.7.95) from 1000 m');
    eq(run(cfgOf({ hudZoomMapNear: 'off' }), [[0, nav('300 m')], [1000, nav('50 m')]]), [100, 100]);
    eq(run(c, [[0, nav('20 m')], [1000, nav('180 m')], [2000, nav('190 m')]]), [120, 110, 110], 'the next turn within the distance: it stays, as large as that one asks');
    eq(run(c, [[0, nav('310 m')], [1000, nav('300 m')], [2000, nav('330 m')], [3000, nav('345 m')]]), [0, 100, 100, 0], 'no flicker at the edge');
    eq(run(c, [[0, nav('100 m')], [1000, null], [2400, { maneuverVisible: false }], [3000, null]]), [120, 120, 120, 0], 'a gap in the guidance');
    eq(run(c, [[0, null], [1, { maneuverVisible: true, distanceText: '' }]]), [0, 0]);
}

// (1.7.95) a thousands' sign in the distance
eq(['1,200 m', '1.000 m', '1,0 km', '1.2 km', '950 m', '12 m', '3,280 ft'].map((t) => Math.round(R('nav-glow').metres(t).m)), [1200, 1000, 1000, 1200, 950, 12, 1000]);

// ---- the calibration: numbers of its own for each connection and navigation app; the car stays on its place as it grows
{
    let cfg = cfgOf({}); const change = (link, o) => { cfg = cfgOf(Object.assign({}, cfg, { zoomMapCal: Z.calText(cfg, link, o) })); };
    eq(Z.calOf(cfg, 'A'), { nav: 'atlan', link: 'A', zoom: 120, x: 0, y: 0, mark: 50, whole: false, own: false }); change('A', { zoom: 140, x: -20, y: 35, mark: 60 }); change('C', { zoom: 80 });
    eq([Z.calOf(cfg, 'A').zoom, Z.calOf(cfg, 'A').y, Z.calOf(cfg, 'C').zoom, Z.calOf(cfg, 'C').y], [140, 35, 80, 40], 'Android Auto and CarPlay apart');
    const kakao = cfgOf(Object.assign({}, cfg, { zoomMapNavA: 'kakao' })); eq(Z.calOf(kakao, 'A').zoom, 120, 'and each app');
    const inBig = (o) => cfgOf(Object.assign({}, cfg, { hudZoomMapSize: 'big' }, o)); eq([Z.calOf(inBig(), 'A').zoom, Z.calOf(inBig(), 'A').y], [110, 0], '(1.7.48) and each box size'); change('A', null); assert(!Z.calOf(cfg, 'A').own); eq(Z.calOf(cfg, 'A').zoom, 120);
    // the values the user found in the car: Android Auto
    const found = (nav) => ['mini', 'small', 'big'].map((z) => { const c = Z.calOf(cfgOf({ zoomMapNavA: nav, hudZoomMapSize: z }), 'A'); eq([c.x, c.mark, c.whole], [0, 50, false]); return [c.zoom, c.y]; });
    { const cp = (nav) => ['mini', 'small', 'big'].map((z) => { const c = Z.calOf(cfgOf({ zoomMapNavC: nav, hudZoomMapSize: z }), 'C'); return [c.zoom, c.x, c.y]; }); eq(['atlan', 'kakao', 'tmap', 'naver'].map(cp), [[[150, 0, 40], [130, 0, 40], [100, 0, 40]], [[80, 0, 0], [70, 0, 0], [60, 0, 0]], [[100, 0, 0], [80, 0, 0], [60, 0, 0]], [[130, 0, 0], [100, 0, 0], [80, 0, 0]]], '(1.7.50) CarPlay'); }
    eq([found('atlan'), found('kakao'), found('tmap')], [[[130, 0], [120, 0], [110, 0]], [[150, 0], [120, 0], [95, 0]], [[130, 0], [120, 0], [100, 20]]], '(1.7.95) Android Auto');
    // one kept for all sizes (1.7.46, 1.7.47): holds in each, but not over values found since; Naver's never whole
    const was = (key, more) => cfgOf(Object.assign({ zoomMapCal: JSON.stringify({ [key]: { z: 170, x: 5, y: -10, m: 60, w: true } }) }, more));
    eq(['mini', 'big'].map((z) => Z.calOf(was('C.other', { zoomMapNavC: 'other', hudZoomMapSize: z }), 'C').zoom), [170, 170]); assert(Z.calOf(was('C.other', { zoomMapNavC: 'other' }), 'C').whole); eq(Z.calOf(was('A.atlan'), 'A').zoom, 120); assert(!Z.calOf(was('C.naver', { zoomMapNavC: 'naver' }), 'C').whole);
    // the same box for every app, Naver too (the user)
    ['A', 'C'].forEach((l) => D.ZOOM_NAVS.forEach((n) => ['mini', 'small', 'big'].forEach((z) => { const c = cfgOf({ zoomMapNavA: n, zoomMapNavC: n, hudZoomMapSize: z }); eq(Z.crop(c, Z.calOf(c, l), 1, false).dst, D.zoomMapRect(c)); })));
    // every calibration set at once is still kept
    { let c = cfgOf({}); for (const l of ['A', 'C']) for (const n of D.ZOOM_NAVS) for (const z of ['mini', 'small', 'big']) { c = cfgOf(Object.assign({}, c, { zoomMapNavA: n, zoomMapNavC: n, hudZoomMapSize: z })); c = cfgOf(Object.assign({}, c, { zoomMapCal: Z.calText(c, l, { zoom: 295, x: -540, y: -320, mark: 85, whole: true }) })); } eq(Object.keys(JSON.parse(c.zoomMapCal)).length, 30); }
    ['', 'null', '[1]', '{"A.atlan":7}', '{"A.atlan":{"z":9999,"x":"a","m":-4}}', '{bad'].forEach((t) => { const c = Z.calOf(cfgOf({ zoomMapCal: t }), 'A'); assert(c.zoom >= 60 && c.zoom <= 300 && c.x === 0 && c.mark >= 20, t); });
    // where the car lands in the box
    const at = (c, cal, f) => { const { src, dst } = Z.crop(c, cal, f, false), k = dst.w / src.w; return [(544 - cal.x - src.x) * k / dst.w, (320 - cal.y - src.y) * (dst.h / src.h) / dst.h]; };
    for (const s of ['mini', 'small', 'big']) for (const f of [1, 1.1, 1.2]) for (const m of [40, 50, 60]) { const c = cfgOf({ hudZoomMapSize: s }), cal = Object.assign(Z.calOf(c, 'A'), { mark: m, zoom: 150 }), [x, y] = at(c, cal, f); assert(Math.abs(x - 0.5) < 0.02 && Math.abs(y - m / 100) < 0.02, [s, f, m, x, y].join()); }
    const one = (f) => Z.crop(cfgOf({}), Z.calOf(cfgOf({}), 'A'), f, false).src; assert(Math.abs(one(1).w / one(1.2).w - 1.2) < 0.02, '20 %');
    // never out of the map, never less than the renderer takes
    for (const x of [-540, 0, 540]) for (const y of [-320, 0, 320]) for (const zoom of [60, 100, 300]) for (const s of ['mini', 'small', 'big']) { const { src } = Z.crop(cfgOf({ hudZoomMapSize: s }), { x, y, zoom, mark: 50, whole: false }, 1.2, false); assert(src.x >= 0 && src.y >= 0 && src.x + src.w <= 1088 && src.y + src.h <= 480 && src.w >= 64 && src.h >= 64 && [src.x, src.y, src.w, src.h].every((v) => v % 2 === 0), JSON.stringify([x, y, zoom, s, src])); }
    const whole = Z.crop(cfgOf({ zoomMapNavA: 'naver' }), Object.assign(Z.calOf(cfgOf({}), 'A'), { whole: true }), 1.2, false); assert(whole.src.h === 480 && whole.dst.h >= 64 && whole.dst.y >= small.y && whole.dst.y + whole.dst.h <= small.y + small.h, 'the whole height, in the box');
}

// ---- the real renderer client on a made-up wire, with the small HUD's placing
const packet = (v) => { const b = Buffer.from(JSON.stringify(v)), r = Buffer.alloc(b.length + 5); r.writeUInt32LE(b.length + 1, 0); r[4] = 0x4a; b.copy(r, 5); return r; }, real = net.connect;
function rig(hello, hud) {
    const r = { sent: [], frames: 0 }; net.connect = () => { const s = new EventEmitter(); s.write = (b) => { if (b[4] === 0x4a) r.sent.push(JSON.parse(b.slice(5).toString())); else r.frames++; return true; }; s.destroy = () => s.emit('close'); r.sock = s; return s; };
    r.client = SH.fit(new ClusterRender('t')); r.client.connect(); net.connect = real; r.ev = (o) => r.sock.emit('data', packet(o)); r.hello = () => { r.sock.emit('connect'); r.ev(Object.assign({ ev: 'hello', backend: 'id7', targets: 'map:1088x480,panel:1920x720,' + (hud || 'hud:800x480') }, hello)); }; r.hello();
    r.feed = { state: 'open', shown: true, last: null, count: 1, rows: () => null, close() { r.closed = true; } }; r.notes = []; r.map = new Z.ZoomMap({ client: r.client, pictures: () => { r.closed = false; return r.feed; }, note: (t) => r.notes.push(t) });
    r.at = 0; r.tick = (o, c) => { r.sent.length = 0; r.at += 250; const s = Object.assign({ cfg: cfgOf(c), on: true, provider: 'ANDROID_AUTO', nav: nav('200 m'), hud: true }, o); r.map.tick(r.at, s); return r.sent.slice(); };
    r.layer = () => { const l = r.map.box && r.client.layers.get(r.map.box.ref); return l ? l.opts : null; }; return r;
}
const TAKES = { host_layers: 1, host_hide: 1 }, ops = (l, op) => l.filter((m) => m.op === op);
{
    const r = rig(TAKES); let l = r.tick({ nav: nav('700 m') }); eq(ops(l, 'host'), [], 'far from a turn: nothing on the HUD, the cluster left alone'); assert.strictEqual(r.map.status(r.at).reason, 'wait'); assert.strictEqual(r.layer(), null);
    l = r.tick({}); const h = ops(l, 'host')[0]; eq([h.into, h.target, h.shown, h.hide, h.x, h.y, h.w, h.h], ['hud', 'map', 1, undefined, small.x, small.y, small.w, small.h]); assert.strictEqual(r.layer().opacity, 0.01, 'the edge waits for the map'); assert(r.layer().visible);
    r.ev({ ev: 'hosting', target: 'map', into: 'hud', state: 'live' }); eq(ops(r.tick({}), 'host'), [], 'the same: not sent again'); assert.strictEqual(r.layer().opacity, 1); assert.strictEqual(r.map.status(r.at).reason, 'shown');
    eq(ops(r.tick({ nav: nav('100 m') }), 'host').length, 1, 'larger'); let n = 0; for (let m = 299; m > 0; m--) n += ops(r.tick({ nav: nav(m + ' m') }), 'host').length; assert(n <= 5, 'few changes on the way to a turn: ' + n);
    // the renderer starts again: the host comes with its hello
    r.sent.length = 0; r.sock.emit('close'); assert.strictEqual(r.map.live, false); r.client.close();
    // past the turn, and each reason to be away
    const q = rig(TAKES); q.tick({}); l = q.tick({ nav: nav('2 km') }); eq(ops(l, 'host'), []); assert(!q.client.hosts.size && !q.layer().visible, 'past it: given back');
    [[{ provider: 'NONE' }, 'car'], [{ provider: null, nav: null }, 'phone'], [{ blocked: true }, 'covered']].forEach(([o, why]) => { q.map.turn.reset(); eq(ops(q.tick(o), 'host').filter((m) => m.shown), [], why); assert.strictEqual(q.map.status(0).reason, why); });
    q.feed.shown = false; q.at += 6000; q.tick({}); q.at += 700; q.tick({}); eq(ops(q.sent, 'host'), []); assert.strictEqual(q.map.status(0).reason, 'nomap'); assert(!q.layer().visible, 'no map: no box'); q.feed.state = 'missing'; q.tick({}); assert.strictEqual(q.map.status(0).reason, 'tool');
    q.tick({ on: false }); assert.strictEqual(q.closed, true, 'switched off: the pictures are not asked for'); assert(q.notes.length > 3 && q.notes.length < 12);
    q.feed.state = 'open'; q.feed.shown = true; q.tick({}, { hudZoomMapHidden: true }); assert(!q.layer().visible, 'hidden in this mode'); q.map.close(); eq(q.client.layers.size, 0); eq(q.client.hosts.size, 0);
    const old = rig({}); old.tick({}); assert.strictEqual(old.map.status(0).reason, 'renderer'); eq(ops(old.sent, 'host'), []);
    // refused: not asked for again at once
    const f = rig(TAKES); f.tick({}); f.ev({ ev: 'error', op: 'host', target: 'map', into: 'hud', reason: 'busy' }); eq(ops(f.tick({}), 'host'), []); f.at += 11000; eq(ops(f.tick({}), 'host').length, 1);
}
// ---- a dropped connection: hosted again by the client itself
{
    const r = rig(TAKES); r.tick({}); const h = ops(r.sent, 'host')[0]; r.sent.length = 0; r.ev(Object.assign({ ev: 'hello', backend: 'id7', targets: 'map:1088x480,hud:800x480' }, TAKES)); eq(ops(r.sent, 'host')[0], h); r.map.close();
}
// ---- the calibration: always, standing too, with the cross; as at 100 m
{
    const r = rig(TAKES), l = r.tick({ on: true, cal: true, page: true, provider: null, nav: null }); eq(ops(l, 'host').length, 1); assert(/^mark50$/.test(r.map.box.what)); const a = ops(l, 'host')[0], calm = (o) => { const s = { cal: true, page: true, provider: null, nav: null }; let n = ops(r.tick(s, o), 'host').length; n += ops(r.tick(s, o), 'host').length; assert.strictEqual(n, 0, 'not at once'); return ops(r.tick(s, o), 'host')[0]; }, b = calm({ zoomMapTestNear: 'on' }); assert(Math.abs(a.src_w / b.src_w - 1.2) < 0.02);
    const c = calm({ zoomMapLink: 'C', zoomMapCal: '{"C.atlan.small":{"z":200,"x":0,"y":0,"m":50}}' }); assert(Math.abs(c.src_w / a.src_w - 120 / 200) < 0.02, 'the connection chosen there'); r.map.close();
}
// ---- (1.7.94, the user: "only the size of the drive mode now shows") the calibration is the car's: the size chosen on its page is on the HUD, whatever the
// mode, a favourite or a BC page has; that screen's own size stays. The place of that screen holds
{
    const r = rig(TAKES), s = { cal: true, page: true, provider: null, nav: null }, mode = { hudZoomMapSize: 'big', hudZoomMapOffsetX: -100 };
    for (const z of ['mini', 'small', 'big']) { const c = Object.assign({ zoomMapCalSize: z }, mode); let l = []; for (let i = 0; i < 4; i++) l = l.concat(ops(r.tick(s, c), 'host')); const h = l[l.length - 1], box = D.zoomMapRect(cfgOf(Object.assign({}, mode, { hudZoomMapSize: z }))), cal = Z.calOf(Z.calCfg(cfgOf(c)), 'A'); eq([h.x, h.y, h.w, h.h], [box.x, box.y, box.w, box.h], z); eq([cal.zoom, cal.y], { mini: [130, 0], small: [120, 0], big: [110, 0] }[z]); }
    const own = D.zoomMapRect(cfgOf(mode)), h = ops(r.tick({}, Object.assign({ zoomMapCalSize: 'mini' }, mode)), 'host').pop(); eq([h.w, h.h], [own.w, own.h], 'driving: the mode\'s own again'); r.map.close(); assert.strictEqual(cfgOf({ zoomMapCalSize: 'x' }).zoomMapCalSize, '');
    // the page: opened at the size the mode shows now; the sizes, the zoom and the moves each change only the calibration
    const { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), v = {}; schema.forEach((x) => { v[x.key] = x.default; }); Object.assign(v, { hudZoomMap: 'on', hudZoomMapSize: 'small' });
    const page = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, () => {}, '1'), live = { zoomMap: { link: 'C', size: 'big', reason: 'shown', way: 'host', live: true, map: true } }, draw = () => page.draw(new Canvas(1600, 520), null, live).targets, tap = (id) => { const t = draw().find((x) => x.id === 'zoomcal-' + id); assert(t, id); t.act(); }, now = () => JSON.parse(v.zoomMapCal);
    draw(); page.openZoomCal(); eq([v.zoomMapLink, v.zoomMapCalSize], ['C', 'big']);
    for (const z of ['mini', 'small', 'big']) { tap('size-' + z); tap('larger'); tap('right'); tap('down'); assert(now()['C.atlan.' + z], z); } eq(Object.keys(now()).length, 3); assert.strictEqual(v.hudZoomMapSize, 'small', 'no screen\'s size changed');
    eq([now()['C.atlan.mini'].z, now()['C.atlan.small'].z, now()['C.atlan.big'].z], [155, 135, 105]);
    // the whole picture on: a press of the others leaves it, as none of them moves it
    tap('whole'); assert(now()['C.atlan.big'].w); tap('up'); assert(!now()['C.atlan.big'].w); tap('size-small'); tap('reset'); assert(!now()['C.atlan.small'] && now()['C.atlan.mini']);
    { const t = draw(); t.forEach((a, i) => t.slice(i + 1).forEach((b) => assert(!D.overlaps(a, b), a.id + ' ' + b.id))); }
}
// ---- (1.7.94) every press of a move button moves the map, or the number stays: no numbers past the map's end, for every app and size
{
    const src = (c, cal) => JSON.stringify(Z.crop(c, cal, 1, false).src); let stuck = 0;
    for (const l of ['A', 'C']) for (const n of D.ZOOM_NAVS) for (const s of ['mini', 'small', 'big']) for (const [k, by, way] of [['y', 1, 'down'], ['y', -1, 'up'], ['x', 1, 'right'], ['x', -1, 'left']]) {
        const c = cfgOf({ zoomMapNavA: n, zoomMapNavC: n, hudZoomMapSize: s }); let cal = Z.calOf(c, l);
        for (let i = 0; i < 300; i++) { const to = Z.moved(c, cal, k, by); if (to === cal[k]) { assert(Z.ends(c, cal).includes(way), [l, n, s, way].join()); break; } assert(i < 299); const next = Object.assign({}, cal, { [k]: to }); if (Math.abs(to - cal[k]) >= 5) assert.notStrictEqual(src(c, next), src(c, cal), [l, n, s, way, to].join()); cal = next; }
        if (Z.ends(c, Z.calOf(c, l)).includes(way)) stuck++;
    }
    assert(stuck > 0, 'KakaoNavi over CarPlay, Large: no further up at once'); const c = cfgOf({ zoomMapNavC: 'kakao', hudZoomMapSize: 'big' }), cal = Z.calOf(c, 'C'); assert.notStrictEqual(src(c, Object.assign({}, cal, { y: Z.moved(c, cal, 'y', 1) })), src(c, cal), 'down: at the first press (it took 15)');
}
// ---- (1.7.49) less work. A button pressed again and again in the calibration: the map made anew once, after it
{
    const r = rig(TAKES), s = { cal: true, page: true, provider: null, nav: null }, z = (n) => ({ zoomMapCal: JSON.stringify({ 'A.atlan.small': { z: n, x: 0, y: 0, m: 50 } }) }); r.tick(s, z(100)); let n = 0;
    for (let i = 1; i <= 10; i++) n += ops(r.tick(s, z(100 + 5 * i)), 'host').length; eq(n, 0); r.tick(s, z(150)); const h = ops(r.tick(s, z(150)), 'host'); eq(h.length, 1); eq([h[0].src_w, h[0].src_h], (({ src }) => [src.w, src.h])(Z.crop(cfgOf(z(150)), Z.calOf(cfgOf(z(150)), 'A'), 1, false)), 'the last value'); eq(ops(r.tick(s, z(150)), 'host'), []);
    r.tick({ nav: nav('5 km') }); eq(ops(r.tick(s, z(200)), 'host').length, 1, 'opened again: at once'); r.map.close();
}
// how often the map moves: 30 at first, nothing asked; 15: asked for only by the layer that shows with the map
{
    eq([cfgOf({}).zoomMapRate, cfgOf({ zoomMapRate: 15 }).zoomMapRate, cfgOf({ zoomMapRate: 7 }).zoomMapRate], [30, 15, 30]); const r = rig(TAKES), L = { zoomMapRate: 15 }; r.tick({}); assert(!r.layer().others_fps); r.sent.forEach((m) => assert(!m.others_fps));
    const l = r.tick({}, L); eq(ops(l, 'set').filter((m) => m.others_fps === 15).length, 1); eq(ops(r.tick({}, L), 'set'), [], 'once'); r.sent.length = 0; r.hello(); assert(r.sent.some((m) => m.op === 'layer' && m.others_fps === 15), 'the renderer started again: asked again');
    r.tick({ nav: nav('5 km') }, L); assert(!r.layer().visible, 'past the turn: hidden, so no hold'); eq(ops(r.tick({}, {}), 'set').filter((m) => m.others_fps === 0).length, 1, 'back to 30'); r.tick({ preview: true }, L); assert(!r.layer().others_fps); r.map.close();
}
// the pictures: connected only to ask whether there is a map, or to copy it; a map gone meanwhile: the box goes
{
    const count = (r, n, o, c) => { let k = 0; for (let i = 0; i < n; i++) { r.tick(o, c); if (!r.closed) k++; } return k; }, r = rig(TAKES); r.feed.last = { w: 1088, h: 480 };
    assert(count(r, 240, { nav: nav('5 km') }) <= 3, 'a minute with no turn near'); r.tick({}); assert.strictEqual(ops(r.sent, 'host').length, 1, 'a turn: at once'); assert(count(r, 40, {}) <= 3, '10 s before it'); eq([r.map.status(r.at).map, r.map.status(r.at).w, r.map.status(r.at).feed], [true, 1088, 'open']);
    // just connected, "none" at first (what it knew before): no flicker
    r.feed.shown = false; r.feed.last = null; let gone = 0; for (let i = 0; i < 40 && !gone; i++) { r.tick({}); if (!r.layer().visible) gone = i; } assert(gone > 0, 'the map went: the box too'); assert(!r.closed, 'and it waits for the map');
    r.feed.shown = true; r.feed.last = { w: 1088, h: 480 }; r.tick({}); assert(r.layer().visible, 'back'); r.at += 6000; r.feed.shown = false; r.tick({}); r.tick({}); assert(r.layer().visible); r.feed.shown = true; r.tick({}); assert(r.layer().visible && r.closed, 'a moment only');
    count(r, 5, { page: true }); assert(!r.closed, 'the options page: how it stands now'); r.map.close(); assert(r.closed);
    const c = rig(TAKES), S = {}; c.feed.last = { w: 1088, h: 480 }; assert.strictEqual(count(c, 40, { clusterStock: true }, S), 40, 'copied: all the time'); assert(count(c, 40, { clusterStock: true, nav: nav('5 km') }, S) <= 2, 'and not between the turns'); c.map.close();
}
// ---- the small HUD: the same place, in its own pixels
{ const r = rig(TAKES, 'hud:480x240'), l = r.tick({}), h = ops(l, 'host')[0], p = SH.place(D.zoomMapRect(cfgOf({}))); eq([h.x, h.y, h.w, h.h], [p.x, p.y, p.w, p.h]); assert(h.w >= 64 && h.h >= 64 && h.x + h.w <= 480 && h.y + h.h <= 240); r.map.close(); D.setSmallHud(false); }
// ---- with other apps' hidden (alerts, or always): the map stays over that layer and under the face
{
    const r = rig(TAKES), up = []; r.tick({}); const off = new OthersOff(r.client, { lift: (z) => up.push(z) }, r.map); off.tick(true); const l = r.layer(); assert(l.klass === 'overlay' && l.z > r.client.layers.get(off.ref).opts.z && l.z < up[0], 'between'); off.tick(false); assert.strictEqual(r.layer().klass, 'content'); assert(r.layer().z < 100);
    r.tick({ hideOthers: true }); assert(r.map.exclusive && r.layer().exclusive, 'it hides the others instead of the face'); r.tick({ hideOthers: true, nav: nav('3 km') }); assert(!r.map.exclusive); off.close(); r.map.close();
}
// ---- (1.7.76, the user: a cafe report, the cluster's map gone once the turn zoom map was on) the cluster shows the map as it is set; no
// switch hides it any more, one saved by an earlier version neither. Kept there it is copied to the HUD, else hosted
{
    const old = { zoomMapCluster: 'hide' }; assert(!('zoomMapCluster' in P.settings(Object.assign({ hudZoomMap: 'on' }, old))));
    const way = (o, c) => { const r = rig(TAKES), hid = []; r.feed.last = { w: 1088, h: 480 }; let w; for (const d of ['5 km', '200 m', '900 m']) { r.tick(Object.assign({ nav: nav(d) }, o), c).forEach((m) => { if (m.op === 'host') hid.push(m.shown); }); if (d === '200 m') w = r.map.way; } r.map.close(); return [w, hid]; };
    for (const c of [{}, old]) eq([{ clusterStock: true }, { yielding: true }, { bcYield: true }, {}].map((o) => way(o, c)), [['copy', []], ['copy', []], ['copy', []], ['host', [1]]]);
}
{
    const c = rig(TAKES), W0 = 1088, H0 = 480, y = Buffer.alloc(W0 * H0), uv = Buffer.alloc(W0 * H0 / 2, 128); for (let j = 0; j < H0; j++) for (let i = 0; i < W0; i++) y[j * W0 + i] = i >> 3;
    c.feed.last = { seq: 1, w: W0, h: H0, stride: W0, part: null, at: 0 }; c.feed.rows = (a, b) => ({ y: y.slice(a * W0, b * W0), uv: uv.slice((a >> 1) * W0, (b >> 1) * W0), stride: W0 });
    c.tick({ clusterStock: true }); eq(ops(c.sent, 'host'), [], 'the map stays on the cluster'); assert(c.map.copy && c.map.copy.visible, 'copied'); const px = c.map.copy.out, vw = 168; assert(px[0] < px[vw - 1] && Math.abs(px[vw / 2] - (544 >> 3)) <= 2, 'the car in the middle');
    // (1.7.94) a picture that is a part of the map: the calibration past its edge still draws, as near as it goes
    { const q = rig(TAKES); q.feed.last = { seq: 1, w: 544, h: 300, stride: W0, part: { x: 272, y: 180, w: 544, h: 300 }, at: 0 }; q.feed.rows = c.feed.rows; q.tick({ clusterStock: true, cal: true, page: true }, { zoomMapCal: '{"A.atlan.small":{"z":130,"x":0,"y":110,"m":50}}' }); assert(q.map.copy && q.map.copy.visible); q.map.close(); }
    c.tick({ clusterStock: true, nav: nav('5 km') }); assert(!c.map.copy); c.map.close(); eq(c.client.layers.size, 0);
    for (const s of ['mini', 'small', 'big']) { const d = D.ZOOM_MAP_SIZES[s], out = Buffer.alloc(d[0] * d[1] * 3 / 2), t = process.hrtime(); for (let i = 0; i < 50; i++) Z.scaleInto(out, { y, uv, stride: W0 }, 0, { x: 300, y: 100, w: 290, h: 280 }, d[0], d[1]); const e = process.hrtime(t); console.log('copy ' + s + ': ' + ((e[0] * 1e3 + e[1] / 1e6) / 50).toFixed(2) + ' ms a picture here'); }
}
// ---- Position / size: the sample, no map asked for
{ const r = rig(TAKES), l = r.tick({ preview: true, nav: nav('100 m') }); eq(ops(l, 'host').filter((m) => m.shown), []); assert.strictEqual(r.map.box.what, 'sample'); r.map.close(); }

// ---- what it needs of the car: the guidance, only while on; the drive modes and screens keep the look, not the calibration
assert(JSON.stringify(W.when('ZoomMap', cfgOf({ hudZoomMapAt: 500 }))).includes('500')); assert(JSON.stringify(W.when('ZoomMap', cfgOf({ hudZoomMapAt: 1000 }))).includes('1000'));
{ const keys = PS.keys(schema, P.DEFAULTS); assert(keys.includes('hudZoomMap') && keys.includes('hudZoomMapOffsetX') && !keys.some((k) => /^zoomMap/.test(k)), 'the calibration is the car\'s, not a screen\'s'); }

// ---- a drive mode or BC page set up by itself: the settings are the common ones, the place its own; switched there: its own from then on; a phone's screen: as made there
{
    const BF = R('bc-features'), dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; }, { SettingsPage } = R('settings-ui'), v = {}; schema.forEach((s) => { v[s.key] = s.default; });
    const page = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (x) => { Object.assign(v, x); }, onChange() {} }, () => {}, '1'), shows = (own) => { const o = Object.assign({}, v, BF.unpack(own, page.featKeys(), dof)); return [o.hudZoomMap, o.hudZoomMapSize, o.hudZoomMapAt, o.hudZoomMapNear, o.hudZoomMapOffsetX].map((x, i) => (x === undefined ? P.DEFAULTS[['hudZoomMap', 'hudZoomMapSize', 'hudZoomMapAt', 'hudZoomMapNear', 'hudZoomMapOffsetX'][i]] : x)); };
    const edit = (own, fn) => { const snap = {}, e = page.featBegin('hud', own, snap), was = Object.assign({}, v); page.featShow(own); fn(); const f = page.featSave(Object.assign(e, { snap })).features; Object.keys(v).forEach((k) => { delete v[k]; }); Object.assign(v, was); return JSON.parse(JSON.stringify(f)); };
    let mode = edit(null, () => { v.hudZoomMapOffsetX = -100; }); eq(shows(mode), ['off', 'small', 300, 'on', -100]);
    Object.assign(v, { hudZoomMap: 'on', hudZoomMapSize: 'big', hudZoomMapAt: 500, hudZoomMapNear: 'off', hudZoomMapOffsetX: -30 }); eq(shows(mode), ['on', 'big', 500, 'off', -100], 'the settings follow, the place not');
    mode = edit(mode, () => { v.hudZoomMapOffsetX = -60; }); v.hudZoomMapAt = 300; eq(shows(mode), ['on', 'big', 300, 'off', -60], 'saved again: still');
    mode = edit(mode, () => { v.hudZoomMap = 'off'; }); eq(shows(mode), ['off', 'big', 300, 'off', -60], 'switched off in that mode alone'); mode = edit(mode, () => {}); eq(shows(mode)[0], 'off', 'and stays so');
    eq(shows({ v: {}, set: 2, left: [] }), ['on', 'big', 300, 'off', 0], 'saved before 1.7.46: the settings follow, at its first place');
    const phone = page.featPack((k) => (k === 'hudZoomMap' ? 'on' : k === 'hudZoomMapAt' ? 500 : dof(k)), true, []); eq(shows(phone), ['on', 'small', 500, 'on', 0], 'from the phone app: as made there'); eq(shows(edit(phone, () => { v.hudZoomMapOffsetX = 0; })), ['on', 'small', 500, 'on', 0], 'and so after a change in the car');
}

// ---- Maps on cluster's pictures: its socket and file, made up; a part of the map; it goes and comes back
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zm-')), sock = path.join(dir, 's'), file = path.join(dir, 'f'), PX = 64, W1 = 64, H1 = 32, slot = PX + W1 * H1 * 3 / 2, buf = Buffer.alloc(slot * 2);
buf.writeUInt32LE(7, slot); for (let j = 0; j < H1; j++) buf.fill(j, slot + PX + j * W1, slot + PX + (j + 1) * W1); buf.fill(200, slot + PX + W1 * H1); fs.writeFileSync(file, buf);
let conn = null; const srv = net.createServer((s) => { conn = s; s.on('error', () => {}); s.write(JSON.stringify({ ev: 'hello', version: 1, path: file, slot_bytes: slot, pixels_at: PX }) + '\n{"ev":"map","shown":1}\nnull\n{"ev":"pic'); setTimeout(() => s.write('ture","format":"yuv420","seq":7,"slot":1,"w":64,"h":32,"stride":64,"part_x":272,"part_y":120,"part_w":544,"part_h":240}\n'), 20); });
srv.listen(sock, () => {
    const feed = R('cluster_map_pictures').open({ sock, retryMs: 50 }), wait = (f, then, n) => { if (f()) return then(); assert((n || 0) < 200, 'waited'); setTimeout(wait, 10, f, then, (n || 0) + 1); };
    wait(() => feed.last, () => {
        eq([feed.state, feed.shown, feed.last.w, feed.last.part.w, feed.count], ['open', true, 64, 544, 1]); const r = feed.rows(4, 8); assert(r.y[0] === 4 && r.y[64 * 3] === 7 && r.uv[0] === 200); assert.strictEqual(feed.rows(0, 40), null);
        const b = Buffer.alloc(4); b.writeUInt32LE(8, 0); const fd = fs.openSync(file, 'r+'); fs.writeSync(fd, b, 0, 4, slot); fs.closeSync(fd); assert.strictEqual(feed.rows(4, 8), null, 'drawn over meanwhile: not used');
        conn.destroy(); wait(() => !feed.shown, () => wait(() => feed.shown, () => { feed.close(); conn.destroy(); srv.close(() => { const no = R('cluster_map_pictures').open({ sock: sock + 'x', retryMs: 50 }); wait(() => no.state === 'missing', () => { no.close(); fs.unlinkSync(file); try { fs.rmdirSync(dir); } catch (e) {} console.log('PASS: the turn zoom map: when, where, calibration, hosted and copied, other apps, the small HUD, the pictures\' socket'); process.exit(0); }); }); }));
    });
});
