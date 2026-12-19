'use strict';
// redline-lead 0.8.0 (0.8.1: the folder's path tidied and its real place checked; 0.9.0: also services.txt, the car's
// service descriptions, services.js): Cluster Redline's logs for a phone, read only, while the app asks for it ({t: 'cmd', share: true,
// dir: its data folder}). A small page on PORT gives two files of that folder and nothing else:
//   nav-probe.log    what the navigation sent (Received turns → Record to a file)
//   road-alerts.log  the cut-in / pedestrian warnings recorded (QR log collection → Warning recording, Save a miss)
// each with its older part (<name>.1) put first, and both together as redline-logs.tar.gz. One firewall rule of its own
// (tagged TAG) lets private addresses reach that port; both go when the app stops asking or leaves. Nothing can be sent
// to the car. (0.4.0 served scene clips; 0.5.0-0.7.0 nav-probe.log only.)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib'), child = require('child_process');
// 18885: 18884 is the GIF player's (127.0.0.1, lending GIFs to Cluster Redline); sharing it, one of the two could not listen
const { Services } = require('./services');
const GIFS = require('./gifs');
// 0.10.1 (the user): 18889. On the user's car another app answered on 18885 ("Invalid link"), so this page never opened.
const PORT = 18889, BRIDGE = 'wlan_bridge', TAG = 'redline-lead-share';
const LOCAL = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '169.254.0.0/16'], CHAIN = ['ip', 'filter', 'input'];
// the only folder: an OAP app's data folder; the only files in it
const DIR_OK = /^\/var\/opt\/public\/oap\/oap_\d+\/data$/;
// (0.13.12, app 1.5.22) nav-probe.log is no longer recorded nor listed on the page; kept here for older apps' commands
// (0.13.14, app 1.5.41) economy.log: the Fuel economy check's values, one line a second while it is on
// (0.13.24, app 1.5.60) ar.log: the AR turn check's values, written by the helper (ar-log.js)
// (0.14.13, app 1.5.110) power.log: the power-off check, written by the helper (power-log.js)
const FILES = ['nav-probe.log', 'road-alerts.log', 'economy.log', 'ar.log', 'power.log'];
// (0.14.18, Seats 0.12.0; the user: the seat went back and forth after a driver change) two logs of other places, read
// only, to see which mover did what: Comfort's own comfort.log (IterioDev's service: its job results, the car on / off,
// the doors) and the Seats app's seats.log (its data folder, found as oap_<n>/data/seats.log). Each with its older part.
const COMFORT_LOG = process.env.REDLINE_COMFORT_LOG || '/var/opt/iteriodev-comfort/comfort.log';
const OAP_ROOT = process.env.REDLINE_OAP_ROOT || '/var/opt/public/oap';
function seatsLog() {
    let apps = []; try { apps = fs.readdirSync(OAP_ROOT).filter((n) => /^oap_\d+$/.test(n)).sort(); } catch (e) {}
    const found = apps.map((a) => path.join(OAP_ROOT, a, 'data', 'seats.log')).filter((p) => sizePlain(p) !== null || sizePlain(p + '.1') !== null);
    return found[0] || null;
}
const OTHER = { 'comfort.log': () => COMFORT_LOG, 'seats.log': seatsLog };
// (0.5.0's form, kept for the check: a file must be one of FILES in such a folder)
const ALLOWED = /^\/var\/opt\/public\/oap\/oap_\d+\/data\/(nav-probe|road-alerts|economy|ar)\.log$/;
function nft(args) { return new Promise((resolve, reject) => child.execFile('nft', args, { timeout: 3000 }, (e, out, err) => (e ? reject(new Error(String(err || e.message).trim())) : resolve(String(out))))); }
async function ruleOff() {
    const out = await nft(['-a', 'list', 'chain'].concat(CHAIN));
    const handles = out.split('\n').filter((l) => /comment "redline-lead-(share|clips)"/.test(l)).map((l) => (/# handle (\d+)\s*$/.exec(l) || [])[1]).filter(Boolean);
    for (const h of handles) await nft(['delete', 'rule'].concat(CHAIN, ['handle', h]));
}
// any interface (the car's own Wi-Fi, or a Wi-Fi the car joined), private senders only
async function ruleOn() {
    await ruleOff().catch(() => {});
    await nft(['insert', 'rule'].concat(CHAIN, ['ip', 'saddr', '{ ' + LOCAL.join(', ') + ' }', 'tcp', 'dport', String(PORT), 'accept', 'comment', '"' + TAG + '"']));
}
const octets = (a) => String(a).split('.').map(Number);
const isPrivate = (a) => { const p = octets(a); return p[0] === 10 || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168); };
/** The head unit's private IPv4 addresses, the car's own Wi-Fi (wlan_bridge) first: [{iface, ip}]. */
function addresses() {
    let all = {}; try { all = os.networkInterfaces(); } catch (e) {}
    const list = [];
    Object.keys(all).forEach((n) => (all[n] || []).forEach((a) => { if ((a.family === 'IPv4' || a.family === 4) && !a.internal && isPrivate(a.address)) list.push({ iface: n, ip: a.address }); }));
    return list.sort((a, b) => (a.iface === BRIDGE ? 0 : 1) - (b.iface === BRIDGE ? 0 : 1)).filter((a, i, l) => l.findIndex((o) => o.ip === a.ip) === i);
}
/** The folder a command names (dir, or 0.5.0's file), or null when it is not an app's data folder. 0.8.1: the path is
 *  tidied first (a trailing slash, "." / ".."), and its real place (symlinks resolved) is checked too and then used, so
 *  a data folder reached through a link works and a link out of it does not. */
function folderOf(c) {
    let p = null;
    if (c && typeof c.dir === 'string' && c.dir) p = c.dir;
    else if (c && typeof c.file === 'string' && FILES.indexOf(path.basename(c.file)) >= 0) p = path.dirname(c.file);
    if (!p || p[0] !== '/') return null;
    const tidy = path.resolve(p);
    let real = null; try { real = fs.realpathSync(tidy); } catch (e) {}
    if (real && DIR_OK.test(real)) return real;
    if (!real && DIR_OK.test(tidy)) return tidy;   // (not there yet: the app makes it)
    return null;
}
// a plain file only (no symlink, read without following one: root reads the app's folder), at most 8 MB; null otherwise
function readPlain(p) {
    let fd = null;
    try {
        fd = fs.openSync(p, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
        const st = fs.fstatSync(fd); if (!st.isFile() || st.size > 8 * 1024 * 1024) return null;
        const b = Buffer.alloc(st.size); let o = 0; while (o < b.length) { const n = fs.readSync(fd, b, o, b.length - o, o); if (!n) break; o += n; }
        return b.slice(0, o);
    } catch (e) { return null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
function sizePlain(p) { try { const st = fs.lstatSync(p); return st.isFile() ? st.size : null; } catch (e) { return null; } }
// a minimal ustar archive of [{name, data}]
function tar(entries) {
    const parts = [];
    entries.forEach((e) => {
        const h = Buffer.alloc(512), put = (s, o, n) => h.write(s, o, n, 'ascii'), oct = (v, n) => v.toString(8).padStart(n - 1, '0') + '\0';
        put(e.name, 0, 100); put(oct(0o644, 8), 100, 8); put(oct(0, 8), 108, 8); put(oct(0, 8), 116, 8); put(oct(e.data.length, 12), 124, 12);
        put(oct(Math.floor(Date.now() / 1000), 12), 136, 12); h.fill(' ', 148, 156); put('0', 156, 1); put('ustar\0', 257, 6); put('00', 263, 2);
        let sum = 0; for (let i = 0; i < 512; i++) sum += h[i]; put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
        parts.push(h, e.data, Buffer.alloc((512 - (e.data.length % 512)) % 512));
    });
    parts.push(Buffer.alloc(1024));
    return Buffer.concat(parts);
}
class Share {
    constructor(log, services) { this.log = log || (() => {}); this.server = null; this.dir = null; this.error = null; this.rule = null; this.services = services || new Services(); this.logs = true; this.gif = false; this.used = {}; }
    // c: the app's command ({share, dir} or 0.5.0's {share, file}). 0.13.0: {logs: false} without the logs (QR log
    // collection off), {gif: true} the phone's My GIFs page (gifs.js) open for uploads, {gifUsed: {scene: name}}
    sync(on, c) {
        const dir = on ? folderOf(c) : null;
        this.logs = !!on && !(c && c.logs === false); this.gif = !!on && !!(c && c.gif === true);
        this.used = c && c.gifUsed && typeof c.gifUsed === 'object' ? c.gifUsed : {};
        if (on && c && !dir) { this.error = 'folder not allowed: ' + String(c.dir || c.file || '').slice(0, 80); on = false; }
        if (on && dir) this.dir = dir;
        if (on && !this.server) {
            const s = http.createServer((q, r) => this.serve(q, r));
            s.on('error', (e) => { this.error = String(e.code || e.message); this.log('share: ' + this.error); });
            s.listen(PORT, '0.0.0.0'); this.server = s; this.error = null;
            ruleOn().then(() => { this.rule = 'on'; }, (e) => { this.rule = 'error: ' + e.message.slice(0, 80); this.log('share firewall: ' + e.message); });
        } else if (!on && this.server) {
            try { this.server.close(); } catch (e) {} this.server = null;
            if (this.services) this.services.cache = null;   // (0.9.0) the list made for the phone is not kept
            ruleOff().then(() => { this.rule = null; }, () => { this.rule = null; });
        }
    }
    // a log with its older part first; null when neither is there
    read(name) {
        if (OTHER[name]) { const p = OTHER[name](); const parts = p ? [p + '.1', p].map(readPlain).filter(Boolean) : []; return parts.length ? Buffer.concat(parts) : null; }
        if (!this.dir || FILES.indexOf(name) < 0) return null;
        const parts = [name + '.1', name].map((n) => readPlain(path.join(this.dir, n))).filter(Boolean);
        return parts.length ? Buffer.concat(parts) : null;
    }
    sizes() { const out = {}; FILES.forEach((n) => { let k = null; [n + '.1', n].forEach((p) => { const z = this.dir ? sizePlain(path.join(this.dir, p)) : null; if (z !== null) k = (k || 0) + z; }); out[n] = k; }); return out; }
    // (0.13.0) the phone's My GIFs: the page, the list, a GIF, upload and delete (uploads only while the app asks)
    serveGif(q, r, u) {
        const n = (/[?&]n=([^&]*)/.exec(String(q.url || '')) || [])[1] || '';
        const json = (code, v) => { const b = Buffer.from(JSON.stringify(v)); r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
        if (u === 'gif' && q.method === 'GET') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(GIFS.page(this.gif && !!this.dir)); }
        if (!this.gif || !this.dir) return json(403, { error: 'off' });
        if (u === 'gif/list' && q.method === 'GET') {
            const used = {}; Object.keys(this.used).forEach((s) => { const v = String(this.used[s] || ''); if (/^phone:/.test(v)) (used[v.slice(6)] = used[v.slice(6)] || []).push(s); });
            return json(200, { files: GIFS.list(this.dir), used });
        }
        if (u === 'gif/file' && q.method === 'GET') {
            let name = n; try { name = decodeURIComponent(n); } catch (e) {}
            const b = GIFS.read(this.dir, name); if (!b) { r.writeHead(404); return r.end(); }
            r.writeHead(200, { 'Content-Type': 'image/gif', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); return r.end(b);
        }
        if (u === 'gif/delete' && q.method === 'POST') { let name = n; try { name = decodeURIComponent(n); } catch (e) {} const v = GIFS.remove(this.dir, name); q.resume(); return json(v.ok ? 200 : 404, v); }
        if (u === 'gif/upload' && q.method === 'POST') {
            const len = Number(q.headers && q.headers['content-length']);
            if (isFinite(len) && len > GIFS.MAX_BYTES) { q.resume(); return json(413, { error: 'too_large' }); }
            const parts = []; let size = 0, over = false;
            q.on('data', (d) => { if (over) return; size += d.length; if (size > GIFS.MAX_BYTES) { over = true; parts.length = 0; } else parts.push(d); });
            q.on('end', () => { if (over) return json(413, { error: 'too_large' }); const v = GIFS.save(this.dir, n, Buffer.concat(parts)); if (v.ok) this.log('share: GIF kept ' + v.name); json(v.ok ? 200 : 400, v); });
            q.on('error', () => {});
            return;
        }
        r.writeHead(405); return r.end();
    }
    serve(q, r) {
        const u = String(q.url || '/').split('?')[0].replace(/^\//, '');
        if (/^gif(\/|$)/.test(u)) return this.serveGif(q, r, u);
        if (q.method !== 'GET') { r.writeHead(405); return r.end(); }
        // (0.13.0) the logs only while QR log collection is on (the server may be open for the GIFs alone)
        if (!this.logs && u !== '') { r.writeHead(404); return r.end(); }
        if (!this.logs) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Redline logs</title><style>' + GIFS.STYLE + '</style>' + GIFS.tabs('logs') + '<h2>Cluster Redline · QR 로그 수집</h2><p class="no">QR 로그 수집이 꺼져 있습니다. 차에서 <b>기본설정 → QR 로그 수집 → QR 켜짐</b>으로 켜면 여기서 받을 수 있습니다.</p>'); }
        if (FILES.indexOf(u) >= 0 || OTHER[u]) {
            const b = this.read(u); if (!b) { r.writeHead(404); return r.end(); }
            r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="' + u + '"', 'Content-Length': b.length });
            return r.end(b);
        }
        // 0.9.0: the car's service list, made when asked (services.js)
        if (u === 'services.txt') {
            let b = null; try { b = this.services.read(); } catch (e) { b = null; }
            if (!b) { r.writeHead(404); return r.end(); }
            r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="services.txt"', 'Content-Length': b.length });
            return r.end(b);
        }
        // 0.11.1: the probe's state (probe.js text()), when there is one
        if (u === 'probe.txt') {
            let t = null; try { t = this.probeText ? this.probeText() : null; } catch (e) { t = null; }
            if (!t) { r.writeHead(404); return r.end(); }
            const b = Buffer.from(t);
            r.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="probe.txt"', 'Content-Length': b.length });
            return r.end(b);
        }
        if (u === 'redline-logs.tar.gz') {
            const entries = FILES.concat(Object.keys(OTHER)).map((n) => ({ name: n, data: this.read(n) })).filter((e) => e.data);
            try { const sv = this.services.read(); if (sv) entries.push({ name: 'services.txt', data: sv }); } catch (e) {}
            try { const pt = this.probeText && this.probeText(); if (pt) entries.push({ name: 'probe.txt', data: Buffer.from(pt) }); } catch (e) {}
            if (!entries.length) { r.writeHead(404); return r.end(); }
            const gz = zlib.gzipSync(tar(entries));
            r.writeHead(200, { 'Content-Type': 'application/gzip', 'Content-Disposition': 'attachment; filename="redline-logs.tar.gz"', 'Content-Length': gz.length });
            return r.end(gz);
        }
        if (u !== '') { r.writeHead(404); return r.end(); }
        const s = this.sizes(), kb = (n) => Math.max(1, Math.round(n / 1024)) + ' KB';
        const other = (n, label) => { const b = this.read(n); return '<p>' + label + '<br>' + (!b ? '<span class="no">아직 없음</span>' : '<a href="/' + n + '">' + n + ' 받기</a> · ' + kb(b.length)) + '</p>'; };
        const row = (n, label) => '<p>' + label + '<br>' + (s[n] === null ? '<span class="no">아직 없음</span>' : '<a href="/' + n + '">' + n + ' 받기</a> · ' + kb(s[n])) + '</p>';
        r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        r.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Redline logs</title>' +
            '<style>' + GIFS.STYLE + 'p a{font-size:20px}.all{display:inline-block;margin-top:8px;padding:10px 16px;border:1px solid #5ab0ff;border-radius:8px}</style>' + GIFS.tabs('logs') +
            '<h2>Cluster Redline · QR 로그 수집</h2>' + row('road-alerts.log', '끼어들기·보행자 경고 기록') + row('ar.log', 'AR 길안내 값 기록 (NAV 탭 → 길안내 표시 → AR 회전 값 확인을 켜고 주행)') + row('power.log', '시동 끔 값 기록 (기본설정 → QR 로그 수집 → 시동 끔 값 확인)') + row('economy.log', '연비 값 기록 (기본설정 → QR 로그 수집 → 연비 값 확인)') +
            other('comfort.log', '시트: Comfort 기록 (IterioDev Comfort)') + other('seats.log', '시트: 시트 Easy Access 앱 기록') +
            '<p>차량 서비스 목록 (읽기 전용)<br><a href="/services.txt">services.txt 받기</a></p>' +
            '<p>날씨·주차 센서 확인 (도우미 0.11.1)<br>' + (this.probeText && this.probeText() ? '<a href="/probe.txt">probe.txt 받기</a>' : '<span class="no">아직 없음</span>') + '</p>' +
            '<p><a class="all" href="/redline-logs.tar.gz">모두 받기 (redline-logs.tar.gz)</a></p>');
    }
    status() { const l = addresses(), g = this.gif && this.dir ? GIFS.list(this.dir) : null;
        return { listening: !!this.server, urls: this.server ? l.map((a) => ({ iface: a.iface, url: 'http://' + a.ip + ':' + PORT + '/' })) : [], sizes: this.dir && this.logs ? this.sizes() : null, size: this.dir && this.logs ? this.sizes()['nav-probe.log'] : null, rule: this.rule, error: this.error,
            logs: this.logs, gif: g ? { on: true, count: g.length, bytes: g.reduce((a, f) => a + f.bytes, 0), names: g.slice(0, 8).map((f) => f.name) } : { on: false } }; }
    stop() { this.sync(false); }
}
module.exports = { Share, PORT, ALLOWED, DIR_OK, FILES, OTHER, addresses, tar, folderOf, readPlain };
