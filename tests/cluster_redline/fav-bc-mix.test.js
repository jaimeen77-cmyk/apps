'use strict';
// 1.6.110 (the user: "a favourite and BC mode mixed, do they not get tangled?"): Sport in BC mode, Comfort a favourite, Eco the
// common screen, round and round with BC presses: each shows its own layout, features and phone alerts, and the settings, the
// favourites and the BC pages stay as they were. And what loading a favourite by hand does to BC mode.
// Usage: node fav-bc-mix.test.js <built stage>
const assert = require('assert'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const D = R('display-config'), P = R('policy'), BC = R('bc-follow'), BF = R('bc-features'), MF = R('mode-fav'), { SettingsPage } = R('settings-ui'), schema = R('kit/app-spec.json').settings;
const setup = (sport, comfort, eco) => JSON.stringify({ sport: { out: sport }, comfort: { out: comfort }, eco: { out: eco }, other: { out: 'comfort' } }), LINKS = ['linkTel', 'linkKakao', 'linkSms'];
// wired as main.js and worker.js do
function car(o) {
    const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.keys(P.DEFAULTS).forEach((k) => { if (v[k] === undefined) v[k] = P.DEFAULTS[k]; });
    Object.assign(v, { bcHmi: 'ID7', bcIndex: 2, hudMsg: 'on' }, o);
    const L = [], set = (k, x) => { v[k] = x; L.forEach((f) => f(k, x)); }, settings = { schema, get: (k) => v[k], set, setMany: (m) => { const ks = Object.keys(m); ks.forEach((k) => { v[k] = m[k]; }); ks.forEach((k) => L.forEach((f) => f(k, v[k]))); }, onChange: (f) => L.push(f) }, p = new SettingsPage(settings, () => {}, 't');
    const f = new BC.BcFollow({ settings, signals: { loadConfig: () => ({ fields: { IndicatorSteeringColumn: {} } }), watch: () => Promise.resolve({ shutdown() {} }) }, apply: (values, d) => { const r = Object.assign({}, values); delete r[d + 'Design']; p.setValues(Object.assign(values[d + 'Design'] ? p.designSwitch(values[d + 'Design'], d) : {}, r)); } });
    p.bcFollow = f; const pf = new BF.PageFeatures({ schema: () => schema, defaults: P.DEFAULTS, settings: P.settings }), mf = new MF.ModeFav({ get: (k) => v[k], schema: () => schema, settings: P.settings }); let mode = null;
    const config = () => { const raw = {}; Object.keys(P.DEFAULTS).forEach((k) => { raw[k] = v[k]; }); const own = pf.use(raw, P.settings(raw), mode); return mf.use(own.raw, own.base, mode); };
    const drive = (m) => { mode = m; const c = config(); BC.setNow({ cluster: D.bcModeNow(c, m, 'Cluster'), hud: D.bcModeNow(c, m, 'Hud') }); return config(); };
    return { v, p, f, drive, config, load: (n) => { p.lastFavLoad = 0; p.loadFavorite(n); }, reg: (n) => { p.favArmed = { n, at: Date.now() }; assert(p.registerFavorite(n)); }, end: () => { f.stop(); BC.setNow({ cluster: false, hud: false }); } };
}
const sees = (c) => [c.hudDesign, c.clusterDesign, c.hudWeather, c.hudCarAlerts, c.hudHeadwayOffsetX].concat(LINKS.map((k) => c[k]));
const page = { kind: 'redline', design: 'rl-calm', aux: '{"mode":"gauges","items":["boost"]}', layout: { hudRpmGaugeOffsetX: 22 }, features: { v: { hudCarAlerts: 'off', hudHeadwayOffsetX: -40, linkTel: 'off' } } };
const BCPAGE = ['rl-calm', 'rl-tyres', 'off', 'off', -40, 'off', 'on', 'on'], FAV = ['rl-dial', 'rl-arc', 'always', 'speed', 30, 'on', 'off', 'off'], COMMON = ['rl-gg', 'rl-standard', 'off', 'all', 7, 'on', 'on', 'off'];
const common = { hudDesign: 'rl-gg', clusterDesign: 'rl-standard', hudHeadwayOffsetX: 7, linkSms: 'off' };
const make = () => {
    const c = car(Object.assign({}, common, { hudDesign: 'rl-dial', clusterDesign: 'rl-arc', hudWeather: 'always', hudCarAlerts: 'speed', hudHeadwayOffsetX: 30, linkKakao: 'off', linkSms: 'off', hudModeSetup: setup('redline', 'redline', 'redline'), clusterModeSetup: setup('redline', 'redline', 'redline') }));
    c.reg(2); Object.assign(c.v, common, { hudWeather: 'off', hudCarAlerts: 'all', linkKakao: 'on' }); c.v.bcHudPages = JSON.stringify({ ID7: { trip: page } });
    c.p.setValues({ hudModeSetup: setup('bc', 'fav2', 'redline'), clusterModeSetup: setup('bc', 'fav2', 'redline') }); return c;
};
{
    const c = make(); c.drive('ECO_PRO'); const start = Object.assign({}, c.v), same = (what) => Object.keys(start).forEach((k) => { if (k !== 'bcHudPages' && k !== 'bcPages' && k !== 'bcCommon' && k !== 'bcIndex') assert.strictEqual(BC.valueOf({ get: (q) => c.v[q], schema }, k), BC.valueOf({ get: (q) => start[q], schema }, k), what + ': ' + k); });
    const order = ['SPORT', 'COMFORT', 'SPORT', 'ECO_PRO', 'COMFORT', 'ECO_PRO', 'SPORT', 'COMFORT', 'ADAPTIVE', 'SPORT', 'ECO_PRO'];
    for (let round = 0; round < 3; round++) for (const m of order) {
        const got = sees(c.drive(m)); assert.deepStrictEqual(got, m === 'SPORT' ? BCPAGE : m === 'ECO_PRO' ? COMMON : FAV, m + ' ' + round);
        if (m !== 'SPORT') same(m);
        // BC pressed in Comfort, where BC mode is not: counted, nothing else
        if (m === 'COMFORT') { for (let i = 0; i < 6; i++) { c.f.press(); assert.deepStrictEqual(sees(c.config()), FAV, 'a BC press'); } same('presses'); }
        // and in Sport: the other pages have the common features and links
        if (m === 'SPORT') { c.f.press(); assert.deepStrictEqual(sees(c.config()).slice(2), COMMON.slice(2), 'the next page'); for (let i = 0; i < 5; i++) c.f.press(); assert.deepStrictEqual(sees(c.config()), BCPAGE, 'round again'); }
    }
    const kept = JSON.parse(c.v.bcHudPages).ID7.trip; assert.strictEqual(kept.design, 'rl-calm'); assert.deepStrictEqual(kept.features, page.features); assert.strictEqual(kept.layout.hudRpmGaugeOffsetX, 22); assert.strictEqual(c.v.favorite2, start.favorite2);
    // registered while the BC page shows: the common screen and the common links, never the page's
    c.drive('SPORT'); c.reg(3); const f3 = c.p.favValues(c.p.favorite(3)); assert.deepStrictEqual([f3.hudDesign, f3.clusterDesign, f3.hudCarAlerts].concat(LINKS.map((k) => f3[k])), ['rl-gg', 'rl-standard', 'all', 'on', 'on', 'off']); assert.strictEqual(JSON.parse(f3.hudModeSetup).sport.out, 'redline');
    // (1.6.122) the background app says the HUD shows that page: the page's look, its features too
    c.p.liveState = { outputs: { hud: { mode: 'SPORT' } } }; c.reg(5); const f5 = c.p.favValues(c.p.favorite(5)); assert.deepStrictEqual([f5.hudDesign, f5.hudCarAlerts, f5.hudHeadwayOffsetX].concat(LINKS.map((k) => f5[k])), ['rl-calm', 'off', -40, 'off', 'on', 'on']); assert.strictEqual(f5.clusterDesign, 'rl-standard'); c.p.liveState = null;
    // that one in Comfort: its common screen, its links
    c.p.setValues({ hudModeSetup: setup('bc', 'fav3', 'redline') }); assert.strictEqual(c.drive('COMFORT').hudDesign, 'rl-gg'); c.end();
}
// (1.6.122, the user) loaded by hand only the HUD's look comes: BC mode, its pages and the cluster stay as set
const HUDFAV = ['rl-dial', 'rl-standard'].concat(FAV.slice(2));
{ const c = make(); c.drive('ECO_PRO'); const pages = c.v.bcHudPages, modes = c.v.hudModeSetup; c.load(2); assert.strictEqual(c.v.hudModeSetup, modes); assert.strictEqual(c.v.bcHudPages, pages); assert.deepStrictEqual(sees(c.drive('ECO_PRO')), HUDFAV); assert.deepStrictEqual(sees(c.drive('SPORT')), BCPAGE); assert.deepStrictEqual(sees(c.drive('ECO_PRO')), HUDFAV); c.end(); }
// ... and while a BC page shows: the page stays on it, the common screen is the favourite's afterwards
{ const c = make(); c.drive('SPORT'); c.load(2); assert.deepStrictEqual(sees(c.drive('SPORT')), BCPAGE); assert.deepStrictEqual(sees(c.drive('ECO_PRO')), HUDFAV); c.end(); }
console.log('PASS: BC mode and favourites side by side');
