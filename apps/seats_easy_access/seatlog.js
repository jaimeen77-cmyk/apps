'use strict';
// Seats 0.12.0 (the user, 2026-12-19: driver changed, ignition on - the car moved the seat to that driver's place - then
// the seat went forward, back again and stopped somewhere unrelated to M2; at the switch-off it stopped short of the exit
// position): seats.log in the app's data folder, so a drive shows which mover did what. One JSON line each, its time in
// ms (t) and as text (at):
//   state  what Comfort reports, when it changes: carOn, parked, easyExit, job, jobSeat, moving (axis), exitSaved
//   pos    the driver seat's counters as Comfort reports them (at most every 200 ms while they change)
//   send   each command sent to Comfort (not the status asks), with why
//   move / off   the ignition move's and the exit move's status and note, when they change
//   power  the head unit's power state (power.js), when it changes, with Comfort's carOn then
//   ignition  the power state counts for the ignition from here on (ignition.js)
//   belt   the seat belt value check (belt.js): the first values, then each change; beltCheck: on / off
//   driver the BMW profile read (a short part of its hash), when it changes or becomes stable
// 512 KB, then one older file (seats.log.1). The HUD Redline helper's QR log collection gives it (with Comfort's own
// comfort.log). Nothing personal: no names, no profile reference.
const fs = require('fs'), path = require('path');
const MAX = 512 * 1024, POS_MS = 200;

class SeatLog {
    constructor(dir, options) {
        const o = options || {};
        this.file = dir ? path.join(dir, 'seats.log') : null;
        this.now = o.now || Date.now;
        this.last = {}; this.posAt = 0; this.posKey = '';
    }
    /** 0.12.2 (the user: "a button to delete the old logs"): seats.log and its older part removed; the next change starts it */
    clear() {
        if (!this.file) return;
        [this.file, this.file + '.1'].forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* none */ } });
        this.last = {}; this.posKey = ''; this.posAt = 0;
    }
    write(kind, data) {
        if (!this.file) return;
        const t = this.now();
        const line = JSON.stringify(Object.assign({ t, at: new Date(t).toISOString(), k: kind }, data)) + '\n';
        try { if (fs.statSync(this.file).size > MAX) fs.renameSync(this.file, this.file + '.1'); } catch (e) { /* none yet */ }
        try { fs.appendFileSync(this.file, line, { mode: 0o644 }); } catch (e) { /* the folder not writable: no log */ }
    }
    /** a Comfort status (comfort.js stateOf): its changes */
    state(s) {
        if (!s) return;
        const keep = { carOn: s.carOn, parked: s.parked, easyExit: s.easyExit, job: s.job, jobSeat: s.jobSeat, moving: s.moving || null, exitSaved: s.exitSaved, exitRaw: s.exitRaw || null, keys: s.keys || null, doors: s.doors || null };
        const changed = {};
        Object.keys(keep).forEach((k) => { if (this.last[k] !== keep[k]) changed[k] = keep[k]; });
        if (Object.keys(changed).length) { Object.assign(this.last, keep); this.write('state', changed); }
        const key = JSON.stringify(s.pos || {});
        if (key !== this.posKey && this.now() - this.posAt >= POS_MS) { this.posKey = key; this.posAt = this.now(); this.write('pos', { pos: s.pos }); }
    }
    /** a status of the ignition move ('move') or the exit move ('off') */
    status(kind, status, note) {
        const k = kind + '|' + status + '|' + (note || '');
        if (this.last[kind] === k) return;
        this.last[kind] = k; this.write(kind, { status, note: note || '' });
    }
}
module.exports = { SeatLog, MAX };
