'use strict';
// redline-lead 0.14.13 (the user: a new, small Seats app without Comfort; how does the car move a seat?): the seat check,
// a value check run only while the app's QR log page asks for it ({seats: true}, every second; 5 s without it ends it).
// Read only: nothing is sent to the car, no method is called.
//  1. The car's whole catalog (/etc/oap/someip/someip-interfaces.json, root) and the apps' descriptions are searched for
//     seats, doors and the ignition: an interface named so, or one with a member named so. Each one found is listed
//     with ALL its members, methods too (their names, ids and the names of their arguments): a method that moves a
//     seat or recalls a memory would show here. The apps' own descriptions (services.txt) had seat status fields only.
//  2. Their fields and events are subscribed (as the explore does) and every change is kept in order (seconds from
//     the first, member, bytes, the bytes that change all the time as '..'), to match the door, the ignition, the seat
//     switch and the M1 button to their values.
// seats.txt on the QR page holds it (the running check's, else the last one's).
const P = require('./probe'), X = require('./explore'), fs = require('fs'), path = require('path');
const CATALOG = process.env.REDLINE_CATALOG || '/etc/oap/someip/someip-interfaces.json', MAX_CATALOG = 64 * 1024 * 1024, MAX_APP_FILE = 2 * 1024 * 1024;
// seat words (English and German): seat, Sitz, memory, easy entry / exit, Einstieg / Ausstieg, steering column
const SEAT = /seat|Seat|sitz|Sitz|memory|Memory|easy.?(entry|exit|access)|Easy.?(Entry|Exit|Access)|einstieg|Einstieg|ausstieg|Ausstieg|lenksaeule|Lenksaeule|steeringcolumn|SteeringColumn/;
// not the seat belt reminder and occupancy, the seat climate and massage, nor the system's memory (they are not the seat's place)
const NOT_SEAT = /belt|Belt|occupan|Occupan|climate|Climate|heating|Heating|cooling|Cooling|massage|Massage|ventilat|Ventilat|memoryusage|MemoryUsage|freememory|FreeMemory|memoryStatus/;
const DOOR = /door|Door|tuer|Tuer|tür|Tür|frontlid|FrontLid|centrallocking|CentralLocking/;
// the ignition and the car's power state: terminal / Klemme (Kl15, Kl30), ignition, the engine running, the power mode
const POWER = /ignition|Ignition|terminal|Terminal|klemme|Klemme|kl15|KL15|Kl15|clamp|Clamp|powermode|PowerMode|powerState|PowerState|vehicleState|VehicleState|engineRun|EngineRun|motorlauf|Motorlauf|driveReady|DriveReady|readyToDrive|ReadyToDrive/;
const MAX_IFACES = 40, MAX_SPECS = 140, MAX_CHANGES = 900, BUSY = 6, HEX_MAX = 96, METHOD_ARGS = 6;
const hex = (n) => '0x' + n.toString(16).padStart(4, '0');
const kindOf = (s) => (SEAT.test(s) && !NOT_SEAT.test(s) ? 'seat' : DOOR.test(s) ? 'door' : POWER.test(s) ? 'power' : null);
function readJson(p, max) { try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > max) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }
/** the names of a method's arguments (in / inputs / arguments / parameters), at most METHOD_ARGS */
function argsOf(v) {
    const a = v && (v.in || v.inputs || v.inArgs || v.arguments || v.parameters || v.args);
    const list = Array.isArray(a) ? a.map((x) => (x && typeof x === 'object' ? x.name : typeof x === 'string' ? x : null)) : a && typeof a === 'object' ? Object.keys(a) : [];
    const names = list.filter((n) => typeof n === 'string').map((n) => n.slice(0, 40));
    return names.length > METHOD_ARGS ? names.slice(0, METHOD_ARGS).concat(['…']) : names;
}
/** [{name, id, args}] of an interface's methods (an object by name or a list of {name}) */
function methodsOf(j) {
    const part = j && j.methods; if (!part || typeof part !== 'object') return [];
    const list = Array.isArray(part) ? part.map((v) => [v && v.name, v]) : Object.keys(part).map((n) => [n, part[n]]);
    return list.filter(([n]) => typeof n === 'string').map(([n, v]) => {
        const id = v && typeof v === 'object' ? [v.id, v.methodId, v.methodID].map(P.num).find((x) => x !== null) : null;
        return { name: n, id: id === undefined ? null : id, args: argsOf(v) };
    });
}
function instancesOf(j) { const i = j.instances; const k = i && typeof i === 'object' ? Object.keys(i).map(Number).filter((n) => n > 0 && n < 0xffff) : []; return k.length ? k.slice(0, 3) : [1]; }
/** The seat, door and power interfaces of the catalog and the apps' descriptions: [{name, sid, major, instances, kind, members, methods}] */
function find(catalog, root) {
    const all = [], seen = {};
    const cat = readJson(catalog || CATALOG, MAX_CATALOG); if (cat) X.walk(cat, all, '');
    root = root || '/var/opt/public/oap';
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => /^oap_\d+$/.test(n)).sort(); } catch (e) {}
    apps.forEach((a) => { const d = path.join(root, a, 'someipInterfaces'); let fl = []; try { fl = fs.readdirSync(d).filter((n) => /\.json$/.test(n)); } catch (e) {}
        fl.forEach((f) => { const j = readJson(path.join(d, f), MAX_APP_FILE); if (j) { const k = f.replace(/\.json$/, '').replace(/_/g, '.'); X.walk(j, all, k); walkMethodsOnly(j, all, k); } }); });
    // (walk keeps an interface with fields or events; one with methods only is looked for here too)
    if (cat) walkMethodsOnly(cat, all);
    const out = [];
    all.forEach(({ name, j }) => {
        const sid = P.num(j.serviceId), key = name + '|' + sid; if (sid === null || seen[key]) return; seen[key] = true;
        const m = X.members(j), meth = methodsOf(j), short = name.split('.').pop();
        const byName = kindOf(short), byMember = m.concat(meth).map((x) => kindOf(x.name)).filter(Boolean);
        const kind = byName || (byMember.includes('seat') ? 'seat' : byMember.includes('door') ? 'door' : byMember.includes('power') ? 'power' : null);
        if (!kind) return;
        out.push({ name, sid, major: P.major(j.version), instances: instancesOf(j), kind, byName: !!byName, members: m, methods: meth });
    });
    const rank = { seat: 0, door: 1, power: 2 };
    return { list: out.sort((a, b) => rank[a.kind] - rank[b.kind] || (a.name < b.name ? -1 : 1)), catalog: !!cat, total: all.length };
}
function walkMethodsOnly(j, out, key) {
    let visits = 0; const stack = [[j, key || '']];
    while (stack.length && visits++ < 300000) {
        const [o, k] = stack.pop(); if (!o || typeof o !== 'object') continue;
        if (!Array.isArray(o) && P.num(o.serviceId) !== null) {
            if (!o.fields && !o.events && o.methods) out.push({ name: typeof o.name === 'string' && o.name.indexOf('.') > 0 ? o.name : /\./.test(k) ? k : (typeof o.name === 'string' ? o.name : k), j: o });
            continue;
        }
        if (Array.isArray(o)) o.forEach((v) => stack.push([v, k])); else Object.keys(o).forEach((n) => stack.push([o[n], n]));
    }
}
class SeatCheck {
    constructor(catalog, root) { this.catalog = catalog; this.root = root; this.reset(); this.last = null; }
    reset() { this.on = false; this.found = null; this.specs = []; this.subscribed = []; this.avail = {}; this.n = {}; this.bytes = {}; this.changes = []; this.t0 = null; this.lines = []; this.child = 'off'; this.startedAt = null; }
    /** The specs for redline-someip: the members of the seat interfaces first, then the doors', then the power ones; a large
     * interface (over 20 members) found only by a member: its matching members only. */
    start(now) {
        this.found = find(this.catalog, this.root); this.on = true; this.startedAt = now || Date.now();
        const out = [], picked = this.found.list.filter((f) => f.major !== null && f.members.length).slice(0, MAX_IFACES);
        this.subscribed = picked.map((f) => f.name);
        const add = (f, m, inst) => { if (m.id === null || m.group === null || out.length >= MAX_SPECS) return;
            if (out.some((o) => o.sid === hex(f.sid) && o.id === hex(m.id) && o.inst === inst)) return;
            out.push({ iface: f.name, member: m.name, inst, sid: hex(f.sid), id: hex(m.id), spec: [hex(f.sid), inst, f.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':') }); };
        ['seat', 'door', 'power'].forEach((k) => picked.filter((f) => f.kind === k).forEach((f) => f.instances.forEach((inst) =>
            f.members.filter((m) => (f.byName && f.members.length <= 20) || kindOf(m.name)).forEach((m) => add(f, m, inst)))));
        this.specs = out; return out.map((s) => s.spec);
    }
    line(l, now) {
        const p = l.split(' '); now = now || Date.now();
        if (p[0] !== 'ev') { if (this.lines.length < 40) this.lines.push(new Date(now).toISOString().slice(11, 19) + ' ' + l.slice(0, 120)); }
        if (p[0] === 'ok') this.child = 'registered'; else if (p[0] === 'error') this.child = 'error';
        else if (p[0] === 'av' && p.length >= 4) this.avail[p[1] + '/' + p[2]] = p[3] === '1';
        else if (p[0] === 'ev' && p.length >= 4) {
            const k = p[1] + ' ' + p[2], h = p[3].slice(0, HEX_MAX).toLowerCase(), sp = this.specs.find((x) => x.sid + ' ' + x.id === k);
            this.n[k] = (this.n[k] || 0) + 1;
            const b = this.bytes[k] || (this.bytes[k] = { pos: [], last: null, first: h });
            for (let i = 0; i < h.length / 2; i++) { const set = b.pos[i] || (b.pos[i] = {}); if (Object.keys(set).length < 32) set[h.substr(i * 2, 2)] = 1; }
            const masked = h.replace(/../g, (x, o) => (Object.keys(b.pos[o / 2] || {}).length >= BUSY ? '..' : x));
            if (masked === b.last) return; b.last = masked;
            if (this.changes.length >= MAX_CHANGES) return;
            if (this.t0 === null) this.t0 = now;
            this.changes.push('+' + ((now - this.t0) / 1000).toFixed(2) + 's ' + (sp ? sp.iface.split('.').pop() + '.' + sp.member : k) + ' ' + masked);
        }
    }
    /** for the app's QR page: how far it is */
    status() { return { child: this.child, found: this.found ? this.found.list.length : 0, specs: this.specs.length, values: Object.keys(this.n).length, changes: this.changes.length }; }
    stop() { if (this.on) this.last = this.text(); this.reset(); }
    text(now) {
        const f = this.found; if (!f) return this.last || '# seat check off (QR page: Seat check)\n';
        const out = ['# Cluster Redline helper · seat check (0.14.13, read only: nothing sent, no method called) · ' + new Date(now || Date.now()).toISOString(),
            '# Do, 5 s apart: driver door open, close, ignition on, the seat switch forward / back a little, the M1 button, ignition off.', '',
            '## seat, door and power interfaces (' + (f.catalog ? 'catalog read' : 'NO catalog') + ', ' + f.total + ' interfaces, ' + f.list.length + ' matching)'];
        f.list.forEach((x) => {
            const offered = x.instances.reduce((o, n) => { const v = this.avail[hex(x.sid) + '/' + n]; if (v !== undefined) o[n] = v; return o; }, {});
            out.push((this.subscribed.includes(x.name) ? '' : '(not subscribed) ') + '[' + x.kind + '] ' + x.name + '  ' + hex(x.sid) + '  v' + x.major + '  instances ' + x.instances.join(',') + '  offered ' + JSON.stringify(offered));
            if (x.members.length) out.push('  ' + x.members.map((m) => m.kind[0] + ':' + m.name + (m.id !== null ? ' ' + hex(m.id) + '/' + m.group : ' ?')).join(', '));
            if (x.methods.length) out.push('  methods: ' + x.methods.map((m) => m.name + (m.id !== null ? ' ' + hex(m.id) : ' ?') + (m.args.length ? '(' + m.args.join(', ') + ')' : '')).join(', '));
        });
        out.push('', '## changes in order (seconds from the first, member, bytes; ".." = a byte that changes all the time)');
        if (this.changes.length) this.changes.forEach((c) => out.push(c)); else out.push('none yet');
        out.push('', '## each value: count, first and last bytes');
        Object.keys(this.n).sort().forEach((k) => { const sp = this.specs.find((x) => x.sid + ' ' + x.id === k), b = this.bytes[k];
            out.push(k + (sp ? ' ' + sp.iface.split('.').pop() + '.' + sp.member : '') + ': ' + this.n[k] + ' first ' + b.first + ' last ' + b.last); });
        if (!Object.keys(this.n).length) out.push('none yet');
        out.push('', '## redline-someip (seat check) lines'); this.lines.forEach((l) => out.push(l));
        return out.join('\n') + '\n';
    }
}
module.exports = { SeatCheck, find, methodsOf, kindOf, SEAT, DOOR, POWER };
