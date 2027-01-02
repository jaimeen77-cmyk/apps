'use strict';
// 1.6.73 / helper 0.15.6 / phone app 1.4 (the user: today's schedule under the greeting, mock-up "A"): the list as the phone
// makes it (phone-plan.json: written by the phone app's own code, native/hud-message/test PlanTest), the helper, what is kept,
// the greeting's pictures, what changed after it, the worker, the settings. Usage: node phone-plan.test.js <built stage>
const assert = require('assert'), crypto = require('crypto'), fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), { EventEmitter } = require('events');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), app = path.join(__dirname, '../../apps/cluster_redline');
const M = require(path.join(__dirname, '../../native/redline-lead/messages')), PP = require(root + '/phone-plan'), PM = require(root + '/phone-message'), GO = require(root + '/greeting-overlay'), G = require(root + '/driver-greeting'), B = require(root + '/briefing'), D = require(root + '/display-config'), P = require(root + '/policy');
const F = JSON.parse(fs.readFileSync(path.join(__dirname, 'phone-plan.json'), 'utf8')), T0 = F[0].f, at = (h, m, d) => T0 + ((d || 0) * 24 + h) * 3600000 + (m || 0) * 60000, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-')), copy = (o) => JSON.parse(JSON.stringify(o)), shot = (n, cv) => { if (process.env.SHOT_PLAN) fs.writeFileSync(process.env.SHOT_PLAN + '-' + n + '.png', cv.png()); };
(async () => {
    // the helper: opened with the phone's key, handed on, in the log only how many
    {
        const got = [], m = new M.Messages((x) => got.push(x)); m.sync(true, tmp, false, true);
        const seal = (o, k) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', k || m.key, iv); return Buffer.concat([iv, c.update(JSON.stringify(o)), c.final(), c.getAuthTag()]).toString('base64'); };
        assert(m.take(seal({ id: '1', app: 'plan', plan: F })).ok); assert.deepStrictEqual(got, [{ t: 'plan', days: F }]); assert.strictEqual(m.count, 0, 'not a message'); assert(m.take(seal({ id: '2', plan: [] })).ok); assert.deepStrictEqual(got[1].days, []);
        assert(m.take(seal({ id: '3', plan: [null, { f: 1 }, { f: 1, t: 2, l: [null, { e: 'x' }, { h: 5, e: 3, s: 'a\u0000b' }] }] })).ok); assert.deepStrictEqual(got[2].days, [{ f: 1, t: 2, l: [{ h: '', e: 3, s: 'ab' }] }]);
        assert.strictEqual(m.take(seal({ id: '4', plan: F }, crypto.randomBytes(32))).error, 'key'); const log = fs.readFileSync(path.join(tmp, M.LOG), 'utf8'); assert(/schedule, days 8, events/.test(log) && !/팀|회의/.test(log));
    }
    // kept for the next start, readable by the app only; what is over is left out; days later still today's
    {
        const p = new PP.Plan(tmp); assert.strictEqual(p.view(at(8)), null); p.set(F, at(7), 0); await wait(80);
        const f = path.join(tmp, PP.FILE); assert.strictEqual(fs.statSync(f).mode & 0o777, 0o600); const q = new PP.Plan(tmp);
        assert.deepStrictEqual(q.view(at(8)), { rows: [{ h: '10:30', s: '팀 회의' }, { h: '19:00', s: '저녁 약속' }], more: 1 }); assert.deepStrictEqual(q.view(at(12)), { rows: [{ h: '19:00', s: '저녁 약속' }, { h: '', s: '크리스마스 이브' }], more: 0 });
        assert.deepStrictEqual(q.view(at(6, 0, 2)), { rows: [{ h: '~07:00', s: '야간 근무' }], more: 0 }); assert.strictEqual(q.view(at(8, 0, 2)), null, 'nothing left'); assert.strictEqual(q.view(at(8, 0, 9)), null, 'older than its days'); assert.deepStrictEqual(q.status(at(8)), { at: at(7), left: 3 });
        q.set('x', 0, 0); assert(q.view(at(8)), 'not a list: the old one stays'); q.set([], at(8), 0); await wait(50); assert(!fs.existsSync(f) && !q.view(at(8)), 'switched off on the phone: deleted');
        fs.writeFileSync(f, '{'); assert.strictEqual(new PP.Plan(tmp).view(at(8)), null); fs.unlinkSync(f); new PP.Plan(null).set(F, 0, 0);
    }
    // after the greeting: only what differs from what it showed, once, 6 s, waiting for other things at most a minute
    {
        const p = new PP.Plan(null), n = copy(F); p.set(F, at(7), 0); p.greeted(at(8), 1000); p.set(copy(F), at(8), 40000); assert.strictEqual(p.tell(40000), null, 'the same: nothing');
        p.set(F, at(11, 45), 50000); assert.strictEqual(p.tell(50000), null, 'one that is over meanwhile is no change');
        p.greeted(at(8), 60000); n[0].l.splice(1, 0, { h: '14:00', e: at(15), s: '치과 예약' }); p.set(n, at(8), 70000); assert.strictEqual(p.tell(70000, true), null); assert.strictEqual(p.tell(80000, true), null);
        assert.deepStrictEqual(p.tell(81000), { kind: 'plan', first: false, row: { h: '14:00', s: '치과 예약' }, more: 0 }); p.tell(82950); p.tell(83000, true); p.tell(90000, true); assert(p.tell(90100)); assert(p.tell(93000)); assert.strictEqual(p.tell(94200), null, '6 s in all'); assert.strictEqual(p.tell(95000), null);
        p.greeted(at(8), 100000); p.set(F, at(8), 110000); assert.deepStrictEqual(p.tell(110000).row, { h: '10:30', s: '팀 회의' }, 'one gone: what is next'); p.greeted(at(8), 120000); assert.strictEqual(p.tell(120000), null, 'the greeting itself shows it');
        const none = copy(F); none[0].l = []; p.set(none, at(8), 121000); assert.strictEqual(p.tell(121000).row, null); p.greeted(at(8), 200000); p.set(F, at(8), 200000 + PP.NEWS_AFTER_MS + 1); assert.strictEqual(p.tell(900000), null, 'long after the start: only kept');
        const q = new PP.Plan(null); q.set(F, at(7), 0); assert.strictEqual(q.tell(0), null, 'no greeting before'); const r = new PP.Plan(null); r.greeted(at(8), 0); r.set(F, at(8), 100); assert.deepStrictEqual([r.tell(100).first, r.tell(100).more], [true, 2], 'the very first list'); r.greeted(at(8), 200); r.set(n, at(8), 300); for (let t = 300; t < 61000; t += 500) r.tell(t, true); assert.strictEqual(r.tell(61000), null, 'a minute later: dropped');
    }
    // the greeting: 8 s with it, driving off as before; the words, the briefing and the rows on one layer inside the HUD the driver sees
    {
        const run = (move) => { G.reset(); G.setEnabled(true); G.setOptions(true, true); G.setBrief(true); G.driver('A', true, 0); G.engine(0, true, 0, 'P'); let n = 0; for (let t = 1000; t < 20000; t += 100) { G.engine(800, true, t, 'P'); if (move === t) G.moving(); const g = G.read(true, t); if (g) { n += 100; if (g.brief) { G.planned(); G.briefed(t); } } } G.reset(); return n; };
        assert.deepStrictEqual([run(), run(4000)], [8000, 5000]);
        const brief = B.of({ outside: 6, tyrePressure: { FL: 2.5, FR: 2.5, RL: 2.5, RR: 2.5 }, batteryVoltage: 12.6 }, P.settings({})), plan = { rows: [{ h: '10:30', s: '팀 회의' }, { h: '', s: '아주 긴 제목의 일정이 있으면 끝을 줄여서 한 줄에 보여 줍니다 정말로' }], more: 3 }, V = D.HUD_VIEW;
        const empty = (cv, c) => { for (let y = 0; y < cv.h; y++) for (const x of [0, cv.w - 1]) assert.strictEqual(cv.d[(y * cv.w + x) * 4 + 3], c, 'clear of the sides'); };
        for (const v of [{ name: '홍길동', brief, plan }, { name: '홍길동', plan }]) {
            const made = [], cl = { image(o) { made.push(o); return made.length; }, set() {}, pixels(r, x, p) { this.up = (this.up || 0) + 1; assert.strictEqual(p.length, made[r - 1].iw * made[r - 1].ih * 4); }, drop() {} };
            const h = new GO.GreetingOverlay(cl), c = new GO.GreetingOverlay(cl, 'map'); h.tick(v); h.tick(copy(v)); c.tick(v); assert.strictEqual(cl.up, 2, 'drawn once'); assert(made[0].y >= V.y && made[0].y + made[0].h <= V.y + V.h); assert(made[1].y >= 0 && made[1].y + made[1].h <= 480);
            h.tick(Object.assign({}, v, { plan: { rows: [plan.rows[0]], more: 0 } })); assert.strictEqual(cl.up, 3, 'another list: drawn again'); h.tick({ name: '홍길동' }); assert.strictEqual(made[2].h, GO.H);
            const a = GO.draw(v.name, false, null, null, v.brief, plan); empty(a, 0); shot(v.brief ? 'hud' : 'hud-only', a); shot(v.brief ? 'cluster' : 'cluster-only', GO.drawCluster(v.name, false, null, null, v.brief, plan));
        }
        // what changed: the message layer, where the caller is
        const v = { kind: 'plan', first: false, row: { h: '14:00', s: '치과 예약' }, more: 1 }, im = PM.draw(v); shot('news', im); empty(im, 0); assert.deepStrictEqual([im.w, im.h], [PP.NEWS.w, PP.NEWS.h]); shot('none', PM.draw({ kind: 'plan', row: null }));
        const r = PM.rectOf(v, {}), c = D.msgRect({}, 'MsgCall'); assert.deepStrictEqual([r.x, r.w, r.y], [c.x, c.w, c.y]); const k = PM.coverOf(v, {}); assert(k.y <= r.y && k.y + k.h >= r.y + r.h && k.x <= r.x && k.x + k.w >= r.x + r.w);
    }
    // the worker: the list comes from the helper's line, shows with the next engine start on both displays; not with the setting off
    for (const off of [null, { greetPlan: 'off' }, { hudMsg: 'off' }]) {
        const box = await start(Object.assign({ hudMsg: 'on' }, off)); await box.tick(500); box.event({ t: 'plan', days: today() }); await box.tick(550);
        for (let t = 600; t < 1500; t += 50) await box.rpm(0, t); for (let t = 1500; t < 9400; t += 50) await box.rpm(3200, t);
        const s = box.shown.filter((v) => v.plan); if (off) assert.strictEqual(s.length, 0); else { assert(s.length > 200, 'the HUD and the cluster, 8 s'); assert.deepStrictEqual(s[0].plan, { rows: [{ h: '10:30', s: '팀 회의' }], more: 0 }); }
        for (let t = 9400; t < 10000; t += 50) await box.rpm(3200, t); box.event({ t: 'plan', days: today('새 약속') }); for (let t = 10000; t < 17000; t += 50) await box.rpm(3200, t);
        const n = box.message.filter((v) => v && v.kind === 'plan'); if (off) assert.strictEqual(n.length, 0); else { assert(n.length >= 115 && n.length <= 122, 'the change, 6 s: ' + n.length); assert.strictEqual(n[0].row.s, '새 약속'); assert.strictEqual(box.message[box.message.length - 1], null); }
        box.stop();
    }
    // the settings: in the driver's setup; Off forgets the kept list, as does Phone messages Off
    {
        const { SettingsPage, favKeys } = require(root + '/settings-ui'), { Canvas } = require(root + '/kit/canvas'), spec = require(root + '/kit/app-spec.json'), vals = {}; spec.settings.forEach((x) => { vals[x.key] = x.default; });
        assert(favKeys([]).includes('greetPlan') && !favKeys([]).includes('planClearAt')); assert.deepStrictEqual([P.settings({}).greetPlan, P.settings({ greetPlan: 'off' }).greetPlan, P.settings({ planClearAt: 5 }).planClearAt], ['on', 'off', 5]);
        const page = new SettingsPage({ schema: spec.settings, get: (k) => vals[k], set: (k, v) => { vals[k] = v; }, onChange() {} }, () => {}, 't'), scr = (n) => { const cv = new Canvas(1600, 520); page.draw(cv, '', { plan: { at: Date.now() - 7200000, left: 2 } }); if (n) shot(n, cv); return (id) => cv.targets.find((t) => t.id === id).run(); };
        vals.driverProfiles = 'on'; page.open = 'driver'; scr('settings-off'); vals.hudMsg = 'on'; scr('settings')('greetPlan-off'); assert(vals.greetPlan === 'off' && vals.planClearAt > 0); vals.planClearAt = 0; scr()('greetPlan-off'); assert.strictEqual(vals.planClearAt, 0); scr()('greetPlan-on'); assert.strictEqual(vals.planClearAt, 0);
        page.open = 'phoneApp'; scr()('msg-off'); assert(vals.hudMsg === 'off' && vals.planClearAt > 0);
    }
    fs.readdirSync(tmp).forEach((f) => fs.unlinkSync(path.join(tmp, f))); fs.rmdirSync(tmp);
    console.log('PASS: the phone\'s schedule (1.6.73, helper 0.15.6, app 1.4): kept, under the greeting on the HUD and the cluster, a change after it once, the settings');
})().catch((e) => { console.error(e); process.exitCode = 1; });

