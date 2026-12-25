'use strict';
// Before a release: the built app of this branch against the one already deployed (two dist/cluster_redline stages of
// tools/dev-test.sh). Host only, no car: it draws with the app's own painters and measures this computer's CPU.
//   node tools/release-compare.js screens <new stage> <deployed stage> <out dir>
//     draws the HUD layouts, the features over the route guidance, messages and calls, the small HUD and the settings
//     screens with both. <out>/changed/ has the ones that differ (deployed above, new below), <out>/new/ all the new
//     ones, <out>/report.json the list: changed, only in one, failed, letters past the edge, guidance covered.
//   node --expose-gc tools/release-compare.js speed <new stage> <deployed stage> [rounds]
//     CPU time and bytes sent to the renderer for the same frames, the two in turn; the fastest round of each counts.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const NOW = 1798174800000;   // one fixed time, so that clocks and blinking are the same in both
const MODES = { sport: { out: 'redline' }, comfort: { out: 'redline' }, eco: { out: 'redline' }, other: { out: 'comfort' } };
const DEMO = { boost: 0.8, oil: 96, coolant: 92, torque: 250, outside: 20, heading: { deg: 315 },
    music: { title: 'River Flows in You', artist: '이루마', source: 'Android Auto', playing: true, time: { pos: 83000, dur: 214000 } } };

function load(stage) {
    const js = path.join(path.resolve(stage), 'source/javascript'), R = (f) => require(path.join(js, f));
    const D = R('display-config'), { settings } = R('policy'), { Canvas } = R('kit/canvas'), spec = R('kit/app-spec.json');
    const compose = R('hud-compose'), blit = R('component-canvas').blitScaled, sample = R('outputs').sampleNavigation;
    const base = (o) => { const v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; });
        return Object.assign(v, { hudModeSetup: JSON.stringify(MODES), hudDesign: 'rl-standard', hudHeadway: 'off', hudTrafficLight: 'off', hudWeather: 'off' }, o); };
    // the renderer's side: keeps the layers the overlays send
    const client = () => { const L = []; let bytes = 0; return { L, bytes: () => bytes, image(o) { L.push(Object.assign({}, o)); return L.length; },
        pixels(r, n, b) { L[r - 1].b = Buffer.from(b); bytes += b.length; }, set(r, o) { Object.assign(L[r - 1], o); }, drop(r) { L[r - 1].visible = false; } }; };
    const face = (cfg, o) => compose.draw(Object.assign({ config: cfg, rpm: 4200, gear: 'D4', mode: 'SPORT', aux: DEMO, torqueNm: 250, navigation: o.nav ? sample() : null, renderRpm: o.rpm !== false }, o.state || {}));
    function layers(cfg, over) {
        const c = client(), one = (f, n) => new (R(f)[n])(c);
        if (over.features) { one('headway-overlay', 'HeadwayOverlay').tick(null, cfg, 'simple', true); one('light-overlay', 'LightOverlay').tick(null, cfg, true); one('weather-overlay', 'WeatherOverlay').tick(null, cfg, true); }
        if (over.msg) one('phone-message', 'MessageOverlay').tick(over.msg(R('phone-message'), cfg), cfg);
        return c;
    }
    // the picture as the HUD shows it: the visible part (HUD_VIEW), with room at both sides for the small HUD
    function put(under, c) {
        const V = D.HUD_VIEW, dx = 100, out = new Canvas(1000, 480); out.clear([0, 0, 0, 255]); if (under) out.blit(under, dx, 0);
        c.L.map((l, i) => [l, i]).filter((x) => x[0].visible && x[0].b).sort((a, b) => (a[0].z || 0) - (b[0].z || 0) || a[1] - b[1]).forEach(([l]) => {
            const im = new Canvas(l.iw, l.ih), op = l.opacity === undefined ? 1 : l.opacity; im.d.set(l.b);
            if (op <= 0) return; if (op < 1) for (let i = 3; i < im.d.length; i += 4) im.d[i] *= op;
            blit(out, im, { x: l.x + dx, y: l.y, w: l.w, h: l.h });
        });
        const cr = new Canvas(V.w, V.h);
        for (let y = 0; y < V.h; y++) { const s = ((y + V.y) * 1000 + V.x + dx) * 4; cr.d.set(out.d.subarray(s, s + V.w * 4), y * V.w * 4); }
        return cr;
    }
    const none = { L: [] };
    function hud(o, how) {
        how = how || {}; const cfg = settings(base(o)), under = face(cfg, how), c = layers(cfg, how), cv = put(under, c);
        if (how.nav && (how.features || how.msg)) {   // how much of the guidance's own pixels the overlays change
            const plain = put(under, none), without = put(face(cfg, Object.assign({}, how, { nav: false })), none); let guide = 0, hit = 0;
            for (let i = 0; i < plain.d.length; i += 4) { const off = (a, b) => Math.abs(a.d[i] - b.d[i]) + Math.abs(a.d[i + 1] - b.d[i + 1]) + Math.abs(a.d[i + 2] - b.d[i + 2]) > 60;
                if (off(plain, without)) { guide++; if (off(plain, cv)) hit++; } }
            cv.covered = guide ? Math.round(1000 * hit / guide) / 10 : null;
        }
        return cv;
    }
    function page(o) { const v = base(o), { SettingsPage } = R('settings-ui');
        const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, onChange() {} }, () => {}, '0.0.0'); p.selectTab(0); return p; }
    const drawPage = (p) => { const cv = new Canvas(1600, 520); p.draw(cv, '', {}); return cv; };
    const designs = D.HUD_DESIGNS.filter((d) => settings(base({ hudDesign: d })).hudDesign === d);   // the ones the HUD still offers
    return { R, D, designs, Canvas, settings, base, compose, client, face, layers, hud, page, drawPage, version: spec.version, small: (on) => { if (D.setSmallHud) D.setSmallHud(on); } };
}

