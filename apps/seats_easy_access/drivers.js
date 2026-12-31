'use strict';
// Seats 0.10.0 (the user: per driver, "driver A: ignition on -> M1, driver B: -> M2"): who drives, from the head unit's
// BMW profile (personalization.SessionManager.currentUserAccountReference, as Seats 0.7 and HUD Redline's driver
// profiles read it), and each driver's choice for ignition on: 'm1', 'm2' or 'none' (the default).
// Read only when asked (the screen shown, an ignition move being prepared): at most every 1.5 s, one getValue.
// A driver counts as known once the same profile was read for 2.5 s. No profile, guest: unknown (nothing moves).
// Kept in drivers.json in the app's data folder: the profile reference only as a SHA-256, the name (UserAccount
// name / firstName) for the screen, the choice.
// 0.11.0: the same file keeps the app's switch "ignition off: exit position" (offExit, on by default) and whether
// Comfort's own door-open Easy Access was switched off once (doorOff), as the app's settings keys cannot grow.
// 0.12.0: and where the driver seat stood once the car was switched off (leftAt: its counters after the exit move, or at
// the power-off when there was none), so the ignition move goes only when nothing moved the seat since (m1.js).
// 0.16.0: and the switch "door shut: the memory before the ignition" (early, off by default; the user: the door alone
// cannot tell getting in from getting out - an empty seat went forward - so off until the seat occupancy is known).
// 0.17.0: on by default again, kept as doorMove (0.16.0's early, saved off by default, is no longer read).
// 0.18.0: one switch for all, App on / off (appOn, on by default): the exit position, the door-shut and the ignition
// moves. offExit and doorMove are no longer read.
// 0.19.2: and when the car was last seen going from on to off (offSeenAt, ms; 0: never), for the screen's "Ignition now".
// 0.19.3: and the last values of the head unit's power state (powers, newest first; power.js), for the screen.
// 0.20.0: and whose word counts for the ignition on this car (ignition: 'comfort', 'power' or null; ignition.js).
// 0.21.0: and what starts the moves (mode): 'door' (the doors and the ignition, as before; the default) or 'belt' (beltmove.js).
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const SESSION = 'de.bmw.infotainment.personalization.SessionManager', REFERENCE = 'currentUserAccountReference';
const ACCOUNT = 'de.bmw.infotainment.personalization.UserAccount';
const READ_MS = 1500, STABLE_MS = 2500, POWERS = 5, FRESH_MS = 6000, TIMEOUT_MS = 2500, CHOICES = ['m1', 'm2', 'none'];

