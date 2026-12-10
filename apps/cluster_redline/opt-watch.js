'use strict';
// (1.5.85, probe-8 with 1.5.84: V8's memory reducer and code flushing off, and still a jump every 30-60 s with V8's
// compiler at 20-48 MB on one of its helper threads; the compiled code grows to 3 MB and shrinks at a major collection:
// code optimized, thrown away (deoptimized), optimized again) which functions V8 optimizes again and again, only while
// the probe log is on. V8's own %GetOptimizationStatus (its natives syntax allowed for this one function, then off
// again) is asked every POLL_MS for the app's functions: those its modules export, their classes' methods, and the
// closures that register themselves (add()). Each one's count of becoming optimized and of losing it goes with the
// report; probe.txt shows those optimized most often. Nothing is changed in what V8 does.
const POLL_MS = 2000, MAX_FNS = 6000, TOP = 12;
// V8 6.x's status bits (runtime-test.cc OptimizationStatus)
const OPTIMIZED = 1 << 4, MARKED = (1 << 7) | (1 << 8), COMPILING = 1 << 9;
let fresh = [], check = null, list = [], byFn = null, scannedAt = -Infinity, polledAt = -Infinity, polls = 0;

// (1.5.86, probe-9: the app stood still 3-7 s every 10 s while the probe log was on) V8 6.2's %GetOptimizationStatus
// waits, by default, for a function being compiled in the background to be done (50 ms at a time): asked for the outputs'
// tick in the middle of its compile it held the JS thread for the whole compile. Asked with "no sync" now; a V8 without
// that form (V8 9 on, where it no longer waits) is asked with the function alone, an older one not at all.
let neverFn = null; const never = [];
// (1.5.100, the car's repaint about 20 ms, as on a PC with V8's compiler off; 1-2 ms with it) whether the drawing's hot
// functions run optimized on the car: their status bits now, how often optimized and lost; and of the drawing modules'
// functions that have run, how many are optimized now
const HOT = new Set(['kit/canvas.js Canvas._blit', 'kit/canvas.js Canvas._blend', 'kit/canvas.js Canvas.convex', 'fast-convex.js convex', 'kit/canvas.js Canvas.fillRect',
    'kit/canvas.js Canvas.arc', 'kit/canvas.js Canvas.fillPolys', 'kit/canvas.js Canvas.drawImage', 'kit/canvas.js Canvas.text', 'retained-scene.js RetainedScene.add',
    'retained-scene.js RetainedScene.finish', 'retained-scene.js blend', 'component-canvas.js dirtyRects', 'controller.js copyRegions']);
const DRAWING = /^(kit\/|fast-convex|retained-scene|component-canvas|crisp-text|bold-text|band-cache|[a-z-]*draw)/;
const INTERPRETED = 1 << 6;
function natives(src, V) { V.setFlagsFromString('--allow-natives-syntax'); try { return new Function('f', src); } finally { V.setFlagsFromString('--no-allow-natives-syntax'); } }
/** The status function, or false when this V8 does not give it without waiting. */
function enable(v8) {
    if (check !== null) return check;
    check = false; const V = v8 || require('v8');
    try { check = natives('return %GetOptimizationStatus(f, "no sync")', V); } catch (e) {
        try { if (Number(String(process.versions.v8).split('.')[0]) >= 9) check = natives('return %GetOptimizationStatus(f)', V); } catch (e2) { check = false; } }
    try { if (check && typeof check(enable) !== 'number') check = false; } catch (e) { check = false; }
    return check;
}
/** (1.5.86, probe-9: the outputs' tick optimized 23 times and thrown away 22 times in 8 minutes, each compile 10-48 MB
 *  and seconds of a core) a function V8 is not to optimize: it runs in V8's interpreter, the functions it calls are
 *  optimized on their own. Returns true when done. */
function neverOptimize(name, f, v8) {
    if (typeof f !== 'function') return false;
    if (neverFn === null) { neverFn = false; try { neverFn = natives('%NeverOptimizeFunction(f)', v8 || require('v8')); } catch (e) { neverFn = false; } }
    if (!neverFn) return false;
    try { neverFn(f); never.push(String(name).slice(0, 60)); return true; } catch (e) { return false; }
}
function add(name, f) {
    if (typeof f !== 'function' || list.length >= MAX_FNS) return;
    if (!byFn) byFn = new WeakMap(); if (byFn.has(f)) return;
    const e = { name: String(name).slice(0, 60), f, opt: false, times: 0, lost: 0, compiling: 0, last: 0 }; byFn.set(f, e); list.push(e);
}
/** The app's modules' functions (exports, their own functions, their classes' methods). */
function scan(cache, dir) {
    const C = cache || require.cache, D = dir || __dirname, base = (p) => String(p).slice(D.length + 1);
    Object.keys(C).forEach((file) => {
        if (file.indexOf(D) !== 0 || /opt-watch\.js$/.test(file)) return; const m = C[file], ex = m && m.exports, short = base(file);
        const methods = (cls, n) => { const p = cls.prototype; if (!p || p === Function.prototype) return; Object.getOwnPropertyNames(p).forEach((k) => { if (k === 'constructor') return; const d = Object.getOwnPropertyDescriptor(p, k); if (d && typeof d.value === 'function') add(short + ' ' + n + '.' + k, d.value); }); };
        if (typeof ex === 'function') { add(short + ' ' + (ex.name || 'exports'), ex); methods(ex, ex.name || 'exports'); }
        if (ex && typeof ex === 'object') Object.keys(ex).forEach((k) => { let v; try { v = ex[k]; } catch (e) { return; } if (typeof v === 'function') { add(short + ' ' + k, v); methods(v, k); } });
    });
}
/** Every POLL_MS (and the module scan again once a minute: modules required later): each function's status. */
function poll(now, v8) {
    if (now - polledAt < POLL_MS) return; polledAt = now;
    const c = enable(v8); if (!c) return;
    if (now - scannedAt >= 60000) { scannedAt = now; try { scan(); } catch (e) {} }
    polls++;
    for (let i = 0; i < list.length; i++) { const e = list[i]; let s = 0; try { s = c(e.f) | 0; } catch (x) { continue; }
        const o = (s & OPTIMIZED) !== 0; if (o && !e.opt) { e.times++; if (fresh.length < 20 && fresh.indexOf(e.name) < 0) fresh.push(e.name); } else if (!o && e.opt) e.lost++; if (s & (COMPILING | MARKED)) e.compiling++; e.opt = o; e.last = s; }
}
/** For the report: {fns, optimized, polls, top: [[name, times optimized, times lost, now optimized (1/0)]], fresh:
 *  [names optimized since the last take]}, or null. */
function take() {
    if (!check) return check === false ? { error: 'no optimization status in this V8' } : null;
    const f = fresh; fresh = [];
    const top = list.filter((e) => e.times >= 2 || e.lost >= 1).sort((a, b) => b.times + b.lost - a.times - a.lost).slice(0, TOP).map((e) => [e.name, e.times, e.lost, e.opt ? 1 : 0]);
    const hot = list.filter((e) => HOT.has(e.name)).map((e) => [e.name, e.last, e.times, e.lost]);
    const ran = list.filter((e) => DRAWING.test(e.name) && (e.last & (OPTIMIZED | INTERPRETED)) !== 0);
    return { fns: list.length, optimized: list.filter((e) => e.opt).length, polls, top, fresh: f, never: never.slice(), hot, drawing: [ran.length, ran.filter((e) => e.opt).length] };
}
module.exports = { HOT, neverOptimize, never: () => never.slice(), enable, add, scan, poll, take, POLL_MS, OPTIMIZED };
