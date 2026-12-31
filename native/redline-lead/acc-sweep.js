'use strict';
// 0.15.65 (app 1.7.66, the user: nothing else to look at?): the ACC value check's last look, for a G30 whose ACC display value never
// comes and none of the values with a fitting name either. While the app's probe log is on:
//   1. which services of the car's whole catalog are offered at all: asked for in batches, a few seconds each, one after another
//   2. the offered ones' members read for a while; those that come very often or are large are left out from then on
//   3. the changes of the rest, each with its time: a value that goes on and off with the ACC stands out as one that changes seldom
// and once a second the speed, the accelerator, the gap and the brakes in one line, to see when the car held its speed by itself.
// Left out by name: anything of a person, a phone, media, a place or a route, the network and its keys; and a value holding text
// is never kept, whatever its name. Read only: nothing is sent to the car.
const X = require('./explore');
const hex = X.hex, clock = (t) => new Date(t).toISOString().slice(11, 19);
const BATCH = 150, BATCH_MS = 7000, LEARN_MS = 40000, SETTLE_MS = 3000, PER_PROC = 250, MOST = 1200, OFTEN = 15, BIG = 64, CHANGES = 60, SELDOM = 60, BUSY = 6, ROWS = 1200, MOST_TEXT = 160;
// a person, a phone, media, places, the network: neither the service nor the member
const NEVER = /navi|position|\bmap|\.map|geo|gps|wgs|locat|coordinat|destination|route|address|street|traffic|poi\b|phone|telephon|call|sms|mail|(^|[^c])messag|contact|calendar|bluetooth|wifi|wlan|network|hotspot|internet|online|connected|browser|server|cloud|teleservice|telemat|remote|account|user|profile|person|driver(id|name|data|camera)|gcid|login|identit|\bvin|internalvin|readvin|chassisnumber|serial|key|token|secur|crypto|cert|auth|pin\b|payment|media|audio|video|picture|image|camera|photo|coverart|stream|music|radio|tuner|speech|voice|text|facetrack|facial|biometr|health|attention|seat|massage|diag|trace|log(g|ist)|record|software|update|install|download|app(s|list|store)?\b|widget|screen|browse|timezone|language|a4a\.|carplay|carlife|androidauto|projected|fingerprint|entertainment|\.hmi\.|resource|crowddata|analytics|privacy|devicem|devicelink|devicepres|learning|roadsegment|gesture|rsu|genivi|drivermodel|tasu|autotime|date|time$/i;
// the likely places first, so that they are in when there is no room for all
const FIRST = [/kombi|hud|cluster|instrument/i, /\.dass\.|fasus|driv|assist|chassis|brak/i, /powertrain|engine|gear|speed/i, /\.vehicle\.|body|infrastructure/i];
const usable = (m) => m.id !== null && m.group !== null && !NEVER.test(m.name);
const rank = (n) => { const i = FIRST.findIndex((re) => re.test(n)); return i < 0 ? FIRST.length : i; };
/** Whether the bytes hold text (a byte order mark, as the car's strings begin, or eight letters or digits in a row). */
function hasText(b) { let run = 0; for (let i = 0; i < b.length; i++) { if (b[i] === 0xef && b[i + 1] === 0xbb && b[i + 2] === 0xbf) return true; run = b[i] >= 0x30 && b[i] <= 0x39 || b[i] >= 0x41 && b[i] <= 0x5a || b[i] >= 0x61 && b[i] <= 0x7a ? run + 1 : 0; if (run >= 8) return true; } return false; }
class AccSweep {
    // open(specs, name, onLine): a reader of its own, closed with its close(); skip: the keys the ACC check reads itself
    constructor(open, opts) { this.open = open; this.opts = Object.assign({ batchMs: BATCH_MS, learnMs: LEARN_MS, settleMs: SETTLE_MS }, opts); this.offered = null; this.reset(); }
    reset() { this.on = false; this.step = 'off'; this.readers = []; this.timer = null; this.names = {}; this.members = []; this.seen = {}; this.left = []; this.texts = []; this.ready = null; this.at = 0; this.total = 0; this.last = {}; this.rows = []; this.row = ''; this.tick = null; }
    /** list: explore's interfaces, the whole catalog. */
    start(list, skip, now) {
        this.stop(); this.on = true; this.skip = skip || {}; this.since = now || Date.now();
        this.list = (list || []).filter((i) => i.major !== null && i.sid !== null && !NEVER.test(i.name) && i.members.some(usable)).sort((a, b) => rank(a.name) - rank(b.name) || (a.name < b.name ? -1 : 1));
        this.total = this.list.length; this.track(list || []);
        this.offered = null;   // asked each time: early after the start not every service is there yet
        this.found = {}; this.batches = []; const asks = []; const once = {};
        this.list.forEach((i) => i.instances.forEach((n) => { const k = hex(i.sid) + ':' + n; if (once[k]) return; once[k] = true; const m = i.members.find(usable); asks.push({ k, spec: [hex(i.sid), n, i.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':') }); }));
        // one service on two instances goes to different batches: an availability line of each is told apart anyway, an event is not read here
        for (let a = 0; a < asks.length; a += BATCH) this.batches.push(asks.slice(a, a + BATCH).map((x) => x.spec));
        this.ask(0);
    }
    ask(n) {
        this.close(); if (!this.on) return; this.step = n; if (n >= this.batches.length) { this.offered = this.found; this.learn(); return; }
        this.reader(this.batches[n], 'acc sweep, offered', (l) => { const p = l.split(' '); if (p[0] === 'av' && p.length >= 4) { if (p[3] === '1') this.found[p[1] + ':' + Number(p[2])] = true; } });
        this.wait(this.opts.batchMs, () => this.ask(n + 1));
    }
    learn() {
        this.close(); if (!this.on) return; this.step = 'learn'; this.members = [];
        const once = {}; this.list.forEach((i) => { const n = i.instances.find((x) => this.offered[hex(i.sid) + ':' + x]); if (n === undefined) return;
            i.members.forEach((m) => { const k = hex(i.sid) + ' ' + hex(m.id === null ? 0 : m.id); if (!usable(m) || once[k] || this.skip[k]) return; once[k] = true;
                this.members.push({ k, name: i.name.split('.').pop() + '.' + m.name, head: [hex(i.sid), n, i.major, m.group].join(':'), id: hex(m.id), field: m.kind === 'field' }); }); });
        this.over = Math.max(0, this.members.length - MOST); this.members = this.members.slice(0, MOST); this.members.forEach((m) => { this.names[m.k] = m.name; });
        if (!this.members.length) { this.step = 'nothing'; return; }
        this.count = {}; this.read((k, b) => { const c = this.count[k] || (this.count[k] = { n: 0, big: false }); c.n++; if (b > BIG) c.big = true; });
        this.wait(this.opts.learnMs, () => { const bad = {}; Object.keys(this.count).forEach((k) => { const c = this.count[k]; if (c.big || c.n > OFTEN * this.opts.learnMs / 1000) { bad[k] = true; this.left.push(this.names[k] || k); } });
            this.members = this.members.filter((m) => !bad[m.k]); this.close(); this.step = 'read'; this.seen = {}; this.read((k, n, h) => this.value(k, h)); this.wait(this.opts.settleMs, () => { this.ready = Date.now(); }); });
    }
    /** Readers of all the members, a few processes; each member's lines to take(key, bytes, hex). */
    read(take) {
        const by = {}; this.members.forEach((m) => { const g = m.head + (m.field ? ':f' : ''); (by[g] || (by[g] = [])).push(m.id); });
        const specs = Object.keys(by).map((g) => { const f = /:f$/.test(g); return { n: by[g].length, s: (f ? g.slice(0, -2) : g) + ':' + by[g].join(',') + (f ? ':f' : '') }; });
        const known = {}; this.members.forEach((m) => { known[m.k] = true; });
        let part = [], n = 0; const go = () => { if (part.length) this.reader(part, 'acc sweep', (l) => { const p = l.split(' '); if (p[0] !== 'ev' || p.length < 4 || !known[p[1] + ' ' + p[2]] || !/^([0-9a-f]{2})*$/i.test(p[3])) return; take(p[1] + ' ' + p[2], p[3].length / 2, p[3].toLowerCase()); }); part = []; n = 0; };
        specs.forEach((x) => { if (n && n + x.n > PER_PROC) go(); part.push(x.s); n += x.n; }); go();
    }
    value(k, h) {
        const now = Date.now(); let s = this.seen[k]; if (s && s.text) return;
        if (hasText(Buffer.from(h, 'hex'))) { this.seen[k] = { text: true }; if (this.texts.length < 200) this.texts.push(this.names[k] || k); return; }
        if (!s) s = this.seen[k] = { n: 0, total: 0, sets: [], list: [], last: null };
        s.n++; if (h.length > BIG * 2) h = h.slice(0, BIG * 2);
        for (let i = 0; i < h.length / 2; i++) { const set = s.sets[i] || (s.sets[i] = {}); if (Object.keys(set).length < BUSY) set[h.substr(i * 2, 2)] = 1; }
        const note = h.replace(/../g, (x, o) => (Object.keys(s.sets[o / 2]).length >= BUSY ? '..' : x)); if (note === s.last) return;
        s.last = note; s.total++; s.list.push(clock(now) + ' ' + note); if (s.list.length > CHANGES) s.list.shift();
    }
    /** The speed, the accelerator, the gap, the brakes: their last bytes, a line a second when one changed. */
    track(list) {
        const want = [['speed', /\.vehicle2$/i, 'statusCarSpeed2'], ['pedal', /acceleratorpedal$/i, 'AngleAcceleratorPedal'], ['gap', /gapvehicleahead$/i, 'GapVehicleDrivingAhead'], ['brake', /vehiclestabilizationmanagement$/i, 'StabilizationManagement']];
        this.tracks = {}; const specs = []; want.forEach(([t, re, name]) => { const i = list.find((x) => re.test(x.name) && x.major !== null), m = i && i.members.find((x) => x.name === name && x.id !== null && x.group !== null); if (!m) return;
            this.tracks[hex(i.sid) + ' ' + hex(m.id)] = t; specs.push([hex(i.sid), i.instances[0], i.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':')); });
        this.order = want.map((x) => x[0]).filter((t) => Object.keys(this.tracks).some((k) => this.tracks[k] === t));
        if (!specs.length) return;
        this.keep = this.open(specs, 'acc sweep, drive', (l) => { const p = l.split(' '), t = p[0] === 'ev' && p.length >= 4 && this.tracks[p[1] + ' ' + p[2]]; if (t && /^([0-9a-f]{2})+$/i.test(p[3])) this.last[t] = t === 'pedal' || t === 'brake' ? p[3].slice(4, 20) : p[3].slice(0, 16); });   // without their checksum and counter
        this.tick = setInterval(() => { const r = this.order.map((t) => this.last[t] || '-').join(' '); if (r === this.row) return; this.row = r; this.rows.push(clock(Date.now()) + ' ' + r); if (this.rows.length > ROWS) this.rows.shift(); }, 1000); if (this.tick.unref) this.tick.unref();
    }
    reader(specs, name, onLine) { const c = this.open(specs, name, onLine); if (c) this.readers.push(c); }
    wait(ms, f) { this.timer = setTimeout(() => { this.timer = null; if (this.on) f(); }, ms); if (this.timer.unref) this.timer.unref(); }
    close() { if (this.timer) { clearTimeout(this.timer); this.timer = null; } const r = this.readers; this.readers = []; r.forEach((c) => c.close()); }
    stop() { if (this.tick) clearInterval(this.tick); this.close(); if (this.keep) { this.keep.close(); this.keep = null; } this.reset(); }
    text() {
        if (!this.on) return ''; const out = ['', '### every offered service (a person\'s, a phone\'s, a place\'s left out by name)'];
        out.push(typeof this.step === 'number' ? 'still finding out what the car offers: part ' + (this.step + 1) + ' of ' + this.batches.length + ' (the changes are not read yet)' : this.step === 'learn' ? 'learning which values come too often (the changes are not read yet)' : this.step === 'nothing' ? 'nothing to read' : 'reading the changes since ' + (this.ready ? clock(this.ready) : '...'));
        out.push('services asked for: ' + this.total + ' · offered: ' + (this.offered ? Object.keys(this.offered).length : Object.keys(this.found || {}).length) + ' · values read: ' + this.members.length + (this.over ? ' (' + this.over + ' more without room)' : ''));
        const keys = Object.keys(this.seen).filter((k) => !this.seen[k].text), ch = keys.filter((k) => this.seen[k].total > 1).sort((a, b) => this.seen[a].total - this.seen[b].total), seldom = ch.filter((k) => this.seen[k].total <= SELDOM), nm = (k) => k + ' ' + this.names[k];
        out.push('changed ' + SELDOM + ' times or less (' + seldom.length + '), the fewest first:');
        seldom.slice(0, MOST_TEXT).forEach((k) => { out.push('- ' + nm(k) + ': ' + this.seen[k].n + ' received'); this.seen[k].list.forEach((c) => out.push('    ' + c)); });
        const row = (t, l) => { if (l.length) out.push(t + ' (' + l.length + '): ' + l.join(', ')); };
        row('changed seldom, no room', seldom.slice(MOST_TEXT).map(nm)); row('changed more often', ch.filter((k) => this.seen[k].total > SELDOM).map((k) => nm(k) + ' ' + this.seen[k].total + 'x'));
        row('came, never changed', keys.filter((k) => this.seen[k].total <= 1).map((k) => nm(k) + ' ' + String(this.seen[k].last).slice(0, 32)));
        row('left out, too often or too large', this.left); row('left out, holds text', this.texts);
        if (this.order && this.order.length) { out.push('### the drive, once a second when something changed (time UTC, ' + this.order.join(', ') + '; bytes)'); this.rows.forEach((r) => out.push(r)); }
        return out.join('\n') + '\n';
    }
}
module.exports = { AccSweep, NEVER, hasText, OFTEN, MOST, BATCH };
