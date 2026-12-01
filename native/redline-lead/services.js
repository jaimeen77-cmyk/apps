'use strict';
// redline-lead 0.9.0: the car's service list for a phone (QR log collection → services.txt), to find what else the
// car offers (the user: new root features). Read only: the interface descriptions the head unit keeps for its apps,
// /var/opt/public/oap/oap_<n>/someipInterfaces/<de_bmw_...>.json (each {name, serviceId, version, events, fields,
// methods}), summed up as one line an interface (its name, service id, version, which apps have it) and the names of
// its events, fields and methods. Nothing is subscribed or asked of the car; nothing is written. Made when asked, kept
// 60 s. Files: plain files only (no symlink followed), each at most 2 MB, at most 4000 of them, the text at most 4 MB.
const fs = require('fs'), path = require('path');
const ROOT = '/var/opt/public/oap', APP = /^oap_\d+$/, MAX_FILE = 2 * 1024 * 1024, MAX_FILES = 4000, MAX_TEXT = 4 * 1024 * 1024, KEEP_MS = 60000;
function readPlain(p) {
    let fd = null;
    try {
        fd = fs.openSync(p, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
        const st = fs.fstatSync(fd); if (!st.isFile() || st.size > MAX_FILE) return null;
        const b = Buffer.alloc(st.size); let o = 0; while (o < b.length) { const n = fs.readSync(fd, b, o, b.length - o, o); if (!n) break; o += n; }
        return b.slice(0, o);
    } catch (e) { return null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
const isDir = (p) => { try { return fs.lstatSync(p).isDirectory(); } catch (e) { return false; } };
const list = (p) => { try { return fs.readdirSync(p); } catch (e) { return []; } };
const hex = (n) => (typeof n === 'number' && isFinite(n) ? '0x' + n.toString(16).padStart(4, '0') : '?');
// the names of an events / fields / methods part (an object by name, or a list of {name}), with an event's id
function names(part) {
    if (!part || typeof part !== 'object') return [];
    // (0.11.0) a field's notifier id too, when its description has one (the numbers probe.js subscribes)
    const idOf = (v) => (v && typeof v === 'object' ? (typeof (v.eventId || v.id || v.methodId) === 'number' ? v.eventId || v.id || v.methodId : v.notifier && typeof v.notifier === 'object' && typeof (v.notifier.eventId || v.notifier.id) === 'number' ? v.notifier.eventId || v.notifier.id : null) : null);
    const one = (n, v) => n + (idOf(v) !== null ? ' ' + hex(idOf(v)) : '');
    if (Array.isArray(part)) return part.filter((v) => v && typeof v.name === 'string').map((v) => one(v.name, v));
    return Object.keys(part).map((n) => one(n, part[n]));
}
function version(v) { if (v && typeof v === 'object') { const a = v.major !== undefined ? v.major : v.majorVersion, b = v.minor !== undefined ? v.minor : v.minorVersion; return a !== undefined ? a + (b !== undefined ? '.' + b : '') : ''; } return typeof v === 'number' || typeof v === 'string' ? String(v) : ''; }
/** [{name, id, version, apps: [oap_n], events, fields, methods}] from root (the car's /var/opt/public/oap) */
function scan(root) {
    root = root || ROOT; const by = new Map(); let files = 0, bad = 0;
    for (const app of list(root).filter((n) => APP.test(n)).sort()) {
        const dir = path.join(root, app, 'someipInterfaces'); if (!isDir(dir)) continue;
        for (const f of list(dir).filter((n) => /\.json$/.test(n)).sort()) {
            if (++files > MAX_FILES) break;
            const b = readPlain(path.join(dir, f)); let j = null; try { j = b && JSON.parse(b.toString('utf8')); } catch (e) {}
            if (!j || typeof j !== 'object') { bad++; continue; }
            const name = typeof j.name === 'string' && j.name.indexOf('.') > 0 ? j.name : f.replace(/\.json$/, '').replace(/_/g, '.');
            const key = name + '|' + j.serviceId; let s = by.get(key);
            if (!s) by.set(key, s = { name, id: typeof j.serviceId === 'number' ? j.serviceId : null, version: version(j.version), apps: [], events: names(j.events), fields: names(j.fields), methods: names(j.methods) });
            if (s.apps.indexOf(app) < 0) s.apps.push(app);
        }
    }
    return { services: Array.from(by.values()).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : (a.id || 0) - (b.id || 0))), files, bad };
}
/** The list as text: one block an interface. */
function text(r, now) {
    const lines = ['# Cluster Redline helper · the car\'s service descriptions (read only) · ' + new Date(now || Date.now()).toISOString(),
        '# ' + r.services.length + ' interfaces from ' + r.files + ' files' + (r.bad ? ' (' + r.bad + ' unreadable)' : '') + '. A description here does not mean the car offers it to everyone: root may get it, an app may not.', ''];
    const cut = (a) => (a.length > 60 ? a.slice(0, 60).concat(['… ' + (a.length - 60) + ' more']) : a);
    r.services.forEach((s) => {
        lines.push(s.name + '  ' + hex(s.id) + (s.version ? '  v' + s.version : '') + '  [' + s.apps.join(', ') + ']');
        [['events', s.events], ['fields', s.fields], ['methods', s.methods]].forEach(([k, a]) => { if (a.length) lines.push('  ' + k + ': ' + cut(a).join(', ')); });
    });
    let t = lines.join('\n') + '\n'; if (Buffer.byteLength(t) > MAX_TEXT) t = t.slice(0, MAX_TEXT) + '\n… (cut at 4 MB)\n';
    return t;
}
class Services {
    constructor(root, clock) { this.root = root || ROOT; this.clock = clock || Date.now; this.cache = null; }
    /** services.txt as a Buffer (made at most once a minute) */
    read() {
        const now = this.clock();
        if (!this.cache || now - this.cache.at > KEEP_MS) this.cache = { at: now, data: Buffer.from(text(scan(this.root), now), 'utf8') };
        return this.cache.data;
    }
}
module.exports = { Services, scan, text, names, ROOT };
