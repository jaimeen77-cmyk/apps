'use strict';
// (1.6.80, the user) a drive mode set to a favourite (Drive-mode display, out 'fav1'...'fav5'): while the car is in that mode
// the display is drawn as the favourite has it: its layout, extra values, places and sizes, the HUD's features and
// navigation, and what it shows there (the Redline app with its screen, or the stock display). Nothing is written to the
// settings: another mode goes back to what it is set to. What fits the car and the phone stays as it is set (KEEP), and so
// does everything that is neither the HUD's nor the cluster's.
const D = require('./display-config'), presence = require('./preview-presence');
const FAV = /^fav([1-5])$/, COUNT = 5;
const HUD_MORE = ['musicLook', 'musicNone', 'musicTint', 'linkTel', 'linkKakao', 'linkSms'];   // link... (1.6.110): only in a favourite registered since, else as set
const KEEP = /^hud(ModeSetup$|HeadwayCorrection$|HeadwayGapUnit$|Msg$|MsgFlip$|Acc(OffsetX|OffsetY|Scale|ScaleX|ScaleY)$|TpmsUnit$|TpmsLow$)|^clusterModeSetup$/;
const numberOf = (out) => { const m = FAV.exec(String(out || '')); return m ? Number(m[1]) : 0; };
const used = (raw) => !!raw && ['hudModeSetup', 'clusterModeSetup'].some((k) => typeof raw[k] === 'string' && raw[k].indexOf('"fav') >= 0);
const mine = (d, k) => (d === 'hud' ? /^(hud|nav)/.test(k) || HUD_MORE.indexOf(k) >= 0 : /^cluster/.test(k)) && !KEEP.test(k);
function parse(text) { try { const v = JSON.parse(text || 'null'); return v && v.values && typeof v.values === 'object' ? v : null; } catch (e) { return null; } }
/** What a favourite (its values, defaults filled in) shows on a display in a group of drive modes: {out, screen}. */
function entryOf(values, d, group) {
    const all = D.modeSetup(Object.assign({}, values, { sportHudOutput: values.sportHudOutput || 'stock', allHudOutput: values.allHudOutput || 'stock', sportClusterOutput: values.sportClusterOutput || 'stock', allClusterOutput: values.allClusterOutput || 'stock' }), d);
    const e = group === 'other' && all.other.out === 'comfort' ? all.comfort : all[group];
    // BC mode there, or a favourite again: its common screen
    return e.out === 'stock' ? { out: 'stock' } : e.out === 'redline' && e.screen ? { out: 'redline', screen: e.screen } : { out: 'redline' };
}
/** A favourite's values with the defaults of the settings it leaves out (settings-ui favValues). */
function valuesOf(fav, schema) { const { SettingsPage } = require('./settings-ui'); return SettingsPage.prototype.favValues.call({ settings: { schema } }, fav); }
/** The setup as a favourite keeps it: a group set to a favourite is not part of it, what that one shows there is. */
function withoutFavs(text, d, values, get, schema) {
    if (typeof text !== 'string' || text.indexOf('"fav') < 0) return text;
    const all = D.modeSetupCopy(values, d), out = {};
    D.MODE_GROUPS.forEach((g) => { const n = numberOf(all[g].out), fav = n && parse(get('favorite' + n)); out[g] = !n ? { out: all[g].out } : fav ? { out: entryOf(valuesOf(fav, schema), d, g).out } : { out: 'stock' }; if (all[g].screen) out[g].screen = all[g].screen; });
    return JSON.stringify(out);
}
/** A loaded setup, with the groups set to a favourite now left so. */
function keepFavs(text, d, now) {
    if (typeof now[d + 'ModeSetup'] !== 'string' || now[d + 'ModeSetup'].indexOf('"fav') < 0) return text;
    const cur = D.modeSetup(now, d), all = D.modeSetupCopy(Object.assign({}, now, { [d + 'ModeSetup']: typeof text === 'string' ? text : '' }), d), out = {};
    D.MODE_GROUPS.forEach((g) => { const e = numberOf(cur[g].out) ? cur[g] : all[g]; out[g] = { out: e.out }; if (e.screen) out[g].screen = e.screen; });
    return JSON.stringify(out);
}
/** The background app's settings for the drive mode now. */
class ModeFav {
    // o: { get(key), schema(), settings(raw) }
    constructor(o) { this.o = o; this.mode = null; this.memo = null; this.kept = []; this.now = { hud: 0, cluster: 0 }; }
    /** raw: the settings as stored, base: the same normalised. Returns base itself when no favourite is in it. */
    use(raw, base, mode) {
        if (mode) this.mode = mode;   // the mode not heard for a moment: the last one
        if (!used(raw)) { if (this.memo) { this.memo = null; this.kept = []; } this.now = { hud: 0, cluster: 0 }; return base; }
        const pv = base.layoutPreview && presence.fresh() ? D.layoutPreview(base) : null, held = pv ? (pv.display === 'cluster' ? 'cluster' : 'hud') : '', m = this.memo;
        if (!m || m.base !== base || m.mode !== this.mode) {
            const pick = {}; ['hud', 'cluster'].forEach((d) => { const e = D.modeEntry(base, d, this.mode); pick[d] = { n: numberOf(e.out), group: D.groupOf(this.mode), entry: e.group }; });
            this.memo = { base, mode: this.mode, pick };
        }
        const pick = this.memo.pick, text = {}; ['hud', 'cluster'].forEach((d) => { text[d] = pick[d].n ? this.o.get('favorite' + pick[d].n) || '' : ''; });
        // being set in the settings screen: what is set there shows, not the favourite
        const key = [this.mode && D.groupOf(this.mode), held].join('|'), hit = this.kept.find((c) => c.base === base && c.key === key && c.hud === text.hud && c.cluster === text.cluster);
        this.now = { hud: held === 'hud' ? 0 : pick.hud.n, cluster: held === 'cluster' ? 0 : pick.cluster.n };
        if (hit) return hit.config;
        const over = Object.assign({}, raw), schema = this.o.schema();
        ['hud', 'cluster'].forEach((d) => {
            if (typeof raw[d + 'ModeSetup'] !== 'string' || raw[d + 'ModeSetup'].indexOf('"fav') < 0) return;
            const all = D.modeSetupCopy(base, d), p = pick[d], fav = p.n && held !== d ? parse(text[d]) : null;
            if (fav) { const v = valuesOf(fav, schema); Object.keys(v).forEach((k) => { if (mine(d, k)) over[k] = v[k]; }); all[p.entry] = Object.assign(entryOf(v, d, p.group), { fav: p.n }); }
            else if (p.n) all[p.entry] = { out: held === d ? 'redline' : 'stock', fav: p.n };   // the slot empty: the car's own display
            over[d + 'ModeSetup'] = JSON.stringify(all);
        });
        const config = this.o.settings(over);
        this.kept = this.kept.filter((c) => c.base === base).slice(-5).concat({ base, key, hud: text.hud, cluster: text.cluster, config });
        return config;
    }
}
module.exports = { ModeFav, numberOf, used, entryOf, valuesOf, withoutFavs, keepFavs, parse, mine, COUNT };
