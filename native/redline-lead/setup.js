'use strict';
// redline-lead 0.14.27 (app 1.6.43, the user): two more phone pages of share.js, each open only while the app's own screen is.
//   /setup   the app's settings as a file to keep (setup-out.json, written by the app) and one to give it (kept as
//            setup-in.json; the app checks it again and asks before using it)
//   /report  one zip for a problem report: the app's report.txt and the warning recording (no position in either)
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const GIFS = require('./gifs');
const OUT = 'setup-out.json', IN = 'setup-in.json', KIND = 'hud-redline-setup', MAX = 512 * 1024;
const REPORT = [['report.txt', false], ['road-alerts.log', true]];
/** Keeps an uploaded settings file: {ok, count} or {error}. Written beside the place first, never through a link. */
function save(dir, b) {
    if (b.length > MAX) return { error: 'too_large' };
    let v = null; try { v = JSON.parse(b.toString('utf8')); } catch (e) { return { error: 'not_setup' }; }
    if (!v || v.kind !== KIND || !v.values || typeof v.values !== 'object' || Array.isArray(v.values)) return { error: 'not_setup' };
    const p = path.join(dir, IN), tmp = path.join(dir, '.' + IN + '.part');
    try {
        try { fs.unlinkSync(tmp); } catch (e) {}
        fs.writeFileSync(tmp, JSON.stringify(v), { mode: 0o644, flag: 'wx' }); const o = fs.statSync(dir); try { fs.chownSync(tmp, o.uid, o.gid); } catch (e) {}
        fs.renameSync(tmp, p);
    } catch (e) { try { fs.unlinkSync(tmp); } catch (x) {} return { error: 'write_failed' }; }
    return { ok: true, count: Object.keys(v.values).length };
}
const TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t.push(c >>> 0); } return t; })();
function crc(b) { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
/** A zip of [{name, data}] (opens on a phone as it is, unlike a tar.gz). */
function zip(entries, now) {
    const d = new Date(now), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = Math.max(0, d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate(), parts = [], dirs = []; let at = 0;
    entries.forEach((e) => {
        const name = Buffer.from(e.name), z = zlib.deflateRawSync(e.data), f = Buffer.alloc(26);
        f.writeUInt16LE(20, 0); f.writeUInt16LE(0x800, 2); f.writeUInt16LE(8, 4); f.writeUInt16LE(time, 6); f.writeUInt16LE(date, 8); f.writeUInt32LE(crc(e.data), 10); f.writeUInt32LE(z.length, 14); f.writeUInt32LE(e.data.length, 18); f.writeUInt16LE(name.length, 22);
        const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
        parts.push(Buffer.from([0x50, 0x4b, 3, 4]), f, name, z); dirs.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), f, tail, name); at += 30 + name.length + z.length;
    });
    const cd = Buffer.concat(dirs), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
    return Buffer.concat(parts.concat(cd, end));
}
const two = (n) => ('0' + n).slice(-2), stamp = (now, clock) => { const d = new Date(now); return two(d.getMonth() + 1) + two(d.getDate()) + (clock ? '-' + two(d.getHours()) + two(d.getMinutes()) : ''); };
const head = (title) => '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title + '</title><style>' + GIFS.STYLE +
    '.go{display:block;box-sizing:border-box;width:100%;border:2px solid #5a6270;border-radius:12px;padding:20px;text-align:center;background:#1b2027;color:#eee;font-size:22px;font-weight:bold;text-decoration:none;margin:10px 0 24px}.ok{color:#5ee08f}.err{color:#ff8a8a}</style>';
