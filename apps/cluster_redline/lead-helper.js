'use strict';
// The car ahead from Cluster Redline's root helper (native/redline-lead, a separate Store tool, 1.3.74). On the user's
// car the head unit's SOME/IP policy keeps the driving assistant's services from this app's uid ("not offered"), but
// uid 0 receives them: the front camera's object list and the radar's GapVehicleAhead. The helper subscribes them as
// root (read only) and serves what it decodes on /run/redline-lead/lead.sock, one JSON line at a time:
//   {t: 'lead', at, child, avail: {'0xf139': bool, ...}, cam: {rx, lead: {m, y, id, type} | null, n, at},
//    radar: {rx, front: {id, gapX, qualifier, ...} | null, gap: {qualifier, status, gap, ...} | null, at}}
// Without the helper (not installed): 'absent', tried again every 3 s, after two minutes every 10 s, while the badge is on.
// (1.5.105, the user: the CPU; probe-2 of 2026-12-10: 'lead-helper onData' 3 % of the JS thread) the car ahead, the lane
// lines and the shared helper (worker.js) each had their own connection: every line (10 a second) read three times and
// written three times by the helper. Now they share one connection (open while any of them is on) and each line is
// read once. A caller's own connect (the tests) keeps its own connection, as before.
const SOCK = '/run/redline-lead/lead.sock', RETRY_MS = 10000, SOON_MS = 3000, SOON = 40;   // (1.6.85) every 3 s in the first two minutes: at the engine's start the helper may come a little after the app
class Link {
    constructor(clock, connect) { this.clock = clock || Date.now; this.connect = connect || ((path) => require('net').connect(path)); this.sock = null; this.state = 'off'; this.retryAt = 0; this.buf = ''; this.last = null; this.lines = 0; this.misses = 0; this.users = new Set(); }
    want(user, on, now) {
        if (on) this.users.add(user); else this.users.delete(user);
        if (!this.users.size) { if (this.sock) { try { this.sock.destroy(); } catch (e) {} } this.sock = null; this.state = 'off'; this.last = null; return; }
        if (this.sock || (now !== undefined && now < this.retryAt)) return;
        let s; try { s = this.connect(SOCK); } catch (e) { this.state = 'absent'; this.retryAt = (now || 0) + this.pause(); return; }
        this.sock = s; this.state = 'connecting'; this.buf = ''; this.lines = 0;
        s.on('connect', () => { if (this.sock === s) this.state = 'connected'; });
        const onData = (d) => {
            if (this.sock !== s) return; const wt = require('./work-meter').start(); this.state = 'connected'; this.buf += d;
            let i; while ((i = this.buf.indexOf('\n')) >= 0) { const l = this.buf.slice(0, i); this.buf = this.buf.slice(i + 1); let m = null; try { m = JSON.parse(l); } catch (e) {}
                if (m && m.t === 'wheel' && typeof m.hex === 'string') { const w = { hex: m.hex.slice(0, 16), at: m.at }; this.users.forEach((u) => { u.wheel = w; }); continue; }   // (1.5.64, helper 0.13.28)
                if (m && (m.t === 'msg' || m.t === 'call' || m.t === 'roller' || m.t === 'plan' || m.t === 'replied' || m.t === 'link' || m.t === 'screens' || m.t === 'lyrics')) { this.users.forEach((u) => { if (u.onEvent) try { u.onEvent(m); } catch (e) {} }); continue; }   // (1.6.65, helper 0.15.0) a phone's message, the wheel's roller; 'link' since 1.6.85: forgotten in 1.6.83, so no weather and no battery came
                if (m && m.t === 'lead') { if (m.keep && this.last) { if (m.probe === undefined) m.probe = this.last.probe; if (m.ar === undefined) m.ar = this.last.ar; if (m.power === undefined) m.power = this.last.power; if (m.capture === undefined) m.capture = this.last.capture; if (m.phoneCheck === undefined) m.phoneCheck = this.last.phoneCheck; }   /* (1.5.88, helper 0.14.5) the probe's values as soon as one changes */   /* (helper 0.13.29) their status once a second */
                    this.last = m; this.lines++; const now = this.clock(); this.users.forEach((u) => u.take(m, now)); } }
            if (this.buf.length > 524288) this.buf = '';   /* (1.6.17) 512 KB: the 192 x 192 cover (helper 0.14.17) makes a line of ~150 KB */
            require('./work-meter').add('helper', wt);   /* (1.5.73) its time measured */
        };
        if (s.setEncoding) s.setEncoding('utf8');   // (1.6.73) a letter cut in two between two reads stays whole
        s.on('data', onData); try { const ow = require('./opt-watch'); ow.neverOptimize('lead-helper.js data', onData); ow.add('lead-helper.js data', onData); } catch (e) {}   /* (1.5.92, probe-6: optimized and lost 39 times) in the interpreter */   /* (1.5.85) watched for V8 optimizing it again and again */
        const gone = () => { if (this.sock !== s) return; this.sock = null; this.state = this.lines ? 'lost' : 'absent'; this.retryAt = this.clock() + this.pause(); };
        s.on('error', gone); s.on('close', gone);
    }
    pause() { return ++this.misses <= SOON ? SOON_MS : RETRY_MS; }
    send(obj) { if (!this.sock || this.state !== 'connected') return false; try { this.sock.write(JSON.stringify(obj) + '\n'); return true; } catch (e) { return false; } }
}
let shared = null;
class LeadHelper {
    // onMessage(msg, now): each line; clock: the caller's monotonic ms
    constructor(onMessage, clock, connect) {
        this.onMessage = onMessage || (() => {}); this.clock = clock || Date.now;
        this.link = connect ? new Link(this.clock, connect) : (shared = shared || new Link(this.clock));
        this.last = null; this.wheel = null; this.lastAt = null; this.lines = 0; this.on = false;
    }
    get state() { return this.on ? this.link.state : 'off'; }
    take(m, now) { this.last = m; this.lastAt = now; this.lines++; try { this.onMessage(m, now); } catch (e) {} }
    sync(on, now) {
        this.on = !!on;
        this.link.want(this, this.on, now);
    }
    // a command to the helper (0.5.0: the nav-probe.log page), one JSON line; false while not connected
    send(obj) { return this.on ? this.link.send(obj) : false; }
    status() {
        const m = this.last || {};
        return { version: m.v || null, state: this.state, lines: this.lines, child: m.child || null, avail: m.avail || {}, cam: m.cam ? { rx: m.cam.rx, n: m.cam.n, lead: m.cam.lead, objects: Array.isArray(m.cam.objects) ? m.cam.objects.length : null } : null,
            radar: m.radar ? { rx: m.radar.rx, gapX: m.radar.front ? m.radar.front.gapX : null, qualifier: m.radar.front ? m.radar.front.qualifier : null, id: m.radar.front ? m.radar.front.id : null } : null };
    }
}
// (tests) a fresh shared connection
function resetShared() { if (shared) { shared.users.clear(); shared.want(null, false); } shared = null; }
module.exports = { LeadHelper, SOCK, resetShared };
