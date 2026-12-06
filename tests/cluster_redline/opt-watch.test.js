'use strict';
// 1.5.85 / helper 0.14.3 (probe-8: V8 compiling again every 30-60 s): which functions V8 optimizes again and again,
// asked of V8 itself (opt-watch.js), shown in probe.txt
// Usage: node opt-watch.test.js <built cluster_redline stage>
const assert = require('assert'), path = require('path'), root = path.join(path.resolve(process.argv[2]), 'source/javascript'), repo = path.join(__dirname, '../..');
const O = require(root + '/opt-watch');
assert(O.enable(), 'this V8 gives the optimization status');
function hot(x) { return x.a + 1; }
O.add('hot', hot); O.add('hot again', hot); O.add('not a function', 3);
let t = 0; for (let r = 0; r < 4; r++) { for (let i = 0; i < 2e5; i++) hot({ a: i }); O.poll(t += 3000); hot({ b: 's', a: 'q' }); hot(1); O.poll(t += 3000); }
const r = O.take(); assert.strictEqual(r.top[0][0], 'hot', JSON.stringify(r)); assert(r.top[0][1] >= 2, 'optimized more than once ' + JSON.stringify(r));
assert(r.fresh.indexOf('hot') >= 0, 'named in the sample it was optimized in'); assert.deepStrictEqual(O.take().fresh, [], 'once');
O.scan(); assert(r.fns >= 1);
const { MemoryLog } = require(path.join(repo, 'native/redline-lead/memory')); const m = new MemoryLog(); m.cgroups = false; m.kernel = false;
for (let i = 0; i <= 10; i++) m.app({ pid: process.pid, rss: 1e8, heap: 5e7, ext: 1e7, work: { cpu: 100, parts: [['frame', 40, 20]] }, opt: { fns: 900, optimized: 120, polls: 30, top: [['worker.js tick', 7, 6, 1]], fresh: i === 4 ? ['worker.js tick'] : [] } }, 6e12 + i * 1000);
const tx = m.text(6e12 + 11000);
assert(/functions V8 optimized again and again \(app 1\.5\.85; 900 watched, 120 optimized now.*worker\.js tick 7x optimized, 6x lost/.test(tx), tx);
assert(/optimized: worker\.js tick/.test(tx), 'the sample it was optimized in ' + tx);
console.log('opt-watch test: passed');
