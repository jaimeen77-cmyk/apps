'use strict';
// Host-only: the Korean edition of Blind Spot (szs_blindspot_ko, 사각지대 카메라, from SzymonStach19/szs-blindspot).
// Builds the Store package as the head unit does (tools/store-build.js, no SDK), inspects it, runs its translator on
// every line the app draws, and draws the app's page in several states with nothing left in English.
const assert = require('assert'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const { build } = require('../tools/store-build');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'blindspot-ko-test-'));
const HANGUL = /[가-힣]/;
const ID = 'szs_blindspot_ko', TEMPLATE = 'szs_blindspot';

const source = JSON.parse(fs.readFileSync(path.join(root, 'apps', TEMPLATE, 'app.json'), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'localization/szs_blindspot.ko.json'), 'utf8'));
const tool = JSON.parse(fs.readFileSync(path.join(root, 'native/szs-sidecam/package/component.json'), 'utf8'));

// the Store listing, its entry and the video program's
assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(root, 'store/apps', ID, 'app.json'), 'utf8')), { id: ID, version: source.version });
const repo = JSON.parse(fs.readFileSync(path.join(root, 'mgu-repo.json'), 'utf8'));
const entry = repo.components.find((c) => c.id === ID), sidecam = repo.components.find((c) => c.id === 'szs-sidecam');
assert.strictEqual(entry.version, source.version);
assert.strictEqual(entry.path, 'store/apps/' + ID);
assert.ok(entry.title.indexOf('(한국어)') > 0);
assert.deepStrictEqual(entry.mguHmi, ['ID7']);
assert.deepStrictEqual(source.storeMguHmi, ['ID7']);
assert.deepStrictEqual(entry.build.args.slice(-4), ['--language', 'ko', '--source', 'apps/' + TEMPLATE]);
assert.ok(entry.build.shared.indexOf('apps/' + TEMPLATE) >= 0);
// as upstream's mgu-repo.json asks, and the video program as it is in native/
assert.deepStrictEqual(entry.requires, { 'mgu-deploy': '0.7.17', 'idrive7-renderd': '2.1.7', 'mgu-inputgate': '1.0.0', 'cluster-render': '0.9.2', 'szs-sidecam': tool.version });
assert.strictEqual(sidecam.kind, 'tool'); assert.strictEqual(sidecam.version, tool.version);
assert.strictEqual(sidecam.path, 'native/szs-sidecam/package'); assert.deepStrictEqual(sidecam.mguHmi, ['ID7']);
tool.files.forEach((f) => assert.ok(fs.statSync(path.join(root, 'native/szs-sidecam/package', f.path)).isFile(), 'sidecam ' + f.path));
assert.ok(fs.statSync(path.join(root, 'native/szs-sidecam/src/ask.h')).isFile(), 'the GPL program comes with its source');

// the Korean edition's change in pages.js: a status line is translated before it is measured and cut
const pages = fs.readFileSync(path.join(root, 'apps', TEMPLATE, 'pages.js'), 'utf8');
assert.ok(pages.indexOf("const { t: tr } = require('./kit/i18n');") > 0);
assert.ok(pages.indexOf('    let t = tr(String(s));') > 0, 'fit translates first');

// the package, as the head unit builds it
const file = build({ template: TEMPLATE, id: ID, version: source.version, language: 'ko',
    dir: 'store/apps/' + ID, source: 'apps/' + TEMPLATE, out: path.join(temp, 'out') });
const stage = path.join(temp, 'installed'); fs.mkdirSync(stage);
cp.execFileSync('tar', ['-xzf', file, '-C', stage]);
const pkgDir = path.join(stage, 'package'), js = path.join(pkgDir, 'javascript');
const pkg = require(path.join(pkgDir, 'package.json'));
assert.strictEqual(pkg.name, ID);
assert.strictEqual(pkg.version, source.version);
assert.deepStrictEqual(pkg.mguHmi, ['ID7']);
assert.strictEqual(pkg.mguAppStartType, 'autostart', 'starts with the car, as upstream');
assert.strictEqual(pkg.displayName, '사각지대 카메라');
assert.ok(HANGUL.test(pkg.description));
for (const rel of ['LICENSE.MIT', 'javascript/NOTICE', 'javascript/LICENSE', 'javascript/app.js', 'javascript/link.js',
    'javascript/kit/fonts/korean.json', 'javascript/kit/fonts/OFL-NotoSansKR.txt']) {
    assert.ok(fs.statSync(path.join(pkgDir, rel)).isFile(), 'missing ' + rel);
}
assert.ok(!fs.existsSync(path.join(pkgDir, 'node_modules')), 'no SDK in a host build');
assert.ok(!fs.existsSync(path.join(js, 'kit/fonts/cjk.json')), 'no Chinese atlas beside the Korean one');
fs.readdirSync(path.join(root, 'apps', TEMPLATE)).filter((f) => f.endsWith('.js')).forEach((f) => assert.ok(
    fs.readFileSync(path.join(js, f === 'main.js' ? 'app.js' : f)).equals(fs.readFileSync(path.join(root, 'apps', TEMPLATE, f))), f + ' from apps/' + TEMPLATE));
