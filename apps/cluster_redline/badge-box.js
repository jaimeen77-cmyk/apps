'use strict';
// (1.6.11, the user) Basic → Alerts → Badge box and background: the square border and dark fill of the HUD alert badges
// (weather, the danger alerts, engine warm-up, the vehicle alerts) drawn or not. One switch for the whole process: the
// worker sets it from the config each tick, the settings preview from its choice; the badges' keys carry it, so a
// change draws them once again.
let on = true;
function set(v) { on = v !== 'off'; }
module.exports = { set, on: () => on, key: () => (on ? '' : '|bare') };
