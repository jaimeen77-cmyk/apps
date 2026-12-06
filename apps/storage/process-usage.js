'use strict';
const fs = require('fs'), path = require('path');
const S = require('./sysinfo');
const read = (file) => new Promise((resolve, reject) => fs.readFile(file, 'utf8', (e, data) => e ? reject(e) : resolve(data)));
const list = (dir) => new Promise((resolve, reject) => fs.readdir(dir, (e, data) => e ? reject(e) : resolve(data)));
function parseStat(text) {
    const end = String(text).lastIndexOf(')');
    if (end < 0) return null;
    const fields = text.slice(end + 1).trim().split(/\s+/);
    const user = Number(fields[11]), system = Number(fields[12]), start = Number(fields[19]);
    if (fields.length < 22 || [user,system,start].some((n) => !isFinite(n) || n < 0)) return null;
    return { ticks: user + system, start };
}
function parseStatus(text) {
    const uid = /^Uid:\s+\d+\s+(\d+)/m.exec(text), rss = /^VmRSS:\s+(\d+)\s+kB/m.exec(text);
    return uid ? { uid: Number(uid[1]), rss: rss ? Number(rss[1]) * 1024 : null } : null;
}
// (1.1.11, mgu-monitor-names 0.2.0, the user: read them as root) the root helper's snapshot of /proc, every 5 s:
// '@ <unix s> <page size>', /proc/stat, '## ls' (ls -ln /proc: owner uid and pid), '## stat' (each /proc/<pid>/stat).
// Used while it is fresh, owned by root and not writable by others; else the app reads /proc itself as before.
const ROOT_FILE = '/dev/shm/mgu-monitor-names/procs.txt', ROOT_FRESH_MS = 20000, ROOT_MAX = 4 << 20;
function readRoot(file, now) {
    try {
        const st = fs.lstatSync(file);
        if (!st.isFile() || st.isSymbolicLink() || st.uid !== 0 || (st.mode & 0o022) || st.size > ROOT_MAX || Math.abs(now - st.mtimeMs) > ROOT_FRESH_MS) return null;
        return parseRoot(fs.readFileSync(file, 'utf8'));
    } catch (e) { return null; }
}
/** {stamp, page, stat (the /proc/stat text), uids {pid: uid}, procs [{pid, ticks, start, rss}]} from the snapshot, or null. */
function parseRoot(text) {
    const lines = String(text).split('\n'), head = /^@ (\d+) (\d+)$/.exec(lines[0] || '');
    const a = lines.indexOf('## ls'), b = lines.indexOf('## stat');
    if (!head || a < 0 || b < a) return null;
    const page = Number(head[2]) || 4096, uids = {}, procs = [];
    lines.slice(a + 1, b).forEach((l) => { const f = l.trim().split(/\s+/), pid = f[f.length - 1]; if (f.length >= 4 && /^\d+$/.test(pid) && /^\d+$/.test(f[2])) uids[pid] = Number(f[2]); });
    lines.slice(b + 1).forEach((l) => {
        const pid = /^(\d+) /.exec(l), st = pid && parseStat(l); if (!st) return;
        const end = l.lastIndexOf(')'), rss = Number(l.slice(end + 1).trim().split(/\s+/)[21]);
        procs.push({ pid: pid[1], ticks: st.ticks, start: st.start, rss: isFinite(rss) && rss >= 0 ? rss * page : null });
    });
    return { stamp: head[1], page, stat: lines.slice(1, a).join('\n'), uids, procs };
}
class ProcessUsage {
    constructor(root, procRoot, rootFile) {
        this.root = root; this.proc = procRoot || '/proc'; this.rootFile = rootFile === undefined ? ROOT_FILE : rootFile; this.rootStamp = null; this.rootLast = null;
        this.previous = new Map(); this.total = null; this.boot = null;
    }
    async sample() {
        const identities = S.appIdentities(this.root), apps = new Map();
        identities.apps.forEach((a) => apps.set(a.uid, Object.assign({}, a, { cpu: null, rss: 0, processes: 0, partial: false, rssCount: 0 })));
        let pids, total, denied = 0, skipped = 0, boot;
        const snap = this.rootFile ? readRoot(this.rootFile, Date.now()) : null;
        if (snap) return this.fromRoot(snap, identities, apps);
        try {
            const values = await Promise.all([list(this.proc), read(path.join(this.proc,'stat'))]);
            pids = values[0].filter((p) => /^\d+$/.test(p)); total = S.parseCpu(values[1]);
            const match = /^btime\s+(\d+)/m.exec(values[1]);boot = match ? match[1] : null;
        } catch (e) { return { apps: [], denied, skipped, error: String(e.code || e.message) }; }
        const elapsed = total && this.total && this.boot === boot ? total.total - this.total.total : 0;
        const next = new Map(); let cursor = 0;
        // Four readers bound I/O without blocking the HMI with a synchronous /proc walk.
        const worker = async () => {
            while (cursor < pids.length) {
                const pid = pids[cursor++];
                try {
                    const status = parseStatus(await read(path.join(this.proc,pid,'status')));
                    if (!status || !apps.has(status.uid)) continue;
                    const stat = parseStat(await read(path.join(this.proc,pid,'stat'))), app = apps.get(status.uid);
                    if (!stat) { app.partial = true; skipped++; continue; }
                    app.processes++;
                    if (status.rss === null) app.partial = true; else { app.rss += status.rss; app.rssCount++; }
                    const key = pid + ':' + stat.start + ':' + status.uid, previous = this.previous.get(key);
                    next.set(key,stat.ticks);
                    if (elapsed > 0 && previous !== undefined && stat.ticks >= previous) {
                        app.cpu = (app.cpu === null ? 0 : app.cpu) + (stat.ticks - previous) * 100 / elapsed;
                    } else app.partial = true;
                } catch (e) {
                    if (e.code === 'EACCES' || e.code === 'EPERM') denied++; else skipped++;
                }
            }
        };
        await Promise.all([worker(),worker(),worker(),worker()]);
        this.previous = next; this.total = total; this.boot = boot;
        const result = Array.from(apps.values()).filter((app) => app.processes > 0);
        result.forEach((app) => { if (app.cpu !== null) app.cpu = Math.max(0,Math.min(100,app.cpu)); if (!app.rssCount) app.rss = null; delete app.rssCount; });
        return { apps: result.sort((a,b) => a.uid-b.uid), denied, skipped, error: identities.error };
    }
}
/** The apps from the root helper's snapshot: the same sums and CPU as from /proc, nothing unreadable. */
ProcessUsage.prototype.fromRoot = function (snap, identities, apps) {
    const copy = (r) => Object.assign({}, r, { apps: r.apps.map((a) => Object.assign({}, a)) });
    if (snap.stamp === this.rootStamp && this.rootLast) return copy(this.rootLast);   // the same snapshot again: the last result
    const total = S.parseCpu(snap.stat), m = /^btime\s+(\d+)/m.exec(snap.stat), boot = m ? m[1] : null;
    const elapsed = total && this.total && this.boot === boot ? total.total - this.total.total : 0, next = new Map();
    snap.procs.forEach((p) => {
        const uid = snap.uids[p.pid]; if (uid === undefined || !apps.has(uid)) return;
        const app = apps.get(uid); app.processes++;
        if (p.rss === null) app.partial = true; else { app.rss += p.rss; app.rssCount++; }
        const key = p.pid + ':' + p.start + ':' + uid, previous = this.previous.get(key); next.set(key, p.ticks);
        if (elapsed > 0 && previous !== undefined && p.ticks >= previous) app.cpu = (app.cpu === null ? 0 : app.cpu) + (p.ticks - previous) * 100 / elapsed;
        else app.partial = true;
    });
    this.previous = next; this.total = total; this.boot = boot; this.rootStamp = snap.stamp;
    const result = Array.from(apps.values()).filter((app) => app.processes > 0);
    result.forEach((app) => { if (app.cpu !== null) app.cpu = Math.max(0, Math.min(100, app.cpu)); if (!app.rssCount) app.rss = null; delete app.rssCount; });
    this.rootLast = { apps: result.sort((a, b) => a.uid - b.uid), denied: 0, skipped: 0, error: identities.error, root: true };
    return copy(this.rootLast);
};
module.exports = { ProcessUsage, parseStat, parseStatus, parseRoot, readRoot, ROOT_FILE };
