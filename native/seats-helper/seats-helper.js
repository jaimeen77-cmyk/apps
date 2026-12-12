'use strict';
// seats-helper: the Seats app's own helper, as root (the head unit's SOME/IP policy lets uid 0 see services an app's uid
// does not). Not the HUD Redline helper and not Comfort: nothing of theirs is used.
//
// 0.1.0 (the user: a new, small Seats app; how the car moves a seat is to be found as root): the seat check only.
//   - The app connects to /run/seats-helper/seats.sock (0666) and, while its "Seat check" is on, sends
//     {"t":"cmd","check":true} once a second. 5 s without it ends the check.
//   - While the check runs: one seats-someip subscribes the seat, door and ignition interfaces (seat-check.js) read
//     only, and a page on port 18890 serves seats.txt to a phone on the car's Wi-Fi (private addresses only, the
//     firewall rule tagged seats-helper-share removed when the check ends).
//   - Once a second the helper tells the app how far it is: {"t":"seats","v":VERSION,"check":{...},"page":{...}}.
//   - Nothing is sent to the car: seats-someip only subscribes, no method is called, no field set.
// With no app connected nothing runs but the socket: no SOME/IP, no page, no timer work.
const net = require('net'), fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process');
const { SeatCheck } = require('./seat-check');
const VERSION = '0.1.0';
const DIR = process.env.SEATS_HELPER_DIR || '/run/seats-helper', SOCK = path.join(DIR, 'seats.sock');
const BIN = process.env.SEATS_SOMEIP || path.join(__dirname, 'seats-someip');
const PORT = Number(process.env.SEATS_PORT) > 0 ? Number(process.env.SEATS_PORT) : 18890, TAG = 'seats-helper-share';
const ASK_MS = 5000, LOCAL = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.0.0/16'], CHAIN = ['ip', 'filter', 'input'];
const log = (s) => { try { process.stdout.write(new Date().toISOString() + ' ' + s + '\n'); } catch (e) {} };
const check = new SeatCheck(process.env.SEATS_CATALOG, process.env.SEATS_OAP_ROOT);
const clients = new Set();
let child = null, askedAt = 0, tick = null;

// --- the firewall rule for the page (nft; a failure leaves the page reachable only where the car already allows it)
function nft(args) { return new Promise((resolve, reject) => cp.execFile('nft', args, { timeout: 3000 }, (e, out, err) => (e ? reject(new Error(String(err || e.message).trim())) : resolve(String(out))))); }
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

// --- the page: / and /seats.txt, GET only
const page = { server: null, error: null, rule: null };
function seatsText() { return check.on || check.last ? check.text() : null; }
function serve(q, r) {
    const u = String(q.url || '').split('?')[0];
    if (q.method !== 'GET') { r.writeHead(405); return r.end(); }
    if (u === '/seats.txt') {
        const t = seatsText(); if (!t) { r.writeHead(404); return r.end(); }
        const b = Buffer.from(t);
        r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="seats.txt"', 'Content-Length': b.length });
        return r.end(b);
    }
    if (u !== '/') { r.writeHead(404); return r.end(); }
    const s = check.status();
    r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    r.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Seats</title>' +
        '<style>body{font-family:sans-serif;background:#11161c;color:#e6ebf0;padding:16px}a{color:#5ab0ff;font-size:22px}.no{color:#8a96a3}</style>' +
        '<h2>시트 값 확인</h2><p>인터페이스 ' + s.found + ' · 메서드 ' + s.methods + ' · 값 ' + s.values + ' · 바뀜 ' + s.changes + '</p>' +
        (seatsText() ? '<p><a href="/seats.txt">seats.txt 받기</a></p>' : '<p class="no">아직 없음</p>') +
        '<p class="no">읽기만 합니다. 차에 아무것도 보내지 않습니다.</p>');
}
function pageOn() {
    if (page.server) return;
    const s = http.createServer(serve);
    s.on('error', (e) => { page.error = String(e.code || e.message); log('page: ' + page.error); });
    s.listen(PORT, '0.0.0.0'); page.server = s; page.error = null;
    ruleOn().then(() => { page.rule = 'on'; }, (e) => { page.rule = 'error: ' + e.message.slice(0, 80); log('page firewall: ' + e.message); });
}
function pageOff() {
    if (!page.server) return;
    try { page.server.close(); } catch (e) {} page.server = null; page.rule = null;
    ruleOff().catch((e) => log('page firewall off: ' + e.message));
}

// --- the check's reader
function endChild(c) {
    if (!c) return; try { c.stdin.end(); } catch (e) {}
    setTimeout(() => { try { if (c.exitCode === null && c.signalCode === null) c.kill('SIGTERM'); } catch (e) {}
        setTimeout(() => { try { if (c.exitCode === null && c.signalCode === null) c.kill('SIGKILL'); } catch (e) {} }, 3000); }, 1000);
}
function startCheck() {
    let specs = []; try { specs = check.start(); } catch (e) { check.on = true; check.child = 'error'; log('seat check: ' + e.message); return; }
    pageOn();
    if (!specs.length) { check.child = 'none'; log('seat check: no seat interface found'); return; }
    let c; try { c = cp.spawn(BIN, specs, { stdio: ['pipe', 'pipe', 'inherit'] }); } catch (e) { check.child = 'error'; return; }
    child = c; check.child = 'starting'; let buf = '';
    c.stdout.on('data', (d) => { if (child !== c) return; buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) check.line(l); } if (buf.length > 1e6) buf = ''; });
    c.on('error', () => { if (child === c) check.child = 'error'; });
    c.on('exit', () => { if (child === c) { child = null; check.child = 'exited'; } });
    log('seat check started: ' + specs.length + ' subscriptions');
}
function stopCheck() {
    if (!check.on) return;
    const c = child; child = null; check.stop(); endChild(c); pageOff(); log('seat check ended');
}
function message() {
    return JSON.stringify({ t: 'seats', v: VERSION, check: check.status(), page: { listening: !!page.server, error: page.error, rule: page.rule,
        urls: page.server ? addresses().map((a) => ({ iface: a.iface, url: 'http://' + a.ip + ':' + PORT + '/' })) : [] }, saved: !!check.last }) + '\n';
}
function command(l) {
    let c = null; try { c = JSON.parse(l); } catch (e) { return; } if (!c || c.t !== 'cmd') return;
    if (c.check === true) { askedAt = Date.now(); if (!check.on) startCheck(); }
    else if (c.check === false) stopCheck();
}
function send() { const m = message(); clients.forEach((s) => { try { s.write(m); } catch (e) {} }); }
// once a second, only while an app is connected: the status, and the check ended when no longer asked
function sync() {
    if (clients.size && !tick) tick = setInterval(() => { if (check.on && Date.now() - askedAt > ASK_MS) stopCheck(); send(); }, 1000);
    if (!clients.size && tick) { clearInterval(tick); tick = null; stopCheck(); }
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
    const bye = () => { stopCheck(); try { fs.unlinkSync(SOCK); } catch (e) {} setTimeout(() => process.exit(0), 300); };
    process.on('SIGTERM', bye); process.on('SIGINT', bye);
    return server;
}
if (require.main === module) serveSocket();
module.exports = { VERSION, PORT, command, message, seatsText, serve, serveSocket, check, stopCheck, clients, sync, page };
