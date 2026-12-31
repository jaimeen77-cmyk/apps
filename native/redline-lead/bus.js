'use strict';
// 0.14.0 (the user: 18 redline-someip down to 9 made the CPU and the memory better and the app closed less often; why
// not only as many as asked?) the readers share redline-someip processes. Each reader (the main subscriptions, the
// position, the ACC display, the parking radar, the turn signal, the probe, the AR log, ...) asks the bus for its specs
// as it did spawn() before and gets a stand-in with the same face (stdout 'data' lines, 'error', 'exit', stdin.end(),
// kill()). The bus runs one redline-someip for all of them whose services do not collide, and more only where a line
// could not be told apart: redline-someip's 'ev 0xSERVICE 0xEVENT HEX' carries no instance, so one service on two
// instances (the media player's USB, CarPlay and Android Auto instances, or a service on any instance) needs one each.
//   kind 'main':  the readers that stay while their feature is on, together
//   kind 'extra': the readers that come and go (the media player's instances, the probe's any-instance look), together
//                 where they can be, apart from the main one so that they do not restart it
//   kind 'alone': its own process (the catalog-wide explore, ~160 subscriptions)
// A reader added restarts the process it joins (redline-someip takes its specs at its start), once for all the readers
// added within DEBOUNCE_MS (the app asks for its features in one command); a reader gone does not restart it (its
// subscriptions stay until the next restart or until no reader is left, then the process ends).
// 0.15.64 (found with another user's probe.txt): a reader that joins a process already reading its specs (gone for a while, then
// back) is given what that process was told before, as a new subscription would be: registered, its services' availability and its
// fields' last value. Before, it knew none of them until the car sent the next value.
const EventEmitter = require('events');
const DEBOUNCE_MS = 700, RESTART_MS = 5000;

function hex4(s) { const n = parseInt(s, s && /^0x/i.test(s) ? 16 : 10); return isFinite(n) ? '0x' + ('000' + n.toString(16)).slice(-4) : String(s).toLowerCase(); }
/** 'SVC:INST:MAJOR:GROUP:EVT[,EVT]:f' -> {sid, inst, events: [..]} (the sid and events as redline-someip prints them). */
function parseSpec(s) { const p = String(s).split(':'); return { sid: hex4(p[0]), inst: Number(p[1]), events: (p[4] || '').split(',').filter((x) => x).map(hex4) }; }
/** The services a list of specs reads, {sid: instance}, or null when it reads one service on two instances. */
function instancesOf(specs) { const m = {}; for (let i = 0; i < specs.length; i++) { const p = parseSpec(specs[i]); if (m[p.sid] !== undefined && m[p.sid] !== p.inst) return null; m[p.sid] = p.inst; } return m; }
function fits(map, v) { return Object.keys(v.map).every((sid) => map[sid] === undefined || map[sid] === v.map[sid]); }
/** One process's arguments: each spec once, the fields' first (a field asked as an event too stays a field). */
function argsOf(specs) { const seen = {}, out = []; specs.forEach((s) => { if (!seen[s]) { seen[s] = true; out.push(s); } }); return out.filter((s) => /:f$/.test(s)).concat(out.filter((s) => !/:f$/.test(s))); }

