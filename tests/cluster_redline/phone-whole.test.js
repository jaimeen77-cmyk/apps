'use strict';
// phone app 1.41 (the user: "the bar and the circle alert have no whole layout to choose"): the app's own two designs moved and sized as
// one in the Decorate tab, as the car's Whole layout button does; the other designs have their own first part for it.
// Usage: node phone-whole.test.js <built stage>
const assert = require('assert'), path = require('path'), Module = require('module'), root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const resolve = Module._resolveFilename; Module._resolveFilename = function (q, ...a) { return resolve.call(this, q.startsWith('car/') ? path.join(root, q.slice(4)) : q, ...a); };
const D = require(path.join(root, 'display-config')), S = (x) => JSON.stringify(x), { Engine } = require('../../native/hud-message/web/engine'), { SettingsPage } = require(path.join(root, 'settings-ui')), schema = require(path.join(root, 'kit/app-spec.json')).settings;
const W = 'l:Whole', AUX = ['{"mode":"off","items":[]}', '{"mode":"gauges","items":["boost","torque"]}', '{"mode":"values","items":["oil","coolant","boost","clock"]}'];
[false, true].forEach((small) => {
    new Engine(null, small).designs().forEach((d) => { const e = new Engine(null, small); e.setDesign(d.id); assert.strictEqual(!!e.whole(), /^jam-/.test(d.id), d.name); if (!/^jam-|^none$/.test(d.id)) assert.strictEqual(e.layoutParts()[0].key, 'RpmGauge', d.name + ': its first part is the whole'); });
    ['jam-bar', 'jam-circle'].forEach((id) => AUX.forEach((aux) => [false, true].forEach((mark) => {
        const e = new Engine(null, small), m = [id, aux, mark, small].join(' '); e.setDesign(id); e.v.hudAuxConfig = aux; e.setExtra('mark', mark); const top = e.history.length, was = S(e.values()), feats = () => S(e.features().filter((f) => f.on).map((f) => e.rects(f))), f0 = feats();
        const parts = () => e.wholeParts().map((p) => e.rects(p)[0]).filter(Boolean), p0 = parts(), in_ = e.wholeParts().filter((p) => e.rects(p).length).length; assert(p0.length >= 3, m); assert.strictEqual(e.select(W).id, W); assert.strictEqual(e.sel, W);
        const near = (l, dx, dy, t) => l.forEach((r, i) => assert(Math.abs(r.x - p0[i].x - dx) <= 1.5 && Math.abs(r.y - p0[i].y - dy) <= 1.5, m + t + ' ' + S(r) + S(p0[i]) + dx + ',' + dy));
        // dragged: every part by the same way, held in view, the features stay; one undo
        const g = e.dragStart(); e.drag(g, -14, 9); e.settle(); near(parts(), g.dx, g.dy, ' dragged'); if (aux === AUX[0]) { assert.deepStrictEqual(e.wholeRest(), ['AuxLeft', 'AuxRight']); e.wholeRest().forEach((k) => assert(Math.abs((e.v['hud' + k + 'OffsetY'] || 0) - g.dy) <= 1, m + ': the empty ones too')); } assert(g.dx || g.dy, m); assert.strictEqual(feats(), f0, m + ': the features stay'); assert.strictEqual(e.history.length, top + 1); e.undo(); assert.strictEqual(S(e.values()), was, m); assert.strictEqual(e.sel, W);
        // the arrows, and what is shown of the place
        const s0 = e.spot(); let n = 0; for (let i = 0; i < 5; i++) if (e.nudge(-1, 0)) n++; near(parts(), -n, 0, ' by arrows'); if (n) { assert(e.spot().x < s0.x); assert.strictEqual(e.history.length, top + 1, m + ': steps in a row are one'); e.undo(); } assert.strictEqual(S(e.values()), was, m);
        // the size: as the car's own button does it, width and height apart too
        const car = Object.assign({}, e.v), c = new SettingsPage({ schema, get: (k) => car[k], set: (k, x) => { car[k] = x; }, setMany: (o) => Object.assign(car, o), onChange() {} }, () => {}, 't'); c.selectTab(0); c.open = 'place'; c.placeDisplay = 'hud'; c.placeMode = 'off'; c.openPlace(null); c.selectAllParts(); assert.strictEqual(S([...c.layoutSelected].sort()), S(e.wholeParts().map((p) => p.key).concat(e.wholeRest()).sort()), m + ': the parts the car takes');
        assert(e.axes()); const z = e.size(); assert(e.setSize(z.v - 20), m); for (let i = 0; i < 4; i++) c.adjust(2, -1); const pl = (v) => S(Object.keys(v).filter((k) => /^hud(RpmGauge|Gear|Alert|Aux|RpmValue|Mark|RlRead)/.test(k)).sort().map((k) => [k, v[k]])); assert.strictEqual(e.size().v, z.v - 20); assert.strictEqual(pl(e.v), pl(car), m + ': as in the car'); parts().forEach((r, i) => assert(r.w < p0[i].w, m + ': each smaller')); assert.strictEqual(feats(), f0, m);
        e.first(); assert.strictEqual(e.size().v, 100); near(parts(), 0, 0, ' first place'); while (e.history.length > top) e.undo(); assert.strictEqual(S(e.values()), was, m);
        // among several: all the parts in, with a feature; out again
        e.select(null); e.several(true); e.pick(W); assert(e.has(e.whole())); assert.strictEqual(e.chosen().length, in_); const x = e.features().find((f) => f.on && e.rects(f).length); e.pick(x.id); assert.strictEqual(e.chosen().length, in_ + 1); e.pick(W); assert.strictEqual(S(e.many), S([x.id])); e.several(false);
        // another design: it is not there any more
        e.select(W); e.setDesign('standard'); assert.strictEqual(e.part(e.sel), null); assert.strictEqual(e.part(W), null); assert.strictEqual(e.nudge(1, 0), false);
    })));
}); D.setSmallHud(false);
console.log('PASS: the phone\'s whole layout on the bar and the circle alert: moved, sized and put back as one, as in the car');
