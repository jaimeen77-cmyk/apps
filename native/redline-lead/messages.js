'use strict';
// redline-lead 0.15.0 (app 1.6.65, the user: KakaoTalk and text messages on the HUD, opened with the steering wheel's roller).
// While the app asks ({t: 'cmd', share: true, msg: true, dir}) share.js hands /msg... here:
//   GET  /msg          the pairing page: the phone app to download and a link that gives it this car's address and key
//   GET  /msg/app.apk  the phone app (native/hud-message)
//   POST /msg/send     one notification from it: base64(iv 12 | AES-256-GCM | tag 16) of {id, app, who, room, text}
//                      or a ringing call's {id, call, app, who, video}
//                      (0.15.13, phone app 1.11: same, decline, answer, text, replies: what the driver can do with it; answered at its end)
//                      or the calendar's next days {id, plan} (0.15.6)
//                      or what became of a reply {id, replied, ok} (0.15.7)
//   POST /msg/link     (0.15.11, phone app 1.9) {id, battery: {p, charging}, weather}, sealed the same, every few minutes; answered
//                      sealed too: {for: id, weather: wanted, lat, lon: the car's place rounded to 0.05 degrees (about 5 km)}
//   POST /msg/wait     (0.15.7, phone app 1.5) {id, wait: true}, sealed the same: answered when the driver chose a reply, sealed too
//                      ({for: id, rid, same, text}, for a call with act: answer, decline or text), or with nothing after 25 s; the phone asks again for 3 minutes after a message
//   POST /msg/screens (0.15.15, phone app 1.13) the HUD screens kept on the phone, and the car's own to it (screens.js)
//   POST /msg/lyrics  (0.15.50, phone app 1.44) the lyrics' site asked over the phone's internet (lyrics-way.js)
//   POST /msg/cams    (0.15.30, phone app 1.24) a speed camera file from the paired phone (cams.js): the bytes iv 12 | AES-256-GCM | tag 16,
//                      not base64, of a line {id, cams: 'put'} and the file, or {id, cams: 'ask'} alone; answered sealed: {for: id, ok, count, date} or
//                      {for: id, error}, to 'ask' {for: id, now: {count, date} or null, public: the same of the public list (0.15.49)}. The car's screen need not be open: the key says who it is
//   GET  /msg/find     (0.15.14, phone app 1.12) {hud: 'redline', pair: its pairing screen is open}: how the phone finds the car without the QR
//   POST /msg/pair     (0.15.14) the key for the six digits on that screen (pair.js)
// The key is made here once and kept in the app's data folder, readable by root only. The phone gets it from the QR code's
// part after '#', which a browser never sends over the network, or with the screen's six digits (pair.js). A message is handed on to the app and not kept or logged.
// Roller: SteeringWheelPushButton's right roller (steps and press), subscribed as root, read only.
// Hold: while a message shows, the car's own list stays shut: the controller gate of appsKOR (mgu-inputgate 1.3.0, optional)
// takes the roller from the HMI as long as /run/mgu-renderd/wheelgate is fresh. Without it the car's list reacts too.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Pairing } = require('./pair'), SCREENS = require('./screens'), CAMS = require('./cams'), LYRICS = require('./lyrics-way');
const KEY = 'msg-key', APK = path.join(__dirname, 'hud-message.apk'), MAX = 512 * 1024, KEEP_IDS = 200;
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
/** message.log (the user: "should it not be logged whether the messages come?"): each step of a message or a call, in the
 *  phone, here and on the HUD. Never a name, a number, a text or the key; at most two parts of 512 KB. (0.15.3, the user: not
 *  piled up) Only while the app asks ({msgRec: true}, its phone message check on); else nothing is written and the file deleted. */
