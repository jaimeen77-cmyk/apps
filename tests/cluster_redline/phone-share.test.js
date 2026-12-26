'use strict';
// 1.6.112 / phone app 1.19 (the user, from a mock-up: "share a HUD screen by code or QR"): the code and back for every design on
// both HUDs, what is never in it, broken and newer codes, the other HUD size, and the car's way back after the screen was left.
// Usage: node phone-share.test.js <built stage>
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const { Engine } = require('../../native/hud-message/web/engine'), S = require('../../native/hud-message/web/share'), R = (f) => require(path.join(root, f));
const PS = R('phone-screens'), P = R('policy'), D = R('display-config'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), spec = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/app.json'), 'utf8')), schema = spec.settings;
const raw = (o) => S.LINK + zlib.deflateSync(Buffer.from(JSON.stringify(o))).toString('base64url'), open = (t) => JSON.parse(zlib.inflateSync(Buffer.from(t.slice(S.LINK.length), 'base64url')).toString());
// a code holds what differs from the defaults: one that changes later would change every code already posted
const FILE = path.join(__dirname, 'fixtures/share-hr1-defaults.json'), held = JSON.parse(fs.readFileSync(FILE, 'utf8'));
S.KEYS.forEach((k) => { assert(k in held, k + ': new in a shared screen, add its default to ' + path.basename(FILE)); assert.deepStrictEqual(S.base(k), held[k], k + ': its default changed; put the old one into WAS (native/hud-message/web/share.js)'); });
let longest = 0; const now = Date.now(), RealDate = Date; global.Date = class extends RealDate { constructor(...x) { super(...(x.length ? x : [now])); } static now() { return now; } };   // the clocks of two pictures the same
[false, true].forEach((small) => new Engine(null, small).designs().forEach((d, n) => {
    const e = new Engine(null, small); e.setDesign(d.id); e.features().forEach((f, i) => { if (f.on !== ((i + n) % 2 === 0)) e.toggle(f.id, !f.on); }); e.chips().filter((c) => c.on).forEach((c, i) => { e.select(c.id); const m = e.dragStart(); if (m) { e.drag(m, (i * 7) % 40 - 20, (i * 11) % 30 - 15); e.settle(); } });
    const v = e.values(), code = S.encode(v, small), g = S.decode('받아 가세요 ' + code + ' 끝'); assert(!g.error, d.name); assert.strictEqual(g.small, small); assert.strictEqual(g.left, 0, d.name); longest = Math.max(longest, code.length);
    Object.keys(v).filter((k) => S.KEYS.includes(k)).forEach((k) => assert.deepStrictEqual(g.values[k], v[k], d.name + ' ' + k)); assert.deepStrictEqual(Object.keys(g.values).filter((k) => !(k in v)), []);
    assert(Buffer.from(new Engine(g.values, small).draw().face.d).equals(Buffer.from(new Engine(v, small).draw().face.d)), d.name + ': the same picture'); assert(S.qr(code), d.name + ' in one QR');
    const o = S.forHud(g, !small); assert.strictEqual(o.same, false); assert.strictEqual(o.values.hudDesign, v.hudDesign); assert(!Object.keys(o.values).some((k) => /^link|^navLog$|^hudRlLayouts$/.test(k))); assert(Engine.check(o.values)); assert.strictEqual(o.values.hudHeadway, v.hudHeadway);
    const x = new Engine(o.values, !small), V = x.draw().view; x.features().filter((f) => f.on).forEach((f) => x.rects(f).forEach((r) => assert(r.x + r.w / 2 > V.x && r.x + r.w / 2 < V.x + V.w && r.y + r.h / 2 > V.y && r.y + r.h / 2 < V.y + V.h, d.name + ', ' + f.name + ' in view on the other HUD')));
})); D.setSmallHud(false); global.Date = RealDate;
// the squares: never under 6 of 1080 pixels for a usual screen, and never wider than the picture
[21, 77, 121, 137, 177].forEach((n) => { const p = S.plan(n), side = (n + 8) * p.m; assert(p.x >= 0 && p.x + side <= p.W && p.y + side <= p.H, n + ' fits'); assert(p.m >= (n <= 157 ? 6 : 5), n + ': ' + p.m); });
// never in it
{ const e = new Engine(null, false), v = Object.assign(e.values(), { linkTel: 'off', navLog: 'on', hudRlLayouts: '{"rl-gg":{"hudRpmGaugeOffsetX":9}}', name: '비밀 이름', favorite1: 'x' }), d = open(S.encode(v, false)); assert.deepStrictEqual(Object.keys(d).sort(), ['a', 'd', 's']); assert(!Object.keys(d.d).some((k) => !S.KEYS.includes(k)));
  const texts = S.KEYS.filter((k) => typeof Engine.defaultOf(k) === 'string'), evil = {}; texts.forEach((k) => { evil[k] = '010-1234-5678'; }); const c = S.encode(Object.assign({}, v, evil, { hudDesign: 'rl-gg' }), false); assert(!/010-1234/.test(JSON.stringify(open(c))), 'no free text in any setting'); }
