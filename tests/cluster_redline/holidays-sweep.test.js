'use strict';
// app 1.6.30 (the user): the driver greeting on Korea's public holidays (its own words, small pictures beside them) and
// in December / in spring (pictures only); the start-up sweep of the RPM faces (once a start, once the face is seen).
const assert = require('assert'), path = require('path'), { EventEmitter } = require('events');
const app = path.join(__dirname, '../../apps/cluster_redline');
const SE = require(app + '/season'), G = require(app + '/greeting-overlay'), SW = require(app + '/sweep');
const at = (d) => SE.at(Date.parse(d + 'T03:00:00Z'), true), kind = (d) => (at(d) || {}).kind || null;
// the holidays (2027): the lunar ones from the table, three days for Seollal and Chuseok
[['2027-01-01', 'newyear'], ['2027-02-06', 'seol'], ['2027-02-07', 'seol'], ['2027-02-08', 'seol'], ['2027-02-09', null], ['2027-03-01', 'samil'],
 ['2027-05-05', 'children'], ['2027-05-13', 'buddha'], ['2027-06-06', 'memorial'], ['2027-08-15', 'liberation'], ['2027-09-14', 'chuseok'],
 ['2027-09-16', 'chuseok'], ['2027-09-17', null], ['2027-10-03', 'foundation'], ['2027-10-09', 'hangul'], ['2027-12-24', 'xmas'], ['2027-12-25', 'xmas'],
 ['2027-12-20', 'snow'], ['2027-03-25', 'spring'], ['2027-04-15', 'spring'], ['2027-04-16', null], ['2027-07-01', null],
 ['2028-01-26', 'seol'], ['2033-09-08', 'chuseok'], ['2034-02-19', 'seol']].forEach(([d, k]) => assert.strictEqual(kind(d), k, d));
