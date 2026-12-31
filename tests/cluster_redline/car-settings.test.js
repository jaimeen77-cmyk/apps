'use strict';
// (1.7.74, the user) Car settings on Basic settings: every setting that is one for the car in one menu, the way there from where it was,
// and the mark of each setting: one for the car / the common one and each screen's own / each screen's own
const assert = require('assert'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), { SettingsPage, GROUPS } = require(root + '/settings-ui'), { Canvas } = require(root + '/kit/canvas'), CAR = require(root + '/settings-car'), S = require(root + '/strings');
const spec = require(root + '/kit/app-spec.json'), PS = require(root + '/phone-screens'), P = require(root + '/policy'), M = require('./screens-menu');
const own = new Set(PS.keys(spec.settings, P.DEFAULTS));
function car(o) {
  const v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, { clusterMenu: 'on', hudMsg: 'on' }, o);
  const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (c) => Object.assign(v, c), onChange() {} }, () => {}, 't'), c = { v, p, live: {} };
  c.draw = () => { const cv = new Canvas(1600, 520), text = cv.text; c.said = []; cv.text = function (s, x, y, z, col, q) { const w = this.textWidth(String(s), z, q || {}), a = q && q.align; c.said.push({ s: String(s), x: a === 'right' ? x - w : a === 'center' ? x - w / 2 : x, y, w, z }); return text.apply(this, arguments); }; p.draw(cv, '', c.live); return cv.targets; };
  c.tap = (id) => { const t = c.draw().find((x) => x.id === id); assert(t, 'no ' + id); (t.act || t.run)(); };
  c.marks = () => { c.draw(); const names = Object.keys(CAR.MARKS).map((k) => [k, S.tr(CAR.MARKS[k][0])]); return c.said.map((q) => (names.find((n) => n[1] === q.s) || [])[0]).filter(Boolean); };
  return c;
}
const groups = CAR.SUBMENUS.carAll;
// every row opens its own screen (or is set in its row), Back comes to that row, Back again up to Basic; nothing off the screen or over another
{ const c = car(), p = c.p; p.selectTab(0); assert(GROUPS[0].includes('carAll')); c.tap('carAll');
  groups.forEach((g) => { c.tap(g); assert.strictEqual(p.sub, g);
    CAR.SUBMENUS[g].forEach((k) => { p.focus = p.keys().indexOf(k); assert(p.focus >= 0, k); const at = p.focus; if (k === 'appEnabled') return; p.activate(); assert(p.open, k + ' opens');
      if (p.open !== 'layout') assert.deepStrictEqual(c.marks(), k === 'alertSounds' || k === 'carCal' ? ['both', 'all'] : ['all'], k + ': the mark, once');
      const T = c.draw().filter((t) => !/^tab/.test(t.id)); T.forEach((a, i) => { assert(a.x >= 0 && a.y >= 0 && a.x + a.w <= 1600 && a.y + a.h <= 520, k + ' ' + a.id); T.slice(i + 1).forEach((b) => assert(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h, k + ': ' + a.id + ' on ' + b.id)); });
      c.said.forEach((q) => assert(q.x >= 0 && q.x + q.w <= 1600 && q.y <= 520, k + ': ' + q.s));
      p.back(); assert.deepStrictEqual([p.open, p.sub, p.focus, p.tab], [null, g, at, 0], k + ': Back'); });
    p.back(); assert.deepStrictEqual([p.sub, p.keys()[p.focus]], ['carAll', g]); });
  p.back(); assert.deepStrictEqual([p.sub, p.keys()[p.focus]], [null, 'carAll']); }
// the mark says what is so: nothing of Car settings is one of a screen's own features; a row of the other menus is
{ const kept = { carGap: ['hudHeadwayCorrection', 'hudHeadwayGapUnit'], carPhone: ['hudMsg', 'linkWeather', 'linkBattery'], carLyrics: ['lyricsShift'], carRuns: ['launchBest', 'launchRuns'], carNavs: ['zoomMapNavA', 'zoomMapNavC'], evening: ['eveningMode'], qrLogs: ['navShare'] };
  groups.forEach((g) => CAR.SUBMENUS[g].forEach((k) => { assert.strictEqual(CAR.scope(k), 'all'); (kept[k] || [k]).forEach((x) => assert(!own.has(x), x + ' is a screen\'s own')); }));
  ['hudHeadway', 'hudMusic', 'hudWeather', 'hudLaunch', 'hudYieldAcc', 'soundHour', 'linkKakao', 'hudTrafficLight', 'hudPdc'].forEach((k) => assert(own.has(k), k));
  const c = car(); [[0, null], [0, 'hudLamps'], [0, 'hudAlerts'], [0, 'hudDanger'], [3, null]].forEach(([tab, sub]) => { c.p.selectTab(tab); c.p.sub = sub; c.p.keys().forEach((k) => assert(['setupHelper', 'phoneApp'].includes(k) ? CAR.scope(k) === null : CAR.scope(k), 'a mark for ' + k)); }); }
// the choices: on what is set, kept, read back as they are shown
{ const c = car(), p = c.p;
  [['cgCar', 'bcHmi', ['ID7', 'ID8']], ['cgCar', 'clockZone', ['utc9', 'auto']], ['cgSound', 'musicUsbMore', ['on', 'off']], ['cgHud', 'bcStart', ['last', 'first']], ['cgHud', 'clusterLaneSides', ['on', 'off']], ['cgHud', 'clusterMusicNone', ['fill', 'cover', 'name']], ['cgNav', 'zoomMapRate', [15, 30]]].forEach(([g, k, vals]) => {
    vals.forEach((x, i) => { p.carGo(g, k); p.activate(); p.choose(i); assert.strictEqual(p.config()[k], x, k); while (p.open) p.back(); p.activate(); assert.strictEqual(p.choice, i, k + ': on what is set'); p.back(); }); }); }
