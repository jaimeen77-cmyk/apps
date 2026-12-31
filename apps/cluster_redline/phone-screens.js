'use strict';
// (1.6.98, the user: "keep up to six HUD screens on the phone, a button in the car takes one over, also in Favorites, in BC mode
// and for each drive mode; only while the phone app and the car are connected; the small and the large HUD kept apart")
// A saved screen is {id, name, small, savedAt, values}: every setting of the HUD's look, its places and what is on, nothing
// else (keys). The phone app 1.13 makes them with this app's own code (native/hud-message/web) and the helper (0.15.15,
// screens.js) hands them on; every value is checked here again before it is used. (1.7.25, the user) up to eight.
const D = require('./display-config'), MF = require('./mode-fav');
const MOST = 8, LONG = 20000;
// the stock ACC area's place: one for the car, set in the car. (1.7.79, the user) a screen from the phone never moves it (fitted), also one
// an app of 1.14 to 1.57 put it in; the phone app shows the car's
const ACC = ['hudAccOffsetX', 'hudAccOffsetY', 'hudAccScale', 'hudAccScaleX', 'hudAccScaleY'];
// (1.7.0, the user: "set all of it in the phone app") the features' limits: in a screen only when chosen there, else the car's
// (1.7.58, the user: "in the phone app too") on the hour (hour-chime.js), the same way; the sound's number
// is chosen in the car alone, where it is heard (the user)
const HOUR = ['hourClock', 'soundHour'];
const LIMITS = ['hudTpmsUnit', 'hudTpmsLow', 'hudIceTemp', 'hudIceColdTemp', 'hudRestHours', 'hudRestRepeat', 'hudBatteryLow', 'hudWarmOil', 'hudWarmRpm', 'hudLaneSensitivity', 'navThen', 'navReroute'].concat(HOUR);
// kept as one text, not among the defaults. arrangeWas: what a feature switched off was set to, brought back with it
const TEXTS = ['hudRlLayouts', 'arrangeWas'];
const MORE = ['calmTone', 'linkTel', 'linkKakao', 'linkSms'].concat(ACC, LIMITS);   // link...: Phone call / message, switched on HUD arrangement
// not the HUD's look: kept as set in each car (limits, units, sources, what the car's own signals need, checks)
const OWN = /^(hudCarCams|hudRoadAlerts|hudHideWaze|hudAnimation|hudTrafficMode|navShare|navProbeLog|navProbeReset95)$|LayoutSlot\d$/;
/** The settings a saved screen holds, from the schema and the defaults. */
function keys(schema, defaults) { return Array.from(new Set(schema.map((s) => s.key).concat(Object.keys(defaults), TEXTS))).filter((k) => (TEXTS.indexOf(k) >= 0 || MF.mine('hud', k) || MORE.indexOf(k) >= 0) && !OWN.test(k)); }
/** A place or a size: only right on a HUD of the same size. */
const isPlace = (k) => /(OffsetX|OffsetY|Scale|ScaleX|ScaleY)$/.test(k) || k === 'hudRlLayouts' || k === 'hudCarAlertSize' || k === 'hudMsgText';
/** The values of a screen now. get: a setting's value; never set: its default. */
function valuesOf(list, get, defaultOf) { const out = {}; list.forEach((k) => { const v = get(k), x = v !== undefined ? v : TEXTS.indexOf(k) >= 0 ? '{}' : defaultOf(k); if (x !== undefined) out[k] = x; }); return out; }
/** Only the keys, kinds and values this app knows; null when it is no screen. choices: {key: [value]} of the schema. */
function checkValues(values, list, defaultOf, choices) {
    if (!values || typeof values !== 'object') return null; const out = {}; let n = 0;
    list.forEach((k) => {
        const x = values[k], t = TEXTS.indexOf(k) >= 0 ? 'string' : typeof defaultOf(k); if (x === undefined || typeof x !== t) return;
        if (t === 'number' && (!isFinite(x) || Math.abs(x) > (LIMITS.indexOf(k) >= 0 ? 9000 : 2000) || isPlace(k) && /Scale[XY]?$|Size$|Text$/.test(k) && (x < 10 || x > 400))) return;
        if (t === 'string' && x.length > LONG || choices && choices[k] && choices[k].indexOf(x) < 0) return;
        if (k === 'arrangeWas') { const w = wasOf(x); if (w !== null) out[k] = w; return; }
        if (k === 'hudRlLayouts') { const l = layouts(x, list); if (l === null) return; out[k] = l; n++; return; }
        out[k] = x; n++;
    });
    if (!n || !/^(own|rl-[a-z0-9]{1,20})$/.test(out.hudDesign || '')) return null;
    // from an app before the cut-in and the pedestrian alert (1.6.119): with every danger alert it knew off, these are off too
    if (list.indexOf('hudCutin') >= 0 && out.hudCutin === undefined && out.hudVru === undefined && DANGER.every((k) => out[k] === 'off')) out.hudCutin = out.hudVru = 'off';
    // a choice this app does not have: its own word for it, as for a stored setting (not the numbers: the largest size is the HUD's)
    if (out.hudTpmsUnit === undefined || out.hudTpmsLow === undefined) { delete out.hudTpmsUnit; delete out.hudTpmsLow; }   // a pressure only with its unit
    const known = require('./policy').settings(out); LIMITS.forEach((k) => { if (out[k] !== undefined) out[k] = known[k]; }); Object.keys(out).forEach((k) => { if (typeof out[k] === 'string' && k !== 'hudDesign' && TEXTS.indexOf(k) < 0 && typeof known[k] === 'string') out[k] = known[k]; });
    return out;
}
const DANGER = ['hudTpms', 'hudIce', 'hudIceCold', 'hudRest', 'hudBattery'];
// what the features switched off were set to: only the settings they are switched with, as short words
function wasOf(text) {
    let v = null; try { v = JSON.parse(text || '{}'); } catch (e) {} if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const { SWITCH } = require('./arrange-boxes'), out = {};
    Object.keys(SWITCH).forEach((n) => { const o = Object.prototype.hasOwnProperty.call(v, n) ? v[n] : null; if (!o || typeof o !== 'object') return; const w = {}; SWITCH[n].forEach((k) => { if (typeof o[k] === 'string' && /^[a-z+]{1,20}$/.test(o[k])) w[k] = o[k]; }); if (Object.keys(w).length) out[n] = w; });
    return JSON.stringify(out);
}
// the places each layout keeps, in one text: only places, as numbers and switches
function layouts(text) {
    let v = null; try { v = JSON.parse(text || '{}'); } catch (e) {} if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const out = {};
    Object.keys(v).slice(0, 60).forEach((n) => { const o = v[n]; if (!/^[\w-]{1,30}$/.test(n) || !o || typeof o !== 'object') return; const w = {};
        Object.keys(o).forEach((k) => { if (/^hud\w+(OffsetX|OffsetY|WidthScale|HeightScale|Hidden)$/.test(k) && (typeof o[k] === 'boolean' || typeof o[k] === 'number' && isFinite(o[k]) && Math.abs(o[k]) <= 2000)) w[k] = o[k]; }); if (Object.keys(w).length) out[n] = w; });
    return JSON.stringify(out);
}
function choicesOf(schema) { const c = {}; schema.forEach((s) => { if (Array.isArray(s.options)) c[s.key] = s.options.map((o) => o[0]); }); if (c.navColor) c.navColor = c.navColor.concat(D.NAV_COLOR_NAMES); return c; }   // (1.7.0) the arrow's later colours are not in app.json
/** The phone's list as this app may use it. */
function checkList(raw, list, defaultOf, choices) {
    return (Array.isArray(raw) ? raw : []).slice(0, MOST).map((s) => { const values = s && checkValues(s.values, list, defaultOf, choices); return values ? { id: String(s.id || ''), name: String(s.name || '').slice(0, 24), small: s.small === true, savedAt: Number(s.savedAt) || 0, values } : null; }).filter(Boolean);
}
/** For a HUD of this size: without the car's own stock ACC area, and a screen made for the other one without its places and sizes. */
function fitted(screen, small) { const v = Object.assign({}, screen.values); ACC.forEach((k) => { delete v[k]; }); if (screen.small !== !!small) Object.keys(v).forEach((k) => { if (isPlace(k)) delete v[k]; }); return v; }
/** What a BC page or a drive mode's own screen keeps of it: the layout, its readouts and places; never the features. */
function screenOf(values) {
    const layout = {}; Object.keys(values).forEach((k) => { if (k.indexOf('hud') === 0 && k !== 'hudRlLayouts' && D.layoutKey(k)) layout[k] = values[k]; }); D.SWITCHES.hud.forEach((k) => { layout[k] = values[k] !== false; });
    return Object.assign({ design: values.hudDesign, aux: values.hudAuxConfig, alert: values.hudAlertStyle, layout }, D.lookOf({ design: values.hudDesign, look: values.musicLook }));
}
/** A short text that differs when the values do. */
function versionOf(text) { let a = 5381, b = 52711; for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = a * 33 ^ c | 0; b = b * 31 + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + text.length.toString(36); }

