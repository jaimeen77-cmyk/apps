'use strict';
// seats-helper 0.6.0: the seat occupancy check (the user, 2026-12-19: "a button to check the seat occupancy; once it is
// known, we work on it"). Seats 0.13.0-0.15.0 moved the seat to M1 when the driver door closed with the car off, but the
// door alone cannot tell getting in from getting out (an empty seat went forward). 0.4.0 subscribed only
// SeatInformation 0x1030 and it was "not offered" with the car off; 0.1.0's seat check left the belt and occupancy out
// on purpose. So this check looks wider, read only, while the app's button asks for it:
//  1. The car's SOME/IP catalog (/etc/oap/someip/someip-interfaces.json) and the apps' descriptions
//     (/var/opt/public/oap/oap_<n>/someipInterfaces) are searched for the seat occupancy, the occupant and the seat
//     belt: an interface named so (all its fields and events, up to BIG) or a member named so.
//  2. They are subscribed with seats-someip (this helper's own reader: it only subscribes, never calls a method or sets
//     a field) and each one's offered state, last bytes, count and changes are kept for the app, which writes them to
//     seats.log beside the door and the car's power, to match them with someone sitting down and getting out.
// SeatInformation 0x1030 seatOccupancyStatusForEachSeat is always among them, even without a catalog.
// Not IterioDev's hmictl: nothing of Comfort's is used.
const fs = require('fs'), path = require('path');
const CATALOG = '/etc/oap/someip/someip-interfaces.json', OAP = '/var/opt/public/oap';
const MAX_CATALOG = 64 * 1024 * 1024, MAX_APP_FILE = 2 * 1024 * 1024, VISIT_MAX = 300000;
// occupancy and belt words (English and German); the seat climate, massage and heating are not
const OCC = /occupan|Occupan|occupant|Occupant|belegung|Belegung|belt|Belt|gurt|Gurt|buckle|Buckle|presence|Presence|seated|Seated|passengerDetect|PassengerDetect|childSeat|ChildSeat|isofix|Isofix|ISOFIX/;
const NOT_OCC = /climate|Climate|heating|Heating|massage|Massage|ventilat|Ventilat|cooling|Cooling/;
const MAX_IFACES = 30, MAX_SPECS = 120, BIG = 20, HEX_MAX = 96, BUSY = 6, MAX_CHANGES = 400;
const KNOWN = { name: 'de.bmw.infrastructure.occupantmodel.SeatInformation', member: 'seatOccupancyStatusForEachSeat', sid: 0x1030, inst: 1, major: 1, group: 1, id: 0x8001, field: true };
const hex = (n) => '0x' + ('000' + n.toString(16)).slice(-4);
const isOcc = (s) => OCC.test(s) && !NOT_OCC.test(s);
function num(v) { if (typeof v === 'number' && isFinite(v)) return v; if (typeof v === 'string' && /^(0x[0-9a-f]+|\d+)$/i.test(v.trim())) return parseInt(v, /^0x/i.test(v.trim()) ? 16 : 10); return null; }
function major(v) { if (v && typeof v === 'object') return num(v.major !== undefined ? v.major : v.majorVersion); return num(v) !== null ? Math.floor(num(v)) : null; }
function idOf(n) { for (const k of ['id', 'eventId', 'notifierId', 'notificationId', 'eventID']) { const v = num(n[k]); if (v !== null) return v; } return null; }
function notifierOf(f) {
    if (!f || typeof f !== 'object') return null;
    for (const k of ['notifier', 'notification', 'event', 'notifierEvent']) if (f[k] && typeof f[k] === 'object') return f[k];
    return idOf(f) !== null ? f : null;
}
function groupOf(n) {
    for (const k of ['groups', 'eventGroups', 'eventgroups', 'eventGroupIds', 'eventGroup', 'eventgroup']) {
        const v = n[k]; const g = Array.isArray(v) ? num(v[0]) : num(v); if (g !== null) return g;
    }
    const id = idOf(n); return id !== null && id >= 0x8000 ? id - 0x8000 : null;
}
function readJson(p, max) { try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > max) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }
const nameOf = (o, k) => (typeof o.name === 'string' && o.name.indexOf('.') > 0 ? o.name : /\./.test(k) ? k : (typeof o.name === 'string' ? o.name : k));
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
function members(j) {
    const out = [];
    listOf(j.fields).forEach((x) => { const src = notifierOf(x[1]); out.push({ kind: 'field', name: x[0], id: src ? idOf(src) : null, group: src ? groupOf(src) : null }); });
    listOf(j.events).forEach((x) => out.push({ kind: 'event', name: x[0], id: idOf(x[1]), group: groupOf(x[1]) }));
    return out;
}
function instancesOf(j) { const i = j.instances; const k = i && typeof i === 'object' ? Object.keys(i).map(Number).filter((n) => n > 0 && n < 0xffff) : []; return k.length ? k.slice(0, 3) : [1]; }
/** the occupancy and belt interfaces: [{name, sid, major, instances, byName, members}] and how many were read */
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
        const m = members(x.j), byName = isOcc(x.name.split('.').pop()) || /occupantmodel/i.test(x.name);
        if (byName || m.some((y) => isOcc(y.name))) out.push({ name: x.name, sid, major: major(x.j.version), instances: instancesOf(x.j), byName, members: m });
    });
    return { list: out.sort((a, b) => (b.byName - a.byName) || (a.name < b.name ? -1 : 1)), catalog: !!cat, total: all.length };
}
class OccCheck {
    constructor(catalog, root) { this.catalog = catalog; this.root = root; this.reset(); }
    reset() { this.on = false; this.found = null; this.specs = []; this.avail = {}; this.vals = {}; this.changes = []; this.child = 'off'; this.error = null; }
    /** the specs for seats-someip: SeatInformation first, then each interface found (by name: all members, else the matching ones) */
    start() {
        this.reset(); this.on = true; this.found = find(this.catalog, this.root);
        const out = [];
        const add = (iface, member, sid, inst, maj, group, id, field) => {
            if (id === null || group === null || maj === null || out.length >= MAX_SPECS) return;
            if (out.some((o) => o.sid === hex(sid) && o.id === hex(id) && o.inst === inst)) return;
            out.push({ name: iface.split('.').pop() + '.' + member, sid: hex(sid), id: hex(id), inst, spec: [hex(sid), inst, maj, group, hex(id)].concat(field ? ['f'] : []).join(':') });
        };
        add(KNOWN.name, KNOWN.member, KNOWN.sid, KNOWN.inst, KNOWN.major, KNOWN.group, KNOWN.id, KNOWN.field);
        this.found.list.slice(0, MAX_IFACES).forEach((f) => f.instances.forEach((inst) => f.members
            .filter((m) => (f.byName && f.members.length <= BIG) || isOcc(m.name))
            .forEach((m) => add(f.name, m.name, f.sid, inst, f.major, m.group, m.id, m.kind === 'field'))));
        this.specs = out;
        return out.map((s) => s.spec);
    }
    /** one line of seats-someip */
    line(l, now) {
        const p = String(l).trim().split(' '); now = now || Date.now();
        if (p[0] === 'ok') this.child = 'registered';
        else if (p[0] === 'error') { this.child = 'error'; this.error = String(l).slice(0, 80); }
        else if (p[0] === 'av' && p.length >= 4) this.avail[p[1] + '/' + p[2]] = p[3] === '1';
        else if (p[0] === 'ev' && p.length >= 4) {
            const k = p[1] + ' ' + p[2], h = p[3].slice(0, HEX_MAX).toLowerCase();
            const v = this.vals[k] || (this.vals[k] = { n: 0, pos: [], hex: null, at: 0, first: h });
            v.n++;
            for (let i = 0; i < h.length / 2; i++) { const set = v.pos[i] || (v.pos[i] = {}); if (Object.keys(set).length < 32) set[h.substr(i * 2, 2)] = 1; }
            // a byte that changes all the time (a counter) shown as '..', so a real change stands out
            const masked = h.replace(/../g, (x, o) => (Object.keys(v.pos[o / 2] || {}).length >= BUSY ? '..' : x));
            if (masked === v.hex) return;
            v.hex = masked; v.at = now;
            if (this.changes.length < MAX_CHANGES) this.changes.push({ at: now, k, hex: masked });
        }
    }
    /** for the app: each member subscribed with its offered state and last bytes (those with values first) */
    status() {
        if (!this.on) return null;
        const items = this.specs.map((s) => {
            const v = this.vals[s.sid + ' ' + s.id], a = this.avail[s.sid + '/' + s.inst];
            return { name: s.name, sid: s.sid, id: s.id, offered: a === undefined ? null : a, hex: v ? v.hex : null, n: v ? v.n : 0, at: v ? v.at : 0 };
        });
        items.sort((a, b) => (b.n > 0) - (a.n > 0) || (b.offered === true) - (a.offered === true));
        return { on: true, child: this.child, error: this.error, catalog: this.found ? this.found.catalog : false, total: this.found ? this.found.total : 0,
            found: this.found ? this.found.list.length : 0, specs: this.specs.length, items: items.slice(0, 16) };
    }
    stop() { this.reset(); }
}
module.exports = { OccCheck, find, isOcc, KNOWN };