const LOG = 'message.log', LOG_PART = 512 * 1024;
function clock(t) { const d = new Date(t), two = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()); }
const ascii = (v, n) => String(v).replace(/[^ -~]/g, '').slice(0, n);
function write(dir, lines) {
    if (!dir || !lines.length) return; let fd = null;
    const p = path.join(dir, LOG);
    try {
        try { if (fs.lstatSync(p).size > LOG_PART) fs.renameSync(p, p + '.1'); } catch (e) {}
        fd = fs.openSync(p, fs.constants.O_WRONLY | fs.constants.O_APPEND | fs.constants.O_CREAT | (fs.constants.O_NOFOLLOW || 0), 0o644);
        if (fs.fstatSync(fd).isFile()) fs.writeSync(fd, lines.join('\n') + '\n');
    } catch (e) {} finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
function drop(dir) { [LOG, LOG + '.1'].forEach((f) => { try { fs.unlinkSync(path.join(dir, f)); } catch (e) {} }); }
/** (0.15.7) a reply for the phone, sealed as its own messages are. */
function seal(key, o) { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv); return Buffer.concat([iv, c.update(JSON.stringify(o), 'utf8'), c.final(), c.getAuthTag()]).toString('base64'); }
const WAIT_MS = 25000, REPLY_MS = 8000, ACTS = ['answer', 'decline', 'text'];
/** (0.15.30) What /msg/cams got: {id, put: the file's bytes} or {id, ask: true}; null: another key, changed on the way. */
function openCams(key, b) {
    try {
        if (b.length < 29) return null; const d = crypto.createDecipheriv('aes-256-gcm', key, b.slice(0, 12)); d.setAuthTag(b.slice(b.length - 16));
        const all = Buffer.concat([d.update(b.slice(12, b.length - 16)), d.final()]), n = all.indexOf(10); if (n < 0 || n > 300) return null;
        const v = JSON.parse(all.toString('utf8', 0, n)), id = str(v.id, 64); if (!id) return null;
        return v.cams === 'put' ? { id, put: all.slice(n + 1) } : v.cams === 'ask' ? { id, ask: true } : null;
    } catch (e) { return null; }
}
/** The message in a body, or null (another key, changed on the way, not a message). */
function open(key, body) {
    try {
        const b = Buffer.from(String(body), 'base64'); if (b.length < 29) return null;
        const d = crypto.createDecipheriv('aes-256-gcm', key, b.slice(0, 12)); d.setAuthTag(b.slice(b.length - 16));
        const v = JSON.parse(Buffer.concat([d.update(b.slice(12, b.length - 16)), d.final()]).toString('utf8'));
        // a call: {id, call: 'ring' (again every 4 s) | 'end', app: 'tel' | 'kakao', who, video}
        const log = Array.isArray(v.log) ? v.log.slice(0, 60).map((l) => ascii(l, 200)).filter(Boolean) : [];
        if (v.link === true) { const id = str(v.id, 64); return id ? { m: Object.assign({ id, link: true }, linkOf(v)), log } : null; }
        if (v.screens === true) { const m = SCREENS.read(v); return m ? { m, log: [] } : null; }
        if (v.lyrics === true) { const m = LYRICS.read(v); return m ? { m, log: [] } : null; }
        if (v.wait === true) { const id = str(v.id, 64); return id ? { m: { id, wait: true }, log } : null; }
        if (v.replied) { const id = str(v.id, 64); return id ? { m: { id, replied: str(v.replied, 40), ok: v.ok === true }, log } : null; }
        if (Array.isArray(v.plan)) { const id = str(v.id, 64); return id ? { m: { id, plan: planOf(v.plan) }, log } : null; }
        if (v.call) { const c = { id: str(v.id, 64), call: v.call === 'ring' ? 'ring' : 'end', app: v.app === 'kakao' ? 'kakao' : 'tel', who: str(v.who, 60), video: v.video === true }; if (v.answered === true) c.answered = true;
            if (c.call === 'ring' && v.decline === true && v.same) Object.assign(c, { same: str(v.same, 40), decline: true, answer: v.answer === true, text: v.text === true }, repliesOf(v.replies)); return c.id ? { m: Object.assign(c, emojiOf(v.emoji)), log } : null; }
        const m = { id: str(v.id, 64), app: v.app === 'kakao' ? 'kakao' : 'sms', who: str(v.who, 60), room: str(v.room, 60), text: str(v.text, 1000) };
        return m.id && (m.who || m.text) ? { m: Object.assign(m, v.same ? { same: str(v.same, 16) } : {}, v.same && v.reply === true ? Object.assign({ reply: true }, repliesOf(v.replies)) : {}, emojiOf(v.emoji), photoOf(v.photo)), log } : null;
    } catch (e) { return null; }
}
/** (0.15.11, phone app 1.9) the phone's battery and the weather it fetched: {at, tz, code, temp, hours: [{e, mm, cm, p}]}. */
function linkOf(v) {
    const n = (x) => typeof x === 'number' && isFinite(x), or = (x) => (n(x) ? x : null), b = v.battery, w = v.weather, out = {};
    if (b && n(b.p)) out.battery = Object.assign({ p: b.p, charging: b.charging === true }, b.quiet === true ? { quiet: true } : {});
    if (w && n(w.at)) out.weather = { at: w.at, tz: or(w.tz), code: or(w.code), temp: or(w.temp), hours: (Array.isArray(w.hours) ? w.hours : []).slice(0, 24).filter((h) => h && n(h.e) && n(h.mm) && n(h.cm)).map((h) => ({ e: h.e, mm: h.mm, cm: h.cm, p: or(h.p) })) };
    return out;
}
const PLACE_MS = 600000, near = (v) => Math.round(Math.round(v * 20) / 20 * 100) / 100;
/** The car's place, rounded to 0.05 degrees; null: none that is fresh. */
function placeNear(p, now) { const v = p && [p.map, p.raw].find((x) => x && x.valid && typeof x.lat === 'number' && typeof x.lon === 'number' && now - x.at < PLACE_MS); return v ? { lat: near(v.lat), lon: near(v.lon) } : null; }
/** (0.15.6, phone app 1.4) the calendar's next days: [{f, t: the day's start and end, l: [{h: "10:30", e: its end, s: title}]}];
 *  the app keeps the last list for the next greeting (phone-plan.js), nothing of it is kept or logged here. */
