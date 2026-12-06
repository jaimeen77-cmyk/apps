'use strict';
// (1.5.73, the user: "find why it takes this CPU, engine on or off") where the app's CPU goes, measured on the car: the
// time its own parts take (the background frame, the helper's messages, the settings screen), summed since the last
// report, and the process's CPU meanwhile (all its threads: V8's, libuv's, the kit's native ones). What the parts do not
// cover is the kit, the car's signals and the threads. Sent with the memory report while the probe log is on.
let ms = {}, prev = null;
/** Adds the time since t0 (process.hrtime()) to the part name. */
function add(name, t0) { if (!t0) return; try { const d = process.hrtime(t0); ms[name] = (ms[name] || 0) + d[0] * 1e3 + d[1] / 1e6; } catch (e) {} }
/** {cpu: ms of CPU since the last call (null the first time), parts: [[name, ms]]}; then starts again. */
function take() {
    let cpu = null;
    try { const c = process.cpuUsage(); if (prev) cpu = Math.round((c.user - prev.user + c.system - prev.system) / 100) / 10; prev = c; } catch (e) {}
    const parts = Object.keys(ms).map((k) => [k, Math.round(ms[k] * 10) / 10]); ms = {};
    return { cpu, parts };
}
module.exports = { add, take };
