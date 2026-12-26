'use strict';
// The pictures and numbers tools/verify-app.sh compares: one build of Cluster Redline, always the same input.
//   node --expose-gc tools/verify-render.js <built stage> <output folder>
// Writes screens/*.png (the settings screens four presses or fewer away, found by pressing every button; one that needs more, or
// a picture of the user's own, is not among them), hud/*.png (the
// real worker with a renderer that keeps the layers and puts them together: every HUD layout with every feature shown at its
// place, then each feature alone) and screens.json, hud.json, perf.json (hashes, texts past an edge, features over the turn guidance).
// Not the car: sample values, no renderer service, no signals. Fixed clock and random numbers, so two runs are identical.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { EventEmitter } = require('events');
process.env.TZ = 'Asia/Seoul';
const stage = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]), js = path.join(stage, 'source/javascript');
const START = Date.UTC(2026, 10, 14, 1, 8, 37); let time = 0, seed = 1;
const RealDate = Date; global.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(START + time); } static now() { return START + time; } };
Math.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const need = (n) => require(path.join(js, n));
const { Canvas } = need('kit/canvas'), spec = need('kit/app-spec.json'), D = need('display-config');
const sha = (b) => crypto.createHash('sha1').update(b).digest('hex');
const result = { version: spec.version, screens: {}, hud: {}, problems: [], errors: [] };
['screens', 'hud'].forEach((d) => fs.mkdirSync(path.join(out, d), { recursive: true }));
const store = (more) => { const v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; }); Object.assign(v, more);
    return { v, schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; }, setMany: (o) => Object.assign(v, o), onChange() {} }; };

// ---- 1. the settings screens --------------------------------------------------------------------------------------------
const { SettingsPage } = need('settings-ui'), { Recorder } = need('kit/record');
let texts = null; const plain = Canvas.prototype.text;
Canvas.prototype.text = function (s, x, y, size, c, o) {
    if (texts && this.w === 1600 && this.h === 520) { const T = need('kit/i18n').t, str = String(o && o.literal ? s : T(String(s))), w = this.textWidth(str, size, Object.assign({}, o, { literal: true })), a = o && o.align, x0 = a === 'center' ? x - w / 2 : a === 'right' ? x - w : x;
        if (str.trim()) texts.push({ str, x0, x1: x0 + w }); }
    return plain.apply(this, arguments);
};
function open(trail) {
    seed = 1; time = 0; const page = new SettingsPage(store({ clusterMenu: 'on' }), () => {}, 'verify'); page.dataDir = null;
    for (const step of [null].concat(trail)) {
        if (step !== null) { const t = page.shot.targets[step]; if (!t || !t.act) return null; t.act(); }
        const cv = new Recorder(1600, 520); page.draw(cv, '', {}); page.shot = cv;   // (the buttons only: no pixels)
    }
    return page;
}
function shoot(page) { texts = []; const cv = new Canvas(1600, 520); page.draw(cv, '', {}); page.texts = texts; texts = null; return cv; }
function crawl() {
    const seen = new Set(), queue = [[]]; const DEPTH = 4;
    while (queue.length) {
        const trail = queue.shift(); let page; try { page = open(trail); } catch (e) { result.errors.push('settings ' + trail.join('>') + ': ' + e.message); continue; }
        if (!page) continue;
        const id = [page.tab, page.sub || '-', page.open || 'rows', page.layoutKind || '-', page.placeDisplay || '-', page.bcEdit ? 'edit' : '-'].join('.');
        if (seen.has(id)) continue; seen.add(id);
        const name = id.replace(/\.-/g, ''), cv = shoot(page); fs.writeFileSync(path.join(out, 'screens', name + '.png'), cv.png(1)); result.screens[name] = sha(Buffer.from(cv.d));
        page.texts.filter((t) => t.x0 < -1 || t.x1 > 1601).forEach((t) => result.problems.push('text past the edge | settings ' + name + ' | ' + t.str));
        if (trail.length < DEPTH) page.shot.targets.forEach((t, i) => { if (t.act) queue.push(trail.concat(i)); });
    }
}

