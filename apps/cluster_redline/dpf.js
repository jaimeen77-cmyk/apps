'use strict';
// (1.7.16, a diesel driver of the cafe; the user, from mock-ups) The diesel particulate filter: whether it is being
// regenerated, the soot, the ash, the pressure across it and the distance since the last regeneration, from the engine unit
// (DDE, 0x12), READ ONLY through the kit's ReadOnlyDiag (nothing but 22 leaves the head unit).
// - A diesel car: the engine unit's SGBD index (22 F150) is one of the DDE's. Kept in <data>/diesel.json with the answer of any
//   other car, so a car is asked until it has answered once: only while its engine speed comes in, TRIES times PROBE_MS
//   apart, again after that has been away for REST_MS. The vehicle type Diesel says so too (worker.js).
// - The identifiers and scales are those of the public hr_diesel app (Hubert-Rybak/bmw-apps, checked there on one G05
//   xDrive40d of 2021, DDE 8.3), this code is written anew. DDE 7 and 9 have not been seen on a car.
// - Regenerating: bit 1 of the engine's operating mode (467E). Until that bit has been seen both 0 and 1 on this car (kept
//   too) it counts only with the heat before the filter, so a unit that leaves it at one value never raises the alert by itself.
const fs = require('fs'), path = require('path');
const DDE = 0x12, SGBD = 0xF150, FILE = 'diesel.json';
const TRIES = 4, PROBE_MS = 10000, REST_MS = 300000, RUN_MS = 5000, POLL_MS = 10000, REST_POLL_MS = 30000, SLOW_MS = 60000, FRESH_MS = 90000;
// DDE 8.3, DDE 7, DDE 9
const DIESEL = ['0F1FE8', '0F1FF0', '0F1FF4', '0F1FF8', '0F2670', '0F2674', '0F2678', '0F267C', '0F1F70', '0F1F80', '0F1F90', '0F1FA0', '0F2C80'];
const ABSENT = [0x11, 0x12, 0x31];   // refusals that mean "this unit has no such identifier"
// slow: the values that hardly change, every REST_POLL_MS. heat2 only where there is no heat
const ITEMS = [
    { key: 'mode', did: 0x467E, len: 4, factor: 1, offset: 0, min: 0, max: 0xFFFFFFFE },
    { key: 'soot', did: 0x44BE, len: 2, factor: 0.01525902, offset: 0, min: 0, max: 200 },
    { key: 'km', did: 0x44BF, len: 4, factor: 0.001, offset: 0, min: 0, max: 100000 },
    { key: 'heat', did: 0x4502, len: 2, factor: 0.03128099, offset: -50, min: -50, max: 1200 },
    { key: 'heat2', did: 0x44EF, len: 2, factor: 0.03128099, offset: -50, min: -50, max: 1200 },
    { key: 'ash', did: 0x44BD, len: 2, factor: 0.01525902, offset: 0, min: 0, max: 500, slow: true },
    { key: 'pressure', did: 0x44ED, len: 2, factor: 0.04577707, offset: -1000, min: -200, max: 1900 },
];
/** A reply to 22 <did>: the value, 'absent' (no such identifier), or null (nothing usable; all FF: not available). */
function parse(u, d) {
    if (!u || typeof u.length !== 'number') return null;
    if (u[0] === 0x7F && u[1] === 0x22) return ABSENT.indexOf(u[2]) >= 0 ? 'absent' : null;
    if (u[0] !== 0x62 || u.length < 3 + d.len || ((u[1] << 8) | u[2]) !== d.did) return null;
    let n = 0, ff = true; for (let i = 0; i < d.len; i++) { n = n * 256 + u[3 + i]; if (u[3 + i] !== 0xFF) ff = false; }
    const v = n * d.factor + d.offset; return !ff && v >= d.min && v <= d.max ? v : null;
}
/** The SGBD index of a reply to 22 F150, or null. */
function indexOf(u) { return u && u[0] === 0x62 && u[1] === 0xF1 && u[2] === 0x50 && u.length >= 6 ? [u[3], u[4], u[5]].map((b) => ('0' + b.toString(16)).slice(-2)).join('').toUpperCase() : null; }

