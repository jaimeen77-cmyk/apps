'use strict';
// (1.8.11, the user: the alerts of an engine start, tyre pressure, ice, cold tyres, warm-up and battery, came at auto
// start-stop restarts too; "a car with Comfort goes by carOn") whether a stop of the engine was a switch-off. carOn stays on
// through auto start-stop (comfort-power.js). Each alert keeps its own way, the length of the stop, where this tells null:
// without Comfort, with it lost during the stop, or on a car where carOn is not on while driving: 5 minutes (the user; 1 before).
class DriveStart {
    constructor() { this.sure = false; this.off = false; }
    /** Each frame, before the alerts. running: the car is driven (the engine, or on electricity); power: carOn, null when not
     *  known. true: switched off since it last ran, false: not, null: not known. The frame it runs again still tells of the stop. */
    tick(running, power) {
        if (!running) { if (power === false) this.off = true; else if (power !== true) this.sure = false; }
        const v = this.sure ? this.off : null;
        if (running) { this.sure = power === true; this.off = false; }
        return v;
    }
}
/** A stop that ends the drive: by carOn where known (off: DriveStart.tick()'s), else once it is ms long. */
const ended = (off, since, now, ms) => (typeof off === 'boolean' ? off : now - since >= ms);
module.exports = { DriveStart, ended };
