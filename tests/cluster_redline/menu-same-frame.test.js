'use strict';
// app 1.5.87 (probe 1.5.86: 70 MB of new full-screen pictures in 30 s from the settings page's render while the menu was
// used): with no GPU renderer showing the page, a page drawn the same as the last one is not handed to the kit again
// (the kit plays every software frame into a new picture before it compares pixels); once every 5 s anyway, after the
// screen is opened again, and always on the GPU renderer.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '../../apps/cluster_redline');
let entry, render, now = 0, gpu = false, words = [1, 2, 3], vis = null; const images = [];
const fakeCanvas = () => ({ targets: [], words: () => new Uint32Array(words) });
const mocks = { './alloc-watch': { install() { return true; }, capNewSpace() { return null; }, cap() { return null; }, pressure() { return false; }, idle() { return false; }, noteLag() {}, relieve() { return false; } },
    fs: { statSync() { throw Error('ENOENT'); }, mkdirSync() {}, readFileSync() { return '{}'; } }, path,
    './kit/mgu': { run: (e) => { entry = e; } }, './kit/i18n': { t: (x) => x }, './strings': { tr: (x) => x }, './work-meter': { start() { return null; }, add() {} },
    './settings-ui': { SettingsPage: class { draw(cv) { return cv; } }, W: 1600, H: 520 },
    './settings-chrome': { configure() {} }, './worker': { start() { throw Error('disabled app must not start'); } },
    './migrate': { migrate() {} }, './output-status': { mapStatus: () => '' },
    './render-queue': { RenderQueue: class { constructor(d) { render = d; } request() {} async flush() {} stop() {} } }, './preview-presence': { touch() {} },
    './driver-profiles': { DriverProfiles: class { status() { return {}; } stop() {} } }, './bc-diag': { BcDiag: class { stop() {} } }, './bc-follow': { recover() {}, BcFollow: class { stop() {} } } };
vm.runInNewContext(fs.readFileSync(root + '/main.js', 'utf8'), { Buffer, require: (n) => { assert(n in mocks, 'unexpected runtime dependency ' + n); return mocks[n]; }, Date: { now: () => now, parse: Date.parse } });
(async () => {
    await entry.start({ dataDir: '/d', spec: { id: 'cluster_redline', version: 'test' }, settings: { get: () => false, set() {}, onChange() {} }, canvas: fakeCanvas,
        ui: { display: { active: () => gpu }, onVisible: (f) => { vis = f; }, onClick() {}, text: async () => {}, image: (n, cv) => { images.push(cv.words().join(',')); return Promise.resolve(); } },
        onTap() {}, onTab() {}, onLayout() {}, loop() {} });
    await render(); await render(); await render();
    assert.deepStrictEqual(images, ['1,2,3'], 'the same software page handed over once');
    words = [1, 2, 4]; await render(); assert.strictEqual(images.length, 2, 'a changed page is handed over');
    now = 4999; await render(); assert.strictEqual(images.length, 2);
    now = 5000; await render(); assert.strictEqual(images.length, 3, 'again after 5 s anyway');
    vis('MAIN', true); await render(); assert.strictEqual(images.length, 4, 'and after the screen is opened again');
    gpu = true; await render(); await render(); assert.strictEqual(images.length, 6, 'on the GPU renderer every frame goes to the kit (it compares there)');
    gpu = false; await render(); assert.strictEqual(images.length, 7, 'back in software: the first frame goes');
    console.log('menu-same-frame test: passed');
})().catch((e) => { console.error(e); process.exit(1); });
