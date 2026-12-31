'use strict';
// (1.6.93, the user picked mock-up B of an electric power gauge for plug-in hybrids) What the car sends for it, before the
// gauge is built on it: Efficiencytainment2.statusPowerRelativHybrid, the cluster's eDRIVE needle (the upstream eDrive app
// reads it too): the electric drive's and the recuperation's share of their most. Its scale is not known, and a car that is
// no plug-in hybrid sends 0f 0f (nothing), so the values are shown as they come, with the largest seen: QR log collection,
// only with the eDrive preset and only while switched on. Read only. Beside it whether the mirror lamps (blind-spot.js)
// answer while the engine is off (1.6.92).
const IFACE = 'de.bmw.infotainment.drivingexcitement.Efficiencytainment2', FIELD = 'statusPowerRelativHybrid';
const DRIVE = 'displayActualValuePowerRelativeDrivingElectric', RECUP = 'displayActualValuePowerRelativeRecuperation', RAW_MAX = 120;
/** The part of a value that holds the needle's two members, at any depth, or null. */
function needle(v, depth) {
    if (!v || typeof v !== 'object' || (depth || 0) > 5) return null;
    if (v[DRIVE] !== undefined || v[RECUP] !== undefined) return v;
    for (const k of Object.keys(v)) { const n = needle(v[k], (depth || 0) + 1); if (n) return n; }
    return null;
}
const num = (x) => typeof x === 'number' && isFinite(x) ? x : null;
const BLANK = 15, OVER = 100, TRAIL = 3, RECENT = 8;   // (1.6.113) "no value", not a power: left out of the largest seen
// (1.7.18, a plug-in hybrid driver: the bar full, then empty under power) what the car sent around such a moment: the pairs
// before it, then the pair whose drive was no power (15, over 100, none), with the speed. The one kept is on the move rather
// than parked, then after the highest value. Beside it the last few pairs.
const MOVING = 20;
const lost = (x) => x === null || x === BLANK || x > OVER;
class ElectricCheck {
    constructor() { this.state = 'off'; this.error = null; this.on = false; this.reset(); }
    reset() { this.received = 0; this.drive = this.recup = this.driveMax = this.recupMax = null; this.raw = null; this.lampReads = 0; this.lampGood = 0; this.seen = null; this.recent = []; this.gone = null; this.goneCount = 0; }
    /** Switched on afresh: counted from nothing. */
    set(on) { if (on !== this.on) { this.on = on; if (on) this.reset(); } }
    sample(v, kmh) {
        if (!this.on) return;
        this.received++;
        const n = needle(v); this.drive = n ? num(n[DRIVE]) : null; this.recup = n ? num(n[RECUP]) : null;
        if (this.drive !== null && this.drive !== BLANK && (this.driveMax === null || this.drive > this.driveMax)) this.driveMax = this.drive;
        if (this.recup !== null && this.recup !== BLANK && (this.recupMax === null || this.recup > this.recupMax)) this.recupMax = this.recup;
        if (n) this.remember(kmh);
        let s; try { s = JSON.stringify(v); } catch (e) { s = String(v); } this.raw = String(s).slice(0, RAW_MAX);
    }
    remember(kmh) {
        const now = [this.drive, this.recup], last = this.recent[this.recent.length - 1];
        if (last && last[0] === now[0] && last[1] === now[1]) return;
        if (last && !lost(last[0]) && lost(now[0])) {
            const v = typeof kmh === 'number' && isFinite(kmh) ? Math.round(kmh) : null, rank = (v !== null && v >= MOVING ? 1000 : 0) + last[0];
            this.goneCount++;
            if (!this.gone || rank >= this.gone.rank) this.gone = { rank, before: this.recent.slice(-TRAIL), drive: now[0], recup: now[1], kmh: v };
        }
        this.recent.push(now); if (this.recent.length > RECENT) this.recent.shift();
    }
    /** The mirror lamps' readings (reads asked, good answered, both counted since the app started) while on electricity. */
    lamps(electric, reads, good) {
        if (this.on && electric && this.seen) { this.lampReads += Math.max(0, reads - this.seen[0]); this.lampGood += Math.max(0, good - this.seen[1]); }
        this.seen = [reads, good];
    }
    status() { return { state: this.state, error: this.error, received: this.received, drive: this.drive, recup: this.recup, driveMax: this.driveMax, recupMax: this.recupMax, raw: this.raw, recent: this.recent.slice(), gone: this.gone, goneCount: this.goneCount, lampReads: this.lampReads, lampGood: this.lampGood }; }
}
module.exports = { ElectricCheck, IFACE, FIELD, DRIVE, RECUP, needle };
