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
let writable = null;  // (1.5.39) a folder: the app's own log inside it
// (1.5.39) probe-20: "log write failed: EISDIR": on the car <data>/<id>.log is a folder (owner the app, mode 770), so the
// kit could never write its log there. The app now keeps its own log inside it (MIRROR) and the probe lists the folder.
const MIRROR = 'redline-app.log';
function isDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
function target(file) { return isDir(file) ? path.join(file, MIRROR) : file; }
function checkWrite(file) {
    if (writable) return writable;
    if (isDir(file)) file = path.join(file, MIRROR);
    let owner = '?', me = '?';
    try { const st = fs.statSync(file); owner = st.uid + ' mode ' + (st.mode & 0o777).toString(8); } catch (e) { owner = 'none (' + (e.code || e.message) + ')'; }
    try { if (typeof process.getuid === 'function') me = process.getuid(); } catch (e) {}
    try { fs.appendFileSync(file, new Date().toISOString() + ' INFO log write check\n'); writable = 'log write ok (file owner ' + owner + ', app user ' + me + ')'; }
    catch (e) { writable = 'log write failed: ' + (e.code || e.message) + ' (file owner ' + owner + ', app user ' + me + ')'; }
    return writable;
}
/** {file, size, at, ends, fatal, issues, last}: what the log says (lines cut to 300 characters). */
function read(dir, id) {
    const name = (id || 'cluster_redline') + '.log', base = path.join(dir, name);
    // a folder: its newest files (the app's own log first), and what is in it
    let folder = null, files;
    if (isDir(base)) {
        let list = []; try { list = fs.readdirSync(base).map((n) => { try { const st = fs.statSync(path.join(base, n)); return { n, size: st.size, at: st.mtime.getTime(), file: st.isFile() }; } catch (e) { return null; } }).filter((x) => x); } catch (e) { folder = 'unreadable: ' + (e.code || e.message); }
        list.sort((a, b) => b.at - a.at);
        if (!folder) folder = list.length + ' entries: ' + list.slice(0, 8).map((x) => x.n + (x.file ? ' ' + Math.round(x.size / 1024) + ' KB ' + new Date(x.at).toISOString().slice(5, 16) : '/')).join(', ');
        const pick = list.filter((x) => x.file && x.n !== MIRROR).slice(0, 2).map((x) => x.n).reverse();
        files = pick.concat([MIRROR + '.1', MIRROR]).map((n) => path.join(base, n));
    } else files = [name + '.1', name].map((n) => path.join(dir, n));
    let size = 0, at = null, check = null;
    try { check = checkWrite(base); } catch (e) {}
    try { const st = fs.statSync(files[files.length - 1]); size = st.size; at = new Date(st.mtime).toISOString(); } catch (e) {}
    const lines = [].concat.apply([], files.map((f) => tail(f).split('\n'))).filter((l) => l.length);
    const ends = [], fatal = [], issues = [];
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (/^\S+ FATAL /.test(l)) { const b = [l]; while (i + 1 < lines.length && !STAMP.test(lines[i + 1]) && b.length < 20) b.push(lines[++i]); fatal.push(b.map((x) => x.slice(0, 300))); }
        if (/exit code|shutdown|signal SIG|safe boot|event loop blocked|frames:|start/i.test(l)) ends.push(l.slice(0, 300));
        if (/^\S+ (SDK_)?(ERROR|WARN) /.test(l)) issues.push(l.slice(0, 300));
    }
    return { file: folder ? name + '/ (' + folder + ')' : name, size, at, ends: ends.slice(-30), fatal: fatal.slice(-3), issues: issues.slice(-30), last: lines.slice(check ? -24 : -25).map((l) => l.slice(0, 300)).concat(check ? [check] : []) };
}
/** (1.5.39) The kit's warnings / errors and the exit also written to the app's own log (the kit's own file is a folder
 *  on the car); once. log: the kit's log object (shared by the screen and the background). */
let mirrored = false;
function mirror(dir, id, log) {
    if (mirrored || !dir) return false;
    const file = target(path.join(dir, (id || 'cluster_redline') + '.log'));
    if (file === path.join(dir, (id || 'cluster_redline') + '.log')) return false;   // a plain file: the kit writes it
    mirrored = true;
    const put = (lvl, a) => { try { const st = fs.existsSync(file) ? fs.statSync(file) : null; if (st && st.size > 256 * 1024) fs.renameSync(file, file + '.1');
        fs.appendFileSync(file, new Date().toISOString() + ' ' + lvl + ' ' + a.map((x) => (x && x.stack) ? x.stack : typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ') + '\n'); } catch (e) {} };
    put('INFO', ['start pid ' + process.pid + ' rss ' + Math.round(process.memoryUsage().rss / 1048576) + 'MB']);
    if (log) ['warn', 'error'].forEach((l) => { const o = log[l]; if (typeof o === 'function') log[l] = function () { put(l.toUpperCase(), Array.prototype.slice.call(arguments)); return o.apply(this, arguments); }; });
    // the exit through process.exit (the kit's signal and crash handlers use it), with no exit listener of its own
    const ex = process.exit; process.exit = function (code) { put(code ? 'FATAL' : 'INFO', ['exit code ' + code + ' rss=' + Math.round(process.memoryUsage().rss / 1048576) + 'MB']); return ex.apply(process, arguments); };
    // before the kit's own handler (it exits): the error itself
    process.prependListener('uncaughtException', (e) => put('FATAL', ['uncaught: ' + (e && e.stack || e)]));
    return true;
}
module.exports = { read, checkWrite, mirror, MIRROR, _reset: () => { writable = null; mirrored = false; } };