// the video program knows the app by the name it says hello with, not by its package name
assert.ok(fs.readFileSync(path.join(js, 'app.js'), 'utf8').indexOf("app: 'szs_blindspot'") > 0, 'hello as upstream');
const application = JSON.parse(fs.readFileSync(path.join(pkgDir, 'rhmiData/application.json'), 'utf8'));
assert.strictEqual(application.application.name, ID, 'its own app beside the original');
const fontsJs = fs.readFileSync(path.join(js, 'kit/fonts.js'), 'utf8'), recordJs = fs.readFileSync(path.join(js, 'kit/record.js'), 'utf8');
assert.ok(fontsJs.indexOf("name = 'korean'") > 0 && fontsJs.indexOf('PIECE_H') > 0, 'fonts.js: Korean atlas in pieces');
assert.ok(recordJs.indexOf('fonts.piece(') > 0, 'record.js sends the pieces');
assert.ok(fs.readFileSync(path.join(js, 'kit/i18n.js')).equals(fs.readFileSync(path.join(root, 'tools/spotify-i18n.js'))), 'i18n.js');

// the template carries this repository's catalog (a catalog change needs tools/prepare-blindspot.py template)
const locale = require(path.join(js, 'kit/locale.json'));
assert.strictEqual(locale.language, 'ko');
assert.deepStrictEqual(locale.strings, catalog.strings, 'template strings are stale: run tools/prepare-blindspot.py template');
assert.deepStrictEqual(locale.rules, catalog.rules, 'template rules are stale: run tools/prepare-blindspot.py template');

// the car's own menus: title, button, settings
const spec = require(path.join(js, 'kit/app-spec.json'));
spec.screens.forEach((s) => (s.buttons || []).forEach((b) => assert.ok(HANGUL.test(b[1]), 'button ' + b[1])));
spec.settings.forEach((s) => {
    assert.ok(HANGUL.test(s.label), 'setting ' + s.label);
    (s.options || []).forEach((o) => assert.ok(HANGUL.test(o[1]), 'option ' + o[1]));
});
assert.deepStrictEqual(spec.settings.map((s) => [s.key, s.default]), source.settings.map((s) => [s.key, s.default]));
const strings = require(path.join(pkgDir, 'rhmiData/variantGroups/Common/texts/ko_KR.json'));
['사각지대 카메라', '설정', '깜빡이 켜면 카메라', '운전자 프로필', '거울처럼 좌우 반전', '깜빡이 끈 뒤', '2초 더', '켜지는 속도', '30 km/h부터', '카메라 준비',
    '주행 내내 준비 (더 빠름)'].forEach((s) => assert.ok(Object.values(strings).indexOf(s) >= 0, 'HMI string ' + s));

// the composite lines
const { t } = require(path.join(js, 'kit/i18n'));
assert.strictEqual(t('on (after 0.6 s)'), '켜짐 (0.6초 걸림)');
assert.strictEqual(t('still the picture of the rear camera'), '아직 뒤 카메라 영상');
assert.strictEqual(t('1280 × 480, 30 fps'), '1280 × 480, 30 fps');

// the page in every state: every line it draws is Korean (units and BMW's names aside)
const { Canvas } = require(path.join(js, 'kit/canvas'));
const P = require(path.join(js, 'pages')), cfg = require(path.join(js, 'config'));
const left = new Set(), drawn = Canvas.prototype.text;
Canvas.prototype.text = function (s, x, y, size, c, o) {
    if (!(o && o.literal)) {
        const k = t(String(s));
        if (/[A-Za-z]/.test(k.replace(/km\/h|fps|BMW|Turn View|\b[DRPNM]\b/g, ''))) left.add(String(s) + ' -> ' + k);
    }
    return drawn.apply(this, arguments);
};
const act = new Proxy({}, { get: () => () => {} });
const base = { act, cfg, now: { side: null, why: 'idle', test: false }, turn: null, turnSeen: true, speed: 0, stage: 'P', active: true, program: true,
    cam: { phase: 'ready' }, state: { map: 'hidden' }, view: { zoom: 100, across: 0, down: 50 }, mirror: false };