function setupPage(on, has) {
    if (!on) return head('설정') + '<h2>HUD Redline · 설정</h2><p class="no">차에서 <b>즐겨찾기 → 설정 내보내기 / 설정 가져오기</b>를 열면 여기서 받거나 올릴 수 있습니다.</p>';
    return head('설정') + '<h2>HUD Redline · 설정</h2><h3>내보내기</h3>' + (has ? '<a class="go" href="/setup/file">내려받기</a>' : '<p class="no">차에서 <b>설정 내보내기</b>를 열면 파일이 만들어집니다.</p>') +
        '<h3>가져오기</h3><label class="go">설정 파일 올리기<input id="f" type="file" accept=".json,application/json" hidden></label><p id="st"></p>' +
        '<p class="no">올린 파일은 바로 적용되지 않습니다. 차 화면의 <b>설정 가져오기</b>에서 넣는 방법을 고르세요.</p>' +
        '<script>var ER={not_setup:"HUD Redline 설정 파일이 아닙니다",too_large:"파일이 너무 큽니다",off:"차 화면이 닫혔습니다",write_failed:"차에 저장하지 못했습니다"};' +
        'document.getElementById("f").onchange=function(){var f=this.files[0],st=document.getElementById("st");this.value="";if(!f)return;var x=new XMLHttpRequest();st.className="";st.textContent="올리는 중";x.open("POST","/setup/upload");' +
        'x.onload=function(){var v={};try{v=JSON.parse(x.responseText)}catch(e){}st.className=v.ok?"ok":"err";st.textContent=v.ok?"올렸습니다. 이제 차 화면에서 고르세요.":(ER[v.error]||"올리지 못했습니다")};' +
        'x.onerror=function(){st.className="err";st.textContent="연결이 끊겼습니다"};x.send(f)}</script>';
}
function reportPage(on, has) {
    return head('문제 신고') + '<h2>HUD Redline · 문제 신고</h2>' + (!on || !has ? '<p class="no">차에서 <b>QR 로그 수집 → 문제 신고</b>를 열고 <b>신고 파일 묶기</b>를 누른 뒤 새로 고치세요.</p>' :
        '<a class="go" href="/report/file">신고 파일 받기</a><p>자동으로 보내지 않습니다. 받은 파일을 직접 전달하세요.</p><p class="no">위치, 목적지, 운전자 이름, 연락처, 음악은 들어 있지 않습니다.</p>');
}
/** share.js hands /setup... and /report... here. share: {setup, report, dir, readPlain(path), read(log name), log}. */
function serve(share, q, r, u) {
    const json = (code, v) => { const b = Buffer.from(JSON.stringify(v)); r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
    const html = (t) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); r.end(t); };
    const file = (b, type, name) => { r.writeHead(200, { 'Content-Type': type, 'Content-Disposition': 'attachment; filename="' + name + '"', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
    const gone = () => { r.writeHead(404); r.end(); };
    const get = q.method === 'GET', on = !!share.dir && (/^setup/.test(u) ? share.setup : share.report), plain = (n) => share.readPlain(path.join(share.dir, n));
    if (u === 'setup' && get) return html(setupPage(on, on && !!plain(OUT)));
    if (u === 'report' && get) return html(reportPage(on, on && !!plain('report.txt')));
    if (!on) { q.resume(); return json(403, { error: 'off' }); }
    if (u === 'setup/file' && get) { const b = plain(OUT); return b ? file(b, 'application/json', 'redline-setup-' + stamp(Date.now()) + '.json') : gone(); }
    if (u === 'report/file' && get) {
        if (!plain('report.txt')) return gone();
        const list = REPORT.map(([n, log]) => ({ name: n, data: log ? share.read(n) : plain(n) })).filter((e) => e.data);
        return file(zip(list, Date.now()), 'application/zip', 'redline-report-' + stamp(Date.now(), true) + '.zip');
    }
    if (u === 'setup/upload' && q.method === 'POST') {
        const parts = []; let size = 0, over = false;
        q.on('data', (d) => { if (over) return; size += d.length; if (size > MAX) { over = true; parts.length = 0; } else parts.push(d); });
        q.on('end', () => { const v = over ? { error: 'too_large' } : save(share.dir, Buffer.concat(parts)); if (v.ok) share.log('share: a settings file kept, ' + v.count + ' values'); json(v.ok ? 200 : over ? 413 : 400, v); });
        q.on('error', () => {});
        return;
    }
    q.resume(); return gone();
}
module.exports = { serve, save, zip, crc, OUT, IN, KIND, MAX };
