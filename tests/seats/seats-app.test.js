'use strict';
// Seats 0.8.0 (the user: Seats Easy Access made again from the start, light, with its own root helper and no Comfort):
// built as the Store builds it (the prepared UI template, no SDK), its screen run on the package's own kit against a
// real seats-helper: the seat check switched on and off from the screen, the helper's page shown as a QR code; no
// socket and no timer while the screen is hidden and the check is off.
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process'), EventEmitter = require('events');
const repo = path.join(__dirname, '../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seats-app-'));
const doc = JSON.parse(fs.readFileSync(path.join(repo, 'mgu-repo.json'), 'utf8'));
const entry = doc.components.find((c) => c.id === 'seats_easy_access_ko'), helperEntry = doc.components.find((c) => c.id === 'seats-helper');
const spec = JSON.parse(fs.readFileSync(path.join(repo, 'apps/seats_easy_access/app.json'), 'utf8'));
assert(entry && helperEntry, 'both in the Store list');
assert.deepStrictEqual(Object.keys(entry.requires).sort(), ['mgu-deploy', 'seats-helper'], 'no Comfort, no HUD Redline helper');
assert.strictEqual(entry.requires['seats-helper'], JSON.parse(fs.readFileSync(path.join(repo, 'native/seats-helper/component.json'), 'utf8')).version, 'the app asks for the helper as released');
assert.strictEqual(helperEntry.version, entry.requires['seats-helper']); assert.strictEqual(helperEntry.path, 'native/seats-helper');
assert.strictEqual(entry.version, spec.version); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(repo, entry.path, 'app.json'), 'utf8')).version, spec.version);
// the package, as the Store builds it
const out = path.join(tmp, 'out'); fs.mkdirSync(out);
const args = entry.build.args.map((a) => a.replace('{id}', entry.id).replace('{version}', spec.version).replace('{dir}', entry.path));
cp.execFileSync('node', [path.join(repo, entry.build.node)].concat(args, ['--out', out]), { cwd: repo, stdio: 'pipe' });
const tgz = path.join(out, fs.readdirSync(out)[0]), x = path.join(tmp, 'x'); fs.mkdirSync(x); cp.execFileSync('tar', ['-xzf', tgz, '-C', x]);
const js = path.join(x, 'package/javascript');
assert(fs.readFileSync(path.join(js, 'app.js')).equals(fs.readFileSync(path.join(repo, 'apps/seats_easy_access/main.js'))));
['core.js', 'driver.js', 'ignition-m1.js', 'seat-image.js'].forEach((f) => assert(!fs.existsSync(path.join(js, f)), 'the old ' + f + ' is gone'));
assert(!/iteriodev-comfort|ctl\.sock/.test(fs.readFileSync(path.join(js, 'seats.js'), 'utf8') + fs.readFileSync(path.join(js, 'screen.js'), 'utf8')), 'no Comfort');
// a real helper on a temp socket, with a reader that only prints
const bin = path.join(tmp, 'fake-someip'); fs.writeFileSync(bin, '#!/usr/bin/env node\nconsole.log("ok");setTimeout(()=>console.log("ev 0x5530 0x8010 01"),100);process.stdin.on("end",()=>process.exit(0));process.stdin.resume();\n', { mode: 0o755 });
fs.writeFileSync(path.join(tmp, 'nft'), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
const catFile = path.join(tmp, 'cat.json'); fs.writeFileSync(catFile, JSON.stringify({ interfaces: [{ name: 'de.bmw.body.DoorsWindowsRoofMirrors', serviceId: 0x5530, version: { major: 1 }, fields: { CentralLockingAndDoorLock: { event: { id: 0x8010, groups: [2] } } } }] }));
Object.assign(process.env, { SEATS_SOMEIP: bin, SEATS_CATALOG: catFile, SEATS_OAP_ROOT: path.join(tmp, 'none'), SEATS_HELPER_DIR: path.join(tmp, 'run'), SEATS_PORT: '28891', PATH: tmp + ':' + process.env.PATH });
const H = require(path.join(repo, 'native/seats-helper/seats-helper')), server = H.serveSocket();
(async () => {
    await new Promise((r) => setTimeout(r, 100));
    const record = require(path.join(js, 'kit/record')), themes = require(path.join(js, 'kit/themes'));
    const Seats = require(path.join(js, 'seats'));
    // the app, held in the background: nothing open until the screen shows or the check is on
    let opened = 0;
    const bg = Seats.start({ app: new EventEmitter() }, { socketPath: path.join(tmp, 'run', 'seats.sock'), connect: (p) => { opened++; return require('net').createConnection(p); } });
    await new Promise((r) => setTimeout(r, 200)); assert.strictEqual(opened, 0, 'hidden and off: no socket');
    let visible = true, frames = [], last = null; const visHandlers = [], hidden = [];
    const ctx = { app: new EventEmitter(), background: bg, theme: () => themes.theme('dark'), log: { error(e) { throw e; } },
        canvas: (w, h) => new record.Recorder(w, h), hideButton: (id) => hidden.push(id), onLayout() {},
        ui: { isVisible: () => visible, image: (n, cv) => { assert.strictEqual(n, 'MAIN_GFX'); frames.push(cv); last = cv; }, onVisible: (fn) => visHandlers.push(fn) } };
    const scr = await require(path.join(js, 'screen')).start(ctx, { language: 'ko' });
    assert(hidden.includes('BTN_M1') && hidden.includes('BTN_STOP'), 'the old bar buttons hidden');
    await new Promise((r) => setTimeout(r, 300)); assert.strictEqual(opened, 1, 'shown: the helper asked');
    const s0 = bg.helper.status(); assert.strictEqual(s0.state, 'connected'); assert.strictEqual(s0.version, H.VERSION); assert.strictEqual(H.check.on, false, 'not asked yet');
    // the switch on the screen
    const sw = last.targets.find((t) => t.key === 'seat-check'); assert(sw, 'the switch'); sw.run();
    await new Promise((r) => setTimeout(r, 1500));
    assert(H.check.on, 'the check runs'); const st = bg.helper.status(); assert(st.checkOn && st.check.on && st.page.listening, JSON.stringify(st));
    await scr.render(); assert(last.targets.some((t) => t.key === 'seat-check'));
    // hidden: the check goes on (the user is at the door and the ignition)
    visible = false; visHandlers.forEach((fn) => fn('MAIN', false)); const n = frames.length;
    await new Promise((r) => setTimeout(r, 2500)); assert(H.check.on, 'still asked while hidden'); assert.strictEqual(frames.length, n, 'nothing drawn while hidden');
    // off: the helper stops at once and the app lets go of the socket
    bg.helper.setCheck(false); await new Promise((r) => setTimeout(r, 400));
    assert(!H.check.on && !H.page.server, 'stopped'); assert.strictEqual(bg.helper.socket, null, 'hidden and off: the socket closed'); assert.strictEqual(bg.helper.timer, null, 'no timer');
    assert(/CentralLockingAndDoorLock 01/.test(H.seatsText()), 'seats.txt kept');
    // no helper installed: said so, retried quietly
    const lone = Seats.start({ app: new EventEmitter() }, { socketPath: path.join(tmp, 'nowhere.sock') }); lone.helper.setShown(true);
    await new Promise((r) => setTimeout(r, 300)); assert.strictEqual(lone.helper.status().state, 'missing'); lone.close();
    scr.close(); server.close(); fs.rmSync(tmp, { recursive: true, force: true });
    console.log('PASS: Seats 0.8.0: the Store package (template, no SDK) runs the seat check with its own helper; nothing open while hidden and off; no Comfort');
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
