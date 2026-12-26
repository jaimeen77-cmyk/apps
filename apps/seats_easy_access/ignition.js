'use strict';
// Seats 0.20.0 (a G30 with ID6.5: Comfort says "off" with the ignition on too, so nothing ever moved; the head unit's own
// power state there, 2026-12-26: FULL_ON_USER_ON with the ignition on, ENTERTAINMENT_MODE_USER_.. once switched off):
// whose word counts for the ignition. Comfort's carOn, always, on every car where it was seen on even once (kept in
// drivers.json, ignition: 'comfort'). The power state (power.js) only on a car where Comfort never said on, and only once
// a drive proved both (ignition: 'power'): the power state on for HOLD_MS with Comfort saying off all along, and
// Comfort's "parked" seen going from true to false meanwhile, so Comfort does know there when the car rolls (every move
// needs it parked). Until then nothing changes: Comfort's word, nothing moves. Comfort on once: back to it for good.
//   on:  FULL_ON.. whatever its USER part (the driver may switch the display or the sound off while driving);
//   off: any other name, held for OFF_MS; names that tell nothing (unknown, invalid, init) and bare numbers are left out.
// No value read yet (the app just started): null, not known - no move may start from it.
const HOLD_MS = 30000, OFF_MS = 2000;

/** a power state's name -> true (ignition on), false (off) or null (tells nothing) */
function onOf(name) {
    if (typeof name !== 'string' || !/^[A-Z][A-Z0-9_]{3,}$/.test(name) || /UNKNOWN|INVALID|UNDEFINED|INIT/.test(name)) return null;
    return /^FULL_ON(_|$)/.test(name);
}

class Ignition {
    /** prefs: { ignition(), setIgnition('comfort' | 'power') } (drivers.js) */
    constructor(prefs, options) {
        const o = options || {};
        this.prefs = prefs; this.now = o.now || Date.now;
        this.onChange = o.onChange || (() => {});   // the power state's word changed
        this.onAdopt = o.onAdopt || (() => {});     // from now on the power state's word counts
        this.on = null; this.onAt = 0; this.offTimer = null; this.parked = null; this.rolled = false;
    }
    byPower() { return this.prefs.ignition() === 'power'; }
    /** the power state is on while Comfort says off, not proved by a drive yet (for the screen) */
    unproved() { return this.prefs.ignition() === null && this.on === true; }
    power(name) {
        const v = onOf(name);
        if (v === null) return;
        if (v) {
            clearTimeout(this.offTimer); this.offTimer = null;
            if (this.on !== true) { this.on = true; this.onAt = this.now(); this.rolled = false; this.onChange(); }
        } else if (this.on === null) { this.on = false; this.onChange(); }
        else if (this.on && !this.offTimer) {
            this.offTimer = setTimeout(() => { this.offTimer = null; this.on = false; this.onChange(); }, OFF_MS);
            if (this.offTimer.unref) this.offTimer.unref();
        }
    }
    /** a status of Comfort's: its carOn, or the power state's word in its place (null: not known) */
    carOn(comfortOn, parked) {
        const was = this.prefs.ignition();
        if (comfortOn) { if (was !== 'comfort') this.prefs.setIgnition('comfort'); return true; }
        if (was === 'comfort') return false;
        if (was === null) {
            if (this.on && this.parked === true && !parked) this.rolled = true;
            this.parked = parked;
            if (!this.on || !this.rolled || this.offTimer || this.now() - this.onAt < HOLD_MS) return false;
            this.prefs.setIgnition('power'); this.onAdopt();
        }
        return this.on;
    }
    /** Comfort's link lost: "parked" starts over */
    lost() { this.parked = null; }
    close() { clearTimeout(this.offTimer); this.offTimer = null; }
}
module.exports = { Ignition, onOf, HOLD_MS, OFF_MS };