// Korea's date in Korean: 23:30 KST on 24 Dec is Christmas Eve, 00:30 KST on 26 Dec is no longer Christmas
assert.strictEqual(SE.at(Date.parse('2027-12-24T14:30:00Z'), true).kind, 'xmas'); assert.strictEqual(SE.at(Date.parse('2027-12-25T15:30:00Z'), true).kind, 'snow');
// the words: the holiday's own for the hello, the goodbye as it was
assert.strictEqual(G.text('Kim', false, at('2027-12-25')), 'Merry Christmas, Kim');
assert.strictEqual(G.text('Kim', false, at('2027-12-20')), 'Hello, Kim', 'December: pictures only');
assert.strictEqual(G.text('Kim', true, at('2027-12-25')), 'Goodbye, Kim');
assert.strictEqual(G.text('Kim', false, null), 'Hello, Kim');
{ const { KO } = require(app + '/strings'); if (KO) ['Happy New Year', 'Happy Chuseok', 'Merry Christmas', 'Today is Memorial Day', 'Today is Hangul Day'].forEach((w) => assert(KO[w], w)); }
// the sweep: armed at a start (the first within 90 s of the app's start, or after 10 min off), once a face is seen
{ SW.reset(); SW.engine(null, 0); SW.engine(800, 2000); const f = {};
  assert.strictEqual(SW.value(f, 2100, false, 7000, 800), null, 'not seen yet: the engine\'s');
  assert.strictEqual(SW.value(f, 5000, true, 7000, 800), 800, 'seen: from the engine\'s rpm');
  assert.strictEqual(SW.value(f, 5500, true, 7000, 800), 7000, 'the top at 0.5 s');
  const down = SW.value(f, 6000, true, 7000, 800); assert(down < 7000 && down > 800, 'on the way down');
  assert.strictEqual(SW.value(f, 6500, true, 7000, 800), null, 'done at 1.5 s'); assert.strictEqual(SW.value(f, 9000, true, 7000, 800), null, 'once');
  const g = {}; assert.strictEqual(SW.value(g, 40000, true, 7000, 800), null, 'another face first seen 38 s after the start: none');
  SW.engine(0, 50000); SW.engine(800, 170000); assert.strictEqual(SW.value({}, 170100, true, 7000, 800), null, 'off 2 min (auto start-stop): none');
  SW.engine(0, 180000); SW.engine(800, 180000 + 600000); assert.strictEqual(SW.value({}, 780100, true, 7000, 800), 800, 'off 10 min: a start'); }
{ SW.reset(); SW.engine(null, 0); SW.engine(2400, 120000); assert.strictEqual(SW.value({}, 120100, true, 7000, 2400), null, 'running 2 min after the app started: a worker restart mid-drive, no sweep'); }
if (process.argv[2]) {
  const js = path.join(path.resolve(process.argv[2]), 'source/javascript'), SWJ = require(js + '/sweep');
  const GJ = require(js + '/greeting-overlay');
  // the pictures at both ends; none on an ordinary day; every kind draws
  const lit = (cv, x0, x1) => { let n = 0; for (let y = 0; y < cv.h; y++) for (let x = x0; x < x1; x++) if (cv.d[(y * cv.w + x) * 4 + 3] > 0) n++; return n; };
  ['newyear', 'seol', 'samil', 'children', 'buddha', 'memorial', 'liberation', 'chuseok', 'foundation', 'hangul', 'xmas', 'snow', 'spring'].forEach((k) => {
    const h = GJ.draw('Kim', false, null, { kind: k, hello: null }), c = GJ.drawCluster('Kim', false, null, { kind: k, hello: null });
    assert(lit(h, 0, 48) > 20 && lit(h, GJ.W - 48, GJ.W) > 20, 'HUD pictures: ' + k); assert(lit(c, 12, 100) > 40 && lit(c, GJ.CW - 100, GJ.CW - 12) > 40, 'cluster pictures: ' + k); });
  { const h = GJ.draw('Kim', false, null, null); assert.strictEqual(lit(h, 0, 48), 0, 'an ordinary day: no pictures'); }
  // the controller: the drawn rpm runs to the top and back, the shift light off meanwhile; nothing before the face is shown
  const P = require(js + '/policy'), HUD = require(js + '/hud-compose'), CLUSTER = require(js + '/draw'), { Controller } = require(js + '/controller');
  class Client extends EventEmitter { constructor() { super(); this.ready = true; this.targets = 'map:1088x480,hud:800x480'; this.n = 0; }
    image() { return ++this.n; } pixels() {} showWhenSent() {} set() {} drop() {} close() {} }
  const c = new Client(), out = new Controller(c, CLUSTER, HUD, { liveLayout: true }); out.gear = 'P';
  const cfg = P.settings({ displayTarget: 'map', displayMode: 'all', clusterDesign: 'own', allClusterOutput: 'redline', sportClusterOutput: 'redline' });
  SWJ.reset(); let t = 1000; const seen = []; const run = (n) => { for (let i = 0; i < n; i++) { t += 50; SWJ.engine(800, t); out.policy.modeSample(1, t - 1000); out.policy.rpmSample(800, t); const d = out.tick(t, cfg); seen.push(d.rpm); } };
  SWJ.engine(null, t); run(10); assert(seen.every((r) => r === 800), 'not shown yet: the engine\'s (' + seen.join(',') + ')');
  c.emit('layer', out.ref, 'shown'); seen.length = 0; run(40);
  const top = cfg.maxRpm || 7000; assert(Math.max(...seen) >= top - 300, 'up to the top: ' + Math.max(...seen)); assert.strictEqual(seen[seen.length - 1], 800, 'back to the engine\'s');
  const firstTop = seen.indexOf(Math.max(...seen)); assert(firstTop > 0 && firstTop <= 12, 'the top by 0.5 s (frame ' + firstTop + ')');
  seen.length = 0; run(40); assert(seen.every((r) => r === 800), 'once');
}
console.log('holidays-sweep: ok');
