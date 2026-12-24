'use strict';
// redline-lead 0.15.1 (app 1.6.66, the user: messages on the HUD without installing an app on the phone; "apps and calls"
// too): phone-check.log, a value check: does the head unit itself give anything of the phone's text messages, app
// notifications or calls? On while the app's switch is on ({t: 'cmd', phoneCheck: {...}} every second), as nav-capture.log:
//   - the interfaces named for messages, notifications, calls, Bluetooth and the phone projection, and the members named
//     so in any other interface: subscribed only (on the instance the car offers), each change one line;
//   - never what is in them: only the size, how many Korean / Latin letters and whether a long number is in it, and
//     whether the test word (WORD, sent to the phone in a text on purpose) is. A value of 4 bytes or less (a state) as it is;
//   - the contacts' interfaces only by name, not subscribed;
//   - the system side by name only: the D-Bus names, processes and local sockets named for Bluetooth, messages or the
//     phone, looked at every LOOK_MS (a list is read; nothing is started, nothing is asked of those programs).
const fs = require('fs'), path = require('path'), child = require('child_process');
const P = require('./probe'), X = require('./explore'), N = require('./nav-capture');
const WORD = '허드시험', LOOK_MS = 10000, MAX_NAMES = 200;
const GROUPS = [
    ['message', /messag(e|ing)|\bsms\b|\bmms\b|e?mail\b|\bobex|sms[A-Z]|SMS/i],
    ['notify', /notification|notifier|\bpopup/i],
    ['call', /telephon|phonecall|\bphone\b|\.call\b|call(manager|state|control|handling)|handsfree|\bhfp\b|connectivityaggregator/i],
    ['bluetooth', /bluetooth|\.connectivity\.|devicemanager/i],
    ['projection', /carplay|androidauto|\.aap\.|\.a4a\.|projectedmode|smartphone|carlife/i],
];
const CALLS = /calllist\.CallList$/, LISTS = /contact|phonebook|addressbook|callhistory|calllist|calllog/i;
const NOT_NAME = /position|location|\.map\.|navigation|park|pdc|checkcontrol|diag(?!connectivity)|picture|image|video|media|speech|voice|tts|tyre|tire/i;
// the members taken in an interface named otherwise
const MEMBER = /\bsms|textmessage|(new|unread|received|incoming)(text)?messag|messag\w*(received|unread|arrived)|unread(count|mail)|incomingcall|caller(id|name)|aggregatedcall|callstate|(phone|app)notification/i;
const SYSTEM = /bluez|bluetooth|\bbt|obex|\bmap[-_.]?(client|mce|srv)|phone|telephon|messag(?!e?bus)|\bsms|notification|a2dp|\bhfp|androidauto|\baap|carplay|carlife|ofono/i;

