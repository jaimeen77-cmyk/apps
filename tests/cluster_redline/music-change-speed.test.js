'use strict';
// app 1.6.27 (the user: on a new song the cluster's Music changes a second after the HUD's music notice): the picture (the
// cover and its blurred sides) kept for each size, a new title only copies it and writes the title; the picture's loops
// from tables give the same pixels; while a new cover's pixels are on their way the last cover stays, not the note square.
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), repo = path.join(__dirname, '../..');
const F = require(root + '/cover-fill');
const N = 192, rgb = Buffer.alloc(N * N * 3); for (let i = 0; i < rgb.length; i++) rgb[i] = (i * 37 + (i >> 7) * 11) & 255;
const cover = { seq: 1, w: N, h: N, rgb };
// the same pixels as the per-pixel at() (±1 for rounding)
{const cv = F.draw({ title: '', artist: '', cover }, 1088, 480), s = 480, x0 = 304, k = N / s;
 for (const [x, y] of [[x0 + 3, 7], [x0 + 200, 300], [x0 + 479, 479], [5, 5], [100, 240], [1080, 470]]) {
  const inC = x >= x0 && x < x0 + s, o = (y * 1088 + x) * 4;
  if (inC) for (let c = 0; c < 3; c++) assert(Math.abs(cv.d[o + c] - (F.at(cover, (x - x0 + 0.5) * k - 0.5, (y + 0.5) * k - 0.5, c) | 0)) <= 1, 'the cover at ' + x + ',' + y);
  else { const b = F.blurred(cover, 1088, 480); for (let c = 0; c < 3; c++) assert(Math.abs(cv.d[o + c] - ((F.at(b, (x + 0.5) * b.w / 1088 - 0.5, (y + 0.5) * b.h / 480 - 0.5, c) * 0.45) | 0)) <= 1, 'the side at ' + x + ',' + y); } }}
// a new title: the picture kept (not drawn again), the title written; a new cover: drawn again
{F.draw({ title: 'One', artist: 'A', cover }); assert.strictEqual(F.stats.picture, false, 'the same cover: kept');
 const a = F.draw({ title: 'One', artist: 'A', cover }), b = F.draw({ title: 'Two', artist: 'A', cover }); assert.strictEqual(F.stats.picture, false);
 const B = (cv) => Buffer.from(cv.d.buffer, cv.d.byteOffset, cv.d.length); assert(!B(a).equals(B(b)), 'the title written'); const px = (cv, x, y) => B(cv).readUInt32LE((y * 1088 + x) * 4); assert.strictEqual(px(a, 700, 400), px(b, 700, 400), 'the cover the same');
 const fresh = F.picture(cover, 1088, 480); assert.strictEqual(px(b, 1000, 400), B(fresh).readUInt32LE((400 * 1088 + 1000) * 4), 'from the kept picture');
 F.draw({ title: 'Two', artist: 'A', cover: { seq: 2, w: N, h: N, rgb } }); assert.strictEqual(F.stats.picture, true, 'a new cover: drawn');
 F.draw({ title: 'Two', artist: 'A', cover: null }); assert.strictEqual(F.stats.picture, true); const n1 = F.draw({ title: 'Three', artist: 'A' }); assert.strictEqual(F.stats.picture, false, 'the note square kept too'); assert.strictEqual(n1.w, 1088);
 // the layout list's small size kept beside the cluster's
 F.draw({ title: 'x', cover }, 272, 120); F.draw({ title: 'x', cover }, 1088, 480); F.draw({ title: 'y', cover }, 272, 120); assert.strictEqual(F.stats.picture, false, 'each size kept');}
// a title change is much cheaper than a new picture
{let t = process.hrtime(); for (let i = 0; i < 6; i++) F.draw({ title: 'T' + i, artist: 'A', cover: { seq: 10 + i, w: N, h: N, rgb } }); const pic = process.hrtime(t);
 t = process.hrtime(); for (let i = 0; i < 6; i++) F.draw({ title: 'U' + i, artist: 'A', cover }); const tit = process.hrtime(t);
 assert(tit[0] * 1e9 + tit[1] < (pic[0] * 1e9 + pic[1]) / 2, 'a new title cheaper');}
// the cluster's draw tells the worker each drawing (for the probe log), once for each new song
{const D = require(root + '/draw'), { settings } = require(root + '/policy'), cfg = settings({ clusterDesign: 'rl-music' }), got = [];
 D.onFill = (ms, pic, m) => got.push([pic, m.title]); const st = (t, c) => ({ renderRpm: true, rpm: 2000, gear: 'D', mode: 'SPORT', config: cfg, aux: { music: { title: t, artist: 'A', cover: c } } });
 D.draw(st('Hook', { seq: 77, w: N, h: N, rgb })); D.draw(st('Hook', { seq: 77, w: N, h: N, rgb })); D.onFill = null;
 assert.strictEqual(got.length, 1, 'once'); assert.strictEqual(got[0][1], 'Hook');}
// the app: the last cover kept while the new one's pixels come (COVER_WAIT_MS), and the times in the events log with the probe log
{const w = fs.readFileSync(path.join(repo, 'apps/cluster_redline/worker.js'), 'utf8');
 assert(/coverWait\.seq === mv\.cover\.seq && mv\.cover\.seq !== musicCoverSeq && at - coverWait\.at < COVER_WAIT_MS\) \? musicCover/.test(w), 'the last cover kept while waiting');
 assert(/\(c\.error \|\| !c\.kind\) && at - coverWait\.at >= COVER_WAIT_MS\) \{ musicCover = null;/.test(w), '(1.6.115) no cover: the note only after the wait too');
 assert(/music change on the cluster: drawn/.test(w) && /config\.probeLog === 'on'/.test(w), 'the times logged with the probe log');}
console.log('PASS: 1.6.27: the cluster Music keeps its picture for a new title, draws a new one faster, and keeps the last cover while the new one comes');