function Bus(spawnFn, bin, opts) {
    this.spawnFn = spawnFn; this.bin = bin; this.opts = opts || {}; this.readers = []; this.procs = []; this.timer = null;
    this.debounce = typeof this.opts.debounce === 'number' ? this.opts.debounce : DEBOUNCE_MS;
    this.restartMs = typeof this.opts.restartMs === 'number' ? this.opts.restartMs : RESTART_MS;
    this.started = 0;   // processes started, for probe.txt and the tests
}
/** A stand-in child for a reader of these specs. */
Bus.prototype.open = function (specs, kind) {
    const v = new EventEmitter(), self = this; v.stdout = new EventEmitter(); v.specs = specs.slice(); v.kind = kind || 'main'; v.closed = false;
    v.map = instancesOf(v.specs); if (!v.map) { v.kind = 'alone'; v.map = {}; }
    v.ev = {}; v.specs.forEach((s) => { const p = parseSpec(s); if (!v.ev[p.sid]) v.ev[p.sid] = {}; p.events.forEach((e) => { v.ev[p.sid][e] = true; }); });
    v.stdin = { end: () => self.close(v) }; v.kill = () => self.close(v); v.proc = null;
    this.readers.push(v); this.plan(); return v;
};
Bus.prototype.close = function (v) {
    if (v.closed) return; v.closed = true;
    const i = this.readers.indexOf(v); if (i >= 0) this.readers.splice(i, 1);
    const p = v.proc; v.proc = null;
    if (p) { p.members = p.members.filter((m) => m !== v); if (!p.members.length) this.end(p); }
    setImmediate(() => v.emit('exit', 0, null));
};
Bus.prototype.plan = function () { if (this.timer) return; this.timer = setTimeout(() => { this.timer = null; this.repack(); }, this.debounce); };
/** The groups the readers make now: [{kind, map, members, specs}]. */
Bus.prototype.groups = function () {
    const out = [];
    this.readers.forEach((v) => {
        let g = v.kind === 'alone' ? null : out.find((x) => x.kind === v.kind && fits(x.map, v));
        if (!g) { g = { kind: v.kind, map: {}, members: [], specs: [] }; out.push(g); }
        Object.keys(v.map).forEach((sid) => { g.map[sid] = v.map[sid]; }); g.members.push(v); g.specs = g.specs.concat(v.specs);
    });
    return out;
};
Bus.prototype.repack = function () {
    const groups = this.groups(), keep = [];
    groups.forEach((g) => {
        // a process already reading all of the group's specs, of its kind, is kept (no restart)
        let p = this.procs.find((x) => keep.indexOf(x) < 0 && x.kind === g.kind && g.kind !== 'alone' && g.specs.every((s) => x.args.indexOf(s) >= 0) && fits(x.map, { map: g.map }));
        if (!p && g.kind === 'alone') p = this.procs.find((x) => keep.indexOf(x) < 0 && x.kind === 'alone' && x.members.length === 1 && x.members[0] === g.members[0]);
        const kept = !!p; if (!p) p = this.start(g);
        const back = kept ? g.members.filter((v) => v.proc !== p) : [];
        g.members.forEach((v) => { v.proc = p; }); p.members = g.members; keep.push(p); back.forEach((v) => this.tell(p, v));
    });
    this.procs.filter((p) => keep.indexOf(p) < 0).forEach((p) => this.end(p));
    this.procs = keep;
};
/** The lines the process p gave before, those that still hold, to the reader v. */
Bus.prototype.tell = function (p, v) {
    if (!p.child) return; const say = (l) => { if (!v.closed) v.stdout.emit('data', l + '\n'); };
    if (p.ok) say('ok');
    Object.keys(p.av).filter((k) => v.ev[k.split(' ')[0]]).forEach((k) => say(p.av[k]));
    Object.keys(p.last).forEach((k) => { const [sid, e] = k.split(' '); if (v.ev[sid] && v.ev[sid][e]) say(p.last[k]); });
};
Bus.prototype.start = function (g) {
    const p = { kind: g.kind, map: Object.assign({}, g.map), args: argsOf(g.specs), members: g.members.slice(), child: null, ended: false, timer: null, ok: false, av: {}, last: {}, fields: {} };
    p.args.filter((s) => /:f$/.test(s)).forEach((s) => { const f = parseSpec(s); f.events.forEach((e) => { p.fields[f.sid + ' ' + e] = true; }); });
    this.spawn(p); return p;
};
Bus.prototype.spawn = function (p) {
    let c = null; this.started++;
    try { c = this.spawnFn(this.bin, p.args, { stdio: ['pipe', 'pipe', 'inherit'] }); } catch (e) { p.members.forEach((v) => v.emit('error', e)); this.later(p); return; }
    p.child = c; p.ok = false; p.av = {}; p.last = {}; let buf = '';
    c.stdout.on('data', (d) => { if (p.child !== c) return; buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) this.route(p, l); } if (buf.length > 1e6) buf = ''; });
    c.on('error', (e) => { if (p.child === c) p.members.forEach((v) => v.emit('error', e)); });
    c.on('exit', () => { if (p.child !== c) return; p.child = null; this.later(p); });
};
/** A process that ended by itself started again RESTART_MS later while its readers are still there. */
Bus.prototype.later = function (p) { if (p.ended || p.timer) return; p.timer = setTimeout(() => { p.timer = null; if (!p.ended && p.members.length && !p.child) this.spawn(p); }, this.restartMs); };
Bus.prototype.end = function (p) {
    if (p.ended) return; p.ended = true; if (p.timer) { clearTimeout(p.timer); p.timer = null; }
    const i = this.procs.indexOf(p); if (i >= 0) this.procs.splice(i, 1);
    const c = p.child; p.child = null; if (!c) return;
    try { c.stdin.end(); } catch (e) {}
    setTimeout(() => { try { if (c.exitCode === null && c.signalCode === null) c.kill('SIGTERM'); } catch (e) {}
        setTimeout(() => { try { if (c.exitCode === null && c.signalCode === null) c.kill('SIGKILL'); } catch (e) {} }, 3000); }, 1000);
};
/** A line to the readers it is for: an event to those reading that event (else that service), an availability to
 *  those reading that service, the rest ('ok', 'error ...') to all. */
Bus.prototype.route = function (p, l) {
    const f = l.split(' '); let to = p.members;
    if (f[0] === 'ok') p.ok = true;
    else if (f[0] === 'av' && f.length >= 4) { p.av[f[1] + ' ' + f[2]] = l; if (f[3] !== '1') Object.keys(p.last).forEach((k) => { if (k.split(' ')[0] === f[1]) delete p.last[k]; }); }
    else if (f[0] === 'ev' && f.length >= 4 && p.fields[f[1] + ' ' + f[2]]) p.last[f[1] + ' ' + f[2]] = l;
    if (f[0] === 'ev' && f.length >= 3) { to = p.members.filter((v) => v.ev[f[1]] && v.ev[f[1]][f[2]]); if (!to.length) to = p.members.filter((v) => v.ev[f[1]]); }
    else if (f[0] === 'av' && f.length >= 2) to = p.members.filter((v) => v.ev[f[1]]);
    const d = l + '\n'; to.slice().forEach((v) => { if (!v.closed) v.stdout.emit('data', d); });
};
/** For probe.txt: the processes ({kind, readers, specs, running}). */
Bus.prototype.list = function () { return this.procs.map((p) => ({ kind: p.kind, readers: p.members.map((v) => v.name || '?'), specs: p.args.length, running: !!p.child })); };

module.exports = { Bus, parseSpec, instancesOf, argsOf, DEBOUNCE_MS, RESTART_MS };
