'use strict';
// 1.6.5 (the user): the cursor on a settings button is a white outline, the red fill only the chosen value; a red cursor
// on Off beside the chosen On read as Off on the turn signal screen.
const assert = require('assert'), fs = require('fs'), path = require('path');
const stage = process.argv[2]; if (!stage) { console.log('SKIP: cursor-outline needs a built stage'); process.exit(0); }
const js = path.join(stage, 'source/javascript');
const { Canvas } = require(path.join(js, 'kit/canvas')), { SettingsPage } = require(path.join(js, 'settings-ui')), D = require(path.join(js, 'display-config'));
const spec = JSON.parse(fs.readFileSync(path.join(js, 'kit/app-spec.json'), 'utf8')), v = {}; spec.settings.forEach(s => { v[s.key] = s.default; }); Object.keys(D.defaults).forEach(k => { if (v[k] === undefined) v[k] = D.defaults[k]; });
v.hudTurnSignals = 'on';
const p = new SettingsPage({ schema: spec.settings, get: k => v[k], set: (k, x) => { v[k] = x; }, setMany: o => Object.assign(v, o), onChange() {} }, () => {}, spec.version);
p.selectTab(0); p.open = 'turn'; p.choice = 0;
const px = (cv, x, y) => { const i = (y * cv.w + x) * 4; return [cv.d[i], cv.d[i + 1], cv.d[i + 2]]; };
const cv = p.draw(new Canvas(1600, 520));
// Off (cursor) at 84..796 × 146..210, On (chosen) at 824..1536
const src = fs.readFileSync(path.join(js, 'settings-ui.js'), 'utf8');
assert(/const picker=focused;/.test(src), 'the cursor is the outline everywhere');
assert(/else if\(on\)\{/.test(src) && !/on\|\|focused&&!picker/.test(src), 'only the chosen value is filled');
{ const off = px(cv, 300, 168), on = px(cv, 1100, 168), edge = px(cv, 86, 178);
  assert(on[0] > on[2] + 40, 'On filled red'); assert(!(off[0] > off[2] + 40), 'Off not red'); assert(edge[0] > 200 && edge[1] > 200, 'Off outlined white'); }
console.log('cursor-outline: ok');
