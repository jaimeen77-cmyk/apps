'use strict';
// seats-helper 0.1.0: the seat check (the user: a new, small Seats app without Comfort; how does the car move a seat?).
// Run only while the Seats app asks for it. Read only: nothing is sent to the car, no method is called.
//  1. The car's whole SOME/IP catalog (/etc/oap/someip/someip-interfaces.json, root) and the apps' descriptions
//     (/var/opt/public/oap/oap_<n>/someipInterfaces) are searched for seats, doors and the ignition: an interface named
//     so, or one with a member named so. Each one found is listed with ALL its members, methods too (names, ids and the
//     names of their arguments): a method that moves a seat or recalls a memory would show here.
//  2. Their fields and events are subscribed (seats-someip) and every change is kept in order (seconds from the first,
//     member, bytes; a byte that changes all the time as '..'), to match the door, the ignition, the seat switch and
//     the M1 button to their values.
// seats.txt holds it (the running check's, else the last one's).
const fs = require('fs'), path = require('path');
const CATALOG = '/etc/oap/someip/someip-interfaces.json', OAP = '/var/opt/public/oap';
const MAX_CATALOG = 64 * 1024 * 1024, MAX_APP_FILE = 2 * 1024 * 1024, VISIT_MAX = 300000;
// seat words (English and German): seat, Sitz, memory, easy entry / exit / access, Einstieg / Ausstieg, steering column
const SEAT = /seat|Seat|sitz|Sitz|memory|Memory|easy.?(entry|exit|access)|Easy.?(Entry|Exit|Access)|einstieg|Einstieg|ausstieg|Ausstieg|lenksaeule|Lenksaeule|steeringcolumn|SteeringColumn/;
// not the seat belt and occupancy, the seat climate and massage, nor the system's memory (not the seat's place)
const NOT_SEAT = /belt|Belt|occupan|Occupan|climate|Climate|heating|Heating|cooling|Cooling|massage|Massage|ventilat|Ventilat|memoryusage|MemoryUsage|freememory|FreeMemory|memoryStatus/;
const DOOR = /door|Door|tuer|Tuer|tür|Tür|centrallocking|CentralLocking/;
// the ignition and the car's power state: terminal / Klemme (Kl15, Kl30), ignition, the engine running, the power mode
const POWER = /ignition|Ignition|terminal|Terminal|klemme|Klemme|kl15|KL15|Kl15|clamp|Clamp|powermode|PowerMode|powerState|PowerState|vehicleState|VehicleState|engineRun|EngineRun|motorlauf|Motorlauf|driveReady|DriveReady|readyToDrive|ReadyToDrive/;
const MAX_IFACES = 40, MAX_SPECS = 140, MAX_CHANGES = 900, BUSY = 6, HEX_MAX = 96, METHOD_ARGS = 6, BIG = 20;
const hex = (n) => '0x' + ('000' + n.toString(16)).slice(-4);
const kindOf = (s) => (SEAT.test(s) && !NOT_SEAT.test(s) ? 'seat' : DOOR.test(s) ? 'door' : POWER.test(s) ? 'power' : null);
function num(v) { if (typeof v === 'number' && isFinite(v)) return v; if (typeof v === 'string' && /^(0x[0-9a-f]+|\d+)$/i.test(v.trim())) return parseInt(v, /^0x/i.test(v.trim()) ? 16 : 10); return null; }
function major(v) { if (v && typeof v === 'object') return num(v.major !== undefined ? v.major : v.majorVersion); return num(v) !== null ? Math.floor(num(v)) : null; }
function idOf(n) { for (const k of ['id', 'eventId', 'notifierId', 'notificationId', 'eventID']) { const v = num(n[k]); if (v !== null) return v; } return null; }
// a field's notifier: its own part when it has one (spellings vary), else the field itself when it carries the id
function notifierOf(f) {
    if (!f || typeof f !== 'object') return null;
    for (const k of ['notifier', 'notification', 'event', 'notifierEvent']) if (f[k] && typeof f[k] === 'object') return f[k];
    return idOf(f) !== null ? f : null;
}
// the event group: given in the description (a few spellings), else the id's low part (0x8002 in group 2)
function groupOf(n) {
    for (const k of ['groups', 'eventGroups', 'eventgroups', 'eventGroupIds', 'eventGroup', 'eventgroup']) {
        const v = n[k]; const g = Array.isArray(v) ? num(v[0]) : num(v); if (g !== null) return g;
    }
    const id = idOf(n); return id !== null && id >= 0x8000 ? id - 0x8000 : null;
}
function readJson(p, max) { try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > max) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }
const nameOf = (o, k) => (typeof o.name === 'string' && o.name.indexOf('.') > 0 ? o.name : /\./.test(k) ? k : (typeof o.name === 'string' ? o.name : k));
/** Every interface description inside a JSON tree: an object with a serviceId and fields, events or methods. */
function walk(j, out, key) {
    let visits = 0; const stack = [[j, key || '']];
    while (stack.length && visits++ < VISIT_MAX) {
        const pair = stack.pop(), o = pair[0], k = pair[1]; if (!o || typeof o !== 'object') continue;
        if (!Array.isArray(o) && num(o.serviceId) !== null && (o.fields || o.events || o.methods)) { out.push({ name: nameOf(o, k), j: o }); continue; }
        if (Array.isArray(o)) o.forEach((v) => stack.push([v, k])); else Object.keys(o).forEach((n) => stack.push([o[n], n]));
    }
    return out;
}
const listOf = (part) => (!part || typeof part !== 'object' ? [] : Array.isArray(part) ? part.map((v) => [v && v.name, v]) : Object.keys(part).map((n) => [n, part[n]]))
    .filter((x) => typeof x[0] === 'string' && x[1] && typeof x[1] === 'object');
