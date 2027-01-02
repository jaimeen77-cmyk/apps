'use strict';
// (1.8.11, the user) the alerts of an engine start do not come again at an auto start-stop restart while Comfort's carOn is
// known; the car switched off and on again is a new drive; without carOn a minute's stop is, as before.
const assert = require('assert'), fs = require('fs'), path = require('path'), A = '../../apps/cluster_redline/';
const { DriveStart } = require(A + 'drive-start'), { TpmsAlert } = require(A + 'tpms-hud'), { IceAlert } = require(A + 'ice-hud'), { WarmUp } = require(A + 'warm-hud'), { BatteryAlert } = require(A + 'danger-hud');
const { settings } = require(A + 'policy'), M = 60000;
const cfg = settings({ hudTpms: 'on', hudIce: 'on', hudIceCold: 'on', hudWarm: 'on', hudBattery: 'on' });
for (const k of ['hudTpmsShow', 'hudIceShow', 'hudWarmShow']) assert.strictEqual(cfg[k], '10s', k);
function car() {
    const s = new DriveStart(), t = new TpmsAlert(), i = new IceAlert(), w = new WarmUp(), b = new BatteryAlert(); let now = 0;
    /** ms long, a frame each 500 ms; which alerts showed */
    return (ms, running, power) => {
        const seen = new Set();
        for (const end = now + ms; now < end; now += 500) {
            const off = s.tick(running, power), P = { FL: 2.0, FR: 2.5, RL: 2.5, RR: 2.5 }, T = { FL: 5, FR: 5, RL: 5, RR: 5 };
            if (t.tick(cfg, P, running, now, off)) seen.add('tpms');
            const v = i.tick(cfg, 1, T, running, now, off); if (v && v.ice !== null) seen.add('ice'); if (v && v.cold !== null) seen.add('cold');
            const u = w.tick(cfg, 40, running, now, off); if (u && !u.done) { w.seen(now); seen.add('warm'); }
            if (b.tick(cfg, 50, running, now, off)) seen.add('battery');
        }
        return [...seen].sort().join();
    };
}
const ALL = 'battery,cold,ice,tpms,warm';
{ const c = car(); c(5000, false, true); assert.strictEqual(c(M, true, true), ALL, 'the first start');
  c(3 * M, false, true); assert.strictEqual(c(M, true, true), '', 'auto start-stop, 3 min: not again');
  c(20 * M, false, true); assert.strictEqual(c(M, true, true), '', '20 min: neither');
  c(5500, false, true); c(10000, false, false); c(500, false, true); assert.strictEqual(c(M, true, true), ALL, 'switched off and on, 16 s: again'); }
for (const p of [null, false]) { const c = car(); c(M, true, p); c(30000, false, p); assert.strictEqual(c(M, true, p), '', '30 s'); c(2 * M, false, p); assert.strictEqual(c(M, true, p), ALL, 'carOn ' + p + ': a minute, as before'); }
{ const c = car(); c(M, true, true); c(M, false, true); c(M, false, null); c(M, false, true); assert.strictEqual(c(M, true, true), ALL, 'Comfort lost during the stop: by the time'); }
{ const c = car(); c(M, true, null); c(M, true, true); c(3 * M, false, true); assert.strictEqual(c(M, true, true), '', 'Comfort there only after the start'); }
// the worker: both by carOn, Comfort's socket open while one of them is on
const w = fs.readFileSync(path.join(__dirname, A, 'worker.js'), 'utf8');
assert(/offDrive = driveStart\.tick\(driveOn, carOn\), offWarm = warmStart\.tick\(engineOn, carOn\)/.test(w));
for (const s of ['tyrePressure, driveOn, at, offDrive', 'tyreTemp, driveOn, at, offDrive', 'batteryCharge, driveOn, at, offDrive', 'oil, engineOn, at, offWarm']) assert(w.includes(s), s);
assert(/comfortPower\.sync\(.*\['hudTpms', 'hudIce', 'hudIceCold', 'hudWarm', 'hudBattery'\]\.some/.test(w));
console.log('PASS: the alerts of an engine start: not at auto start-stop by Comfort\'s carOn, again once the car was switched off; without carOn after a minute');
