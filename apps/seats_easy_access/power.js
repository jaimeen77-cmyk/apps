'use strict';
// Seats 0.19.3 (value check; a G30 with ID6.5 whose Comfort says "off" with the ignition on too, so nothing ever moved):
// the head unit's own power state (lifecycle.Lifecycle powerStateDetailed), shown beside Comfort's carOn and written to
// seats.log, to see whether it follows the ignition there. On the user's car (power.log, 2026-12-12): 63 with the
// ignition on (an auto stop too), 64 at the switch-off, then 5c, 22, 5a. Read only. 0.20.0: on such a car it stands in for Comfort's carOn (ignition.js).
const IFACE = 'de.bmw.infotainment.lifecycle.lifecycle.Lifecycle', INSTANCE = 'Front', FIELD = 'powerStateDetailed';
const READ_MS = 5000, TEXT = 48, WAIT_MS = 15000;

/** the value as text: a number as two hex digits (as in power.log), a name as it is, one inside an object likewise; '' none */
function textOf(v) {
    if (typeof v === 'number' && isFinite(v)) return (v < 0 ? '-' : '') + Math.abs(v).toString(16).padStart(2, '0');
    if (typeof v === 'string') return v.replace(/[^\x20-\x7e]/g, '').trim().slice(0, TEXT);
    if (v && typeof v === 'object') {
        if (FIELD in v) return textOf(v[FIELD]);
        return Object.keys(v).map((k) => textOf(v[k])).filter(Boolean).join('/').slice(0, TEXT);
    }
    return '';
}

class Power {
    /** onValue(text): each value read or pushed (also when it is the same again) */
    constructor(signals, options) {
        const o = options || {};
        this.signals = signals; this.now = o.now || Date.now; this.onValue = o.onValue || (() => {});
        this.value = null; this.failed = false; this.closed = false; this.sub = null; this.reading = false;
        this.startedAt = this.now(); this.lastRead = -Infinity;
    }
    start() {
        const s = this.signals;
        if (!s || typeof s.watch !== 'function' || (s.hasNative && !s.hasNative())) { this.failed = true; return this; }
        Promise.resolve().then(() => s.watch(IFACE, INSTANCE, { [FIELD]: (v) => this.take(v) })).then((sub) => {
            this.sub = sub; if (sub.error) this.failed = true;
            if (this.closed) this.stop();
        }, () => { this.failed = true; });
        return this;
    }
    take(v) {
        const t = textOf(v);
        if (this.closed || !t) return;
        this.value = t; this.onValue(t);
    }
    /** read again (a car may not push the changes): while the screen is shown, or the ignition depends on it */
    refresh(everyMs) {
        const p = this.sub && this.sub.available && this.sub.proxy;
        if (!p || this.closed || this.reading || this.now() - this.lastRead < (everyMs || READ_MS)) return;
        this.reading = true; this.lastRead = this.now();
        Promise.resolve().then(() => p.getValue(FIELD, 3000)).then((v) => this.take(v)).catch(() => {}).then(() => { this.reading = false; });
    }
    /** 'ok' | 'waiting' | 'none' (the car does not give it) | 'failed' (it could not be asked) */
    state() {
        if (this.value) return 'ok';
        return this.failed ? 'failed' : this.now() - this.startedAt < WAIT_MS ? 'waiting' : 'none';
    }
    stop() { const s = this.sub; this.sub = null; if (s && s.shutdown) Promise.resolve().then(() => s.shutdown()).catch(() => {}); }
    close() { this.closed = true; this.stop(); }
}
module.exports = { Power, textOf };
