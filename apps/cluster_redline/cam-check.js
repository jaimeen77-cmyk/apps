'use strict';
// (1.6.59, value check; the user: a sure way to know which way a speed camera checks) Does the car's own navigation tell
// of a camera only on the side it checks? While Warning recording is on, road-alerts.log gets `why: "cam"` lines:
//   stage "list"  a camera of the public list passed (also one left out as facing the other way): sure (certain | likely |
//                 no), off (degrees between our way and the camera's), limit, mates (others within 80 m), seen (seconds it
//                 was within 1 km with the navigation read), hit (of those, how often a camera event had its distance)
//   stage "nav"   a camera event of the car's from start to end: kind, limit, from / to (m), secs, list (matched or not)
//   stage "raw"   the first two events of each kind as sent, anything like a place left out
//   stage "state" the reading's state, on a change and every 5 minutes
// No position is written. Nothing shown changes.
const { SpeedCams, load, local } = require('./speed-cams');
const NEAR_M = 1000, SIDE_M = 25, MATE_M = 80, GONE_MS = 4000, EVERY_MS = 300000, FRESH_MS = 3000, MAX_LINES = 3000, CELL = 0.01;
const CAMERA = { speedCamera: 1, speedSectionCamera: 1 }, PLACE = /lat|lon|coord|position|name|street|address|id$/i;
const same = (a, b) => Math.abs(a - b) <= Math.max(50, b * 0.15);
function clean(v, depth) {
    if (v === null || typeof v !== 'object') return typeof v === 'string' ? v.slice(0, 40) : typeof v === 'bigint' ? String(v) : v;
    if (depth > 6) return '...';
    if (Array.isArray(v)) return v.slice(0, 4).map((x) => clean(x, depth + 1));
    const o = {}; Object.keys(v).slice(0, 20).forEach((k) => { o[k] = PLACE.test(k) ? '-' : clean(v[k], depth + 1); }); return o;
}
class CamCheck {
    constructor(write, data) { this.write = write; this.data = data || null; this.lines = 0; this.raws = {}; this.reset(); }
    reset() { this.way = new SpeedCams(this.data); this.near = new Map(); this.fixAt = null; this.nav = null; this.replyAt = null; this.stateKey = null; this.stateAt = null; this.passed = 0; this.navs = 0; this.kinds = {}; }
    out(o) { if (this.lines >= MAX_LINES) return; this.lines++; this.write(Object.assign({ why: 'cam' }, o)); }
    /** at: ms; pos: the helper's {lat, lon, at}; alerts: VehicleAlerts; speed: km/h or null; guiding: whose route is on (provider) or null. */
    tick(at, pos, alerts, speed, guiding) {
        this.way.position(pos, at);
        const reply = alerts.last && alerts.at !== null && at - alerts.at <= FRESH_MS ? alerts.last : null, events = reply ? reply.events.filter((e) => CAMERA[e.kind]) : [];
        const v = typeof speed === 'number' ? Math.round(speed) : null;
        const f = this.way.fix;
        if (f && f.at !== this.fixAt && at - f.t <= 5000 && this.way.heading !== null) { this.fixAt = f.at; this.place(f, reply, events, v, guiding); }
        if (reply && alerts.at !== this.replyAt) { this.replyAt = alerts.at; this.events(at, reply, events, v, guiding); }
        if (this.nav && at - this.nav.at > GONE_MS) this.endNav();
        const key = [alerts.state, (alerts.types || []).join(), alerts.error, !!f, guiding || null].join('|');
        if (key !== this.stateKey || at - this.stateAt >= EVERY_MS) {
            this.stateKey = key; this.stateAt = at;
            this.out({ stage: 'state', state: alerts.state, types: alerts.types, error: alerts.error, replies: alerts.replies, kinds: Object.assign({}, this.kinds), position: !!f, guide: guiding || null, passed: this.passed, navs: this.navs });
        }
    }
    // a new position: the list's cameras around, and those passed since the last one
    place(f, reply, events, v, guiding) {
        const t = load(this.data), h = this.way.heading, r = h * Math.PI / 180, ux = Math.sin(r), uy = Math.cos(r), ci = Math.floor(f.lat / CELL), cj = Math.floor(f.lon / CELL), now = new Map();
        for (let di = -1; di <= 1; di++) for (let dj = -2; dj <= 2; dj++) for (const i of t.cells.get((ci + di) + '|' + (cj + dj)) || []) {
            const [x, y] = local(f.lat, f.lon, t.lat[i], t.lon[i]), d = Math.hypot(x, y); if (d > NEAR_M) continue;
            const c = this.near.get(i) || { along: null, seen: 0, hit: 0 }, along = x * ux + y * uy, side = Math.abs(x * uy - y * ux);
            if (reply && along > 0) { c.seen++; if (events.some((e) => e.m !== null && same(e.m, d))) { c.hit++; if (this.nav) this.nav.list = true; } }
            if (c.along !== null && c.along > 0 && along <= 0 && c.along - along < 150 && side <= SIDE_M) {
                const w = t.way[i]; let mates = 0;
                for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of t.cells.get((Math.floor(t.lat[i] / CELL) + a) + '|' + (Math.floor(t.lon[i] / CELL) + b)) || []) if (j !== i) { const q = local(t.lat[i], t.lon[i], t.lat[j], t.lon[j]); if (Math.hypot(q[0], q[1]) <= MATE_M) mates++; }
                this.passed++;
                this.out({ stage: 'list', sure: !w ? 'no' : w <= 120 ? 'certain' : 'likely', off: w ? Math.round(Math.abs((h - (w - 1) % 120 * 3 + 540) % 360 - 180)) : null, limit: t.limit[i], flags: t.flags[i], mates, seen: c.seen, hit: c.hit, v, guide: guiding || null });
            }
            c.along = along; now.set(i, c);
        }
        this.near = now;
    }
    events(at, reply, events, v, guiding) {
        reply.events.forEach((e) => {
            this.kinds[e.kind] = (this.kinds[e.kind] || 0) + 1;
            if ((this.raws[e.kind] || 0) < 2 && Object.keys(this.raws).length < 12) { this.raws[e.kind] = (this.raws[e.kind] || 0) + 1; let s = null; try { s = JSON.stringify(clean(e.item, 0)).slice(0, 700); } catch (x) {} this.out({ stage: 'raw', kind: e.kind, item: s }); }
        });
        const e = events.reduce((a, b) => !a || b.m !== null && (a.m === null || b.m < a.m) ? b : a, null); if (!e) return;
        // the next camera: another kind or limit, or suddenly further away
        if (this.nav && (this.nav.kind !== e.kind || this.nav.limit !== e.limit || e.m !== null && this.nav.to !== null && e.m > this.nav.to + 150)) this.endNav();
        if (!this.nav) this.nav = { kind: e.kind, limit: e.limit, from: e.m, to: e.m, t0: at, at, list: false, v, guide: guiding || null };
        this.nav.to = e.m; this.nav.at = at;
    }
    endNav() {
        const n = this.nav, m = (x) => x === null ? null : Math.round(x); this.nav = null; this.navs++;
        this.out({ stage: 'nav', kind: n.kind, limit: n.limit, from: m(n.from), to: m(n.to), secs: Math.round((n.at - n.t0) / 1000), list: n.list, v: n.v, guide: n.guide });
    }
}
module.exports = { CamCheck, clean };
