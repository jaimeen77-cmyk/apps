'use strict';
// redline-lead 0.15.32 (app 1.7.8, the user: a shared HUD screen without the phone app, iPhones too): the page behind the car's
// QR. The driver picks the shared picture or pastes its code; the phone reads the QR in the picture by itself (jsqr.js, given
// from here, so no internet is needed) and sends the code alone. The app reads and checks the code (share-code.js), shows it
// and changes nothing until it is pressed there.
//   GET  /screen           the page, open only while the app asks (its screen is open)
//   GET  /screen/jsqr.js   the QR reader
//   POST /screen/up        the code, "#hr1....", kept as screen-in.txt in the app's data folder; a new one takes its place
const fs = require('fs'), path = require('path');
const NAME = 'screen-in.txt', CODE = /^#hr1\.[\w-]{8,6000}$/, MAX = 6100;

/** Keeps a code. {ok: true} or {error}; what was there stays when it is none. */
function save(dir, text) {
    const code = String(text || '').trim(); if (!CODE.test(code)) return { error: 'not_screen' };
    const p = path.join(dir, NAME), tmp = path.join(dir, '.' + NAME + '.part');
    try {
        try { fs.unlinkSync(tmp); } catch (e) {}
        fs.writeFileSync(tmp, code, { mode: 0o600, flag: 'wx' }); const o = fs.statSync(dir); try { fs.chownSync(tmp, o.uid, o.gid); } catch (e) {}
        fs.renameSync(tmp, p); return { ok: true };
    } catch (e) { try { fs.unlinkSync(tmp); } catch (x) {} return { error: 'write_failed' }; }
}
const STYLE = '*{box-sizing:border-box;margin:0}body{background:#111417;color:#ECEEF1;font:16px/1.5 sans-serif;padding:18px 16px 30px;word-break:keep-all;max-width:560px;margin:0 auto}h2{font-size:22px;margin-bottom:2px}.on{color:#5ee08f;font-size:14px;margin-bottom:18px}' +
    '.go{display:block;background:#C32A39;border-radius:12px;padding:20px 12px;text-align:center;font-size:21px;font-weight:700}.go small{display:block;font-size:14px;font-weight:400;color:#ffd5d9}.or{color:#A3ABB5;margin:20px 2px 8px}' +
    'textarea{width:100%;height:76px;background:#1E2328;color:#ECEEF1;border:1px solid #3a4350;border-radius:10px;padding:12px;font:16px sans-serif;resize:none}.b{display:block;width:100%;border:0;background:#2B3138;color:#ECEEF1;border-radius:10px;padding:14px;font:16px sans-serif;margin-top:8px}.note{color:#A3ABB5;font-size:14px;margin-top:18px}' +
    '#st{display:none;border-radius:12px;padding:16px;margin-bottom:16px;background:#1b2027}#st b{display:block;font-size:20px}#st.ok{background:#14301f}#st.ok b{color:#5ee08f}#st.err{background:#3a1f24}#st.err b{color:#ff8a8a}';
