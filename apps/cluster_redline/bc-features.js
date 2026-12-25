'use strict';
// (1.6.99, the user: "taken over from the phone in BC mode it comes as it was made, the features' settings too, and is kept and
// shown like that; the other BC pages have the features where they were, like a drive mode with a favourite") a BC page of the
// HUD may keep its own features: page.features = {v: {setting: value}, places}. Only what differs from the default is written
// down. While the HUD follows the BC button and is on that page, they are laid over the settings the HUD is drawn with (as
// mode-fav.js does for a favourite); nothing is written, so every other page and mode has the common ones.
const D = require('./display-config'), presence = require('./preview-presence'), PS = require('./phone-screens'), BC = require('./bc-follow');
// the layout's own, kept in the page's design, aux, alert, look and layout
const LAYOUT = /^(hudDesign|hudAuxConfig|hudAlertStyle|hudRlLayouts|musicLook)$/;
/** The settings a page's own features are made of. Not the stock ACC area's place: one for the car, the same on every page. */
function keys(schema, defaults) { return PS.keys(schema, defaults).filter((k) => !LAYOUT.test(k) && PS.ACC.indexOf(k) < 0 && !D.layoutKey(k)); }
/** What the page keeps of a screen's values. places false: made for the other HUD size, the common places and sizes stay. */
function pack(values, list, defaultOf, places) {
    const v = {}; list.forEach((k) => { const x = values[k]; if (x === undefined || !places && PS.isPlace(k) || x === defaultOf(k)) return; v[k] = x; });
    return places ? { v } : { v, places: false };
}
/** The settings a page's own features stand for: the ones at their default too. */
function unpack(own, list, defaultOf) {
    const v = own && own.v && typeof own.v === 'object' ? own.v : {}, out = {};
    list.forEach((k) => { if (own.places === false && PS.isPlace(k)) return; const d = defaultOf(k), x = typeof v[k] === typeof d ? v[k] : d; if (x !== undefined) out[k] = x; });
    return out;
}
const ownOf = (setup) => (setup && setup.kind === 'redline' && setup.features && typeof setup.features === 'object' ? setup.features : null);
/** The features of the page in step (the settings, the BC pages counted), or null. */
function now(get) {
    const text = get('bcHudPages'); if (typeof text !== 'string' || text.indexOf('"features"') < 0) return null;
    const hmi = get('bcHmi') === 'ID8' ? 'ID8' : 'ID7', list = BC.PAGES[hmi], i = Math.max(0, Math.min(list.length - 1, Number(get('bcIndex')) || 0));
    return ownOf(BC.pagesOf(text, hmi, 'hud')[list[i][0]]);
}
/** The background app's settings for the BC page now. */
class PageFeatures {
    // o: { schema(), defaults, settings(raw) }
    constructor(o) { this.o = o; this.list = null; this.of = null; this.mode = null; this.memo = null; this.on = false; }
    // which settings, read once a page has its own
    lay(raw, own) {
        if (!this.list) { const schema = this.o.schema(); this.list = keys(schema, this.o.defaults); this.of = Object.assign({}, this.o.defaults); schema.forEach((s) => { if (s.default !== undefined) this.of[s.key] = s.default; }); }
        return Object.assign({}, raw, unpack(own, this.list, (k) => this.of[k]));
    }
    /** raw: the settings as stored, base: the same normalised. {raw, base} themselves while the page has the common features. */
    use(raw, base, mode) {
        if (mode) this.mode = mode;   // the mode not heard for a moment: the last one
        this.on = false; const same = { raw, base };
        if (typeof raw.bcHudPages !== 'string' || raw.bcHudPages.indexOf('"features"') < 0 || !D.bcModeNow(base, this.mode, 'Hud')) return same;
        // being set on the settings screen: what is set there shows
        const pv = base.layoutPreview && presence.fresh() ? D.layoutPreview(base) : null; if (pv && pv.display !== 'cluster') return same;
        if (!this.memo || this.memo.base !== base) {
            const e = raw.bcEditBefore ? BC.parse(raw.bcEditBefore, null) : null, own = e && e.display === 'hud' ? null : now((k) => raw[k]);
            const r = own && this.lay(raw, own); this.memo = { base, v: r ? { raw: r, base: this.o.settings(r) } : null };
        }
        if (!this.memo.v) return same; this.on = true; return this.memo.v;
    }
}
module.exports = { PageFeatures, keys, pack, unpack, ownOf, now };
