'use strict';
// app 1.6.17 / helper 0.14.17 (the user: the cluster filled with the album picture, no gear, the sides blurred): the
// cluster's Music layout draws the cover at full height in the middle and the same picture blurred and darkened at both
// sides; repainted only for a new picture; with no song the cluster gives way to its own screen; the helper sends the
// cover at 192 x 192 when the app asks (its reading buffer is 512 KB).
const assert = require('assert'), fs = require('fs'), path = require('path');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript'), repo = path.join(__dirname, '../..');
const { draw } = require(root + '/draw'), { settings } = require(root + '/policy'), RS = require(root + '/render-state'), F = require(root + '/cover-fill'), RL = require(root + '/redline-hud');
const N = 192, rgb = Buffer.alloc(N * N * 3); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 3; rgb[i] = x < N / 2 ? 240 : 20; rgb[i + 1] = 40; rgb[i + 2] = x < N / 2 ? 20 : 220; }
const music = { title: 'A', artist: 'B', playing: true, time: { pos: 1000, dur: 200000 }, cover: { seq: 5, w: N, h: N, rgb } };
const cfg = settings({ clusterDesign: 'rl-music' }); assert.strictEqual(cfg.clusterDesign, 'rl-music'); assert(RL.stylesFor('cluster').includes('music'), 'offered on the cluster');
const st = (m, rpm) => ({ renderRpm: true, rpm: rpm || 3000, gear: 'D4', mode: 'SPORT', config: cfg, aux: { music: m } });
const cv0 = draw(st(music)), cv = { w: cv0.w, h: cv0.h, d: Buffer.from(cv0.d) }, px = (x, y) => Array.from(cv.d.slice((y * cv.w + x) * 4, (y * cv.w + x) * 4 + 4));
assert.strictEqual(cv.w, 1088); assert.strictEqual(cv.h, 480);
// the middle: the picture itself (left half red, right half blue) at full height; the sides: darker, opaque
assert(px(400, 240)[0] > 200 && px(700, 240)[2] > 180, 'the cover in the middle: ' + px(400, 240) + ' ' + px(700, 240));
assert(px(304, 2)[0] > 200 && px(783, 477)[2] > 180, 'full height');
const side = px(60, 400); assert(side[3] === 255 && side[0] < 140 && side[0] > 20, 'the left side: the picture darkened, ' + side);
assert(px(1030, 240)[2] < 120 && px(1030, 240)[2] > 15, 'the right side too: ' + px(1030, 240));
// the key: the picture alone (the rpm, the time, a new title with the same picture: no repaint)
const k = RS.key(st(music), 'cluster');
assert.strictEqual(RS.key(st(Object.assign({}, music, { playing: false, time: { pos: 9000, dur: 200000 } }), 6500), 'cluster'), k, 'no repaint for the rpm, the time or a pause');
assert.notStrictEqual(RS.key(st(Object.assign({}, music, { title: 'C' })), 'cluster'), k, '(1.6.18) a new title repaints');
assert.notStrictEqual(RS.key(st(Object.assign({}, music, { cover: Object.assign({}, music.cover, { seq: 6 }) })), 'cluster'), k, 'a new picture repaints');
// (1.6.18, the user: the title all the time) the title and artist at the top left, the cover not covered; no setting
{ let white = 0; for (let y = 20; y < 200; y++) for (let x = 16; x < 290; x++) { const p = px(x, y); if (p[0] > 235 && p[1] > 235 && p[2] > 235) white++; }
  assert(white > 300, 'the title drawn at the top left: ' + white);
  const bare = F.draw({ cover: music.cover }), q = (x, y) => Array.from(bare.d.slice((y * 1088 + x) * 4, (y * 1088 + x) * 4 + 4)); assert.deepStrictEqual(q(400, 240), px(400, 240), 'the cover not covered');
  const w = fs.readFileSync(path.join(repo, 'apps/cluster_redline/worker.js'), 'utf8'); assert(!/showTitle|clusterMusicTitle/.test(w) && !/clusterMusicTitle/.test(fs.readFileSync(path.join(repo, 'apps/cluster_redline/display-config.js'), 'utf8')), 'no setting'); }
// (1.6.19, the user's choice A) paused for more than 2 s: the whole display darker, a pause sign in the middle; in the key
{ const p = draw(st(Object.assign({}, music, { playing: false, paused: true }))), q = (x, y) => Array.from(p.d.slice((y * 1088 + x) * 4, (y * 1088 + x) * 4 + 4));
  assert(q(400, 100)[0] < px(400, 100)[0] * 0.6, 'the cover darker: ' + q(400, 100) + ' / ' + px(400, 100)); assert(q(60, 400)[0] <= px(60, 400)[0] * 0.6 + 1, 'the sides too');
  const bar = q(544 - 10 - 11, 240); assert(bar[0] > 200 && bar[1] > 200 && bar[2] > 200, 'the pause bars: ' + bar);
  assert.notStrictEqual(RS.key(st(Object.assign({}, music, { paused: true })), 'cluster'), k, 'a pause repaints');
  const w = fs.readFileSync(path.join(repo, 'apps/cluster_redline/worker.js'), 'utf8');
  assert(/if \(mv && mv\.playing === false\) \{ if \(musicPausedAt === null\) musicPausedAt = at; \} else musicPausedAt = null;/.test(w) && /paused: musicPausedAt !== null && at - musicPausedAt >= MUSIC_PAUSE_MS/.test(w) && /MUSIC_PAUSE_MS=2000/.test(w)); }