const HEADER = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HUD 화면 받기</title><style>' + STYLE + '</style><h2>HUD 화면 받기</h2>';
// runs in the phone's browser: plain, for older ones too
const SCRIPT = `
var $=function(i){return document.getElementById(i)},ER={not_screen:['공유 화면이 아닙니다','HUD Redline QR이 있는 사진이나 코드를 골라 주세요.'],off:['차 화면이 닫혔습니다','차에서 화면 받기의 QR을 다시 열어 주세요.'],write_failed:['차에 저장하지 못했습니다','잠시 뒤에 다시 보내 주세요.']};
function say(c,t,s){var e=$('st');e.style.display='block';e.className=c;e.innerHTML='<b></b><span></span>';e.firstChild.textContent=t;e.lastChild.textContent=s;window.scrollTo(0,0)}
function bad(v){var m=ER[v]||['보내지 못했습니다','폰이 차 와이파이에 연결되어 있는지 확인하고 다시 보내 주세요.'];say('err',m[0],m[1]+' 차의 HUD는 그대로입니다.')}
function send(text){var m=/#hr1\\.[\\w-]+/.exec(text||'');if(!m)return bad('not_screen');var x=new XMLHttpRequest();x.open('POST','/screen/up');x.onload=function(){var v={};try{v=JSON.parse(x.responseText)}catch(e){}if(!v.ok)return bad(v.error);$('t').value='';say('ok','차로 보냈습니다','차 화면에서 미리보기를 확인하고 누르면 HUD가 바뀝니다.')};x.onerror=function(){bad('')};x.send(m[0])}
$('s').onclick=function(){send($('t').value)};
$('f').onchange=function(){var f=this.files[0];this.value='';if(!f)return;say('','사진 읽는 중','');var u=URL.createObjectURL(f),i=new Image();i.onerror=function(){URL.revokeObjectURL(u);bad('not_screen')};
i.onload=function(){setTimeout(function(){var most=Math.max(i.naturalWidth,i.naturalHeight),got='',S=[1200,1800,800,2600];try{for(var n=0;n<S.length&&!got;n++){if(n&&S[n]>most)continue;var k=Math.min(1,S[n]/most),c=document.createElement('canvas');c.width=Math.max(1,Math.round(i.naturalWidth*k));c.height=Math.max(1,Math.round(i.naturalHeight*k));var g=c.getContext('2d');g.drawImage(i,0,0,c.width,c.height);var r=jsQR(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,{inversionAttempts:'dontInvert'});if(r&&/#hr1\\./.test(r.data))got=r.data}}catch(e){}URL.revokeObjectURL(u);send(got)},30)};i.src=u};`;
function page(on) {
    if (!on) return HEADER + '<p class="note">차에서 <b>화면 받기</b>의 QR 화면을 열면 여기서 보낼 수 있습니다.</p>';
    return HEADER + '<p class="on">차와 연결됨</p><div id="st"></div><label class="go">공유 사진 고르기<small>카페나 카톡에서 저장한 QR 사진</small><input id="f" type="file" accept="image/*" hidden></label>' +
        '<p class="or">코드를 받았으면 여기에 붙여 넣으세요</p><textarea id="t" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="https://github.com/…#hr1.…"></textarea><button class="b" id="s">코드 보내기</button>' +
        '<p class="note">화면 모양과 켠 기능만 차로 갑니다. 사진은 보내지 않습니다. 인터넷이 없어도 됩니다.</p><script src="/screen/jsqr.js"></script><script>' + SCRIPT + '</script>';
}
let reader = null;
/** share.js hands /screen... here. share: {screen, dir, log}. */
function serve(share, q, r, u) {
    const json = (code, v) => { const b = Buffer.from(JSON.stringify(v)); r.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); r.end(b); };
    const on = !!share.screen && !!share.dir;
    if (u === 'screen' && q.method === 'GET') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(page(on)); }
    if (u === 'screen/jsqr.js' && q.method === 'GET' && on) {
        if (!reader) try { reader = fs.readFileSync(path.join(__dirname, 'jsqr.js')); } catch (e) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Content-Length': reader.length, 'Cache-Control': 'no-store' }); return r.end(reader);
    }
    if (u !== 'screen/up' || q.method !== 'POST') { q.resume(); r.writeHead(404); return r.end(); }
    if (!on) { q.resume(); return json(403, { error: 'off' }); }
    const parts = [], dir = share.dir; let size = 0;
    q.on('data', (d) => { size += d.length; if (size <= MAX) parts.push(d); else parts.length = 0; }); q.on('error', () => {});
    q.on('end', () => { const v = size > MAX ? { error: 'not_screen' } : save(dir, Buffer.concat(parts).toString('latin1')); if (v.ok) share.log('share: a shared screen received'); json(v.ok ? 200 : v.error === 'write_failed' ? 500 : 400, v); });
}
module.exports = { serve, save, page, NAME };
