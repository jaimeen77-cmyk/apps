'use strict';
// (1.6.4, the user) while a vehicle alert shows, the HUD features under its badge are hidden; the turn signals and the
// blind spot are not. A setting in the NAV tab (Vehicle alerts first), on unless turned off.
// node tests/cluster_redline/alert-clear.test.js <built stage>
const assert = require('assert'), fs = require('fs'), path = require('path');
if (!process.argv[2]) { console.log('usage: node alert-clear.test.js <stage>'); process.exit(2); }
const js = path.join(path.resolve(process.argv[2]), 'source/javascript');
const HUD = require(js + '/hud-compose'), D = require(js + '/display-config'), { settings } = require(js + '/policy');
try { require(js + '/render-state').auxHold(0); } catch (e) {}
assert.strictEqual(settings({}).hudCarAlertClear, 'on'); assert.strictEqual(settings({ hudCarAlertClear: 'off' }).hudCarAlertClear, 'off'); assert.strictEqual(settings({ hudCarAlertClear: 'x' }).hudCarAlertClear, 'on');
const cfg = settings({ hudDesign: 'rl-standard', hudCarAlertOffsetX: 20, hudCarAlertOffsetY: -50, hudAuxConfig: JSON.stringify({ mode: 'values', items: ['boost', 'oil', 'coolant'] }) });
const r = D.navRect(cfg, 'CarAlert');
const st = (avoid, x) => Object.assign({ renderRpm: true, rpm: 3520, gear: 'D3', mode: 'COMFORT', now: 1000, config: cfg, aux: { boost: 0.6, oil: 96, coolant: 88 }, alertAvoid: avoid ? r : null }, x || {});
const lit = (c, b) => { let k = 0; for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { const p = (y * c.w + x) * 4; if (c.d[p + 3] > 150) k++; } return k; };
const before = HUD.draw(st(false)), after = HUD.draw(st(true));
assert(lit(before, r) > 200 && lit(after, r) === 0, 'under the badge: ' + lit(before, r) + ' -> ' + lit(after, r));
const rpmBox = { x: 225, y: 172, w: 105, h: 50 }; assert.strictEqual(lit(after, rpmBox), lit(before, rpmBox), 'the rpm number, not under it, stays');
// the turn signals stay under it (drawn in the Redline HUD)
const tc = Object.assign({}, cfg, { hudTurnSignals: 'on' }), tr = D.turnRect(tc, 'left');
const turnAt = settings(Object.assign({}, tc, { hudTurnLeftOffsetX: r.x - tr.x, hudTurnLeftOffsetY: r.y - tr.y }));
const tst = (avoid) => Object.assign(st(false), { config: turnAt, alertAvoid: avoid ? D.navRect(turnAt, 'CarAlert') : null, turnInLayer: true, indicator: 'left', turnLit: true });
const tl = D.turnRect(turnAt, 'left'), on = HUD.draw(tst(true)), off = HUD.draw(Object.assign(tst(true), { turnInLayer: false }));
assert(lit(on, tl) - lit(off, tl) > 50, 'the turn signal drawn under the badge: ' + lit(on, tl) + ' vs without it ' + lit(off, tl));
// the worker: set from the alert shown (not its preview), when on; the overlays use it, the turn and blind spot overlays do not
const w = fs.readFileSync(path.join(js, 'worker.js'), 'utf8');
assert(/controller\.alertAvoid = config\.hudCarAlertClear !== 'off' && alertNow && alertNow\.shown && !alertNow\.preview \? D\.navRect\(config, 'CarAlert'\) : null;/.test(w));
assert(/\|\| alertOver\(r, noAlert\)\);/.test(w) && /!alertOver\(D\.doorRect\(config\)\)/.test(w));
assert(!/alertOver\(D\.turnRect|alertOver\(D\.blindRect/.test(w), 'not the turn signals or the blind spot');
// the setting: in Position / size with the vehicle alert selected (where it is shown or hidden), not a NAV tab row
const { Canvas } = require(js + '/kit/canvas'), { SettingsPage } = require(js + '/settings-ui'), spec = JSON.parse(fs.readFileSync(path.join(js, 'kit/app-spec.json'), 'utf8')), v = {}; spec.settings.forEach(s => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach(k => { if (v[k] === undefined) v[k] = D.defaults[k]; });
const p = new SettingsPage({ schema: spec.settings, get: k => v[k], set: (k, x) => { v[k] = x; }, setMany: o => Object.assign(v, o), onChange() {} }, () => {}, spec.version); p.selectTab(3);
assert(!p.keys().includes('hudCarAlertClear'), 'no NAV tab row');
p.selectTab(0); p.openPlace('features'); p.layoutPart = p.layoutParts().findIndex(x => x.key === 'Door'); p.layoutSelected = new Set(['Door']); p.draw(new Canvas(1600, 520));
assert(!p.layoutActions.some(t => t.id === 'alert-clear'), 'only with the vehicle alert selected');
p.layoutPart = p.layoutParts().findIndex(x => x.key === 'CarAlert'); p.layoutSelected = new Set(['CarAlert']); p.draw(new Canvas(1600, 520));
assert(!p.layoutActions.some(t => t.id === 'alert-clear'), '(1.7.93) on the screen of all alerts only'); assert(p.layoutActions.some(t => t.id === 'toggle-Hidden' && t.w >= 360));
// (1.7.2, the user) the same for the parking radar (on by default), an open door and the danger alerts (off by default)
{ const n = (o) => { const c = settings(o); return [c.hudPdcClear, c.hudDoorClear, c.hudDangerClear]; }; assert.deepStrictEqual(n({}), ['on', 'off', 'off']); assert.deepStrictEqual(n({ hudPdcClear: 'off', hudDoorClear: 'on', hudDangerClear: 'on' }), ['off', 'on', 'on']);
  const two = HUD.draw(Object.assign(st(false), { overAvoid: [{ key: 'Door', r }, { key: 'Danger', r: rpmBox }] })); assert.strictEqual(lit(two, r), 0); assert.strictEqual(lit(two, rpmBox), 0, 'both places');
  const RS = require(js + '/render-state'), at = (over) => RS.key(Object.assign(st(false), { overAvoid: over }), 'hud'); assert.notStrictEqual(at(null), at([{ key: 'Door', r }]), 'drawn again when one comes');
  // as the worker writes it: a danger alert is not hidden by itself, a door comes first
  const src = /const accOver = (\(r, self, noAlert\) => .*);/.exec(w)[1], over = (keys, x, self) => new Function('controller', 'D', 'config', 'alertOver', 'underAcc', 'return ' + src)({ overAvoid: keys.map((key) => ({ key, r })) }, D, cfg, () => false, () => false)(x, self);
  assert(over(['Danger'], r)); assert(!over(['Danger'], r, 'Danger')); assert(over(['Door', 'Danger'], r, 'Danger')); assert(!over(['Door'], { x: r.x + r.w + 9, y: r.y, w: 5, h: 5 })); assert(!over([], r));
  assert(/config\.hudDoorClear === 'on' && !doorPv && doorNow && doorNow\.length/.test(w) && /dangerUp = dangerShown && !dangerPv && config\.hudDangerHides === 'on'/.test(w)); }
// (1.7.93, the user) what each alert hides, and the borders: one screen, the last row of Alerts; no button of theirs on the alerts' own screens
{ const q = new SettingsPage({ schema: spec.settings, get: k => v[k], set: (k, x) => { v[k] = x; }, setMany: o => Object.assign(v, o), onChange() {} }, () => {}, spec.version), tap = (id) => { const t = q.draw(new Canvas(1600, 520), '', {}).targets.find((x) => x.id === id); assert(t, id); t.run(); };
  const ids = () => q.draw(new Canvas(1600, 520), '', {}).targets.map((x) => x.id);
  q.selectTab(0); q.activate(q.keys().indexOf('hudAlerts')); ['hudCarAlerts', 'hudDoorAlert', 'hudDanger'].forEach((row) => { q.activate(q.keys().indexOf(row)); assert(!ids().some((i) => /^(under|box)-/.test(i)), row); q.back(); });
  const row = () => q.value(q.itemOf('overlap'), q.config()), before = row(); assert(q.keys().indexOf('overlap') === 3); q.activate(3); assert.strictEqual(q.open, 'overlap');
  assert.deepStrictEqual(ids().filter((i) => /^(under|box)-/.test(i)), [['hudDangerHides', 'danger'], ['hudCarAlertClear', 'car'], ['hudDoorClear'], ['hudPdcClear']].reduce((l, [k, b]) => l.concat('under-' + k + '-on', 'under-' + k + '-off', b ? ['box-' + b + '-on', 'box-' + b + '-off'] : []), []));
  ['hudDangerHides', 'hudCarAlertClear', 'hudDoorClear', 'hudPdcClear'].forEach((key) => { const was = q.config()[key]; ['off', 'on', was].forEach((x) => { tap('under-' + key + '-' + x); assert.strictEqual(q.config()[key], x, key); }); });
  { const t = q.draw(new Canvas(1600, 520), '', {}).targets; t.forEach((a, i) => t.slice(i + 1).forEach((b) => assert(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, a.id + ' on ' + b.id))); }
  q.back(); assert.strictEqual(q.sub, 'hudAlerts'); assert.strictEqual(row(), before); v.hudDoorClear = 'on'; assert.notStrictEqual(row(), before, 'the row says which are not hidden'); v.hudDoorClear = 'off';
  q.activate(q.keys().indexOf('hudCarAlerts')); tap('caralert-school'); assert.strictEqual(q.config().hudCarAlerts, 'speed+camera'); tap('caralert-speed'); tap('caralert-camera'); assert.strictEqual(q.config().hudCarAlerts, 'off'); ['speed', 'school', 'camera'].forEach((k) => tap('caralert-' + k)); assert.strictEqual(q.config().hudCarAlerts, 'all'); q.back(); q.back();
  q.activate(q.keys().indexOf('hudLamps')); q.activate(q.keys().indexOf('hudPdc')); assert(!ids().some((i) => /^under-/.test(i))); }
// when each shows: one line for every feature and alert, Korean too, by what is set
{ const { when, LIST } = require(js + '/when'), KO = require(js + '/strings').KO, c = (o) => settings(o || {}); LIST.forEach((x) => { assert(KO[x[3]], x[3]); assert(when(x[0], c())); }); assert.notStrictEqual(when('hudTpms', c()), when('hudTpms', c({ hudTpmsShow: 'always' }))); assert.notStrictEqual(when('hudWarm', c()), when('hudWarm', c({ hudWarmShow: 'always' }))); assert.strictEqual(when('engineProfile', c()), ''); }
console.log('alert-clear: ok');