// (1.6.20, the user: the title right-aligned from the blurred side's left edge; readouts such as power and torque, those at
// the left right-aligned, those at the right left-aligned) the cluster's Auxiliary information over the kept cover
{ const c4 = settings({ clusterDesign: 'rl-music', clusterAuxConfig: JSON.stringify({ mode: 'values', items: ['torque', 'power', 'boost', 'oil'] }) });
  const s4 = (boost, now) => ({ renderRpm: true, rpm: 3000, gear: 'D4', mode: 'SPORT', now, config: c4, aux: { music, boost, oil: 98 } });
  const r = F.reads(s4(1.2, 1000)); assert.deepStrictEqual(r.map((x) => x.side), [0, 0, 1, 1], 'two at the left, two at the right'); assert.strictEqual(r[3].value, '98°'); assert.strictEqual(r[3].unit, '', 'no second degree sign');
  const a = draw(s4(1.2, 1000)), ink = (cv, x0, x1, y0, y1) => { let n = 0, lo = 9999, hi = -1; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 1088 + x) * 4; if (cv.d[i] > 235 && cv.d[i + 1] > 235 && cv.d[i + 2] > 235) { n++; lo = Math.min(lo, x); hi = Math.max(hi, x); } } return { n, lo, hi }; };
  const L = ink(a, 0, 304, 260, 480), R = ink(a, 784, 1088, 260, 480); assert(L.n > 100 && L.hi >= 240 && L.lo > 120, 'the left readouts right-aligned against the cover: ' + JSON.stringify(L));
  assert(R.n > 100 && R.lo <= 808 && R.hi < 980, 'the right readouts left-aligned against the cover: ' + JSON.stringify(R));
  const T = ink(a, 0, 304, 20, 120); assert(T.hi >= 270, 'the title right-aligned: ' + JSON.stringify(T));
  const q = (cv, x, y) => Array.from(cv.d.slice((y * 1088 + x) * 4, (y * 1088 + x) * 4 + 4)); assert.deepStrictEqual(q(a, 400, 400), q(F.draw(music), 400, 400), 'the cover not covered');
  const k1 = RS.key(s4(1.2, 1000), 'cluster'); assert.strictEqual(RS.key(s4(1.3, 1100), 'cluster'), k1, 'a number newer than 250 ms waits'); assert.notStrictEqual(RS.key(s4(1.3, 1300), 'cluster'), k1, 'then it shows');
  const off = settings({ clusterDesign: 'rl-music', clusterAuxConfig: JSON.stringify({ mode: 'off', items: [] }) }); assert.strictEqual(F.reads({ config: off, aux: { music } }).length, 0, 'Auxiliary information off: none'); }
// a song with no picture: the note on a dark square, nothing transparent
const nc = draw(st({ title: 'A', artist: 'B' })); assert.strictEqual(nc.d[3], 255);
// no song: the cluster's own screen (outputs.js); the helper's cover asked at 192, its line taken (lead-helper.js)
const src = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
assert(/const musicYield=name==='cluster'&&!pv&&local\.clusterDesign==='rl-music'/.test(src('apps/cluster_redline/outputs.js')) && /\|\| musicYield;/.test(src('apps/cluster_redline/outputs.js')));
assert(/cmd\.coverSize = 192;/.test(src('apps/cluster_redline/worker.js')) && /music:has\(\['hud','cluster'\]/.test(src('apps/cluster_redline/worker.js')));
assert(/this\.buf\.length > 524288/.test(src('apps/cluster_redline/lead-helper.js')));
// the helper: 192 only when asked; an older app keeps 96
const P = require(repo + '/native/redline-lead/probe'); assert.strictEqual(P.COVER_SIZE, 96); assert.strictEqual(P.COVER_BIG, 192);
assert(/const n = c\.coverSize === 192 \? 192 : 96;/.test(src('native/redline-lead/redline-lead.js')));
const c = new P.Cover(); assert.strictEqual(c.size, 96);
// the layout list's picture (settings-ui.js) and the speed of one picture
assert(/d==='cluster'&&st==='music'/.test(src('apps/cluster_redline/settings-ui.js')));
const t0 = Date.now(); F.draw(Object.assign({}, music, { cover: Object.assign({}, music.cover, { seq: 7 }) })); assert(Date.now() - t0 < 1500, 'one picture in well under a second');
console.log('PASS: cluster album cover (1.6.17): the cover at full height, the sides blurred and darkened, repainted only for a new picture, the cluster\'s own screen with no song, 192 x 192 from helper 0.14.17 when asked');
