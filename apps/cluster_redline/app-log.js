'use strict';
// (1.5.10) The app's own log, read by the app for the lead-car helper's probe.txt (the user: the app closes, with no reason
// found): the kit writes <data>/<id>.log (and .1), its id as installed (a Store collision id can differ). Read only, the end
// of each file: how runs started and ended (exit codes, signals, blocked moments), crashes in full, errors / warnings, the
// last lines.
const fs = require('fs'), path = require('path');
const TAIL = 64 * 1024, STAMP = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/;
function tail(file) {
    let fd = null;
    try { const st = fs.statSync(file); if (!st.isFile()) return ''; fd = fs.openSync(file, 'r'); const n = Math.min(TAIL, st.size), b = Buffer.alloc(n);
        fs.readSync(fd, b, 0, n, st.size - n); return b.toString('utf8'); } catch (e) { return ''; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
// (1.5.38, the user's probes: the log was last written on 11-29, and the app's system user changed from 12211 to 12247 on
// an update) whether the app can write its log now, checked once: the last of the last lines says so, with the file's
// owner and the app's own user
let writable = null;
function checkWrite(file) {
    if (writable) return writable;
    let owner = '?', me = '?';
    try { const st = fs.statSync(file); owner = st.uid + ' mode ' + (st.mode & 0o777).toString(8); } catch (e) { owner = 'none (' + (e.code || e.message) + ')'; }
    try { if (typeof process.getuid === 'function') me = process.getuid(); } catch (e) {}
    try { fs.appendFileSync(file, new Date().toISOString() + ' INFO log write check\n'); writable = 'log write ok (file owner ' + owner + ', app user ' + me + ')'; }
    catch (e) { writable = 'log write failed: ' + (e.code || e.message) + ' (file owner ' + owner + ', app user ' + me + ')'; }
    return writable;
}
// (1.5.42, the user's probe.txt 2026-12-05: "log write failed: EISDIR", the log 4 KB and last written 11-29) the kit on
// the car now keeps <id>.log as a folder of log files: the newest two files in it are read instead (newest last), and no
// write is tried in it
function inFolder(folder) {
    let names = []; try { names = fs.readdirSync(folder); } catch (e) { return null; }
    const files = []; names.forEach((n) => { try { const p = path.join(folder, n), st = fs.statSync(p); if (st.isFile()) files.push({ p, n, size: st.size, at: st.mtime.getTime() }); } catch (e) {} });
    files.sort((a, b) => a.at - b.at || (a.n < b.n ? -1 : 1)); return files;
}
// (1.5.67, the user: "keep the app's log"; probe-6: the folder empty, so a restart left no reason) the app's own few lines,
// <data>/redline-events.log: its start, a blocked event loop, a signal, its exit (with rss), at most 64 KB (then .1)
const EVENTS = 'redline-events.log', EVENTS_MAX = 64 * 1024;
function note(dir, text) {
    if (!dir) return;
    try { const f = path.join(dir, EVENTS); let n = 0; try { n = fs.statSync(f).size; } catch (e) {}
        if (n > EVENTS_MAX) try { fs.renameSync(f, f + '.1'); } catch (e) {}
        fs.appendFileSync(f, new Date().toISOString() + ' WARN ' + String(text).slice(0, 300) + '\n'); } catch (e) {}
}
/** {file, size, at, ends, fatal, issues, last}: what the log says (lines cut to 300 characters). */
function read(dir, id) {
    const name = (id || 'cluster_redline') + '.log';
    let files = [name + '.1', name].map((n) => path.join(dir, n)), file = name;
    let size = 0, at = null, check = null, isDir = false;
    try { isDir = fs.statSync(files[1]).isDirectory(); } catch (e) {}
    if (isDir) { const list = inFolder(files[1]) || [], last = list.slice(-2);
        files = last.map((f) => f.p); file = name + '/' + (last.length ? last[last.length - 1].n : '');
        if (last.length) { size = last[last.length - 1].size; at = new Date(last[last.length - 1].at).toISOString(); }
        check = 'log is a folder: ' + list.length + ' files' + (last.length ? ', newest ' + last[last.length - 1].n : ''); }
    else { try { check = checkWrite(files[1]); } catch (e) {}
        try { const st = fs.statSync(files[1]); size = st.size; at = new Date(st.mtime).toISOString(); } catch (e) {} }
    files = files.concat([EVENTS + '.1', EVENTS].map((n) => path.join(dir, n)));   // (1.5.67) the app's own lines
    const lines = [].concat.apply([], files.map((f) => tail(f).split('\n'))).filter((l) => l.length);
    const ends = [], fatal = [], issues = [];
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (/^\S+ FATAL /.test(l)) { const b = [l]; while (i + 1 < lines.length && !STAMP.test(lines[i + 1]) && b.length < 20) b.push(lines[++i]); fatal.push(b.map((x) => x.slice(0, 300))); }
        if (/exit code|shutdown|signal SIG|safe boot|event loop blocked|frames:|start/i.test(l)) ends.push(l.slice(0, 300));
        if (/^\S+ (SDK_)?(ERROR|WARN) /.test(l)) issues.push(l.slice(0, 300));
    }
    return { file, size, at, ends: ends.slice(-30), fatal: fatal.slice(-3), issues: issues.slice(-30), last: lines.slice(check ? -24 : -25).map((l) => l.slice(0, 300)).concat(check ? [check] : []) };
}
module.exports = { read, note, checkWrite, _reset: () => { writable = null; } };
