'use strict';
// (1.6.92, a plug-in hybrid driver of the cafe: the blind spot warning never came while driving on electricity) Is the car
// being driven? For a petrol or diesel car the engine running says so. An eDrive car (the plug-in hybrid vehicle preset)
// drives with its engine off: there a fresh engine speed of 0 counts too, from the moment the car moves until it has
// stood HOLD_MS (traffic lights, a short jam). So a parked car's control units are still left alone: standing with the
// engine off, or with no engine speed coming any more (the car switched off), is not driving.
const MOVING_KMH = 3, HOLD_MS = 180000;
class ElectricDrive {
    constructor() { this.movedAt = null; }
    /** True while driven. hybrid: the eDrive preset; engineOn: the engine runs now; rpmFresh: an engine speed (0 too) has
     *  just come; speed: km/h, or null when not known (a car may send none while it stands). */
    tick(now, hybrid, engineOn, rpmFresh, speed) {
        if (!hybrid || !rpmFresh) this.movedAt = null;
        else if (typeof speed === 'number' && speed >= MOVING_KMH) this.movedAt = now;
        return engineOn || this.movedAt !== null && now - this.movedAt < HOLD_MS;
    }
}
module.exports = { ElectricDrive, MOVING_KMH, HOLD_MS };
