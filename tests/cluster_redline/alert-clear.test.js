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
const rpmBox = { x: 255, y: 170, w: 95, h: 45 }; assert.strictEqual(lit(after, rpmBox), lit(before, rpmBox), 'the rpm number, not under it, stays');
// the turn signals stay under it (drawn in the Redline HUD)
const tc = Object.assign({}, cfg, { hudTurnSignals: 'on' }), tr = D.turnRect(tc, 'left');
const turnAt = settings(Object.assign({}, tc, { hudTurnLeftOffsetX: r.x - tr.x, hudTurnLeftOffsetY: r.y - tr.y }));
const tst = (avoid) => Object.assign(st(false), { config: turnAt, alertAvoid: avoid ? D.navRect(turnAt, 'CarAlert') : null, turnInLayer: true, indicator: 'left', turnLit: true });
const tl = D.turnRect(turnAt, 'left'), on = HUD.draw(tst(true)), off = HUD.draw(Object.assign(tst(true), { turnInLayer: false }));
assert(lit(on, tl) - lit(off, tl) > 50, 'the turn signal drawn under the badge: ' + lit(on, tl) + ' vs without it ' + lit(off, tl));
// the worker: set from the alert shown (not its preview), when on; the overlays use it, the turn and blind spot overlays do not
const w = fs.readFileSync(path.join(js, 'worker.js'), 'utf8');
assert(/controller\.alertAvoid = config\.hudCarAlertClear !== 'off' && alertNow && alertNow\.shown && !alertNow\.preview \? D\.navRect\(config, 'CarAlert'\) : null;/.test(w));
assert(/\|\| alertOver\(r\)\);/.test(w) && /!alertOver\(D\.doorRect\(config\)\)/.test(w));
assert(!/alertOver\(D\.turnRect|alertOver\(D\.blindRect/.test(w), 'not the turn signals or the blind spot');
// the setting: in Position / size with the vehicle alert selected (where it is shown or hidden), not a NAV tab row
const { Canvas } = require(js + '/kit/canvas'), { SettingsPage } = require(js + '/settings-ui'), spec = JSON.parse(fs.readFileSync(path.join(js, 'kit/app-spec.json'), 'utf8')), v = {}; spec.settings.forEach(s => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach(k => { if (v[k] === undefined) v[k] = D.defaults[k]; });
const p = new SettingsPage({ schema: spec.settings, get: k => v[k], set: (k, x) => { v[k] = x; }, setMany: o => Object.assign(v, o), onChange() {} }, () => {}, spec.version); p.selectTab(3);
assert(!p.keys().includes('hudCarAlertClear'), 'no NAV tab row');
p.selectTab(0); p.openPlace('features'); p.layoutPart = p.layoutParts().findIndex(x => x.key === 'Door'); p.layoutSelected = new Set(['Door']); p.draw(new Canvas(1600, 520));
assert(!p.layoutActions.some(t => t.id === 'alert-clear'), 'only with the vehicle alert selected');
p.layoutPart = p.layoutParts().findIndex(x => x.key === 'CarAlert'); p.layoutSelected = new Set(['CarAlert']); p.draw(new Canvas(1600, 520));
const btn = p.layoutActions.find(t => t.id === 'alert-clear'); assert(btn, 'the button'); btn.act(); assert.strictEqual(v.hudCarAlertClear, 'off'); p.draw(new Canvas(1600, 520)); p.layoutActions.find(t => t.id === 'alert-clear').act(); assert.strictEqual(v.hudCarAlertClear, 'on');
console.log('alert-clear: ok');
