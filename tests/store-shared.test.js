'use strict';
// Each Store app is built from only the files its Store entry names ("path" and "build.shared"): the Store on the car has no
// others. Seats Easy Access 0.20.1 built here, in the whole repository, but not on a car: store-build.js loaded a file of
// Cluster Redline's that its entry does not name. A stand-in catalog that has every interface the apps ask for is used.
//   node tests/store-shared.test.js [id ...]
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'store-shared-'));
const only = process.argv.slice(2);
const list = JSON.parse(fs.readFileSync(path.join(ROOT, 'mgu-repo.json'), 'utf8')).components
    .filter((c) => c.kind === 'app' && c.build && c.build.node === 'tools/store-build.js' && (!only.length || only.indexOf(c.id) >= 0));
assert(list.length, 'no apps');
const run = (cmd, args, o) => new Promise((done) => cp.execFile(cmd, args, Object.assign({ encoding: 'utf8' }, o), (e, out, err) => done(e ? (err || String(e)).trim().split('\n')[0] : '')));
async function one(c) {
    const at = path.join(tmp, c.id), out = path.join(at, 'out'), repo = path.join(at, 'repo');
    [c.path].concat(c.build.shared || []).forEach((p) => { fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true }); fs.cpSync(path.join(ROOT, p), path.join(repo, p), { recursive: true }); });
    const version = JSON.parse(fs.readFileSync(path.join(ROOT, c.path, 'app.json'), 'utf8')).version;
    const args = c.build.args.map((a) => a.replace('{id}', c.id).replace('{version}', version).replace('{dir}', c.path));
    const src = args[args.indexOf('--source') + 1], spec = JSON.parse(fs.readFileSync(path.join(ROOT, args.indexOf('--source') < 0 ? c.path : src, 'app.json'), 'utf8'));
    const interfaces = {}, instanceIDs = {}, id = { id: 1 };
    Object.keys(spec.signals || {}).forEach((i) => {
        const s = spec.signals[i]; interfaces[i] = { fields: {}, methods: s._methods || [], events: s._broadcasts || [] }; instanceIDs[i] = { 1: 1 };
        Object.keys(s).filter((k) => k[0] !== '_').forEach((k) => { interfaces[i].fields[k] = { getter: id, notifier: id, setter: id }; });
    });
    fs.writeFileSync(path.join(at, 'catalog.json'), JSON.stringify({ interfaces, instanceIDs }));
    for (const more of [[], ['--catalog', path.join(at, 'catalog.json')]]) {   // off the car, and with a car's catalog
        fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
        const error = await run('node', [c.build.node].concat(args, ['--out', out], more), { cwd: repo });
        if (error) return c.id + ': ' + error;
    }
    fs.rmSync(at, { recursive: true, force: true });
    return '';
}
(async () => {
    const bad = [], queue = list.slice();
    await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const e = await one(queue.shift()); if (e) bad.push(e); } }));
    fs.rmSync(tmp, { recursive: true, force: true });
    assert.deepStrictEqual(bad, [], 'built from the files its Store entry names');
    console.log('store shared files: ok (' + list.length + ' apps)');
})().catch((e) => { console.error(e.message); process.exit(1); });
