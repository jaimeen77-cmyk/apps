'use strict';
// 1.6.111 (the user chose the mock-up): the first setup helper. Four questions, a picture, Apply; opens by itself once on a new
// install and never for one in use; nothing is written before Apply; what it changes is kept, so it goes back exactly.
// Usage: node first-setup.test.js <built stage>
const assert = require('assert'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (f) => require(path.join(root, f));
const D = R('display-config'), P = R('policy'), BC = R('bc-follow'), FS = R('first-setup'), SP = R('spread'), { migrate } = R('migrate'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), { Recorder } = R('kit/record'), schema = R('kit/app-spec.json').settings;
const mode = (s, c, e, o) => JSON.stringify({ sport: { out: s }, comfort: { out: c }, eco: { out: e }, other: { out: o } });
// a car: fresh as installed now, else one in use (o over the defaults), BC mode wired as main.js does
function car(o, fresh) {
    const v = {}, writes = []; schema.forEach((s) => { v[s.key] = s.default; });
    const L = [], tell = (ks) => ks.forEach((k) => L.forEach((f) => f(k, v[k]))), settings = { schema, get: (k) => v[k], set: (k, x) => { v[k] = x; writes.push(k); tell([k]); }, setMany: (m) => { Object.assign(v, m); writes.push(...Object.keys(m)); tell(Object.keys(m)); }, onChange: (f) => L.push(f) };
    if (fresh) migrate(settings, {}); Object.assign(v, o); const p = new SettingsPage(settings, () => {}, 't'); writes.length = 0;
    const scr = () => { const cv = new Recorder(1600, 520); p.draw(cv, '', {}); return cv; }, has = (id) => scr().targets.some((t) => t.id === 'helper-' + id);
    const tap = (id) => { const t = scr().targets.find((q) => q.id === 'helper-' + id); assert(t, 'no ' + id + ' at ' + (p.helper && p.helper.step)); (t.run || t.act)(); };
    const answer = (engine, look, when, alerts) => { tap('start'); tap('engine-' + engine); tap('look-' + FS.LOOKS.indexOf(look)); if (when) tap('when-' + when); tap('alerts-' + alerts); assert.strictEqual(p.helper.step, 'view'); };
    return { v, p, writes, scr, has, tap, answer, open: () => { p.selectTab(0); p.focus = p.keys().indexOf('setupHelper'); p.activate(); assert.strictEqual(p.open, 'helper'); } };
}
const outs = (c) => { const m = D.modeSetup(c.p.config(), 'hud'); return D.MODE_GROUPS.map((g) => m[g].out).join(); };
const isOn = (v, k) => v[k] !== undefined && v[k] !== 'off';
// a new install is marked; one with anything saved is not
{ const s = (o) => { const v = Object.assign({}, o); migrate({ get: (k) => v[k], set: (k, x) => { v[k] = x; } }, o); return v._setupHelper; };
  assert.strictEqual(s({}), 'new'); assert.strictEqual(s({ appEnabled: true, hudDesign: 'rl-dial' }), undefined, 'in use: never by itself'); }
// Not now, a tab and the screen left at the end: over for good, and nothing else written
for (const leave of [(c) => c.tap('later'), (c) => c.p.selectTab(1), (c) => c.p.back(), (c) => { c.answer('m', 'rl-calm', 'sport', 'full'); c.tap('cancel'); }]) {
    const c = car({}, true); c.p.openHelper(true); c.scr(); leave(c); assert.strictEqual(c.p.open, null); assert.strictEqual(c.v._setupHelper, 'seen'); assert.deepStrictEqual([...new Set(c.writes)].filter((k) => k !== 'layoutPreview'), ['_setupHelper']);
}
// every answer: the settings it stands for, apart from each other and from the car's own speed; and back exactly
const TIER = { base: ['hudCarAlerts', 'hudTrafficLight', 'hudDoorAlert', 'hudTpms'], drive: ['hudHeadway', 'hudTurnBlindSpot', 'hudIce'], full: ['hudWeather', 'hudTurnSignals', 'hudLaneLines', 'hudRest'] }, ORDER = ['base', 'drive', 'full'];
for (const small of [false, true]) { D.setSmallHud(small);
    for (const look of FS.LOOKS.filter((l) => l !== 'stock')) for (const alerts of ORDER) for (const when of FS.WHENS) {
        const what = [small, look, when, alerts].join(' '), c = car({ hudWeather: 'change', hudHeadway: 'detail', hudHeadwayHidden: true, hudHeadwayOffsetX: 40, hudDesign: 'rl-dial', hudModeSetup: mode('fav2', 'stock', 'redline', 'comfort') }), was = Object.assign({}, c.v);
        c.open(); assert(!c.has('undo'), 'nothing kept yet'); c.answer('diesel', look, when, alerts); assert.deepStrictEqual(c.writes.filter((k) => k !== 'layoutPreview'), [], what + ': nothing before Apply');
        c.tap('apply'); const cfg = c.p.config(); assert.strictEqual(c.p.helper.step, 'done'); assert.strictEqual(cfg.engineProfile, 'diesel');
        if (look !== 'stock') assert.strictEqual(cfg.hudDesign, look); assert.strictEqual(outs(c), when === 'sport' ? 'fav2,stock,stock,stock' : 'fav2,redline,redline,comfort', what + ': (1.7.9) a favorite and As Comfort are kept');
        ORDER.forEach((t, i) => TIER[t].forEach((k) => assert.strictEqual(isOn(cfg, k), i <= ORDER.indexOf(alerts), what + ': ' + k)));
        if (alerts !== 'base') { assert.strictEqual(cfg.hudHeadway, 'detail', 'already on: as it was set'); assert.strictEqual(cfg.hudHeadwayHidden, false, 'and shown'); } if (alerts === 'full') assert.strictEqual(cfg.hudWeather, 'change');
        assert.deepStrictEqual(SP.overlapping(cfg), [], what); ['favorite1', 'clusterDesign', 'clusterModeSetup', 'hudMusic', 'hudMsg', 'driverProfiles', 'alertSounds', 'appEnabled'].forEach((k) => assert.strictEqual(c.v[k], was[k], what + ': ' + k + ' stays'));
        // shown on the HUD itself: only what is on (the blind spot signs without the turn signals that are off)
        c.scr(); const pv = D.layoutPreview(c.v), parts = D.partsOf(pv); assert(pv && pv.display === 'hud', what); assert.strictEqual(parts.includes('Turn'), alerts === 'full'); assert.strictEqual(parts.some((k) => /^Blind/.test(k)), alerts !== 'base'); assert.strictEqual(parts.includes('BlindAlone'), alerts === 'drive'); assert.strictEqual(parts.includes('RpmGauge'), look !== 'stock');
        if (small) c.tap('undo'); else { c.tap('keep'); assert.strictEqual(c.v.layoutPreview, ''); c.v.hudMusic = 'on'; c.open(); c.tap('undo'); assert.strictEqual(c.v.hudMusic, 'on', 'set since: stays'); c.v.hudMusic = was.hudMusic; }
        assert.strictEqual(c.v.layoutPreview, ''); Object.keys(was).forEach((k) => { if (k !== 'layoutPreview' && was[k] !== undefined) assert.strictEqual(c.v[k], was[k], what + ': back: ' + k); }); c.v.layoutPreview = was.layoutPreview; assert.deepStrictEqual(P.settings(c.v), P.settings(was), what + ': all of it back');
        assert.strictEqual(outs(c), D.MODE_GROUPS.map((g) => D.modeSetup(P.settings(was), 'hud')[g].out).join()); assert(!c.has('undo'), 'once');
    } }
D.setSmallHud(false);
// (1.7.13, the user: "stock display means stock") the stock look: every drive mode on the stock display, no more questions, the
// features and the layout as they were set; nothing of the app drawn or previewed; and back exactly
{ const c = car({ hudWeather: 'change', hudHeadway: 'detail', hudDesign: 'rl-dial', hudModeSetup: mode('fav2', 'bc', 'redline', 'comfort') }), was = Object.assign({}, c.v); c.open(); c.tap('start'); c.tap('engine-diesel'); c.tap('look-' + FS.LOOKS.indexOf('stock')); assert.strictEqual(c.p.helper.step, 'view');
  const said = []; { const cv = new Canvas(1600, 520), t = cv.text; cv.text = function (x) { said.push(String(x)); return t.apply(this, arguments); }; c.p.draw(cv, '', {}); } assert(!said.includes(R('strings').tr('On')) && !said.includes(R('strings').tr('Off')), 'no list of alerts');
  c.tap('apply'); assert.strictEqual(outs(c), 'stock,stock,stock,stock'); assert.strictEqual(c.v.engineProfile, 'diesel'); c.scr(); assert(!c.v.layoutPreview, 'nothing of the app previewed on the HUD');
  Object.keys(was).filter((k) => !/^(hudModeSetup|engineProfile|helperUndo|_setupHelper|layoutPreview)$/.test(k)).forEach((k) => assert.strictEqual(c.v[k], was[k], 'stays: ' + k));
  const drawn = []; FS.sketch(new Proxy({}, { get: (t, k) => (...a) => { drawn.push([k, a[0]]); return t; } }), Object.assign(c.p.config(), {}), false); assert.deepStrictEqual(drawn.filter((d) => d[0] === 'text').map((d) => d[1]), ['80', '62', 'km/h'], 'the picture: the car\'s own speed alone');
  c.tap('undo'); assert.strictEqual(c.v.hudModeSetup, was.hudModeSetup); assert.strictEqual(c.v.engineProfile, was.engineProfile); }
// the same answers twice: the second changes nothing and keeps the first one's way back
{ const c = car({}, true); c.p.openHelper(true); c.answer('petrol', 'rl-standard', 'all', 'drive'); c.tap('apply'); assert.strictEqual(c.v._setupHelper, 'seen'); c.tap('keep'); const kept = c.v.helperUndo; assert(kept); c.open(); c.answer('petrol', 'rl-standard', 'all', 'drive'); c.tap('apply'); assert(!c.has('undo')); assert.strictEqual(c.v.helperUndo, kept); }
// the controller alone: turn and press only, to the end and back out
{ const c = car({}, true); c.p.openHelper(true); const press = () => { c.scr(); c.p.press(); c.scr(); }; ['engine', 'look', 'when', 'alerts', 'view', 'done'].forEach((s) => { press(); assert.strictEqual(c.p.helper.step, s); }); press(); assert.strictEqual(c.p.open, null); assert.strictEqual(c.p.item().key, 'setupHelper');
  c.p.activate(); press(); const n = c.scr().targets.filter((t) => /^helper-/.test(t.id)).length, seen = new Set(); for (let i = 0; i < n; i++) { seen.add(c.p.choice); c.p.move(1); c.scr(); } assert(seen.size === n, 'every button reached: ' + [...seen]);
  // Back: one question at a time, the stock look without "when"
  c.p.helper.a.look = 'stock'; c.p.helperGo('view'); const at = []; while (c.p.open === 'helper') { at.push(c.p.helper.step); c.p.back(); } assert.deepStrictEqual(at, ['view', 'look', 'engine', 'intro']); }
// a BC page on the HUD: the common screen is what is asked about, changed and put back; the pages stay
{ const page = { kind: 'redline', design: 'rl-calm', aux: '{"mode":"off","items":[]}', layout: { hudRpmGaugeOffsetX: 22 } }, c = car({ bcHmi: 'ID7', bcIndex: 2, hudDesign: 'rl-gg', hudModeSetup: mode('bc', 'bc', 'bc', 'bc'), bcHudPages: JSON.stringify({ ID7: { trip: page } }) });
  const f = c.p.bcFollow = new BC.BcFollow({ settings: c.p.settings, signals: { loadConfig: () => ({ fields: { IndicatorSteeringColumn: {} } }), watch: () => Promise.resolve({ shutdown() {} }) }, apply: (values, d) => { const r = Object.assign({}, values); delete r[d + 'Design']; c.p.setValues(Object.assign(values[d + 'Design'] ? c.p.designSwitch(values[d + 'Design'], d) : {}, r)); } });
  BC.setNow({ cluster: false, hud: true }); assert.strictEqual(c.v.hudDesign, 'rl-calm', 'the page shows'); c.open(); assert.strictEqual(c.p.helperCfg({}).hudDesign, 'rl-gg');
  c.answer('petrol', 'rl-standard', 'all', 'base'); c.tap('apply'); BC.setNow({ cluster: false, hud: false }); assert.strictEqual(c.v.hudDesign, 'rl-standard'); assert.strictEqual(outs(c), 'bc,bc,bc,bc', '(1.7.9) BC mode is kept'); assert.strictEqual(JSON.parse(c.v.bcHudPages).ID7.trip.design, 'rl-calm');
  c.tap('undo'); BC.setNow({ cluster: false, hud: true }); BC.setNow({ cluster: false, hud: false }); assert.strictEqual(c.v.hudDesign, 'rl-gg'); assert.strictEqual(outs(c), 'bc,bc,bc,bc'); f.stop(); }
// another driver's: said so, not put back
{ const c = car({ driverProfiles: 'on' }); let who = 'a'; c.p.driverStatus = () => ({ driver: who, records: {} }); c.open(); c.answer('petrol', 'rl-standard', 'all', 'base'); c.tap('apply'); c.tap('keep'); who = 'b'; c.open(); assert(!c.has('undo')); assert.strictEqual(c.p.helperUndo(), false); who = 'a'; assert(c.has('undo')); }
// every screen: buttons inside and apart, words inside and in Korean
{ const plain = Canvas.prototype.text, bad = []; let step = '';
  Canvas.prototype.text = function (s, x, y, size, col, o) { if (this.w === 1600 && y > 80) { const w = this.textWidth(String(s), size, o), a = o && o.align, x0 = a === 'center' ? x - w / 2 : a === 'right' ? x - w : x; if (x0 < 60 || x0 + w > 1545 || y > 518) bad.push(step + ' outside: ' + s); if (s !== 'Back' && /[A-Za-z]{4}/.test(String(s).replace(/eDrive|km\/h/g, ''))) bad.push(step + ' not Korean: ' + s); } return plain.apply(this, arguments); };
  try { for (const first of [true, false]) for (const look of FS.LOOKS) { const c = car({}, first); c.p.openHelper(first); c.p.helper.a.look = look;
      for (const s of ['intro', 'engine', 'look', 'when', 'alerts', 'view', 'done']) { step = [first, look, s].join(' '); if (s === 'done') c.p.helperApply(); else c.p.helperGo(s); const cv = new Canvas(1600, 520); c.p.draw(cv, '', {}); const b = cv.targets.filter((t) => /^helper-/.test(t.id));
          assert(b.length, step); b.forEach((r, i) => { assert(r.x >= 0 && r.y >= 80 && r.x + r.w <= 1600 && r.y + r.h <= 520, step + r.id); b.slice(i + 1).forEach((q) => assert(!D.overlaps(r, q), step + r.id + q.id)); }); } } }
  finally { Canvas.prototype.text = plain; } assert.deepStrictEqual([...new Set(bad)], []); }
console.log('PASS: the first setup helper: once on a new install, nothing before Apply, every answer, back exactly, BC mode, another driver, controller only, screens');