// ---- 2. the HUD, through the real worker ---------------------------------------------------------------------------------
let client = null;
class Client extends EventEmitter {
    constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,panel:1920x720,hud:800x480'; this.layers = new Map(); this.next = 0; this.changes = 0; client = this; }
    connect() { this.ready = true; this.emit('ready'); }
    image(o) { const l = Object.assign({ visible: true, opacity: 1, z: 0, n: ++this.next }, o); l.iw = l.iw || l.w; l.ih = l.ih || l.h; l.d = Buffer.alloc(l.iw * l.ih * 4); this.layers.set(l.n, l); return l.n; }
    pixels(ref, rects, px) { const l = this.layers.get(ref); if (!l) return; let off = 0; (rects || [{ x: 0, y: 0, w: l.iw, h: l.ih }]).forEach((r) => { for (let y = 0; y < r.h; y++, off += r.w * 4) px.copy(l.d, ((r.y + y) * l.iw + r.x) * 4, off, off + r.w * 4); }); }
    set(ref, o) { const l = this.layers.get(ref); if (l) Object.assign(l, o); return true; }
    showWhenSent(ref) { this.set(ref, { visible: true }); }
    drop(ref) { this.layers.delete(ref); }
    close() {} asset() { return 0; } effect() { return 0; } mesh() { return 0; } part() {} geometry() {} transform() {} uniform() {} bind() {} animate() {}
}
const list = (target) => [...client.layers.values()].filter((l) => l.target === target && l.visible && l.opacity > 0).sort((a, b) => (a.z || 0) - (b.z || 0) || a.n - b.n);
const at = (l, x, y) => { const ix = Math.floor((x - l.x) * l.iw / l.w), iy = Math.floor((y - l.y) * l.ih / l.h); return ix < 0 || iy < 0 || ix >= l.iw || iy >= l.ih ? -1 : (iy * l.iw + ix) * 4; };
function together(target, w, h) {
    const cv = new Canvas(w, h); cv.clear('#000000');
    list(target).forEach((l) => { for (let y = Math.max(0, Math.floor(l.y)); y < Math.min(h, l.y + l.h); y++) for (let x = Math.max(0, Math.floor(l.x)); x < Math.min(w, l.x + l.w); x++) { const i = at(l, x, y); if (i < 0) continue; const a = l.d[i + 3] / 255 * l.opacity; if (!a) continue; const o = (y * w + x) * 4; for (let c = 0; c < 3; c++) cv.d[o + c] = Math.round(l.d[i + c] * a + cv.d[o + c] * (1 - a)); } });
    return cv;
}

// What the car would send: handlers the worker asked for, called again before every frame.
const FES = 'de.bmw.infotainment.drivingexcitement.FES', CDS = 'de.bmw.infotainment.vehicle.CDS', CDS2 = CDS + '2', LIGHT_OK = /^(statusSwitchDriveDynamicSport2|statusEngineTemperature|ExteriorTemperature|statusBattery2|statusLongitudinalAccelerationMassCenter|statusLateralAccelerationMassCenter)$/;
const sent = (c) => ({ statusEngineSpeed2: { actualValueRPMEngineCrankshaft: c.rpm * 4 }, statusFESVehicleDynamicSwitchHMI: { actualValueModeDrivingExperience: c.mode },
    statusActualValueTorque2: { actualValueTorqueCrankshaft: 260 }, statusSwitchDriveDynamicSport2: { displayBoostPressure: 85 }, statusEngineTemperature: { temperatureEngineOilDrive: 143, temperatureEngineDrive: 138 },
    DataPowerTrain2: { statusGearSelectionDrive: c.gear || 'D4' }, ExteriorTemperature: { temperatureExterior: 116 }, statusBattery2: { conditionBatteryChargingCondition: 78 } });