/** [{kind, name, id, group}] of an interface's fields (their notifier) and events. */
function members(j) {
    const out = [];
    listOf(j.fields).forEach((x) => { const src = notifierOf(x[1]); out.push({ kind: 'field', name: x[0], id: src ? idOf(src) : null, group: src ? groupOf(src) : null }); });
    listOf(j.events).forEach((x) => out.push({ kind: 'event', name: x[0], id: idOf(x[1]), group: groupOf(x[1]) }));
    return out;
}
/** the names of a method's arguments (in / inputs / arguments / parameters), at most METHOD_ARGS */
function argsOf(v) {
    const a = v && (v.in || v.inputs || v.inArgs || v.arguments || v.parameters || v.args);
    const list = Array.isArray(a) ? a.map((x) => (x && typeof x === 'object' ? x.name : typeof x === 'string' ? x : null)) : a && typeof a === 'object' ? Object.keys(a) : [];
    const names = list.filter((n) => typeof n === 'string').map((n) => n.slice(0, 40));
    return names.length > METHOD_ARGS ? names.slice(0, METHOD_ARGS).concat(['…']) : names;
}
/** [{name, id, args}] of an interface's methods */
function methodsOf(j) {
    const part = j && j.methods; if (!part || typeof part !== 'object') return [];
    const list = Array.isArray(part) ? part.map((v) => [v && v.name, v]) : Object.keys(part).map((n) => [n, part[n]]);
    return list.filter((x) => typeof x[0] === 'string').map((x) => {
        const v = x[1], ids = v && typeof v === 'object' ? [v.id, v.methodId, v.methodID].map(num).filter((n) => n !== null) : [];
        return { name: x[0], id: ids.length ? ids[0] : null, args: argsOf(v) };
    });
}
function instancesOf(j) { const i = j.instances; const k = i && typeof i === 'object' ? Object.keys(i).map(Number).filter((n) => n > 0 && n < 0xffff) : []; return k.length ? k.slice(0, 3) : [1]; }
/** The seat, door and power interfaces: [{name, sid, major, instances, kind, byName, members, methods}], seats first */
function find(catalog, root) {
    const all = [], seen = {};
    const cat = readJson(catalog || CATALOG, MAX_CATALOG); if (cat) walk(cat, all, '');
    root = root || OAP;
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => /^oap_\d+$/.test(n)).sort(); } catch (e) {}
    apps.forEach((a) => { const d = path.join(root, a, 'someipInterfaces'); let fl = []; try { fl = fs.readdirSync(d).filter((n) => /\.json$/.test(n)); } catch (e) {}
        fl.forEach((f) => { const j = readJson(path.join(d, f), MAX_APP_FILE); if (j) walk(j, all, f.replace(/\.json$/, '').replace(/_/g, '.')); }); });
    const out = [];
    all.forEach((x) => {
        const sid = num(x.j.serviceId), key = x.name + '|' + sid; if (sid === null || seen[key]) return; seen[key] = true;
        const m = members(x.j), meth = methodsOf(x.j), byName = kindOf(x.name.split('.').pop());
        const kinds = m.concat(meth).map((y) => kindOf(y.name)).filter(Boolean);
        const kind = byName || (kinds.indexOf('seat') >= 0 ? 'seat' : kinds.indexOf('door') >= 0 ? 'door' : kinds.indexOf('power') >= 0 ? 'power' : null);
        if (kind) out.push({ name: x.name, sid, major: major(x.j.version), instances: instancesOf(x.j), kind, byName: !!byName, members: m, methods: meth });
    });
    const rank = { seat: 0, door: 1, power: 2 };
    return { list: out.sort((a, b) => rank[a.kind] - rank[b.kind] || (a.name < b.name ? -1 : 1)), catalog: !!cat, total: all.length };
}
class SeatCheck {
    constructor(catalog, root) { this.catalog = catalog; this.root = root; this.last = null; this.reset(); }
    reset() { this.on = false; this.found = null; this.specs = []; this.subscribed = []; this.avail = {}; this.n = {}; this.bytes = {}; this.changes = []; this.t0 = null; this.lines = []; this.child = 'off'; }
    /** The specs for seats-someip: the seat interfaces' members first, then the doors', then the power ones; an
     *  interface found by a member, or one over BIG members: its matching members only. */
    start() {
        this.reset(); this.found = find(this.catalog, this.root); this.on = true;
        const out = [], picked = this.found.list.filter((f) => f.major !== null && f.members.length).slice(0, MAX_IFACES);
        this.subscribed = picked.map((f) => f.name);
        const add = (f, m, inst) => { if (m.id === null || m.group === null || out.length >= MAX_SPECS) return;
            if (out.some((o) => o.sid === hex(f.sid) && o.id === hex(m.id) && o.inst === inst)) return;
            out.push({ iface: f.name, member: m.name, inst, sid: hex(f.sid), id: hex(m.id), spec: [hex(f.sid), inst, f.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':') }); };
        ['seat', 'door', 'power'].forEach((k) => picked.filter((f) => f.kind === k).forEach((f) => f.instances.forEach((inst) =>
            f.members.filter((m) => (f.byName && f.members.length <= BIG) || kindOf(m.name)).forEach((m) => add(f, m, inst)))));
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
    /** for the app's screen: how far it is */
    status() { return { on: this.on, child: this.child, found: this.found ? this.found.list.length : 0, methods: this.found ? this.found.list.reduce((a, f) => a + f.methods.length, 0) : 0, specs: this.specs.length, values: Object.keys(this.n).length, changes: this.changes.length }; }
    stop() { if (this.on) this.last = this.text(); this.reset(); }
    text(now) {
        const f = this.found; if (!f) return this.last;
        const out = ['# Seats helper · seat check (read only: nothing sent, no method called) · ' + new Date(now || Date.now()).toISOString(),
            '# Do, 5 s apart: driver door open, close, ignition on, the seat switch forward / back a little, the M1 button, ignition off.', '',
            '## seat, door and power interfaces (' + (f.catalog ? 'catalog read' : 'NO catalog') + ', ' + f.total + ' interfaces, ' + f.list.length + ' matching)'];
        f.list.forEach((x) => {
            const offered = x.instances.reduce((o, n) => { const v = this.avail[hex(x.sid) + '/' + n]; if (v !== undefined) o[n] = v; return o; }, {});
            out.push((this.subscribed.indexOf(x.name) >= 0 ? '' : '(not subscribed) ') + '[' + x.kind + '] ' + x.name + '  ' + hex(x.sid) + '  v' + x.major + '  instances ' + x.instances.join(',') + '  offered ' + JSON.stringify(offered));
            if (x.members.length) out.push('  ' + x.members.map((m) => m.kind[0] + ':' + m.name + (m.id !== null ? ' ' + hex(m.id) + '/' + m.group : ' ?')).join(', '));
            if (x.methods.length) out.push('  methods: ' + x.methods.map((m) => m.name + (m.id !== null ? ' ' + hex(m.id) : ' ?') + (m.args.length ? '(' + m.args.join(', ') + ')' : '')).join(', '));
        });
        out.push('', '## changes in order (seconds from the first, member, bytes; ".." = a byte that changes all the time)');
        if (this.changes.length) this.changes.forEach((c) => out.push(c)); else out.push('none yet');
        out.push('', '## each value: count, first and last bytes');
        Object.keys(this.n).sort().forEach((k) => { const sp = this.specs.find((x) => x.sid + ' ' + x.id === k), b = this.bytes[k];
            out.push(k + (sp ? ' ' + sp.iface.split('.').pop() + '.' + sp.member : '') + ': ' + this.n[k] + ' first ' + b.first + ' last ' + b.last); });
        if (!Object.keys(this.n).length) out.push('none yet');
        out.push('', '## seats-someip lines'); this.lines.forEach((l) => out.push(l));
        return out.join('\n') + '\n';
    }
}
module.exports = { SeatCheck, find, walk, members, methodsOf, kindOf };