function planOf(v) { const n = (x) => typeof x === 'number' && isFinite(x);
    return v.slice(0, 8).filter((d) => d && n(d.f) && n(d.t) && Array.isArray(d.l)).map((d) => ({ f: d.f, t: d.t, l: d.l.slice(0, 20).filter((i) => i && n(i.e)).map((i) => ({ h: str(i.h, 6), e: i.e, s: str(i.s, 60) })) })); }
/** (0.15.4, phone app 1.2) the message's emoji as the phone drew them: {emoji: deflated 44 x 44 picture, base64}, at most 12. */
function emojiOf(v) {
    const out = {}; let n = 0; if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    Object.keys(v).slice(0, 12).forEach((k) => { if (k.length <= 32 && typeof v[k] === 'string' && v[k].length <= 14000 && /^[A-Za-z0-9+/]+=*$/.test(v[k])) { out[k] = v[k]; n++; } });
    return n ? { emoji: out } : {};
}
/** (0.15.8, phone app 1.6) the ready replies as written in the phone app, at most 8 of 60 letters; none: the app's own. */
function repliesOf(v) { const l = Array.isArray(v) ? v.slice(0, 8).map((s) => str(s, 60)).filter(Boolean) : []; return l.length ? { replies: l } : {}; }
/** (0.15.4) the message's picture: {w, h: at most 190, z: RGB rows deflated, base64}; same: a message told again with it. */
function photoOf(v) { return v && [v.w, v.h].every((n) => Number.isInteger(n) && n > 0 && n <= 190) && typeof v.z === 'string' && v.z.length <= 200000 && /^[A-Za-z0-9+/]+=*$/.test(v.z) ? { photo: { w: v.w, h: v.h, z: v.z } } : {}; }
const PAGE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HUD 메시지</title><style>' + require('./gifs').STYLE +
    '.go{display:block;box-sizing:border-box;border:2px solid #5a6270;border-radius:12px;padding:20px;text-align:center;background:#1b2027;color:#eee;font-size:22px;font-weight:bold;text-decoration:none;margin:10px 0 24px}</style>' +
    '<h2>HUD Redline · 전화기 연동</h2><p>안드로이드폰의 카톡과 문자, 전화 온 사람(전화 거절하고 문자 보내기), 오늘 일정, 날씨, 폰 배터리를 HUD에 보여 주고, 폰에서 꾸민 HUD 화면을 차에서 받아옵니다. 단속 카메라 파일도 폰에서 올립니다.</p><h3>1. 앱 설치</h3><a class="go" href="/msg/app.apk">HUD 메시지 앱 받기 (1.67)</a><p>전에 설치했으면 그대로 덮어 설치하세요. 연결과 권한은 남습니다.</p>' +
    '<h3>2. 차와 연결</h3><a class="go" id="pair" href="#">설치한 앱에 연결하기</a><p id="st" class="no">앱을 설치한 뒤 누르세요.</p>' +
    '<script>var k=(/[#&]k=([\\w-]{43})/.exec(location.hash)||[])[1],a=document.getElementById("pair");' +
    'if(k)a.href="redlinemsg://pair?u="+encodeURIComponent(location.origin)+"&k="+k;else{a.style.display="none";document.getElementById("st").textContent="차 화면의 QR 코드로 이 페이지를 열어야 연결할 수 있습니다."}</script>';