function timed(p, ms) { return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('timeout')), ms); Promise.resolve(p).then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); }); }); }
function valueOf(v, keys) {
    if (typeof v === 'string' || typeof v === 'number') return String(v).trim();
    if (v && typeof v === 'object') for (const k of keys) { const r = valueOf(v[k], keys); if (r) return r; }
    return '';
}
/** a seat's counters ({SLV: n, ...}) or null */
function counts(o) {
    if (!o || typeof o !== 'object') return null;
    const r = {}; Object.keys(o).forEach((k) => { if (/^[A-Z]{3}$/.test(k) && typeof o[k] === 'number' && isFinite(o[k])) r[k] = o[k]; });
    return Object.keys(r).length ? r : null;
}
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
const clean = (s) => Array.from(String(s).replace(/[\x00-\x1f\x7f]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 20).join('');

class Drivers {
    constructor(signals, dataDir, options) {
        const o = options || {};
        this.signals = signals; this.now = o.now || Date.now;
        this.file = dataDir ? path.join(dataDir, 'drivers.json') : null;
        this.data = { drivers: {}, order: [], migrated: false, appOn: true, doorOff: false, leftAt: null, exitAt: null, logsSince: 0, offSeenAt: 0, powers: [], ignition: null, mode: 'door' };
        if (this.file) try {
            const d = JSON.parse(fs.readFileSync(this.file, 'utf8'));
            if (d && d.drivers && typeof d.drivers === 'object') {
                Object.keys(d.drivers).forEach((id) => {
                    const e = d.drivers[id];
                    if (/^[a-f0-9]{64}$/.test(id) && e && typeof e === 'object') this.data.drivers[id] = { name: typeof e.name === 'string' ? clean(e.name) : '', choice: CHOICES.indexOf(e.choice) >= 0 ? e.choice : 'none' };
                });
                this.data.order = (Array.isArray(d.order) ? d.order : []).filter((id) => this.data.drivers[id]);
                this.data.migrated = d.migrated === true;
                this.data.appOn = d.appOn !== false; this.data.doorOff = d.doorOff === true; this.data.leftAt = counts(d.leftAt); this.data.exitAt = counts(d.exitAt); this.data.logsSince = typeof d.logsSince === 'number' && d.logsSince > 0 ? d.logsSince : 0;
                this.data.offSeenAt = typeof d.offSeenAt === 'number' && d.offSeenAt > 0 ? d.offSeenAt : 0;
                this.data.powers = (Array.isArray(d.powers) ? d.powers : []).filter((v) => typeof v === 'string' && v).slice(0, POWERS);
                this.data.mode = d.mode === 'belt' ? 'belt' : 'door';
                // before 0.20.0 a switch-off seen (offSeenAt) could only come from Comfort
                this.data.ignition = d.ignition === 'comfort' || d.ignition === 'power' ? d.ignition : this.data.offSeenAt ? 'comfort' : null;
            }
        } catch (e) { /* none kept yet */ }
        this.available = !!(signals && typeof signals.proxy === 'function' && (!signals.hasNative || signals.hasNative()));
        this.id = null; this.seenAt = -Infinity; this.since = -Infinity; this.lastRead = -Infinity;
        this.proxy = null; this.reading = null; this.closed = false; this.migrateTo = null;
        this.onChange = o.onChange || (() => {});
    }
    /** Seats 0.9.2's one switch (ignition M1 on): the first driver recognised gets 'm1', once */
    migrateFrom(on) { if (!this.data.migrated) { if (on) this.migrateTo = 'm1'; else { this.data.migrated = true; this.save(); } } }
    appOn() { return this.data.appOn; }
    setAppOn(on) { this.data.appOn = !!on; this.save(); this.onChange(); }
    /** 0.18.0: both follow the app switch */
    offExit() { return this.data.appOn && this.data.mode === 'door'; }
    early() { return this.data.appOn && this.data.mode === 'door'; }
    /** 0.21.0: what starts the moves: 'door' or 'belt' */
    mode() { return this.data.mode; }
    setMode(m) { this.data.mode = m === 'belt' ? 'belt' : 'door'; this.save(); this.onChange(); }
    byBelt() { return this.data.appOn && this.data.mode === 'belt'; }
    doorOff() { return this.data.doorOff; }
    markDoorOff() { this.data.doorOff = true; this.save(); }
    leftAt() { return this.data.leftAt; }
    setLeftAt(pos) { this.data.leftAt = counts(pos); this.save(); }
    /** 0.19.2: the car seen going from on to off, last (ms, 0: never) */
    offSeenAt() { return this.data.offSeenAt; }
    /** 0.20.0: whose word counts for the ignition: 'comfort', 'power' or null (not known yet) */
    ignition() { return this.data.ignition; }
    setIgnition(v) { this.data.ignition = v; this.save(); }
    /** 0.19.3: the power state's last values, newest first; true when this one is a change */
    powers() { return this.data.powers; }
    addPower(text) {
        if (this.data.powers[0] === text) return false;
        this.data.powers = [text].concat(this.data.powers).slice(0, POWERS); this.save(); return true;
    }
    setOffSeen() { this.data.offSeenAt = this.now(); this.save(); }
    /** 0.12.2: the driver seat's counters when the exit position was saved from this app (Comfort's status does not give them) */
    exitAt() { return this.data.exitAt; }
    /** 0.12.2: Delete logs - Comfort's log is given from this time on (ms; 0: all of it) */
    logsSince() { return this.data.logsSince; }
    setLogsSince(t) { this.data.logsSince = t; this.save(); }
    setExitAt(pos) { this.data.exitAt = counts(pos); this.save(); }
    known() { return !!this.id && this.now() - this.seenAt <= FRESH_MS; }
    stable() { return this.known() && this.now() - this.since >= STABLE_MS; }
    name(id) { const e = this.data.drivers[id || this.id]; return (e && e.name) || ''; }
    choice(id) { const e = this.data.drivers[id || this.id]; return e ? e.choice : 'none'; }
    /** any driver who moves on ignition (or one about to be migrated) */
    armed() { return this.data.appOn && (!!this.migrateTo || Object.keys(this.data.drivers).some((id) => this.data.drivers[id].choice !== 'none')); }
    setChoice(choice) {
        if (!this.known() || CHOICES.indexOf(choice) < 0) return false;
        this.data.drivers[this.id].choice = choice; this.data.migrated = true; this.migrateTo = null;
        this.save(); this.onChange(); return true;
    }
    /** for the ignition move: 'wait' (not known yet), null (unknown for good or 'none'), or { slot, name } */
    pick() {
        if (!this.stable()) return 'wait';
        const c = this.choice();
        return c === 'm1' ? { slot: 0, name: this.name(), id: this.id } : c === 'm2' ? { slot: 1, name: this.name(), id: this.id } : null;
    }
    list() { return this.data.order.slice(-3).reverse().map((id) => ({ id, name: this.name(id), choice: this.choice(id), current: id === this.id })); }
    save() {
        if (!this.file) return;
        try { const t = this.file + '.tmp'; fs.writeFileSync(t, JSON.stringify(this.data), { mode: 0o600 }); fs.renameSync(t, this.file); } catch (e) { /* kept in memory */ }
    }
    refresh(force) {
        if (!this.available || this.closed) return Promise.resolve();
        if (this.reading) return this.reading;
        if (!force && this.now() - this.lastRead < READ_MS) return Promise.resolve();
        this.lastRead = this.now();
        this.reading = this.read().then(() => { this.reading = null; }, () => { this.reading = null; });
        return this.reading;
    }
    read() {
        const got = this.proxy ? Promise.resolve(this.proxy) : timed(this.signals.proxy(SESSION, SESSION), TIMEOUT_MS).then((p) => { this.proxy = p; return p; });
        return got.then((p) => timed(p.getValue(REFERENCE, 1600), TIMEOUT_MS)).then((raw) => valueOf(raw, [REFERENCE, 'value', 'id', 'reference']), () => undefined)
            .then((ref) => {
                if (this.closed || ref === undefined) return;   // a failed read changes nothing
                const id = ref && !/^(guest|anonymous|unknown|none|null|undefined)$/i.test(ref) ? hash(ref) : null;
                const now = this.now();
                if (!id) { if (this.id) { this.id = null; this.onChange(); } return; }
                // 0.11.2: the same profile as the last driver seen counts as stable at once (Comfort's own way back starts
                // 2 s after power-on; waiting 2.5 s more to know the driver let it move the seat before m1.js stopped it)
                const last = this.data.order[this.data.order.length - 1];
                if (id !== this.id || !this.known()) { this.since = id === last ? now - STABLE_MS : now; }
                const changed = id !== this.id;
                this.id = id; this.seenAt = now;
                if (!this.data.drivers[id]) this.data.drivers[id] = { name: '', choice: 'none' };
                if (this.migrateTo) { this.data.drivers[id].choice = this.migrateTo; this.migrateTo = null; this.data.migrated = true; }
                const at = this.data.order.indexOf(id);
                // 0.11.2: an empty list took no first driver (-1 === length - 1)
                if (at < 0 || at !== this.data.order.length - 1) { if (at >= 0) this.data.order.splice(at, 1); this.data.order.push(id); this.save(); }
                if (changed) { this.onChange(); if (!this.data.drivers[id].name) this.readName(ref, id); }
            });
    }
    readName(ref, id) {
        let p = null;
        timed(this.signals.proxy(ACCOUNT, ref), TIMEOUT_MS).then((px) => {
            p = px;
            const one = (fields) => fields.length ? timed(px.getValue(fields[0], 1600), TIMEOUT_MS).then((v) => clean(valueOf(v, [fields[0], 'value', 'name', 'firstName'])), () => '')
                .then((n) => n || one(fields.slice(1))) : Promise.resolve('');
            return one(['name', 'firstName']);
        }).then((n) => {
            if (n && this.data.drivers[id] && !this.closed) { this.data.drivers[id].name = n; this.save(); this.onChange(); }
        }, () => {}).then(() => { if (p && p.shutdown) Promise.resolve().then(() => p.shutdown()).catch(() => {}); });
    }
    close() { this.closed = true; const p = this.proxy; this.proxy = null; if (p && p.shutdown) Promise.resolve().then(() => p.shutdown()).catch(() => {}); }
}
module.exports = { Drivers, CHOICES };
