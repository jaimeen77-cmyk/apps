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
//     instance (redline-someip's lines carry none): the one its description names first, or (0.14.24) the one the car offers;
//   - not: a member named for the car's position, the destination, an address or a contact (privacy), never subscribed;
//   - written: each value when it changes (raw hex, the text found in it), one JSON line; a member changing more than
//     BUSY times a minute at most every BUSY_MS; the first line lists what was subscribed and what was not.
// The phone's own streams to the head unit are encrypted: only what the head unit passes on over SOME/IP can be seen.
// 0.14.24 (app 1.6.36, the user's nav-capture.log 2026-12-21: with Android Auto guiding, only 6 of the 48 offered on
// instance 1, CarPlay / Android Auto / Guidance / Routing not; the car's Positioning comes on 128): a second redline-someip
// asks each service on any instance (its availability lines only, as probe.js's discover); a service not offered where it
// is subscribed and offered on another instance is subscribed there (all such moves together, MOVE_MS after the last one
// found), each move a line ('instance', '0xfb1a 1 -> 128') and each instance found one ('found 0xfb1a/128').
// 0.14.28 (app 1.6.61, the user: drive with the car's own navigation, then without it, and collect a log): back, for the
// car's speed cameras: anything named for cameras or the map's ADAS data first, the phone's last; the app's own lines too.
// 0.14.29 (app 1.6.62): no road names or coordinates from the raw values (PLACE, placeIn).
// 0.15.72 (app 1.7.83, the user: which lane does CarPlay prefer?): {only: 'lanes'} takes the lane guidance members alone (LANE),
// of the navigation, the phone projection, the cluster and the HUD (de.bmw.infotainment.LaneGuiding, never read before, among
// them), each change at most every 2 s once busy (their distance counts down all the time).
// At most 10 MB (0.14.29; 4 MB before, a long drive lost its start): nav-capture.log up to 2 MB, then it becomes
// nav-capture.log.1, the one before .2 ... up to .4.
const fs = require('fs'), path = require('path'), P = require('./probe'), X = require('./explore');
const NAME = 'nav-capture.log', PART = 2 * 1024 * 1024, KEEP = 4, ASK_MS = 5000, LONG = 2048, BUSY = 30, BUSY_MS = 10000, QUEUE = 2000;
const MAX_IFACES = 48, MAX_SPECS = 240, ANY = 65535, MOVE_MS = 3000;
// the interfaces, in the order they are taken (the phone projection first, the limits come at the end of the list)
const GROUPS = [
    ['camera', /speedcam|safetycam|enforcement|dangerzone|\.adasng\b|navigation\.adas/i],
    ['phone', /carplay|androidauto|\.aap\.|\.a4a\.|projectedmode|projection|smartphone|carlife|mirrorlink/i],
    ['guidance', /\.navigation\..*(guidance|routing|eventlist|speedcam|speedlimit|tpeg|traffic|dangerzone|hazard)/i],
    ['display', /trafficsign|speedlimit|speedinfo|kombi|headup|\.hud\b|\.hud\.|clusterif/i],
    ['navigation', /\.navigation\./i],
];
const NOT_NAME = /position|location|\.map\.|mapview|maprender|\.tile|picture|image|video|audio|media|speech|voice|tts|contact|phonebook|message|sms|telephon|\.call/i;
// (privacy) the car's position, the destination, addresses and contacts: not subscribed
const PRIVATE = /location|position|wgs|coordinat|latitude|longitude|\bgps|destination|waypoint|address|contact|home|favorit|lastdest|phonenumber|vin$|shape|geometr|polyline/i;
// 0.14.29 (app 1.6.62): a member that carries the turn, the road or the route may hold a road's name or the junction's
// coordinates inside its bytes: only that it changed and its size are written (the app writes the turn's shape itself,
// nav-cam-log.js). Any other value is left out the same way when a pair of coordinates in Korea or Korean words are found in it.
const PLACE = /dart|intersection|maneuver|road(?!sign)|street|route|routing|view.?content|eventlist|summary|description|traffic(event|info|situation)|city|country|region/i;
const LAT = [33, 39], LON = [124, 132], within = (v, r) => v >= r[0] && v <= r[1];
function placeIn(h) {
    const b = Buffer.from(h, 'hex'), n = b.length;
    const pair = (read, size, k) => { for (let i = 0; i + size * 2 <= n; i++) { const x = read(i) / k, y = read(i + size) / k; if (within(x, LAT) && within(y, LON) || within(x, LON) && within(y, LAT)) return true; } return false; };
    if (pair((i) => b.readDoubleBE(i), 8, 1) || pair((i) => b.readDoubleLE(i), 8, 1) || pair((i) => b.readFloatBE(i), 4, 1) || pair((i) => b.readFloatLE(i), 4, 1)) return true;
    if ([1e6, 1e7, 3.6e6, Math.pow(2, 31) / 180].some((k) => pair((i) => b.readInt32BE(i), 4, k) || pair((i) => b.readInt32LE(i), 4, k))) return true;
    if (/[\uac00-\ud7a3]{2}/.test(b.toString('utf8'))) return true;
    return [0, 1].some((o) => { const c = Buffer.from(b.slice(o, o + ((n - o) & ~1))); if (/[\uac00-\ud7a3]{3}/.test(c.toString('utf16le'))) return true; c.swap16(); return /[\uac00-\ud7a3]{3}/.test(c.toString('utf16le')); });
}
const hex4 = (n) => '0x' + n.toString(16).padStart(4, '0');

