'use strict';
// 1.8.15 / helper 0.15.85 (the user: "can it not be on from the start?"; a phone that stays "not connected"): Phone link is on unless
// it was switched off, and the phone page's firewall rule comes back when the car's firewall lost it.
// Usage: node phone-auto.test.js <built cluster_redline stage>
const assert = require('assert'), fs = require('fs'), path = require('path'), root = path.join(path.resolve(process.argv[2]), 'source/javascript'), lead = path.join(__dirname, '../../native/redline-lead');
const P = require(root + '/policy'), { Share } = require(lead + '/share');
assert.strictEqual(P.settings({}).hudMsg, 'on', 'never touched'); assert.strictEqual(P.settings({ hudMsg: 'off' }).hudMsg, 'off', 'switched off stays off'); assert.strictEqual(P.settings({ hudMsg: 'on' }).hudMsg, 'on');
assert.strictEqual(P.settings({}).linkWeather, 'off', 'the weather, which sends the place out, stays off');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
    // a firewall of its own, slow to change; each page open makes one rule
    let rules = 0, made = 0, broken = false, busy = 0; const notes = [], step = (f) => async () => { assert.strictEqual(++busy, 1, 'one change at a time'); await wait(5); busy--; if (broken) throw new Error('no list'); return f(); };
    const fw = { on: step(() => { rules = 1; made++; }), off: step(() => { rules = 0; }), there: step(() => rules > 0), again: 10, look: 30 }, s = new Share(null, null, fw); s.messages = { note: (who, t) => notes.push(t), status() {} };
    const dir = '/var/opt/public/oap/oap_7/data', open = () => s.sync(true, { dir });
    const listen = require('net').Server.prototype.listen; require('net').Server.prototype.listen = function () { return this; };   // (no port taken here)
    open(); await wait(20); assert.strictEqual(rules, 1); assert.strictEqual(s.rule, 'on');
    await wait(80); assert.strictEqual(made, 1, 'there: left as it is'); assert.deepStrictEqual(notes, []);
    rules = 0; await wait(80); assert.strictEqual(rules, 1, 'gone: made again'); assert.strictEqual(made, 2); assert.deepStrictEqual(notes, ['firewall: the way in was gone, opened again']);
    // closed and opened again at once: the old one's removal does not take the new rule
    s.sync(false); open(); await wait(25); assert.strictEqual(rules, 1); assert.strictEqual(s.rule, 'on');
    // the firewall does not answer for a while
    broken = true; rules = 0; await wait(80); broken = false; await wait(80); assert.strictEqual(rules, 1); assert.strictEqual(s.rule, 'on');
    // closed: gone, and not made again
    s.sync(false); await wait(100); assert.strictEqual(rules, 0); assert.strictEqual(s.rule, null); assert.strictEqual(s.looking, null);
    require('net').Server.prototype.listen = listen; console.log('phone-auto: ok');
})().catch((e) => { console.error(e); process.exit(1); });
