'use strict';
// What a drive mode of the HUD has that the screen all modes share has not. (1.7.26, the user: a mode set up by itself is wholly
// apart) a mode is kept whole now, in hudModeSetup[group].screen, and follows nothing. 1.7.9 to 1.7.25 kept only what differs from
// the common screen, hudModeSetup[group].over = {at, d, v}; it is still shown until the settings are opened once, which keep it
// whole as it shows then (settings-deco.js modesApart):
//   v   the settings that differ {key: value} (null: one without a value, at its default)
//   d   1: another layout than the common one, so all of its own places and sizes are in v (the ones left out at their default)
//   at  the common layout the places in v were set on: they are laid over that layout only
// Everything else followed the common screen.
const D = require('./display-config');
const PLACE = /^(.*?)(OffsetX|OffsetY|WidthScale|HeightScale|ScaleX|ScaleY|Scale)$/, AUX = 'hudAuxConfig', WAS = 'arrangeWas', LOOK = 'musicLook';
const styleOf = (design, alert) => (!design || design === 'own' ? 'own|' + (alert === 'circle' ? 'circle' : 'bar') : design);
const overOk = (o) => (o && typeof o === 'object' && o.v && typeof o.v === 'object' ? o : null);
/** The layout's settings: every place, size and shown switch of the HUD's layout. The M mark's own three are worked out from hudRlMarkHidden. */
function layoutKeys(schema, defaults) { return Array.from(new Set(schema.map((s) => s.key).concat(Object.keys(defaults), D.SWITCHES.hud))).filter((k) => k.indexOf('hud') === 0 && D.layoutKey(k) && !/^hudMark(Top|Bottom)?Hidden$/.test(k)); }
/** A setting as it stands: one never set at its default ({of}(key)); a Redline part's height never set is its width. */
function valueOf(get, k, of) {
    const x = get(k); if (D.SWITCHES.hud.indexOf(k) >= 0 || D.SWITCHES.cluster.indexOf(k) >= 0) return x !== false;
    if (x !== undefined && x !== null) return x;
    if (/^(hud|cluster)Rl[A-Za-z]+HeightScale$/.test(k)) return valueOf(get, k.replace('HeightScale', 'WidthScale'), of);
    return k === WAS || /RlLayouts$/.test(k) ? '{}' : of(k);
}
class ModeOwn {
    // layout, feats: the keys of the layout and of the features (bc-features.js keys); defaultOf(key)
    constructor(layout, feats, defaultOf) { this.layout = layout; this.feats = feats; this.of = defaultOf; this.known = new Set(feats.concat(AUX, WAS)); this.places = new Set(layout.concat(LOOK)); }
    value(get, k) { return valueOf(get, k, this.of); }
    style(get) { return styleOf(get('hudDesign'), get('hudAlertStyle')); }
    // the keys of a list that differ, a place or size with all the others of its part
    differing(list, a, b) {
        const part = (k) => { const m = PLACE.exec(k); return m && m[1]; }, off = new Set(list.filter((k) => a(k) !== b(k))), parts = new Set(Array.from(off, part).filter(Boolean));
        return list.filter((k) => off.has(k) || parts.has(part(k)));
    }
    /** What a mode keeps, or null: the same as the common screen. now, common: get(key); prev: what it kept, start: get(key) as this
     *  setup began (what was its own and is not touched stays its own, also where the common screen has become the same). */
    keep(now, common, prev, start) {
        const n = (k) => this.value(now, k), c = (k) => this.value(common, k), s = start ? (k) => this.value(start, k) : null, style = this.style(now), base = this.style(common), old = overOk(prev);
        const still = (k) => !!old && !!s && k in old.v && s(k) === n(k), put = (k) => { const x = n(k); v[k] = x === undefined ? null : x; }, v = {};
        const other = style !== base || !!(old && old.d && s && this.style(start) === style), music = style === 'rl-music';
        const over = { at: base, v };
        if (other) { over.d = 1; v.hudDesign = n('hudDesign') || 'own'; v.hudAlertStyle = n('hudAlertStyle'); if (music && n(LOOK) !== undefined) v[LOOK] = n(LOOK); this.layout.forEach((k) => { if (n(k) !== this.of(k)) put(k); }); }
        else {
            this.differing(this.layout, n, c).concat(music && n(LOOK) !== c(LOOK) ? [LOOK] : []).forEach(put);
            const mine = old && !old.d ? Object.keys(old.v).filter((k) => this.places.has(k)) : [];
            if (old && old.at === base) mine.filter(still).forEach(put);
            else if (mine.length && !Object.keys(v).length) { over.at = old.at; mine.forEach((k) => { v[k] = old.v[k]; }); }   // set on another common layout: kept for it
        }
        this.differing(this.feats.concat(AUX), n, c).forEach(put); this.feats.concat(AUX).filter(still).forEach(put);
        if (!other && !Object.keys(v).length) return null;
        if (n(WAS) !== c(WAS)) put(WAS);
        return over;
    }
    /** raw: the settings with the common screen. A new object: the mode's own laid over. */
    lay(raw, over) {
        const out = Object.assign({}, raw), v = over.v, ok = (k) => { const d = this.of(k); return v[k] === null || d === undefined || typeof d === typeof v[k]; }, set = (k) => { if (ok(k)) out[k] = v[k] === null ? undefined : v[k]; };
        if (over.d) { ['hudDesign', 'hudAlertStyle', LOOK].forEach((k) => { if (typeof v[k] === 'string') out[k] = v[k]; }); this.layout.forEach((k) => { if (k in v) set(k); else out[k] = this.of(k); }); }
        else if (over.at === styleOf(raw.hudDesign, raw.hudAlertStyle)) Object.keys(v).forEach((k) => { if (this.places.has(k)) set(k); });
        Object.keys(v).forEach((k) => { if (this.known.has(k)) set(k); });
        return out;
    }
    /** What differs now between two screens: {design, aux, layout: [keys], feats: [keys]}. */
    changes(mine, common) {
        const a = (k) => this.value(mine, k), b = (k) => this.value(common, k), design = this.style(mine) !== this.style(common);
        return { design, aux: a(AUX) !== b(AUX), layout: design ? [] : this.layout.filter((k) => a(k) !== b(k)), feats: this.feats.filter((k) => a(k) !== b(k)) };
    }
}
module.exports = { valueOf, ModeOwn, layoutKeys, styleOf, overOk };
