'use strict';
// redline-lead 0.15.0 (app 1.6.65, the user: KakaoTalk and text messages on the HUD, opened with the steering wheel's roller).
// While the app asks ({t: 'cmd', share: true, msg: true, dir}) share.js hands /msg... here:
//   GET  /msg          the pairing page: the phone app to download and a link that gives it this car's address and key
//   GET  /msg/app.apk  the phone app (native/hud-message)
//   POST /msg/send     one notification from it: base64(iv 12 | AES-256-GCM | tag 16) of {id, app, who, room, text}
//                      or a ringing call's {id, call, app, who, video}
// The key is made here once and kept in the app's data folder, readable by root only. The phone gets it from the QR code's
// part after '#', which a browser never sends over the network. A message is handed on to the app and not kept or logged.
// Roller: SteeringWheelPushButton's right roller (steps and press), subscribed as root, read only.
// Hold: while a message shows, the car's own list stays shut: the controller gate of appsKOR (mgu-inputgate 1.3.0, optional)
// takes the roller from the HMI as long as /run/mgu-renderd/wheelgate is fresh. Without it the car's list reacts too.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const KEY = 'msg-key', APK = path.join(__dirname, 'hud-message.apk'), MAX = 16 * 1024, KEEP_IDS = 200;
const IFACE = 'de.bmw.infotainment.controlelements.SteeringWheelPushButton', TARGETS = [[IFACE, ['statusRotarySteps', 'statusRotaryPress']]];
const REST = 127, STEPS_INVALID = 255, PRESS_INVALID = 3, GATE_MARK = 'mgu-inputgate-wheel:', TOUCH_MS = 200, GATE_CHECK_MS = 30000;
const str = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n) : '');