const LANE = /lane/i, LANE_FROM = /\.navigation\.|laneguid|carplay|androidauto|projected|kombi|headup|\.hud\b/i, LANE_BUSY_MS = 2000;
function groupOf(name) { for (const [g, re] of GROUPS) if (re.test(name)) return g; return null; }
/** Every interface description of the car's catalog and the apps' into all; true when the catalog is there. */
function interfaces(catalog, root, all) {
    let cat = null; try { const st = fs.lstatSync(catalog); if (st.isFile() && st.size <= 64 * 1024 * 1024) cat = JSON.parse(fs.readFileSync(catalog, 'utf8')); } catch (e) {}
    if (cat) X.walk(cat, all, '');
    root = root || '/var/opt/public/oap';
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => /^oap_\d+$/.test(n)).sort(); } catch (e) {}
    apps.forEach((a) => { const d = path.join(root, a, 'someipInterfaces'); let fl = []; try { fl = fs.readdirSync(d).filter((n) => /\.json$/.test(n)); } catch (e) {}
        fl.forEach((f) => { let j = null; try { const p = path.join(d, f), st = fs.lstatSync(p); if (st.isFile() && st.size <= 4 * 1024 * 1024) j = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) {}
            if (j) X.walk(j, all, f.replace(/\.json$/, '').replace(/_/g, '.')); }); });
    return !!cat;
}
/** The first instance a description names (1 without any). */
function instanceOf(j) { const i = j.instances && typeof j.instances === 'object' ? Object.keys(j.instances).map(Number).filter((n) => n > 0 && n < 0xffff) : []; return i.length ? i[0] : 1; }
/** The interfaces to capture: [{name, sid, major, inst, group, members}] in GROUPS' order, and those left out. */
function pick(catalog, root, only) {
    const all = [], seen = {}, out = [], cat = interfaces(catalog, root, all);
    all.forEach(({ name, j }) => {
        const sid = P.num(j.serviceId); if (sid === null || seen[sid]) return;
        if (only === 'lanes') {
            const mem = LANE_FROM.test(name) ? X.members(j).filter((m) => LANE.test(m.name)) : []; if (!mem.length) return;
            seen[sid] = true; out.push({ name, sid, major: P.major(j.version), inst: instanceOf(j), group: 'guidance', members: mem }); return;
        }
        const g = groupOf(name); if (!g || NOT_NAME.test(name.replace(/projectedmode/i, ''))) return;
        seen[sid] = true;
        out.push({ name, sid, major: P.major(j.version), inst: instanceOf(j), group: g, members: X.members(j) });
    });
    // 0.14.28: the phone's services last (they were first in 0.14.23, and the list is cut at MAX_IFACES)
    const ORDER = ['camera', 'guidance', 'display', 'navigation', 'phone'], rank = (g) => ORDER.indexOf(g);
    out.sort((a, b) => rank(a.group) - rank(b.group) || (a.name < b.name ? -1 : 1));
    return { list: out, catalog: cat, total: all.length };
}

