'use strict';
// 1.4.18 (the user): Basic settings tapped three times within 2 s opens the hidden menu: Surrounding vehicles (a test,
// the road picture from the front camera's objects, on the settings screen only) and QR log collection (moved there).
const assert = require('assert'), path = require('path');
const js = path.join(path.resolve(process.argv[2]), 'source/javascript');
const { SettingsPage, GROUPS } = require(path.join(js, 'settings-ui')), { Canvas } = require(path.join(js, 'kit/canvas'));
const spec = require(path.join(js, 'kit/app-spec.json')), A = require(path.join(js, 'adas-view')), D = require(path.join(js, 'display-config'));
const v = {}; spec.settings.forEach((s) => { v[s.key] = s.default; });
const p = new SettingsPage({ schema: spec.settings, get: (k) => v[k], set: (k, x) => { v[k] = x; } }, () => {}, 'test');
const draw = (live) => { const cv = new Canvas(1600, 520); p.draw(cv, '', live || {}); for (const r of cv.targets) assert(r.x >= 0 && r.y >= 0 && r.x + r.w <= 1600 && r.y + r.h <= 520, 'inside: ' + r.id); return cv; };

assert(!GROUPS[0].includes('qrLogs'), 'QR log collection is no longer a Basic row');
// two taps, or three spread over more than 2 s: Basic as before
p.tapBasic(1000); p.tapBasic(1400); assert.strictEqual(p.sub, null); assert.strictEqual(p.tab, 0);
p.tapBasic(3500); assert.strictEqual(p.sub, null, 'the first tap too long ago');
// one tap reported twice (within 150 ms) is one tap
p.tapBasic(9000); p.tapBasic(9050); p.tapBasic(9100); assert.strictEqual(p.sub, null, 'one tap reported three times');
p.tapBasic(9400); p.tapBasic(9800); assert.strictEqual(p.sub, 'hidden', 'three taps within 2 s');
assert.deepStrictEqual(p.keys(), ['adasView', 'qrLogs']);
let cv = draw(); assert(cv.targets.some((t) => t.id === 'adasView') && cv.targets.some((t) => t.id === 'qrLogs') && cv.targets.some((t) => t.id === 'back'));

// Surrounding vehicles: open asks the helper (adasView on), Back lets it go and comes back to the hidden menu
p.activate(0); assert.strictEqual(p.open, 'adas'); assert.strictEqual(v.adasView, 'on');
cv = draw({ adasView: { helper: 'absent', ageMs: null, scene: null } });
cv.targets.find((t) => t.id === 'adas-sample').run(); assert.strictEqual(p.adasSample, true); draw();
p.back(); assert.strictEqual(p.open, null); assert.strictEqual(p.sub, 'hidden'); assert.strictEqual(v.adasView, 'off'); assert.strictEqual(p.adasSample, false);
p.activate(0); p.leave(); assert.strictEqual(v.adasView, 'off', 'leaving the settings screen ends it');
p.activate(0); p.selectTab(1); assert.strictEqual(v.adasView, 'off', 'another tab ends it');
p.back(); [20000, 20300, 20600].forEach((t) => p.tapBasic(t)); p.activate(1); assert.strictEqual(p.open, 'qrLogs', 'QR log collection from the hidden menu');
p.back(); assert.strictEqual(p.sub, 'hidden'); p.back(); assert.strictEqual(p.sub, null, 'Back from the hidden menu: Basic');

// the scene from the helper's message: road users of a known kind inside the picture, lane lines at the car
const msg = { cam: { at: 5, lead: { id: 7, m: 20 }, objects: [{ id: 7, type: 3, x: 20, y: 0.2 }, { id: 8, type: 6, x: 10, y: 4 }, { id: 9, type: 4, x: 300, y: 0 }, { id: 10, type: 0, x: 12, y: -20 }, { id: 11, type: 0, x: 15.04, y: 6.04 }] } };
const s = A.sceneOf(msg, { lines: [{ y: 1.9, x: 10, angle: 0.5 }, { y: -1.6, x: 10, angle: 0.5, color: 2 }] });
assert.deepStrictEqual(s.objects.map((o) => o.id), [7, 11], 'a road boundary, one too far and one too far aside are left out');
assert.strictEqual(s.objects[1].x, 15); assert.strictEqual(s.lead, 7); assert.strictEqual(s.lines.length, 2);
assert(Math.abs(s.lines[0].y0 - (1.9 - 10 * Math.tan(0.5 * Math.PI / 180))) < 0.01, 'the line back at the car'); assert.strictEqual(s.lines[1].color, 'yellow');
assert.deepStrictEqual(A.sceneOf(null, null), { objects: [], lines: [], lead: null, at: null });
assert.deepStrictEqual(A.counts(A.SAMPLE).map((k) => k[0]), ['Pedestrian', 'Motorbike', 'Passenger car', 'Truck / bus']);
// the picture: drawn from the car's values and from the sample, the car followed in green
p.tapBasic(30000); p.tapBasic(30300); p.tapBasic(30600); p.activate(0);
cv = draw({ adasView: { helper: 'connected', ageMs: 120, scene: s } });
const px = (x, y) => { const c = new Canvas(400, 200); c.clear('#000000'); A.draw(c, 0, 0, 400, 200, x); return c; };
assert(px(A.SAMPLE) && px({ objects: [], lines: [] }) && px(null));
p.back();
console.log('PASS: 1.4.18 hidden menu (Basic three times): surrounding vehicles (settings screen only) and QR log collection');
