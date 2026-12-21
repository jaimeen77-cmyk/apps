'use strict';
// redline-lead 0.14.23 (app 1.6.35, the user: "Android Auto and CarPlay seem to send the speed limit to the car; collect
// everything they send and look for it, only the navigation, phone connection and display services"): nav-capture.log,
// a value check written as root into the app's data folder while the app's switch is on ({t: 'cmd', navCapture: {...}}
// every second; 5 s without it ends it).
//   - which: from the car's catalog and the apps' descriptions (explore.js's walk), every interface named for the
//     navigation (guidance, its events, routing, the projected guidance), the phone projection (CarPlay, Android Auto)
//     and what is shown (traffic signs, speed limits, the instrument cluster, the head-up display); none of the map's
//     drawing, the media, the speech or the phone book;
//   - what: every field (its notifier) and event of those, subscribed only (nothing is sent to the car); a service on one
//     instance (redline-someip's lines carry none): the one its description names first;
//   - not: a member named for the car's position, the destination, an address or a contact (privacy), never subscribed;
//   - written: each value when it changes (raw hex, the text found in it), one JSON line; a member changing more than
//     BUSY times a minute at most every BUSY_MS; the first line lists what was subscribed and what was not.
// The phone's own streams to the head unit are encrypted: only what the head unit passes on over SOME/IP can be seen.
// At most 4 MB: nav-capture.log up to 2 MB, then it becomes nav-capture.log.1.
const fs = require('fs'), path = require('path'), P = require('./probe'), X = require('./explore');
const NAME = 'nav-capture.log', PART = 2 * 1024 * 1024, ASK_MS = 5000, LONG = 2048, BUSY = 30, BUSY_MS = 10000, QUEUE = 2000;
const MAX_IFACES = 48, MAX_SPECS = 240;
// the interfaces, in the order they are taken (the phone projection first, the limits come at the end of the list)
const GROUPS = [
    ['phone', /carplay|androidauto|\.aap\.|\.a4a\.|projectedmode|projection|smartphone|carlife|mirrorlink/i],
    ['guidance', /\.navigation\..*(guidance|routing|eventlist|speedcam|speedlimit|tpeg|traffic|dangerzone|hazard)/i],
    ['display', /trafficsign|speedlimit|speedinfo|kombi|headup|\.hud\b|\.hud\.|clusterif/i],
    ['navigation', /\.navigation\./i],
];
const NOT_NAME = /position|location|\.map\.|mapview|maprender|\.tile|picture|image|video|audio|media|speech|voice|tts|contact|phonebook|message|sms|telephon|\.call/i;
// (privacy) the car's position, the destination, addresses and contacts: not subscribed
const PRIVATE = /location|position|wgs|coordinat|latitude|longitude|\bgps|destination|waypoint|address|contact|home|favorit|lastdest|phonenumber|vin$/i;
const hex4 = (n) => '0x' + n.toString(16).padStart(4, '0');

