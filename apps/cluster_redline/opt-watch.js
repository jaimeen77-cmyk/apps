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

/** The status function, or false when this V8 does not give it. */
function enable(v8) {
    if (check !== null) return check;
    check = false;
    try { const V = v8 || require('v8'); V.setFlagsFromString('--allow-natives-syntax');
        try { check = new Function('f', 'return %GetOptimizationStatus(f)'); } finally { V.setFlagsFromString('--no-allow-natives-syntax'); }
        if (typeof check(enable) !== 'number') check = false; } catch (e) { check = false; }
    return check;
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
    return { fns: list.length, optimized: list.filter((e) => e.opt).length, polls, top, fresh: f };
}
module.exports = { enable, add, scan, poll, take, POLL_MS, OPTIMIZED };