// the cluster's rows only with its menu; the phone link: the page open for the pairing only while it is
{ const c = car({ clusterMenu: 'off' }); c.p.carGo('cgHud', 'hudHideWaze'); assert.deepStrictEqual(c.p.keys(), ['hudHideWaze', 'carAcc', 'bcStart', 'carRuns']);
  c.p.carGo('cgSound', 'carPhone'); c.p.activate(); assert(c.v.msgPageUntil > Date.now()); c.tap('phone-kinds'); assert.deepStrictEqual([c.p.open, c.p.sub, c.v.msgPageUntil], ['msg', 'hudLamps', 0]); c.tap('go-carPhone'); assert.deepStrictEqual([c.p.open, c.p.keys()[c.p.focus]], [null, 'carPhone']); }
// from where a setting was to its row; while a drive mode's screen is set up only said, so that the setup goes on
{ const c = car({ hudZoomMap: 'on', hudModeSetup: JSON.stringify({ sport: { out: 'redline' } }) }), p = c.p;
  [['hudLamps', 'hudHeadway', 'carGap'], ['hudLamps', 'hudMusic', 'musicUsbMore'], ['hudLamps', 'hudMsg', 'carPhone'], [null, 'hudZoomMap', 'carNavs']].forEach(([sub, row, to]) => { p.selectTab(sub ? 0 : 3); p.sub = sub; p.activate(p.keys().indexOf(row)); assert(c.marks().includes('both'), row); c.tap('go-' + to); assert.deepStrictEqual([p.tab, p.open, p.keys()[p.focus]], [0, null, to]); });
  M.open(p, 'hud', 'mode-sport'); c.tap('deco-detail'); ['headway', 'music', 'msg'].forEach((k) => { c.tap('feat-' + k); assert(!c.draw().some((t) => /^go-/.test(t.id)), k); assert(c.marks().includes('own'), k); assert(c.said.some((q) => q.s.includes(S.tr('in Car settings'))), k); p.back(); }); }
// (1.7.75) nothing written over a QR code: its page open, on QR log collection and on Phone link
{ const c = car({ navShare: 'on' }), p = c.p; c.live.navShare = { state: 'connected', listening: true, urls: [{ name: 'wifi', url: 'http://192.168.10.1:18889/' }], msg: { on: true, key: 'k'.repeat(43), digits: { code: '482913' } } };
  const fill = Canvas.prototype.fillRect; let qr = []; Canvas.prototype.fillRect = function (x, y, w, h, col) { if (/^#fff(fff)?$/i.test(col) && w > 120 && w === h) qr.push([x, y, w, h]); return fill.apply(this, arguments); };
  try { [['cgApp', 'qrLogs'], ['cgSound', 'carPhone']].forEach(([g, k]) => { p.carGo(g, k); p.activate(); qr = []; assert.deepStrictEqual(c.marks(), ['all'], k); assert.strictEqual(qr.length, 1, k + ': its QR');
    const [x, y, w, h] = qr[0]; c.said.forEach((q) => assert(q.x >= x + w || q.x + q.w <= x || q.y <= y || q.y - q.z >= y + h, k + ' over the QR: ' + q.s)); p.back(); }); } finally { Canvas.prototype.fillRect = fill; } }
// (1.7.75) HUD lamps: a way to the sounds and one to Evening mode, each to its own row
{ const c = car(), p = c.p; ['alertSounds', 'evening'].forEach((k) => { p.selectTab(0); p.sub = 'hudLamps'; c.tap('go-' + k); assert.strictEqual(p.keys()[p.focus], k); }); }
// (1.7.75) left by a tab from the stock ACC area: another feature's Position / size does not come back to it
{ const c = car(), p = c.p; p.carGo('cgHud', 'carAcc'); p.activate(); assert(p.accReturn); p.selectTab(1); assert(!p.accReturn); }
// (1.7.75) navigation colours: the mark under the colours, not over Arrow style; while a drive mode is set up its own; lyrics timing one for the car there too
{ const c = car({ hudMusic: 'on', hudModeSetup: JSON.stringify({ sport: { out: 'redline' } }) }), p = c.p, at = (k) => { c.draw(); return c.said.filter((q) => q.s === S.tr(CAR.MARKS[k][0])).map((q) => q.y); };
  p.selectTab(3); p.activate(p.keys().indexOf('navColor')); assert.deepStrictEqual(at('both'), [484]);
  M.open(p, 'hud', 'mode-sport'); c.tap('deco-detail'); c.tap('feat-navColor'); assert.deepStrictEqual(at('own'), [484]); p.open = 'lyricsMore'; assert.strictEqual(at('all').length, 1); }
// the HUD tab: each drive mode and BC page its own, 0-100 and ACC the common one and their own
{ const c = car(); c.p.selectTab(1); assert.deepStrictEqual(c.marks(), ['own', 'both', 'common', 'own', 'own', 'both'], 'what they mean first (1.7.81), then each row'); c.p.selectTab(2); assert.deepStrictEqual(c.marks(), ['own', 'own']); c.p.selectTab(0); assert.deepStrictEqual(c.marks().slice(-3), ['all', 'both', 'own'], 'what they mean'); }
console.log('PASS: Car settings: its rows, the way there, the marks');
