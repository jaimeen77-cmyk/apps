'use strict';
// MSA value check: built as the Store builds it, run on the package's own kit against fake car signals.
//   node tests/msa_check/msa-check.test.js [folder for the pictures]
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'msa-check-')), pictures = process.argv[2];
const entry = JSON.parse(fs.readFileSync(path.join(repo, 'mgu-repo.json'), 'utf8')).components.find((c) => c.id === 'msa_check');
const spec = JSON.parse(fs.readFileSync(path.join(repo, 'apps/msa_check/app.json'), 'utf8'));
assert.strictEqual(entry.version, spec.version);
const args = entry.build.args.map((a) => a.replace('{id}', entry.id).replace('{version}', spec.version).replace('{dir}', entry.path));
cp.execFileSync('node', [path.join(repo, entry.build.node)].concat(args, ['--out', path.join(tmp, 'out')]), { cwd: repo, stdio: 'pipe' });
cp.execFileSync('tar', ['-xzf', path.join(tmp, 'out', fs.readdirSync(path.join(tmp, 'out'))[0]), '-C', tmp]);
const js = path.join(tmp, 'package/javascript');
const { VALUES, VEHICLE, DRIVING, FES } = require(path.join(js, 'values'));

// read only: no setter, no method and no call that sends, in the package's declaration and in the source
const proxies = JSON.parse(fs.readFileSync(path.join(tmp, 'package/manifest.json'), 'utf8')).proxies;
[VEHICLE, DRIVING, FES].forEach((i) => {
    assert.deepStrictEqual(Object.keys(proxies[i]).sort(), ['attributes', 'instances'], i + ': no methods');
    Object.keys(proxies[i].attributes).forEach((f) => assert(/^r?s$/.test(proxies[i].attributes[f]), i + '.' + f + ': read only'));
});
['main.js', 'values.js', 'screen.js'].forEach((f) => assert(!/setValue|callMethod|signals\.(set|call|proxy)|kit\/diag/.test(fs.readFileSync(path.join(repo, 'apps/msa_check', f), 'utf8')), f + ' sends nothing'));