const states = [{}, { now: { side: 'left', why: 'turn', test: false }, turn: 'left', speed: 92, stage: 'D', cam: { phase: 'on', tookMs: 640 }, state: { shown: true, size: '1280x480', fps: 30, map: 'shown' } },
    { now: { side: 'right', why: 'test', test: true }, turn: 'both', cam: { phase: 'on', tookMs: 410 }, state: { shown: true, size: '1280x480', fps: 30, map: 'shown' } },
    { now: { side: 'left', why: 'test', test: true }, cam: { phase: 'on' }, state: { shown: false, packets: 5, camera: 'two', map: 'waiting' } },
    { now: { side: 'left', why: 'test', test: true }, state: { packets: 0, map: 'hidden' } },
    { program: false }, { turnSeen: false, stage: null }, { active: false, own: true }, { active: false }, { stage: 'R' },
    { cam: { phase: 'asking' }, state: { map: 'blocked' }, stage: 'D' }, { cam: { phase: 'starting' } }, { cam: { phase: 'crash' } }, { cam: { phase: 'other' } },
    { cam: { phase: 'refused' } }, { cam: { phase: 'none' } }, { cam: { phase: 'idle' } }, { cam: { phase: 'idle' }, program: false }]
    .concat(Object.keys(P.TEXTS.fault).map((f) => ({ cam: { phase: 'parking' }, state: { fault: f } })));
states.forEach((v, i) => {
    const cv = new Canvas(1600, 520);
    P.draw(cv, { accent: '#4d9fff', text: '#ffffff' }, Object.assign({}, base, v));
    if (process.env.BLINDSPOT_SHOTS) fs.writeFileSync(path.join(process.env.BLINDSPOT_SHOTS, 'state-' + i + '.png'), cv.png());
});
Canvas.prototype.text = drawn;
assert.deepStrictEqual([...left], [], 'drawn in English');
// the GPU path (the car draws through the renderer): the page's Hangul goes in atlas pieces of at most 512 rows
// (the whole Korean atlas does not fit the renderer's shared texture beside other apps) and draws the same page
const rec = require(path.join(js, 'kit/record'));
const r = new rec.Recorder(1600, 520), direct = new Canvas(1600, 520), viaPieces = new Canvas(1600, 520);
P.draw(r, { accent: '#4d9fff', text: '#ffffff' }, Object.assign({}, base, states[1]));
P.draw(direct, { accent: '#4d9fff', text: '#ffffff' }, Object.assign({}, base, states[1]));
const used = Array.from(r.atlases).map((id) => rec.atlasById(id)).filter((f) => f.family === 'korean');
assert.ok(used.length > 1, 'Korean lines use several atlas pieces');
used.forEach((f) => assert.ok(f.atlasH <= 512 && f.alpha.length === f.atlasW * f.atlasH, 'piece of ' + f.atlasH + ' rows'));
rec.play(r.words ? r.words() : r, viaPieces);
const lit = (cv) => { let n = 0; for (let k = 0; k < cv.d.length; k += 4) if (cv.d[k] > 128) n++; return n; };
assert.ok(Math.abs(lit(viaPieces) - lit(direct)) <= lit(direct) * 0.03, 'the recorded page draws as the direct one: ' + lit(viaPieces) + ' vs ' + lit(direct));
// every status word of the page has its Korean
Object.keys(P.TEXTS.cam).forEach((k) => assert.ok(HANGUL.test(t(P.TEXTS.cam[k][0])), 'camera ' + k));
Object.keys(P.TEXTS.fault).forEach((k) => assert.ok(HANGUL.test(t(P.TEXTS.fault[k][1])), 'fault ' + k));
Object.keys(P.TEXTS.seen).forEach((k) => assert.ok(HANGUL.test(t('still the picture of ' + P.TEXTS.seen[k])), 'seen ' + k));

fs.rmSync ? fs.rmSync(temp, { recursive: true, force: true }) : cp.execFileSync('rm', ['-rf', temp]);
console.log('blindspot-ko: passed');