class NavCapture {
    constructor(catalog, root) { this.catalog = catalog || process.env.REDLINE_CATALOG || '/etc/oap/someip/someip-interfaces.json'; this.root = root; this.reset(); }
    reset() { this.picked = []; this.offers = {}; this.moved = 0; this.moves = 0; this.on = false; this.dir = null; this.askedAt = 0; this.list = []; this.missing = []; this.values = {}; this.busy = {}; this.queue = []; this.lines = 0; this.error = null; this.child = 'off'; this.ifaces = []; this.mark = null; this.only = null; this.ver = null; this.src = undefined; }
    /** The redline-someip specs (after the app first asks). */
    start() {
        const f = pick(this.catalog, this.root, this.only);
        this.picked = f.list; this.found = { catalog: f.catalog, total: f.total };
        return this.build();
    }
    /** The specs for the instances chosen now. */
    build() {
        const out = [], missing = [], used = [];
        this.picked.forEach((x) => {
            if (used.length >= MAX_IFACES) { missing.push(x.name + ': over ' + MAX_IFACES + ' interfaces'); return; }
            if (x.major === null) { missing.push(x.name + ': no version'); return; }
            let n = 0;
            x.members.forEach((m) => {
                if (this.notMember.test(m.name)) { missing.push(x.name.split('.').pop() + '.' + m.name + ': private'); return; }
                if (m.id === null || m.group === null) { missing.push(x.name.split('.').pop() + '.' + m.name + ': no numbers'); return; }
                if (out.length >= MAX_SPECS) { missing.push(x.name.split('.').pop() + '.' + m.name + ': over ' + MAX_SPECS); return; }
                if (out.some((o) => o.sid === x.sid && o.event === m.id)) return;
                out.push({ iface: x.name, group: x.group, field: m.name, kind: m.kind, sid: x.sid, event: m.id,
                    spec: [hex4(x.sid), x.inst, x.major, m.group, hex4(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':') });
                n++;
            });
            if (n) used.push(x.group + ' ' + x.name + ' ' + hex4(x.sid) + '/' + x.inst + ' v' + x.major + ' (' + n + ')');
        });
        this.list = out; this.missing = missing; this.ifaces = used;
        return out.map((s) => s.spec);
    }
    /** 0.14.24: the second redline-someip's specs: each subscribed service on any instance (its first member). */
    anySpecs() { const by = {}; this.list.forEach((s) => { if (!by[s.sid]) by[s.sid] = s.spec.replace(/^(0x[0-9a-f]+):\d+:/, '$1:' + ANY + ':'); }); return Object.keys(by).map((k) => by[k]); }
    /** A line of the any-instance one ('av <sid> <inst> <0|1>'): the instances offered; a move is due when a service is not offered where subscribed but is elsewhere. */
    discover(l, now) {
        const p = String(l).split(' '); if (p[0] !== 'av' || p.length < 4) return;
        const inst = Number(p[2]); if (!(inst > 0 && inst < ANY)) return;
        const key = p[1] + '/' + inst, on = p[3] === '1'; if (this.offers[key] === on) return;
        this.offers[key] = on; this.add({ t: now, src: 'car', k: 'found ' + key, v: on });
        const x = this.picked.find((y) => hex4(y.sid) === p[1]);
        if (on && x && x.inst !== inst && this.offers[p[1] + '/' + x.inst] !== true) this.moved = now;
    }
    due(now) { return !!this.moved && now - this.moved >= MOVE_MS; }
    /** The moves due: each service not offered where it is subscribed goes to its lowest instance offered. Returns the new specs, or null when none moved. */
    move(now) {
        this.moved = 0; let n = 0;
        this.picked.forEach((x) => {
            const h = hex4(x.sid); if (this.offers[h + '/' + x.inst] === true) return;
            const there = Object.keys(this.offers).filter((k) => this.offers[k] === true && k.split('/')[0] === h).map((k) => Number(k.split('/')[1])).sort((a, b) => a - b);
            if (!there.length || there[0] === x.inst) return;
            this.add({ t: now, src: 'log', k: 'instance', v: h + ' ' + x.inst + ' -> ' + there[0] }); x.inst = there[0]; n++;
        });
        if (!n) return null;
        this.moves += n; const specs = this.build();
        this.add({ t: now, src: 'log', k: 'subscribed again', v: this.ifaces });
        return specs;
    }
    /** The app's command: {navCapture: {ver, mark, src}} (mark: the app's "Save a miss"; src: the app's guidance source; a line when either changes) with dir its (checked) data folder. Returns true when the capture starts. */
    ask(c, dir, now) {
        this.askedAt = now; if (dir) this.dir = dir;
        const o = c && typeof c === 'object' ? c : {};
        if (typeof o.mark === 'number' && o.mark !== this.mark) { if (this.mark !== null && o.mark) this.add({ t: now, src: 'app', k: 'mark', v: o.mark }); this.mark = o.mark; }
        // 0.14.28 (app 1.6.61): the app's own lines (nav-cam-log.js): who guides, the route events, the HUD views, the public list's camera
        if (Array.isArray(o.ev)) o.ev.slice(0, 40).forEach((e) => { if (!e || typeof e.k !== 'string') return; let v = e.v === undefined ? null : e.v; try { if (JSON.stringify(v).length > 4096) v = 'too long'; } catch (x) { v = null; }
            this.add({ t: typeof e.t === 'number' && Math.abs(now - e.t) < 60000 ? e.t : now, src: 'app', k: e.k.slice(0, 60), v }); });
        if (o.src !== undefined && o.src !== this.src) { this.src = o.src; this.add({ t: now, src: 'app', k: 'guidance', v: typeof o.src === 'string' ? o.src.slice(0, 30) : null }); }
        if (this.on) return false;
        this.only = o.only === 'lanes' ? 'lanes' : null;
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
        if (p[0] === 'av' && p.length >= 4) { this.offers[p[1] + '/' + p[2]] = p[3] === '1'; this.add({ t: now, src: 'car', k: 'offered ' + p[1] + '/' + p[2], v: p[3] === '1' }); return; }
        if (p[0] !== 'ev' || p.length < 4) return;
        const s = this.list.find((x) => hex4(x.sid) === p[1] && hex4(x.event) === p[2]); if (!s) return;
        const h = /^[0-9a-f]*$/i.test(p[3]) ? p[3].slice(0, LONG * 2).toLowerCase() : '';
        const k = s.iface.split('.').pop() + '.' + s.field;
        const v = this.values[k] || (this.values[k] = { n: 0, hex: null, logged: null, loggedAt: 0, changes: [] });
        v.n++;
        if (h === v.hex) return;
        v.hex = h; v.changes.push(now); while (v.changes.length && now - v.changes[0] > 60000) v.changes.shift();
        const busy = v.changes.length > BUSY;
        if (busy && now - v.loggedAt < (this.only === 'lanes' ? LANE_BUSY_MS : BUSY_MS)) { this.busy[k] = true; return; }
        v.logged = h; v.loggedAt = now;
        if (this.entry) { this.add(Object.assign({ t: now }, this.entry(s, k, p[3], h, busy))); return; }   // 0.15.1: phone-check.js
        const hidden = PLACE.test(s.field) || PLACE.test(s.iface.split('.').pop()) ? 'may name a place' : placeIn(h) ? 'a place in it' : null;
        if (hidden) { this.add({ t: now, src: 'car', k, v: null, bytes: p[3].length / 2, hidden, busy: busy || undefined }); return; }
        const text = P.textOf(h);
        this.add({ t: now, src: 'car', k, v: h, bytes: h.length / 2, text: text || undefined, cut: p[3].length > LONG * 2 || undefined, busy: busy || undefined });
    }
    /** Once a second: the lines gathered since (the first one says what is subscribed). */
    write() {
        if (!this.dir || !this.queue.length) return false;
        const q = this.queue.sort((a, b) => a.t - b.t); this.queue = [];
        if (!this.lines) q.unshift({ t: q[0].t, src: 'log', k: 'subscribed', v: this.ifaces, specs: this.list.map((s) => s.iface.split('.').pop() + '.' + s.field + '=' + s.spec), not: this.missing, catalog: this.found || null });
        const p = path.join(this.dir, this.file);
        try {
            let st = null; try { st = fs.lstatSync(p); } catch (x) {}
            if (st && !st.isFile()) { this.error = 'not a file'; return false; }
            if (st && st.size > PART) {
                const names = [p]; for (let i = 1; i <= KEEP; i++) names.push(p + '.' + i);
                const there = names.map((n) => { try { return fs.lstatSync(n); } catch (x) { return null; } });
                if (there.some((o) => o && !o.isFile())) { this.error = 'not a file'; return false; }
                // up to the first free number; with none the oldest goes
                let free = there.indexOf(null); if (free < 0) free = KEEP;
                for (let i = free; i > 0; i--) fs.renameSync(names[i - 1], names[i]);
            }
            // a plain file, never through a link (root writes in the app's folder)
            const C = fs.constants, fd = fs.openSync(p, C.O_WRONLY | C.O_APPEND | C.O_CREAT | (C.O_NOFOLLOW || 0), 0o644);
            try { fs.writeSync(fd, q.map((e) => JSON.stringify(Object.assign({ at: new Date(e.t).toISOString() }, e)) + '\n').join('')); } finally { fs.closeSync(fd); }
            this.lines += q.length; this.error = null; return true;
        } catch (x) { this.error = x.code || 'error'; return false; }
    }
    status() {
        return { on: this.on, child: this.child, lines: this.lines, error: this.error, ifaces: this.ifaces.length, specs: this.list.length,
            changed: Object.keys(this.values).length, busy: Object.keys(this.busy).length, moved: this.moves };
    }
}
// 0.15.1: phone-check.js has its own file, its own members left out and its own lines (entry)
NavCapture.prototype.file = NAME; NavCapture.prototype.notMember = PRIVATE;
module.exports = { NavCapture, interfaces, instanceOf, placeIn, PLACE, pick, groupOf, NAME, PART, KEEP, GROUPS, PRIVATE, NOT_NAME, MAX_SPECS, ANY, MOVE_MS };