class Messages {
    // send(obj): a line to the app
    constructor(send, opts) {
        const o = opts || {}; this.send = send || (() => {}); this.gateFile = o.gateFile || '/run/mgu-renderd/wheelgate'; this.proc = o.proc || '/proc';
        this.on = false; this.pair = false; this.rec = null; this.dir = null; this.key = null; this.ids = []; this.count = 0; this.bad = 0; this.at = null; this.power = null;
        this.roller = { child: 'off', rx: 0, avail: null, missing: null }; this.list = []; this.pressed = false; this.downAt = 0; this.waiting = null; this.reply = null;
        this.digits = new Pairing(seal, o); this.screens = new SCREENS.Screens((v) => seal(this.key, v), (v) => this.send(v), (t) => this.note('car', t)); this.lyrics = new LYRICS.LyricsWay((v) => seal(this.key, v), (v) => this.send(v), (t) => this.note('car', t)); this.weather = false; this.place = o.place || (() => null);
        this.timer = null; this.until = 0; this.gate = null; this.gateAt = -Infinity;
    }
    note(from, what) { if (this.on && this.dir && this.rec) write(this.dir, [clock(Date.now()) + ' ' + from + ' ' + ascii(what, 200)]); }
    /** The app's command, each second: on, its (checked) data folder, pair: its pairing screen is open, rec: message.log wanted;
     *  opening: another number each time that screen is opened, so closed and opened between two commands is seen too. */
    sync(on, dir, pair, rec, opening) {
        if (!on || !dir) { this.note('car', 'phone messages off, or the app gone'); this.on = false; this.pair = false; this.power = null; this.digits.close(); if (this.key) { this.screens.off(); this.lyrics.sync(false); } this.key = null; this.dir = null; this.hold(0); this.answer(null); this.drop(); return; }
        if (!this.key || this.dir !== dir) { this.dir = dir; this.key = keyOf(dir, true); this.rec = null; }
        if (this.rec !== !!rec) { this.rec = !!rec; if (!rec) drop(dir); else if (this.on) this.note('car', 'recording on'); }
        const first = !this.on; this.on = true; if (first) this.note('car', 'phone messages on' + (this.key ? '' : ', no key could be kept'));
        if (!!pair !== this.pair) this.note('car', pair ? 'pairing screen open' : 'pairing screen closed'); 
        if (!!pair !== this.pair || pair && opening !== this.opening) { if (pair) this.digits.open(); else this.digits.close(); } this.opening = opening; this.pair = !!pair;
    }
    status() { return this.on ? { on: true, count: this.count, bad: this.bad, at: this.at, key: this.pair && this.key ? web64(this.key) : undefined, digits: this.pair && this.key ? this.digits.status() : undefined, error: this.key ? undefined : 'key', roller: this.roller, gate: this.gate, screens: this.screens.status(), lyrics: this.lyrics.status() } : { on: false }; }
    /** A decrypted message handed on once. */
    take(body) {
        const o = this.key && open(this.key, body); if (!o) { this.bad++; this.note('car', 'refused: not from the paired phone (' + (this.key ? 'another key' : 'no key here') + ')'); return { error: 'key' }; }
        const m = o.m; if (this.rec) write(this.dir, o.log.map((l) => 'phone ' + l));
        if (m.wait || m.link || m.screens || m.lyrics) return { error: 'key' };   // only at /msg/wait, /msg/link, /msg/screens, /msg/lyrics
        if (m.replied) { this.note('car', 'reply: the phone says ' + (m.ok ? 'sent' : 'not sent')); this.send({ t: 'replied', rid: m.replied, ok: m.ok }); return { ok: true }; }
        if (m.plan) { this.note('car', 'received the schedule, days ' + m.plan.length + ', events ' + m.plan.reduce((k, d) => k + d.l.length, 0)); this.send({ t: 'plan', days: m.plan }); return { ok: true }; }
        if (this.ids.indexOf(m.id) < 0) {
            const ring = m.call === 'ring' && this.ringing === m.app; if (m.call) this.ringing = m.call === 'ring' ? m.app : null;
            if (!ring) this.note('car', 'received ' + m.app + (m.call ? ' call ' + m.call : ', text ' + m.text.length) + ', name ' + m.who.length + (m.emoji ? ', emoji ' + Object.keys(m.emoji).length : '') + (m.photo ? ', picture ' + m.photo.w + ' x ' + m.photo.h : ''));
            this.ids.push(m.id); if (this.ids.length > KEEP_IDS) this.ids.shift(); if (!m.call) this.count++; this.at = Date.now();
            // gate: whether the roller can be kept from the car while this call rings (else a short press stays the car's own answer)
            this.send(Object.assign({ t: m.call ? 'call' : 'msg' }, m, m.decline ? { gate: this.gated(this.at) === true } : {})); }
        return { ok: true };
    }
    // ---- a reply to the phone (0.15.7)
    /** The driver chose one: to the phone that waits, or that asks within 8 s; else the app is told that it did not go. */
    replyTo(c) {
        const o = { rid: str(c.rid, 40), same: str(c.same, 40), text: str(c.text, 200) }; if (ACTS.indexOf(c.act) >= 0) o.act = c.act; if (!this.on || !o.rid || !o.same || !o.text && (!o.act || o.act === 'text')) return;
        this.drop(); this.note('car', (o.act ? 'call: ' + o.act + ' chosen, text ' : 'reply chosen, text ') + o.text.length + (this.waiting ? '' : ', no phone waits yet'));
        this.reply = o; o.timer = setTimeout(() => { if (this.reply !== o) return; this.reply = null; this.note('car', 'reply: no phone came for it'); this.send({ t: 'replied', rid: o.rid, ok: false }); }, REPLY_MS);
        this.answer(o);
    }
    drop() { if (this.reply) { clearTimeout(this.reply.timer); this.reply = null; } }
    /** The waiting phone's request answered, with a reply or with nothing. */
    answer(o) {
        const w = this.waiting; if (!w) return; this.waiting = null; clearTimeout(w.timer);
        if (o && this.key) { this.drop(); this.note('car', 'reply handed to the phone'); w.json(200, { ok: true, r: seal(this.key, { for: w.id, rid: o.rid, same: o.same, text: o.text, act: o.act }) }); } else w.json(200, { ok: true });
    }
    wait(body, r, json) {
        const o = this.on && this.key && open(this.key, body); if (!this.on) return json(403, { error: 'off' }); if (!o || !o.m.wait) { this.bad++; return json(403, { error: 'key' }); }
        this.answer(null); const w = this.waiting = { id: o.m.id, json }; w.timer = setTimeout(() => { if (this.waiting === w) this.answer(null); }, WAIT_MS);
        r.on('close', () => { if (this.waiting === w) { this.waiting = null; clearTimeout(w.timer); } });   // the phone went away
        if (this.reply) this.answer(this.reply);
    }
    /** (0.15.11) the phone's state; the place only while the app has its weather on. */
    link(body, json) {
        const o = this.on && this.key && open(this.key, body); if (!this.on) return json(403, { error: 'off' }); if (!o || !o.m.link) { this.bad++; return json(403, { error: 'key' }); }
        const m = o.m; if (this.rec) write(this.dir, o.log.map((l) => 'phone ' + l));
        if (this.ids.indexOf(m.id) < 0) { if (m.battery) this.power = { t: 'link', battery: m.battery, at: Date.now() }; this.ids.push(m.id); if (this.ids.length > KEEP_IDS) this.ids.shift(); this.send(Object.assign({ t: 'link' }, m.battery ? { battery: m.battery } : {}, m.weather && this.weather ? { weather: m.weather } : {})); }
        const at = this.weather ? placeNear(this.place(), Date.now()) : null; this.note('car', 'phone state' + (m.battery ? ', battery' : '') + (m.weather ? ', weather' : '') + (!this.weather ? '; weather off here' : at ? '; place given' : '; no place yet'));
        json(200, { ok: true, r: seal(this.key, Object.assign({ for: m.id, weather: this.weather }, this.lyrics.on ? { lyrics: true } : {}, at || {})) });
    }
    /** (0.15.42) for an app that connects (it started again): the phone's battery as told last, else it waits for the phone's next
     *  round; null: none, or messages are off. */
    known() { return this.on && this.power ? this.power : null; }
    /** (0.15.15) the phone's saved HUD screens. */
    saved(body, r, json) {
        const o = this.on && this.key && open(this.key, body); if (!this.on) return json(403, { error: 'off' }); if (!o || !o.m.screens) { this.bad++; return json(403, { error: 'key' }); }
        this.screens.poll(o.m, r, json);
    }
    /** (0.15.50) the lyrics' way over the phone. */
    words(body, r, json) {
        const o = this.on && this.key && open(this.key, body); if (!this.on) return json(403, { error: 'off' }); if (!o || !o.m.lyrics) { this.bad++; return json(403, { error: 'key' }); }
        this.lyrics.poll(o.m, r, json);
    }
    /** (0.15.30) the paired phone's speed camera file: the car keeps the list made of it, the file itself is not kept. */
    cams(body, json) {
        if (!this.on || !this.key) return json(403, { error: 'off' });
        const o = openCams(this.key, body), key = this.key, dir = this.dir; if (!o) { this.bad++; return json(403, { error: 'key' }); }
        const say = (v) => json(200, { ok: true, r: seal(key, Object.assign({ for: o.id }, v)) });
        if (o.ask) return say({ now: CAMS.info(dir), public: CAMS.info(dir, CAMS.PUBLIC) });
        if (this.ids.indexOf(o.id) >= 0) return json(403, { error: 'again' });   // an old one sent again by someone else
        this.ids.push(o.id); if (this.ids.length > KEEP_IDS) this.ids.shift();
        CAMS.save(dir, o.put, (v) => { this.note('car', 'speed camera file: ' + (v.ok ? 'kept, cameras ' + v.count : 'refused, ' + v.error)); say(v); });
    }
    serve(q, r, u) {
        const json = (code, v) => { const b = Buffer.from(JSON.stringify(v)); r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
        if (!this.on) { q.resume(); return json(403, { error: 'off' }); }
        if (u === 'msg' && q.method === 'GET') { this.note('car', 'pairing page opened by a phone'); r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(PAGE); }
        if (u === 'msg/app.apk' && q.method === 'GET') {
            let b = null; try { b = fs.readFileSync(APK); } catch (e) {} if (!b) { r.writeHead(404); return r.end(); }
            this.note('car', 'phone app downloaded');
            r.writeHead(200, { 'Content-Type': 'application/vnd.android.package-archive', 'Content-Disposition': 'attachment; filename="hud-message.apk"', 'Content-Length': b.length }); return r.end(b);
        }
        if (u === 'msg/find' && q.method === 'GET') return json(200, { hud: 'redline', pair: this.pair });
        if (u === 'msg/pair' && q.method === 'POST') {
            let s = '', over = false; q.on('data', (d) => { if (s.length + d.length > 2048) over = true; else s += d.toString('latin1'); }); q.on('error', () => {});
            q.on('end', () => { const v = over ? { error: 'bad' } : this.on ? this.digits.take(s, this.key) : { error: 'off' };
                if (v.r) this.note('car', 'a phone paired with the digits'); else if (v.error) this.note('car', 'digits: refused, ' + v.error); json(v.ok ? 200 : 403, v); });
            return;
        }
        if (u === 'msg/cams' && q.method === 'POST') {
            if (this.camsBusy) { q.resume(); return json(409, { error: 'busy' }); }
            const most = CAMS.MAX_BYTES + 1024, parts = []; let size = 0, over = false, mine = true; this.camsBusy = true; const free = () => { if (mine) this.camsBusy = mine = false; };
            q.on('data', (d) => { if (over) return; size += d.length; if (size > most) { over = true; parts.length = 0; } else parts.push(d); });
            q.on('end', () => { free(); if (over) return json(413, { error: 'too_large' }); this.cams(Buffer.concat(parts), json); });
            q.on('aborted', free); q.on('error', free); return;
        }
        if ((u === 'msg/send' || u === 'msg/wait' || u === 'msg/link' || u === 'msg/screens' || u === 'msg/lyrics') && q.method === 'POST') {
            const parts = []; let size = 0, over = false;
            q.on('data', (d) => { if (over) return; size += d.length; if (size > MAX) { over = true; parts.length = 0; } else parts.push(d); });
            q.on('end', () => { if (over) return json(413, { error: 'too_large' }); if (u === 'msg/wait') return this.wait(Buffer.concat(parts).toString('latin1'), r, json); if (u === 'msg/link') return this.link(Buffer.concat(parts).toString('latin1'), json); if (u === 'msg/screens') return this.saved(Buffer.concat(parts).toString('latin1'), r, json); if (u === 'msg/lyrics') return this.words(Buffer.concat(parts).toString('latin1'), r, json); const v = this.on ? this.take(Buffer.concat(parts).toString('latin1')) : { error: 'off' }; json(v.ok ? 200 : 403, v); });
            q.on('error', () => {}); return;
        }
        q.resume(); r.writeHead(404); r.end();
    }
    // ---- the roller
    /** The redline-someip specs from the car's own descriptions; [] when it has none. */
    specs(root) { const r = require('./probe').specs(root, {}, TARGETS); this.list = r.list; this.roller = { child: 'off', rx: 0, avail: null, missing: r.missing.length ? r.missing : null }; this.pressed = false; return r.list.map((s) => s.spec); }
    line(l) {
        const p = String(l).split(' ');
        if (p[0] === 'ok') { this.roller.child = 'registered'; this.note('car', 'roller: asked for'); return; }
        if (p[0] === 'error') { this.roller.child = 'error'; this.note('car', 'roller: error'); return; }
        if (p[0] === 'av') { if (this.list.some((s) => s.sid === parseInt(p[1], 16))) { if (this.roller.avail !== (p[3] === '1')) this.note('car', 'roller: ' + (p[3] === '1' ? 'offered by the car' : 'not offered by the car')); this.roller.avail = p[3] === '1'; } return; }
        if (p[0] !== 'ev' || !/^[0-9a-f]{2}/i.test(p[3] || '')) return;
        const s = this.list.find((x) => x.sid === parseInt(p[1], 16) && x.event === parseInt(p[2], 16)); if (!s) return;
        const v = parseInt(p[3].slice(0, 2), 16); this.roller.rx++;
        if (s.field === 'statusRotarySteps') { if (v !== REST && v !== STEPS_INVALID) { this.note('car', 'roller: turned ' + (v - REST)); this.send({ t: 'roller', steps: v - REST }); } return; }
        if (v === PRESS_INVALID) return;
        const down = v === 1; if (down && !this.pressed) { this.downAt = Date.now(); this.note('car', 'roller: pressed'); this.send({ t: 'roller', press: true }); }
        else if (!down && this.pressed) { const ms = Math.max(0, Date.now() - this.downAt); this.note('car', 'roller: let go after ' + ms + ' ms'); this.send({ t: 'roller', up: true, ms }); }   // (0.15.7) held: the replies
        this.pressed = down;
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
        if (this.gateSaid !== this.gate) { this.gateSaid = this.gate; this.note('car', this.gate ? 'controller gate found: the car\'s own list kept shut' : 'no controller gate 1.3.0: the car\'s own list may open too'); }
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
module.exports = { openCams, placeNear, WAIT_MS, REPLY_MS, seal, Messages, LOG, LOG_PART, keyOf, open, web64, KEY, IFACE };
