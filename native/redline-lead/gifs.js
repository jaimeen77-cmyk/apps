'use strict';
// redline-lead 0.13.0: GIFs from a phone for Cluster Redline's My GIFs (the user: upload them straight to the app, see
// what is there with a preview, delete; the scenes are chosen in the car). They go into the app's data folder,
// phone-gifs/, owned like that folder, while the app's My GIFs QR screen asks for it ({t: 'cmd', share: true, gif: true}).
// Only GIFs (GIF87a / GIF89a) up to 6 MB and 640 x 360 (what My GIFs can fit), at most 30 files and 60 MB in all.
const fs = require('fs'), path = require('path');
const SUB = 'phone-gifs', MAX_BYTES = 6 * 1024 * 1024, MAX_W = 640, MAX_H = 360, MAX_FILES = 30, MAX_TOTAL = 60 * 1024 * 1024;
/** A file name that is safe to keep: letters, digits, Hangul, '.', '_', '-'; ends in .gif; null when nothing is left. */
function safeName(n) {
    let s = String(n || ''); try { s = decodeURIComponent(s); } catch (e) {}
    s = s.split(/[\\/]/).pop().replace(/[^0-9A-Za-z\uac00-\ud7a3._-]/g, '_').replace(/^[._]+/, '');
    s = s.replace(/\.gif$/i, '').slice(0, 60);
    return s ? s + '.gif' : null;
}
/** {w, h} of a GIF's bytes, or null when they are not a GIF. */
function gifInfo(b) {
    if (!b || b.length < 10) return null;
    const sig = b.slice(0, 6).toString('latin1'); if (sig !== 'GIF87a' && sig !== 'GIF89a') return null;
    return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
}
/** Why a GIF cannot be kept ('not_gif', 'too_large', 'too_big'), or null. */
function refuse(b) {
    if (b.length > MAX_BYTES) return 'too_large';
    const i = gifInfo(b); if (!i) return 'not_gif';
    if (!i.w || !i.h || i.w > MAX_W || i.h > MAX_H) return 'too_big';
    return null;
}
const folder = (dataDir) => (dataDir ? path.join(dataDir, SUB) : null);
// the folder, a real directory (not a link) inside the data folder, made with the data folder's owner
function ensure(dataDir) {
    const d = folder(dataDir); if (!d) return null;
    try { const st = fs.lstatSync(d); return st.isDirectory() ? d : null; } catch (e) {}
    try { fs.mkdirSync(d, 0o755); const o = fs.statSync(dataDir); try { fs.chownSync(d, o.uid, o.gid); } catch (e) {} return d; } catch (e) { return null; }
}
/** The GIFs there: [{name, bytes, w, h, at}], newest first. */
function list(dataDir) {
    const d = folder(dataDir); let names = [];
    try { if (!fs.lstatSync(d).isDirectory()) return []; names = fs.readdirSync(d); } catch (e) { return []; }
    const out = [];
    names.filter((n) => /\.gif$/i.test(n) && safeName(n) === n).forEach((n) => {
        const p = path.join(d, n); let st = null; try { st = fs.lstatSync(p); } catch (e) { return; } if (!st.isFile()) return;
        let head = Buffer.alloc(10), fd = null;
        try { fd = fs.openSync(p, 'r'); fs.readSync(fd, head, 0, 10, 0); } catch (e) { head = null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
        const i = gifInfo(head); out.push({ name: n, bytes: st.size, w: i ? i.w : 0, h: i ? i.h : 0, at: Math.round(st.mtimeMs || 0) });
    });
    return out.sort((a, b) => b.at - a.at || (a.name < b.name ? -1 : 1));
}
/** Keeps bytes as name: {ok, name} or {error}. */
function save(dataDir, name, b) {
    const n = safeName(name); if (!n) return { error: 'bad_name' };
    const why = refuse(b); if (why) return { error: why };
    const d = ensure(dataDir); if (!d) return { error: 'no_folder' };
    const have = list(dataDir), other = have.filter((f) => f.name !== n);
    if (other.length >= MAX_FILES) return { error: 'too_many' };
    if (other.reduce((a, f) => a + f.bytes, 0) + b.length > MAX_TOTAL) return { error: 'full' };
    const p = path.join(d, n), tmp = path.join(d, '.' + n + '.part');
    try {
        try { if (fs.lstatSync(p).isSymbolicLink()) fs.unlinkSync(p); } catch (e) {}
        fs.writeFileSync(tmp, b, { mode: 0o644 }); const o = fs.statSync(dataDir); try { fs.chownSync(tmp, o.uid, o.gid); } catch (e) {}
        fs.renameSync(tmp, p);
    } catch (e) { try { fs.unlinkSync(tmp); } catch (x) {} return { error: 'write_failed' }; }
    return { ok: true, name: n };
}
/** Removes one: {ok} or {error}. */
function remove(dataDir, name) {
    const n = safeName(name), d = folder(dataDir); if (!n || !d || n !== String(name)) return { error: 'bad_name' };
    try { const st = fs.lstatSync(path.join(d, n)); if (!st.isFile() && !st.isSymbolicLink()) return { error: 'not_found' }; fs.unlinkSync(path.join(d, n)); return { ok: true }; } catch (e) { return { error: 'not_found' }; }
}
/** The bytes of one (a plain file), or null. */
function read(dataDir, name) {
    const n = safeName(name), d = folder(dataDir); if (!n || !d || n !== String(name)) return null;
    let fd = null;
    try {
        fd = fs.openSync(path.join(d, n), fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
        const st = fs.fstatSync(fd); if (!st.isFile() || st.size > MAX_BYTES) return null;
        const b = Buffer.alloc(st.size); let o = 0; while (o < b.length) { const k = fs.readSync(fd, b, o, b.length - o, o); if (!k) break; o += k; }
        return b.slice(0, o);
    } catch (e) { return null; } finally { if (fd !== null) try { fs.closeSync(fd); } catch (e) {} }
}
// the two tabs at the top of both phone pages
function tabs(which) {
    const t = (href, label, on) => '<a class="tab' + (on ? ' on' : '') + '" href="' + href + '">' + label + '</a>';
    return '<nav>' + t('/', '로그', which === 'logs') + t('/gif', '내 GIF', which === 'gif') + '</nav>';
}
const STYLE = 'body{font:17px sans-serif;background:#0d1117;color:#eee;margin:16px;line-height:1.5}a{color:#5ab0ff}.no{color:#999}' +
    'nav{display:flex;gap:8px;margin-bottom:12px}.tab{flex:1;text-align:center;padding:10px;border-radius:8px;background:#262c35;color:#eee;text-decoration:none;font-weight:bold}.tab.on{background:#5a1f2a}' +
    'h2{color:#ef4050;margin:8px 0}';
// the My GIFs page: upload (several at once, one after another), the GIFs with a preview (the browser plays them),
// their size and the scene using them, Delete; a picture pressed opens large
function page(on) {
    if (!on) return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>내 GIF</title><style>' + STYLE + '</style>' + tabs('gif') +
        '<h2>Cluster Redline · 내 GIF</h2><p class="no">차에서 <b>계기판 표시 설정 → 애니메이션 → 내 GIF → 휴대폰으로 올리기 (QR)</b>를 열면 여기서 올릴 수 있습니다.</p>';
    return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>내 GIF</title><style>' + STYLE +
        '.up{display:block;border:2px solid #5a6270;border-radius:12px;padding:22px;text-align:center;background:#1b2027;font-size:22px;font-weight:bold}.up small{display:block;font-size:14px;color:#91a1b6;font-weight:normal}' +
        '.bar{height:10px;background:#262c35;border-radius:5px;margin-top:6px}.bar i{display:block;height:10px;background:#ef4050;border-radius:5px;width:0}' +
        '.it{display:flex;align-items:center;gap:12px;background:#1b2027;border-radius:10px;padding:10px;margin:8px 0}.it img{width:92px;height:52px;object-fit:contain;background:#000;border-radius:6px}' +
        '.it div{flex:1;min-width:0}.it b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.it small{color:#91a1b6;display:block}.it .use{color:#5ee08f}' +
        '.del{background:#3a1f24;color:#ff8a8a;border:0;border-radius:8px;padding:8px 12px;font-weight:bold;font-size:16px}.err{color:#ff8a8a}' +
        '#big{position:fixed;inset:0;background:rgba(0,0,0,.9);display:none;align-items:center;justify-content:center}#big img{max-width:96%;max-height:90%}</style>' + tabs('gif') +
        '<h2>Cluster Redline · 내 GIF</h2><p style="color:#5ee08f;margin:0 0 10px">차와 연결됨</p>' +
        '<label class="up">+ GIF 올리기<small>여러 개 가능 · 한 개 최대 6 MB · 640 × 360 이하</small><input id="f" type="file" accept="image/gif" multiple hidden></label>' +
        '<p id="st"></p><div class="bar"><i id="pr"></i></div><h3 id="sum">차에 있는 GIF</h3><div id="ls"></div>' +
        '<p style="color:#c1cddd;text-align:center">장면(주행 · 정차 · 후진 · 좌회전 · 우회전)은 차 화면에서 고릅니다</p>' +
        '<p style="color:#6b7686;text-align:center;font-size:14px">사용 중인 GIF를 지우면 그 장면은 주행 GIF(없으면 차 그림)로</p><div id="big" onclick="this.style.display=\'none\'"><img id="bi"></div>' +
        '<script>' +
        'var SC={drive:"주행",stop:"정차",reverse:"후진",left:"좌회전",right:"우회전"},ER={not_gif:"GIF가 아님",too_large:"너무 큼 (6 MB 넘음)",too_big:"크기가 너무 큼 (640 × 360 넘음)",too_many:"GIF가 30개라 더 못 받음",full:"공간 부족 (모두 60 MB)",off:"차 화면이 닫힘",write_failed:"저장 실패",bad_name:"이름 오류"};' +
        'function kb(n){return n>=1048576?(n/1048576).toFixed(1)+" MB":Math.max(1,Math.round(n/1024))+" KB"}' +
        'function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]})}' +
        'function load(){fetch("/gif/list").then(function(r){return r.json()}).then(function(v){var t=0,h="";v.files.forEach(function(f){t+=f.bytes;var u=(v.used[f.name]||[]).map(function(s){return SC[s]||s}).join(" · ");' +
        'h+="<div class=it><img loading=lazy src=\\"/gif/file?n="+encodeURIComponent(f.name)+"&t="+f.at+"\\" onclick=\\"big(this.src)\\"><div><b>"+esc(f.name)+"</b><small>"+f.w+" × "+f.h+" · "+kb(f.bytes)+"</small><small class=\\""+(u?"use":"")+"\\">"+(u?u+"에 사용 중":"안 씀")+"</small></div>' +
        '<button class=del onclick=\\"del(\'"+encodeURIComponent(f.name)+"\')\\">삭제</button></div>"});' +
        'document.getElementById("ls").innerHTML=h||"<p class=no>아직 없음</p>";document.getElementById("sum").textContent="차에 있는 GIF ("+v.files.length+"개 · "+kb(t)+")"})}' +
        'function big(s){document.getElementById("bi").src=s;document.getElementById("big").style.display="flex"}' +
        'function del(n){if(!confirm(decodeURIComponent(n)+" 삭제할까요?"))return;fetch("/gif/delete?n="+n,{method:"POST"}).then(load)}' +
        'function up(list,i,bad){var st=document.getElementById("st"),pr=document.getElementById("pr");if(i>=list.length){pr.style.width="0";st.innerHTML=bad.length?"<span class=err>"+bad.join("<br>")+"</span>":"다 올렸습니다";load();return}' +
        'var f=list[i],x=new XMLHttpRequest();st.textContent="올리는 중: "+f.name+" ("+(i+1)+"/"+list.length+")";x.open("POST","/gif/upload?n="+encodeURIComponent(f.name));' +
        'x.upload.onprogress=function(e){if(e.lengthComputable)pr.style.width=(100*e.loaded/e.total)+"%"};' +
        'x.onload=function(){var v={};try{v=JSON.parse(x.responseText)}catch(e){}if(!v.ok)bad.push(esc(f.name)+": "+(ER[v.error]||v.error||x.status));up(list,i+1,bad)};x.onerror=function(){bad.push(esc(f.name)+": 연결 끊김");up(list,i+1,bad)};x.send(f)}' +
        'document.getElementById("f").onchange=function(){var l=[].slice.call(this.files);this.value="";up(l,0,[])};load();' +
        '</script>';
}
module.exports = { SUB, MAX_BYTES, MAX_W, MAX_H, MAX_FILES, MAX_TOTAL, safeName, gifInfo, refuse, folder, list, save, remove, read, page, tabs, STYLE };
