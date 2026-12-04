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
/** {file, size, at, ends, fatal, issues, last}: what the log says (lines cut to 300 characters). */
function read(dir, id) {
    const name = (id || 'cluster_redline') + '.log', files = [name + '.1', name].map((n) => path.join(dir, n));
    let size = 0, at = null, check = null;
    try { check = checkWrite(files[1]); } catch (e) {}
    try { const st = fs.statSync(files[1]); size = st.size; at = new Date(st.mtime).toISOString(); } catch (e) {}
    const lines = [].concat.apply([], files.map((f) => tail(f).split('\n'))).filter((l) => l.length);
    const ends = [], fatal = [], issues = [];
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (/^\S+ FATAL /.test(l)) { const b = [l]; while (i + 1 < lines.length && !STAMP.test(lines[i + 1]) && b.length < 20) b.push(lines[++i]); fatal.push(b.map((x) => x.slice(0, 300))); }
        if (/exit code|shutdown|signal SIG|safe boot|event loop blocked|frames:|start/i.test(l)) ends.push(l.slice(0, 300));
        if (/^\S+ (SDK_)?(ERROR|WARN) /.test(l)) issues.push(l.slice(0, 300));
    }
    return { file: name, size, at, ends: ends.slice(-30), fatal: fatal.slice(-3), issues: issues.slice(-30), last: lines.slice(check ? -24 : -25).map((l) => l.slice(0, 300)).concat(check ? [check] : []) };
}
module.exports = { read, checkWrite, _reset: () => { writable = null; } };
