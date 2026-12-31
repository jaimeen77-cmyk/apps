'use strict';
// (1.7.58, the user) On the hour: a clock that is on the HUD or the cluster (a layout's own or the Clock readout) is drawn in
// its own colour for the hour's first minute, and, when chosen, one of the car's sounds plays once (sound-alerts.js 'hour').
// The hour is the shown clock's (Clock time setting). The colour is none of the warnings' (red, amber) nor the cold blue.
const SOUND_MS = 10000, GAP_MS = 60000;
const HOUR = '#35f08a', HOUR_DARK = [0, 122, 62, 255];   // HOUR_DARK: on the Classic dial's cream face
function partsOf(cfg, wall) {
    const d = new Date(wall), z = cfg.clockZone === 'utc9' ? new Date(wall + 9 * 3600000) : null;
    return z ? { h: z.getUTCHours(), m: z.getUTCMinutes(), s: z.getUTCSeconds() } : { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() };
}
class HourChime {
    constructor() { this.last = null; this.soundUntil = null; }
    /** wall: Date.now(). {colour: the hour's first minute and the colour is on; sound: the 10 s after the hour turned while
     *  this ran} (not when the app starts just after the hour, nor when the car's clock is set). */
    tick(cfg, wall) {
        const p = partsOf(cfg, wall), l = this.last; this.last = { wall, h: p.h };
        const went = l ? wall - l.wall : -1;
        if (went < 0 || went > GAP_MS) this.soundUntil = null;
        else if (l.h !== p.h && p.m === 0) this.soundUntil = wall + SOUND_MS;
        if (this.soundUntil !== null && wall >= this.soundUntil) this.soundUntil = null;
        return { colour: p.m === 0 && cfg.hourClock !== 'off', sound: this.soundUntil !== null };
    }
}
module.exports = { HourChime, HOUR, HOUR_DARK };
