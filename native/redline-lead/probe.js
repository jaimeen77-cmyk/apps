'use strict';
// redline-lead 0.11.0: fields the car does not give the app, read as root to see what they carry (the user's weather and
// parking radar on the HUD): the car's weather recognition, the park distance (rear, front, the sides left and right) and whether PDC is on. Their
// numbers (service id, major version, the field's notifier and its event group) come from the car's own interface
// descriptions (/var/opt/public/oap/oap_<n>/someipInterfaces/<name>.json, as services.js reads them); a field
// without a notifier there is left out. Only subscribed: nothing is sent to the car. The values go to the app as
// received (hex, at most MAX_BYTES), with how many came, for the app's QR log.
const fs = require('fs'), path = require('path');
const ROOT = '/var/opt/public/oap', APP = /^oap_\d+$/, MAX_FILE = 2 * 1024 * 1024, MAX_BYTES = 64;
const TARGETS = [
    ['de.bmw.environmentalmodel.environmentalconditions.Weather', ['RecognitionWeather']],
    ['de.bmw.dass.ParkDistanceInformation', ['RearDistanceNotificationPDC2', 'FrontDistanceNotificationPDC2']],
    ['de.bmw.dass.parking.PDCFunctions', ['statusFunctionActivePDC', 'distanceNotificationFlankProtectionLeft', 'distanceNotificationFlankProtectionRight']],
];
const hex = (n) => '0x' + n.toString(16).padStart(4, '0');
const num = (v) => (typeof v === 'number' && isFinite(v) ? v : typeof v === 'string' && /^(0x[0-9a-f]+|\d+)$/i.test(v) ? Number(v) : null);
function readJson(p) {
    try { const st = fs.lstatSync(p); if (!st.isFile() || st.size > MAX_FILE) return null; return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) { return null; }
}
/** The interface's description on the car (the first app folder that has it), or null. */
function describe(iface, root) {
    const file = iface.replace(/\./g, '_') + '.json';
    let apps = []; try { apps = fs.readdirSync(root).filter((n) => APP.test(n)).sort(); } catch (e) { return null; }
    for (const a of apps) { const j = readJson(path.join(root, a, 'someipInterfaces', file)); if (j && typeof j === 'object') return j; }
    return null;
}
function fieldOf(j, name) {
    const f = j && j.fields; if (!f) return null;
    if (Array.isArray(f)) return f.find((x) => x && x.name === name) || null;
    return f[name] || null;
}
// the field's notifier: its own part when it has one (spellings vary), else the field itself when it carries the id
function notifierOf(f) {
    if (!f || typeof f !== 'object') return null;
    for (const k of ['notifier', 'notification', 'event', 'notifierEvent']) if (f[k] && typeof f[k] === 'object') return f[k];
    return idOf(f) !== null ? f : null;
}
function idOf(n) { for (const k of ['id', 'eventId', 'notifierId', 'notificationId', 'eventID']) { const v = num(n[k]); if (v !== null) return v; } return null; }
// the description as it is (keys and numbers, at most 300 characters), when the numbers are not where they are looked for
function shape(f) { let t = ''; try { t = JSON.stringify(f); } catch (e) {} return t.length > 300 ? t.slice(0, 300) + '…' : t; }
function major(v) { if (v && typeof v === 'object') return num(v.major !== undefined ? v.major : v.majorVersion); return num(v) !== null ? Math.floor(num(v)) : null; }
// the notifier's event group: given in the description when it is (a few spellings), else its id's low part (as the
// fields the helper reads already: 0x8002 in event group 2, 0x8004 in 4)
function groupOf(n) {
    for (const k of ['eventGroups', 'eventgroups', 'eventGroupIds', 'eventGroup', 'eventgroup']) {
        const v = n[k]; const g = Array.isArray(v) ? num(v[0]) : num(v); if (g !== null) return g;
    }
    const id = idOf(n); return id !== null && id >= 0x8000 ? id - 0x8000 : null;
}
/** [{iface, field, sid, major, group, event, spec}] for redline-someip, and what could not be found ([iface.field: why]). */
function specs(root) {
    root = root || ROOT; const out = [], missing = [];
    for (const [iface, fields] of TARGETS) {
        const j = describe(iface, root); if (!j) { fields.forEach((f) => missing.push(iface + '.' + f + ': no description')); continue; }
        const sid = num(j.serviceId), mj = major(j.version);
        for (const name of fields) {
            const f = fieldOf(j, name), n = notifierOf(f), ev = n ? idOf(n) : null, g = n ? groupOf(n) : null;
            if (sid === null || mj === null || ev === null || g === null) { missing.push(iface + '.' + name + ': ' + (!f ? 'no such field' : !n ? 'no notifier ' + shape(f) : 'no numbers ' + shape({ serviceId: j.serviceId, version: j.version, field: f }))); continue; }
            out.push({ iface, field: name, sid, major: mj, group: g, event: ev, spec: [hex(sid), 1, mj, g, hex(ev), 'f'].join(':') });
        }
    }
    return { list: out, missing };
}
/** The probe's state for the app: {on, child, avail: {sid: bool}, values: {field: {n, hex, at}}, missing}. */
class Probe {
    constructor(root) { this.root = root || ROOT; this.reset(); }
    reset() { this.on = false; this.child = 'off'; this.avail = {}; this.values = {}; this.missing = []; this.list = []; }
    start() { const r = specs(this.root); this.list = r.list; this.missing = r.missing; return r.list.map((s) => s.spec); }
    /** One line from redline-someip: 'ok', 'av <sid> <inst> <0|1>', 'error ...', 'ev <sid> <event> <hex>'. Returns true on a new value. */
    line(l, now) {
        const p = l.split(' ');
        if (p[0] === 'ok') { this.child = 'registered'; return false; }
        if (p[0] === 'error') { this.child = 'error'; return false; }
        if (p[0] === 'av' && p.length >= 4) { this.avail[p[1]] = p[3] === '1'; return false; }
        if (p[0] !== 'ev' || p.length < 4) return false;
        const s = this.list.find((x) => hex(x.sid) === p[1] && hex(x.event) === p[2]); if (!s) return false;
        const h = /^[0-9a-f]*$/i.test(p[3]) ? p[3].slice(0, MAX_BYTES * 2).toLowerCase() : '';
        const v = this.values[s.field] || (this.values[s.field] = { n: 0, hex: null, at: null });
        const changed = v.hex !== h; v.n++; v.hex = h; v.at = now || Date.now(); return changed;
    }
    status() { return { on: this.on, child: this.child, avail: this.avail, values: this.values, missing: this.missing, specs: this.list.map((s) => s.field + '=' + s.spec) }; }
}
module.exports = { Probe, specs, TARGETS, groupOf, notifierOf, MAX_BYTES };
