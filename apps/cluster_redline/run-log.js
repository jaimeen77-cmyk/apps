'use strict';
// (1.5.15) Why the app ends, kept in RAM. The app keeps no log on the head unit's storage (main.js quiet(): the kit's
// <id>.log is removed and a folder put in its place), so the kit's own lines (an uncaught error, the exit code) and the
// lines of 1.5.9 (a blocked event loop, the system's signals) were never written: the user's probe.txt of 1.5.14 showed
// two restarts and a log last written on 11-29. These few lines go to /tmp instead (tmpfs: RAM, gone at a restart of
// the head unit), at most 64 KB; the app reads them for the lead-car helper's probe.txt (app-log.js).
// A start with no exit line before it: the app was killed outright (SIGKILL, as the head unit's app manager does).
const fs = require('fs');
const FILE = '/tmp/redline-run-' + (process.getuid ? process.getuid() : 0) + '.log', MAX = 64 * 1024;
const mb = () => Math.round(process.memoryUsage().rss / 1048576);
function line(level, msg) {
    try {
        let st = null; try { st = fs.statSync(FILE); } catch (e) {}
        if (st && st.size > MAX) { const t = fs.readFileSync(FILE, 'utf8'); fs.writeFileSync(FILE, t.slice(t.length - MAX / 2).replace(/^[^\n]*\n/, '')); }
        fs.appendFileSync(FILE, new Date().toISOString() + ' ' + level + ' ' + String(msg).slice(0, 2000) + '\n');
    } catch (e) { /* no /tmp (host preview) */ }
}
let installed = false;
/** At the start: a start line, and an uncaught error (before the kit's handler ends the app) and the exit code. */
function install(version) {
    if (installed || typeof process === 'undefined') return; installed = true;
    line('INFO', 'start: pid ' + process.pid + ', ' + (version || '?') + ', rss ' + mb() + ' MB');
    const crash = (e) => line('FATAL', 'uncaught: ' + (e && e.stack || e) + ' (rss ' + mb() + ' MB)');
    try { if (process.prependListener) process.prependListener('uncaughtException', crash); else process.on('uncaughtException', crash); } catch (e) {}
    try { process.on('exit', (code) => line(code ? 'FATAL' : 'INFO', 'exit code ' + code + ' (rss ' + mb() + ' MB)')); } catch (e) {}
}
module.exports = { FILE, line, install, mb };