function groupOf(name) { for (const [g, re] of GROUPS) if (re.test(name)) return g; return null; }
/** The interfaces to capture: [{name, sid, major, inst, group, members}] in GROUPS' order, and those left out. */
function pick(catalog, root) {
    const all = [], seen = {}, out = [];
    let cat = null; try { const st = fs.lstatSync(catalog); if (st.isFile() && st.size <= 64 * 1024 * 1024) cat = JSON.parse(fs.readFileSync(catalog, 'utf8')); } catch (e) {}
    if (cat) X.walk(cat, all, '');
    root = root || '/var/opt/public/oap';
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => /^oap_\d+$/.test(n)).sort(); } catch (e) {}
    apps.forEach((a) => { const d = path.join(root, a, 'someipInterfaces'); let fl = []; try { fl = fs.readdirSync(d).filter((n) => /\.json$/.test(n)); } catch (e) {}
        fl.forEach((f) => { let j = null; try { const p = path.join(d, f), st = fs.lstatSync(p); if (st.isFile() && st.size <= 4 * 1024 * 1024) j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) {}
            if (j) X.walk(j, all, f.replace(/\.json$/, '').replace(/_/g, '.')); }); });
    all.forEach(({ name, j }) => {
        const sid = P.num(j.serviceId); if (sid === null || seen[sid]) return;
        const g = groupOf(name); if (!g || NOT_NAME.test(name.replace(/projectedmode/i, ''))) return;
        seen[sid] = true;
        const i = j.instances && typeof j.instances === 'object' ? Object.keys(j.instances).map(Number).filter((n) => n > 0 && n < 0xffff) : [];
        out.push({ name, sid, major: P.major(j.version), inst: i.length ? i[0] : 1, group: g, members: X.members(j) });
    });
    const rank = (g) => GROUPS.findIndex((x) => x[0] === g);
    out.sort((a, b) => rank(a.group) - rank(b.group) || (a.name < b.name ? -1 : 1));
    return { list: out, catalog: !!cat, total: all.length };
}

