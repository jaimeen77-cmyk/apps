'use strict';
// 1.5.88 / helper 0.14.5 (the user: the CPU's real causes were fixed in 1.5.84-1.5.87, so take back what 1.5.64-1.5.75
// slowed down): the AR arrow's flow every 0.1 s, the fuel economy rate over the last 1.2 s, and the helper's probe values
// sent as soon as one changes (the Pedal gauge lagged up to a second).
const assert = require('assert'), path = require('path'), fs = require('fs');
const root = path.join(path.resolve(process.argv[2]), 'source/javascript');
const A = require(root + '/ar-nav'), EG = require(root + '/economy-gauge');
// (1.5.91, the user: the CPU too high) the flow every 0.3 s again
assert.strictEqual(A.phaseAt(0), 0); assert.strictEqual(A.phaseAt(299), 0); assert.strictEqual(A.phaseAt(300), 1, 'a flow step every 0.3 s'); assert.strictEqual(A.phaseAt(750), 2);
// the injection counter once a second: 1000 a second, then 3000 a second; 1.2 s on, only the last two readings count
const f = new EG.Fuel(), probe = (n, at, c) => ({ values: { statusInjectionVolume: { n, at, hex: c.toString(16).padStart(4, '0') + '30' } } });
f.read(probe(1, 0, 0), 0, 50, true); f.read(probe(2, 1000, 1000), 1000, 50, true); f.read(probe(3, 2000, 4000), 2000, 50, true);
const r = f.read(probe(3, 2000, 4000), 2300, 50, true); assert(Math.abs(r.lph - 3000 * EG.UL_TO_LPH) < 1e-9, 'the last second only: ' + r.lph);
const hsrc = fs.readFileSync(path.join(__dirname, '../../native/redline-lead/redline-lead.js'), 'utf8');
// (1.5.91, helper 0.14.6, the user: the CPU too high) the probe's values once a second again (only in the slow messages)
assert(/const VERSION = '0\.(14\.([6-9]|[1-9][0-9])|1[5-9]\.\d+)'/.test(hsrc) && /if \(probe\.line\(l\)\) schedule\(\);/.test(hsrc) && !/probeChanged = true/.test(hsrc), 'the helper: probe values once a second');
assert(/c\.data = this\.coverArt\.data/.test(fs.readFileSync(path.join(__dirname, '../../native/redline-lead/probe.js'), 'utf8')), 'the cover still sent');
console.log('PASS: AR flow 0.3 s, fuel rate 1.2 s, the probe values once a second');