const TEXT = '오늘 저녁 7시에 강남역 2번 출구에서 만나요. 늦으면 전화 주세요. 비가 온다고 하니 우산도 꼭 챙겨 오세요.';
const REPLIES = ['운전 중이라 못 받아요', '곧 전화할게요', '문자로 남겨 주세요'];
const OPEN = (P, cfg) => { const b = new P.MessageBox(() => true); if (b.setText && P.openBox) b.setText(cfg.hudMsgText, P.openBox(cfg)); b.add({ app: 'kakao', who: '홍길동', text: TEXT, reply: true, same: 'a' }, 0); return b; };
const MSG = {
    line: (P, cfg) => OPEN(P, cfg).view(10),
    open: (P, cfg) => { const b = OPEN(P, cfg); b.press(20); b.release(100, 120); return b.view(200); },
    reply: (P, cfg) => { const b = OPEN(P, cfg); b.press(20); b.release(100, 120); b.press(300); b.release(700, 1000); b.turn(1, 1100); return b.view(1200); },
    call: (P) => { const b = new P.CallBox(() => true); b.set({ call: 'ring', app: 'tel', who: '홍길동', same: 'c', decline: true, answer: true, gate: true, text: true, replies: REPLIES }, 0); return b.view(10); },
    decline: (P) => { const b = new P.CallBox(() => true); b.set({ call: 'ring', app: 'tel', who: '홍길동', same: 'c', decline: true, answer: true, gate: true, text: true, replies: REPLIES }, 0); b.view(10); b.press(20); b.view(30); b.release(700, 720); b.turn(1, 800); return b.view(900); },
    rain: () => ({ kind: 'link', what: 'rain', from: NOW + 3 * 3600000, wall: NOW, tz: 540 }),
    battery: () => ({ kind: 'link', what: 'batt', p: 15 }),
};

/** Every scene by name; each is drawn by itself, so one that fails stops no other. */
function scenes(A) {
    const out = {}, designs = A.designs;
    designs.forEach((d) => { out['hud-' + d] = () => A.hud({ hudDesign: d }); out['hud-' + d + '-nav'] = () => A.hud({ hudDesign: d }, { nav: true }); });
    ['COMFORT', 'ECO_PRO'].forEach((m) => ['rl-standard', 'rl-calm', 'rl-music', 'rl-aux', 'rl-compass'].forEach((d) => { out['mode-' + d + '-' + m] = () => A.hud({ hudDesign: d }, { state: { mode: m } }); }));
    const on = { hudHeadway: 'simple', hudTrafficLight: 'on', hudWeather: 'always' };
    out['over-features-nav'] = () => A.hud(on, { nav: true, features: true });
    Object.keys(MSG).forEach((k) => { out['over-' + k + '-nav'] = () => A.hud({ hudMsg: 'on' }, { nav: true, msg: MSG[k] }); });
    [60, 150].forEach((n) => { out['message-text-' + n] = () => A.hud({ hudMsg: 'on', hudMsgText: n }, { msg: MSG.open }); });
    const small = (f) => () => { A.small(true); try { return f(); } finally { A.small(false); } };
    out['small-hud-nav'] = small(() => A.hud(on, { nav: true, features: true })); out['small-hud-message'] = small(() => A.hud({ hudMsg: 'on' }, { nav: true, msg: MSG.open }));
    // the settings: each tab, each row opened, and the rows of a menu inside it
    const start = (tab) => { const p = A.page(); p.selectTab(tab); return p; };
    [0, 1, 2, 3, 4].forEach((tab) => {
        out['menu-' + tab] = () => A.drawPage(start(tab));
        start(tab).keys().forEach((key, i) => {
            const open = () => { const p = start(tab); p.focus = i; p.activate(i); return p; }, name = 'menu-' + tab + '-' + key;
            out[name] = () => A.drawPage(open());
            let subs = []; try { const p = open(); if (p.sub) subs = p.keys(); } catch (e) { /* shown by the scene itself */ }
            subs.forEach((k, j) => { const inside = () => { const p = open(); p.focus = j; p.activate(j); return p; };
                out[name + '-' + k] = () => A.drawPage(inside());
                let deep = []; try { const p = inside(); if (p.sub === k) deep = p.keys(); } catch (e) { /* shown by the scene itself */ }
                deep.forEach((q, n) => { out[name + '-' + k + '-' + q] = () => { const p = inside(); p.focus = n; p.activate(n); return A.drawPage(p); }; }); });
        });
    });
    return out;
}

