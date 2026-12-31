'use strict';
// Seats 0.20.1 (value check; the user: seat belt on -> the chosen place, off -> back, as an option; "can it be shown in
// the seat app?"): what the car says of the belts, and of the gear (a move by belt would need P), while the screen's
// Belt check is on. Two places have belt values in the cars' lists: CDS2 and BeltContactSeatOccupancy (0x3530); which
// value is the driver's buckle is not known. Read only; no move depends on it.
// Each value is taken apart to its single numbers, and each one that changes is kept in order with its time (also in
// seats.log). A number seen with more than BUSY different values (a counter, a checksum) is left out from then on.
const CDS2 = 'de.bmw.infotainment.vehicle.CDS2', DASS = 'de.bmw.dass.BeltContactSeatOccupancy', INFO = 'de.bmw.infrastructure.VehicleInformation';
const SOURCES = [
    { id: 'A', iface: CDS2, field: 'statusBeltContacts2' }, { id: 'B', iface: CDS2, field: 'statusSeatOccupancy' },
    { id: 'C', iface: DASS, field: 'StatusBeltContactSeatOccupying' }, { id: 'D', iface: DASS, field: 'StatusActivationSeatbeltReminder' },
    { id: 'P', iface: INFO, field: 'DataPowerTrain2' }, { id: 'Q', iface: INFO, field: 'statusGearboxDrive' }];
const BUSY = 6, KEEP = 40, OFF_MS = 15 * 60000, WAIT_MS = 15000, READ_MS = 1000;

/** a value's single numbers and names: { 'a.b': '1' } */
function leaves(v, at, out, depth) {
    out = out || {}; at = at || ''; depth = depth || 0;
    if (v === null || v === undefined || depth > 5 || Object.keys(out).length >= 60) return out;
    if (typeof v === 'object') { Object.keys(v).forEach((k) => leaves(v[k], at ? at + '.' + k : k, out, depth + 1)); return out; }
    if (typeof v !== 'function') out[at || 'value'] = String(v).replace(/[^\x20-\x7e]/g, '').slice(0, 28);
    return out;
}

class Belt {
    constructor(signals, options) {
        const o = options || {};
        this.signals = signals; this.now = o.now || Date.now; this.onChange = o.onChange || (() => {}); this.log = o.log || (() => {});
        this.on = false; this.run = 0; this.subs = []; this.reads = []; this.timer = this.poll = null; this.reset();
    }
    reset() { this.src = {}; SOURCES.forEach((s) => { this.src[s.id] = { got: false, error: false, now: {}, seen: {} }; }); this.changes = []; this.startedAt = this.now(); }
    toggle() { if (this.on) this.stop(); else this.start(); }
    start() {
        if (this.on) return;
        this.on = true; this.reset(); const run = ++this.run;
        this.log('beltCheck', { on: true });
        const byIface = {};
        SOURCES.forEach((s) => { (byIface[s.iface] = byIface[s.iface] || []).push(s); });
        Object.keys(byIface).forEach((iface) => {
            const list = byIface[iface], handlers = {}, s = this.signals, failed = () => { if (run === this.run) { list.forEach((x) => { this.src[x.id].error = true; }); this.onChange(); } };
            list.forEach((x) => { handlers[x.field] = (v) => { if (this.on && run === this.run) this.take(x.id, v); }; });
            if (!s || typeof s.watch !== 'function' || (s.hasNative && !s.hasNative())) return failed();
            Promise.resolve().then(() => s.watch(iface, '1', handlers)).then((sub) => {
                if (!this.on || run !== this.run) return this.drop(sub);
                this.subs.push(sub); if (sub.error) return failed();
                this.reads.push({ sub, busy: false, list });
            }, failed);
        });
        // a car may not push the changes: read again each second, one read at a time per interface
        this.poll = setInterval(() => this.read(run), READ_MS); if (this.poll.unref) this.poll.unref();
        this.timer = setTimeout(() => this.stop(), OFF_MS); if (this.timer.unref) this.timer.unref();
        this.onChange();
    }
    read(run) {
        this.reads.forEach((r) => {
            const p = r.sub.available && r.sub.proxy;
            if (r.busy || !p || typeof p.getValue !== 'function') return;
            r.busy = true;
            r.list.reduce((w, x) => w.then(() => p.getValue(x.field, 3000)).then((v) => { if (this.on && run === this.run) this.take(x.id, v); }).catch(() => {}), Promise.resolve())
                .then(() => { r.busy = false; });
        });
    }
    take(id, v) {
        const s = this.src[id], now = leaves(v), first = !s.got, changed = [];
        Object.keys(now).forEach((k) => {
            const seen = s.seen[k] || (s.seen[k] = []);
            if (seen.indexOf(now[k]) < 0 && seen.length <= BUSY) seen.push(now[k]);
            if (seen.length > BUSY) { delete now[k]; return; }
            if (!first && s.now[k] !== now[k]) changed.push({ t: this.now(), id, k, from: s.now[k] === undefined ? '-' : s.now[k], to: now[k] });
        });
        this.changes = this.changes.filter((c) => c.id !== id || s.seen[c.k].length <= BUSY).concat(changed).slice(-KEEP);
        s.got = true; s.now = now;
        if (first) this.log('belt', { id, first: now });
        changed.forEach((c) => this.log('belt', { id, k: c.k, from: c.from, to: c.to }));
        if (first || changed.length) this.onChange();
    }
    /** for the screen: { sources: [{id, field, state: 'ok' | 'waiting' | 'none' | 'failed', now}], changes: newest last } or null (off) */
    status() {
        if (!this.on) return null;
        const late = this.now() - this.startedAt >= WAIT_MS;
        return { sources: SOURCES.map((d) => { const s = this.src[d.id]; return { id: d.id, field: d.field, state: s.got ? 'ok' : s.error ? 'failed' : late ? 'none' : 'waiting', now: s.now }; }), changes: this.changes.slice() };
    }
    drop(sub) { if (sub && sub.shutdown) Promise.resolve().then(() => sub.shutdown()).catch(() => {}); }
    stop() {
        if (!this.on) return;
        this.on = false; this.run++; clearTimeout(this.timer); clearInterval(this.poll); this.timer = this.poll = null; this.reads = [];
        this.subs.splice(0).forEach((s) => this.drop(s)); this.log('beltCheck', { on: false }); this.onChange();
    }
}
module.exports = { Belt, SOURCES, leaves, BUSY };
