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
const cv = draw(st(music)), px = (x, y) => Array.from(cv.d.slice((y * cv.w + x) * 4, (y * cv.w + x) * 4 + 4));
assert.strictEqual(cv.w, 1088); assert.strictEqual(cv.h, 480);
// the middle: the picture itself (left half red, right half blue) at full height; the sides: darker, opaque
assert(px(400, 240)[0] > 200 && px(700, 240)[2] > 180, 'the cover in the middle: ' + px(400, 240) + ' ' + px(700, 240));
assert(px(304, 2)[0] > 200 && px(783, 477)[2] > 180, 'full height');
const side = px(60, 240); assert(side[3] === 255 && side[0] < 140 && side[0] > 20, 'the left side: the picture darkened, ' + side);
assert(px(1030, 240)[2] < 120 && px(1030, 240)[2] > 15, 'the right side too: ' + px(1030, 240));
// the key: the picture alone (the rpm, the time, a new title with the same picture: no repaint)
const k = RS.key(st(music), 'cluster');
assert.strictEqual(RS.key(st(Object.assign({}, music, { title: 'C', time: { pos: 9000, dur: 200000 } }), 6500), 'cluster'), k, 'no repaint for the rpm or the time');
assert.notStrictEqual(RS.key(st(Object.assign({}, music, { cover: Object.assign({}, music.cover, { seq: 6 }) })), 'cluster'), k, 'a new picture repaints');
// (1.6.18) a new song: the title on the right side for 3 s, the cover not covered; in the key only while it shows
{ const t = draw(st(Object.assign({}, music, { showTitle: true }))), q = (x, y) => Array.from(t.d.slice((y * t.w + x) * 4, (y * t.w + x) * 4 + 4));
  let white = 0; for (let y = 150; y < 330; y++) for (let x = 800; x < 1070; x++) { const p = q(x, y); if (p[0] > 235 && p[1] > 235 && p[2] > 235) white++; }
  assert(white > 300, 'the title drawn at the right: ' + white); assert.deepStrictEqual(q(400, 240), px(400, 240), 'the cover not covered');
  assert.notStrictEqual(RS.key(st(Object.assign({}, music, { showTitle: true })), 'cluster'), k, 'the title repaints'); }
{ const w = fs.readFileSync(path.join(repo, 'apps/cluster_redline/worker.js'), 'utf8');
  assert(/if \(songKey !== musicSongKey\) \{ musicSongKey = songKey; musicTitleUntil = songKey \? at \+ MUSIC_TITLE_MS : 0; \}/.test(w) && /showTitle: config\.clusterMusicTitle !== 'off' && at < musicTitleUntil/.test(w) && /MUSIC_TITLE_MS=3000/.test(w));
  assert.strictEqual(settings({}).clusterMusicTitle, 'on'); assert.strictEqual(settings({ clusterMusicTitle: 'off' }).clusterMusicTitle, 'off'); }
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
