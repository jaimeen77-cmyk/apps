'use strict';
// (1.6.11, the user) the square border and dark fill of the HUD alert badges, drawn or not. (1.7.12, the user) chosen for
// the danger alerts (with the engine warm-up) and the vehicle alerts each, under their own settings; hudBadgeBox, once the
// one switch for all, is the weather's (with its style) and what the two follow until they are chosen ('same').
// For the whole process: the worker sets it from the config, the phone's picture from its screen; the badges' keys carry
// it, so a change draws them once again.
const KEYS = { danger: 'hudDangerBox', car: 'hudCarAlertBox' };
let now = {};
/** Whether these badges have their box with this config. */
const has = (cfg, kind) => { const own = cfg[KEYS[kind]]; return (own === 'on' || own === 'off' ? own : cfg.hudBadgeBox) !== 'off'; };
function set(cfg) { now = { weather: has(cfg || {}, 'weather'), danger: has(cfg || {}, 'danger'), car: has(cfg || {}, 'car') }; }
const on = (kind) => now[kind] !== false;
/** The weather's box chosen (its style): the other two keep what they have. */
const weather = (cfg, v) => ({ hudBadgeBox: v, hudDangerBox: has(cfg, 'danger') ? 'on' : 'off', hudCarAlertBox: has(cfg, 'car') ? 'on' : 'off' });
module.exports = { KEYS, set, has, on, weather, key: (kind) => (on(kind) ? '' : '|bare') };
