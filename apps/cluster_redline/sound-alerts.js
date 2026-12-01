'use strict';
// The greetings' sounds (1.4.40, the user: the gong player plays; the welcome and the goodbye each get a sound, on / off
// and chosen; other alerts later): one of the car's own gongs (gong.js), played once when the greeting or the goodbye
// starts, not again while it shows, at most one every GAP_MS. greetSoundHello / greetSoundBye 'on' | 'off',
// greetSoundHelloId / greetSoundByeId requestGong's type value.
const GAP_MS = 1500, EVENTS = [['hello', 'greetSoundHello'], ['bye', 'greetSoundBye']];
class SoundAlerts {
    constructor(gong) { this.gong = gong; this.was = {}; this.lastAt = -Infinity; this.last = null; }
    /** on: {hello, bye} now (booleans); cfg: the settings; returns the event played or null. */
    tick(on, cfg, now) {
        let played = null;
        EVENTS.forEach(([ev, key]) => {
            const now1 = !!(on && on[ev]), rising = now1 && !this.was[ev]; this.was[ev] = now1;
            if (!rising || !cfg || cfg[key] !== 'on' || played || now - this.lastAt < GAP_MS || !this.gong) return;
            const v = typeof cfg[key + 'Id'] === 'number' ? cfg[key + 'Id'] : 0;
            this.gong.play(v, null, { alert: true }); this.lastAt = now; this.last = { event: ev, sound: v, at: now }; played = ev;
        });
        return played;
    }
    status() { return { last: this.last }; }
}
module.exports = { SoundAlerts, EVENTS, GAP_MS };
