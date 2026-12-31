'use strict';
// 1.7.30 (the user: "the first page found in the car and pressed, the BC screen should be put to it, it does nothing"): the BC row's button
// puts the count to page 1 and its screen on the display at once; the app start setting beside it changes nothing now.
// Usage: node bc-sync.test.js <built cluster_redline stage>
const assert = require('assert'), path = require('path'), fs = require('fs'), js = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(js, f));
const { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), BC = R('bc-follow'), M = require('./screens-menu'), schema = JSON.parse(fs.readFileSync(path.join(js, 'kit/app-spec.json'), 'utf8')).settings;
const page = (design) => ({ kind: 'redline', design, aux: '{"mode":"off","items":[]}' });
for (const d of ['hud', 'cluster']) for (const hmi of ['ID7', 'ID8']) {
    const first = BC.PAGES[hmi][0][0], third = BC.PAGES[hmi][2][0], v = {}, L = []; schema.forEach((s) => { v[s.key] = s.default; });
    const modes = JSON.stringify({ sport: { out: 'redline' }, comfort: { out: 'bc' }, eco: { out: 'redline' }, other: { out: 'comfort' } });
    Object.assign(v, { clusterMenu: 'on', bcHmi: hmi, bcIndex: 2, bcStart: 'last', [d + 'Design']: 'rl-standard', [d + 'ModeSetup']: modes, [BC.PAGES_KEY[d]]: JSON.stringify({ [hmi]: { [first]: page('rl-gg'), [third]: page('rl-rings') } }) });
    const st = { schema, get: (k) => v[k], set: (k, x) => { if (v[k] === x) return; v[k] = x; L.forEach((f) => f(k, x)); }, setMany: (c) => Object.keys(c).forEach((k) => st.set(k, c[k])), onChange: (f) => L.push(f) }, p = new SettingsPage(st, () => {}, 't');
    BC.setNow({ cluster: false, hud: false }); const f = p.bcFollow = new BC.BcFollow({ settings: st, signals: { loadConfig: () => ({ fields: { IndicatorSteeringColumn: {} } }), watch: () => Promise.resolve({ shutdown() {} }) }, apply: M.apply(p) });
    BC.setNow({ cluster: d === 'cluster', hud: d === 'hud' }); const scr = () => { const c = new Canvas(1600, 520); p.draw(c, '', {}); return c.targets; }, tap = (id) => { const t = scr().find((x) => x.id === id); assert(t, id); (t.act || t.run)(); }, label = (id) => scr().find((x) => x.id === id).label;
    p.selectTab(d === 'hud' ? 1 : 2); assert.strictEqual(v[d + 'Design'], 'rl-rings'); const t = scr(), row = t.filter((x) => /^bc-/.test(x.id)); assert.strictEqual(row.length, 2, d + hmi);
    row.forEach((a, i) => { assert(a.x + a.w <= 1540); row.slice(i + 1).forEach((b) => assert(a.x + a.w <= b.x || b.x + b.w <= a.x, a.id + ' ' + b.id)); });
    // the setting: only for the next start; (1.7.74) in Car settings
    p.carGo('cgHud', 'bcStart'); p.activate(); assert.strictEqual(p.open, 'bcStart'); p.choose(1); assert.strictEqual(v.bcStart, 'first'); p.selectTab(d === 'hud' ? 1 : 2); assert.strictEqual(v.bcIndex, 2); assert.strictEqual(v[d + 'Design'], 'rl-rings');
    // the button: page 1 at once, said; BC pressed goes on from there; the controller reaches it
    const say = label('bc-sync'); tap('bc-sync'); assert.strictEqual(f.current(), first); assert.strictEqual(v[d + 'Design'], 'rl-gg'); const done = label('bc-sync'); assert.notStrictEqual(done, say); assert.strictEqual(p.keys()[p.focus], 'bc-sync'); assert.strictEqual(p.open, null);
    f.press(); assert.strictEqual(f.current(), BC.PAGES[hmi][1][0]); assert.strictEqual(label('bc-sync'), say); f.press(); assert.strictEqual(v[d + 'Design'], 'rl-rings');
    // there already: still said
    f.here(first); p.bcSyncAt = 0; assert.strictEqual(label('bc-sync'), say); tap('bc-sync'); assert.strictEqual(label('bc-sync'), done); const now = Date.now; Date.now = () => now() + 5000; try { assert.strictEqual(label('bc-sync'), say, 'four seconds'); } finally { Date.now = now; }
    // no drive mode in BC mode: neither
    st.set(d + 'ModeSetup', modes.replace('"bc"', '"redline"')); assert(!scr().some((x) => x.id === 'bc-sync')); assert(!p.keys().includes('bc-sync')); f.stop(); BC.setNow({ cluster: false, hud: false });
}
console.log('PASS: the BC pages matched with one button, on the HUD and the cluster, iDrive 7 and 8; the app start setting changes nothing now'); process.exit(0);