const HOT = 500, COOL = 420, HEAT_MS = 30000, HEAT_SOOT = 12, PAUSE_MS = 180000, SHOW_MS = 10000;
/** Whether a regeneration runs. feed(v, now) with each reading; run: since when, null when none. */
class Regen {
    constructor(seen) { this.seen = Object.assign({ off: false, on: false }, seen); this.reset(); }
    /** The engine off, or nothing read any more. */
    reset() { this.run = null; this.offAt = null; this.doneAt = null; this.km = null; this.hot = false; this.heatAt = null; this.wait = false; }
    /** True when the bit showed a value not seen before on this car. */
    feed(v, now) {
        const bit = typeof v.mode === 'number' ? (Math.floor(v.mode / 2) % 2 === 1) : null, k = bit ? 'on' : 'off'; let learnt = false;
        if (bit !== null && !this.seen[k]) { this.seen[k] = true; learnt = true; }
        // the heat: over HOT, or under COOL again, for HEAT_MS
        if (typeof v.heat === 'number') { const turn = this.hot ? v.heat < COOL : v.heat >= HOT; if (!turn) this.heatAt = null; else if (this.heatAt === null) this.heatAt = now; else if (now - this.heatAt >= HEAT_MS) { this.hot = !this.hot; this.heatAt = null; } }
        const sure = bit !== null && this.seen.on && this.seen.off, on = sure ? bit : this.hot && (this.run !== null || typeof v.soot === 'number' && v.soot >= HEAT_SOOT);
        // the engine unit counts from 0 again: the regeneration has been successful
        const again = typeof v.km === 'number' && this.km !== null && v.km < this.km - 1; if (typeof v.km === 'number') this.km = v.km;
        if (again && this.run !== null) { this.run = null; this.offAt = null; this.doneAt = now; this.wait = true; return learnt; }
        if (!on) { this.wait = false; if (this.run !== null) { if (this.offAt === null) this.offAt = now; else if (now - this.offAt >= PAUSE_MS) { this.run = null; this.offAt = null; } } return learnt; }
        this.offAt = null; if (this.run === null && !this.wait) { this.run = now; this.doneAt = null; } return learnt;
    }
}
/** The alert (danger-hud.js): { kind: 'dpf', done, soot } while shown, else null. */
class DpfAlert {
    constructor() { this.run = null; this.firstAt = null; this.done = null; this.showUntil = null; }
    /** r: Dpf.state(now), null while the engine is off. */
    tick(cfg, r, now) {
        if (!r || cfg.hudDpf !== 'on') { this.run = null; this.firstAt = null; this.showUntil = null; this.done = r ? r.doneAt : null; return null; }
        if (r.run === null) { this.run = null; this.firstAt = null; } else if (this.run !== r.run) { this.run = r.run; this.firstAt = now; this.showUntil = null; }
        if (r.doneAt !== this.done) { this.done = r.doneAt; if (r.doneAt !== null) this.showUntil = now + SHOW_MS; }
        if (this.run !== null) return cfg.hudDpfShow === '10s' && now - this.firstAt >= SHOW_MS ? null : { kind: 'dpf', done: false, soot: r.soot };
        return this.showUntil !== null && now < this.showUntil ? { kind: 'dpf', done: true, soot: r.soot } : null;
    }
}
class Dpf {
    constructor(signals, log, dir, create) {
        this.log = log || { info() {}, warn() {} }; this.file = dir ? path.join(dir, FILE) : null;
        this.create = create || (() => { const { ReadOnlyDiag } = require('./kit/readonly-diag'); return new ReadOnlyDiag(signals, this.log, { silentAfter: 5 }); });
        let k = null; try { k = this.file && JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) {}
        this.index = k && /^[0-9A-F]{6}$/.test(k.index) ? k.index : null; this.regen = new Regen(k ? { on: k.on === true, off: k.off === true } : null);
        this.tries = 0; this.awayAt = null; this.link = null; this.initializing = false; this.busy = false; this.epoch = 0; this.nextAt = -Infinity; this.misses = 0; this.slowAt = -Infinity;
        this.values = {}; this.gone = {}; this.good = 0; this.goodAt = null;
    }
    /** The car said it is a diesel. */
    get known() { return this.index !== null && DIESEL.indexOf(this.index) >= 0; }
    /** Not answered yet and still being asked. */
    asking() { return this.index === null && this.tries < TRIES; }
    // now: monotonic ms; awake: the car's engine speed comes in; running: the engine runs; wanted: a diesel car's alert, a readout or the settings page
    tick(now, awake, running, wanted) {
        if (!awake) { if (this.awayAt === null) this.awayAt = now; else if (now - this.awayAt >= REST_MS) { this.tries = 0; this.misses = 0; } } else this.awayAt = null;
        if (!running || !wanted || this.goodAt !== null && now - this.goodAt > FRESH_MS) this.regen.reset();
        if (!awake || !(wanted || this.asking())) { if (this.link || this.initializing) this.release(); return; }
        if (!this.link) {
            if (this.initializing || now < this.nextAt) return; this.initializing = true; const epoch = this.epoch; let l = null;
            const failed = () => { if (epoch !== this.epoch) return; this.initializing = false; this.tries++; this.nextAt = now + SLOW_MS; };
            Promise.resolve().then(() => { l = this.create(); return l.init(); }).then(() => { if (epoch !== this.epoch) return; if (!l.ready) { failed(); return; } this.initializing = false; this.link = l; }, failed);
            return;
        }
        if (this.busy || now < this.nextAt || !this.link.ready) return;
        this.busy = true; const epoch = this.epoch, l = this.link; if (this.misses) try { l.wake(DDE); } catch (e) {}
        const read = (did) => Promise.resolve().then(() => l.read(DDE, did, 1000)).catch(() => null);
        if (this.asking()) {
            read(SGBD).then((u) => { if (epoch !== this.epoch) return; this.busy = false; const i = indexOf(u); if (i) { this.misses = 0; this.nextAt = now + 500; this.index = i; this.log.info('engine unit ' + i + (this.known ? ': a diesel' : '')); this.save(); } else { this.misses++; this.tries++; this.nextAt = now + PROBE_MS; } });
            return;
        }
        const slow = now - this.slowAt >= REST_POLL_MS, got = {}, list = ITEMS.filter((d) => !this.gone[d.key] && (!d.slow || slow) && (d.key !== 'heat2' || this.gone.heat)); let n = 0; if (slow) this.slowAt = now;
        list.reduce((p, d) => p.then(() => { if (epoch !== this.epoch) return null; return read(d.did).then((u) => { const v = parse(u, d); if (v === 'absent') { this.gone[d.key] = true; n++; } else if (v !== null) { got[d.key] = v; n++; } }); }), Promise.resolve()).then(() => {
            if (epoch !== this.epoch) return; this.busy = false; if (got.heat2 !== undefined) got.heat = got.heat2;
            Object.keys(got).forEach((k) => { this.values[k] = { v: got[k], at: now }; });
            if (n) { this.misses = 0; this.good++; this.goodAt = now; } else this.misses++;
            if (running && Object.keys(got).length && this.regen.feed(got, now)) this.save();
            this.nextAt = now + (this.misses >= 3 ? SLOW_MS : this.regen.run !== null ? RUN_MS : POLL_MS);
        });
    }
    save() { if (this.file) try { fs.writeFileSync(this.file, JSON.stringify({ index: this.index, on: this.regen.seen.on, off: this.regen.seen.off }) + '\n'); } catch (e) { this.log.warn('diesel.json not written: ' + (e && e.message || e)); } }
    /** A value ('soot' g, 'ash' g, 'pressure' hPa, 'km') or null. */
    read(key, now) { const x = this.values[key]; return x && now >= x.at && now - x.at <= FRESH_MS ? x.v : null; }
    /** For the alert: { run, doneAt, soot }. */
    state(now) { return { run: this.regen.run, doneAt: this.regen.doneAt, soot: this.read('soot', now) }; }
    status(now) { const o = { known: this.known, index: this.index, tries: this.tries, seen: Object.assign({}, this.regen.seen), gone: Object.keys(this.gone), running: this.good && this.read('mode', now) !== null || this.regen.run !== null ? this.regen.run !== null : null }; ['soot', 'ash', 'pressure', 'km', 'heat', 'mode'].forEach((k) => { o[k] = this.read(k, now); }); return o; }
    release() { this.epoch++; const l = this.link; this.link = null; this.initializing = false; this.busy = false; if (l && l.cancel) try { l.cancel(); } catch (e) {} }
}
module.exports = { Dpf, DpfAlert, Regen, parse, indexOf, ITEMS, DIESEL, DDE, SGBD, FILE, TRIES, PROBE_MS, POLL_MS, RUN_MS, FRESH_MS, REST_MS, PAUSE_MS, HEAT_MS, SHOW_MS };
