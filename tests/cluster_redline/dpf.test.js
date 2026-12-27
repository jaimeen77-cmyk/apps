'use strict';
// 1.7.16 (a diesel driver of the cafe): the particulate filter read from the engine unit: a diesel car recognised by itself, the
// alert while it is regenerated and 10 s when it is done, two readouts, only on a diesel car, which the phone app is told.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
if (!process.argv[2]) { console.error('needs the built package dir'); process.exit(1); }
const repo = path.join(__dirname, '../..'), dir = path.join(path.resolve(process.argv[2]), 'source/javascript'), R = (n) => require(dir + '/' + n);
const P = R('dpf'), D = R('display-config'), G = R('danger-hud'), { settings } = R('policy'), { demand } = R('data-demand'), PS = R('phone-screens');
const flush = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); }, by = (k) => P.ITEMS.find((x) => x.key === k);
const bytes = (d, v) => { let n = Math.round((v - d.offset) / d.factor); const b = []; for (let i = 0; i < d.len; i++) { b.unshift(n % 256); n = Math.floor(n / 256); } return [0x62, d.did >> 8, d.did & 0xFF].concat(b); };
(async () => {
    // the replies
    assert.deepStrictEqual(P.parse([0x62, 0x44, 0xBE, 0x03, 0x00], by('soot')).toFixed(2), '11.72'); assert.strictEqual(Math.round(P.parse(bytes(by('km'), 312.4), by('km')) * 10), 3124);
    assert(Math.abs(P.parse(bytes(by('heat'), 600), by('heat')) - 600) < 0.1); assert(Math.abs(P.parse(bytes(by('pressure'), 6.8), by('pressure')) - 6.8) < 0.1);
    assert.strictEqual(P.parse([0x7F, 0x22, 0x31], by('soot')), 'absent'); [[0x7F, 0x22, 0x78], null, [], [0x62, 0x44, 0xBE, 1], [0x62, 0x44, 0xBD, 1, 1], [0x62, 0x44, 0xBE, 0xFF, 0xFF]].forEach((u) => assert.strictEqual(P.parse(u, by('soot')), null));
    assert.strictEqual(P.indexOf([0x62, 0xF1, 0x50, 0x0F, 0x26, 0x7C]), '0F267C'); assert.strictEqual(P.indexOf([0x7F, 0x22, 0x31]), null);

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dpf-'));
    const car = (index, v, d) => { const log = { reads: [], links: 0, cancelled: 0, ecus: new Set() }, h = new P.Dpf(null, null, d, () => { log.links++; return { ready: false, init() { this.ready = true; return Promise.resolve(); }, wake() {}, cancel() { log.cancelled++; }, read: (ecu, did) => { log.ecus.add(ecu); log.reads.push(did); if (did === P.SGBD) return Promise.resolve(index ? [0x62, 0xF1, 0x50].concat(Array.from(Buffer.from(index, 'hex'))) : null); const it = P.ITEMS.find((x) => x.did === did), x = v[it.key]; return Promise.resolve(x === undefined ? [0x7F, 0x22, 0x31] : x === null ? null : bytes(it, x)); } }; }); return { h, log }; };
    const run = async (h, from, to, awake, running, wanted, each) => { for (let t = from; t <= to; t += 500) { h.tick(t, awake, running, typeof wanted === 'function' ? wanted() : wanted); await flush(); if (each) each(t); } };
    { // a petrol car: asked once, never again
        const { h, log } = car('0F26E8', {}, tmp); await run(h, 0, 5000, false, false, false); assert.strictEqual(log.links, 0, 'the car asleep: nothing sent');
        await run(h, 5500, 200000, true, true, false); assert(!h.known && !h.asking()); assert.deepStrictEqual(log.reads, [P.SGBD]); assert.strictEqual(log.cancelled, 1, 'the link closed again');
        const again = car('0F26E8', {}, tmp); await run(again.h, 0, 200000, true, true, false); assert.strictEqual(again.log.links, 0, 'known at the next start'); fs.unlinkSync(path.join(tmp, P.FILE)); }
    { // no answer: given up, again after the car has been off
        const { h, log } = car(null, {}); await run(h, 0, 300000, true, true, false); assert(!h.known && !h.asking()); assert.strictEqual(log.reads.length, P.TRIES); await run(h, 300500, 700000, false, false, false); assert(h.asking()); }
    { const h = new P.Dpf(null, null, null, () => { throw new Error('none'); }); await run(h, 0, 400000, true, true, true); assert(!h.known); assert.strictEqual(h.read('soot', 400000), null); }
    { // a diesel: a whole regeneration
        const v = { mode: 1, soot: 23.6, km: 486, heat: 320, ash: 31.2, pressure: 6.8 }, { h, log } = car('0F267C', v, tmp), c = settings({ hudDpf: 'on' }), a = new P.DpfAlert(), said = [];
        const each = (t) => { const x = a.tick(c, h.state(t), t), k = x ? (x.done ? 'done' : 'run') : ''; if (!said.length || said[said.length - 1][0] !== k) said.push([k, t]); }, go = (from, to) => run(h, from, to, true, true, () => h.known, each);
        await go(0, 30000); assert(h.known); assert.strictEqual(h.read('ash', 30000).toFixed(1), '31.2'); assert.strictEqual(h.status(30000).running, false); assert.deepStrictEqual(said, [['', 0]]); assert.deepStrictEqual(Array.from(log.ecus), [0x12]);
        v.mode = 3; await go(30500, 60000); assert.strictEqual(said.length, 2); assert.strictEqual(said[1][0], 'run', 'the bit seen 0, then 1'); assert.strictEqual(h.status(60000).running, true);
        v.mode = 1; await go(60500, 120000); assert.strictEqual(said.length, 2, 'a short pause: the same one'); v.mode = 3; v.soot = 9; await go(120500, 150000); assert.strictEqual(said.length, 2);
        v.km = 0; v.soot = 4.8; await go(150500, 200000); assert.deepStrictEqual(said.slice(2).map((x) => x[0]), ['done', '']); assert.strictEqual(said[3][1] - said[2][1], P.SHOW_MS, '10 s, though the bit stays a while');
        v.mode = 1; v.km = 1; await go(200500, 230000); v.mode = 3; await go(230500, 250000); assert.strictEqual(said[4][0], 'run'); v.mode = 1; await go(250500, 460000); assert.deepStrictEqual(said.slice(5).map((x) => x[0]), [''], 'broken off: gone after the pause, not done');
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(tmp, P.FILE), 'utf8')), { index: '0F267C', on: true, off: true });
        const again = car('0F267C', { mode: 3, soot: 20, km: 500 }, tmp); assert(again.h.known); await run(again.h, 0, 20000, true, true, true); assert.notStrictEqual(again.h.state(20000).run, null, 'started in the middle of one'); await run(again.h, 20500, 21000, true, false, true); assert.strictEqual(again.h.state(21000).run, null, 'the engine off'); }
    { // a bit that has only been seen set: no alert without the heat; no bit at all: by the heat
        const v = { mode: 3, soot: 20, km: 100, heat: 300 }, { h } = car('0F1F70', v); await run(h, 0, 120000, true, true, true); assert.strictEqual(h.state(120000).run, null); v.heat = 610; await run(h, 120500, 200000, true, true, true); assert.notStrictEqual(h.state(200000).run, null);
        const w = { soot: 20, km: 100, heat2: 300 }, x = car('0F1F70', w).h; await run(x, 0, 60000, true, true, true); assert(x.gone.mode && x.gone.heat); w.heat2 = 610; await run(x, 60500, 140000, true, true, true); assert.notStrictEqual(x.state(140000).run, null); w.heat2 = 300; await run(x, 140500, 400000, true, true, true); assert.strictEqual(x.state(400000).run, null); }
    fs.rmSync(tmp, { recursive: true });
    { // only as it starts; its 10 s kept while a cut-in is there
        const a = new P.DpfAlert(), c = settings({ hudDpf: 'on', hudDpfShow: '10s' }), s = { run: 0, doneAt: null, soot: 14.2 }; assert(a.tick(c, s, 0)); G.hold(3000, [[{}, a]]); assert(a.tick(c, s, 12000)); assert.strictEqual(a.tick(c, s, 13000), null); assert.strictEqual(a.tick(c, { run: null, doneAt: 20000, soot: 5 }, 20000).done, true); assert.strictEqual(a.tick(c, null, 21000), null);
        assert.strictEqual(new P.DpfAlert().tick(settings({}), s, 0), null, 'off'); }

    // only on a diesel car
    const aux = JSON.stringify({ mode: 'values', items: ['oil', 'dpfSoot', 'dpfKm'] }), only = JSON.stringify({ mode: 'values', items: ['dpfSoot'] }), on = (o) => settings(Object.assign({ appEnabled: true, allHudOutput: 'redline', sportHudOutput: 'redline', hudDesign: 'rl-standard' }, o)), off = { hudCutin: 'off', hudVru: 'off' };
    assert.deepStrictEqual([settings({}).hudDpf, settings({}).hudDpfShow, settings({ hudDpf: 'x', hudDpfShow: 'x' }).hudDpf], ['off', 'always', 'off']);
    D.setDiesel(false); const c0 = on(Object.assign({ hudAuxConfig: aux, hudDpf: 'on' }, off)); assert.deepStrictEqual(D.auxConfig(c0.hudAuxConfig).items, ['oil']); assert.strictEqual(c0.hudAuxConfig, aux, 'kept as stored'); assert.strictEqual(D.auxConfig(only).mode, 'off');
    assert(!G.anyOn(c0) && !G.anyShown(c0)); assert(!D.metricsNow().includes('dpfSoot')); assert(!demand(c0, null).aux.has('dpfSoot'));
    D.setDiesel(true); assert.deepStrictEqual(D.auxConfig(c0.hudAuxConfig).items, ['oil', 'dpfSoot', 'dpfKm']); assert(G.anyOn(c0) && G.anyShown(c0)); assert(D.metricsNow().includes('dpfKm')); { const d = demand(c0, null); assert(d.aux.has('dpfSoot') && d.aux.has('dpfKm') && d.rpm); }
    assert(demand(settings(Object.assign({ appEnabled: true, hudDpf: 'on', hudDesign: 'rl-none' }, off)), null).rpm, 'the alert alone needs the engine speed');
    { const l = R('redline-hud').readouts({ config: c0, rpm: 1700, gear: 'D6', aux: { oil: 96, dpfSoot: 18.44, dpfKm: 312.9 } }, 'hud'); assert.deepStrictEqual(l.map((x) => x.value), ['96°', '18.4', '312']); assert.strictEqual(R('redline-hud').readouts({ config: c0, aux: {} }, 'hud')[1].value, '--'); }

    // the badge, alone and with another
    const it = G.itemsOf(null, null, null, G.SAMPLE_BATTERY, null, { kind: 'dpf', done: false, soot: 14.2 }); assert.deepStrictEqual(it[0].v.map((x) => x.kind), ['battery', 'dpf']);
    { const { Canvas } = R('kit/canvas'), said = [], text = Canvas.prototype.text; Canvas.prototype.text = function (t, x, y, size, c, o) { const w = this.textWidth(String(t), size, o), right = o && o.align === 'right' ? x : x + w; if (this.w === 270) assert(right <= 268, t + ' ' + right); said.push(String(t)); return text.apply(this, arguments); };
        [it[0], { kind: 'dpf', v: { done: false, soot: 14.2 } }, { kind: 'dpf', v: { done: true, soot: null } }].forEach((x) => G.drawItem(x, 270, 96)); Canvas.prototype.text = text;
        ['DPF 재생 중', '매연량 14.2 g', '시동을 끄지 마세요', 'DPF 재생 완료', '매연량 --', '시동을 꺼도 됩니다'].forEach((t) => assert(said.includes(t), t + ' in ' + said.join('|'))); }

    // the settings
    const { SettingsPage } = R('settings-ui'), { Canvas } = R('kit/canvas'), spec = JSON.parse(fs.readFileSync(dir + '/kit/app-spec.json', 'utf8')), v = {}; Object.keys(D.defaults).forEach((k) => { v[k] = D.defaults[k]; }); spec.settings.forEach((s) => { v[s.key] = s.default; });
    const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }, () => {}, spec.version), draw = (live) => p.draw(new Canvas(1600, 520), '', live).targets;
    p.selectTab(0); p.sub = 'hudDanger'; draw({ diesel: false }); assert(!p.keys().includes('hudDpf')); draw({ diesel: true, dpf: {} }); assert.strictEqual(p.keys()[7], 'hudDpf'); v.engineProfile = 'diesel'; draw({ diesel: false }); assert(p.keys().includes('hudDpf'), 'the vehicle type says so too'); v.engineProfile = 'petrol';
    const live = { diesel: true, dpf: { soot: 18.4, ash: 31.2, pressure: 6.8, km: 312.4, mode: 1, running: false } }; draw(live); p.activate(7); assert.strictEqual(p.open, 'dpf'); assert(v.dpfPageUntil > Date.now(), 'read while the screen is open');
    { const t = draw(live), tap = (id) => { const x = draw(live).find((y) => y.id === id); assert(x, id); x.run(); }; t.forEach((x) => assert(x.x >= 0 && x.y >= 0 && x.x + x.w <= 1600 && x.y + x.h <= 520, x.id));
        tap('dpf-hudDpf-on'); assert.strictEqual(v.hudDpf, 'on'); assert.strictEqual(p.config().hudDpf, 'on'); tap('dpf-hudDpfShow-10s'); assert.strictEqual(v.hudDpfShow, '10s'); assert.strictEqual(p.config().hudDpfShow, '10s'); tap('dpf-place'); assert.strictEqual(p.open, 'layout'); assert.strictEqual(v.dpfPageUntil, 0); p.back(); assert.strictEqual(p.open, 'dpf'); assert(v.dpfPageUntil > 0); p.back(); assert.strictEqual(p.open, null); assert.strictEqual(v.dpfPageUntil, 0); assert.strictEqual(p.sub, 'hudDanger'); }
    { const ids = (d) => { p.selectTab(1); p.open = 'auxSelect'; p.draft = { mode: 'values', items: ['oil'] }; return draw({ diesel: d }).filter((x) => /^metric-/.test(x.id)); }; assert.strictEqual(ids(false).length, D.METRICS.length - 2); const l = ids(true); assert.strictEqual(l.length, D.METRICS.length); l.forEach((x) => assert(x.y + x.h <= 400, x.id)); }

    // to the phone: with the screen, and again when it changes
    { const sent = [], s = new PS.PhoneScreens((m) => sent.push(m), ['hudDesign'], (k) => D.defaults[k], null, '1.7.16'), cfg = settings({}), st = { on: true, v: 'a', now: '' }; s.v = 'a'; const go = (t, d) => s.tick(t, st, 0, cfg, false, true, () => undefined, d);
        go(0, false); go(PS.SETTLE_MS + 1, false); assert.strictEqual(sent[0].diesel, false); st.now = sent[0].v; go(PS.SETTLE_MS + 4000, true); assert.strictEqual(sent.length, 2); assert.strictEqual(sent[1].diesel, true); assert.notStrictEqual(sent[1].v, sent[0].v); }
    { const S = require(path.join(repo, 'native/redline-lead/screens')), s = new S.Screens(() => '', () => {}); s.screenNow({ v: 'x', values: {}, diesel: true }); assert.strictEqual(s.now.diesel, true); s.screenNow({ v: 'y', values: {} }); assert.strictEqual(s.now.diesel, false); }
    { const src = fs.readFileSync(path.join(repo, 'apps/cluster_redline/worker.js'), 'utf8'); assert(/if\(!seatsBusy\)dpf\.tick\(/.test(src)); assert(/D\.isDiesel\(\) !== \(dpf\.known \|\| raw\.engineProfile === 'diesel'\)/.test(src)); assert(/battery: batteryNow, dpf: dpfNow \}/.test(src)); }
    console.log('PASS: DPF (1.7.16): read, recognised, regeneration, alert, diesel only, settings, phone'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