// broken, foreign, newer
assert.strictEqual(S.decode('').error, 'none'); assert.strictEqual(S.decode('https://cafe.naver.com/x').error, 'none'); assert.strictEqual(S.decode(S.LINK + 'abc').error, 'broken'); { const c = S.encode(new Engine(null, false).values(), false); assert.strictEqual(S.decode(c.slice(0, -20)).error, 'broken', 'cut off'); }
assert.strictEqual(S.decode(S.LINK + 'A'.repeat(7000)).error, 'broken'); [null, 1, [], { d: 1 }, { d: [] }].forEach((o) => assert.strictEqual(S.decode(raw(o)).error, 'broken')); assert.strictEqual(S.decode(raw({ a: '9', s: 0, d: { hudDesign: 'rl-tomorrow' } })).error, 'design');
{ const g = S.decode(raw({ a: '9.9.9', s: 0, d: { hudDesign: 'rl-calm', hudTomorrow: 'on', hudOffsetX: 1e9, engineProfile: 'm', linkTel: 'off', __proto__x: 1 } })); assert.strictEqual(g.values.hudDesign, 'rl-calm'); assert.strictEqual(g.left, 4, String(g.left)); assert(!('engineProfile' in g.values) && !('linkTel' in g.values) && !('hudTomorrow' in g.values)); assert.strictEqual(g.values.hudOffsetX, S.base('hudOffsetX')); }
// the car: taken over whole, the screen left, back to before by the button there (pressed twice), also after a restart
const dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; }, KEYS = PS.keys(schema, P.DEFAULTS), CH = PS.choicesOf(schema), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'share-'));
const shared = (f) => { const e = new Engine(null, false); f(e); return S.decode(S.encode(e.values(), false)).values; }, A = shared((e) => { e.setDesign('calm'); e.toggle('f:Weather', false); }), B = shared((e) => e.setDesign('needle'));
const page = (v, dataDir) => { const p = new SettingsPage({ schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => { Object.assign(v, o); }, onChange() {} }, () => {}, '1'), live = { smallHud: false, phoneScreens: { on: true, list: PS.checkList([{ id: 'a', name: '받은 화면', small: false, savedAt: 1, values: A }, { id: 'b', name: 'B', small: false, savedAt: 1, values: B }], KEYS, dof, CH) } }; p.dataDir = dataDir;
    const draw = () => { const cv = new Canvas(1600, 520); p.draw(cv, '', live); cv.targets.forEach((a, i) => cv.targets.slice(i + 1).forEach((b) => assert(!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h), a.id + ' on ' + b.id))); return cv.targets; }, has = (id) => draw().some((t) => t.id === id), tap = (id) => { const t = draw().find((x) => x.id === id); assert(t, 'no ' + id); (t.act || t.run)(); };
    p.selectTab(0); p.focus = p.keys().indexOf('hudPlace'); p.activate(); return { p, v, live, has, tap }; };
