'use strict';
// 0.15.23 (app 1.6.114, the user: with an iPhone the Music layout shows only the note): the value check for the album
// cover, in probe.txt while the probe log is on. For each source's last songs: how the media player's item came (each
// entry's number, type and length; the text only of the cover's file and of entries not known yet, no title or artist),
// and what stands at the cover's file. Read only: outside the known cover folders only a file's size and its first bytes
// are looked at, to tell its kind; the picture itself is not read.
const fs = require('fs'), path = require('path');
const EACH = 8, TEXT_MAX = 300, HEAD = 65536, STATES = 6, LIST_MAX = 30, HEX_MAX = 32768, AGAIN_MS = 1000;
const NAMES = { 3: 'title', 5: 'artist', 7: 'album', 0x11: 'cover' }, FOLDER = '/var/cache/projectedmodes/';
/** The item's entries: [{key, type, len, text}], and whether the bytes end inside one. */
function entriesOf(h) {
    const b = Buffer.from(String(h || '').slice(0, HEX_MAX), 'hex'), out = []; let i = 4, short = false;
    while (i + 9 <= b.length && out.length < 60) {
        const key = b[i], len = b.readUInt32BE(i + 1), type = b.readUInt32BE(i + 5), v = b.slice(i + 9, i + 9 + len), end = i + 9 + len, e = { key, type, len, end }; i = end;
        if (v.length < len) short = true;
        if (type === 2 && v.length >= 4) {
            let s = v.slice(4, 4 + v.readUInt32BE(0));
            if (s[0] === 0xfe && s[1] === 0xff) { const n = (s.length - 2) & ~1; s = Buffer.from(s.slice(2, 2 + n)).swap16().toString('utf16le'); } else s = s.toString('utf8');
            e.text = s.replace(/\u0000+$/, '').trim();
        } else if (type !== 2) e.hex = v.slice(0, 16).toString('hex');
        out.push(e); if (short) break;
    }
    return { entries: out, short };
}
/** What is at p: its size and kind, from its first bytes. */
function fileOf(p) {
    if (typeof p !== 'string' || !p) return 'no file named';
    if (p[0] !== '/' || p.indexOf('..') >= 0) return 'not a plain file name, not looked at';
    let fd = null;
    try {
        const st = fs.statSync(p); if (!st.isFile()) return 'not a file';
        fd = fs.openSync(p, 'r'); const b = Buffer.alloc(Math.min(st.size, HEAD)); fs.readSync(fd, b, 0, b.length, 0);
        let kind = 'unknown kind, starts ' + b.slice(0, 12).toString('hex');
        if (b.length > 28 && b.readUInt32BE(0) === 0x89504e47) kind = 'png ' + b.readUInt32BE(16) + 'x' + b.readUInt32BE(20) + ' depth ' + b[24] + ' type ' + b[25] + (b[28] ? ' interlaced' : '');
        else if (b[0] === 0xff && b[1] === 0xd8) { kind = 'jpeg';
            for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) break; const m = b[i + 1], n = b.readUInt16BE(i + 2);
                if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { kind += ' ' + b.readUInt16BE(i + 7) + 'x' + b.readUInt16BE(i + 5) + (m === 0xc0 || m === 0xc1 ? ' baseline' : m === 0xc2 ? ' progressive' : ' kind ' + m.toString(16)); break; } i += 2 + n; } }
        else if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') kind = 'webp';
        else if (b.toString('latin1', 4, 8) === 'ftyp') kind = b.toString('latin1', 8, 12) + ' (heic / avif)';
        return st.size + ' bytes, ' + kind;
    } catch (e) { return e.code || 'error'; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
/** A folder's files with their sizes. */
function listOf(dir) {
    try { const all = fs.readdirSync(dir).sort(); return all.slice(0, LIST_MAX).map((n) => { let z = '?'; try { z = fs.statSync(path.join(dir, n)).size; } catch (e) {} return n + ' ' + z; }).join(', ') + (all.length > LIST_MAX ? ' … ' + all.length + ' in all' : '') || 'empty'; } catch (e) { return e.code || 'error'; }
}
const clock = (t) => new Date(t).toISOString().slice(11, 19);
class CoverLog {
    constructor() { this.on = false; this.songs = {}; }
    /** On or off as the probe log is; off forgets what was kept. */
    sync(on) { if (on === this.on) return; this.on = on; this.songs = {}; }
    /** One source's item as it came, whole (kept: how many bytes the helper keeps of it). */
    item(inst, hex, kept, now) {
        if (!this.on || typeof hex !== 'string' || !/^([0-9a-f]{2})+$/i.test(hex)) return;
        const list = this.songs[inst] || (this.songs[inst] = []), last = list[list.length - 1]; if (last && last.raw === hex) return;
        const r = entriesOf(hex), c = r.entries.filter((e) => e.key === 0x11 && e.type === 2)[0];
        if (last) last.raw = null;
        list.push({ at: now, raw: hex, bytes: hex.length / 2, kept, short: r.short, cover: c ? c.text || '' : null, coverEnd: c ? c.end : null,
            entries: r.entries.map((e) => (NAMES[e.key] || 'entry ' + e.key) + ' type ' + e.type + ' ' + e.len + ' bytes' + (e.text !== undefined && (e.key === 0x11 || !NAMES[e.key]) ? ' "' + e.text.slice(0, TEXT_MAX) + '"' : e.hex ? ' ' + e.hex : '')), states: [], checkedAt: -Infinity });
        if (list.length > EACH) list.shift();
    }
    /** The song shown now: its cover's file and what the reader made of it, noted when either changes. */
    look(inst, info, now) {
        if (!this.on) return; const list = this.songs[inst], s = list && list[list.length - 1]; if (!s || now - s.checkedAt < AGAIN_MS) return;
        s.checkedAt = now; const i = info || {}, t = 'file: ' + (s.cover === null ? 'no cover entry' : fileOf(s.cover)) + ' · shown: ' + (i.error ? 'no (' + i.error + ')' : i.w ? 'yes, ' + (i.kind || '') + ' ' + (i.from || '') : 'no');
        const l = s.states[s.states.length - 1]; if (l && l.t === t || s.states.length >= STATES) return; s.states.push({ at: now, t });
    }
    text(sources, reading) {
        const out = ['', '## album cover check (helper 0.15.23, read only; titles and artists not kept)', 'sources read: ' + (reading.map((i) => i + ' ' + (sources[i] || '?')).join(', ') || 'none') + ' (Bluetooth 4 / 5 is not read)'];
        const ids = Object.keys(this.songs); if (!ids.length) out.push('no song came yet (the Music layout or the music line must be on)');
        ids.forEach((i) => { out.push('source ' + i + ' ' + (sources[i] || '?')); this.songs[i].forEach((s) => {
            out.push('  ' + clock(s.at) + ' item ' + s.bytes + ' bytes' + (s.short ? ', ends inside an entry' : '') + (s.bytes > s.kept ? ', helper keeps ' + s.kept + (s.coverEnd !== null && s.coverEnd > s.kept ? ': THE COVER ENTRY IS CUT OFF' : '') : ''));
            s.entries.forEach((e) => out.push('    ' + e)); s.states.forEach((x) => out.push('    ' + clock(x.at) + ' ' + x.t)); }); });
        out.push('files in ' + FOLDER + ': ' + listOf(FOLDER)); return out.join('\n') + '\n';
    }
}
module.exports = { CoverLog, entriesOf, fileOf, listOf };
