'use strict';
// 0.15.61 (app 1.7.62, the user: another user's G30, ID6.5, shows "ACC off" with no bytes while its cruise control is on): a value
// check. While the app's probe log is on: does the car offer the ACC display the app reads (FASuS 0xb50e, field 0x8002), on which
// instance, which bytes come, and what the app takes them for; and the car's other cruise control values (by name, from its
// catalog and the apps' descriptions), so another one can be used where this one does not come. probe.txt shows it (text()).
// Read only: nothing is sent to the car. No position is read.
// 0.15.64 (app 1.7.65, that car's probe.txt: with the ACC on, 0x8002 is offered on instance 1 and never came, not even once; no
// other cruise control value either): looked for wider, to find another value that changes with the ACC: the rest of FASuS, the gap
// to the car ahead (its status), the assistants' interfaces and the steering wheel's buttons. What came is listed first, with its
// changes; what did not, by name only.
const X = require('./explore');
const SID = '0xb50e', EVENT = '0x8002', MAIN = '0xb50e:1:1:2:0x8002:f', ANY = 65535, ANY_SPEC = '0xb50e:' + ANY + ':1:2:0x8002:f';
// the interfaces read whole when small (the traffic sign display carries the set speed and the ACC's symbol), and the members read anywhere
const NAME = /trafficsigndisplaycontrol|hmicontrolad$|cruisecontrol|\.acc$/i;
const MEMBER = /xcc|cruise|longitudinalguid|assistancelongitudinal|drivingassistentsystemsmode|^statusfas$|^statusidrivefas/i;
const SMALL = 14, MOST = 150, CHANGES = 600, BUSY = 6, HEX = 128;
// (0.15.64) the wider look, in this order; never a position, a route, a person, a phone or a camera picture, nor the parking distances
const WIDE = [/\.fasus\.fasus$/i, /gapvehicle|keepdistance/i, /steeringwheelpushbutton/i, /assisteddriving|driverassist|drivingassist|dassfunctions|speedlimit|limiter|longitudinal|tempomat/i, /vehiclestabilizationmanagement/i];
// (0.15.65) 600 changes each, not 60: the gap's first minutes had gone from that car's log
const NEVER = /navigation|positioning|\.map\.|phone|account|profile|facetracking|svsrecorder|camera|\.pad\.|parking/i, SKIP = /pdc|parking|sideprotection|inductive|objectdata|audiovolume|telephone|ptt/i;
const hex = X.hex, clock = (t) => new Date(t).toISOString().slice(11, 19);
class AccCheck {
    // decode: redline-lead's decodeAcc, what the app takes the bytes for
    constructor(catalog, root, decode) { this.catalog = catalog; this.root = root; this.decode = decode; this.before = null; this.on = false; this.reset(); }
    reset() { this.list = []; this.avail = {}; this.any = {}; this.seen = {}; this.errors = []; this.child = 'off'; this.since = null; this.found = null; }
    /** The specs on the instances described; the one the app reads first, also without a catalog. */
    start(now) {
        this.reset(); this.on = true; this.since = now || Date.now(); this.child = 'starting';
        this.list = [{ key: SID + ' ' + EVENT, name: 'FASuS.displayDriverAssistenceSystemLongitudinalGuidance', spec: MAIN }];
        let f = null; try { f = X.find(this.catalog, this.root, () => true); } catch (e) { this.errors.push('catalog: ' + String(e.message || e).slice(0, 100)); }
        const whole = f ? f.list : []; if (f) f.list = f.list.filter((i) => NAME.test(i.name) || WIDE.some((re) => re.test(i.name)) || i.members.some((x) => MEMBER.test(x.name)));
        this.found = f; this.whole = whole;   // (0.15.65) all of them, for acc-sweep.js
        const take = (list, want) => list.forEach((i) => { if (i.major === null) return; const inst = i.instances[0];
            i.members.filter((m) => m.id !== null && m.group !== null && want(i, m)).forEach((m) => {
                const key = hex(i.sid) + ' ' + hex(m.id); if (this.list.length >= MOST || this.list.some((x) => x.key === key)) return;
                this.list.push({ key, name: i.name.split('.').pop() + '.' + m.name, spec: [hex(i.sid), inst, i.major, m.group, hex(m.id)].concat(m.kind === 'field' ? ['f'] : []).join(':') }); }); });
        const all = f ? f.list : []; take(all, (i, m) => MEMBER.test(m.name) || NAME.test(i.name) && i.members.length <= SMALL);
        WIDE.forEach((re) => take(all.filter((i) => re.test(i.name) && !NEVER.test(i.name)), (i, m) => !SKIP.test(m.name)));
        return this.list.map((x) => x.spec);
    }
    /** Switched off or no longer asked for: what was read stays readable (the engine off before the phone took probe.txt). */
    stop(now, more) { if (this.on && (Object.keys(this.seen).length || !this.before)) this.before = this.text(now, true, null, more); this.on = false; this.reset(); }
    /** A line of the any-instance look. Returns an instance other than 1 that offers it, once, or null. */
    anyLine(l) { const p = l.split(' '); if (p[0] !== 'av' || p[1] !== SID || p.length < 4) return null; const n = Number(p[2]), was = this.any[n]; this.any[n] = p[3] === '1'; return this.any[n] && was === undefined && n !== 1 && n !== ANY ? n : null; }
    /** A line of redline-someip; inst: the ACC display on another instance than 1. */
    line(l, now, inst) {
        const p = l.split(' '); now = now || Date.now();
        if (p[0] === 'ok') { if (!inst) this.child = 'registered'; return; }
        if (p[0] === 'error') { if (!inst) this.child = 'error'; if (this.errors.length < 10) this.errors.push(clock(now) + ' ' + l.slice(0, 120)); return; }
        if (p[0] === 'av' && p.length >= 4) { this.avail[p[1] + (inst ? '@' + inst : '')] = p[3] === '1'; return; }
        if (p[0] !== 'ev' || p.length < 4 || !/^([0-9a-f]{2})*$/i.test(p[3])) return;
        const k = p[1] + ' ' + p[2] + (inst ? '@' + inst : ''), h = p[3].toLowerCase().slice(0, HEX), s = this.seen[k] || (this.seen[k] = { n: 0, hex: '', at: 0, changes: [], sets: [], last: null });
        s.n++; s.hex = h; s.at = now;
        let note; if (p[1] === SID && p[2] === EVENT) { const b = Buffer.from(h, 'hex'), v = this.decode(b); note = v ? h.substr(6, 6).replace(/(..)(?=.)/g, '$1 ') + ' -> ' + (v.on ? 'ACC on' : 'ACC off') : h + ' -> too short'; }
        else {   // a byte with BUSY different values or more (counters, checksums) is masked
            for (let i = 0; i < h.length / 2; i++) { const set = s.sets[i] || (s.sets[i] = {}); if (Object.keys(set).length < BUSY) set[h.substr(i * 2, 2)] = 1; }
            note = h.replace(/../g, (x, o) => (Object.keys(s.sets[o / 2]).length >= BUSY ? '..' : x)); }
        if (note === s.last) return; s.last = note; s.changes.push(clock(now) + ' ' + note); if (s.changes.length > CHANGES) s.changes.shift();
    }
    /** probe.txt's part. app: the state the app's own ACC reading is in ({on, child, avail, rx}). */
    text(now, over, app, more) {
        if (!this.on) return this.before || '';
        now = now || Date.now(); const yes = (v) => (v === undefined || v === null ? '?' : v ? 'yes' : 'NO'), age = (s) => (s ? s.n + ' received, the last ' + Math.round((now - s.at) / 1000) + ' s ago' : 'nothing received');
        const other = Object.keys(this.any).filter((n) => Number(n) !== ANY && Number(n) !== 1 && this.any[n]);
        const out = ['', '## ACC check (0.15.65; times UTC): the ACC on, then off, note when', (over ? 'ended ' : 'now ') + clock(now) + ' · running since ' + clock(this.since) + ' · reader ' + this.child];
        if (app) out.push('the app: ' + (app.on ? app.child + ' · offered ' + yes(app.avail) + ' · received ' + app.rx : 'not asked (HUD give way to ACC off on the screen now)'));
        out.push('the ACC display the app reads (' + SID + ' ' + EVENT + ', instance 1): offered ' + yes(this.avail[SID]) + ' · ' + age(this.seen[SID + ' ' + EVENT]) + ' · offered on other instances: ' + (other.length ? other.join(', ') : 'none'));
        out.push('the car\'s list: ' + (this.found ? (this.found.catalog ? 'catalog read' : 'no catalog') + ', ' + this.found.total + ' interfaces' : 'not read'));
        const rows = this.list.slice(); Object.keys(this.seen).filter((k) => !rows.some((x) => x.key === k)).forEach((k) => rows.push({ key: k, name: 'FASuS.displayDriverAssistenceSystemLongitudinalGuidance', spec: '' }));
        const avOf = (x) => { const at = x.key.indexOf('@'); return this.avail[x.key.split(' ')[0] + (at < 0 ? '' : x.key.slice(at))]; };
        const main = rows.slice(0, 1), rest = rows.slice(1), none = rest.filter((x) => !this.seen[x.key]);
        out.push('read: ' + rows.length + (rows.length >= MOST ? ' (the most)' : '') + ' · came: ' + rows.filter((x) => this.seen[x.key]).length);
        main.concat(rest.filter((x) => this.seen[x.key])).forEach((x) => { const s = this.seen[x.key];
            out.push('- ' + x.key + ' ' + x.name + ': offered ' + yes(avOf(x)) + ' · ' + age(s) + (s ? ' · ' + s.hex : ''));
            if (s) s.changes.forEach((c) => out.push('    ' + c)); });
        [['offered, nothing received', true], ['not offered', false], ['not known if offered', undefined]].forEach(([t, v]) => { const l = none.filter((x) => avOf(x) === v); if (l.length) out.push(t + ' (' + l.length + '): ' + l.map((x) => x.key + ' ' + x.name).join(', ')); });
        this.errors.forEach((e) => out.push('error: ' + e));
        if (more) out.push(more);
        if (!over && this.before) out.push('', 'the run before:' + this.before);
        return out.join('\n') + '\n';
    }
}
module.exports = { AccCheck, MAIN, ANY_SPEC, NAME, MEMBER, CHANGES };