function screens(newStage, oldStage, dir) {
    Date.now = () => NOW; Math.random = () => 0.5;
    const A = load(newStage), B = load(oldStage), report = { new: A.version, deployed: B.version, drawn: 0, same: 0, changed: [], added: [], gone: [], failed: [], pastEdge: [], guidanceCovered: [] };
    let cut = null;   // letters that end outside the picture they are drawn on (settings screens; off-screen helpers are not 1600 wide)
    const text = A.Canvas.prototype.text;
    A.Canvas.prototype.text = function (s, x, y, size, c, o) { const w = text.apply(this, arguments), a = o && o.align, l = a === 'center' ? x - w / 2 : a === 'right' ? x - w : x;
        if (cut && this.w === 1600 && w > 0 && (l < -1 || l + w > this.w + 1 || y > this.h + 1 || y - size * 0.7 < -1)) cut.push(String(s)); return w; };
    ['new', 'changed'].forEach((n) => { fs.rmSync(path.join(dir, n), { recursive: true, force: true }); fs.mkdirSync(path.join(dir, n), { recursive: true }); });
    const a = scenes(A), b = scenes(B), draw = (f) => { try { return { cv: f() }; } catch (e) { return { error: String(e && e.stack || e).split('\n').slice(0, 3).join(' | ') }; } };
    Object.keys(a).forEach((name) => {
        cut = []; const n = draw(a[name]), letters = cut; cut = null; report.drawn++;
        if (n.error) { const o = b[name] && draw(b[name]); report.failed.push({ name, error: n.error, deployedToo: !!(o && o.error) }); return; }
        if (letters.length) report.pastEdge.push({ name, letters });
        fs.writeFileSync(path.join(dir, 'new', name + '.png'), n.cv.png());
        const o = b[name] ? draw(b[name]) : null;
        if (n.cv.covered !== undefined) report.guidanceCovered.push({ name, percent: n.cv.covered, deployedPercent: o && o.cv ? o.cv.covered : null });
        if (!o || o.error) { report.added.push(name); return; }
        if (n.cv.w === o.cv.w && n.cv.h === o.cv.h && Buffer.compare(Buffer.from(n.cv.d), Buffer.from(o.cv.d)) === 0) { report.same++; return; }
        report.changed.push(name);
        const pair = new A.Canvas(Math.max(n.cv.w, o.cv.w), n.cv.h + o.cv.h + 6); pair.clear([255, 0, 255, 255]);
        pair.blit(o.cv, 0, 0); pair.blit(n.cv, 0, o.cv.h + 6); fs.writeFileSync(path.join(dir, 'changed', name + '.png'), pair.png());
    });
    report.gone = Object.keys(b).filter((n) => !a[n]);
    fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report, null, 1)); console.log(JSON.stringify(report, null, 1));
    // a scene that no longer draws, or more of the route guidance covered than before
    process.exitCode = report.failed.some((f) => !f.deployedToo) || report.guidanceCovered.some((g) => g.percent > (g.deployedPercent || 0) + 1) ? 1 : 0;
}