const { Canvas } = require(path.join(js, 'kit/canvas')), { start } = require(path.join(js, 'screen'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run(absent) {
    let now = new Date(2026, 11, 28, 17, 20, 20).getTime();
    const cars = {}, clicks = {}, texts = [], errors = [], down = [];
    let picture = null, visible = null, loop = null, onShut = null, on = true;
    class Recorded extends Canvas {
        text(value, x, y, size, color, opts) {
            const w = super.text(value, x, y, size, color, opts), left = opts.align === 'right' ? x - w : opts.align === 'center' ? x - w / 2 : x;
            texts.push({ value, left, right: left + w, y });
            return w;
        }
        target(x, y, w, h, fn, id) { clicks[id] = fn; }
    }
    const ctx = {
        app: { on: (name, fn) => { onShut = fn; } }, log: { error: (a, e) => errors.push(e), warn: (e) => errors.push(e) },
        canvas: (w, h) => { texts.length = 0; return new Recorded(w, h); }, hideButton() {}, onLayout() {},
        loop: (name, fps, fn) => { loop = fn; return { stop() {} }; },
        ui: { isVisible: () => on, onVisible: (fn) => { visible = fn; }, onClick: (id, fn) => { clicks[id] = fn; }, image: (name, cv) => { picture = cv; return Promise.resolve(); } },
        signals: { watch: (iface, instance, handlers) => {
            assert.strictEqual(instance, '1'); cars[iface] = handlers;
            if (absent === 'throws') return Promise.reject(new Error('no config'));
            return Promise.resolve({ available: !absent, shutdown: () => down.push(iface) });
        } },
    };
    const app = await start(ctx, { now: () => now });
    await app.watching; await wait(5);
    return { app, cars, clicks, errors, down, texts: () => texts.map((t) => t.value), spots: () => texts, step: async (ms) => { now += ms; await loop(); await wait(2); },
        show: async (v) => { on = v; visible('MAIN', v); await wait(2); }, end: () => onShut(), save: (name) => pictures && fs.writeFileSync(path.join(pictures, name), picture.png()) };
}
(async () => {
    // a car that has all of it: names and numbers both understood
    let t = await run(false);
    assert(t.texts().includes('읽는 중') && t.texts().includes('기다리는 중'));
    t.cars[DRIVING].backchannelDrivingmodeDxp({ statusMSAAvailability: 'MSA_VERFUEGBAR', statusMSASetting: 1 });
    t.cars[VEHICLE].statusPushButtonMSA2({ statusFunctionMSA: 'MSA_AKTIVIERT' });
    t.cars[FES].statusFESDriveStrategy({ statusECOFunctionMSADrivingExperience: 0 });
    await t.step(0);
    ['지원함', '가능 (1)', '켜짐 (1)', '아니요 (0)', '아직 바뀐 값이 없습니다'].forEach((w) => assert(t.texts().includes(w), w + ' of ' + t.texts()));
    for (const v of [0, 1, 0, 1]) {
        await t.step(10000);
        t.cars[VEHICLE].statusPushButtonMSA2({ statusFunctionMSA: v }); t.cars[VEHICLE].statusPushButtonMSA2({ statusFunctionMSA: v });
        t.cars[DRIVING].backchannelDrivingmodeDxp({ statusMSAAvailability: 1, statusMSASetting: v });
    }
    await t.step(0);
    assert.strictEqual(t.app.values.changes.length, 7, 'the last seven; a repeated value is not a change');
    assert(t.texts().includes('버튼 상태  켜짐 → 꺼짐') && t.texts().includes('17:21:00'));
    t.spots().forEach((s) => assert(s.left >= 38 && s.right <= 1562.5, 'inside the page: ' + s.value));
    t.spots().filter((s) => s.left >= 1150 && s.y > 150).forEach((s) => assert(s.right <= 1540, 'inside the changes: ' + s.value));
    t.spots().filter((s) => s.left < 602 && s.y > 100).forEach((s) => assert(s.right <= 566, 'left of the values: ' + s.value));
    t.save('supported.png');
    await t.show(false); t.cars[VEHICLE].statusPushButtonMSA2({ statusFunctionMSA: 0 }); await t.show(true);
    assert(t.texts().includes('꺼짐 (0)'), 'a change while hidden is there when shown again');
    t.clicks.clear(); await t.step(0); assert(t.texts().includes('아직 바뀐 값이 없습니다'));
    t.clicks.BTN_CLEAR();
    assert.deepStrictEqual(t.errors, []); t.end(); assert.strictEqual(t.down.length, 3, 'every watch ended');

    // it says no
    t = await run(false); t.cars[DRIVING].backchannelDrivingmodeDxp({ statusMSAAvailability: 0, statusMSASetting: 3 }); await t.step(0);
    ['지원 안 함', '불가 (0)', '빈 값 (3)'].forEach((w) => assert(t.texts().includes(w), w)); t.end();
    // there, but only the button's state comes; empty and unknown values do not count as yes
    t = await run(false); t.cars[VEHICLE].statusPushButtonMSA2({ statusFunctionMSA: 1 }); t.cars[VEHICLE].statusPushButtonMSA2(null); await t.step(10001);
    ['값이 안 옴', '안 옴', '켜짐 (1)', '버튼 상태는 읽고 있습니다.'].forEach((w) => assert(t.texts().includes(w), w)); t.save('no-value.png');
    t.cars[DRIVING].backchannelDrivingmodeDxp({ statusMSAAvailability: 2, statusMSASetting: 'NEU' }); await t.step(0);
    ['값이 안 옴', '모르는 값 (2)', '모르는 값 (NEU)'].forEach((w) => assert(t.texts().includes(w), w)); t.end();
    // no such service, or no description of it in this car
    for (const how of [true, 'throws']) {
        t = await run(how); await t.step(10001);
        assert.strictEqual(t.texts().filter((x) => x === '서비스 없음').length, VALUES.length); assert(t.texts().includes('버튼 상태도 오지 않습니다.')); t.end();
    }
    cp.execFileSync('rm', ['-rf', tmp]);
    console.log('PASS: MSA value check reads only, tells yes / no / nothing apart, keeps the order of changes');
})().catch((e) => { console.error(e); process.exit(1); });
