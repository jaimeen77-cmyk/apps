'use strict';
// (1.5.28, helper 0.13.13; the user: look into every suspect) what fills the JS heap and what takes the CPU, measured
// in the app with Node's own inspector (no tool on the car needed), only while the helper takes reports (QR log
// collection on):
// - the JS heap: V8's sampling heap profiler (one sample per SAMPLE_BYTES allocated, small cost) runs from the first
//   report; every HEAP_MS the objects still alive that it sampled are summed by the line that allocated them (a
//   builtin's allocation counts for the nearest JavaScript line above it);
// - the CPU: V8's sampling CPU profiler for CPU_RUN_MS (one sample every CPU_TICK_US), CPU_FIRST_MS after the first
//   report and then every CPU_EVERY_MS; the time is summed by function and line, with the garbage collector apart.
// Each result is sent once with the next report (take()); probe.txt shows the biggest. Unavailable (no inspector in this
// Node): said once, and nothing else runs.
const SAMPLE_BYTES = 64 * 1024, HEAP_FIRST_MS = 5 * 60000, HEAP_MS = 10 * 60000, TOP = 12;
const CPU_FIRST_MS = 3 * 60000, CPU_EVERY_MS = 30 * 60000, CPU_RUN_MS = 20000, CPU_TICK_US = 10000;
let heapSince = 0, session = null, startedAt = 0, heapOn = false, heapAt = 0, cpuAt = 0, cpuOn = false, fresh = {};

const base = (u) => String(u || '').replace(/^.*[\\/]/, '');
const paren = (n) => (!n ? '(native)' : n.charAt(0) === '(' ? n : '(' + n + ')');
const siteOf = (f) => (f && f.url ? base(f.url) + ':' + ((f.lineNumber | 0) + 1) + (f.functionName ? ' ' + f.functionName : '') : null);

/** The heap profile's live objects summed by the JavaScript line that allocated them. */
function heapTop(profile) {
    const sums = new Map(); let total = 0;
    const walk = (n, inherited) => {
        if (!n) return;
        const own = siteOf(n.callFrame), site = own || inherited || paren(n.callFrame && n.callFrame.functionName);
        const self = Number(n.selfSize) || 0;
        if (self) { sums.set(site, (sums.get(site) || 0) + self); total += self; }
        (n.children || []).forEach((c) => walk(c, own || inherited));
    };
    walk(profile && profile.head, null);
    return { total, top: Array.from(sums.entries()).sort((a, b) => b[1] - a[1]).slice(0, TOP) };
}

/** The CPU profile's samples summed by function and line, in % of the time it ran; idle apart. */
function cpuTop(profile) {
    const nodes = (profile && profile.nodes) || [], sums = new Map(); let total = 0, idle = 0;
    nodes.forEach((n) => {
        const hits = Number(n.hitCount) || 0; if (!hits) return;
        const f = n.callFrame || {}, special = /^\((idle|program|garbage collector|root)\)$/.test(f.functionName || '') ? f.functionName : null;
        if (special === '(idle)') { idle += hits; total += hits; return; }
        const site = special || siteOf(f) || paren(f.functionName);
        sums.set(site, (sums.get(site) || 0) + hits); total += hits;
    });
    const pct = (h) => (total ? Math.round(h / total * 1000) / 10 : 0);
    const ms = profile && typeof profile.endTime === 'number' && typeof profile.startTime === 'number' ? Math.round((profile.endTime - profile.startTime) / 1000) : null;
    return { ms, busy: pct(total - idle), top: Array.from(sums.entries()).sort((a, b) => b[1] - a[1]).slice(0, TOP).map((x) => [x[0], pct(x[1])]) };
}

function post(method, params, done) {
    try { session.post(method, params || {}, (e, r) => { if (done) done(e, r); }); } catch (e) { if (done) done(e); }
}

/** Called with each report (every second); now: ms. I: the inspector module (tests). */
// (1.5.31, the user: saving memory costs CPU) the heap sampler off unless asked (opts.heap): its answer is in (probe-14:
// the JS heap is not what grows) and on the car it samples hundreds of times a second; the CPU profile stays
function tick(now, I, opts) {
    const heapWanted = !!(opts && opts.heap);
    if (session === false) return;
    if (!session) {
        try { const S = (I || require('inspector')).Session; session = new S(); session.connect(); } catch (e) { session = false; fresh.error = 'no inspector: ' + String(e && e.message || e).slice(0, 80); return; }
        startedAt = now; heapSince = Date.now();
    }
    if (heapWanted && !heapOn) {
        heapOn = true; heapAt = now - HEAP_MS + HEAP_FIRST_MS;
        post('HeapProfiler.enable', {}, () => post('HeapProfiler.startSampling', { samplingInterval: SAMPLE_BYTES }, (e) => { if (e) fresh.error = 'heap sampling: ' + String(e.message || e).slice(0, 80); }));
    }
    if (heapOn && now - heapAt >= HEAP_MS) {
        heapAt = now;
        // (1.5.30, probe-11: the car's Node 8 has no getSamplingProfile) stopSampling gives the profile; sampling goes on at
        // once (the next profile then holds what was made since; what is still alive of it is what grows)
        const got = (e, r) => { if (e) { fresh.error = 'heap profile: ' + String(e.message || e).slice(0, 80); return; } fresh.heap = Object.assign({ at: Date.now(), since: heapSince }, heapTop(r && r.profile)); };
        post('HeapProfiler.getSamplingProfile', {}, (e, r) => {
            if (!e) { got(e, r); return; }
            post('HeapProfiler.stopSampling', {}, (e2, r2) => { got(e2, r2); heapSince = Date.now(); post('HeapProfiler.startSampling', { samplingInterval: SAMPLE_BYTES }); });
        });
    }
    if (!cpuOn && now - startedAt >= CPU_FIRST_MS && (!cpuAt || now - cpuAt >= CPU_EVERY_MS)) {
        cpuOn = true; cpuAt = now;
        post('Profiler.enable', {}, () => post('Profiler.setSamplingInterval', { interval: CPU_TICK_US }, () => post('Profiler.start', {}, (e) => {
            if (e) { cpuOn = false; fresh.error = 'cpu profile: ' + String(e.message || e).slice(0, 80); return; }
            const t = setTimeout(() => post('Profiler.stop', {}, (e2, r) => { cpuOn = false; post('Profiler.disable');
                if (e2) { fresh.error = 'cpu profile: ' + String(e2.message || e2).slice(0, 80); return; }
                fresh.cpu = Object.assign({ at: Date.now() }, cpuTop(r && r.profile)); }), CPU_RUN_MS);
            if (t.unref) t.unref();
        })));
    }
}

/** The results not sent yet (or null). */
function take() { const f = fresh; fresh = {}; return Object.keys(f).length ? f : null; }

module.exports = { tick, take, heapTop, cpuTop, SAMPLE_BYTES, HEAP_FIRST_MS, HEAP_MS, CPU_FIRST_MS, CPU_EVERY_MS, CPU_RUN_MS };
