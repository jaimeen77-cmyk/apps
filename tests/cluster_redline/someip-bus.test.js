'use strict';
// redline-lead 0.14.0 / app 1.5.82 (the user: 18 redline-someip down to 9 made the CPU and the memory better and the
// app closed less often; only as many as asked?): the helper's readers share redline-someip processes (bus.js): one for
// the main readers, more only for one service on two instances (redline-someip's lines carry no instance).
// Usage: node someip-bus.test.js [<built cluster_redline stage>]
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const repo = path.join(__dirname, '../..'), { Bus, instancesOf, argsOf, parseSpec } = require(path.join(repo, 'native/redline-lead/bus'));
assert.deepStrictEqual(parseSpec('0xB50E:1:1:2:0x8002,32803:f'), { sid: '0xb50e', inst: 1, events: ['0x8002', '0x8023'] });
assert.deepStrictEqual(instancesOf(['0xb042:2:2:1:0x8001:f', '0x5531:1:1:1:0x8001']), { '0xb042': 2, '0x5531': 1 });
assert.strictEqual(instancesOf(['0xb042:2:2:1:0x8001:f', '0xb042:10:2:1:0x8001:f']), null, 'one service on two instances');
assert.deepStrictEqual(argsOf(['a:1:1:1:1', 'b:1:1:1:1:f', 'a:1:1:1:1']), ['b:1:1:1:1:f', 'a:1:1:1:1'], 'once each, the fields first');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rl-bus-')), bin = path.join(tmp, 'fake-someip');
fs.writeFileSync(bin, '#!/usr/bin/env node\nconsole.log("ok");console.log("av 0xb50e 1 1");console.log("ev 0xb50e 0x8002 01");console.log("ev 0xb50e 0x8022 02");console.log("ev 0xf139 0x8001 03");process.stdin.on("end",()=>process.exit(0));process.stdin.resume();\n');
fs.chmodSync(bin, 0o755);
let n = 0; const b = new Bus((x, a, o) => { n++; return cp.spawn(x, a, o); }, bin, { debounce: 50 }), got = {};
const rd = (specs, name, kind) => { const v = b.open(specs, kind); v.name = name; got[name] = []; v.stdout.on('data', (d) => got[name].push(String(d).trim())); return v; };
const main = rd(['0xf139:1:2:1:0x8001,0x8002'], 'main'), acc = rd(['0xb50e:1:1:2:0x8002:f'], 'acc'), pdc = rd(['0xb50e:1:1:1:0x8022,0x8023:f'], 'pdc');
const m2 = rd(['0xb042:2:2:1:0x8001:f'], 'm2', 'extra'), m10 = rd(['0xb042:10:2:1:0x8001:f'], 'm10', 'extra'), disc = rd(['0xb042:65535:2:1:0x8001:f', '0x5531:65535:1:1:0x8001:f'], 'disc', 'extra');
const ex = rd(['0x1111:1:1:1:0x8001', '0x1111:2:1:1:0x8001'], 'explore', 'alone');
const step = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    await step(700);
    const L = b.list();
    assert.deepStrictEqual(L.map((p) => p.readers.join('+')), ['main+acc+pdc', 'm2', 'm10', 'disc', 'explore'], JSON.stringify(L));
    assert.strictEqual(n, 5, 'the main readers in one process, the media player instances one each (was 7)');
    assert.deepStrictEqual(got.acc, ['ok', 'av 0xb50e 1 1', 'ev 0xb50e 0x8002 01'], 'an event to its reader only');
    assert.deepStrictEqual(got.pdc, ['ok', 'av 0xb50e 1 1', 'ev 0xb50e 0x8022 02']);
    assert.deepStrictEqual(got.main, ['ok', 'ev 0xf139 0x8001 03']);
    let exited = false; pdc.on('exit', () => { exited = true; }); pdc.stdin.end(); await step(200);
    assert(exited, 'a reader closed exits'); assert.strictEqual(n, 5, 'no restart when a reader goes');
    assert.deepStrictEqual(b.list()[0].readers, ['main', 'acc']);
    // (0.15.64) back while the process still reads its specs: no restart, and told what holds now, its own lines only
    const pdc2 = rd(['0xb50e:1:1:1:0x8022,0x8023:f'], 'pdc2'); await step(200); assert.strictEqual(n, 5);
    assert.deepStrictEqual(got.pdc2, ['ok', 'av 0xb50e 1 1', 'ev 0xb50e 0x8022 02'], 'registered, offered, the last value'); assert.strictEqual(got.acc.length, 3, 'the others are not told again');
    b.route(b.procs[0], 'av 0xb50e 1 0'); const pdc3 = rd(['0xb50e:1:1:1:0x8022,0x8023:f'], 'pdc3'); await step(200);
    assert.deepStrictEqual(got.pdc3, ['ok', 'av 0xb50e 1 0'], 'no longer offered: no old value'); pdc2.stdin.end(); pdc3.stdin.end(); await step(50);
    const turn = rd(['0x5532:1:1:1:0x8001:f'], 'turn'); await step(300);
    assert.strictEqual(n, 6, 'a reader added: the process it joins started again, once'); assert.deepStrictEqual(b.list()[0].readers, ['main', 'acc', 'turn']);
    assert.strictEqual(b.procs.length, 5);
    [m2, m10, disc, ex].forEach((v) => v.kill()); await step(100); assert.strictEqual(b.procs.length, 1, 'a process without readers ends');
    [main, acc, turn].forEach((v) => v.stdin.end()); await step(100); assert.strictEqual(b.procs.length, 0);
    // (0.14.0, the user: 4, not 5) the any-instance look without the media player shares the first media instance's process
    n = 0; const d2 = rd(['0x5531:65535:1:1:0x8001:f', '0xb034:65535:2:1:0x8999:f'], 'disc', 'extra'), u = ['0xb042:2:2:1:0x8001:f', '0xb042:10:2:1:0x8001:f', '0xb042:41:2:1:0x8001:f'].map((x, i) => rd([x], 'm' + i, 'extra')), mm = rd(['0xf139:1:2:1:0x8001'], 'main');
    await step(300); assert.deepStrictEqual(b.list().map((p) => p.readers.join('+')), ['disc+m0', 'm1', 'm2', 'main']); assert.strictEqual(n, 4, '4 redline-someip');
    [d2, mm].concat(u).forEach((v) => v.kill());
    await step(1500); console.log('someip-bus test: passed');
})().catch((e) => { console.error(e); process.exit(1); });
