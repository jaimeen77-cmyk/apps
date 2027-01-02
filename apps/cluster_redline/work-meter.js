'use strict';
// (1.5.73, the user: "find why it takes this CPU, engine on or off") where the app's CPU goes, measured on the car: the
// time its own parts take (the background frame, the helper's messages, the settings screen), summed since the last
// report, and the process's CPU meanwhile (all its threads: V8's, libuv's, the kit's native ones). What the parts do not
// cover is the kit, the car's signals and the threads. Sent with the memory report while the probe log is on.
// (1.5.75; probe-12: 'frame' 65 % of a core while the app's whole CPU was 20 %, the head unit busy at 97 %) the parts in
// CPU time (process.cpuUsage), not clock time, which counted the time the app waited for a free core; and how many times.
let ms = {}, n = {}, prev = null, on = true;
// (1.8.13) only the probe log reads it: with that off nothing is measured (reading the CPU time at every car signal, frame
// and repaint was itself about a twentieth of the app's work on a PC)
function setOn(v) { v = !!v; if (v === on) return; on = v; ms = {}; n = {}; prev = null; }
/** A mark to measure from: {c: process.cpuUsage()}, or null without a process (the settings screen's test box). */
function start() { if (!on) return null; try { return { c: process.cpuUsage() }; } catch (e) { return null; } }
/** (also: the same time under a second name.) Adds the CPU (or, for a process.hrtime() mark, the clock time) since t0 to the part name, once more. */
function add(name, t0, also) { if (!t0) return; try { let v;
    if (t0.c) { const c = process.cpuUsage(); v = (c.user - t0.c.user + c.system - t0.c.system) / 1000; } else { const d = process.hrtime(t0); v = d[0] * 1e3 + d[1] / 1e6; }
    (also ? [name, also] : [name]).forEach((k) => { ms[k] = (ms[k] || 0) + v; n[k] = (n[k] || 0) + 1; }); } catch (e) {} }
// (1.5.82, probe-4: the JS thread steady at 18-25 %, the jumps all in the other threads, 30-59 %, with the app 20-40 MB
// bigger for a moment) V8's collections watched (perf_hooks, Node 8.5+): the minor and the major ones, how many and how
// long the JS thread stood for them, from the first report on (the probe log on)
let gcObs = null;
function watchGc() {
    if (gcObs !== null) return; gcObs = false;
    try { const P = require('perf_hooks'), C = P.constants || {}, MAJOR = C.NODE_PERFORMANCE_GC_MAJOR, MINOR = C.NODE_PERFORMANCE_GC_MINOR;
        gcObs = new P.PerformanceObserver((list) => { list.getEntries().forEach((e) => { const kd = e.detail && e.detail.kind !== undefined ? e.detail.kind : e.kind, k = kd === MAJOR ? 'gc major' : kd === MINOR ? 'gc minor' : 'gc other'; ms[k] = (ms[k] || 0) + (Number(e.duration) || 0); n[k] = (n[k] || 0) + 1; }); });
        gcObs.observe({ entryTypes: ['gc'] }); } catch (e) { gcObs = false; }
}
/** (1.5.96) counts name once more, with no time (repaint-why.js's 'why:' parts). */
function count(name) { ms[name] = ms[name] || 0; n[name] = (n[name] || 0) + 1; }
// (1.5.97, B-0) the frame's parts: laps(on) gives fp(name), which adds the CPU since the last fp (or laps) to 'fp:'+name;
// nothing measured with on false
const NO_LAP = () => {};
// (1.5.100) another prefix for another split ('rp:', a repaint's stages)
function laps(on, prefix) { if (!on) return NO_LAP; const p = prefix || 'fp:'; let t = start(); return (name) => { add(p + name, t); t = start(); }; }
/** {cpu: ms of CPU since the last call (null the first time), parts: [[name, ms, times]]}; then starts again. */
function take() {
    watchGc();
    let cpu = null;
    try { const c = process.cpuUsage(); if (prev) cpu = Math.round((c.user - prev.user + c.system - prev.system) / 100) / 10; prev = c; } catch (e) {}
    const parts = Object.keys(ms).map((k) => [k, Math.round(ms[k] * 10) / 10, n[k] || 0]); ms = {}; n = {};
    return { cpu, parts };
}
module.exports = { setOn, start, add, count, laps, take };
