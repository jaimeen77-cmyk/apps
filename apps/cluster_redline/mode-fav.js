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
// (1.6.122, the user) not in a favourite: the HUD display setting window but its design (the drive modes, BC mode, the 0-100
// screen, Waze and ACC), and the cluster whole
const STAY = /^(cluster\w+|hudModeSetup|(sport|all)(Hud|Cluster)Output|bc[A-Z]\w*|hudLaunch|launchBest|launchRuns|hudHideWaze|hudYieldAcc|hudAcc(OffsetX|OffsetY|Scale|ScaleX|ScaleY))$/;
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
    D.MODE_GROUPS.forEach((g) => { const n = numberOf(all[g].out), fav = n && parse(get('favorite' + n)); out[g] = Object.assign({}, all[g], !n ? null : fav ? { out: entryOf(valuesOf(fav, schema), d, g).out } : { out: 'stock' }); });
    return D.modeSetupText(out);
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
            const all = D.modeSetupCopy(base, d), p = pick[d], fav = p.n && held !== d ? parse(text[d]) : null, waze = all[p.entry].waze;
            if (fav) { const v = valuesOf(fav, schema); Object.keys(v).forEach((k) => { if (mine(d, k) && !(d === 'hud' && STAY.test(k))) over[k] = v[k]; }); all[p.entry] = Object.assign(entryOf(v, d, p.group), { fav: p.n, waze }); }
            else if (p.n) all[p.entry] = { waze, out: held === d ? 'redline' : 'stock', fav: p.n };   // the slot empty: the car's own display
            over[d + 'ModeSetup'] = JSON.stringify(all);
        });
        const config = this.o.settings(over);
        this.kept = this.kept.filter((c) => c.base === base).slice(-5).concat({ base, key, hud: text.hud, cluster: text.cluster, config });
        return config;
    }
}
/** The display a screen is being set up for (bcEditBefore, bc-follow.js editBefore), or null. */
function editedDisplay(text) { let v = null; try { v = JSON.parse(text || 'null'); } catch (e) { v = null; } return v && (v.display === 'hud' || v.display === 'cluster') ? v.display : null; }
/** (1.7.21, the user's report: "the whole layout made smaller is large again once it is no longer selected") A screen is being set up on
 *  the settings screen (bcEditBefore) while the drive mode now shows a favourite, or a screen kept whole for it. A selected part's preview
 *  shows what is set; with nothing selected the favourite or the mode's own screen came back at its own size. Until the setup ends the
 *  display keeps showing what is set. A mode on the stock display stays on it. */
class Editing {
    // o: { settings(raw) }
    constructor(o) { this.o = o; this.mode = null; this.memo = null; }
    /** {raw, base} themselves when nothing is being set up, or the mode shows the settings anyway. */
    use(raw, base, mode) {
        if (mode) this.mode = mode;   // the mode not heard for a moment: the last one
        if (!raw.bcEditBefore) { this.memo = null; return { raw, base }; }
        if (!presence.fresh() || !this.mode) return { raw, base };
        const m = this.memo; if (m && m.base === base && m.mode === this.mode) return m.v;
        const d = editedDisplay(raw.bcEditBefore), e = d && D.modeEntry(base, d, this.mode);
        let v = { raw, base };
        if (e && (numberOf(e.out) || e.out === 'redline' && e.screen)) {
            const all = D.modeSetupCopy(base, d), waze = all[e.group].waze; all[e.group] = Object.assign({ out: 'redline' }, waze ? { waze } : null);
            const r = Object.assign({}, raw, { [d + 'ModeSetup']: D.modeSetupText(all) }); v = { raw: r, base: this.o.settings(r) };
        }
        this.memo = { base, mode: this.mode, v }; return v;
    }
}
module.exports = { ModeFav, Editing, editedDisplay, numberOf, used, entryOf, valuesOf, withoutFavs, parse, mine, STAY, COUNT };
