'use strict';
// redline-lead 0.10.2: where the head unit keeps its weather (the user: the MGU collects the weather; is it there for
// the HUD?), for a phone (QR log collection -> weather-files.txt). Read only: the folders below are walked for names
// with "weather" / "wetter" / "meteo" in them (any case); for each, its path, size and time, and the first 600 bytes
// of a small one (at most 256 KB) as text. Nothing is changed, opened for writing or kept; no symlink is followed.
// Made when asked, kept 60 s. Bounded: depth 9, 150 000 entries, 12 s, 300 hits.
const fs = require('fs'), path = require('path');
const ROOTS = ['/var', '/opt', '/run', '/tmp', '/data', '/home', '/mnt', '/usr/share', '/etc'];
const SKIP = /^\/(proc|sys|dev)(\/|$)|^\/var\/(log\/journal|cache\/fontconfig)(\/|$)/;
const NAME = /weather|wetter|meteo/i, DEPTH = 9, MAX_ENTRIES = 150000, MAX_MS = 12000, MAX_HITS = 300, PREVIEW = 600, SMALL = 256 * 1024, KEEP_MS = 60000;
function preview(p, size) {
    if (size > SMALL || size === 0) return null;
    let fd = null;
    try {
        fd = fs.openSync(p, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
        const b = Buffer.alloc(Math.min(PREVIEW, size)), n = fs.readSync(fd, b, 0, b.length, 0);
        // printable text only (binary bytes as dots), on one line
        return b.slice(0, n).toString('latin1').replace(/[^\x20-\x7e -ÿ]/g, '.');
    } catch (e) { return null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
/** {hits: [{path, dir, size, mtime, preview}], seen, ms, cut} */
function scan(roots, clock) {
    const now = clock || Date.now, t0 = now(), hits = [], seenDirs = new Set();
    let seen = 0, cut = null;
    // inside a folder whose name matches, everything is listed too (two levels): its files rarely say weather again
    const walk = (dir, depth, inside) => {
        if (cut || depth > DEPTH || SKIP.test(dir)) return;
        let st; try { st = fs.lstatSync(dir); } catch (e) { return; }
        if (!st.isDirectory() || seenDirs.has(st.dev + ':' + st.ino)) return;
        seenDirs.add(st.dev + ':' + st.ino);
        let names; try { names = fs.readdirSync(dir); } catch (e) { return; }
        for (const n of names) {
            if (++seen > MAX_ENTRIES) { cut = 'entries'; return; }
            if (now() - t0 > MAX_MS) { cut = 'time'; return; }
            const p = path.join(dir, n); let s; try { s = fs.lstatSync(p); } catch (e) { continue; }
            const match = NAME.test(n), within = inside > 0;
            if ((match || within) && hits.length < MAX_HITS) hits.push({ path: p, dir: s.isDirectory(), link: s.isSymbolicLink(), size: s.size, mtime: s.mtime.toISOString(), preview: s.isFile() ? preview(p, s.size) : null });
            if (s.isDirectory() && !s.isSymbolicLink()) walk(p, depth + 1, match ? 2 : within ? inside - 1 : 0);
        }
    };
    (roots || ROOTS).forEach((r) => walk(r, 0, 0));
    return { hits, seen, ms: now() - t0, cut };
}
function text(r, at) {
    const lines = ['# Cluster Redline helper · where the head unit keeps its weather (names with weather / wetter / meteo; read only) · ' + new Date(at || Date.now()).toISOString(),
        '# ' + r.hits.length + ' found among ' + r.seen + ' entries in ' + r.ms + ' ms' + (r.cut ? ' (stopped early: ' + r.cut + ')' : '') + '. Folders walked: ' + ROOTS.join(' '), ''];
    r.hits.forEach((h) => {
        lines.push((h.dir ? '[dir] ' : h.link ? '[link] ' : '') + h.path + '  ' + h.size + ' B  ' + h.mtime);
        if (h.preview) lines.push('    ' + h.preview);
    });
    if (!r.hits.length) lines.push('Nothing named so: the head unit does not keep its weather in a file of that name (or not in these folders).');
    return lines.join('\n') + '\n';
}
class WeatherFiles {
    constructor(roots, clock) { this.roots = roots || null; this.clock = clock || Date.now; this.cache = null; }
    read() { const now = this.clock(); if (!this.cache || now - this.cache.at > KEEP_MS) this.cache = { at: now, data: Buffer.from(text(scan(this.roots, this.clock), now), 'utf8') }; return this.cache.data; }
}
module.exports = { WeatherFiles, scan, text, ROOTS, NAME };