const FIELDS = new Proxy({}, { get: (_, f) => typeof f === 'string' && LIGHT_OK.test(f) ? { getter: { id: 1 }, notifier: { id: 2 } } : undefined });
// The worker started with these settings; returns { frame(car), stop, status }. car: { rpm, mode } (mode 4 Comfort, 1 Sport)
function start(more, preview) {
    time = 0; seed = 1; client = null; need('preview-presence').reset();
    const st = store(Object.assign({ allHudOutput: 'redline', allClusterOutput: 'redline', clusterMenu: 'on' }, more, { layoutPreview: '' })), file = path.join(js, 'worker.js'), feeds = {}; let timer = null;
    const quiet = Object.assign({}, fs, { readFileSync(f) { if (/cluster-render.*component\.json$/.test(f)) return JSON.stringify({ id: 'cluster-render', version: '0.4.2' }); const e = new Error('ENOENT ' + f); e.code = 'ENOENT'; throw e; }, writeFileSync() {}, renameSync() {}, mkdirSync() {}, appendFileSync() {}, unlinkSync() {}, unlink(f, cb) { if (cb) cb(); }, writeFile(f, d, cb) { if (typeof cb === 'function') cb(); } });
    const noNet = { connect() { const s = new EventEmitter(); Object.assign(s, { destroy() {}, write() { return false; }, end() {}, setTimeout() {}, unref() {}, setNoDelay() {}, setEncoding() {} }); return s; } }; noNet.createConnection = noNet.connect;
    const box = { module: { exports: {} }, console, Buffer, Date, Math, setImmediate, clearTimeout() {}, clearInterval() {}, setInterval: () => 0, setTimeout: (fn, ms) => { if (ms > 0 || !timer) timer = timer || fn; return 1; }, __dirname: js,
        process: { hrtime: () => [Math.floor(time / 1000), time % 1000 * 1e6], once() {}, on() {}, removeListener() {}, memoryUsage: () => ({ rss: 0, heapUsed: 0, heapTotal: 0, external: 0 }), cpuUsage: () => ({ user: 0, system: 0 }), uptime: () => time / 1000, env: {}, version: process.version, versions: process.versions, pid: 1 },
        require: (n) => n === './cluster_render_client' ? { ClusterRender: Client } : n === 'fs' ? quiet : n === 'net' ? noNet : n[0] === '.' ? require(path.join(js, n)) : require(n) };
    box.exports = box.module.exports; const src = fs.readFileSync(file, 'utf8'), HOOK = 'const reportError = (name, e) => {', heard = src.replace(HOOK, HOOK + " __note(name + ': ' + e);");
    if (heard === src) throw new Error('worker.js has no "' + HOOK + '": its errors cannot be heard, change tools/verify-render.js with it');
    box.__note = note; require('vm').runInNewContext(heard, box, { filename: file });
    const w = box.module.exports.start({ dataDir: null, spec, app: new EventEmitter(), settings: st, log: { info() {}, warn(m) { note(m); }, error(m) { note(m); } },
        signals: { hasNative: () => true, loadConfig: () => ({ fields: FIELDS, events: {} }), watch: (i, n, h) => { Object.assign(feeds, h); return Promise.resolve({ available: true, shutdown() {}, get: () => Promise.reject(new Error('absent')) }); }, proxy() { throw new Error('absent'); }, call: () => Promise.reject(new Error('absent')) } });
    return { w, st, async frame(car) {
        time += 50; if (preview) st.v.layoutPreview = preview.replace('@', '@' + (START + time));
        const v = sent(car || { rpm: 3500, mode: 4 }); Object.keys(v).forEach((k) => { if (feeds[k]) try { feeds[k](v[k]); } catch (e) { note(k + ': ' + e.message); } });
        const fn = timer; timer = null; if (fn) fn(); for (let i = 0; i < 4; i++) await Promise.resolve();
    }, stop() { try { w.stop(); } catch (e) {} } };
}
// Every error the worker logs or reports (its reportError, heard as it is called: its status is not made anew in a frame
// that fails), once each (numbers left out, so two versions compare). Those of this
// place (no car, no signals) are in both versions: only a new one says something.
const said = new Set(); function note(m) { m = String(m && m.message || m).replace(/\d+(\.\d+)?/g, '#').slice(0, 200); if (!said.has(m)) { said.add(m); result.errors.push('worker: ' + m); } }
async function scene(name, more, preview, car, display) {
    const s = start(more, preview); for (let i = 0; i < 80; i++) await s.frame(car);
    const map = display === 'cluster', cv = map ? together('map', 1088, 480) : together('hud', 800, 480);
    if (name) { fs.writeFileSync(path.join(out, 'hud', name + '.png'), cv.png(1)); result.hud[name] = sha(Buffer.from(cv.d)); let lit = 0; for (let i = 0; i < cv.d.length; i += 4) if (cv.d[i] + cv.d[i + 1] + cv.d[i + 2] > 60) lit++; if (lit < 50) result.problems.push('nothing drawn | ' + name); }
    const layers = list(map ? 'map' : 'hud'); s.stop(); return { cv, layers };
}
const FEATURES_ON = { hudHeadway: 'detail', hudWeather: 'always', hudTurnSignals: 'on', hudTurnBlindSpot: 'on', hudMusic: 'on', hudLaneLines: 'on', hudLaneSides: 'on', hudCarAlerts: 'all', hudPdc: 'on', hudWarm: 'on', hudTrafficLight: 'on', hudDoorAlert: 'on', hudLaunch: 'on', hudTpms: 'on', hudIce: 'on', hudRest: 'on', hudBattery: 'on', hudCutin: 'on', hudVru: 'on', hudMsg: 'on' };
async function faces() {
    const RL = need('redline-hud'), SCREEN = '@~on';
    for (const d of ['hud', 'cluster']) for (const style of ['own'].concat(RL.stylesFor(d))) await scene(d + '-' + style, { [d + 'Design']: style === 'own' ? 'own' : 'rl-' + style }, d + ':Screen' + SCREEN, { rpm: 3500, mode: 4 }, d);
    // without the settings' preview: as while driving, in Comfort, in Sport and over the shift point
    for (const [n, car] of [['comfort', { rpm: 2200, mode: 4 }], ['sport', { rpm: 4500, mode: 1 }], ['sport-shift', { rpm: 6600, mode: 1 }]]) for (const d of ['hud', 'cluster']) await scene('drive-' + n + '-' + d, { [d + 'Design']: 'rl-standard' }, '', car, d);
    // the features switched on in the settings, no preview and nothing received: nothing of them may stop the rest
    await scene('drive-features-on', Object.assign({ hudDesign: 'rl-standard' }, FEATURES_ON), '', { rpm: 3500, mode: 4 });
    // each feature alone at its first place, and what it covers of the turn guidance
    const cfg = { hudDesign: 'rl-standard' }, page = new SettingsPage(store(cfg), () => {}, 'verify'); page.selectTab(0);
    const keys = (page.arrangeChips ? page.arrangeChips(page.config()).feat.map((c) => c.p.key) : []), hidden = {}; D.NAV_PARTS.forEach((p) => { hidden[p.prefix + 'Hidden'] = true; });
    const a = (await scene('', cfg, 'hud:Screen@~on')).cv, b = (await scene('', Object.assign({}, cfg, hidden), 'hud:Screen@~on')).cv, guide = new Uint8Array(800 * 480);
    let all = 0; for (let i = 0; i < guide.length; i++) if (a.d[i * 4] !== b.d[i * 4] || a.d[i * 4 + 1] !== b.d[i * 4 + 1] || a.d[i * 4 + 2] !== b.d[i * 4 + 2]) { guide[i] = 1; all++; }
    if (!all) result.problems.push('no turn guidance in the picture');
    for (const k of keys) {
        const nav = D.NAV_PARTS.some((p) => p.key === k), s = await scene('feature-' + k, cfg, (nav ? 'nav:' : 'hud:') + k + '@');
        if (nav) continue; let n = 0;
        s.layers.filter((l) => l.w < 800).forEach((l) => { for (let y = Math.max(0, l.y | 0); y < Math.min(480, l.y + l.h); y++) for (let x = Math.max(0, l.x | 0); x < Math.min(800, l.x + l.w); x++) if (guide[y * 800 + x]) { const i = at(l, x, y); if (i >= 0 && l.d[i + 3] > 40) n++; } });
        if (n > 20) result.problems.push('over the turn guidance | ' + k + ' | ' + Math.round(n / all * 100) + '% of it');
    }
    await scene('feature-all', cfg, 'hud:Screen@~all');
}