class NavCapture {
    constructor(catalog, root) { this.catalog = catalog || process.env.REDLINE_CATALOG || '/etc/oap/someip/someip-interfaces.json'; this.root = root; this.reset(); }
    reset() { this.on = false; this.dir = null; this.askedAt = 0; this.list = []; this.missing = []; this.values = {}; this.busy = {}; this.queue = []; this.lines = 0; this.error = null; this.child = 'off'; this.ifaces = []; this.mark = null; this.ver = null; this.src = undefined; }
    /** The redline-someip specs (after the app first asks). */
    start() {
        const f = pick(this.catalog, this.root), out = [], missing = [], used = [];
        f.list.forEach((x) => {
            if (used.length >= MAX_IFACES) { missing.push(x.name + ': over ' + MAX_IFACES + ' interfaces'); return; }
            if (x.major === null) { missing.push(x.name + ': no version'); return; }
            let n = 0;
            x.members.forEach((m) => {
                if (PRIVATE.test(m.name)) { missing.push(x.name.split('.').pop() + '.' + m.name + ': private'); return; }
                if (m.id === null || m.group === null) { missing.push(x.name.split('.').pop() + '.' + m.name + ': no numbers'); return; }
                if (out.length >= MAX_SPECS) { missing.push(x.name.split('.').pop() + '.' + m.name + ': over ' + MAX_SPECS); return; }
                if (out.some((o) => o.sid === x.sid && o.event === m.id)) return;
                out.push({ iface: x.name, group: x.group, field: m.name, kind: m.kind, sid: x.sid, event: m.id,
                    spec: [hex4(x.sid), x.inst, x.major, m.group, hex4(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':') });
                n++;
            });
            if (n) used.push(x.group + ' ' + x.name + ' ' + hex4(x.sid) + '/' + x.inst + ' v' + x.major + ' (' + n + ')');
        });
        this.list = out; this.missing = missing; this.ifaces = used; this.found = { catalog: f.catalog, total: f.total };
        return out.map((s) => s.spec);
    }
    /** The app's command: {navCapture: {ver, mark, src}} (mark: the app's "Save a miss"; src: the app's guidance source; a line when either changes) with dir its (checked) data folder. Returns true when the capture starts. */
    ask(c, dir, now) {
        this.askedAt = now; if (dir) this.dir = dir;
        const o = c && typeof c === 'object' ? c : {};
        if (typeof o.mark === 'number' && o.mark !== this.mark) { if (this.mark !== null && o.mark) this.add({ t: now, src: 'app', k: 'mark', v: o.mark }); this.mark = o.mark; }
        if (o.src !== undefined && o.src !== this.src) { this.src = o.src; this.add({ t: now, src: 'app', k: 'guidance', v: typeof o.src === 'string' ? o.src.slice(0, 30) : null }); }
        if (this.on) return false;
        this.on = true; this.ver = o.ver ? String(o.ver).slice(0, 20) : null; this.add({ t: now, src: 'log', k: 'start', v: this.ver });
        return true;
    }
    wanted(now) { return this.on && now - this.askedAt <= ASK_MS; }
    add(e) { this.queue.push(e); if (this.queue.length > QUEUE) { this.queue.shift(); this.dropped = (this.dropped || 0) + 1; } }
    /** A redline-someip line ('ev <sid> <event> <hex>', 'av ...', 'ok', 'error ...'). */
    line(l, now) {
        const p = String(l).split(' ');
        if (p[0] === 'ok') { this.child = 'registered'; return; }
        if (p[0] === 'error') { this.child = 'error'; this.add({ t: now, src: 'log', k: 'error', v: String(l).slice(6, 120) }); return; }
        if (p[0] === 'av' && p.length >= 4) { this.add({ t: now, src: 'car', k: 'offered ' + p[1] + '/' + p[2], v: p[3] === '1' }); return; }
        if (p[0] !== 'ev' || p.length < 4) return;
        const s = this.list.find((x) => hex4(x.sid) === p[1] && hex4(x.event) === p[2]); if (!s) return;
        const h = /^[0-9a-f]*$/i.test(p[3]) ? p[3].slice(0, LONG * 2).toLowerCase() : '';
        const k = s.iface.split('.').pop() + '.' + s.field;
        const v = this.values[k] || (this.values[k] = { n: 0, hex: null, logged: null, loggedAt: 0, changes: [] });
        v.n++;
        if (h === v.hex) return;
        v.hex = h; v.changes.push(now); while (v.changes.length && now - v.changes[0] > 60000) v.changes.shift();
        const busy = v.changes.length > BUSY;
        if (busy && now - v.loggedAt < BUSY_MS) { this.busy[k] = true; return; }
        v.logged = h; v.loggedAt = now;
        const text = P.textOf(h);
        this.add({ t: now, src: 'car', k, v: h, bytes: h.length / 2, text: text || undefined, cut: p[3].length > LONG * 2 || undefined, busy: busy || undefined });
    }
    /** Once a second: the lines gathered since (the first one says what is subscribed). */
    write() {
        if (!this.dir || !this.queue.length) return false;
        const q = this.queue.sort((a, b) => a.t - b.t); this.queue = [];
        if (!this.lines) q.unshift({ t: q[0].t, src: 'log', k: 'subscribed', v: this.ifaces, specs: this.list.map((s) => s.iface.split('.').pop() + '.' + s.field + '=' + s.spec), not: this.missing, catalog: this.found || null });
        const p = path.join(this.dir, NAME);
        try {
            let st = null; try { st = fs.lstatSync(p); } catch (x) {}
            if (st && !st.isFile()) { this.error = 'not a file'; return false; }
            if (st && st.size > PART) { const old = p + '.1'; let o = null; try { o = fs.lstatSync(old); } catch (x) {} if (o && !o.isFile()) { this.error = 'not a file'; return false; } fs.renameSync(p, old); }
            // a plain file, never through a link (root writes in the app's folder)
            const C = fs.constants, fd = fs.openSync(p, C.O_WRONLY | C.O_APPEND | C.O_CREAT | (C.O_NOFOLLOW || 0), 0o644);
            try { fs.writeSync(fd, q.map((e) => JSON.stringify(Object.assign({ at: new Date(e.t).toISOString() }, e)) + '\n').join('')); } finally { fs.closeSync(fd); }
            this.lines += q.length; this.error = null; return true;
        } catch (x) { this.error = x.code || 'error'; return false; }
    }
    status() {
        return { on: this.on, child: this.child, lines: this.lines, error: this.error, ifaces: this.ifaces.length, specs: this.list.length,
            changed: Object.keys(this.values).length, busy: Object.keys(this.busy).length };
    }
}
module.exports = { NavCapture, pick, groupOf, NAME, GROUPS, PRIVATE, NOT_NAME, MAX_SPECS };
