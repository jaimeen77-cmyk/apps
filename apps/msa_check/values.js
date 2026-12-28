'use strict';
// The four auto start-stop (MSA) values and the order they changed in. Read only: this app declares no setter and no
// method (app.json: "r" and "s" only), so it cannot send anything to the car.
const EventEmitter = require('events');
const VEHICLE = 'de.bmw.infotainment.vehicle.CDS2';
const DRIVING = 'de.bmw.infotainment.drivingexcitement.Efficiencytainment';
const FES = 'de.bmw.infotainment.drivingexcitement.FES';
const WAIT_MS = 10000, KEEP = 7;
// numbers and names from the car's own catalog (someip-interfaces.json); the binding may give either
const ONOFF = { 0: '꺼짐', 1: '켜짐' };
const VALUES = [
    { id: 'available', label: 'MSA 사용 가능', short: '사용 가능', source: 'statusMSAAvailability', iface: DRIVING, field: 'backchannelDrivingmodeDxp', member: 'statusMSAAvailability',
        names: { MSA_NICHT_VERFUEGBAR: 0, MSA_VERFUEGBAR: 1, SIGNAL_UNBEFUELLT: 3 }, text: { 0: '불가', 1: '가능', 3: '빈 값' } },
    { id: 'button', label: 'MSA 버튼 상태', short: '버튼 상태', source: 'statusPushButtonMSA2', iface: VEHICLE, field: 'statusPushButtonMSA2', member: 'statusFunctionMSA',
        names: { MSA_DEAKTIVIERT: 0, MSA_AKTIVIERT: 1, SIGNAL_UNGUELTIG: 3 }, text: Object.assign({ 3: '빈 값' }, ONOFF) },
    { id: 'setting', label: 'MSA 설정값', short: '설정값', source: 'statusMSASetting', iface: DRIVING, field: 'backchannelDrivingmodeDxp', member: 'statusMSASetting',
        names: { MSA_NICHT_AKTIVIERT: 0, MSA_AKTIVIERT: 1, KEINE_AENDERUNG: 2, SIGNAL_UNBEFUELLT: 3 }, text: Object.assign({ 2: '변경 없음', 3: '빈 값' }, ONOFF) },
    { id: 'eco', label: 'ECO PRO에서 MSA 강제', short: 'ECO PRO 강제', source: 'statusECOFunctionMSA', iface: FES, field: 'statusFESDriveStrategy', member: 'statusECOFunctionMSADrivingExperience',
        names: { ZWANGSAKTIVIERUNG_MSA_BEI_WECHSEL_IN_ECO_PRO_INDIVIDUAL_AUS: 0, ZWANGSAKTIVIERUNG_MSA_BEI_WECHSEL_IN_ECO_PRO_INDIVIDUAL_AN: 1, SIGNAL_UNGUELTIG: 3 }, text: { 0: '아니요', 1: '예', 3: '빈 값' } },
];

/** The number of a value given as a number or a name; what is not in the catalog stays as it came; nothing: null. */
function code(def, raw) {
    if (raw === undefined || raw === null || raw === '') return null;
    if (Object.prototype.hasOwnProperty.call(def.names, raw)) return def.names[raw];
    const n = Number(raw);
    return isNaN(n) ? String(raw).slice(0, 24) : n;
}
function wording(def, value) {
    const word = def.text[value];
    return word ? word + ' (' + value + ')' : '모르는 값 (' + value + ')';
}
const two = (n) => (n < 10 ? '0' : '') + n;
const clock = (ms) => { const d = new Date(ms); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(':'); };

class Values extends EventEmitter {
    constructor(options) {
        super();
        const o = options || {};
        this.now = o.now || Date.now;
        this.begun = this.now();
        this.values = {};
        this.changes = [];
        this.subs = {};
        this.closed = false;
    }
    /** Watch the three interfaces; one the car does not have leaves its values without an answer. */
    start(signals, log) {
        const waits = [];
        [DRIVING, VEHICLE, FES].forEach((iface) => {
            const handlers = {};
            VALUES.filter((v) => v.iface === iface).forEach((v) => { handlers[v.field] = (x) => this.receive(iface, v.field, x); });
            waits.push(Promise.resolve().then(() => signals.watch(iface, '1', handlers, log)).then((sub) => {
                if (this.closed) return sub && sub.shutdown && sub.shutdown();
                this.subs[iface] = sub;
                return null;
            }, (e) => { if (log) log.warn(iface + ': ' + (e && e.message || e)); }));
        });
        return Promise.all(waits);
    }
    receive(iface, field, struct) {
        let changed = false;
        VALUES.filter((v) => v.iface === iface && v.field === field).forEach((def) => {
            const value = code(def, struct && struct[def.member]);
            if (value === null) return;
            const before = this.values[def.id];
            if (before === value) return;
            changed = true;
            this.values[def.id] = value;
            if (before === undefined) return;       // the first value is not a change
            this.changes.push({ at: this.now(), id: def.id, from: before, to: value });
            if (this.changes.length > KEEP) this.changes.shift();
        });
        if (changed) this.emit('change');
    }
    clear() { this.changes = []; this.emit('change'); }
    /** What the screen shows. */
    status() {
        const waiting = this.now() - this.begun < WAIT_MS;
        const rows = VALUES.map((def) => {
            const value = this.values[def.id], sub = this.subs[def.iface];
            if (value !== undefined) return { label: def.label, source: def.source, value, text: wording(def, value), state: 'ok' };
            const text = waiting ? '기다리는 중' : sub && sub.available ? '안 옴' : '서비스 없음';
            return { label: def.label, source: def.source, value: null, text, state: waiting ? 'waiting' : 'none' };
        });
        const available = this.values.available;
        const verdict = available === 1 ? 'yes' : available === 0 ? 'no' : waiting && available === undefined ? 'waiting' : 'unknown';
        const changes = this.changes.map((c) => {
            const def = VALUES.find((v) => v.id === c.id), word = (n) => def.text[n] || String(n);
            return { time: clock(c.at), text: def.short + '  ' + word(c.from) + ' → ' + word(c.to) };
        });
        return { verdict, rows, changes, button: this.values.button !== undefined };
    }
    close() {
        this.closed = true;
        Object.keys(this.subs).forEach((k) => { const s = this.subs[k]; if (s && s.shutdown) s.shutdown(); });
        this.subs = {};
    }
}
module.exports = { Values, VALUES, VEHICLE, DRIVING, FES, WAIT_MS, KEEP };
