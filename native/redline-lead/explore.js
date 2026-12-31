'use strict';
// redline-lead 0.11.3: where the side distances come from (the user: the car's own PDC shows side alarms, but
// PDCFunctions, where the app catalog puts them, is not offered). While the probe runs, the car's whole interface
// catalog (/etc/oap/someip/someip-interfaces.json, the one the head unit makes its apps' descriptions from) and the apps'
// descriptions are searched for parking ones: a name or a member with park / PDC / flank / obstacle / ultrasonic / sonar /
// surround / XView / side protection in it. Their events and fields are subscribed (instances as described, read only:
// nothing is sent to the car) and every value that comes is kept for probe.txt: how many, the last bytes and the
// different ones seen. To find the side values from a drive past a pillar.
const fs = require('fs'), path = require('path');
const P = require('./probe');
const CATALOG = process.env.REDLINE_CATALOG || '/etc/oap/someip/someip-interfaces.json', MAX_CATALOG = 64 * 1024 * 1024, MAX_APP_FILE = 2 * 1024 * 1024;
// 0.11.5: "uss" dropped (it took USSO, the login, and StatusSpeechControl in the user's catalog)
const NAME = /park|pdc|flank|obstacle|ultrason|sonar|surround|xview|sideview|sideprot|collision/i;
const MEMBER = /flank|obstacle|sideprot|side.?dist|lateral.?dist|ultrason|sonar|gapbarrier|distancesideprotection|objectdataside|pdcdistance/i;
// 0.11.5 (the user's probe.txt: FASuS's statusDistanceSideProtectionLeft / Right came after the first 16, not subscribed):
// the members most likely the sides first, then the rest of their interfaces, then the other interfaces; only the matching
// members of a large interface (more than 20)
const SIDE = /sideprotection|flank|objectdataside|side.?dist|pdcdistance|parkingobjects/i, BIG = 20;
// 0.11.7 (another user's G60 5 Series: de.bmw.body.Light offered to the app, but StatusFunctionsIndicators / 2 never
// came): the turn signal looked for as well, the light module (by name) and any member named as a turn signal; those
// are subscribed first, then the side ones, then the rest
const TURN = /indicator|blink|turn.?signal|directionindic|hazard|warnblink|richtungsblink/i, TURN_NAME = /\.body\.light$|\.light\.|turnsignal|indicator/i;
// 0.11.9 (another user's ID6.5 5 Series with an ID7 head unit: Weather 0xd028 not offered): the front camera's other
// weather service (BlockageAndWeatherFrontCameraMain 0xd103) and anything named weather / blockage looked for too, right
// after the turn signals; and the turn signal members' changes kept in order (time, member, bytes), so the stalk's bits
// can be matched to Indicators' direction byte (left, right, hazards).
const WEATHER = /weather|blockage/i, CHANGES_MAX = 240;
// 0.13.1 (the user: is the car braking while ACC drives? the rear brake lamps): the light module's exterior lamps
// (LampExterior / 2, already subscribed with the light module) and the stability control's StabilizationManagement
// (statusBrakingDriver) looked for too, right after the turn signals; their changes kept in order like the turn signal's,
// with the bytes that change all the time (counters, checksums: BUSY different values or more) shown as '..', so a press
// on the brake pedal stands out. Read only.
const BRAKE = /lampexterior|brak|brems|stoplamp|stoplight|stabilizationmanagement/i, BRAKE_NAME = /stabilizationmanagement|\.brake/i, BRAKE_MAX = 400, BUSY = 6;
// 0.13.14 (the user: rain on the windscreen, the camera's weather recognition still "clear"): the wipers and any rain
// sensor looked for too (the wiper module by name, members named wiper / rain), right after the turn signals; their
// changes kept in order as the brake's (busy bytes masked), to match wiper off / auto / fast to their bytes. Case
// matters: "Rain" or a word starting with "rain", never powertrain, training or drain.
const WIPER = /wiper|Wiper|wisch|Wisch|(^|[^A-Za-z])rain|Rain|Niederschlag|niederschlag|Precip|precip/, WIPER_NAME = /\.wiper$|\.wiper\.|wiper|rainsensor/i, WIPER_MAX = 400;
// 0.14.15 (app 1.6.13, the user: the steering wheel's yellow / red light, can the HUD show it?): a value check of its own
// ('steer', while the app's probe log is on): only the driving assistant's interfaces (HMIControlAD, the assisted driving
// view, FASuS's assistant displays, the driver model, the traffic sign display control's XCC with driverTakeOverRequest,
// anything named hands-on / take-over / steering wheel LED); every change kept in order, busy bytes masked, to match the
// yellow and red light to their bytes. Nothing else of the explore is subscribed then.
const STEER_NAME = /hmicontrolad|assisteddriving|\.fasus\.fasus$|drivermodel|trafficsigndisplaycontrol|lateralguid|lateralcontrol|handson|handsoff|takeover|steeringwheelled|drivingassist|driverassist|lenk/i;
const STEER = /hands|takeover|uebernahme|ledsteering|steeringwheelled|lateralguid|longitudinalguid|attention|dispxcc|drivingassist|driverassist|assisteddriving|trajectory|^statusfas$|lenk|steer.?warn|warn.?steer/i, STEER_MAX = 600;
// 0.14.16 (app 1.6.17, the user: the HUD colour by night?): a value check, with the steering wheel one: the low beam
// (Light.LowBeam, on a G30 0100014200ff0f, its bytes not known), the exterior light switch, the light sensor's brightness
// (StatusBrightnessEnvironment / statusBrightnessPrefield) and the map's day / night (dayNightMode); only those members,
// subscribed first, each change kept in order (busy bytes masked), to find which one says it is dark.
const NIGHT = /^lowbeam$|operationlightexterior|brightnessenvironment|brightnessprefield|daynightmode/i, NIGHT_MAX = 300;
// 0.14.26 (app 1.6.40, the user: a seat belt alert on the HUD): a value check with the two above: every seat belt and seat
// occupancy member (CDS2.statusBeltContacts2, BeltContactSeatOccupancy's StatusBeltContactSeatOccupying and
// StatusActivationSeatbeltReminder, ...), subscribed first, each change kept in order (busy bytes masked), to find which
// bytes say the driver's and the passenger's belt is fastened and whether someone sits there.
const BELT = /belt|seatoccup/i, BELT_MAX = 300;
const MAX_IFACES = 32, MAX_SPECS = 160, HEX_MAX = 128, KEEP = 8, VISIT_MAX = 300000;
const hex = (n) => '0x' + n.toString(16).padStart(4, '0');
function readJson(p, max) { try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > max) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; } }
/** Every interface description inside a JSON tree: an object with a serviceId and fields or events; its name from "name" or its key. */
function walk(j, out, key) {
    let visits = 0; const stack = [[j, key || '']];
    while (stack.length && visits++ < VISIT_MAX) {
        const [o, k] = stack.pop(); if (!o || typeof o !== 'object') continue;
        if (!Array.isArray(o) && P.num(o.serviceId) !== null && (o.fields || o.events)) {
            const name = typeof o.name === 'string' && o.name.indexOf('.') > 0 ? o.name : /\./.test(k) ? k : (typeof o.name === 'string' ? o.name : k);
            out.push({ name, j: o }); continue;
        }
        if (Array.isArray(o)) o.forEach((v) => stack.push([v, k])); else Object.keys(o).forEach((n) => stack.push([o[n], n]));
    }
    return out;
}
/** [{kind, name, id, group}] of an interface's fields (their notifier) and events. */
function members(j) {
    const out = [], each = (part, kind) => {
        if (!part || typeof part !== 'object') return;
        const list = Array.isArray(part) ? part.map((v) => [v && v.name, v]) : Object.keys(part).map((n) => [n, part[n]]);
        list.forEach(([n, v]) => { if (typeof n !== 'string' || !v || typeof v !== 'object') return;
            const src = kind === 'field' ? P.notifierOf(v) : v, id = src ? P.idOf(src) : null, g = src ? P.groupOf(src) : null;
            out.push({ kind, name: n, id, group: g }); });
    };
    each(j.fields, 'field'); each(j.events, 'event');
    return out;
}
function instancesOf(j) { const i = j.instances; const k = i && typeof i === 'object' ? Object.keys(i).map(Number).filter((n) => n > 0 && n < 0xffff) : []; return k.length ? k.slice(0, 3) : [1]; }
/** The parking interfaces: from the catalog and the apps' descriptions, by name and service id, those matching. */
function find(catalog, root, mode) {
    const all = [], seen = {};
    const cat = readJson(catalog || CATALOG, MAX_CATALOG); if (cat) walk(cat, all, '');
    root = root || '/var/opt/public/oap';
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => /^oap_\d+$/.test(n)).sort(); } catch (e) {}
    apps.forEach((a) => { const d = path.join(root, a, 'someipInterfaces'); let fl = []; try { fl = fs.readdirSync(d).filter((n) => /\.json$/.test(n)); } catch (e) {}
        fl.forEach((f) => { const j = readJson(path.join(d, f), MAX_APP_FILE); if (j) walk(j, all, f.replace(/\.json$/, '').replace(/_/g, '.')); }); });
    const out = [];
    all.forEach(({ name, j }) => {
        const sid = P.num(j.serviceId), key = name + '|' + sid; if (seen[key]) return; seen[key] = true;
        const m = members(j); if (typeof mode === 'function') { if (!mode(name, m)) return; } else if (mode === 'steer') { if (!STEER_NAME.test(name) && !m.some((x) => STEER.test(x.name) || NIGHT.test(x.name) || BELT.test(x.name))) return; } else if (!NAME.test(name) && !TURN_NAME.test(name) && !WEATHER.test(name) && !BRAKE_NAME.test(name) && !WIPER_NAME.test(name) && !m.some((x) => MEMBER.test(x.name) || TURN.test(x.name) || WIPER.test(x.name))) return;
        out.push({ name, sid, major: P.major(j.version), instances: instancesOf(j), members: m });
    });
    return { list: out.sort((a, b) => (a.name < b.name ? -1 : 1)), catalog: !!cat, total: all.length };
}
class Explore {
    constructor(catalog, root) { this.catalog = catalog; this.root = root; this.mode = null; this.reset(); }
    reset() { this.subscribed = []; this.found = null; this.specs = []; this.avail = {}; this.seen = {}; this.child = 'off'; this.lines = []; this.changes = []; this.t0 = null; this.brakes = []; this.bytes = {}; this.wipers = []; this.steers = []; this.nights = []; this.belts = []; }
    /** The specs for redline-someip: each member with its numbers, on each instance described (at most MAX_SPECS). */
    start() {
        this.found = find(this.catalog, this.root, this.mode); const out = [];
        if (this.mode === 'steer') return this.startSteer(out);
        const side = (f) => SIDE.test(f.name) || f.members.some((m) => SIDE.test(m.name));
        const turn = (f) => TURN_NAME.test(f.name) || f.members.some((m) => TURN.test(m.name));
        const weather = (f) => WEATHER.test(f.name), brake = (f) => BRAKE_NAME.test(f.name), wiper = (f) => WIPER_NAME.test(f.name) || f.members.some((m) => WIPER.test(m.name));
        const order = this.found.list.filter(turn).concat(this.found.list.filter((f) => !turn(f) && wiper(f)), this.found.list.filter((f) => !turn(f) && brake(f)), this.found.list.filter((f) => !turn(f) && !brake(f) && weather(f)), this.found.list.filter((f) => !turn(f) && !weather(f) && side(f)), this.found.list.filter((f) => !turn(f) && !weather(f) && !side(f)));
        this.subscribed = order.slice(0, MAX_IFACES).map((f) => f.name);
        const add = (f, m, inst) => { if (m.id === null || m.group === null || out.length >= MAX_SPECS) return;
            if (out.some((o) => o.sid === hex(f.sid) && o.id === hex(m.id) && o.spec.split(':')[1] === String(inst))) return;   // (0.13.1) once each
            out.push({ iface: f.name, member: m.name, spec: [hex(f.sid), inst, f.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':'), sid: hex(f.sid), id: hex(m.id) }); };
        const picked = order.slice(0, MAX_IFACES).filter((f) => f.major !== null);
        // the side members of all first, then the others (a large interface: only its matching ones)
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => TURN.test(m.name)).forEach((m) => add(f, m, inst))));
        // 0.13.14: the wiper module's members, and any wiper / rain member elsewhere, right after the turn signals
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !TURN.test(m.name) && (WIPER.test(m.name) || WIPER_NAME.test(f.name) && f.members.length <= BIG)).forEach((m) => add(f, m, inst))));
        picked.filter(brake).forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !TURN.test(m.name)).forEach((m) => add(f, m, inst))));
        picked.filter((f) => !brake(f)).forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !TURN.test(m.name) && BRAKE.test(m.name)).forEach((m) => add(f, m, inst))));
        picked.filter(weather).forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !TURN.test(m.name)).forEach((m) => add(f, m, inst))));
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !TURN.test(m.name) && SIDE.test(m.name)).forEach((m) => add(f, m, inst))));
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !TURN.test(m.name) && !SIDE.test(m.name) && (f.members.length <= BIG || MEMBER.test(m.name))).forEach((m) => add(f, m, inst))));
        this.specs = out; return out.map((s) => s.spec);
    }
    /** 0.14.15: the driving assistant's members only: a small interface whole, a large one its matching members. */
    startSteer(out) {
        const sm = (f) => f.members.some((m) => STEER.test(m.name)), bm = (f) => f.members.some((m) => BELT.test(m.name)), nm = (f) => !bm(f) && f.members.some((m) => NIGHT.test(m.name));
        // 0.14.26: the seat belt interfaces first, then the night ones, then the driving assistant's
        const rest = (f) => !bm(f) && !nm(f);
        const order = this.found.list.filter(bm).concat(this.found.list.filter(nm), this.found.list.filter((f) => rest(f) && STEER_NAME.test(f.name)), this.found.list.filter((f) => rest(f) && !STEER_NAME.test(f.name) && sm(f)));
        this.subscribed = order.slice(0, MAX_IFACES).map((f) => f.name);
        const picked = order.slice(0, MAX_IFACES).filter((f) => f.major !== null);
        // 0.14.16: the night members first (only those of their interface), then the driving assistant's
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => BELT.test(m.name)).forEach((m) => add(f, m, inst))));
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => NIGHT.test(m.name)).forEach((m) => add(f, m, inst))));
        picked.forEach((f) => f.instances.forEach((inst) => f.members.filter((m) => !NIGHT.test(m.name) && !BELT.test(m.name) && (STEER.test(m.name) || STEER_NAME.test(f.name) && f.members.length <= BIG)).forEach((m) => add(f, m, inst))));
        this.specs = out; return out.map((s) => s.spec);
        function add(f, m, inst) {
            if (m.id === null || m.group === null || out.length >= MAX_SPECS) return;
            if (out.some((o) => o.sid === hex(f.sid) && o.id === hex(m.id) && o.spec.split(':')[1] === String(inst))) return;
            out.push({ iface: f.name, member: m.name, spec: [hex(f.sid), inst, f.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':'), sid: hex(f.sid), id: hex(m.id) }); }
    }
    line(l, now) {
        const p = l.split(' ');
        if (p[0] !== 'ev') { if (this.lines.length < 60) this.lines.push(new Date(now || Date.now()).toISOString().slice(11, 19) + ' ' + l.slice(0, 120)); }
        if (p[0] === 'ok') this.child = 'registered'; else if (p[0] === 'error') this.child = 'error';
        else if (p[0] === 'av' && p.length >= 4) this.avail[p[1] + '/' + p[2]] = p[3] === '1';
        else if (p[0] === 'ev' && p.length >= 4) {
            const k = p[1] + ' ' + p[2], h = p[3].slice(0, HEX_MAX).toLowerCase(), s = this.seen[k] || (this.seen[k] = { n: 0, hex: '', values: {} });
            const changed = s.hex !== h;
            s.n++; s.hex = h; if (s.values[h] !== undefined || Object.keys(s.values).length < KEEP) s.values[h] = (s.values[h] || 0) + 1;
            // 0.11.9: a turn signal member's change, in order
            const sp = this.specs.find((x) => x.sid + ' ' + x.id === k);
            if (changed && sp && TURN.test(sp.member) && this.changes.length < CHANGES_MAX) { const t = now || Date.now(); if (this.t0 === null) this.t0 = t;
                this.changes.push('+' + ((t - this.t0) / 1000).toFixed(2) + 's ' + sp.member + ' ' + h); }
            // 0.13.1: a brake candidate's change, in order, the busy bytes masked
            if (sp && (BRAKE.test(sp.member) || BRAKE_NAME.test(sp.iface))) this.brake(k, sp, h, now);
            if (sp && (WIPER.test(sp.member) || WIPER_NAME.test(sp.iface))) this.brake(k, sp, h, now, this.wipers, WIPER_MAX);
            if (sp && this.mode === 'steer') { if (BELT.test(sp.member)) this.brake(k, sp, h, now, this.belts, BELT_MAX); else if (NIGHT.test(sp.member)) this.brake(k, sp, h, now, this.nights, NIGHT_MAX); else this.brake(k, sp, h, now, this.steers, STEER_MAX); }
        }
    }
    /** The brake candidate's bytes with the busy ones (BUSY different values or more seen) as '..'; a change of the rest is kept. */
    brake(k, sp, h, now, list, max) {
        list = list || this.brakes; max = max || BRAKE_MAX;
        const b = this.bytes[k] || (this.bytes[k] = { pos: [], last: null });
        for (let i = 0; i < h.length / 2; i++) { const set = b.pos[i] || (b.pos[i] = {}); if (Object.keys(set).length < 32) set[h.substr(i * 2, 2)] = 1; }
        const masked = h.replace(/../g, (x, o) => (Object.keys(b.pos[o / 2] || {}).length >= BUSY ? '..' : x));
        if (masked === b.last) return; b.last = masked;
        if (list.length >= max) return;
        const t = now || Date.now(); if (this.t0 === null) this.t0 = t;
        list.push('+' + ((t - this.t0) / 1000).toFixed(2) + 's ' + sp.iface.split('.').pop() + '.' + sp.member + ' ' + masked);
    }
    text() {
        const f = this.found; if (!f) return '## the catalog-wide explore (turn signal, parking, brake checks)\noff: run only when asked (helper 0.13.6; it loaded the car\'s SOME/IP while QR log collection was on)\n';
        const out = [(this.mode === 'steer' ? '## driving assistant and night interfaces in the car\'s catalog (0.14.15, the steering wheel warning check; 0.14.16 headlight / night: ' : '## parking and turn signal interfaces in the car\'s catalog (0.11.3; 0.11.7 turn signals: ') + (f.catalog ? 'catalog read' : 'no catalog') + ', ' + f.total + ' interfaces, ' + f.list.length + ' matching)'];
        f.list.forEach((x) => out.push(((this.subscribed || []).includes(x.name) ? '' : '(not subscribed) ') + x.name + '  ' + hex(x.sid) + '  v' + x.major + '  instances ' + x.instances.join(',') + '  offered ' + JSON.stringify(x.instances.reduce((o, n) => { const v = this.avail[hex(x.sid) + '/' + n]; if (v !== undefined) o[n] = v; return o; }, {})),
            '  ' + x.members.map((m) => m.kind[0] + ':' + m.name + (m.id !== null ? ' ' + hex(m.id) + '/' + m.group : ' ?')).join(', ')));
        out.push('', '## parking values that came (service event: count, last bytes; the different ones with how often)');
        Object.keys(this.seen).sort().forEach((k) => { const s = this.seen[k], sp = this.specs.find((x) => x.sid + ' ' + x.id === k);
            out.push(k + (sp ? ' ' + sp.iface.split('.').pop() + '.' + sp.member : '') + ': ' + s.n + ' last ' + s.hex);
            Object.keys(s.values).forEach((v) => out.push('    ' + s.values[v] + 'x ' + v)); });
        if (!Object.keys(this.seen).length) out.push('none yet');
        out.push('', '## turn signal changes in order (0.11.9: seconds from the first, member, bytes; turn left, right, then the hazards)');
        if (this.changes.length) this.changes.forEach((c) => out.push(c)); else out.push('none yet');
        out.push('', '## brake lamp / braking changes in order (0.13.1: seconds from the first, member, bytes, ".." = a byte that changes all the time; press and release the brake pedal five times standing, then drive with ACC)');
        if (this.brakes.length) this.brakes.forEach((c) => out.push(c)); else out.push('none yet');
        Object.keys(this.bytes).sort().forEach((k) => out.push('  bytes ' + k + ': ' + this.bytes[k].pos.map((set) => { const v = Object.keys(set || {}); return v.length >= BUSY ? '..' : v.sort().join('/'); }).join(' ')));
        out.push('', '## wiper / rain changes in order (0.13.14: seconds from the first, member, bytes, ".." = a byte that changes all the time; in the rain: wipers off, auto, slow, fast, off again, each for 10 s)');
        if (this.wipers.length) this.wipers.forEach((c) => out.push(c)); else out.push('none yet');
        if (this.mode === 'steer') { out.push('', '## steering wheel / ACC warning changes in order (0.14.15: seconds from the first, interface.member, bytes, ".." = a byte that changes all the time; with the steering assistant on, take the hands off until the wheel lights yellow, then red, take the wheel again; note the times)');
            if (this.steers.length) this.steers.forEach((c) => out.push(c)); else out.push('none yet');
            out.push('', '## headlight / night changes in order (0.14.16: seconds from the first, interface.member, bytes, ".." = a byte that changes all the time; headlights off, auto, on, into a tunnel and out, and from day into night; note the times)');
            if (this.nights.length) this.nights.forEach((c) => out.push(c)); else out.push('none yet');
            out.push('', '## seat belt / seat occupancy changes in order (0.14.26: seconds from the first, interface.member, bytes, ".." = a byte that changes all the time; engine on, standing: the driver belt off and on, then someone in the passenger seat, belted, unbelted, out again; note the times)');
            if (this.belts.length) this.belts.forEach((c) => out.push(c)); else out.push('none yet'); }
        out.push('', '## redline-someip (parking) lines'); this.lines.forEach((l) => out.push(l));
        return out.join('\n') + '\n';
    }
}
module.exports = { hex, BELT, NIGHT, STEER, STEER_NAME, Explore, find, walk, members, NAME, MEMBER, BRAKE, BRAKE_NAME, BUSY, WIPER, WIPER_NAME };