// ---- 3. what a frame costs -----------------------------------------------------------------------------------------------
// sentKB (picture data given to the renderer), repaints and layerMB are counts: the same every run. cpuMs is this PC's.
async function perf() {
    const cases = { standing: [{}, '', () => ({ rpm: 700, mode: 4 })], driving: [{ hudDesign: 'rl-standard', clusterDesign: 'rl-standard' }, '', (i) => ({ rpm: 2000 + i % 300 * 10, mode: 4 })],
        'driving-own': [{}, '', (i) => ({ rpm: 2000 + i % 300 * 10, mode: 1 })], 'features-on': [Object.assign({ hudDesign: 'rl-standard' }, FEATURES_ON), 'hud:Screen@~on', (i) => ({ rpm: 2000 + i % 300 * 10, mode: 4 })] };
    const N = 600, ROUNDS = 5; result.perf = {};
    for (const name of Object.keys(cases)) {
        const [more, preview, car] = cases[name], cpu = []; let row = null;
        for (let r = 0; r < ROUNDS; r++) {
            const s = start(more, preview); for (let i = 0; i < 100; i++) await s.frame(car(i));
            let bytes = 0, n = 0; const px = client.pixels; client.pixels = function (ref, rects, b) { bytes += b.length; n++; return px.apply(this, arguments); };
            if (global.gc) global.gc(); const heap = process.memoryUsage().heapUsed, c = process.cpuUsage();
            for (let i = 0; i < N; i++) await s.frame(car(100 + i));
            const u = process.cpuUsage(c); cpu.push((u.user + u.system) / 1000 / N); if (global.gc) global.gc();
            let mem = 0; client.layers.forEach((l) => { mem += l.d.length; });
            row = { sentKBs: Math.round(bytes / 1024 / (N * 0.05)), uploads: n, layers: client.layers.size, layerMB: Math.round(mem / 1048576 * 100) / 100, heapGrowthKB: Math.round((process.memoryUsage().heapUsed - heap) / 1024) }; s.stop();
        }
        row.cpuMs = Math.round(Math.min(...cpu) * 1000) / 1000; result.perf[name] = row;
    }
}
(async () => {
    const what = process.argv[4]; if (!what || what === 'screens') crawl(); if (!what || what === 'hud') await faces(); if (!what || what === 'perf') await perf();
    fs.writeFileSync(path.join(out, (what || 'result') + '.json'), JSON.stringify(result, null, 1) + '\n'); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
