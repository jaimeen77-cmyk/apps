'use strict';
// (1.5.110, the user: "can Comfort's carOn serve the engine-off?") the power-off value check: what the app sees change
// at the engine stop and the power-off, each with the time it changed (Date.now(), ms), handed to the helper with its
// command once a second ({power: {ev: [...]}}); the helper (0.14.13, power-log.js) writes them into power.log beside
// the car's own power state (Lifecycle, VehicleCondition) and Comfort's carOn. Nothing is decided from it yet.
//   engine: 'run' (rpm 100 or more), 'stop' (under 100), 'none' (no rpm for 2.5 s)
//   gear, hud / cluster (the renderer has the display), greet (the greeting's last: shown, bye, bye_not_ready ...)
const MAX = 50;
const s = { last: {}, ev: [] };

/** v: { engine, gear, hud, cluster, greet }; at: Date.now() */
function tick(at, v) {
    Object.keys(v).forEach((k) => {
        const x = v[k] === undefined ? null : v[k];
        if (s.last[k] === x) return;
        s.last[k] = x; s.ev.push({ t: at, k, v: x });
        if (s.ev.length > MAX) s.ev.shift();
    });
}
/** The changes since the last take (for the helper's command). */
function take() { const e = s.ev; s.ev = []; return e; }
function engineOf(rpm, fresh) { return !fresh || typeof rpm !== 'number' ? 'none' : rpm >= 100 ? 'run' : 'stop'; }
function reset() { s.last = {}; s.ev = []; }
module.exports = { tick, take, engineOf, reset };
