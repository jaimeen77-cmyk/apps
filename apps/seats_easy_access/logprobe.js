'use strict';
// Seats 0.14.0 value check (the user: "without the logs page the helper is not needed"; it is still needed for the
// driver door, unless this app can read Comfort's log itself): can this app (its own user, not root) read
// /var/opt/iteriodev-comfort/comfort.log? Read only, a plain file, no link followed; nothing of the log's text kept -
// only whether it opened, the error code, its size, owner and mode (and its folder's), this app's user and groups, and
// how many driver door lines its last 16 KB hold. Written to seats.log at the app start and at each power-off.
const fs = require('fs'), path = require('path');
const LOG = '/var/opt/iteriodev-comfort/comfort.log', TAIL = 16384;
const DOOR = /^\S+ driver door (open|closed)$/;
function statOf(p) {
    try { const s = fs.lstatSync(p); return { uid: s.uid, gid: s.gid, mode: (s.mode & 0o7777).toString(8), file: s.isFile(), dir: s.isDirectory(), link: s.isSymbolicLink(), size: s.size }; }
    catch (e) { return { error: String(e.code || e.message) }; }
}
function probe(file) {
    const p = file || LOG, r = { path: p, me: null, groups: null, dir: statOf(path.dirname(p)), file: statOf(p), read: null };
    try { r.me = process.getuid(); r.groups = process.getgroups ? process.getgroups().join(',') : null; } catch (e) { /* not on this system */ }
    let fd = null;
    try {
        fd = fs.openSync(p, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
        const st = fs.fstatSync(fd), n = Math.min(TAIL, st.size), b = Buffer.alloc(n);
        const got = n ? fs.readSync(fd, b, 0, n, st.size - n) : 0;
        const lines = b.slice(0, got).toString('utf8').split('\n');
        r.read = { ok: true, bytes: got, doorLines: lines.filter((l) => DOOR.test(l)).length };
    } catch (e) { r.read = { ok: false, error: String(e.code || e.message) }; }
    finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
    return r;
}
module.exports = { probe, LOG };
