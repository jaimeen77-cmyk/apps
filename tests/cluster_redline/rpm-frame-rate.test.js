'use strict';
// (1.6.2, the user) Hidden settings: the rpm gauge's frames a second while the rpm moves, 15 / 20 / 25 / 30 (20 as before);
// unchanged screens (7) and nothing shown (5) stay as they were.
// node tests/cluster_redline/rpm-frame-rate.test.js <built stage>
const assert = require('assert'), fs = require('fs'), path = require('path');
if (!process.argv[2]) { console.log('usage: node rpm-frame-rate.test.js <stage>'); process.exit(2); }
const js = path.join(path.resolve(process.argv[2]), 'source/javascript');
const { settings } = require(js + '/policy'), D = require(js + '/display-config'), { Canvas } = require(js + '/kit/canvas'), { SettingsPage } = require(js + '/settings-ui');
assert.deepStrictEqual(D.RPM_FRAME_RATES, [15, 20, 25, 30]);
assert.strictEqual(settings({}).rpmFrameRate, 20, '20 unless chosen');
[15, 25, 30].forEach(v => { assert.strictEqual(settings({ rpmFrameRate: v }).rpmFrameRate, v); assert.strictEqual(settings({ rpmFrameRate: String(v) }).rpmFrameRate, v); });
[0, 7, 60, 'x', null].forEach(v => assert.strictEqual(settings({ rpmFrameRate: v }).rpmFrameRate, 20, 'not a choice: 20 (' + v + ')'));
// the worker: the chosen rate while the rpm moves; the steady (7) and idle (5) limits after it, unchanged
const w = fs.readFileSync(path.join(js, 'worker.js'), 'utf8');
assert(/fr = Math\.max\(fr, config\.rpmFrameRate \|\| MOVING_FPS\);.*if \(steadyNow && !\(boostRpm && controller\.policy\.rpmMoving\(\)\)\) fr = Math\.min\(fr, STEADY_FPS\); if \(idleNow\) fr = Math\.min\(fr, IDLE_FPS\);/.test(w), 'the worker uses it while the rpm moves only');
assert(/STEADY_FPS = 7/.test(w) && /IDLE_FPS = 5/.test(w));
// the Hidden settings tab: four buttons, 20 chosen; a press and a turn change it
const spec = JSON.parse(fs.readFileSync(path.join(js, 'kit/app-spec.json'), 'utf8')), v = {}; spec.settings.forEach(s => { v[s.key] = s.default; });
const p = new SettingsPage({ schema: spec.settings, get: k => v[k], set: (k, x) => { v[k] = x; } }, null, spec.version);
p.lockOpen = true; p.selectTab(5);
const t = p.draw(new Canvas(1600, 520)).targets, ids = ['lock-6', 'lock-7', 'lock-8', 'lock-9'];
ids.forEach(id => assert(t.some(x => x.id === id), id));
assert.strictEqual(p.rpmFrame(), 20);
t.find(x => x.id === 'lock-9').run(); assert.strictEqual(v.rpmFrameRate, 30, 'tap 30');
p.change(-1); assert.strictEqual(v.rpmFrameRate, 25, 'turn down'); p.change(-1); p.change(-1); p.change(-1); assert.strictEqual(v.rpmFrameRate, 15, 'stops at 15');
p.lockFocus = 0; for (let i = 0; i < 7; i++) p.move(1); assert.strictEqual(p.lockFocus, 7); p.activate(); assert.strictEqual(v.rpmFrameRate, 20, 'rotary press on 20');
for (let i = 0; i < 3; i++) p.move(1); assert.strictEqual(p.lockFocus, 0, 'ten stops round');
console.log('rpm-frame-rate: ok');
