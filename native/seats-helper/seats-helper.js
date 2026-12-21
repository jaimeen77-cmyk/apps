'use strict';
// seats-helper: the Seats app's own helper, as root. Not the HUD Redline helper and not Comfort: nothing of theirs is used.
//
// 0.2.0 (the user, 2026-12-19: "the Seats app's log from the Seats app"): log download only. A page for a phone needs the
// head unit's firewall opened for its port, which only root can do; the Seats app cannot. So:
//   - The app connects to /run/seats-helper/seats.sock (0666) and, while its "Get logs" is on, sends
//     {"t":"cmd","logs":true,"dir":"<its data folder>"} once a second. 5 s without it (or {"logs":false}) closes the page.
//   - While asked: a page on port 18890 for a phone on the car's Wi-Fi (private addresses only; one firewall rule tagged
//     seats-helper-share, removed when the page closes) gives two files, each with its older part (.1) first:
//       seats.log    the Seats app's own log (its data folder: /var/opt/public/oap/oap_<n>/data only)
//       comfort.log  IterioDev Comfort's own log (/var/opt/iteriodev-comfort/comfort.log), read only
//   - Once a second the helper tells the app: {"t":"seats","v":VERSION,"page":{...},"files":{name: bytes | null}}.
//   - Nothing is sent to the car, nothing written but the firewall rule. Plain files only (no link followed), 8 MB each.
// 0.2.1 (the user: "a button to delete the old logs"): the app's Delete logs removes its own seats.log; Comfort's log is
// not this helper's (nor the app's) to change, so the app sends "since" (ms) with each ask and comfort.log is given from
// then on: its lines start with an ISO time; a line without one goes with the line before it. The file is left as it is.
// 0.3.0-0.4.0 followed the driver door in Comfort's log and checked the seat occupancy (SOME/IP) for the app; 0.5.0
// (Seats 0.15.0 reads the door itself; the occupancy was not offered with the car off): logs only again, optional.
// 0.6.0 (the user: "a button to check the seat occupancy"; Seats 0.16.0): while the app's Occupancy check asks
// ({"t":"cmd","occ":true} once a second; 5 s without it, {"occ":false} or no app ends it) occ-check.js searches the car's
// SOME/IP catalog for the seat occupancy, the occupant and the seat belt and seats-someip (this helper's own reader,
// back from 0.4.0: subscribe only) subscribes them; the status gives "occ" (each one's offered state and last bytes).
// With no app connected nothing runs but the socket. (0.1.0's seat check, SOME/IP read only, is gone with Seats 0.9.0.)
const net = require('net'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const VERSION = '0.6.0';
const { OccCheck } = require('./occ-check');
const BIN = process.env.SEATS_SOMEIP || path.join(__dirname, 'seats-someip');
const DIR = process.env.SEATS_HELPER_DIR || '/run/seats-helper', SOCK = path.join(DIR, 'seats.sock');
const PORT = Number(process.env.SEATS_PORT) > 0 ? Number(process.env.SEATS_PORT) : 18890, TAG = 'seats-helper-share';
const COMFORT_LOG = process.env.SEATS_COMFORT_LOG || '/var/opt/iteriodev-comfort/comfort.log';
const DIR_OK = process.env.SEATS_DIR_OK ? new RegExp(process.env.SEATS_DIR_OK) : /^\/var\/opt\/public\/oap\/oap_\d+\/data$/;
const ASK_MS = 5000, MAX_FILE = 8 * 1024 * 1024, LOCAL = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.0.0/16'], CHAIN = ['ip', 'filter', 'input'];
const NFT = process.env.SEATS_NFT || 'nft';
const log = (s) => { try { process.stdout.write(new Date().toISOString() + ' ' + s + '\n'); } catch (e) {} };
const clients = new Set();
let askedAt = 0, appDir = null, tick = null, since = 0;
const occ = { check: new OccCheck(process.env.SEATS_CATALOG, process.env.SEATS_OAP_ROOT), child: null, askedAt: 0 };

// --- the files: a plain file (no link followed), at most MAX_FILE; a log with its older part first
function readPlain(p) {
    let fd = null;
    try {
        fd = fs.openSync(p, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
        const st = fs.fstatSync(fd); if (!st.isFile() || st.size > MAX_FILE) return null;
        const b = Buffer.alloc(st.size); let o = 0; while (o < b.length) { const n = fs.readSync(fd, b, o, b.length - o, o); if (!n) break; o += n; }
        return b.slice(0, o);
    } catch (e) { return null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
const FILES = { 'seats.log': () => (appDir ? path.join(appDir, 'seats.log') : null), 'comfort.log': () => COMFORT_LOG };
function readLog(name) {
    const p = FILES[name] && FILES[name](); if (!p) return null;
    const parts = [p + '.1', p].map(readPlain).filter(Boolean);
    if (!parts.length) return null;
    const all = Buffer.concat(parts);
    return name === 'comfort.log' && since > 0 ? fromTime(all, since) : all;
}
// the lines from time t on (a line's leading ISO time; one without goes with the line before it)
function fromTime(buf, t) {
    let keep = false; const out = [];
    buf.toString('utf8').split('\n').forEach((l, i, a) => {
        if (i === a.length - 1 && l === '') return;
        const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z)\s/.exec(l);
        if (m) keep = Date.parse(m[1]) >= t;
        if (keep) out.push(l);
    });
    return Buffer.from(out.length ? out.join('\n') + '\n' : '', 'utf8');
}
function sizes() { const out = {}; Object.keys(FILES).forEach((n) => { const b = readLog(n); out[n] = b ? b.length : null; }); return out; }

// --- the firewall rule for the page (nft; a failure leaves the page reachable only where the car already allows it)
function nft(args) { return new Promise((resolve, reject) => cp.execFile(NFT, args, { timeout: 3000 }, (e, out, err) => (e ? reject(new Error(String(err || e.message).trim())) : resolve(String(out))))); }
async function ruleOff() {
    const out = await nft(['-a', 'list', 'chain'].concat(CHAIN));
    const handles = out.split('\n').filter((l) => l.indexOf('comment "' + TAG + '"') >= 0).map((l) => (/# handle (\d+)\s*$/.exec(l) || [])[1]).filter(Boolean);
    for (const h of handles) await nft(['delete', 'rule'].concat(CHAIN, ['handle', h]));
}
async function ruleOn() {
    await ruleOff().catch(() => {});
    await nft(['insert', 'rule'].concat(CHAIN, ['ip', 'saddr', '{ ' + LOCAL.join(', ') + ' }', 'tcp', 'dport', String(PORT), 'accept', 'comment', '"' + TAG + '"']));
}
const isPrivate = (a) => { const p = String(a).split('.').map(Number); return p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168); };
/** the head unit's private IPv4 addresses, the car's own Wi-Fi (wlan_bridge) first */
function addresses() {
    let all = {}; try { all = os.networkInterfaces(); } catch (e) {}
    const list = [];
    Object.keys(all).forEach((n) => (all[n] || []).forEach((a) => { if ((a.family === 'IPv4' || a.family === 4) && !a.internal && isPrivate(a.address)) list.push({ iface: n, ip: a.address }); }));
    return list.sort((a, b) => (a.iface === 'wlan_bridge' ? 0 : 1) - (b.iface === 'wlan_bridge' ? 0 : 1)).filter((a, i, l) => l.findIndex((o) => o.ip === a.ip) === i);
}

// --- the page: /, /seats.log, /comfort.log; GET only
const page = { server: null, error: null, rule: null };
function serve(q, r) {
    const u = String(q.url || '').split('?')[0].replace(/^\//, '');
    if (q.method !== 'GET') { r.writeHead(405); return r.end(); }
    if (FILES[u]) {
        const b = readLog(u); if (!b) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="' + u + '"', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
        return r.end(b);
    }
    if (u !== '') { r.writeHead(404); return r.end(); }
    const s = sizes(), kb = (n) => Math.max(1, Math.round(n / 1024)) + ' KB';
    const row = (n, label) => '<p>' + label + '<br>' + (s[n] === null ? '<span class="no">아직 없음</span>' : '<a href="/' + n + '">' + n + ' 받기</a> · ' + kb(s[n])) + '</p>';
    r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    r.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seats logs</title>' +
        '<style>body{font-family:sans-serif;background:#11161c;color:#e6ebf0;padding:16px}a{color:#5ab0ff;font-size:22px}.no{color:#8a96a3}</style>' +
        '<h2>시트 Easy Access · 기록 받기</h2>' + row('seats.log', '시트 앱 기록 (Comfort가 알려 준 상태와 위치, 앱이 보낸 명령)') +
        row('comfort.log', 'Comfort 기록 (IterioDev Comfort: 시트 동작 결과, 시동, 문)') +
        '<p class="no">읽기만 합니다. 차에 아무것도 보내지 않습니다.</p>');
}
function pageOn() {
    if (page.server) return;
    const s = http.createServer(serve);
    s.on('error', (e) => { page.error = String(e.code || e.message); log('page: ' + page.error); });
    s.listen(PORT, '0.0.0.0'); page.server = s; page.error = null;
    ruleOn().then(() => { page.rule = 'on'; }, (e) => { page.rule = 'error: ' + e.message.slice(0, 80); log('page firewall: ' + e.message); });
    log('logs page open on ' + PORT);
}
function pageOff() {
    if (!page.server) return;
    try { page.server.close(); } catch (e) {} page.server = null; page.rule = null;
    ruleOff().catch((e) => log('page firewall off: ' + e.message));
    log('logs page closed');
}
// --- 0.6.0: the seat occupancy check (read only), only while the app asks
function occOn() {
    occ.askedAt = Date.now();
    if (occ.check.on) return;
    const specs = occ.check.start();
    log('occupancy check: ' + occ.check.found.list.length + ' interfaces of ' + occ.check.found.total + ', ' + specs.length + ' subscribed');
    let c; try { c = occ.spawn(BIN, specs, { stdio: ['pipe', 'pipe', 'ignore'] }); } catch (e) { occ.check.child = 'error'; occ.check.error = String(e.code || e.message); return; }
    occ.child = c; occ.check.child = 'started'; let buf = '';
    c.on('error', (e) => { occ.check.child = 'error'; occ.check.error = String(e.code || e.message); });
    c.on('exit', () => { if (occ.child === c) { occ.child = null; if (occ.check.on && occ.check.child !== 'error') occ.check.child = 'ended'; } });
    if (c.stdout) {
        c.stdout.setEncoding('utf8');
        c.stdout.on('data', (d) => { buf += d; if (buf.length > 65536) buf = ''; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); occ.check.line(l); } });
    }
}
function occOff() {
    const c = occ.child; occ.child = null;
    if (c) try { if (c.stdin) c.stdin.end(); c.kill(); } catch (e) {}
    if (occ.check.on) log('occupancy check off');
    occ.check.stop();
}
occ.spawn = (bin, args, o) => cp.spawn(bin, args, o);
function message() {
    return JSON.stringify({ t: 'seats', v: VERSION, page: { listening: !!page.server, error: page.error, rule: page.rule,
        urls: page.server ? addresses().map((a) => ({ iface: a.iface, url: 'http://' + a.ip + ':' + PORT + '/' })) : [] },
        files: page.server ? sizes() : null, occ: occ.check.status() }) + '\n';
}
function command(l) {
    let c = null; try { c = JSON.parse(l); } catch (e) { return; } if (!c || c.t !== 'cmd') return;
    if (c.logs === true) {
        if (typeof c.dir === 'string' && DIR_OK.test(c.dir)) appDir = c.dir;
        since = typeof c.since === 'number' && isFinite(c.since) && c.since > 0 ? c.since : 0;
        askedAt = Date.now(); pageOn();
    } else if (c.logs === false) pageOff();
    if (c.occ === true) occOn(); else if (c.occ === false) occOff();
}
function send() { const m = message(); clients.forEach((s) => { try { s.write(m); } catch (e) {} }); }
// once a second, only while an app is connected: the status, and the page closed when no longer asked
function sync() {
    if (clients.size && !tick) tick = setInterval(() => { if (page.server && Date.now() - askedAt > ASK_MS) pageOff(); if (occ.check.on && Date.now() - occ.askedAt > ASK_MS) occOff(); send(); }, 1000);
    if (!clients.size && tick) { clearInterval(tick); tick = null; pageOff(); occOff(); }
}
function serveSocket() {
    try { fs.mkdirSync(DIR); } catch (e) {}   // (systemd's RuntimeDirectory makes it; Node 8 has no recursive)
    try { fs.unlinkSync(SOCK); } catch (e) {}
    const server = net.createServer((s) => {
        clients.add(s); sync(); s.write(message());
        let b = ''; s.on('error', () => {});
        s.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); command(l); } if (b.length > 65536) b = ''; });
        s.on('close', () => { clients.delete(s); sync(); });
    });
    server.listen(SOCK, () => { try { fs.chmodSync(SOCK, 0o666); } catch (e) {} log('seats-helper ' + VERSION + ' listening ' + SOCK); });
    const bye = () => { pageOff(); occOff(); try { fs.unlinkSync(SOCK); } catch (e) {} setTimeout(() => process.exit(0), 300); };
    process.on('SIGTERM', bye); process.on('SIGINT', bye);
    return server;
}
if (require.main === module) serveSocket();
module.exports = { VERSION, PORT, occ, occOff, command, message, serve, serveSocket, readLog, sizes, clients, sync, page, pageOff };
