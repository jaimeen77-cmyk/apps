'use strict';
// (1.6.99, the user: "taken over from the phone in BC mode it comes as it was made, the features' settings too, and is kept and
// shown like that; the other BC pages have the features where they were, like a drive mode with a favourite") a BC page of the
// HUD may keep its own features: page.features = {v: {setting: value}, places}. Only what differs from the default is written
// down. While the HUD follows the BC button and is on that page, they are laid over the settings the HUD is drawn with (as
// mode-fav.js does for a favourite); nothing is written, so every other page and mode has the common ones.
// (1.7.4, the user: "every mode takes the features along when it is set up and keeps them; the BC pages too") every page and every
// drive mode's own screen keeps the features as they are when it is saved in the car: screen.features of hudModeSetup, the same form.
// One saved before has none and shows the common ones until it is saved again.
const D = require('./display-config'), presence = require('./preview-presence'), PS = require('./phone-screens'), BC = require('./bc-follow'), { ModeOwn, layoutKeys, overOk } = require('./mode-own');
// the layout's own, kept in the page's design, aux, alert, look and layout
const LAYOUT = /^(hudDesign|hudAuxConfig|hudAlertStyle|hudRlLayouts|musicLook|arrangeWas)$/;
// (1.7.0) not in a page's features before: the common ones there, never the default
const SINCE = PS.LIMITS.concat('hudCutin', 'hudVru', 'hudWarmShow', 'hudPdcClear', 'hudDoorClear', 'hudDangerClear', 'hudDangerHides', 'hudDangerBox', 'hudCarAlertBox', 'hudDpf', 'hudDpfShow');
/** The settings a page's own features are made of. Not the stock ACC area's place: one for the car, the same on every page. */
function keys(schema, defaults) { return PS.keys(schema, defaults).filter((k) => !LAYOUT.test(k) && PS.ACC.indexOf(k) < 0 && !D.layoutKey(k)); }
/** What the page keeps of a screen's values. places false: made for the other HUD size, the common places and sizes stay.
 *  left: the settings it does not hold (a screen of an older phone app, a limit left to the car), the common ones there; 'limits': just those. */