function today(more) { const n = Date.now(), l = [{ h: '10:30', e: n + 3600000, s: '팀 회의' }]; if (more) l.push({ h: '20:00', e: n + 7200000, s: more }); return [{ f: n - 3600000, t: n + 86400000, l }]; }
/** The real worker with a stand-in for the renderer, the car's signals and the helper's connection (as worker-greeting.test.js). */
async function start(set) {
    const CDS = 'de.bmw.infotainment.vehicle.CDS', G2 = require(app + '/driver-greeting'), LH = require(app + '/lead-helper'), config = require(app + '/policy').settings(Object.assign({ hudDesign: 'rl-standard', hudRpmGaugeHidden: true, allHudOutput: 'redline', allClusterOutput: 'stock', sportHudOutput: 'redline', sportClusterOutput: 'stock' }, set));
    let time = 0, timer = null; const feeds = {}, shown = [], message = [], helpers = [];
    class Client extends EventEmitter { constructor() { super(); this.ready = false; this.backend = 'id7'; this.targets = 'map:1088x480,panel:1920x720,hud:800x480'; this.next = 0; } connect() { this.ready = true; this.emit('ready'); } image() { return ++this.next; } pixels() {} set() {} drop() {} close() {} disconnect() {} }
    const painter = { W: 1088, H: 480, draw: () => ({ d: Buffer.alloc(4) }), difference: () => ({ rects: [], pixels: Buffer.alloc(0) }) };
    class Helper extends LH.LeadHelper { constructor(f, c) { super(f, c, () => new EventEmitter()); helpers.push(this); } sync() {} send() { return false; } }
    const real = require(app + '/phone-message');
    const now = Date.now, wall = now(); Date.now = () => wall + time;   // the greeting goes by the wall clock
    const box = { module: { exports: {} }, Buffer, Date, require: (name) => {
        if (name === 'fs') return Object.assign({}, fs, { readFileSync: (f) => { if (/manifest\.json$/.test(f)) throw new Error('none'); return JSON.stringify({ id: 'cluster-render', version: '0.4.0' }); }, writeFileSync() {}, renameSync() {} });
        if (name === 'path') return path; if (name === './cluster_render_client') return { ClusterRender: Client }; if (name === './draw') return painter;
        if (name === './hud-compose') return Object.assign({}, painter, { W: 800, H: 480, fullTarget: true });
        if (name === './turn-overlay') return { TurnOverlay: class { tick() {} hide() {} close() {} status() { return {}; } } };
        if (name === './greeting-overlay') return { GreetingOverlay: class { tick(v) { if (v) shown.push(v); return !!v; } close() {} } };
        if (name === './lead-helper') return Object.assign({}, LH, { LeadHelper: Helper });
        if (name === './phone-message') return Object.assign({}, real, { MessageOverlay: class { tick(v) { message.push(v || null); return !!v; } close() {} } });
        return require(app + '/' + name.slice(2)); }, process: { hrtime: () => [Math.floor(time / 1000), Math.floor((time % 1000) * 1e6)], once() {}, removeListener() {} }, setTimeout: (fn) => { timer = fn; return 1; }, clearTimeout: () => { timer = null; }, console };
    vm.runInNewContext(fs.readFileSync(app + '/worker.js', 'utf8'), box, { filename: 'worker.js' }); G2.reset(); G2.setEnabled(true);
    const w = box.module.exports.start({ dataDir: null, app: new EventEmitter(), settings: { get: (k) => config[k] }, log: { warn() {}, info() {} }, signals: { hasNative: () => true, loadConfig: () => { throw new Error('absent'); }, watch: (i, n, h) => { feeds[i] = h; return Promise.resolve({ available: true, shutdown() {} }); } } });
    const tick = async (t) => { time = t; const fn = timer; timer = null; fn(); for (let i = 0; i < 5; i++) await Promise.resolve(); }; let named = false;
    return { tick, shown, message, event: (m) => helpers.filter((h) => h.onEvent).forEach((h) => h.onEvent(m)), rpm: async (v, t) => { if (!named) { named = true; G2.driver('홍길동', false); } feeds[CDS].statusEngineSpeed2({ actualValueRPMEngineCrankshaft: v }); await tick(t); }, stop: () => { w.stop(); G2.reset(); Date.now = now; } };
}