// 0.15.2 (the first phone-check.log: a call seen by its state, a text by the message service's change event, which
// carries only a message's id): the service gives its text only when asked (queryMessages). How it is asked is not known, so
// the descriptions of the message, call and call list services, with the data types they use, are copied from the car's
// catalog: what BMW's catalog says, nothing of the phone's. The call list is listened to as well (sizes only, as all here).
const DESCRIBE = /connectivity\.(messaging\.Message|calllist\.CallList|telephony\.\w+|contactbook\.ContactBook)$/, TYPES_MAX = 600, DESCRIBE_MAX = 600 * 1024;
/** The catalog's descriptions of those services: [{name, what: {interface, instances} or a data type}], DESCRIBE_MAX bytes at most. */
function describe(catalog) {
    let c = null; try { const st = fs.lstatSync(catalog); if (st.isFile() && st.size <= 64 * 1024 * 1024) c = JSON.parse(fs.readFileSync(catalog, 'utf8')); } catch (e) {}
    const ifs = c && c.interfaces, types = c && c.datatypes || {}, ids = c && c.instanceIDs || {}; if (!ifs || typeof ifs !== 'object') return [];
    const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), out = [], seen = {}, queue = []; let size = 0;
    const put = (name, what) => { const n = JSON.stringify(what).length; if (size + n > DESCRIBE_MAX) return; size += n; out.push({ name, what }); };
    const refs = (o) => { if (typeof o === 'string') { if (has(types, o) && !seen[o]) { seen[o] = true; queue.push(o); } } else if (o && typeof o === 'object') Object.keys(o).forEach((k) => refs(o[k])); };
    Object.keys(ifs).filter((n) => DESCRIBE.test(n)).sort().forEach((n) => { put(n, { interface: ifs[n], instances: has(ids, n) ? ids[n] : null }); refs(ifs[n]); });
    for (let i = 0; i < queue.length && i < TYPES_MAX; i++) { put(queue[i], types[queue[i]]); refs(types[queue[i]]); }
    return out;
}
function groupOf(name) { if (CALLS.test(name)) return 'call'; if (LISTS.test(name)) return 'list'; for (const [g, re] of GROUPS) if (re.test(name) && !NOT_NAME.test(name)) return g; return null; }
/** The interfaces to read, the messages' first, and the names of the lists left alone. */
function pick(catalog, root) {
    const all = [], seen = {}, out = [], lists = [], a = N.interfaces(catalog, root, all);
    all.forEach(({ name, j }) => {
        const sid = P.num(j.serviceId); if (sid === null || seen[sid]) return;
        let g = groupOf(name), m = X.members(j);
        if (g === 'list') { seen[sid] = true; lists.push(name); return; }
        if (!g) { m = m.filter((x) => MEMBER.test(x.name)); if (!m.length) return; g = 'member'; }
        seen[sid] = true;
        out.push({ name, sid, major: P.major(j.version), inst: N.instanceOf(j), group: g, members: m, methods: Object.keys(j.methods || {}).map((k) => (Array.isArray(j.methods) ? j.methods[k] && j.methods[k].name : k)).filter((x) => typeof x === 'string').slice(0, 40) });
    });
    const ORDER = ['message', 'notify', 'call', 'member', 'bluetooth', 'projection'];
    out.sort((x, y) => ORDER.indexOf(x.group) - ORDER.indexOf(y.group) || (x.name < y.name ? -1 : 1));
    return { list: out, lists, catalog: a, total: all.length };
}
/** What a value holds, without its content: {bytes, hangul, latin, number, word} and the hex of a short one. */
function seal(hex) {
    const h = /^([0-9a-f]{2})*$/i.test(hex) ? hex : '', b = Buffer.from(h, 'hex'), texts = [b.toString('utf8')];
    [0, 1].forEach((o) => { const c = Buffer.from(b.slice(o, o + ((b.length - o) & ~1))); texts.push(c.toString('utf16le')); c.swap16(); texts.push(c.toString('utf16le')); });
    const most = (re) => Math.max.apply(null, texts.map((t) => (t.match(re) || []).join('').length));
    const v = { bytes: b.length, v: b.length <= 4 ? h.toLowerCase() : null }, k = most(/[\uac00-\ud7a3]{2,}/g), l = most(/[A-Za-z]{3,}/g);
    if (k) v.hangul = k; if (l) v.latin = l;
    if (texts.some((t) => /\d[\d -]{6,}\d/.test(t))) v.number = true;
    if (texts.some((t) => t.normalize('NFC').indexOf(WORD) >= 0)) v.word = true;
    return v;
}
/** A name without the phone's address or a long number in it. */
const clean = (s) => String(s).replace(/([0-9a-f]{2}[:_-]){5}[0-9a-f]{2}/gi, '<address>').replace(/\d{5,}/g, '<n>').slice(0, 120);
const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i).sort().slice(0, MAX_NAMES);
function processes(proc) {
    let l = []; try { l = fs.readdirSync(proc).filter((n) => /^\d+$/.test(n)); } catch (e) {}
    return uniq(l.map((n) => { try { const a = fs.readFileSync(path.join(proc, n, 'cmdline'), 'utf8').split('\0')[0]; return path.basename(a || fs.readFileSync(path.join(proc, n, 'comm'), 'utf8').trim()); } catch (e) { return ''; } }).filter((x) => SYSTEM.test(x)).map(clean));
}
function sockets(proc) {
    let t = ''; try { t = fs.readFileSync(path.join(proc, 'net/unix'), 'utf8'); } catch (e) {}
    return uniq(t.split('\n').map((l) => l.trim().split(/\s+/)[7] || '').filter((x) => SYSTEM.test(x)).map(clean));
}
/** The D-Bus names there (cb(names) or cb(null, why)): the bus's own list. */
function busNames(cb) {
    child.execFile('busctl', ['list', '--no-legend', '--no-pager'], { timeout: 5000, maxBuffer: 1024 * 1024 }, (e, out) => {
        if (e) return cb(null, String(e.code || 'error'));
        cb(uniq(String(out).split('\n').map((l) => l.trim().split(/\s+/)[0]).filter((x) => x && x[0] !== ':' && SYSTEM.test(x)).map(clean)));
    });
}

class PhoneCheck extends N.NavCapture {
    reset() { super.reset(); this.lookedAt = null; this.system = {}; this.word = 0; this.texts = 0; this.run = (this.run || 0) + 1; }
    start() {
        const f = pick(this.catalog, this.root); this.picked = f.list; this.found = { catalog: f.catalog, total: f.total };
        const now = Date.now();
        this.add({ t: now, src: 'log', k: 'methods', v: f.list.filter((x) => x.methods.length).map((x) => x.name + ': ' + x.methods.join(', ')) });
        this.add({ t: now, src: 'log', k: 'lists, not read', v: f.lists.slice(0, 40) });
        describe(this.catalog).forEach((x) => this.add({ t: now, src: 'log', k: 'description ' + x.name, v: x.what }));
        return this.build();
    }
    /** A value's line: what it holds, never its content. */
    entry(s, k, full, h, busy) {
        const v = seal(full); if (v.word) this.word++; if (v.hangul || v.latin || v.number) this.texts++;
        return Object.assign({ src: 'car', group: s.group, k, busy: busy || undefined }, v);
    }
    /** The system side, every LOOK_MS: a line when a list changes. */
    look(now, proc) {
        if (!this.on || this.lookedAt !== null && now - this.lookedAt < LOOK_MS) return; this.lookedAt = now;
        const run = this.run, say = (k, v) => { const j = JSON.stringify(v); if (run !== this.run || this.system[k] === j) return; this.system[k] = j; this.add({ t: Date.now(), src: 'system', k, v }); };
        say('processes', processes(proc || '/proc')); say('sockets', sockets(proc || '/proc'));
        busNames((l, why) => say('dbus', l || why));
    }
    status() { return Object.assign(super.status(), { word: this.word, texts: this.texts }); }
}
PhoneCheck.prototype.file = 'phone-check.log';
PhoneCheck.prototype.notMember = LISTS;
module.exports = { PhoneCheck, pick, groupOf, describe, seal, processes, sockets, clean, WORD, LOOK_MS };