function pack(values, list, defaultOf, places, left) {
    const v = {}; list.forEach((k) => { const x = values[k]; if (x === undefined || left && left.indexOf(k) >= 0 || !places && PS.isPlace(k) || x === defaultOf(k)) return; v[k] = x; });
    const own = places ? { v } : { v, places: false }; own.set = SET; own.left = left && left.length === PS.LIMITS.length && left.every((k) => PS.LIMITS.indexOf(k) >= 0) ? 'limits' : left || []; if (values.arrangeWas && values.arrangeWas !== '{}') own.was = values.arrangeWas; return own;
}
// (1.7.11) set: which settings the page could hold when it was saved; one from before is left to the common ones, not taken for its default
const SET = 4, NEW = ['navThen', 'navReroute'], FOLLOW = ['hudZoomMap', 'hudZoomMapSize', 'hudZoomMapAt', 'hudZoomMapNear'].concat(PS.HOUR);   // (1.7.46) 3: the turn zoom map; (1.7.58) 4: on the hour
// (1.7.46, the user: "the BC mode and the like follow all modes' common for its details, not for the place; what the phone app
// sets goes along") FOLLOW: left to the common ones by a screen set up in the car, until it is switched there itself. A screen
// taken over from the phone has its own; its place is every screen's own
const leftOf = (own) => (own.left === 'limits' ? PS.LIMITS : Array.isArray(own.left) ? own.left : SINCE).concat(own.set >= 2 ? [] : NEW, own.set >= 3 ? [] : FOLLOW, own.set >= SET ? [] : PS.HOUR).filter((k) => !(own.v && own.v[k] !== undefined));
/** The settings a page's own features stand for: the ones at their default too, not those it leaves to the common ones. */
function unpack(own, list, defaultOf) {
    const v = own && own.v && typeof own.v === 'object' ? own.v : {}, out = {}, left = leftOf(own);
    list.forEach((k) => { if (left.indexOf(k) >= 0 || own.places === false && PS.isPlace(k)) return; const d = defaultOf(k), x = typeof v[k] === typeof d ? v[k] : d; if (x !== undefined) out[k] = x; });
    return out;
}
const featuresOf = (o) => (o && o.features && typeof o.features === 'object' ? o.features : null), ownOf = (setup) => (setup && setup.kind === 'redline' ? featuresOf(setup) : null);
/** The own features of the screen the HUD's drive mode has for itself, or null. */
function modeOwn(cfg, mode) { const e = D.modeEntry(cfg, 'hud', mode); return e.out === 'redline' ? featuresOf(e.screen) : null; }
/** What the HUD's drive mode has different from the common screen (mode-own.js), or null: none, or a whole screen of its own. */
function modeOver(cfg, mode) { const e = D.modeEntry(cfg, 'hud', mode); return e.out === 'redline' && !e.screen ? overOk(e.over) : null; }
/** The features of the page in step (the settings, the BC pages counted), or null. */
function now(get) {
    const text = get('bcHudPages'); if (typeof text !== 'string' || text.indexOf('"features"') < 0) return null;
    const hmi = get('bcHmi') === 'ID8' ? 'ID8' : 'ID7', list = BC.PAGES[hmi], i = Math.max(0, Math.min(list.length - 1, Number(get('bcIndex')) || 0));
    return ownOf(BC.pagesOf(text, hmi, 'hud')[list[i][0]]);
}
/** The background app's settings for the BC page or the drive mode now. */
class PageFeatures {
    // o: { schema(), defaults, settings(raw) }
    constructor(o) { this.o = o; this.list = null; this.of = null; this.mode = null; this.memo = null; this.modes = null; this.on = false; }
    // which settings, read once a page has its own
    read() {
        if (!this.list) { const schema = this.o.schema(); this.list = keys(schema, this.o.defaults); this.of = Object.assign({}, this.o.defaults); schema.forEach((s) => { if (s.default !== undefined) this.of[s.key] = s.default; }); this.own = new ModeOwn(layoutKeys(schema, this.o.defaults), this.list, (k) => this.of[k]); }
    }
    lay(raw, own) { this.read(); return Object.assign({}, raw, unpack(own, this.list, (k) => this.of[k])); }
    layOver(raw, over) { this.read(); return this.own.lay(raw, over);
    }
    /** raw: the settings as stored, base: the same normalised. {raw, base} themselves while the page or the mode has the common features. */
    use(raw, base, mode) {
        if (mode) this.mode = mode;   // the mode not heard for a moment: the last one
        this.on = false; const same = { raw, base };
        const said = (k, word) => typeof raw[k] === 'string' && raw[k].indexOf(word) >= 0, has = (k) => said(k, '"features"');
        const over = said('hudModeSetup', '"over"') ? modeOver(base, this.mode) : null, mine = over || (has('hudModeSetup') ? modeOwn(base, this.mode) : null);
        if (!mine && (!has('bcHudPages') || !D.bcModeNow(base, this.mode, 'Hud'))) return same;
        // being set on the settings screen: what is set there shows
        const pv = base.layoutPreview && presence.fresh() ? D.layoutPreview(base) : null; if (pv && pv.display !== 'cluster') return same;
        if (mine) {
            const e = raw.bcEditBefore ? BC.parse(raw.bcEditBefore, null) : null; if (e && e.display === 'hud') return same;
            // kept for each group: Sport and Comfort by turns make nothing anew
            if (!this.modes || this.modes.base !== base) this.modes = { base, of: {} };
            const g = D.modeEntry(base, 'hud', this.mode).group; if (!this.modes.of[g]) { const r = over ? this.layOver(raw, over) : this.lay(raw, mine); this.modes.of[g] = { raw: r, base: this.o.settings(r) }; }
            this.on = true; return this.modes.of[g];
        }
        if (!this.memo || this.memo.base !== base) {
            const e = raw.bcEditBefore ? BC.parse(raw.bcEditBefore, null) : null, own = e && e.display === 'hud' ? null : now((k) => raw[k]);
            const r = own && this.lay(raw, own); this.memo = { base, v: r ? { raw: r, base: this.o.settings(r) } : null };
        }
        if (!this.memo.v) return same; this.on = true; return this.memo.v;
    }
}
module.exports = { FOLLOW, PageFeatures, keys, pack, unpack, leftOf, ownOf, featuresOf, modeOwn, modeOver, now };