const SETTLE_MS = 20000, SEND_MS = 2000, FRESH_MS = 3000;
/** The background app's side: the phone's list from the helper, and the car's screen to it. */
class PhoneScreens {
    // send(object): to the helper; list, defaultOf, choices as above
    constructor(send, list, defaultOf, choices, app) { this.send = send; this.keys = list; this.defaultOf = defaultOf; this.choices = choices; this.app = app; this.v = null; this.list = []; this.on = false; this.askedAt = -Infinity; this.sentAt = -Infinity; this.mine = null; this.config = null; this.small = null; this.diesel = false; this.linkedAt = null; }
    event(m) { this.v = String(m.v || ''); this.list = checkList(m.list, this.keys, this.defaultOf, this.choices); }
    /** Each frame's end, cheap: st: the helper's word ({on, v, now}) and its age, config: what the HUD shows now, small: the
     *  smaller HUD, diesel (1.7.16): a diesel car, which the phone app remembers, stored(key): the places each layout keeps and what was switched off (not among the settings the background app reads), linked: the display service is connected (its size is only sure some seconds after). */
    tick(at, st, age, config, small, linked, stored, diesel) {
        if (!linked) this.linkedAt = null; else if (this.linkedAt === null) this.linkedAt = at;
        this.on = !!(st && st.on && age <= FRESH_MS && st.v === this.v);
        if (!st || age > FRESH_MS) return; if (st.v === null || st.v === undefined) { if (this.v !== null && !st.on) { this.v = null; this.list = []; } return; }
        if (st.v !== this.v && at - this.askedAt >= 1000) { this.askedAt = at; this.send({ t: 'screensGet' }); }
        // the size not sure yet: nothing said, so that the phone never takes the large HUD for the small one's
        if (this.linkedAt === null || !small && at - this.linkedAt < SETTLE_MS) return;
        if (this.config !== config || this.small !== !!small || this.diesel !== !!diesel) { if (at - this.sentAt < SEND_MS) return; this.config = config; this.small = !!small; this.diesel = !!diesel; const values = valuesOf(this.keys, (k) => (TEXTS.indexOf(k) >= 0 ? stored && stored(k) || '{}' : config[k]), this.defaultOf); this.mine = { v: versionOf(JSON.stringify([this.small, values].concat(this.diesel ? ['diesel'] : []))), values }; }
        if (this.mine && st.now !== this.mine.v && at - this.sentAt >= SEND_MS) { this.sentAt = at; this.send({ t: 'screenNow', v: this.mine.v, small: this.small, app: this.app, values: this.mine.values, diesel: this.diesel }); }
    }
    status() { return { on: this.on, list: this.on ? this.list : [] }; }
}
module.exports = { MOST, ACC, HOUR, LIMITS, TEXTS, wasOf, keys, isPlace, valuesOf, checkValues, choicesOf, checkList, fitted, screenOf, versionOf, PhoneScreens, SETTLE_MS };
