'use strict';
// The car's own gong player (1.4.37, the user: a sound with the welcome greeting): de.bmw.infotainment.gp.gongplayer.
// IGPCommand (0xb028), in the car's service list (QR log collection → services.txt): getAllSampleSets, requestGong,
// stopGong, its events gongStatusChangeAndConfirmation and reportGongAvailability. Not known yet: whether the app is
// allowed it, which sounds there are and what requestGong takes. So this is a test (Settings per driver → Sound test):
// the sample sets as the car lists them, the methods' descriptions from the app's own interface config, and one gong
// played on request, only standing still (under 1 km/h), its number put into requestGong's id-like member, the others
// left at their first / zero value. What was sent and what came back are shown as they are.
const IFACE = 'de.bmw.infotainment.gp.gongplayer.IGPCommand', RAW_MAX = 600, ID = /gong|sample|sound|tone|signal|id$|^id|number|index|type/i;
const cut = (v, max) => { let s; try { s = JSON.stringify(v); } catch (e) { s = String(v); } if (typeof s !== 'string') s = String(s); max = max || RAW_MAX; return s.length > max ? s.slice(0, max) + '…' : s; };
/** The request struct of a method's description: a part named as a request, else the first struct in it. */
function requestOf(def) {
    if (!def || typeof def !== 'object') return null;
    for (const k of ['schema', 'in', 'request', 'req', 'args', 'arguments', 'params', 'parameters', 'input', 'inArgs']) if (def[k] && typeof def[k] === 'object') return def[k];
    for (const k of Object.keys(def)) { const v = def[k]; if (v && typeof v === 'object' && (v.t === 'Struct' || Array.isArray(v.e))) return v; }
    return null;
}
// (1.4.39, the user's photo: requestGong is {location, identifier, handle: UInt8, duration: Enum SINGLE / INTERMITTENT,
// type: Enum ACT 35, ASILAGONG 0, ..., SAMPLE_GONG 16, SAMPLE_PDC 33, ..., distanc...}, and the car said "duration: Not a
// string"): an enum is sent by its name, and the sound is the enum named type / gong / sound / sample; the number picks
// its value. The others: numbers 0, an enum its lowest value's name (duration SINGLE).
const SOUND = /type|gong|sound|sample|tone/i;
function enumNames(node) { const e = node && node.e; return e && typeof e === 'object' && !Array.isArray(e) ? Object.keys(e).filter((k) => typeof e[k] === 'number').sort((a, b) => e[a] - e[b] || (a < b ? -1 : 1)) : []; }
function soundMember(r) { return (r && Array.isArray(r.e) ? r.e : []).find((m) => m && m.t === 'Enum' && SOUND.test(m.n || '')) || null; }
/** A value of a schema node ({t, e, n}). */
function fill(node, n, name, text, target) {
    if (!node || typeof node !== 'object') return 0;
    const t = String(node.t || '');
    if (t === 'Struct' || Array.isArray(node.e)) { const o = {}; (Array.isArray(node.e) ? node.e : []).forEach((m) => { if (m && typeof m.n === 'string') o[m.n] = fill(m, n, m.n, text, target); }); return o; }
    if (t === 'Enum') { const names = enumNames(node); if (!names.length) return 0;
        if (name === target) return names.find((k) => node.e[k] === n) || names[0];
        return names[0]; }
    if (/^(U?Int|Float|Double)/i.test(t)) return !target && ID.test(name || '') ? n : 0;
    if (/bool/i.test(t)) return false;
    if (/string/i.test(t)) return /sample|set|name/i.test(name || '') && text ? text : '';
    if (/array|vector|list/i.test(t)) return [];
    return 0;
}
function params(def, n, text) { const r = requestOf(def); if (!r) return {}; const s = soundMember(r), v = fill(r, n, '', text, s ? s.n : null); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
/** The sounds requestGong offers: [[value, name]] of its sound enum, by value. */
function sounds(def) { const s = soundMember(requestOf(def)); return s ? enumNames(s).map((k) => [s.e[k], k]) : []; }
class Gong {
    constructor(signals, log, clock) { this.signals = signals; this.log = log; this.clock = clock || Date.now; this.state = 'not_started'; this.available = null; this.proxy = null; this.cfg = null;
        this.sets = null; this.listError = null; this.sent = null; this.result = null; this.error = null; this.events = []; this.at = null; this.busy = false; }
    async start() {
        try { this.cfg = this.signals.loadConfig(IFACE); } catch (e) { this.state = 'not_installed'; return; }
        this.state = 'connecting';
        try {
            this.proxy = await this.signals.proxy(IFACE, '1');
            if (this.signals.onAvailable) await this.signals.onAvailable(this.proxy, (a) => { this.available = a; });
            if (this.signals.on) ['gongStatusChangeAndConfirmation', 'reportGongAvailability'].forEach((ev) => this.signals.on(this.proxy, ev, (v) => this.note(ev, v), this.log).catch(() => {}));
            this.state = 'ready'; await this.list();
        } catch (e) { this.state = 'error'; this.error = String(e && e.message || e).slice(0, 120); }
    }
    stop() { const p = this.proxy; this.proxy = null; if (p && p.shutdown) Promise.resolve().then(() => p.shutdown()).catch(() => {}); }
    note(ev, v) { this.events.unshift(ev + ' ' + cut(v).slice(0, 160)); this.events.length = Math.min(this.events.length, 6); }
    /** The first sample set's name in the list (the user's car: {listSampleNames: [{sample: 'SET1', ...}]}), for a text member. */
    firstSample() { const m = /"sample"\s*:\s*"([^"]{1,40})"/.exec(this.sets || ''); return m ? m[1] : ''; }
    methods() { return this.cfg && this.cfg.methods ? Object.keys(this.cfg.methods) : []; }
    async list() {
        if (!this.proxy || this.busy) return; this.busy = true;
        try { this.sets = cut(await this.signals.call(this.proxy, 'getAllSampleSets', {}, 3000), 1200); this.listError = null; } catch (e) { this.listError = String(e && e.message || e).slice(0, 120); }
        this.busy = false;
    }
    /** One gong, number n; refused while moving. */
    async play(n, speedKmh, opts) {
        if (!this.proxy || this.busy) return false;
        // (1.4.38, the user's car: parked, the speed not read, so 1.4.37 refused) refused only while the speed says moving
        // (1.4.40) an alert's sound (sound-alerts.js) plays while driving too: it is the car's own gong
        if (!(opts && opts.alert) && typeof speedKmh === 'number' && speedKmh >= 1) { this.result = 'refused: only standing still'; return false; }
        const def = this.cfg && this.cfg.methods && this.cfg.methods.requestGong, p = params(def, n, this.firstSample());
        this.busy = true; this.sent = cut(p); this.at = this.clock();
        try { this.result = 'ok ' + cut(await this.signals.call(this.proxy, 'requestGong', p, 3000)); } catch (e) { this.result = 'error ' + String(e && e.message || e).slice(0, 120); }
        this.busy = false; return true;
    }
    status() {
        const m = this.cfg && this.cfg.methods || {};
        return { state: this.state, available: this.available, error: this.error, methods: this.methods(), request: cut(m.requestGong || null, 1200), sounds: sounds(m.requestGong), listDef: cut(m.getAllSampleSets || null),
            sets: this.sets, listError: this.listError, sent: this.sent, result: this.result, events: this.events.slice(), at: this.at };
    }
}
module.exports = { Gong, IFACE, params, requestOf, fill, sounds };