/** The data folder's key (32 bytes), made the first time; null when it cannot be kept. */
function keyOf(dir, make) {
    const p = path.join(dir, KEY); let fd = null;
    try {
        fd = fs.openSync(p, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
        const st = fs.fstatSync(fd), b = Buffer.alloc(32);
        // a file someone else could have written is not our key
        if (st.isFile() && st.size === 32 && st.uid === process.getuid() && !(st.mode & 0o077) && fs.readSync(fd, b, 0, 32, 0) === 32) return b;
    } catch (e) {} finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
    if (!make) return null;
    const b = crypto.randomBytes(32);
    try { try { fs.unlinkSync(p); } catch (e) {} fs.writeFileSync(p, b, { mode: 0o600, flag: 'wx' }); return b; } catch (e) { return null; }
}
const web64 = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** The message in a body, or null (another key, changed on the way, not a message). */
function open(key, body) {
    try {
        const b = Buffer.from(String(body), 'base64'); if (b.length < 29) return null;
        const d = crypto.createDecipheriv('aes-256-gcm', key, b.slice(0, 12)); d.setAuthTag(b.slice(b.length - 16));
        const v = JSON.parse(Buffer.concat([d.update(b.slice(12, b.length - 16)), d.final()]).toString('utf8'));
        // a call: {id, call: 'ring' (again every 4 s) | 'end', app: 'tel' | 'kakao', who, video}
        if (v.call) { const c = { id: str(v.id, 64), call: v.call === 'ring' ? 'ring' : 'end', app: v.app === 'kakao' ? 'kakao' : 'tel', who: str(v.who, 60), video: v.video === true }; return c.id ? c : null; }
        const m = { id: str(v.id, 64), app: v.app === 'kakao' ? 'kakao' : 'sms', who: str(v.who, 60), room: str(v.room, 60), text: str(v.text, 1000) };
        return m.id && (m.who || m.text) ? m : null;
    } catch (e) { return null; }
}
const PAGE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HUD 메시지</title><style>' + require('./gifs').STYLE +
    '.go{display:block;box-sizing:border-box;border:2px solid #5a6270;border-radius:12px;padding:20px;text-align:center;background:#1b2027;color:#eee;font-size:22px;font-weight:bold;text-decoration:none;margin:10px 0 24px}</style>' +
    '<h2>HUD Redline · 메시지 알림</h2><p>안드로이드폰의 카톡과 문자, 전화 온 사람을 HUD에 보여 줍니다.</p><h3>1. 앱 설치</h3><a class="go" href="/msg/app.apk">HUD 메시지 앱 받기</a>' +
    '<h3>2. 차와 연결</h3><a class="go" id="pair" href="#">설치한 앱에 연결하기</a><p id="st" class="no">앱을 설치한 뒤 누르세요.</p>' +
    '<script>var k=(/[#&]k=([\\w-]{43})/.exec(location.hash)||[])[1],a=document.getElementById("pair");' +
    'if(k)a.href="redlinemsg://pair?u="+encodeURIComponent(location.origin)+"&k="+k;else{a.style.display="none";document.getElementById("st").textContent="차 화면의 QR 코드로 이 페이지를 열어야 연결할 수 있습니다."}</script>';

class Messages {
    // send(obj): a line to the app
    constructor(send, opts) {
        const o = opts || {}; this.send = send || (() => {}); this.gateFile = o.gateFile || '/run/mgu-renderd/wheelgate'; this.proc = o.proc || '/proc';
        this.on = false; this.pair = false; this.dir = null; this.key = null; this.ids = []; this.count = 0; this.bad = 0; this.at = null;
        this.roller = { child: 'off', rx: 0, avail: null, missing: null }; this.list = []; this.pressed = false;
        this.timer = null; this.until = 0; this.gate = null; this.gateAt = -Infinity;
    }
    /** The app's command, each second: on, its (checked) data folder, pair: its pairing screen is open. */
    sync(on, dir, pair) {
        if (!on || !dir) { this.on = false; this.pair = false; this.key = null; this.dir = null; this.hold(0); return; }
        if (!this.key || this.dir !== dir) { this.dir = dir; this.key = keyOf(dir, true); }
        this.on = true; this.pair = !!pair;
    }
    status() { return this.on ? { on: true, count: this.count, bad: this.bad, at: this.at, key: this.pair && this.key ? web64(this.key) : undefined, error: this.key ? undefined : 'key', roller: this.roller, gate: this.gate } : { on: false }; }
    /** A decrypted message handed on once. */
    take(body) {
        const m = this.key && open(this.key, body); if (!m) { this.bad++; return { error: 'key' }; }
        if (this.ids.indexOf(m.id) < 0) { this.ids.push(m.id); if (this.ids.length > KEEP_IDS) this.ids.shift(); if (!m.call) this.count++; this.at = Date.now(); this.send(Object.assign({ t: m.call ? 'call' : 'msg' }, m)); }
        return { ok: true };
    }
    serve(q, r, u) {
        const json = (code, v) => { const b = Buffer.from(JSON.stringify(v)); r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
        if (!this.on) { q.resume(); return json(403, { error: 'off' }); }
        if (u === 'msg' && q.method === 'GET') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(PAGE); }
        if (u === 'msg/app.apk' && q.method === 'GET') {
            let b = null; try { b = fs.readFileSync(APK); } catch (e) {} if (!b) { r.writeHead(404); return r.end(); }
            r.writeHead(200, { 'Content-Type': 'application/vnd.android.package-archive', 'Content-Disposition': 'attachment; filename="hud-message.apk"', 'Content-Length': b.length }); return r.end(b);
        }
        if (u === 'msg/send' && q.method === 'POST') {
            const parts = []; let size = 0, over = false;
            q.on('data', (d) => { if (over) return; size += d.length; if (size > MAX) { over = true; parts.length = 0; } else parts.push(d); });
            q.on('end', () => { if (over) return json(413, { error: 'too_large' }); const v = this.on ? this.take(Buffer.concat(parts).toString('latin1')) : { error: 'off' }; json(v.ok ? 200 : 403, v); });
            q.on('error', () => {}); return;
        }
        q.resume(); r.writeHead(404); r.end();
    }
    // ---- the roller
    /** The redline-someip specs from the car's own descriptions; [] when it has none. */
    specs(root) { const r = require('./probe').specs(root, {}, TARGETS); this.list = r.list; this.roller = { child: 'off', rx: 0, avail: null, missing: r.missing.length ? r.missing : null }; this.pressed = false; return r.list.map((s) => s.spec); }
    line(l) {
        const p = String(l).split(' ');
        if (p[0] === 'ok') { this.roller.child = 'registered'; return; }
        if (p[0] === 'error') { this.roller.child = 'error'; return; }
        if (p[0] === 'av') { if (this.list.some((s) => s.sid === parseInt(p[1], 16))) this.roller.avail = p[3] === '1'; return; }
        if (p[0] !== 'ev' || !/^[0-9a-f]{2}/i.test(p[3] || '')) return;
        const s = this.list.find((x) => x.sid === parseInt(p[1], 16) && x.event === parseInt(p[2], 16)); if (!s) return;
        const v = parseInt(p[3].slice(0, 2), 16); this.roller.rx++;
        if (s.field === 'statusRotarySteps') { if (v !== REST && v !== STEPS_INVALID) this.send({ t: 'roller', steps: v - REST }); return; }
        if (v === PRESS_INVALID) return;
        const down = v === 1; if (down && !this.pressed) this.send({ t: 'roller', press: true }); this.pressed = down;
    }
    // ---- the hold
    /** Whether the HMI runs with a gate that holds the wheel (looked up at most every 30 s). */
    gated(now) {
        if (now - this.gateAt < GATE_CHECK_MS) return this.gate; this.gateAt = now; this.gate = false;
        try {
            const pid = fs.readdirSync(this.proc).filter((d) => /^\d+$/.test(d)).find((d) => { try { return /^(HmiMain3D|Hmi8)$/.test(fs.readFileSync(path.join(this.proc, d, 'comm'), 'utf8').trim()); } catch (e) { return false; } });
            const lib = pid && (/(\/\S*mgu-inputgate\S*\.so)/.exec(fs.readFileSync(path.join(this.proc, pid, 'maps'), 'utf8')) || [])[1];
            this.gate = !!lib && fs.readFileSync(lib).indexOf(GATE_MARK) >= 0;
        } catch (e) {}
        return this.gate;
    }
    /** The roller kept from the car for ms (at most 2 s; the app repeats it), 0: given back at once. */
    hold(ms) {
        const now = Date.now();
        if (!(ms > 0)) { this.until = 0; if (this.timer) { clearInterval(this.timer); this.timer = null; try { fs.utimesSync(this.gateFile, 1, 1); } catch (e) {} } return; }
        if (!this.on || !this.gated(now)) return;
        this.until = now + Math.min(ms, 2000); if (this.timer) return;
        const touch = () => { if (Date.now() > this.until) return this.hold(0); try { fs.writeFileSync(this.gateFile, 'roller'); } catch (e) { this.gate = false; this.hold(0); } };
        this.timer = setInterval(touch, TOUCH_MS); touch();
    }
}
module.exports = { Messages, keyOf, open, web64, KEY, IFACE };
