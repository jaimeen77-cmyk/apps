'use strict';
// redline-lead 0.13.2 (the user: how much memory does the app use, and what was it when it was closed?): the app sends its
// own memory with its command every second ({t: 'cmd', mem: {pid, rss, heap, ext}}); this keeps a sample every STEP_MS
// for an hour (the app's, the helper's own, the head unit's free memory and the app's resident size as /proc sees it),
// the highest values, and each change of the app's process (a restart: it was closed or crashed). probe.txt shows them.
// Read only: /proc only.
const fs = require('fs');
const STEP_MS = 10000, KEEP = 360, RESTARTS = 20;
const mb = (n) => (typeof n === 'number' && isFinite(n) ? (n / 1048576).toFixed(1) : '?');
function procKb(file, key) {
    try { const m = new RegExp('^' + key + ':\\s+(\\d+)\\s+kB', 'm').exec(fs.readFileSync(file, 'utf8')); return m ? Number(m[1]) * 1024 : null; } catch (e) { return null; }
}
// 0.13.5 (the user's probe.txt: the app restarted each time its memory rose to 210-230 MB, the head unit's own memory
// plentiful): the app's memory cgroup as the kernel keeps it (its limit, now, highest, out-of-memory kills) and the kernel's
// out-of-memory lines (dmesg), read as root, read only, to tell whether the app is killed at a limit.
function readNum(f) { try { const t = fs.readFileSync(f, 'utf8').trim(); return t === 'max' ? Infinity : /^\d+$/.test(t) ? Number(t) : null; } catch (e) { return null; } }
function readKV(f) { const o = {}; try { fs.readFileSync(f, 'utf8').split('\n').forEach((l) => { const m = /^(\S+)\s+(\d+)$/.exec(l.trim()); if (m) o[m[1]] = Number(m[2]); }); } catch (e) {} return o; }
function cgroupOf(pid, root) {
    root = root || '/sys/fs/cgroup'; let lines = [];
    try { lines = fs.readFileSync('/proc/' + pid + '/cgroup', 'utf8').split('\n'); } catch (e) { return null; }
    const P = require('path'), v1 = lines.map((l) => l.split(':')).find((p) => p.length >= 3 && p[1].split(',').indexOf('memory') >= 0);
    if (v1) { const d = P.join(root, 'memory', v1[2]); return { stat: readKV(P.join(d, 'memory.stat')), path: v1[2], v: 1, limit: readNum(P.join(d, 'memory.limit_in_bytes')), now: readNum(P.join(d, 'memory.usage_in_bytes')),
        peak: readNum(P.join(d, 'memory.max_usage_in_bytes')), fails: readNum(P.join(d, 'memory.failcnt')), oom: readKV(P.join(d, 'memory.oom_control')).oom_kill }; }
    const v2 = lines.map((l) => l.split(':')).find((p) => p.length >= 3 && p[0] === '0' && p[1] === '');
    if (v2) { const d = P.join(root, v2[2]), ev = readKV(P.join(d, 'memory.events')); return { stat: readKV(P.join(d, 'memory.stat')), path: v2[2], v: 2, limit: readNum(P.join(d, 'memory.max')), high: readNum(P.join(d, 'memory.high')),
        now: readNum(P.join(d, 'memory.current')), peak: readNum(P.join(d, 'memory.peak')), oom: ev.oom_kill, ooms: ev.oom, maxHits: ev.max }; }
    return null;
}
// 0.13.7 (the user's probe.txt: the app's cgroup /oap.slice/nodejs.slice, shared by every OAP Node app, at its 1000 MB
// limit with 316785 failed allocations): who uses it, each process of that cgroup with its resident size and the app it is
// (the package.json above its working folder, else its command line), read as root, read only.
function appOf(pid) {
    const P = require('path'); let cwd = null; try { cwd = fs.readlinkSync('/proc/' + pid + '/cwd'); } catch (e) {}
    if (cwd) for (const f of [P.join(cwd, '..', 'package.json'), P.join(cwd, '..', 'source', 'package.json'), P.join(cwd, 'package.json')]) {
        try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j && j.name) return String(j.name).slice(0, 40) + (j.version ? ' ' + String(j.version).slice(0, 12) : ''); } catch (e) {} }
    try { return fs.readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0').filter(Boolean).slice(-1)[0].slice(-60); } catch (e) { return '?'; }
}
function cgroupProcs(c, root) {
    if (!c) return [];
    const P = require('path'), d = c.v === 1 ? P.join(root || '/sys/fs/cgroup', 'memory', c.path) : P.join(root || '/sys/fs/cgroup', c.path);
    let pids = []; try { pids = fs.readFileSync(P.join(d, 'cgroup.procs'), 'utf8').split('\n').filter((x) => /^\d+$/.test(x)); } catch (e) { return []; }
    const out = [];
    const walk = (dir, depth) => { if (depth > 3) return; let subs = []; try { subs = fs.readdirSync(dir).filter((n) => { try { return fs.statSync(P.join(dir, n)).isDirectory(); } catch (e) { return false; } }); } catch (e) {}
        subs.forEach((n) => { try { fs.readFileSync(P.join(dir, n, 'cgroup.procs'), 'utf8').split('\n').filter((x) => /^\d+$/.test(x)).forEach((x) => pids.push(x)); } catch (e) {} walk(P.join(dir, n), depth + 1); }); };
    walk(d, 0);
    Array.from(new Set(pids)).slice(0, 60).forEach((pid) => { const rss = procKb('/proc/' + pid + '/status', 'VmRSS'); if (rss === null) return; out.push({ pid: Number(pid), rss, app: appOf(pid) }); });
    return out.sort((a, b) => b.rss - a.rss);
}
// 0.13.11 (the user: is it the CPU?): the app's CPU (its utime + stime, % of one core) and the head unit's (all cores,
// busy %) between two samples, from /proc/<pid>/stat and /proc/stat, read only
/** 0.13.34: the process's threads' CPU since prev ({raw: {tid: {comm, t, at}}, list: [[comm, % of a core]]}). */
function threadsOf(pid, prev, now, readFile) {
    // (0.14.0) the busiest other thread (its id and % of a core): one of V8's helpers or libuv's pool, or many at once
    const rd = readFile || ((f) => fs.readFileSync(f, 'utf8')), raw = {}, by = {}; let dt = null, top = [null, 0];
    fs.readdirSync('/proc/' + pid + '/task').forEach((tid) => { try { const st = rd('/proc/' + pid + '/task/' + tid + '/stat'), comm = st.slice(st.indexOf('(') + 1, st.lastIndexOf(')')), f = st.slice(st.lastIndexOf(')') + 2).split(' ');
        raw[tid] = { comm, t: Number(f[11]) + Number(f[12]), at: now, start: Number(f[19]) };
        // (0.13.43) the JS thread (its id the process's) apart from the other 'node' threads (V8's collector, libuv's pool)
        const name = String(tid) === String(pid) ? 'main (JS)' : comm;
        const p = prev && prev[tid]; if (p && now > p.at) { dt = (now - p.at) / 1000; by[name] = (by[name] || 0) + (raw[tid].t - p.t); if (name !== 'main (JS)' && raw[tid].t - p.t > top[1]) top = [tid, raw[tid].t - p.t]; } } catch (e) {} });
    const hz = 100, list = dt ? Object.keys(by).map((k) => [k, Math.round(by[k] / hz / dt * 1000) / 10]).sort((a, b) => b[1] - a[1]).slice(0, 12) : [];
    // (0.14.1) the busiest one's start, seconds after the process's: V8's helper threads start with it (0.0 s), libuv's pool
    // at its first file or zlib job, the kit's native ones later
    const st = (t) => (raw[t] && raw[pid] && isFinite(raw[t].start) && isFinite(raw[pid].start) ? Math.round((raw[t].start - raw[pid].start) / hz * 10) / 10 : null);
    return { raw, list, count: Object.keys(raw).length, top: dt && top[0] ? [Number(top[0]), Math.round(top[1] / hz / dt * 1000) / 10, st(top[0])] : null };
}
// 0.13.37 (the user's System Monitor: 16, then 17 redline-someip) every redline-someip on the head unit, from /proc: its
// parent (the helper, or 1 for one left behind), its threads, its CPU since the last look (% of one core), its memory
function someipProcs(prev, now, readFile) {
    const rd = readFile || ((f) => fs.readFileSync(f, 'utf8')), raw = {}, list = [];
    fs.readdirSync('/proc').forEach((pid) => { if (!/^\d+$/.test(pid)) return; try { const st = rd('/proc/' + pid + '/stat'); if (st.slice(st.indexOf('(') + 1, st.lastIndexOf(')')) !== 'redline-someip') return;
        const f = st.slice(st.lastIndexOf(')') + 2).split(' '), t = Number(f[11]) + Number(f[12]), p = prev && prev[pid];
        raw[pid] = { t, at: now }; let args = ''; try { args = rd('/proc/' + pid + '/cmdline').split('\0').slice(1, 3).join(' ').slice(0, 60); } catch (e) {}
        list.push({ pid: Number(pid), ppid: Number(f[1]), threads: Number(f[17]), rss: Number(f[21]) * 4096, cpu: p && now > p.at ? Math.round((t - p.t) / ((now - p.at) / 1000)) : null, args }); } catch (e) {} });
    return { raw, list: list.sort((a, b) => a.pid - b.pid) };
}
function cpuOf(pid, readFile) {
    const rd = readFile || ((f) => fs.readFileSync(f, 'utf8'));
    let app = null, total = null, idle = null, cores = 0;
    try { const st = rd('/proc/' + pid + '/stat'), f = st.slice(st.lastIndexOf(')') + 2).split(' '); app = Number(f[11]) + Number(f[12]); } catch (e) {}
    try { rd('/proc/stat').split('\n').forEach((l) => { if (/^cpu\d+\s/.test(l)) cores++; else if (/^cpu\s/.test(l)) { const v = l.trim().split(/\s+/).slice(1).map(Number); total = v.reduce((a, b) => a + b, 0); idle = v[3] + (v[4] || 0); } }); } catch (e) {}
    return { app: isFinite(app) ? app : null, total, idle, cores: cores || 1 };
}
// 0.13.13 (the user: where do the ~100 MB beyond the JS heap and buffers go?): the app's memory map (/proc/<pid>/smaps,
// read only, once a minute, async) summed by kind: the node program, libraries, other files, the C memory heap ([heap]),
// anonymous memory (the JS heap's pages, big C blocks and buffers, threads' memory), stacks; the biggest anonymous areas
function smapsSummary(txt) {
    const kinds = {}, anon = []; let cur = null;
    const add = (k, rss, size) => { const o = kinds[k] || (kinds[k] = { rss: 0, size: 0, n: 0 }); o.rss += rss; o.size += size; o.n++; };
    const flush = () => { if (!cur) return; add(cur.kind, cur.rss, cur.size); if (cur.kind === 'anonymous') anon.push({ rss: cur.rss, size: cur.size, perms: cur.perms }); cur = null; };
    String(txt || '').split('\n').forEach((l) => {
        const h = /^([0-9a-f]+)-([0-9a-f]+)\s+(\S+)\s+\S+\s+\S+\s+\d+\s*(.*)$/.exec(l);
        if (h) { flush(); const p = h[4].trim(), size = parseInt(h[2], 16) - parseInt(h[1], 16);
            const kind = !p ? 'anonymous' : p === '[heap]' ? 'C heap ([heap])' : /^\[stack/.test(p) ? 'stacks' : /^\[/.test(p) ? 'other kernel areas' : /\/node$|\/nodejs$|\/node\d*$/.test(p) ? 'node program' : /\.so(\.|$)/.test(p) ? 'libraries' : 'other files';
            cur = { kind, rss: 0, size, perms: h[3] }; return; }
        const r = /^Rss:\s+(\d+)\s+kB/.exec(l); if (r && cur) cur.rss = Number(r[1]) * 1024;
    });
    flush();
    return { kinds, anon: anon.sort((a, b) => b.rss - a.rss).slice(0, 6), anonAreas: anon.length };
}
class MemoryLog {
    constructor(read, readFile) { this.read = read || procKb; this.readFile = readFile; this.samples = []; this.restarts = []; this.max = {}; this.pid = null; this.lastAt = -Infinity; this.last = null; }
    /** The app's report (from its command); now: ms. */
    app(mem, now) {
        if (!mem || typeof mem !== 'object') return;
        const pid = Number(mem.pid) || null, n = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : null);
        const a = { pid, rss: n(mem.rss), heap: n(mem.heap), ext: n(mem.ext) };
        // (0.13.11, app 1.5.18) the longest the app's event loop stood still since its last report (ms)
        const lag = n(mem.lag); if (lag !== null) this.lagMax = Math.max(this.lagMax || 0, lag);
        // (0.14.1, app 1.5.83) V8's memory outside its heap (the compiler's and the parser's zones; the highest of the
        // reports in each sample) and its compiled code
        // (0.14.3, app 1.5.85) the functions V8 optimized again and again (opt-watch.js), and those optimized this sample
        if (mem.opt && typeof mem.opt === 'object') { const O = mem.opt; this.opt = { fns: Number(O.fns) || 0, optimized: Number(O.optimized) || 0, polls: Number(O.polls) || 0, error: O.error ? String(O.error).slice(0, 80) : null, never: Array.isArray(O.never) ? O.never.slice(0, 8).map((x) => String(x).slice(0, 60)) : [],
            top: Array.isArray(O.top) ? O.top.filter((x) => Array.isArray(x) && x.length >= 4).slice(0, 12).map((x) => [String(x[0]).slice(0, 60), Number(x[1]) || 0, Number(x[2]) || 0, x[3] ? 1 : 0]) : [],
            // (0.14.9, app 1.5.100) the drawing's hot functions: [name, V8's status bits, times optimized, times lost]; and the drawing modules' functions run / optimized
            hot: Array.isArray(O.hot) ? O.hot.filter((x) => Array.isArray(x) && x.length >= 4).slice(0, 16).map((x) => [String(x[0]).slice(0, 60), Number(x[1]) | 0, Number(x[2]) || 0, Number(x[3]) || 0]) : [],
            drawing: Array.isArray(O.drawing) && O.drawing.length >= 2 ? [Number(O.drawing[0]) || 0, Number(O.drawing[1]) || 0] : null };
            if (Array.isArray(O.fresh)) O.fresh.slice(0, 20).forEach((nm) => { const k = String(nm).slice(0, 60); (this.optFresh = this.optFresh || []); if (this.optFresh.length < 8 && this.optFresh.indexOf(k) < 0) this.optFresh.push(k); }); }
        if (Array.isArray(mem.v8m)) { const z = n(mem.v8m[0]), cd = n(mem.v8m[1]); if (z !== null) this.zoneMax = Math.max(this.zoneMax || 0, z); if (cd !== null) this.code = cd; if (typeof mem.v8m[2] === 'string') this.v8keep = mem.v8m[2].slice(0, 80); }
        // (0.13.10, app 1.5.15) the canvases the app made in the last 30 s, by whom, and its new-space cap
        if (mem.alloc && typeof mem.alloc === 'object' && typeof mem.alloc.bytes === 'number') {
            const al = mem.alloc, top = Array.isArray(al.top) ? al.top.filter((x) => Array.isArray(x) && x.length >= 2).slice(0, 8).map((x) => [String(x[0]).slice(0, 40), Number(x[1]) || 0]) : [];
            (this.allocs = this.allocs || []).push({ at: now, bytes: al.bytes, made: Number(al.made) || 0, top, installed: al.installed !== false, gcs: typeof al.gcs === 'number' ? al.gcs : null, trims: typeof al.trims === 'number' ? al.trims : null });
            if (this.allocs.length > 12) this.allocs.shift();
            this.newCap = al.cap && typeof al.cap === 'object' ? Number(al.cap.at) || 0 : null;
        }
        // (0.13.13, app 1.5.28) what fills the JS heap and takes the CPU (the app's own profilers), each kept as it comes
        if (mem.prof && typeof mem.prof === 'object') { const P = mem.prof, top = (a, f) => (Array.isArray(a) ? a.filter((x) => Array.isArray(x) && x.length >= 2).slice(0, 12).map((x) => [String(x[0]).slice(0, 70), f(x[1])]) : []);
            if (P.heap && typeof P.heap === 'object') this.profHeap = { at: Number(P.heap.at) || now, since: Number(P.heap.since) || null, total: Number(P.heap.total) || 0, top: top(P.heap.top, Number) };
            if (P.cpu && typeof P.cpu === 'object') this.profCpu = { at: Number(P.cpu.at) || now, ms: Number(P.cpu.ms) || null, busy: Number(P.cpu.busy) || 0, top: top(P.cpu.top, Number) };
            if (P.error) this.profError = String(P.error).slice(0, 120); }
        // (0.13.34, app 1.5.73) the app's CPU since its last report and the time its own parts took (work-meter.js)
        if (mem.work && typeof mem.work === 'object' && typeof mem.work.cpu === 'number') {
            const parts = {}, times = {}; (Array.isArray(mem.work.parts) ? mem.work.parts : []).forEach((x) => { if (Array.isArray(x) && typeof x[1] === 'number') { parts[String(x[0]).slice(0, 40)] = x[1]; if (typeof x[2] === 'number') times[String(x[0]).slice(0, 40)] = x[2]; } });
            (this.work = this.work || []).push({ at: now, cpu: mem.work.cpu, parts, times }); if (this.work.length > 60) this.work.shift(); }
        if (mem.alloc && mem.alloc.kept && typeof mem.alloc.kept === 'object') this.kept = mem.alloc.kept;
        if (Array.isArray(mem.spaces)) { this.spaces = mem.spaces.filter((x) => Array.isArray(x) && x.length >= 3).slice(0, 12); this.node = String(mem.node || '').slice(0, 20); }
        if (pid && this.pid && pid !== this.pid) {
            this.restarts.push({ at: now, from: this.pid, to: pid, before: this.last, sample: this.samples[this.samples.length - 1] || null });
            if (this.restarts.length > RESTARTS) this.restarts.shift();
        }
        if (pid) this.pid = pid;
        this.last = Object.assign({ at: now }, a);
        if (now - this.lastAt < STEP_MS) return;
        this.lastAt = now;
        if (pid && this.cgroups !== false) { try { this.cgroup = cgroupOf(pid); } catch (e) { this.cgroup = null; }
            if (now - (this.procsAt || -Infinity) >= 30000) { this.procsAt = now; try { this.procs = cgroupProcs(this.cgroup); } catch (e) { this.procs = []; } } }
        if (now - (this.kernelAt || -Infinity) > 60000 && this.kernel !== false) { this.kernelAt = now; this.readKernel(); this.readTmp(); this.readJournal(); this.readSmaps(); }
        const s = { at: now, app: a, vm: pid ? this.read('/proc/' + pid + '/status', 'VmRSS') : null,
            helper: process.memoryUsage().rss, free: this.read('/proc/meminfo', 'MemAvailable') };
        // (0.13.11) CPU since the last sample, and the longest stop of the app's event loop meanwhile
        if (pid) { const c = cpuOf(pid, this.readFile), p = this.cpuPrev;
            if (p && p.pid === pid && c.app !== null && p.app !== null && c.total > p.total) { const dt = c.total - p.total;
                s.cpu = Math.round((c.app - p.app) / (dt / c.cores) * 100); s.sys = Math.round((dt - (c.idle - p.idle)) / dt * 100); }
            this.cpuPrev = Object.assign({ pid }, c); }
        // (0.13.34) the app's CPU by thread (/proc/<pid>/task/*/stat: its JS thread, V8's and libuv's, the kit's native ones)
        if (pid) { try { this.threads = threadsOf(pid, this.threadPrev, now); this.threadPrev = this.threads.raw; } catch (e) { this.threads = null; } }
        if (this.threads && this.threads.list.length) { const m = this.threads.list.find((x) => x[0] === 'main (JS)'), o = this.threads.list.filter((x) => x[0] !== 'main (JS)').reduce((a, x) => a + x[1], 0); s.thr = [m ? Math.round(m[1]) : 0, Math.round(o), this.threads.count, this.threads.top ? this.threads.top[0] : null, this.threads.top ? Math.round(this.threads.top[1]) : null, this.threads.top ? this.threads.top[2] : null]; }
        if (now - (this.someipAt || -Infinity) >= 30000) { this.someipAt = now; try { this.someip = someipProcs(this.someip && this.someip.raw, now, this.readFile); } catch (e) { this.someip = null; } }
        s.lag = this.lagMax || 0; this.lagMax = 0;
        if (this.optFresh && this.optFresh.length) { s.opt = this.optFresh; this.optFresh = []; }
        if (typeof this.zoneMax === 'number') { s.zone = this.zoneMax; this.zoneMax = null; } if (typeof this.code === 'number') s.code = this.code;
        // (0.13.36; probe-11: the minute of CPU by part was the QR page's own minute) each sample's parts, % of one core
        const prevAt = this.samples.length ? this.samples[this.samples.length - 1].at : null;
        if (prevAt !== null && this.work && this.work.length) { const span = (now - prevAt) / 1000, sum = {};
            const cnt = {}; this.work.filter((w) => w.at > prevAt).forEach((w) => Object.keys(w.parts).forEach((k) => { sum[k] = (sum[k] || 0) + w.parts[k]; if (w.times && typeof w.times[k] === 'number') cnt[k] = (cnt[k] || 0) + w.times[k]; }));
            // (0.13.37, app 1.5.75) the repaints a second next to the paint's CPU
            if (span > 0) s.parts = Object.keys(sum).filter((k) => k.indexOf('sig:') !== 0 && k.indexOf('why:') !== 0 && k.indexOf('fp:') !== 0 && k.indexOf('rp:') !== 0).sort().map((k) => [k, Math.round(sum[k] / span / 10), (k === 'paint' || k === 'signals' || k.indexOf('gc ') === 0) && cnt[k] !== undefined ? Math.round(cnt[k] / span * 10) / 10 : null]);
            // (0.14.7, app 1.5.96) what made the displays repaint in these 10 s, a second (the four most)
            if (span > 0) { const w = Object.keys(cnt).filter((k) => k.indexOf('why:') === 0).sort((a, b) => cnt[b] - cnt[a]).slice(0, 4); if (w.length) s.why = w.map((k) => [k.slice(4), Math.round(cnt[k] / span * 10) / 10]); }
            // (0.14.8, app 1.5.97, B-0) the frame's parts in these 10 s, % of one core (the five most)
            if (span > 0) { const f = Object.keys(sum).filter((k) => k.indexOf('fp:') === 0).sort((a, b) => sum[b] - sum[a]).slice(0, 5); if (f.length) s.fp = f.map((k) => [k.slice(3), Math.round(sum[k] / span) / 10]); } }
        this.samples.push(s); if (this.samples.length > KEEP) this.samples.shift();
        const up = (k, v) => { if (typeof v === 'number' && !(this.max[k] && this.max[k].v >= v)) this.max[k] = { v, at: now }; };
        up('rss', a.rss); up('heap', a.heap); up('ext', a.ext); up('vm', s.vm); up('helper', s.helper); up('cpu', s.cpu); up('sys', s.sys); up('lag', s.lag);
        if (typeof s.free === 'number' && !(this.max.lowFree && this.max.lowFree.v <= s.free)) this.max.lowFree = { v: s.free, at: now };
    }
    // the kernel's out-of-memory lines (dmesg, read only, at most once a minute, never waited for)
    // (0.13.8) the RAM disk: the cgroup's 842 MB held only 235 MB of processes (the rest files, the shared /tmp tmpfs
    // among them): /tmp's use and its biggest entries (df, du: read only, never waited for)
    readTmp() {
        const cp = require('child_process');
        try { cp.execFile('df', ['-k', '/tmp'], { timeout: 3000 }, (e, out) => { const l = String(out || '').trim().split('\n').pop() || ''; const p = l.split(/\s+/); this.tmpDf = p.length >= 5 ? { size: Number(p[1]) * 1024, used: Number(p[2]) * 1024, fs: p[0] } : null; }); } catch (e) {}
        try { cp.execFile('sh', ['-c', 'du -sk /tmp/* /tmp/.[!.]* 2>/dev/null | sort -n | tail -12'], { timeout: 8000, maxBuffer: 1024 * 1024 }, (e, out) => {
            this.tmpTop = String(out || '').trim().split('\n').filter(Boolean).map((l) => { const m = /^(\d+)\s+(.*)$/.exec(l); return m ? { kb: Number(m[1]), path: m[2].slice(0, 120) } : null; }).filter(Boolean).reverse(); }); } catch (e) {}
    }
    // (0.13.9) why the app is restarted, as the head unit's app manager writes it: the system journal's lines about this
    // app (its id, its user id oap_<n>) and about killing / memory / watchdogs, the last 40 (journalctl, read only, async)
    readJournal() {
        const uid = this.pid ? (() => { try { const m = /Uid:\s+(\d+)/.exec(fs.readFileSync('/proc/' + this.pid + '/status', 'utf8')); return m ? m[1] : null; } catch (e) { return null; } })() : null;
        if (uid) this.uid = uid;
        const words = ['cluster_redline'].concat(this.uid ? [this.uid, 'oap_' + this.uid] : []).map((w) => w.replace(/[^\w]/g, ''));
        const re = new RegExp(words.join('|') + '|memory limit|out of memory|watchdog|killing|killed|sigkill|lowmem|rss limit|restart', 'i');
        try { require('child_process').execFile('journalctl', ['--no-pager', '-n', '4000', '-o', 'short-iso'], { timeout: 8000, maxBuffer: 16 * 1024 * 1024 }, (e, out) => {
            if (e && !out) { this.journalError = String(e.message || e).slice(0, 120); return; }
            this.journal = String(out || '').split('\n').filter((l) => re.test(l) && !/redline-lead|redline-someip/.test(l)).slice(-40).map((l) => l.slice(0, 300)); }); } catch (e) { this.journalError = String(e.message || e); }
    }
    readSmaps() {
        const pid = this.pid; if (!pid) return;
        try { fs.readFile('/proc/' + pid + '/smaps', 'utf8', (e, txt) => { if (e) { this.smapsError = String(e.message || e).slice(0, 120); return; } this.smaps = Object.assign({ at: Date.now(), pid }, smapsSummary(txt)); this.smapsError = null; }); } catch (e) { this.smapsError = String(e.message || e); }
    }
    readKernel() {
        try { require('child_process').execFile('dmesg', [], { timeout: 3000, maxBuffer: 4 * 1024 * 1024 }, (e, out) => {
            if (e && !out) { this.kernelError = String(e.message || e).slice(0, 120); return; }
            this.kernelLines = String(out || '').split('\n').filter((l) => /out of memory|oom|killed process|memory cgroup|lowmemory|lmk/i.test(l)).slice(-15).map((l) => l.slice(0, 240)); }); } catch (e) { this.kernelError = String(e.message || e); }
    }
    text(now) {
        now = now || Date.now(); const t = (at) => new Date(at).toISOString().slice(11, 19);
        const line = (s) => t(s.at) + '  app rss ' + mb(s.app.rss) + ' MB (heap ' + mb(s.app.heap) + ', buffers ' + mb(s.app.ext) + ')' + (s.vm !== null ? ' · /proc ' + mb(s.vm) : '') +
            ' · helper ' + mb(s.helper) + ' · head unit free ' + mb(s.free) + ' MB' + cpuText(s);
        // (0.13.11) CPU: the app's (% of one core), the head unit's (all cores), the longest stop of the app's event loop
        function cpuText(s) { return (typeof s.cpu === 'number' ? ' · cpu app ' + s.cpu + '% head unit ' + s.sys + '%' : '') + (s.lag ? ' · stopped ' + (s.lag / 1000).toFixed(1) + ' s' : '') + (s.thr ? ' · threads: JS ' + s.thr[0] + '% others ' + s.thr[1] + '%' + (s.thr[2] ? ' (' + s.thr[2] + ' threads' + (s.thr[3] ? ', busiest ' + s.thr[3] + ' ' + s.thr[4] + '%' + (typeof s.thr[5] === 'number' ? ' started +' + s.thr[5] + ' s' : '') : '') + ')' : '') : '') + (s.opt ? ' · optimized: ' + s.opt.join(', ') : '') + (typeof s.zone === 'number' ? ' · V8 compiler ' + (s.zone / 1048576).toFixed(1) + ' MB' + (typeof s.code === 'number' ? ' code ' + (s.code / 1048576).toFixed(1) + ' MB' : '') : '') + (s.parts && s.parts.length ? ' · ' + s.parts.map((x) => x[0] + ' ' + x[1] + '%' + (typeof x[2] === 'number' ? ' (' + x[2] + '/s)' : '')).join(' ') : '') + (s.why ? ' · repainted for: ' + s.why.map((x) => x[0] + ' ' + x[1] + '/s').join(', ') : '') + (s.fp ? ' · frame by part: ' + s.fp.map((x) => x[0] + ' ' + x[1] + '%').join(' ') : ''); }
        const out = ['## memory (the app reports every second, kept every 10 s for an hour; MB)'];
        if (!this.samples.length) { out.push('no report from the app yet (Cluster Redline 1.5.7 or later, QR log collection on)', ''); return out.join('\n') + '\n'; }
        out.push('now: ' + line(this.samples[this.samples.length - 1]) + (now - this.samples[this.samples.length - 1].at > 30000 ? '  (no report for ' + Math.round((now - this.samples[this.samples.length - 1].at) / 1000) + ' s: the app stopped?)' : ''));
        const mx = (k, label) => this.max[k] ? label + ' ' + mb(this.max[k].v) + ' at ' + t(this.max[k].at) : null;
        out.push('highest: ' + [mx('rss', 'app rss'), mx('heap', 'heap'), mx('ext', 'buffers'), mx('vm', '/proc'), mx('helper', 'helper'), this.max.cpu ? 'cpu app ' + this.max.cpu.v + '% at ' + t(this.max.cpu.at) : null, this.max.sys ? 'cpu head unit ' + this.max.sys.v + '% at ' + t(this.max.sys.at) : null, this.max.lag && this.max.lag.v ? 'longest stop ' + (this.max.lag.v / 1000).toFixed(1) + ' s at ' + t(this.max.lag.at) : null].filter(Boolean).join(' · ') + (this.max.lowFree ? ' · lowest head unit free ' + mb(this.max.lowFree.v) + ' at ' + t(this.max.lowFree.at) : ''));
        out.push('app restarts (closed or crashed, then started again): ' + (this.restarts.length ? '' : 'none'));
        this.restarts.forEach((r) => out.push('  ' + t(r.at) + ' pid ' + r.from + ' -> ' + r.to + (r.before ? '; its last report ' + t(r.before.at) + ': rss ' + mb(r.before.rss) + ', heap ' + mb(r.before.heap) + ', buffers ' + mb(r.before.ext) : '') + (r.sample ? cpuText(r.sample) : '')));
        const c = this.cgroup, M = (v) => (v === Infinity ? 'none' : mb(v));
        // (0.13.13) the app's memory map by kind (rss: in memory now; size: reserved)
        if (this.smaps) { const S = this.smaps, ks = Object.keys(S.kinds).sort((a, b) => S.kinds[b].rss - S.kinds[a].rss), tot = ks.reduce((a, k) => a + S.kinds[k].rss, 0);
            out.push('the app\'s memory map at ' + t(S.at) + ' (pid ' + S.pid + '; in memory / reserved MB): total ' + mb(tot) + ' · ' + ks.map((k) => k + ' ' + mb(S.kinds[k].rss) + '/' + mb(S.kinds[k].size)).join(' · '));
            const js = this.spaces ? this.spaces.reduce((a, x) => a + (Number(x[2]) || 0), 0) : null, an = S.kinds.anonymous;
            if (an) out.push('  anonymous ' + mb(an.rss) + ' in ' + S.anonAreas + ' areas' + (js !== null ? '; of it the JS heap reserves up to ' + mb(js) + ', so big C blocks, buffers and threads at least ' + mb(Math.max(0, an.rss - js)) : '') + '; the biggest: ' + S.anon.map((a) => mb(a.rss) + '/' + mb(a.size)).join(' · '));
        } else if (this.smapsError) out.push('the app\'s memory map: not read (' + this.smapsError + ')');
        if (this.spaces) out.push('the app\'s JS heap by space (Node ' + (this.node || '?') + '; used / reserved MB): ' + this.spaces.map((x) => String(x[0]).slice(0, 20) + ' ' + mb(x[1]) + '/' + mb(x[2])).join(' · '));
        // (0.13.13) what the app keeps on purpose, and its profiles
        if (this.kept) { const k = this.kept; out.push('kept on purpose: ' + (Number(k.scenes) || 0) + ' output scenes ' + mb(Number(k.sceneBytes) || 0) + ' MB (+ pool ' + mb(Number(k.poolBytes) || 0) + ') · ' + (Number(k.layers) || 0) + ' menu picture layers ' + mb(Number(k.layerBytes) || 0) + ' MB (in software)'); }
        if (this.profHeap) { const h = this.profHeap; out.push('the JS heap by the line that made it (objects still alive, sampled since ' + (h.since ? t(h.since) : '?') + '; at ' + t(h.at) + '; ' + mb(h.total) + ' MB in all):');
            h.top.forEach((x) => out.push('  ' + mb(x[1]).padStart(6) + '  ' + x[0])); }
        // (0.13.34, app 1.5.73) the app's CPU split: its own parts against all of it, over its last minute of reports
        if (this.work && this.work.length) { const W = this.work, cpu = W.reduce((a, w) => a + w.cpu, 0), span = Math.max(1, (W[W.length - 1].at - W[0].at) / 1000 + 1), parts = {};
            W.forEach((w) => Object.keys(w.parts).forEach((k) => { parts[k] = (parts[k] || 0) + w.parts[k]; }));
            const sub = (k) => k === 'paint' || k.indexOf('fp:') === 0 || k.indexOf('rp:') === 0 || k.indexOf('sig:') === 0 || k.indexOf('gc ') === 0, own = Object.keys(parts).reduce((a, k) => a + (sub(k) ? 0 : parts[k]), 0), pc = (v) => (v / span / 10).toFixed(1) + '%';
            if (this.opt) out.push('functions V8 optimized again and again (app 1.5.85; ' + this.opt.fns + ' watched, ' + this.opt.optimized + ' optimized now, every 2 s since the probe log came on' + (this.opt.error ? '; ' + this.opt.error : '') + (this.opt.never.length ? '; never optimized (1.5.86): ' + this.opt.never.join(', ') : '') + '): ' + (this.opt.top.length ? this.opt.top.map((x) => x[0] + ' ' + x[1] + 'x optimized, ' + x[2] + 'x lost' + (x[3] ? '' : ' (not now)')).join(' · ') : 'none yet'));
            // (0.14.9, app 1.5.100) whether the drawing's hot functions run optimized (V8 6.x status bits: 16 optimized, 64 in the interpreter, 2 never optimized, 8 thrown away before)
            if (this.opt && (this.opt.hot.length || this.opt.drawing)) { const st = (b) => (b & 16 ? 'optimized' : b & 2 ? 'never optimized' : b & 64 ? 'interpreter' : 'not run yet') + (b & 8 ? ', deoptimized before' : '') + (b & 896 ? ', being optimized' : '');
                out.push('the drawing\'s functions in V8 (app 1.5.100; now, every 2 s' + (this.opt.drawing ? '; of the drawing modules\' functions that ran, ' + this.opt.drawing[1] + ' of ' + this.opt.drawing[0] + ' optimized' : '') + '): ' + this.opt.hot.map((x) => x[0] + ' ' + st(x[1]) + (x[2] || x[3] ? ' (' + x[2] + 'x optimized, ' + x[3] + 'x lost)' : '')).join(' · ')); }
            if (typeof this.v8keep === 'string') out.push('V8 keeps its compiled code (app 1.5.84): ' + (this.v8keep ? 'no ' + this.v8keep.split(' ').join(', no ') : 'nothing set'));
            out.push('the app\'s CPU by part (' + Math.round(span) + ' s, % of one core): all ' + pc(cpu) + ' · ' + Object.keys(parts).filter((k) => k.indexOf('sig:') !== 0 && k.indexOf('why:') !== 0 && k.indexOf('fp:') !== 0 && k.indexOf('rp:') !== 0).sort((a, b) => parts[b] - parts[a]).map((k) => k + ' ' + pc(parts[k])).join(' · ') + ' · the rest (the kit, the signals\' native side, collections, threads; paint is part of frame, the gc parts are the JS thread stopped for V8 collections, inside the others) ' + pc(Math.max(0, cpu - own)));
            // (0.13.40, app 1.5.78) the car's signals by interface: their handlers' CPU and how many a second
            const cnt = {}; W.forEach((w) => Object.keys(w.times || {}).forEach((k) => { cnt[k] = (cnt[k] || 0) + w.times[k]; }));
            const sg = Object.keys(parts).filter((k) => k.indexOf('sig:') === 0).sort((a, b) => parts[b] - parts[a]).slice(0, 10);
            // (0.14.7, app 1.5.96) what made each display repaint (what in its frame key changed), a second over the minute
            const wy = Object.keys(cnt).filter((k) => k.indexOf('why:') === 0).sort((a, b) => cnt[b] - cnt[a]).slice(0, 16);
            if (wy.length) out.push('what made the displays repaint (app 1.5.96; what in the frame changed, a second over the last minute; rpm / gear: the Redline layout\'s data, speed / readouts / eco / music: its values, Direction / Text / Lanes: navigation, ar: the AR arrow, settings: a setting or the preview): ' + wy.map((k) => k.slice(4) + ' ' + Math.round(cnt[k] / span * 10) / 10 + '/s').join(' · '));
            // (0.14.8, app 1.5.97, B-0) the frame's time by part: where the frame goes without a repaint
            const fps = Object.keys(parts).filter((k) => k.indexOf('fp:') === 0).sort((a, b) => parts[b] - parts[a]);
            if (fps.length) out.push('the frame by part (app 1.5.97; % of one core; screens: the cluster\'s and the HUD\'s state, keys and paint; layouts: the compass, pedal, music and AR data; helper: the helper\'s data, PDC, speed cameras; overlays: the traffic light, weather, music line, PDC, lane picture; others: doors, blind spot, greeting, car alerts; status: the status every 0.5 s): ' + fps.map((k) => k.slice(3) + ' ' + pc(parts[k]) + ' (' + ((parts[k] / Math.max(1, cnt[k] || 1))).toFixed(2) + ' ms)').join(' · '));
            // (0.14.9, app 1.5.100) a repaint by stage: draw (the parts and their compositing), compare (with the frame sent), send (to the renderer), copy (into the sent frame)
            const rps = ['draw', 'compare', 'send', 'copy'].filter((k) => parts['rp:' + k] !== undefined);
            if (rps.length) out.push('a repaint by stage (app 1.5.100; % of one core, ms each time): ' + rps.map((k) => k + ' ' + pc(parts['rp:' + k]) + ' (' + (parts['rp:' + k] / Math.max(1, cnt['rp:' + k] || 1)).toFixed(2) + ' ms)').join(' · '));
            if (sg.length) out.push('the car\'s signals by interface (their handlers, % of one core, a second): ' + sg.map((k) => k.slice(4) + ' ' + pc(parts[k]) + ' ' + Math.round((cnt[k] || 0) / span * 10) / 10 + '/s').join(' · ')); }
        if (this.someip) { const L = this.someip.list, me = process.pid; out.push('redline-someip on the head unit (every 30 s): ' + L.length + (typeof this.extra === 'function' ? (() => { try { return ' (' + this.extra() + ')'; } catch (e) { return ''; } })() : '') + (L.length ? ' · ' + L.filter((x) => x.ppid === me).length + ' of this helper, ' + L.filter((x) => x.ppid !== me).length + ' of others or left behind · threads ' + L.reduce((a, x) => a + x.threads, 0) + ' · memory ' + mb(L.reduce((a, x) => a + x.rss, 0)) + ' MB · cpu ' + L.reduce((a, x) => a + (x.cpu || 0), 0) + '%' : ''));
            L.forEach((x) => out.push('  pid ' + x.pid + ' parent ' + (x.ppid === me ? 'helper' : x.ppid) + ' · threads ' + x.threads + ' · ' + mb(x.rss) + ' MB' + (x.cpu !== null ? ' · cpu ' + x.cpu + '%' : '') + ' · ' + x.args)); }
        if (this.threads && this.threads.list.length) out.push('the app\'s CPU by thread (' + this.threads.count + ' threads, % of one core over 10 s): ' + this.threads.list.map((x) => x[0] + ' ' + x[1] + '%').join(' · '));
        if (this.profCpu) { const c = this.profCpu; out.push('the app\'s CPU by function (' + (c.ms ? Math.round(c.ms / 1000) + ' s' : '?') + ' at ' + t(c.at) + '; busy ' + c.busy + '% of that time):');
            c.top.forEach((x) => out.push('  ' + String(x[1]).padStart(5) + '%  ' + x[0])); }
        if (this.profError) out.push('profiles: ' + this.profError);
        if (this.allocs && this.allocs.length) {
            out.push('canvases the app made (every 30 s; MB made / how many; new space ' + (this.newCap ? 'capped at ' + mb(this.newCap) : 'not capped') + '):');
            this.allocs.forEach((a) => out.push('  ' + t(a.at) + '  ' + mb(a.bytes) + ' / ' + a.made + (a.installed ? '' : ' (not counted)') + (a.gcs ? ' · collected ' + a.gcs + 'x' : '') + (a.trims ? ' · pools let go ' + a.trims + 'x' : '') + (a.top.length ? '  ' + a.top.map((x) => x[0] + ' ' + mb(x[1])).join(' · ') : '')));
        }
        out.push('the app\'s memory limit (cgroup' + (c ? ' v' + c.v + ' ' + c.path : '') + '): ' + (c ? 'limit ' + M(c.limit) + (c.high !== undefined && c.high !== null ? ' · high ' + M(c.high) : '') + ' · now ' + M(c.now) + ' · highest ' + M(c.peak) +
            ' · out-of-memory kills ' + (c.oom === undefined || c.oom === null ? '?' : c.oom) + (c.maxHits !== undefined ? ' · at the limit ' + c.maxHits + 'x' : '') + (c.fails !== undefined && c.fails !== null ? ' · failed allocations ' + c.fails : '') : 'not found'));
        if (c && c.stat && Object.keys(c.stat).length) { const st = c.stat, g = (k) => (typeof st[k] === 'number' ? mb(st[k]) : '?');
            out.push('  what it holds (memory.stat): ' + (c.v === 1 ? 'processes (rss) ' + g('total_rss') + ' · file cache ' + g('total_cache') + ' · of it RAM-disk / shared ' + g('total_shmem') + ' · mapped files ' + g('total_mapped_file') + ' · inactive files ' + g('total_inactive_file')
                : 'processes (anon) ' + g('anon') + ' · files ' + g('file') + ' · of it RAM-disk / shared ' + g('shmem') + ' · inactive files ' + g('inactive_file'))); }
        if (this.tmpDf) out.push('the RAM disk /tmp (' + this.tmpDf.fs + '): ' + mb(this.tmpDf.used) + ' of ' + mb(this.tmpDf.size) + ' MB used');
        if (this.tmpTop && this.tmpTop.length) { out.push('its biggest entries:'); this.tmpTop.forEach((t) => out.push('  ' + (t.kb / 1024).toFixed(1).padStart(7) + ' MB  ' + t.path)); }
        if (this.procs && this.procs.length) { out.push('who uses it (each process of that cgroup, every 30 s; the app by its package):');
            this.procs.slice(0, 15).forEach((p) => out.push('  ' + mb(p.rss).padStart(7) + ' MB  pid ' + p.pid + '  ' + p.app + (p.pid === this.pid ? '  <- this app' : '')));
            out.push('  total ' + mb(this.procs.reduce((t, p) => t + p.rss, 0)) + ' MB in ' + this.procs.length + ' processes'); }
        out.push('the system journal about this app (user ' + (this.uid || '?') + ') and app restarts, the last 40:' + (this.journal && this.journal.length ? '' : ' ' + (this.journalError ? 'not read: ' + this.journalError : this.journal ? 'none' : 'not read yet')));
        (this.journal || []).forEach((l) => out.push('  ' + l));
        out.push('the kernel\'s out-of-memory lines (dmesg, the last 15):' + (this.kernelLines && this.kernelLines.length ? '' : ' ' + (this.kernelError ? 'not read: ' + this.kernelError : this.kernelLines ? 'none' : 'not read yet')));
        (this.kernelLines || []).forEach((l) => out.push('  ' + l));
        out.push('samples (newest last):'); this.samples.slice(-60).forEach((s) => out.push('  ' + line(s)));
        return out.join('\n') + '\n\n';
    }
}
// 0.13.3 (the user: the app closed again, its memory was fine): the kit writes an uncaught error to the app's own log
// (<data>/<id>.log, 'FATAL uncaught: <stack>', and errors / warnings) before the app exits; probe.txt shows its crashes in
// full and the last errors / warnings. Read only, the app's data folder only (the share's, checked there), the end of each file.
const LOGS = ['cluster_redline.log.1', 'cluster_redline.log', 'cluster_redline_en.log.1', 'cluster_redline_en.log'], TAIL = 256 * 1024;
const STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/;
function tail(file) {
    let fd = null;
    try { const st = fs.lstatSync(file); if (!st.isFile()) return ''; fd = fs.openSync(file, 'r'); const n = Math.min(TAIL, st.size), b = Buffer.alloc(n);
        fs.readSync(fd, b, 0, n, st.size - n); return b.toString('utf8'); } catch (e) { return ''; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
// 0.13.5 (the user's probe.txt: the helper read an old cluster_redline.log of 11-29, its last lines empty): the app reads its
// own log (its id as installed can differ) and sends it with its command (Cluster Redline 1.5.10, sent: {file, size, at, ends,
// fatal, issues, last}); the helper adds the folder's .log files as it sees them (a link is named, not followed).
function listLogs(dir) {
    let names = []; try { names = fs.readdirSync(dir).filter((n) => /\.log(\.1)?$/.test(n) && !/^(nav-probe|road-alerts)\.log/.test(n)); } catch (e) { return 'the folder cannot be listed'; }
    return names.map((n) => { try { const p = require('path').join(dir, n), l = fs.lstatSync(p);
        if (l.isSymbolicLink()) { let t = '?'; try { t = fs.readlinkSync(p); } catch (e) {} return n + ' -> ' + t + ' (a link, not read)'; }
        return n + ' ' + Math.round(l.size / 1024) + ' KB, written ' + new Date(l.mtime).toISOString().slice(0, 19); } catch (e) { return n + ' ?'; } }).join(' · ') || 'none';
}
function appLog(dir, sent, sentAt) {
    const out = ['## the app\'s own log (helper 0.13.5: sent by the app itself, Cluster Redline 1.5.10 or later)'];
    out.push('the folder\'s log files: ' + (dir ? listLogs(dir) : 'the folder is not known yet (QR log collection on)'));
    if (!sent || typeof sent !== 'object') { out.push('no log sent by the app yet (it sends it every 30 s)', ''); return out.join('\n') + '\n'; }
    const arr = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' || Array.isArray(x)) : []);
    out.push('file: ' + String(sent.file || '?').slice(0, 80) + ' · ' + Math.round((Number(sent.size) || 0) / 1024) + ' KB · written ' + String(sent.at || '?').slice(0, 19) + (sentAt ? ' · sent ' + new Date(sentAt).toISOString().slice(11, 19) : ''));
    const ends = arr(sent.ends), fatal = arr(sent.fatal), issues = arr(sent.issues), last = arr(sent.last);
    out.push('starts, ends, signals, blocked moments (the last 30):' + (ends.length ? '' : ' none')); ends.forEach((l) => out.push('  ' + String(l).slice(0, 300)));
    out.push('crashes (FATAL): ' + (fatal.length ? fatal.length + ', the last three:' : 'none'));
    fatal.forEach((b) => (Array.isArray(b) ? b : [b]).forEach((l, k) => out.push((k ? '    ' : '  ') + String(l).slice(0, 300))));
    out.push('errors / warnings, the last 30:' + (issues.length ? '' : ' none')); issues.forEach((l) => out.push('  ' + String(l).slice(0, 300)));
    out.push('the last 25 lines:'); last.forEach((l) => out.push('  ' + String(l).slice(0, 300)));
    return out.join('\n') + '\n\n';
}
module.exports = { someipProcs, threadsOf, smapsSummary, MemoryLog, STEP_MS, KEEP, procKb, appLog, cgroupOf, cgroupProcs, appOf };
