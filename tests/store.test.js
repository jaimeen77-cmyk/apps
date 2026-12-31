'use strict';
// Host-only integration: actual repo-tree parser when MGU_STORE_UPDATER_JS is set.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const vm = require('vm');
const { build } = require('../tools/store-build');
const ROOT = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'jam-store-test-'));
const sourceCopy = fs.mkdtempSync(path.join(ROOT, '.store-test-'));
function entries(archive) { return cp.execFileSync('tar', ['-tzf', archive], { encoding: 'utf8' }).trim().split('\n'); }
function read(archive, name) { return cp.execFileSync('tar', ['-xOzf', archive, name]); }
function json(archive, name) { return JSON.parse(read(archive, 'package/' + name)); }
function copy(from, to) { fs.mkdirSync(to, { recursive: true }); fs.readdirSync(from).forEach((n) => { const a = path.join(from, n), b = path.join(to, n); if (fs.statSync(a).isDirectory()) copy(a, b); else fs.copyFileSync(a, b); }); }
function checkPackage(file, id, version, start, language, named) {
    const names = entries(file);
    assert(!names.some((n) => /(^|\/)node_modules\//.test(n) || /(^|\/)oap-sdk\//.test(n)), 'published/build output must contain no SDK');
    const p = json(file, 'package.json');
    assert.strictEqual(p.name, id); assert.strictEqual(p.version, version);
    // The package's head units are the listing's (mgu-repo.json mguHmi): an app that names its own (storeMguHmi:
    // Parked Games, the GIF player: iDrive 7 only) or both; a copy built under another id (a test's alias) as its source
    const listing = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'mgu-repo.json'), 'utf8')).components;
    const own = listing.find((c) => c.id === id) || listing.filter((c) => id.indexOf(c.id) === 0).sort((a, b) => b.id.length - a.id.length)[0];
    assert.deepStrictEqual(p.mguHmi, own && Array.isArray(own.mguHmi) ? own.mguHmi : ['ID7', 'ID8'], id + ': head units as listed'); assert.strictEqual(p.mguLocalOnly, true); if (/^cluster_redline/.test(id)) assert.strictEqual(p.mguInternet, true, id + ': the lyrics need the Store\'s internet (1.6.45)');
    assert.strictEqual(p.mguAppStartType || 'manually', start);
    assert.strictEqual(json(file, 'javascript/kit/locale.json').language, language);
    const title = json(file, 'rhmiData/variantGroups/Common/texts/en_GB.json')['SID_' + id.toUpperCase() + '_TITLE'];
    // (1.5.1) a name given with --title (HUD Redline, both editions) is shown as given; else the chosen language's
    if (named) assert.strictEqual(title, named, 'RHMI title as given'); else assert.strictEqual(/[가-힣]/.test(title), language === 'ko', 'RHMI title must use the chosen language');
    const spec = json(file, 'javascript/kit/app-spec.json');
    assert.strictEqual(spec.id, id);
    if (id.indexOf('cluster_redline') === 0) {
        const runtime=read(file,'package/javascript/kit/mgu.js').toString('utf8');
        assert(runtime.includes('// Jam custom settings isolation v1')&&runtime.includes('setMany(changes)'), 'Store template must carry custom-settings isolation and batched persistence');
        assert(names.includes('package/javascript/retained-scene.js')&&names.includes('package/javascript/render-state.js'),'Store source build must include retained-render helpers');
        assert.strictEqual(spec.settings.find((s) => s.key === 'displayTarget').default, 'map');
        assert.strictEqual(spec.settings.find((s) => s.key === 'widgetScale').default, 80);
        assert(!spec.settings.some((s) => ['gearPrefix', 'redlineRpm', 'maxRpm', 'torqueScale', 'powerScale'].includes(s.key)));
        assert.strictEqual(spec.settings.find((s) => s.key === 'appEnabled').default, true);
        assert(!spec.settings.some((s) => s.key === 'frameRate'));
    }
    const app = json(file, 'rhmiData/application.json').application;
    assert.strictEqual(app.name, id); assert.strictEqual(app.version, version);
    const icon = 'package/rhmiData/variantGroups/Common/images/' + app.entryPoints[0].icon;
    assert(names.includes(icon), 'RHMI icon reference must exist after id aliasing');
    return app.uuid;
}
function optionsFor(args) {
    const result = {};
    for (let i = 0; i < args.length; i += 2) result[args[i].slice(2)] = args[i + 1];
    return result;
}
async function checkSettingsEntry(file, id, version) {
    // Run the installed package's entry point and real painter, not the source
    // preview. Stub only the vehicle bridge and background worker.
    const stage = path.join(temp, id + '-entry'); fs.mkdirSync(stage);
    cp.execFileSync('tar', ['-xzf', file, '-C', stage]);
    const js = path.join(stage, 'package/javascript');
    const spec = JSON.parse(fs.readFileSync(path.join(js, 'kit/app-spec.json')));
    const { Canvas } = require(path.join(js, 'kit/canvas'));
    const { t, getLanguage } = require(path.join(js, 'kit/i18n'));
    const values = { frameRate: 60 }, handlers = {}, listeners = [], labels = [];
    spec.settings.forEach((s) => { values[s.key] = s.default; });
    const settings = { schema: spec.settings, get: (k) => values[k],
        set(k, v) { values[k] = v; listeners.forEach((fn) => fn(k)); },
        onChange(fn) { listeners.push(fn); } };
    const original = Canvas.prototype.text;
    Canvas.prototype.text = function (value) { labels.push(t(value)); return original.apply(this, arguments); };
    let start, frames = 0;
    const ctx = {
        spec, settings, dataDir: stage, log: { error(e) { throw e; } },
        canvas: (w, h) => new Canvas(w, h),
        ui: { text: async () => {}, image: async (name) => { assert.strictEqual(name, 'MAIN_GFX'); frames++; },
            onClick: (name, fn) => { handlers[name] = fn; } },
        onTap() {}, onTab() {}, onLayout() {}, loop() {},
    };
    try {
        const box = { require(name) {
            if (name === './kit/mgu') return { run(impl) { assert.strictEqual(impl.settingsUI,'custom');start = impl.start(ctx); } };
            if (name === './worker') return { start() { return { stop() {} }; } };
            return name[0] === '.' ? require(path.join(js, name)) : require(name);
        } };
        vm.runInNewContext(fs.readFileSync(path.join(js, 'app.js'), 'utf8'), box, { filename: 'installed-app.js' });
        await start;
        assert(frames > 0, 'installed entry must show the new settings immediately');
        assert.strictEqual(spec.version, version);
        // (1.6.111) a new install opens on the first setup helper, once; left by its tab, Basic's rows
        assert(labels.includes(t('First setup helper'))||labels.includes('처음 설정 도우미'), 'a new install: the first setup helper');
        { const was=frames;handlers.BTN_BASIC();for(const end=Date.now()+1000;frames===was&&Date.now()<end;)await new Promise(resolve=>setTimeout(resolve,5)); }
        for (const text of ['Basic settings', 'HUD display setting', 'NAV display setting']) assert(labels.some((label) => label.toLowerCase() === t(text).toLowerCase()), text);
        assert(labels.includes('Car settings')||labels.includes('차량 설정'), 'Basic: Car settings (1.7.74)');
        // (1.4.54) the cluster settings are a hidden menu in the Korean edition (three presses on HUD); the English one shows them
        assert.strictEqual(labels.some((label) => label.toLowerCase() === t('CLUSTER display setting').toLowerCase()), false, 'CLUSTER tab: hidden in both editions (1.5.59: English as Korean)');
        assert(labels.includes('v' + version), 'visible version must match the installed package');
        assert(!handlers.BTN_SETTINGS, 'entry must not show the old status page and Settings button');
        labels.length = 0; const before=frames;handlers.BTN_HUD();
        const deadline=Date.now()+1000;while(frames===before&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,5));
        assert(frames>before,'coalesced installed UI must deliver its next frame');
        assert(labels.includes(t('All modes common'))||labels.includes('모든 모드 공통'), 'installed HUD tab must be wired');
        assert(!spec.settings.some((s) => s.key === 'frameRate'), 'saved 60fps must not recreate the old menu');
    } finally { Canvas.prototype.text = original; }
}
(async () => {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'mgu-repo.json')));
    let sourceParser;
    if (process.env.MGU_STORE_UPDATER_JS) {
        sourceParser = require(path.join(process.env.MGU_STORE_UPDATER_JS, 'sources'));
        const catalog = await sourceParser.repoCatalog((name) => Promise.resolve(fs.readFileSync(path.join(ROOT, name))), null, 'local');
        assert.deepStrictEqual(catalog.skipped, []);
        assert.deepStrictEqual(catalog.components.map((c) => c.id).sort(), ['cluster_redline', 'cluster_redline_en', 'gif_home_ko', 'idrive_circuit', 'idrive_circuit_en', 'mgu-gif-net', 'mgu-monitor-names', 'msa_check', 'parked_games', 'redline-lead', 'seats-helper', 'seats_easy_access', 'seats_easy_access_ko', 'spotify_ko', 'szs-sidecam', 'szs_blindspot_ko']);
        assert(catalog.components.filter((c) => c.kind === 'app').every((c) => c.script.node === 'tools/store-build.js' && !c.script.network));
        for (const id of ['cluster_redline', 'cluster_redline_en']) {
            assert.strictEqual(catalog.components.find((c) => c.id === id).requires['cluster-render'], '0.4.2');   // (1.4.47) 64 layers a client (8 before 0.4.2)
            assert.strictEqual(catalog.components.find((c) => c.id === id).requires['redline-lead'], JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../native/redline-lead/component.json'), 'utf8')).version, 'Cluster Redline asks for the helper as released, so the Store brings it along with the app');
        }
    }
    const identities = new Set();
    for (const component of doc.components) {
        if (component.kind !== 'app') continue;
        const id = component.id, spec = JSON.parse(fs.readFileSync(path.join(ROOT, component.path, 'app.json')));
        const args = component.build.args.map((a) => a.replace('{id}', id).replace('{version}', spec.version).replace('{dir}', component.path));
        const options = Object.assign(optionsFor(args), { out: path.join(temp, id) });
        const source = options.source || component.path;
        const runtimeFile = path.join(ROOT, 'store/runtime', options.template + (options.language === 'en' ? '.en' : '') + '.tgz');
        const heldFile = runtimeFile + '.test-held';
        let file;
        const hasFullTemplate = fs.existsSync(runtimeFile);
        if (hasFullTemplate) fs.renameSync(runtimeFile, heldFile);
        try { file = build(options); } finally { if (hasFullTemplate) fs.renameSync(heldFile, runtimeFile); }
        const start = ['cluster_redline', 'seats_easy_access', 'szs_blindspot'].includes(options.template) ? 'autostart' : 'manually';
        const originalUuid = checkPackage(file, id, spec.version, start, options.language, options.title);
        if (id === 'seats_easy_access') {
            const defaultFile = build(Object.assign({}, options, { language: undefined, out: path.join(temp, id + '-default') }));
            checkPackage(defaultFile, id, spec.version, start, 'en');
            assert(entries(file).includes('package/javascript/kit/i18n.js')); assert.strictEqual(JSON.parse(read(file, 'package/javascript/kit/locale.json')).language, 'en', 'the English edition draws in English');
        }
        if (options.template === 'cluster_redline') await checkSettingsEntry(file, id, spec.version);
        // (1.5.1) the name the car shows comes from --title (HUD Redline), the icon from the source
        if (options.title) { const k = 'SID_' + id.toUpperCase() + '_TITLE'; ['ko_KR', 'en_US'].forEach((l) => assert.strictEqual(JSON.parse(read(file, 'package/rhmiData/variantGroups/Common/texts/' + l + '.json'))[k], options.title, id + ' ' + l)); }
        if (options.template === 'cluster_redline') { assert.strictEqual(component.title.indexOf('HUD Redline'), 0); assert(read(file, 'package/rhmiData/variantGroups/Common/images/' + id + '_icon.png').equals(fs.readFileSync(path.join(ROOT, source, 'icon.png'))), id + ' icon'); }
        assert(!identities.has(originalUuid), 'language variants need separate RHMI identities'); identities.add(originalUuid);
        assert(read(file, 'package/javascript/app.js').equals(fs.readFileSync(path.join(ROOT, source, 'main.js'))));
        const runtime = options.template + (options.language === 'en' ? '.en' : '');
        const templateInfo = JSON.parse(fs.readFileSync(path.join(ROOT, 'store/runtime', runtime + '.json')));
        const templateBytes = Buffer.concat(templateInfo.parts.map((name) => fs.readFileSync(path.join(ROOT, 'store/runtime', name))));
        const runtimeNames = cp.execFileSync('tar', ['-tzf', '-'], { input: templateBytes, encoding: 'utf8' }).trim().split('\n');
        assert(!runtimeNames.includes('package/javascript/app.js'), 'template must not freeze the app source');
        if (sourceParser) {
            const tar = require(path.join(process.env.MGU_STORE_UPDATER_JS, 'tar'));
            const members = await tar.untgz(fs.readFileSync(file), 30 << 20);
            const entry = sourceParser.packageEntry(members, fs.readFileSync(file), {}, 'tgz');
            assert.strictEqual(entry.id, id); assert.strictEqual(entry.version, spec.version);
            assert.deepStrictEqual(entry.mguHmi, ['ID7', 'ID8']);
        }
        if (options.template === 'cluster_redline') {
            const optional = 'de.bmw.infotainment.misc.MDrive';
            const catalogFile = path.join(temp, id + '-catalog.json');
            // Firmware with/without the optional programme must both build.
            fs.writeFileSync(catalogFile, JSON.stringify({ interfaces: {} }));
            const absent = build(Object.assign({}, options, { catalog: catalogFile, out: path.join(temp, id + '-no-program') }));
            assert(!json(absent, 'manifest.json').proxies[optional]);
            // This car's field has a notifier and no getter. Requesting "rs"
            // makes the real installer reject it with UPDATE_FAILED.
            const interfaces = {}; interfaces[optional] = { fields: { dataDisplayGearbox: { notifier: { id: 32769 } } } };
            fs.writeFileSync(catalogFile, JSON.stringify({ interfaces }));
            const present = build(Object.assign({}, options, { catalog: catalogFile, out: path.join(temp, id + '-program') }));
            assert.strictEqual(json(present, 'manifest.json').proxies[optional].attributes.dataDisplayGearbox, 's');
            interfaces[optional].fields.dataDisplayGearbox = { getter: { id: 1 } };
            fs.writeFileSync(catalogFile, JSON.stringify({ interfaces }));
            const noEvents = build(Object.assign({}, options, { catalog: catalogFile, out: path.join(temp, id + '-no-events') }));
            assert(!json(noEvents, 'manifest.json').proxies[optional], 'optional programme needs a notifier, not a getter');
        }
        const alias = id + '2', dir = path.join(sourceCopy, alias);
        copy(path.join(ROOT, component.path), dir);
        const modified = Object.assign({}, spec, { id: alias });
        fs.writeFileSync(path.join(dir, 'app.json'), JSON.stringify(modified));
        const aliasOptions = Object.assign({}, options, { id: alias, dir: path.relative(ROOT, dir), out: path.join(temp, alias) });
        let sourceDir = dir;
        if (options.source) {
            sourceDir = path.join(sourceCopy, id + '-shared-source'); copy(path.join(ROOT, source), sourceDir);
            aliasOptions.source = path.relative(ROOT, sourceDir);
        }
        fs.appendFileSync(path.join(sourceDir, 'main.js'), '\n// latest source supplied by the repository\n');
        const aliasFile = build(aliasOptions);
        const aliasUuid = checkPackage(aliasFile, alias, spec.version, start, options.language, aliasOptions.title);
        assert.notStrictEqual(aliasUuid, originalUuid, 'aliased apps need distinct RHMI identities');
        assert(read(aliasFile, 'package/javascript/app.js').includes(Buffer.from('latest source supplied by the repository')));
        const aliasStrings = json(aliasFile, 'rhmiData/variantGroups/Common/texts/en_GB.json');
        assert(aliasStrings['SID_' + alias.toUpperCase() + '_TITLE']);
        // UI changes must never be installed with a stale generated screen or permission table.
        const sourceSpec = JSON.parse(fs.readFileSync(path.join(sourceDir, 'app.json')));
        if (sourceSpec.settings && sourceSpec.settings.length) sourceSpec.settings[0].label = 'Changed screen';
        else sourceSpec.screens[0].title = 'Changed screen';
        fs.writeFileSync(path.join(sourceDir, 'app.json'), JSON.stringify(sourceSpec));
        assert.throws(() => build(Object.assign({}, aliasOptions, { out: path.join(temp, alias + '-bad') })), /stale/);
        if (sourceParser) {
            const catalog = await sourceParser.repoCatalog((name) => Promise.resolve(fs.readFileSync(path.join(ROOT, name))), null, 'local');
            const entry = catalog.components.find((c) => c.id === id);
            assert(sourceParser.renameable(entry), 'every language variant must support Store collision ids');
            const named = Object.assign({}, entry, { path: path.relative(ROOT, path.join(sourceCopy, id)), manifest: path.relative(ROOT, path.join(sourceCopy, id, 'app.json')) });
            const files = [{ name: named.manifest, data: Buffer.from(JSON.stringify(spec)), mode: 0o644 }];
            const renamed = sourceParser.renameApp(named, files, id + '3');
            const target = path.join(ROOT, renamed.entry.path); copy(path.join(ROOT, component.path), target);
            fs.writeFileSync(path.join(target, 'app.json'), renamed.files[1].data);
            const actualOptions = Object.assign(optionsFor(renamed.entry.script.args), { out: path.join(temp, id + '3') });
            const renamedFile = build(actualOptions);
            checkPackage(renamedFile, id + '3', spec.version, start, options.language, actualOptions.title);
        }
    }
    console.log('PASS: the Store listings, SDK-free builds, packaged settings, distinct identities, collision-id builds, autostart and stale-UI rejection');
})().catch((e) => { console.error(e); process.exitCode = 1; }).then(() => {
    fs.rmSync(temp, { recursive: true, force: true }); fs.rmSync(sourceCopy, { recursive: true, force: true });
});