/** One stage's costs, in a process of its own: ms of CPU per frame, and KB sent to the renderer. */
function measure(stage) {
    const A = load(stage), out = {}, quiet = (f) => { try { f(); } catch (e) { return false; } return true; };
    const time = (name, frames, f) => { if (!quiet(() => { for (let i = 0; i < 20; i++) f(i); })) return; if (global.gc) global.gc();
        const heap = process.memoryUsage().heapUsed, t = process.cpuUsage(); for (let i = 0; i < frames; i++) f(i + 20); const u = process.cpuUsage(t); if (global.gc) global.gc();
        out[name] = { ms: (u.user + u.system) / 1000 / frames, heapKB: Math.round((process.memoryUsage().heapUsed - heap) / 1024) }; };
    A.designs.forEach((d) => { const cfg = A.settings(A.base({ hudDesign: d })), cache = A.compose.createCache();
        time('layout ' + d, 120, (i) => A.face(cfg, { state: { rpm: 2000 + (i % 300) * 10, renderCache: cache } })); });
    const cfg = A.settings(A.base()), cache = A.compose.createCache();
    time('route guidance', 120, (i) => A.face(cfg, { nav: true, state: { rpm: 2000 + (i % 300) * 10, renderCache: cache } }));
    const on = A.settings(A.base({ hudMsg: 'on', hudHeadway: 'simple', hudTrafficLight: 'on', hudWeather: 'always' })); let sent = 0;
    time('features, first draw', 40, () => { sent = A.layers(on, { features: true }).bytes(); }); if (out['features, first draw']) out['features, first draw'].sentKB = Math.round(sent / 1024);
    Object.keys(MSG).forEach((k) => { time('message ' + k + ', first draw', 20, () => { sent = A.layers(on, { msg: MSG[k] }).bytes(); }); const r = out['message ' + k + ', first draw']; if (r) r.sentKB = Math.round(sent / 1024); });
    const raw = A.base(); time('settings read', 300, (i) => A.settings(Object.assign({}, raw, { hudMsgText: 60 + i % 9 * 10 })));
    [0, 1].forEach((t) => { const p = A.page(); p.selectTab(t); time('settings screen ' + t, 30, () => A.drawPage(p)); });
    console.log(JSON.stringify(out));
}
function speed(newStage, oldStage, rounds) {
    const best = [{}, {}], flags = global.gc ? ['--expose-gc'] : [];
    for (let i = 0; i < rounds; i++) (i % 2 ? [1, 0] : [0, 1]).forEach((k) => {
        const r = JSON.parse(cp.execFileSync(process.execPath, flags.concat([__filename, 'measure', k ? oldStage : newStage]), { encoding: 'utf8', maxBuffer: 1 << 26 }));
        Object.keys(r).forEach((n) => { const b = best[k][n]; if (!b) best[k][n] = r[n]; else { b.ms = Math.min(b.ms, r[n].ms); b.heapKB = Math.min(b.heapKB, r[n].heapKB); } });
    });
    const rows = Object.keys(best[0]).map((name) => { const n = best[0][name], o = best[1][name], row = { name, newMs: +n.ms.toFixed(3), newHeapKB: n.heapKB }; if (n.sentKB !== undefined) row.newSentKB = n.sentKB;
        if (!o) return Object.assign(row, { note: 'not in the deployed version' });
        Object.assign(row, { deployedMs: +o.ms.toFixed(3), deployedHeapKB: o.heapKB, percent: Math.round((n.ms / o.ms - 1) * 100) }); if (o.sentKB !== undefined) row.deployedSentKB = o.sentKB;
        // slower: by a fifth and by more than this computer's own noise; heavier: a tenth more bytes to the renderer
        if (n.ms > o.ms * 1.2 && n.ms - o.ms > 0.05) row.slower = true; if (n.sentKB > o.sentKB * 1.1) row.heavier = true; if (n.heapKB > o.heapKB + 500) row.moreMemoryKept = true; return row; });
    Object.keys(best[1]).filter((n) => !best[0][n]).forEach((name) => rows.push({ name, note: 'only in the deployed version' }));
    console.log(rows.map((r) => JSON.stringify(r)).join('\n'));
    const bad = rows.filter((r) => r.slower || r.heavier || r.moreMemoryKept); console.log(bad.length ? 'SLOWER OR HEAVIER: ' + bad.map((r) => r.name).join(', ') : 'no case slower or heavier'); process.exitCode = bad.length ? 1 : 0;
}

const [what, a, b, c] = process.argv.slice(2);
if (what === 'screens' && a && b && c) screens(a, b, path.resolve(c));
else if (what === 'speed' && a && b) speed(a, b, Math.max(1, Number(c) || 5));
else if (what === 'measure' && a) measure(a);
else { console.error('usage: release-compare.js screens <new stage> <deployed stage> <out dir> | speed <new stage> <deployed stage> [rounds]'); process.exitCode = 2; }
