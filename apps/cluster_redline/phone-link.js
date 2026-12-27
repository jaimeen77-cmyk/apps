'use strict';
// (1.6.83, the user, from a mock-up: "weather from the phone where the app is installed, rain and snow news too, the phone's
// battery") What the phone app (native/hud-message, Link.java) tells beside messages, every few minutes while it is in the car's
// network: its battery and the weather where the car is. The helper hands it on as {t: 'link'}; nothing is kept on disk.
// The weather now goes to the weather badge (weather-hud.js); news of rain or snow in the next hours and a low battery show
// for a few seconds in the caller band's place.
const NOW_MS = 60 * 60000, HOURS_MS = 3 * 3600000, AHEAD_MS = 12 * 3600000, WET_MM = 0.2, WET_CHANCE = 50, SOON_MS = 40 * 60000, HOUR_MS = 90 * 60000;
const LOW = 15, REARM = 20, SHOW_MS = 6000, WAIT_MS = 120000, AWAY_MS = 30 * 60000, FAR_KM = 25, FIX_MS = 10 * 60000, LOST_MS = 5 * 60000;
const NEWS = { w: 562, h: 116 }, COL = { rain: [86, 170, 255, 255], snow: [200, 225, 250, 255], batt: [255, 90, 80, 255] }, WHITE = [255, 255, 255, 255], BOLD = { literal: true, font: 'bold' };
const num = (v) => typeof v === 'number' && isFinite(v);
/** The weather's code (WMO) as the badge's kinds; null: not one. */
function kindOf(c) {
    if (!num(c)) return null; if (c <= 1) return 'clear'; if (c <= 3) return 'cloudy'; if (c === 45 || c === 48) return 'fog';
    if (c >= 71 && c <= 77 || c === 85 || c === 86) return 'snow'; return c >= 51 && c <= 99 ? 'rain' : null;
}
/** An hour {e: its end (ms), mm: water, cm: snow, p: the chance or null}: 'rain', 'snow' or null. Snow: half the water or more (1 mm is 0.7 cm). */
function wetOf(h) { return h.mm < WET_MM || num(h.p) && h.p < WET_CHANCE ? null : h.cm / 0.7 >= h.mm / 2 ? 'snow' : 'rain'; }
const kmOf = (a, b) => { const r = Math.PI / 180, y = (a.lat - b.lat) * 111.2, x = (a.lon - b.lon) * 111.2 * Math.cos((a.lat + b.lat) / 2 * r); return Math.sqrt(x * x + y * y); };
class Link {
    constructor() { this.battery = null; this.weather = null; this.at = null; this.here = null; this.fixAt = null; this.reset(); }
    /** (1.6.87) where the car is ({lat, lon}); weather that came FAR_KM away, with none newer since (the phone without internet), no longer counts. */
    moved(p, wall) { if (!p || !num(p.lat) || !num(p.lon)) return; if (num(wall)) this.fixAt = wall; this.here = { lat: p.lat, lon: p.lon }; if (this.weather && !this.weather.from) this.weather.from = this.here; if (this.weather && kmOf(this.weather.from, this.here) > FAR_KM) this.clearWeather(); }
    /** A new drive (nothing heard from the phone for half an hour): all may be said again. */
    reset() { this.said = {}; this.low = false; this.news = []; this.now = null; }
    set(m, wall) {
        if (this.at !== null && wall - this.at > AWAY_MS) this.reset(); this.at = wall;
        if (m.battery && num(m.battery.p)) this.battery = { p: Math.max(0, Math.min(100, Math.round(m.battery.p))), charging: m.battery.charging === true, at: wall }; if (this.battery && m.battery && m.battery.quiet === true) this.battery.quiet = true;   // the phone's own switch for the news at 15 %
        const w = m.weather; if (!w || !num(w.at) || Math.abs(wall - w.at) > HOURS_MS) return;
        const hours = (Array.isArray(w.hours) ? w.hours : []).filter((h) => h && num(h.e) && num(h.mm) && num(h.cm)).slice(0, 24).sort((a, b) => a.e - b.e);
        this.weather = { tz: num(w.tz) ? w.tz : 540, at: w.at, kind: kindOf(w.code), temp: num(w.temp) ? w.temp : null, hours, from: this.here };
    }
    /** (1.6.87, the user: "do it like that": no weather rather than a wrong one) the car's place not known for 5 minutes: the phone's
     *  weather hides until it is known again. pos: the helper's position; still: the car stands, so an old place is still right. */
    place(pos, wall, still) { const p = pos && [pos.map, pos.raw].find((v) => v && v.valid && num(v.lat) && num(v.lon) && (still || wall - v.at < FIX_MS)); if (p) this.moved(p, wall); else if (this.fixAt === null) this.fixAt = wall; }
    lost(wall) { return this.fixAt !== null && wall - this.fixAt > LOST_MS; }
    clearWeather() { this.weather = null; this.said = {}; this.news = this.news.filter((n) => n.v.what === 'batt'); if (this.now && this.now.v.what !== 'batt') this.now = null; }
    /** For the badge: {kind, temp}, or null when it is too old. */
    current(wall) { const w = this.weather; return w && w.kind && !this.lost(wall) && Math.abs(wall - w.at) < NOW_MS ? { kind: w.kind, temp: w.temp } : null; }
    /** The first hour of rain and of snow in the next 12: [{what, from}]; what falls already is no news. */
    ahead(wall, falling) {
        const w = this.weather, out = []; if (!w || this.lost(wall) || Math.abs(wall - w.at) > HOURS_MS) return out;
        const cur = falling || (this.current(wall) || {}).kind;
        w.hours.forEach((h) => { const from = h.e - 3600000, what = wetOf(h); if (h.e <= wall || from > wall + AHEAD_MS || !what || what === cur || out.some((o) => o.what === what)) return; out.push({ what, from: Math.max(from, wall) }); });
        return out;
    }
    /** What to say is looked up: each of rain and snow once a drive, once more when it is near, the battery once until charged. opts: {weather, battery, falling: 'rain' | 'snow' the car itself sees}. */
    look(wall, at, opts) {
        const add = (v, key) => { this.news = this.news.filter((n) => n.key !== key); this.news.push({ v, key, came: at }); };
        if (opts.weather) this.ahead(wall, opts.falling).forEach((a) => { const near = a.from - wall <= SOON_MS ? 2 : 1; if ((this.said[a.what] || 0) >= near) return; this.said[a.what] = near; add({ kind: 'link', what: a.what, from: a.from, wall, tz: this.weather.tz }, a.what); });
        const b = this.battery; if (!b) return;
        if (b.charging || b.p >= REARM) { this.low = false; this.news = this.news.filter((n) => n.key !== 'batt'); }
        else if (opts.battery && !b.quiet && b.p <= LOW && !this.low && wall - b.at < AWAY_MS) { this.low = true; add({ kind: 'link', what: 'batt', p: b.p }, 'batt'); }
    }
    /** What shows now, 6 s each; blocked: something else shows, it waits up to 2 minutes. */
    tell(at, blocked) {
        if (this.now) { if (blocked) { this.now.until += at - this.now.seen; this.now.seen = at; return null; } this.now.seen = at; if (at < this.now.until) return this.now.v; this.now = null; }
        this.news = this.news.filter((n) => at - n.came <= WAIT_MS); if (blocked || !this.news.length) return null;
        const n = this.news.shift(); this.now = { v: n.v, seen: at, until: at + SHOW_MS }; return n.v;
    }
    /** (1.6.116) For the readout: {p, charging}, or null when the phone has not said it for half an hour. */
    charge(wall) { const b = this.battery; return b && Math.abs(wall - b.at) < AWAY_MS ? { p: b.p, charging: b.charging } : null; }
    status(wall) { return { age: this.at === null ? null : wall - this.at, battery: this.battery && wall - this.battery.at < AWAY_MS ? this.battery.p : null, weather: this.weather ? wall - this.weather.at : null }; }
}
/** "soon", "from 3 PM"; wall: when it was looked up; tz: the phone's minutes from UTC (the head unit's own clock is often UTC). */
function whenOf(from, wall, tz) {
    const S = require('./strings'), { tr } = S, ko = S.language() === 'ko', d = from - wall;
    if (d <= SOON_MS) return tr('soon'); if (d <= HOUR_MS) return tr('in about 1 hour');
    const at = (v) => new Date(v + (num(tz) ? tz : 540) * 60000), h = at(from).getUTCHours(), h12 = h % 12 || 12, next = at(from).getUTCDate() !== at(wall).getUTCDate();
    if (ko && !h) return '밤 12시부터'; return ko ? (next ? '내일 ' : '') + (h === 12 ? '낮 ' : h < 12 ? '오전 ' : '오후 ') + h12 + '시부터' : 'from ' + h12 + (h < 12 ? ' AM' : ' PM') + (next ? ' tomorrow' : '');
}
const SAMPLE = { kind: 'link', what: 'batt', p: LOW };
function draw(cv, v) {
    const { tr } = require('./strings'), { fit } = require('./music-draw'), c = COL[v.what], batt = v.what === 'batt';
    const what = tr(batt ? 'Phone battery' : v.what === 'snow' ? 'Snow ahead' : 'Rain ahead'), big = fit(cv, batt ? tr('{n} % left').replace('{n}', v.p) : whenOf(v.from, v.wall, v.tz), 54, cv.w - 128, BOLD);
    if (batt) { cv.strokeRoundRect(17, 34, 70, 46, 9, 6, c); cv.roundRect(90, 48, 8, 18, 3, c); cv.roundRect(26, 43, Math.max(7, 52 * v.p / 100), 28, 4, c); }
    else require('./weather-draw').icon(cv, v.what, 56, 58, 1.5);
    cv.text(what, 114, 38, 34, c, BOLD); cv.text(big, 114, 98, 54, WHITE, BOLD);
}
module.exports = { Link, kindOf, wetOf, whenOf, draw, SAMPLE, NEWS, SHOW_MS, WAIT_MS, NOW_MS, SOON_MS, LOW, REARM };
