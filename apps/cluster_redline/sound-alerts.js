'use strict';
// The greetings' and the alerts' sounds (1.4.40 the greetings; 1.4.41 the alerts, the user's choice of the car's own
// gongs, gong.js): each event on / off (<key> 'on' | 'off') with its sound (<key>Id, requestGong's type value). An event
// plays once as it starts (not again while it lasts); the door one repeats every REPEAT_MS while it lasts. At most one
// sound every GAP_MS, the first in EVENTS winning. A sound comes only with its own warning: off with the warning off.
const GAP_MS = 1500;
const EVENTS = [['hello', 'greetSoundHello'], ['bye', 'greetSoundBye'], ['door', 'soundDoor', 5000], ['vru', 'soundVru'], ['cutin', 'soundCutin'],
    ['blind', 'soundBlind'], ['headway', 'soundHeadway'], ['lane', 'soundLane'], ['light', 'soundLightGo'], ['lead', 'soundLeadGo'],
    // (1.6.8) the danger alerts, once as each shows
    ['tpms', 'soundTpms'], ['ice', 'soundIce'], ['rest', 'soundRest'], ['battery', 'soundBattery'],
    // (1.7.58) on the hour (hour-chime.js), after every warning
    ['hour', 'soundHour']];
class SoundAlerts {
    constructor(gong) { this.gong = gong; this.was = {}; this.lastAt = -Infinity; this.last = null; this.evAt = {}; this.pend = {}; }
    /** on: {event: boolean now}; cfg: the settings; returns the event played or null. A sound held back by GAP_MS plays
     *  once the gap is over, while its event still lasts. */
    tick(on, cfg, now) {
        let played = null;
        EVENTS.forEach(([ev, key, repeat]) => {
            const now1 = !!(on && on[ev]), rising = now1 && !this.was[ev]; this.was[ev] = now1;
            if (!now1) { this.evAt[ev] = null; this.pend[ev] = false; return; }
            if (rising || repeat && this.evAt[ev] !== null && now - this.evAt[ev] >= repeat) this.pend[ev] = true;
            if (!this.pend[ev] || !cfg || cfg[key] !== 'on' || played || now - this.lastAt < GAP_MS || !this.gong) return;
            const v = typeof cfg[key + 'Id'] === 'number' ? cfg[key + 'Id'] : 0;
            this.gong.play(v, null, { alert: true }); this.lastAt = now; this.evAt[ev] = now; this.pend[ev] = false; this.last = { event: ev, sound: v, at: now }; played = ev;
        });
        return played;
    }
    status() { return { last: this.last }; }
}
module.exports = { SoundAlerts, EVENTS, GAP_MS };
