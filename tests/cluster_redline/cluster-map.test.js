'use strict';
// 1.7.89 (the user): on the cluster the stock display and Map on cluster's map are chosen apart - in a drive mode on the
// stock display, for all BC pages at once in BC mode, and for each BC page. What was saved before shows as it did.
// Usage: node cluster-map.test.js <built stage>
const assert = require('assert'), path = require('path'), { EventEmitter } = require('events');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const D = R('display-config'), P = R('policy'), BC = R('bc-follow'), DD = R('data-demand'), { Outputs } = R('outputs'), { ZoomMap } = R('zoom-map'), eq = assert.deepStrictEqual;
const setup = (o) => JSON.stringify(Object.assign({ sport: { out: 'redline' }, comfort: { out: 'bc' }, eco: { out: 'stock' }, other: { out: 'comfort' } }, o));
const pages = (o) => JSON.stringify({ ID7: o });

// ---- a page's choice follows the BC button into bcClusterMap, and leaves with BC mode
{
    const v = { clusterModeSetup: setup(), bcHmi: 'ID7', bcIndex: 0, bcPages: pages({ none: { kind: 'yield', map: 'off' }, efficiency: { kind: 'redline', design: 'rl-needle', map: 'on' } }) }, L = [];
    const st = { schema: [], get: (k) => v[k], set: (k, x) => { v[k] = x; L.forEach((f) => f(k)); }, onChange: (f) => L.push(f) }, f = new BC.BcFollow({ settings: st, signals: { loadConfig: () => null }, apply() {} });
    const now = () => [v.bcCluster, v.bcClusterMap]; eq(now(), ['yield', 'off']); f.press(); eq(now(), ['redline', 'on']); f.press(); eq(now(), ['redline', ''], 'never chosen'); st.set('clusterModeSetup', setup({ comfort: { out: 'stock' } })); eq(now(), ['', '']); f.stop();
}
// ---- what shows: the map hidden, or Redline giving way to it while it guides
{
    const at = (m, page, map, mode, waze) => { const c = P.settings({ clusterModeSetup: setup(m), bcCluster: page, bcClusterMap: map, clusterYieldGuidance: waze || 'off' }); return [D.mapHidden(c, mode), D.wazeYield(c, mode)]; };
    eq(at({}, 'yield', '', 'COMFORT')[0], false, 'as before 1.7.89'); eq(at({}, 'yield', 'off', 'COMFORT')[0], true); eq(at({}, 'yield', 'on', 'COMFORT')[0], false);
    eq(at({ comfort: { out: 'bc', map: 'off' } }, 'yield', 'on', 'COMFORT'), [true, false], 'off for all pages');
    eq(at({}, 'redline', 'on', 'COMFORT'), [false, true]); eq(at({}, 'redline', 'off', 'COMFORT', 'phone'), [false, false]); eq(at({}, 'redline', '', 'COMFORT', 'phone'), [false, true], 'as before'); eq(at({ comfort: { out: 'bc', map: 'off' } }, 'redline', 'on', 'COMFORT'), [false, false]);
    eq(at({}, '', '', 'ECO_PRO')[0], false, 'a stock mode saved before'); eq(at({ eco: { out: 'stock', map: 'off' } }, '', '', 'ECO_PRO')[0], true); eq(at({}, 'yield', 'off', 'SPORT')[0], false, 'another mode is not in BC mode');
}
// ---- (1.8.2, the user) giving way to the map is on until chosen: a Redline screen in any mode and a BC page; Off chosen before stays
{
    const y = (o, mode) => D.wazeYield(P.settings(o), mode), one = (e) => ({ clusterModeSetup: setup(e) });
    eq(['SPORT', 'COMFORT', 'ECO_PRO'].map((m) => y({ sportClusterOutput: 'redline', allClusterOutput: 'redline' }, m)), [true, true, true], 'new');
    eq([y(one({}), 'SPORT'), y(Object.assign({ bcCluster: 'redline' }, one({})), 'COMFORT')], [true, true], 'never chosen');
    eq([y(one({ sport: { out: 'redline', waze: 'off' } }), 'SPORT'), y(Object.assign({ bcCluster: 'redline', bcClusterMap: 'off' }, one({})), 'COMFORT'), y(Object.assign({ clusterYieldGuidance: 'off' }, one({})), 'SPORT'), y(Object.assign({ clusterYieldGuidance: 'nosport' }, one({})), 'SPORT')], [false, false, false, false], 'chosen before');
}
// ---- the cluster's output gives way on such a page only
{
    class C extends EventEmitter { constructor() { super(); this.ready = true; this.targets = 'map:1088x480,hud:800x480'; this.n = 0; } image() { return ++this.n; } pixels() {} showWhenSent() {} set() {} drop() {} close() {} }
    const pt = (w, h) => ({ W: w, H: h, draw: () => ({ d: Buffer.alloc(64) }), difference: () => ({ rects: [], pixels: Buffer.alloc(0) }) });
    for (const [map, want] of [['on', 'cluster_yield'], ['off', null]]) { const o = new Outputs(new C(), pt(1088, 480), Object.assign(pt(800, 480), { fullTarget: true })); let r; o.policy.modeSample(4, 0); for (let t = 10; t < 300; t += 50) { const c = { clusterModeSetup: setup(), bcCluster: 'redline', bcClusterMap: map }; o.policy.rpmSample(2000, t); o.guidanceYield = D.wazeYield(P.settings(c), o.policy.mode); r = o.tick(t, c).outputs.cluster; } assert.strictEqual(r.reason === 'cluster_yield' ? r.reason : null, want); assert.strictEqual(r.requested, !want); o.close(); }
}
// ---- hidden: hosted and shown nowhere; the turn zoom map still shows it on the HUD before a turn, and it goes back after
{
    const rig = (hide) => { const sent = [], client = Object.assign(new EventEmitter(), { ready: true, hostLayers: true, hostHide: hide, host: (i, o) => sent.push(o.shown ? 'shown' : o.hide ? 'hidden' : '?'), unhost: () => sent.push('end'), image: () => 1, set() {}, drop() {}, pixels() {} });
        const feed = { state: 'open', shown: true, last: { w: 1088, h: 480 }, close() {} }, z = new ZoomMap({ client, pictures: () => feed }); let t = 0; return { sent, tick: (o) => { t += 1000; z.tick(t, Object.assign({ cfg: P.settings({ hudZoomMap: 'on' }), on: false, provider: 'ANDROID_AUTO' }, o)); return sent.splice(0); } }; };
    const r = rig(true), turn = { on: true, nav: { maneuverVisible: true, distanceText: '200 m' } }; eq(r.tick({ hideMap: true }), ['hidden']); eq(r.tick({ hideMap: true }), [], 'once'); eq(r.tick(Object.assign({ hideMap: true, clusterStock: true }, turn)), ['shown'], 'not copied: the cluster is without it'); eq(r.tick({ hideMap: true }), ['hidden']); eq(r.tick({}), ['end'], 'back on the cluster');
    eq(rig(false).tick({ hideMap: true }), [], 'a renderer that cannot hide it: left alone');
}
// ---- the guidance is asked for when only a page gives way to it
{ const need = (map) => { const c = P.settings({ clusterModeSetup: setup(), bcPages: pages({ none: { kind: 'redline', design: 'rl-needle', map } }), hudNavigationEnabled: false, clusterYieldGuidance: 'off' }); return Array.from(DD.demand(c, 'COMFORT').fields).some((f) => /guidanceState/.test(f)); }; eq([need('on'), need('off')], [true, false]); }
console.log('PASS: the stock cluster with or without Map on cluster, BC mode for all pages and for each');
