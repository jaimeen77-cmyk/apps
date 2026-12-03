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
class MemoryLog {
    constructor(read) { this.read = read || procKb; this.samples = []; this.restarts = []; this.max = {}; this.pid = null; this.lastAt = -Infinity; this.last = null; }
    /** The app's report (from its command); now: ms. */
    app(mem, now) {
        if (!mem || typeof mem !== 'object') return;
        const pid = Number(mem.pid) || null, n = (v) => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : null);
        const a = { pid, rss: n(mem.rss), heap: n(mem.heap), ext: n(mem.ext) };
        if (pid && this.pid && pid !== this.pid) {
            this.restarts.push({ at: now, from: this.pid, to: pid, before: this.last });
            if (this.restarts.length > RESTARTS) this.restarts.shift();
        }
        if (pid) this.pid = pid;
        this.last = Object.assign({ at: now }, a);
        if (now - this.lastAt < STEP_MS) return;
        this.lastAt = now;
        const s = { at: now, app: a, vm: pid ? this.read('/proc/' + pid + '/status', 'VmRSS') : null,
            helper: process.memoryUsage().rss, free: this.read('/proc/meminfo', 'MemAvailable') };
        this.samples.push(s); if (this.samples.length > KEEP) this.samples.shift();
        const up = (k, v) => { if (typeof v === 'number' && !(this.max[k] && this.max[k].v >= v)) this.max[k] = { v, at: now }; };
        up('rss', a.rss); up('heap', a.heap); up('ext', a.ext); up('vm', s.vm); up('helper', s.helper);
        if (typeof s.free === 'number' && !(this.max.lowFree && this.max.lowFree.v <= s.free)) this.max.lowFree = { v: s.free, at: now };
    }
    text(now) {
        now = now || Date.now(); const t = (at) => new Date(at).toISOString().slice(11, 19);
        const line = (s) => t(s.at) + '  app rss ' + mb(s.app.rss) + ' MB (heap ' + mb(s.app.heap) + ', buffers ' + mb(s.app.ext) + ')' + (s.vm !== null ? ' · /proc ' + mb(s.vm) : '') +
            ' · helper ' + mb(s.helper) + ' · head unit free ' + mb(s.free) + ' MB';
        const out = ['## memory (helper 0.13.2: the app reports every second, kept every 10 s for an hour; MB)'];
        if (!this.samples.length) { out.push('no report from the app yet (Cluster Redline 1.5.7 or later, QR log collection on)', ''); return out.join('\n') + '\n'; }
        out.push('now: ' + line(this.samples[this.samples.length - 1]) + (now - this.samples[this.samples.length - 1].at > 30000 ? '  (no report for ' + Math.round((now - this.samples[this.samples.length - 1].at) / 1000) + ' s: the app stopped?)' : ''));
        const mx = (k, label) => this.max[k] ? label + ' ' + mb(this.max[k].v) + ' at ' + t(this.max[k].at) : null;
        out.push('highest: ' + [mx('rss', 'app rss'), mx('heap', 'heap'), mx('ext', 'buffers'), mx('vm', '/proc'), mx('helper', 'helper')].filter(Boolean).join(' · ') + (this.max.lowFree ? ' · lowest head unit free ' + mb(this.max.lowFree.v) + ' at ' + t(this.max.lowFree.at) : ''));
        out.push('app restarts (closed or crashed, then started again): ' + (this.restarts.length ? '' : 'none'));
        this.restarts.forEach((r) => out.push('  ' + t(r.at) + ' pid ' + r.from + ' -> ' + r.to + (r.before ? '; its last report ' + t(r.before.at) + ': rss ' + mb(r.before.rss) + ', heap ' + mb(r.before.heap) + ', buffers ' + mb(r.before.ext) : '')));
        out.push('samples (newest last):'); this.samples.slice(-60).forEach((s) => out.push('  ' + line(s)));
        return out.join('\n') + '\n\n';
    }
}
module.exports = { MemoryLog, STEP_MS, KEEP, procKb };
