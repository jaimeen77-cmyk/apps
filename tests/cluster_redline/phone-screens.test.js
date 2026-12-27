'use strict';
// 1.6.98 / helper 0.15.15 / phone app 1.13 (the user: "up to six screens on the phone, a button in the car takes one over, in
// Favorites, in BC mode and for each drive mode too, only while the app and the car are connected"): the helper's page, the
// background app's side, what is taken over where, the other HUD size, Undo.
// Usage: node phone-screens.test.js <built stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), http = require('http'), os = require('os'), path = require('path');
const stage = path.resolve(process.argv[2]), root = path.join(stage, 'source/javascript'), R = (f) => require(path.join(root, f));
const M = require('../../native/redline-lead/messages'), H = require('../../native/redline-lead/screens');
const PS = R('phone-screens'), D = R('display-config'), P = R('policy'), BC = R('bc-follow'), { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), { LeadHelper } = R('lead-helper');
const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apps/cluster_redline/app.json'), 'utf8')), schema = spec.settings;
const dof = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; }, KEYS = PS.keys(schema, P.DEFAULTS), CH = PS.choicesOf(schema);
const screen = (id, o, small) => ({ id, name: '화면 ' + id, small: !!small, savedAt: 1798174800000, values: Object.assign(PS.valuesOf(KEYS, () => undefined, dof), o) });
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
(async () => {
    // what a saved screen holds: the look, the places and what is on; nothing of the car, the phone link or the modes
    ['hudDesign', 'hudAuxConfig', 'hudAlertStyle', 'hudOffsetX', 'hudRlLayouts', 'hudHeadway', 'hudHeadwayOffsetX', 'hudWeather', 'hudTurnSignals', 'hudLaneLines', 'hudCarAlerts', 'navColor', 'musicLook', 'linkTel', 'hudMsgOffsetX', 'hudTpmsLow', 'hudTpmsUnit', 'hudIceTemp', 'hudWarmRpm', 'hudLaneSensitivity', 'arrangeWas'].forEach((k) => assert(KEYS.includes(k), k));
    ['hudModeSetup', 'bcHudPages', 'hudMsg', 'hudHeadwayCorrection', 'hudHeadwayGapUnit', 'engineProfile', 'hudAnimation', 'driveLock', 'linkWeather', 'favorite1', 'clusterDesign', 'navShare', 'hudCarCams', 'layoutPreview'].forEach((k) => assert(!KEYS.includes(k), k));
    // every feature of HUD arrangement is switched with settings a saved screen holds; where the car's own ACC shows fits the car, so its place stays
    { const AB = R('arrange-boxes'), cfg = P.settings({}); AB.FEATURE_PARTS.forEach((p) => [true, false].forEach((on) => { const r = AB.switched(on ? Object.assign({}, cfg, { hudMsg: 'on' }) : cfg, p, on, {}); if (r) Object.keys(r.values).forEach((k) => assert(KEYS.includes(k) || k === 'hudMsg' || /^hud(Acc|Msg)Hidden$/.test(k), p.key + ' ' + k)); })); }
    // a list from outside is checked: unknown keys, kinds, choices and numbers out of range left out
    {
        const odd = screen('a', { hudDesign: 'rl-calm', engineProfile: 'm', hudOffsetX: 'x', hudWeather: 'evil', hudHeadwayScale: 99999, hudOffsetY: 1e9, hudRlLayouts: JSON.stringify({ 'rl-calm': { hudRlClockOffsetX: 5, engineProfile: 'm', hudRlClockHidden: 'x' }, '../x': {} }) }), l = PS.checkList([odd, null, { id: 'b' }, { id: 'c', values: { hudOffsetX: 1 } }], KEYS, dof, CH);
        assert.strictEqual(l.length, 1); const v = l[0].values; assert.strictEqual(v.hudDesign, 'rl-calm'); ['engineProfile', 'hudOffsetX', 'hudHeadwayScale', 'hudOffsetY'].forEach((k) => assert(!(k in v), k)); assert.notStrictEqual(v.hudWeather, 'evil'); assert.deepStrictEqual(JSON.parse(v.hudRlLayouts), { 'rl-calm': { hudRlClockOffsetX: 5 } });
        assert.strictEqual(PS.checkList(Array.from({ length: 9 }, (_, i) => screen(String(i), {})), KEYS, dof, CH).length, 8, '(1.7.25, the user) eight');
        assert.deepStrictEqual(PS.checkValues(l[0].values, KEYS, dof, CH), l[0].values, 'checked again: the same');
    }
    // the helper: sealed, the list only when asked for, the car's screen at once when it changed, held otherwise, connected or not
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-')), got = [], m = new M.Messages((x) => got.push(x)); m.sync(true, tmp, false, true);
    const srv = http.createServer((q, r) => m.serve(q, r, q.url.slice(1))); await new Promise((ok) => srv.listen(0, '127.0.0.1', ok)); let n = 0; const key0 = m.key;
    const unseal = (t) => { const b = Buffer.from(t, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', key0, b.slice(0, 12)); d.setAuthTag(b.slice(-16)); return JSON.parse(Buffer.concat([d.update(b.slice(12, -16)), d.final()])); };
    const ask = (o, to, key) => { const id = 'q' + ++n, q = http.request({ port: srv.address().port, path: '/msg/' + (to || 'screens'), method: 'POST', agent: false }); const p = new Promise((ok, no) => { q.on('error', no); q.on('response', (r) => { let s = ''; r.on('data', (d) => { s += d; }); r.on('end', () => { const v = JSON.parse(s), a = v.r ? unseal(v.r) : null; if (a) assert.strictEqual(a.for, o.id || id); ok({ code: r.statusCode, a, v }); }); }); }); q.end(M.seal(key || m.key, Object.assign({ id, screens: true, phone: 'p1', v: 'v1', now: '' }, o))); p.q = q; p.id = id; return p; };
    const list = [screen('a', { hudDesign: 'rl-calm' }), screen('b', { hudDesign: 'rl-needle' })];
    assert.deepStrictEqual(m.status().screens, { on: false, v: null, now: null });
    let r = await ask({}); assert.deepStrictEqual([r.code, r.a.need], [200, true]); assert.strictEqual(m.status().screens.on, false, 'no list yet'); assert.strictEqual(got.length, 0);
    r = await ask({ list }); assert.strictEqual(r.code, 200); assert.strictEqual(m.status().screens.on, true); assert.strictEqual(got.length, 1); assert.strictEqual(got[0].t, 'screens'); assert.strictEqual(got[0].v, 'v1'); assert.deepStrictEqual(got[0].list[0].values, list[0].values);
    assert.strictEqual((await ask({ id: r.a.for })).code, 403, 'a request sent again'); assert.strictEqual((await ask({}, 'screens', crypto.randomBytes(32))).code, 403); assert.strictEqual((await ask({}, 'send')).code, 403, 'no message'); assert.strictEqual((await ask({ screens: false, link: true })).code, 403);
    { const h = ask({}); await sleep(60); assert(m.screens.waiting, 'held'); assert.strictEqual((await ask({ phone: 'p2' })).a.other, true, 'another phone'); assert(m.screens.waiting);
      m.screens.screenNow({ v: 'n1', small: true, app: '1.6.98', values: { hudDesign: 'rl-gg' } }); r = await h; assert.deepStrictEqual(r.a.now, { v: 'n1', small: true, app: '1.6.98', values: { hudDesign: 'rl-gg' }, diesel: false }); }
    { const h = ask({ now: 'n1' }); await sleep(40); assert(m.screens.waiting, 'the phone has it'); h.catch(() => {}); h.q.destroy(); await sleep(40); assert(!m.screens.waiting); assert.strictEqual(m.status().screens.on, true, 'a moment'); m.screens.lastAt = Date.now() - H.GAP_MS - 1; assert.strictEqual(m.status().screens.on, false, 'gone'); assert(m.screens.list); m.screens.lastAt = Date.now() - H.FORGET_MS - 1; assert.strictEqual(m.status().screens.v, null, 'forgotten'); }
    r = await ask({ phone: 'p2', now: 'n1', list: [] }); assert.strictEqual(m.status().screens.on, true, 'the other phone now, with nothing saved'); assert.strictEqual(got[1].list.length, 0);
    r = await ask({ phone: 'p2', v: 'v2', now: 'n1' }); assert.strictEqual(r.a.need, true);
    assert(!/rl-calm|화면/.test(fs.readFileSync(path.join(tmp, M.LOG), 'utf8')), 'no names in the log'); { const h = ask({ phone: 'p2', now: 'n1' }); await sleep(40); m.sync(false); r = await h; assert.deepStrictEqual(Object.keys(r.a), ['for']); } assert.strictEqual((await ask({}, 'screens', crypto.randomBytes(32)).catch(() => ({ code: 0 }))).code, 403); srv.close();
    assert.strictEqual(H.listOf([{ id: 'a', values: { 'a-b': 1, a: {}, b: [1], c: 'x', d: null } }])[0].values.c, 'x'); assert.deepStrictEqual(Object.keys(H.listOf([{ id: 'a', values: { 'a-b': 1, a: {}, b: [1], c: 'x', d: null } }])[0].values), ['c']); assert.strictEqual(H.listOf({}), null);
    // (1.7.25, the user) eight of them: through the helper whole, and all on the car's list with their texts inside
    { const nine = Array.from({ length: 9 }, (_, i) => screen(String(i), { hudDesign: 'rl-calm' })); assert.strictEqual(H.listOf(nine).length, 8); assert.strictEqual(H.MOST, PS.MOST); assert(fs.readFileSync(path.join(__dirname, '../../native/hud-message/src/kr/hudredline/message/Screens.java'), 'utf8').includes('MOST = ' + PS.MOST + ';')); assert(JSON.stringify(nine.slice(0, 8)).length * 1.4 < 400 * 1024, 'the phone may send them'); }
    // the helper's line reaches the app
    { const { EventEmitter } = require('events'), s = new EventEmitter(), ev = []; s.write = () => {}; s.destroy = () => {}; const h = new LeadHelper(null, () => 0, () => s); h.onEvent = (x) => ev.push(x.t); h.sync(true, 0); s.emit('connect'); s.emit('data', JSON.stringify({ t: 'screens', v: 'v', list }) + '\n'); assert.deepStrictEqual(ev, ['screens']); }
    // the background app: asks for a list it has not, says the car's screen once and again when it changes, the HUD's size only when sure
    {
        const sent = [], ps = new PS.PhoneScreens((o) => sent.push(o), KEYS, dof, CH, '1'), cfg = P.settings({ hudDesign: 'rl-calm' }), st = { on: true, v: 'v1', now: null }; ps.tick(0, st, 0, cfg, false, true); assert.deepStrictEqual(sent, [{ t: 'screensGet' }]); assert.strictEqual(ps.status().on, false);
        ps.event({ v: 'v1', list }); ps.tick(500, st, 0, cfg, false, true); assert.strictEqual(ps.status().on, true); assert.strictEqual(ps.status().list.length, 2); assert.strictEqual(sent.length, 1, 'the size not sure yet');
        ps.tick(PS.SETTLE_MS, st, 0, cfg, false, true, () => '{"rl-gg":{}}'); assert.strictEqual(sent[1].t, 'screenNow'); assert.strictEqual(sent[1].small, false); assert.strictEqual(sent[1].values.hudDesign, 'rl-calm'); assert.strictEqual(sent[1].values.hudRlLayouts, '{"rl-gg":{}}'); st.now = sent[1].v; ps.tick(PS.SETTLE_MS + 5000, st, 0, cfg, false, true); assert.strictEqual(sent.length, 2, 'once');
        const other = P.settings({ hudDesign: 'rl-gg' }); ps.tick(PS.SETTLE_MS + 9000, st, 0, other, false, true); assert.strictEqual(sent.length, 3); assert.notStrictEqual(sent[2].v, sent[1].v); ps.tick(40000, st, 5000, other, false, true); assert.deepStrictEqual(ps.status(), { on: false, list: [] }, 'the helper silent'); ps.tick(41000, Object.assign({}, st, { on: false }), 0, other, false, true); assert.strictEqual(ps.status().on, false);
        const s2 = []; const q = new PS.PhoneScreens((o) => s2.push(o), KEYS, dof, CH, '1'); q.event({ v: 'v1', list }); q.tick(0, { on: true, v: 'v1', now: null }, 0, cfg, true, true); assert.strictEqual(s2[0].small, true, 'the small HUD is sure at once');
        const old = []; const o = new PS.PhoneScreens((x) => old.push(x), KEYS, dof, CH, '1'); o.tick(0, null, Infinity, cfg, false, false); assert.strictEqual(old.length, 0, 'an older helper');
    }
    // the settings screen
    const menu = require('./screens-menu');
    const page = (vals, small) => {
        const v = {}; schema.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, vals); const settings = { schema, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => { Object.assign(v, o); }, onChange() {} }, p = new SettingsPage(settings, () => {}, spec.version), live = { smallHud: !!small, phoneScreens: { on: true, list: PS.checkList(L, KEYS, dof, CH) } };
        const draw = () => { const cv = new Canvas(1600, 520); p.draw(cv, '', live); (cv.targets || []).forEach((t) => assert(t.x >= 0 && t.y >= 0 && t.x + t.w <= 1600 && t.y + t.h <= 520, t.id)); return cv.targets; }, tap = (id) => { const t = draw().find((x) => x.id === id); assert(t, 'no ' + id); (t.act || t.run)(); };
        return { v, p, live, draw, tap };
    };
    const L = [screen('a', { hudDesign: 'rl-calm', hudAuxConfig: '{"mode":"values","items":["oil"]}', hudOffsetX: 30, hudRpmGaugeOffsetX: 22, hudHeadway: 'simple', hudHeadwayOffsetX: -44, hudWeather: 'always', hudRlLayouts: '{"rl-gg":{"hudRpmGaugeOffsetX":9}}' }), screen('b', { hudDesign: 'rl-needle', hudOffsetX: 77, hudHeadwayScale: 150, hudTurnSignals: 'on' }, true)];
    // whole, with Undo; in BC mode the common screen kept aside becomes it too
    {
        const o = page({ hudDesign: 'rl-gg', hudHeadway: 'off', hudHeadwayOffsetX: 5, engineProfile: 'diesel' }), before = JSON.stringify(o.v); o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.tap('place-phone'); assert.strictEqual(o.p.open, 'phoneGet'); o.tap('phone-0');
        assert.deepStrictEqual([o.v.hudDesign, o.v.hudOffsetX, o.v.hudRpmGaugeOffsetX, o.v.hudHeadway, o.v.hudHeadwayOffsetX, o.v.hudWeather, o.v.engineProfile], ['rl-calm', 30, 22, 'simple', -44, 'always', 'diesel']); assert(/^hud:Screen@\d+~on$/.test(o.v.layoutPreview)); assert.strictEqual(o.v.hudRlLayouts, L[0].values.hudRlLayouts);
        o.tap('phone-1'); assert.strictEqual(o.v.hudDesign, 'rl-needle'); assert.strictEqual(o.v.hudTurnSignals, 'on'); assert.notStrictEqual(o.v.hudOffsetX, 77, 'the small HUD\'s place left out'); assert.notStrictEqual(o.v.hudHeadwayScale, 150);
        o.tap('phone-undo'); o.v.layoutPreview = ''; Object.keys(JSON.parse(before)).forEach((k) => assert.strictEqual(JSON.stringify(o.v[k]), JSON.stringify(JSON.parse(before)[k]), k)); o.tap('back'); assert.strictEqual(o.p.open, 'place'); assert.strictEqual(o.p.placeDisplay, 'hud'); assert.strictEqual(o.v.layoutPreview, '');
    }
    { const o = page({}); o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.tap('place-phone'); o.tap('phone-0'); o.p.leave(); assert.strictEqual(o.v.layoutPreview, '', 'left: the try-out ends'); assert.strictEqual(o.v.hudDesign, 'rl-calm'); assert.notStrictEqual(o.p.open, 'phoneGet'); }
    // the small HUD: its own screen with its places
    { const o = page({}); o.live.phoneScreens.list = PS.checkList(Array.from({ length: 8 }, (_, i) => screen(String(i), { hudDesign: i === 7 ? 'rl-needle' : 'rl-calm' }, i === 6)), KEYS, dof, CH); o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.tap('place-phone');
      const t = o.draw(), b = t.filter((x) => /^phone-\d$/.test(x.id)); assert.strictEqual(b.length, 8, 'eight'); t.forEach((x, i) => t.slice(i + 1).forEach((y) => assert(x.x + x.w <= y.x || y.x + y.w <= x.x || x.y + x.h <= y.y || y.y + y.h <= x.y, x.id + ' on ' + y.id))); o.tap('phone-7'); assert.strictEqual(o.v.hudDesign, 'rl-needle', 'the eighth taken'); }
    { const o = page({}, true); o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.tap('place-phone'); o.tap('phone-1'); assert.deepStrictEqual([o.v.hudOffsetX, o.v.hudHeadwayScale], [77, 150]); o.tap('phone-0'); assert.strictEqual(o.v.hudDesign, 'rl-calm'); assert.notStrictEqual(o.v.hudOffsetX, 30); D.setSmallHud(false); }
    // not connected: a press only says how, and one that goes away meanwhile changes nothing
    { const o = page({}), shown = () => JSON.stringify(Object.assign({}, o.v, { screenPageUntil: 0 })), was = shown(); o.live.phoneScreens = { on: false, list: [] }; o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.tap('place-phone'); assert.strictEqual(o.p.open, 'phoneGet'); assert(!o.draw().some((t) => /^phone-\d/.test(t.id))); assert.strictEqual(o.p.phoneTake('a'), false); assert.strictEqual(shown(), was); o.tap('back'); assert.strictEqual(o.p.open, 'place'); }
    // (1.7.20, the user) no button on a favourite's row: a screen taken over is registered there, and the slot loads it again
    {
        const o = page({ hudDesign: 'rl-gg', engineProfile: 'diesel' }); o.p.selectTab(4); assert.deepStrictEqual(o.draw().filter((t) => /^fav-/.test(t.id)).length, 5 * 3 + 3); assert(!o.draw().some((t) => t.id === 'fav-18'));
        o.p.selectTab(0); o.p.focus = o.p.keys().indexOf('hudPlace'); o.p.activate(); o.tap('place-phone'); o.tap('phone-0'); o.tap('back'); o.p.selectTab(4); o.tap('fav-3');
        const f = o.p.favValues(o.p.favorite(2)); assert.deepStrictEqual([f.hudDesign, f.hudHeadwayOffsetX, f.engineProfile], ['rl-calm', -44, 'diesel']);
        o.v.hudDesign = 'rl-gg'; o.v.hudHeadway = 'off'; o.tap('fav-4'); assert.strictEqual(o.v.hudDesign, 'rl-calm', 'Load still loads'); assert.strictEqual(o.v.hudHeadway, 'simple'); o.tap('fav-5'); assert.strictEqual(o.p.open, 'favView');
        o.p.open = null; o.p.selectTab(4); o.p.focus = 15; o.p.activate(); assert.strictEqual(o.p.open, 'setupOut', 'the roller: the bottom row follows the fifteen buttons');
    }
    // a BC page: the layout, its readouts and places; its features kept apart (1.6.99, bc-features.test.js), the common ones as they are
    {
        const o = page({ hudDesign: 'rl-gg', bcHmi: 'ID7', hudWeather: 'off', hudModeSetup: JSON.stringify({ comfort: { out: 'bc' } }) }), shown = []; o.p.bcFollow = { show: (d) => shown.push(d), current: () => 'trip', nowOn: () => true, status: () => ({ presses: 0 }) }; menu.open(o.p, 'hud', 'page-trip'); o.tap('deco-phone'); assert(/트립|Trip/.test(o.p.phoneTarget())); o.tap('phone-0');
        const s = JSON.parse(o.v.bcHudPages).ID7.trip; assert.deepStrictEqual([s.kind, s.design, s.aux, s.layout.hudOffsetX, s.layout.hudRpmGaugeOffsetX], ['redline', 'rl-calm', L[0].values.hudAuxConfig, 30, 22]); assert(!Object.keys(s.layout).some((k) => /Headway|Weather|Turn|RlLayouts/.test(k))); assert.strictEqual(o.v.hudWeather, 'off'); assert.deepStrictEqual(shown, ['hud']);
        assert.strictEqual(BC.pagesOf(o.v.bcHudPages, 'ID7', 'hud').trip.design, 'rl-calm'); o.tap('phone-1'); assert(!('hudOffsetX' in JSON.parse(o.v.bcHudPages).ID7.trip.layout)); o.tap('phone-undo'); assert.strictEqual(o.v.bcHudPages || '', ''); o.tap('back'); assert.strictEqual(o.p.open, 'deco');
        o.v.clusterMenu = 'on'; menu.open(o.p, 'cluster', 'page-trip'); assert(!o.draw().some((t) => /phone/.test(t.id)), 'the HUD only');
    }
    // each drive mode the app knows: its own screen
    ['sport', 'comfort', 'eco', 'other'].forEach((g) => {
        const o = page({ hudDesign: 'rl-gg', hudWeather: 'off' }), was = D.modeSetup(o.p.config(), 'hud'); menu.open(o.p, 'hud', 'mode-' + g); o.tap('deco-phone'); o.tap('phone-0'); const all = D.modeSetup(P.settings(o.v), 'hud'); assert.deepStrictEqual([all[g].out, all[g].screen.design, all[g].screen.layout.hudOffsetX], ['redline', 'rl-calm', 30]); D.MODE_GROUPS.filter((x) => x !== g).forEach((x) => assert.strictEqual(all[x].out, was[x].out));
        assert.deepStrictEqual([o.v.hudDesign, o.v.hudWeather], ['rl-gg', 'off']); const c = P.screenSettings(P.settings(o.v), 'hud', { sport: 'SPORT', comfort: 'COMFORT', eco: 'ECO_PRO', other: 'ADAPTIVE' }[g]); assert.strictEqual(c.hudDesign, 'rl-calm'); o.tap('phone-undo'); assert.strictEqual(o.v.hudModeSetup || '', ''); o.tap('back'); assert.strictEqual(o.p.open, 'deco');
    });
    console.log('PASS: the HUD screens kept on the phone: the helper, the background app, whole, registered as a favourite, BC pages, drive modes, sizes, Undo'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