const start = (o) => { const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); return Object.assign(v, { hudDesign: 'rl-gg', hudHeadway: 'off', hudHeadwayOffsetX: 5, linkTel: 'off', engineProfile: 'diesel', hudWeather: 'always', hudRlLayouts: '{"rl-calm":{"hudRlClockOffsetX":7}}' }, o); }, look = (v) => KEYS.filter((k) => !/^link|^navLog/.test(k)).map((k) => [k, v[k] !== undefined ? v[k] : k === 'hudRlLayouts' ? '{}' : dof(k)]);
[dir, null].forEach((where) => {
    const v = start(), was = look(v); let o = page(v, where); assert(!o.has('place-before')); o.tap('place-phone'); o.tap('phone-0'); assert.deepStrictEqual([v.hudDesign, v.hudWeather, v.linkTel], ['rl-calm', 'off', 'off'], 'the calls stay as set here'); o.tap('back'); v.engineProfile = 'm'; assert(o.has('place-before'));
    if (where) o = page(v, where); assert(o.has('place-before'), 'after a restart'); o.live.phoneScreens = { on: false, list: [] }; o.tap('place-before'); assert.strictEqual(v.hudDesign, 'rl-calm', 'once: nothing yet'); o.tap('place-before'); assert.deepStrictEqual(look(v), was); assert.strictEqual(v.engineProfile, 'm', 'what is not the screen stays'); assert(!o.has('place-before'));
});
{   // two after another, untouched between: back to the driver's own; changed between: back to that
    let v = start(), was = look(v), o = page(v, dir); o.tap('place-phone'); o.tap('phone-0'); o.tap('back'); o.tap('place-phone'); o.tap('phone-1'); o.tap('back'); assert.strictEqual(v.hudDesign, 'rl-needle'); o.tap('place-before'); o.tap('place-before'); assert.deepStrictEqual(look(v), was);
    o.tap('place-phone'); o.tap('phone-0'); o.tap('back'); v.hudOffsetY = 33; o.tap('place-phone'); o.tap('phone-1'); o.tap('back'); o.tap('place-before'); o.tap('place-before'); assert.deepStrictEqual([v.hudDesign, v.hudOffsetY], ['rl-calm', 33]);
    // Undo on the screen itself: what an earlier visit kept is there again; without one, none
    v = start(); o = page(v, dir); assert(!o.has('place-before')); o.tap('place-phone'); o.tap('phone-0'); o.tap('phone-undo'); o.tap('back'); assert(!o.has('place-before')); o.tap('place-phone'); o.tap('phone-0'); o.tap('back'); o.tap('place-phone'); o.tap('phone-1'); o.tap('phone-undo'); o.tap('back'); assert.strictEqual(v.hudDesign, 'rl-calm'); o.tap('place-before'); o.tap('place-before'); assert.strictEqual(v.hudDesign, 'rl-gg');
    // another driver's settings: their own, not this one's
    o.tap('place-phone'); o.tap('phone-0'); o.tap('back'); v.driverProfiles = 'on'; o.p.driverStatus = () => ({ state: 'ready', driver: 2 }); assert(!o.has('place-before')); v.driverProfiles = 'off'; assert(o.has('place-before')); o.tap('place-before'); o.tap('place-before');
    // a BC page is shown: the common screen goes back, a BC page or a drive mode taken over leaves no button here
    v = start(); o = page(v, dir); o.p.phoneOpen({ kind: 'mode', group: 'sport' }); o.p.phoneTake('a'); o.p.phoneClose(); o.p.open = 'place'; o.p.placeDisplay = 'hud'; assert(!o.has('place-before'));
}
// a file that is no such thing is as none
fs.writeFileSync(path.join(dir, 'screen-undo.json'), '{"was":1'); assert(!page(start(), dir).has('place-before')); fs.rmSync(dir, { recursive: true });
console.log('PASS: a screen shared by code: every design on both HUDs (longest ' + longest + ' characters), nothing personal, newer and broken codes, back to before in the car');
