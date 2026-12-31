'use strict';
// redline-lead 0.15.29 (app 1.7.5, the user): a speed camera file of the driver's own, from a phone, one more page of
// share.js (/cams), open for uploads only while the app's screen is. The file is a dash cam's speedcam.bin, or the zip
// it comes in: text with every byte turned over (255 - b), 'count lat lon kind limit way lat lon kind limit way ...'.
// Kinds: S (signal and speed), T (speed), A / B (a section's start / end); any other kind is left out.
// Kept in the app's data folder as my-cams.bin, small and checked, for speed-cams.js; the uploaded file itself is not kept.
// It stays on this car: no page and no log gives it out again.
// (0.15.30, app 1.7.6, the user) also from the paired phone app (messages.js, /msg/cams), without the car's screen.
//   my-cams.bin   'RCAM', u8 version 1, 3 bytes 0, u32 date (20261201; 0 not known), u32 count, then 12 bytes each, little
//                 endian: lat i32, lon i32 (millionths of a degree), limit u8, kind u8 (0 speed, 16 signal, 4 start, 8 end),
//                 way u16 (degrees, 0-359)
// (0.15.49, app 1.7.32, the user: "to upload it whenever it is updated") The public list itself, as data.go.kr gives it: the CSV of
// 전국무인교통단속카메라표준데이터 (15028200; cp949 or UTF-8), alone or in a zip. Kept apart, so both are in use:
//   pub-cams.bin  'RPUB', the same head, then 12 bytes each as the app's own list has them (tools/speed-cams/build.py):
//                 lat i32, lon i32, limit u8, flags u8 (1 children, 2 elderly, 4 start, 8 end, 16 signal), section length u16 (10 m)
// Only the whole country's: with a region's alone all the others would look as if they were gone.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const GIFS = require('./gifs');
const NAME = 'my-cams.bin', PUBLIC = 'pub-cams.bin', MAX_BYTES = 16 * 1024 * 1024, MAX_CSV = 24 * 1024 * 1024, MIN_PUBLIC = 20000, ROWS = 4000, MAX_TEXT = 12 * 1024 * 1024, MAX_CAMS = 120000, MIN_CAMS = 20, HEAD = 16, SIZE = 12;
const KIND = { S: 16, T: 0, A: 4, B: 8 };
const fail = (code) => Object.assign(new Error(code), { code });
/** The entries of a zip: [{name, method, at, packed, size}] from its central directory; null when it is no zip. */
function entries(b) {
    let e = -1; for (let i = b.length - 22; i >= 0 && i >= b.length - 22 - 65535; i--) if (b.readUInt32LE(i) === 0x06054b50) { e = i; break; }
    if (e < 0) return null;
    const n = b.readUInt16LE(e + 10), out = []; let o = b.readUInt32LE(e + 16);
    for (let i = 0; i < n && i < 200; i++) {
        if (o + 46 > b.length || b.readUInt32LE(o) !== 0x02014b50) break;
        const len = b.readUInt16LE(o + 28);
        out.push({ name: b.toString('utf8', o + 46, o + 46 + len).split(/[\\/]/).pop().toLowerCase(), method: b.readUInt16LE(o + 10), packed: b.readUInt32LE(o + 20), size: b.readUInt32LE(o + 24), at: b.readUInt32LE(o + 42) });
        o += 46 + len + b.readUInt16LE(o + 30) + b.readUInt16LE(o + 32);
    }
    return out;
}
/** One entry's bytes: done(error, bytes). Stops at `max`, whatever size the zip says. */
function unpack(b, e, max, done) {
    if (e.at + 30 > b.length || b.readUInt32LE(e.at) !== 0x04034b50) return done(fail('broken'));
    const from = e.at + 30 + b.readUInt16LE(e.at + 26) + b.readUInt16LE(e.at + 28), data = b.slice(from, from + e.packed);
    if (data.length !== e.packed) return done(fail('broken'));
    if (e.method === 0) return data.length > max ? done(fail('too_large')) : done(null, data);
    if (e.method !== 8) return done(fail('broken'));
    const z = zlib.createInflateRaw(), parts = []; let n = 0, over = false;
    const end = (err) => { if (over) return; over = true; try { z.close(); } catch (x) {} if (err) done(err); else done(null, Buffer.concat(parts)); };
    z.on('data', (d) => { if (over) return; n += d.length; if (n > max) end(fail('too_large')); else parts.push(d); });
    z.on('error', () => end(fail('broken'))); z.on('end', () => end(null)); z.end(data);
}
/** speedcam.bin's bytes -> {count, bytes: my-cams.bin's}; throws 'not_cams' when they are not such a list. */
function convert(b, date) {
    // turned over or plain: the first bytes are digits one way or the other
    const digit = (c) => c >= 48 && c <= 57, turned = b.length > 0 && digit(255 - b[0]);
    if (!b.length || !turned && !digit(b[0])) throw fail('not_cams');
    let at = 0; const len = b.length;
    const word = () => {
        let s = ''; for (; at < len; at++) { const c = turned ? 255 - b[at] : b[at]; if (c === 32 || c === 10 || c === 13 || c === 9) { if (s) break; continue; } if (s.length > 15 || c < 33 || c > 126) throw fail('not_cams'); s += String.fromCharCode(c); }
        return s;
    };
    const total = Number(word()), out = [], seen = new Set(); let bad = 0, read = 0;
    if (!(total > 0 && total <= MAX_CAMS && total % 1 === 0)) throw fail('not_cams');
    for (; read < total; read++) {
        const la = word(), lo = word(), k = word(), li = word(), w = word(); if (!w) break;
        const lat = Number(la), lon = Number(lo), limit = Number(li), way = Number(w);
        if (!/^[A-Z]$/.test(k) || !(lat >= 33 && lat <= 39 && lon >= 124 && lon <= 132) || !(limit >= 0 && limit <= 130) || !(way >= 0 && way <= 360)) { if (++bad > 50) throw fail('not_cams'); continue; }
        if (KIND[k] === undefined || !limit) continue;
        const key = la + lo + k + li + w; if (seen.has(key)) continue; seen.add(key);
        const r = Buffer.alloc(SIZE); r.writeInt32LE(Math.round(lat * 1e6), 0); r.writeInt32LE(Math.round(lon * 1e6), 4); r[8] = Math.round(limit); r[9] = KIND[k]; r.writeUInt16LE(Math.round(way) % 360, 10); out.push(r);
    }
    if (read < total || bad > total / 20 || out.length < MIN_CAMS) throw fail('not_cams');
    const h = Buffer.alloc(HEAD); h.write('RCAM', 0, 4, 'ascii'); h[4] = 1; h.writeUInt32LE(date || 0, 8); h.writeUInt32LE(out.length, 12);
    return { count: out.length, bytes: Buffer.concat([h].concat(out)) };
}
// the columns read, by name: UTF-8, and its cp949 bytes (this Node cannot make them)
const HEADS = { lat: ['위도', 'c0a7b5b5'], lon: ['경도', 'b0e6b5b5'], limit: ['제한속도', 'c1a6c7d1bcd3b5b5'], kind: ['단속구분', 'b4dcbcd3b1b8bad0'], zone: ['보호구역구분', 'bab8c8a3b1b8bfaab1b8bad0'], part: ['단속구간위치구분', 'b4dcbcd3b1b8b0a3c0a7c4a1b1b8bad0'], len: ['과속단속구간길이', 'b0fabcd3b4dcbcd3b1b8b0a3b1e6c0cc'], date: ['데이터기준일자', 'b5a5c0ccc5cdb1e2c1d8c0cfc0da'] };
/** One CSV line's cells from s at `at`: {l, at: the next line's}. Bytes as latin1: no byte of a cp949 or UTF-8 letter is a comma, a quote or a line's end. */
function line(s, at) {
    const l = []; let c = '', q = false;
    for (; at < s.length; at++) {
        const x = s[at];
        if (q) { if (x !== '"') c += x; else if (s[at + 1] === '"') { c += x; at++; } else q = false; } else if (x === '"') q = true; else if (x === ',') { l.push(c); c = ''; } else if (x === '\n') { at++; break; } else if (x !== '\r') c += x;
    }
    l.push(c); return { l, at };
}
/** Where the public list's columns are in the first line, or null when it is no such CSV. */
function columns(b) {
    const h = line(b.toString('latin1', b.length > 2 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf ? 3 : 0, 4096), 0).l.map((v) => v.trim()), at = {};
    for (const k of Object.keys(HEADS)) { const u = Buffer.from(HEADS[k][0]).toString('latin1'), c = Buffer.from(HEADS[k][1], 'hex').toString('latin1'); at[k] = h.findIndex((v) => v === u || v === c); }
    return ['lat', 'lon', 'limit', 'kind'].every((k) => at[k] >= 0) ? at : null;
}
/** The public list's CSV -> done(error, {count, date, bytes}), some rows at a time (the helper has the car's values to pass on). The rules are build.py's. */
function convertPublic(b, done) {
    const at = columns(b), s = b.toString('latin1'), out = [], seen = new Map(); let o = line(s, 0).at, newest = 0;
    const some = () => {
        for (let k = 0; k < ROWS && o < s.length; k++) {
            const r = line(s, o), v = (n) => (at[n] < 0 ? '' : (r.l[at[n]] || '').trim()); o = r.at;
            const lat = v('lat') ? Number(v('lat')) : NaN, lon = v('lon') ? Number(v('lon')) : NaN, limit = Math.floor(Number(v('limit'))), kind = v('kind').replace(/(^|\+)0/g, '$1');
            if (!(lat >= 33 && lat <= 39 && lon >= 124 && lon <= 132 && limit > 0 && limit <= 130) || ['1', '2', '1+2', '99'].indexOf(kind) < 0) continue;
            const zone = v('zone').replace(/^0/, ''), part = v('part').replace(/^0/, ''), f = (zone === '2' ? 1 : zone === '1' ? 2 : 0) | (part === '1' ? 4 : part === '2' ? 8 : 0) | (kind === '2' || kind === '1+2' ? 16 : 0);
            let km = Number(v('len')) || 0; if (km > 100) km /= 1000; if (!(km > 0 && km <= 30) || !(f & 12)) km = 0;
            const d = /^(20\d\d)-?(0[1-9]|1[0-2])-?(0[1-9]|[12]\d|3[01])/.exec(v('date')); if (d) newest = Math.max(newest, Number(d[1] + d[2] + d[3]));
            const key = Math.round(lat * 1e5) + '|' + Math.round(lon * 1e5) + '|' + limit + '|' + (f & 12), was = seen.get(key); if (was) { was[9] |= f; continue; }
            if (out.length >= MAX_CAMS) return done(fail('not_cams'));
            const c = Buffer.alloc(SIZE); c.writeInt32LE(Math.round(lat * 1e6), 0); c.writeInt32LE(Math.round(lon * 1e6), 4); c[8] = limit; c[9] = f; c.writeUInt16LE(Math.round(km * 100), 10); out.push(c); seen.set(key, c);
        }
        if (o < s.length) return setImmediate(some);
        if (out.length < MIN_PUBLIC || !newest) return done(fail(out.length ? 'not_all' : 'not_cams'));
        const h = Buffer.alloc(HEAD); h.write('RPUB', 0, 4, 'ascii'); h[4] = 1; h.writeUInt32LE(newest, 8); h.writeUInt32LE(out.length, 12);
        done(null, { count: out.length, date: newest, bytes: Buffer.concat([h].concat(out)) });
    };
    some();
}
/** Written beside and then put in its place, readable by the app alone; false when it could not be. */
function put(dir, name, bytes) {
    const p = path.join(dir, name), tmp = path.join(dir, '.' + name + '.part');
    try {
        try { fs.unlinkSync(tmp); } catch (e) {}
        fs.writeFileSync(tmp, bytes, { mode: 0o600, flag: 'wx' }); const o = fs.statSync(dir); try { fs.chownSync(tmp, o.uid, o.gid); } catch (e) {}
        fs.renameSync(tmp, p); return true;
    } catch (e) { try { fs.unlinkSync(tmp); } catch (x) {} return false; }
}
/** Keeps an uploaded file: done({ok, count, date, public: true for the public list} or {error}). What was there stays when the new one is no good. */
function save(dir, b, done) {
    const own = (list, date) => {
        let v; try { v = convert(list, date); } catch (e) { return done({ error: e.code || 'not_cams' }); }
        done(put(dir, NAME, v.bytes) ? { ok: true, count: v.count, date: date || 0 } : { error: 'write_failed' });
    };
    const pub = (csv) => convertPublic(csv, (e, v) => done(e ? { error: e.code } : put(dir, PUBLIC, v.bytes) ? { ok: true, count: v.count, date: v.date, public: true } : { error: 'write_failed' }));
    if (b.length > MAX_BYTES) return done({ error: 'too_large' });
    if (b.length < 4 || b.readUInt32LE(0) !== 0x04034b50) {
        if (columns(b)) return pub(b);
        // the portal's other forms: XML / RDF, JSON, XLS
        if (/^(\xef\xbb\xbf)?\s*(<\?xml|<rdf|[{[])/i.test(b.toString('latin1', 0, 64)) || b.length > 4 && b.readUInt32BE(0) === 0xd0cf11e0) return done({ error: 'not_csv' });
        return own(b, 0);
    }
    let list = null; try { list = entries(b); } catch (e) {}
    const cam = list && list.filter((e) => e.name === 'speedcam.bin')[0], ini = list && list.filter((e) => e.name === 'speedcam.ini')[0];
    const csv = !cam && list && list.filter((e) => /\.csv$/.test(e.name))[0];
    if (csv) return unpack(b, csv, MAX_CSV, (err, text) => (err ? done({ error: err.code }) : columns(text) ? pub(text) : done({ error: 'not_cams' })));
    if (!cam) return done({ error: list && list.some((e) => /\.xml$/.test(e.name)) ? 'not_csv' : 'not_cams' });
    unpack(b, cam, MAX_TEXT, (err, text) => {
        if (err) return done({ error: err.code });
        if (!ini) return own(text, 0);
        unpack(b, ini, 64, (e2, d) => { const m = !e2 && /^\s*(20\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01]))\s*$/.exec(d.toString('latin1')); own(text, m ? Number(m[1]) : 0); });
    });
}
/** What is kept now: {count, date}, or null; which: NAME (the driver's own) or PUBLIC. */
function info(dir, which) {
    let fd = null;
    try {
        fd = fs.openSync(path.join(dir, which || NAME), fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0)); const b = Buffer.alloc(HEAD), st = fs.fstatSync(fd);
        if (!st.isFile() || fs.readSync(fd, b, 0, HEAD, 0) !== HEAD || b.toString('ascii', 0, 4) !== (which === PUBLIC ? 'RPUB' : 'RCAM') || b[4] !== 1) return null;
        const count = b.readUInt32LE(12); return st.size === HEAD + count * SIZE ? { count, date: b.readUInt32LE(8) } : null;
    } catch (e) { return null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
const HEADER = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>단속 카메라</title><style>' + GIFS.STYLE +
    '.go{display:block;box-sizing:border-box;width:100%;border:2px solid #5a6270;border-radius:12px;padding:20px 12px;text-align:center;background:#1b2027;font-size:22px;font-weight:bold;margin:14px 0}.go small{display:block;font-size:14px;color:#91a1b6;font-weight:normal}' +
    '#st{display:none;border-radius:12px;padding:16px}#st b{display:block;font-size:22px}.ok{background:#14301f}.ok b{color:#5ee08f}.err{background:#3a1f24}.err b{color:#ff8a8a}.now{background:#1b2027}</style><h2>HUD Redline · 단속 카메라</h2>';
function page(on) {
    if (!on) return HEADER + '<p class="no">차에서 <b>기본설정 → 차량 설정 → 카메라 · 확대지도 → 단속 카메라 → 단속 카메라 파일 올리기 (QR)</b>를 열면 여기서 올릴 수 있습니다.</p>';
    return HEADER + '<p style="color:#5ee08f;margin:0 0 10px">차와 연결됨</p><div id="st"></div><label class="go">단속 카메라 파일 고르기<small>공공데이터 CSV · speedcam.bin이 든 zip</small><input id="f" type="file" hidden></label>' +
        '<p id="ios" style="display:none;background:#1b2027;border-radius:12px;padding:14px"><b>아이폰</b><br>위 버튼 → <b>파일 선택</b> → <b>다운로드</b> 폴더에서 고르세요. 사파리로 받은 파일은 거기에 있습니다. zip은 풀지 않아도 됩니다.</p>' +
        '<p>파일을 고르면 바로 차로 올라갑니다. 어떤 파일인지는 알아서 구분하고, 한 번 올리면 계속 쓰입니다. 공공데이터는 data.go.kr에서 <b>전국무인교통단속카메라표준데이터</b>를 CSV로 받으세요.</p><p class="no">파일은 이 차에만 저장되고 다른 곳으로 보내지 않습니다. 직접 받은 파일만 올려 주세요.</p>' +
        '<script>var ER={not_cams:["읽을 수 없는 파일입니다","공공데이터 CSV나 speedcam.bin이 들어 있는 zip을 골라 주세요."],not_csv:["CSV 파일이 아닙니다","공공데이터포털에서 CSV로 받아 올려 주세요."],not_all:["전국 자료가 아닙니다","전국무인교통단속카메라표준데이터 CSV를 올려 주세요."],broken:["파일이 깨져 있습니다","다시 받아서 올려 주세요."],too_large:["파일이 너무 큽니다","16 MB까지 올릴 수 있습니다. 공공데이터는 CSV로 받아 주세요."],off:["차 화면이 닫혔습니다","차에서 QR 화면을 다시 열어 주세요."],busy:["앞의 파일을 읽는 중입니다","잠시 뒤에 다시 올려 주세요."],unread:["폰에서 파일을 읽지 못했습니다","아이폰은 파일 앱에서 내려받기가 끝났는지 확인하고 다시 골라 주세요."],net:["차에 닿지 못했습니다","폰이 차 와이파이에 연결되어 있는지 확인하고 다시 올려 주세요."],write_failed:["차에 저장하지 못했습니다","잠시 뒤에 다시 올려 주세요."]};' +
        'function say(c,t,s){var e=document.getElementById("st");e.style.display="block";e.className=c;e.innerHTML="<b></b><span></span>";e.firstChild.textContent=t;e.lastChild.textContent=s}' +
        'function bad(v){var m=ER[v]||["올리지 못했습니다","다시 올려 주세요."];say("err",m[0],m[1]+" 쓰던 목록은 그대로입니다.")}' +
        'if(/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)document.getElementById("ios").style.display="block";' +
        'document.getElementById("f").onchange=function(){var i=this,f=i.files[0];if(!f)return;if(f.size>' + MAX_BYTES + '){i.value="";return bad("too_large")}say("now","파일 읽는 중",f.name);var d=new FileReader();d.onerror=function(){i.value="";bad("unread")};d.onload=function(){i.value="";send(f,d.result)};d.readAsArrayBuffer(f)};' +
        'function send(f,b){say("now","올리는 중",f.name);var x=new XMLHttpRequest();x.open("POST","/cams/upload");' +
        'x.upload.onprogress=function(e){if(e.lengthComputable)say("now","올리는 중 "+Math.round(100*e.loaded/e.total)+"%",f.name)};' +
        'x.onload=function(){var v={};try{v=JSON.parse(x.responseText)}catch(e){}if(!v.ok)return bad(v.error);var d=String(v.date||"");say("ok","다 됐습니다",(d?d.slice(0,4)+"년 "+Number(d.slice(4,6))+"월 "+Number(d.slice(6))+"일 자료 · ":"")+(v.public?"공공데이터 ":"속도 단속 ")+v.count.toLocaleString()+"곳. 채워진 개수는 차 화면에 나옵니다. 이 페이지는 닫아도 됩니다.")};' +
        'x.onerror=function(){bad("net")};x.send(b)}</script>';
}
/** share.js hands /cams... here. share: {cams, dir, log}. */
function serve(share, q, r, u) {
    const json = (code, v) => { const b = Buffer.from(JSON.stringify(v)); r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
    const on = !!share.cams && !!share.dir;
    if (u === 'cams' && q.method === 'GET') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(page(on)); }
    if (u !== 'cams/upload' || q.method !== 'POST') { q.resume(); r.writeHead(404); return r.end(); }
    if (!on) { q.resume(); return json(403, { error: 'off' }); }
    if (share.camsBusy) { q.resume(); return json(409, { error: 'busy' }); }
    const parts = [], dir = share.dir; let size = 0, over = false; share.camsBusy = true;
    const free = () => { share.camsBusy = false; };
    q.on('data', (d) => { if (over) return; size += d.length; if (size > MAX_BYTES) { over = true; parts.length = 0; } else parts.push(d); });
    q.on('end', () => { if (over) { free(); return json(413, { error: 'too_large' }); }
        save(dir, Buffer.concat(parts), (v) => { free(); if (v.ok) share.log('share: a ' + (v.public ? 'public list' : 'speed camera file') + ' kept, ' + v.count + ' cameras'); json(v.ok ? 200 : v.error === 'too_large' ? 413 : 400, v); }); });
    q.on('aborted', free); q.on('error', free);
}
module.exports = { serve, save, info, convertPublic, PUBLIC, MIN_PUBLIC, convert, entries, page, NAME, MAX_BYTES, HEAD, SIZE };
