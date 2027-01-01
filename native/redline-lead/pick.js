'use strict';
// redline-lead 0.15.75 (app 1.7.92, the user: "merge the download screens: choose the report and the other files"): one phone
// page for the problem report and the logs, whichever of the two QR codes was scanned ('' and /report). What is ticked comes
// as one zip (/pick?f=...). Open while QR log collection is on or the car's Report a problem screen is; only the files below.
const path = require('path'), GIFS = require('./gifs'), SETUP = require('./setup');
const REPORT = 'report.txt', LABELS = [
    ['nav-capture.log', '차선 값 확인 기록', '1.7.70 전의 길안내 기록이 남아 있으면 도로 이름이나 좌표가 있을 수 있습니다.'],
    ['road-alerts.log', '끼어들기·보행자 경고 기록', '예전 기록'],
    ['phone-check.log', '문자·앱 알림·전화 확인 기록', '예전 기록, 내용은 없음'],
    ['message.log', '전화기 연동이 온 과정 기록', '예전 기록, 이름과 내용은 없음'],
    ['ar.log', 'AR 길안내 값 기록', '예전 기록, 위치가 있을 수 있음'],
    ['power.log', '시동 끔 값 기록', '예전 기록'],
    ['economy.log', '연비 값 기록', '예전 기록']];
const open = (share) => !!share.logs || !!share.report;
const two = (n) => ('0' + n).slice(-2), kb = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
const stamp = (d) => two(d.getMonth() + 1) + two(d.getDate()) + '-' + two(d.getHours()) + two(d.getMinutes());
const report = (share) => (share.dir ? share.readPlain(path.join(share.dir, REPORT)) : null);
const probe = (share) => { try { return (share.probeText && share.probeText()) || null; } catch (e) { return null; } };
/** When the report was made, as the car's clock had it: '1월 1일 16:20' ('' when unknown). */
function madeAt(share) { try { const d = require('fs').lstatSync(path.join(share.dir, REPORT)).mtime; return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + two(d.getHours()) + ':' + two(d.getMinutes()); } catch (e) { return ''; } }
const head = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>파일 받기</title><style>' + GIFS.STYLE +
    'h3{margin:20px 0 6px}.f{display:flex;gap:14px;align-items:center;background:#1b2027;border:2px solid #1b2027;border-radius:12px;padding:12px 14px;margin:8px 0}.f input{width:26px;height:26px;flex:none;accent-color:#ef4050}' +
    '.f b{display:block;font-size:18px}.f small{display:block;color:#91a1b6;font-size:14px}.go{position:sticky;bottom:10px;display:block;box-sizing:border-box;width:100%;border:0;border-radius:12px;padding:18px;background:#ef4050;color:#fff;font-size:21px;font-weight:bold;margin:18px 0}.go:disabled{background:#3a414c;color:#91a1b6}' +
    '.all{background:none;border:0;color:#5ab0ff;font-size:16px;padding:8px 0}</style>';
function page(share) {
    const title = GIFS.tabs('logs') + '<h2>HUD Redline · 파일 받기</h2>';
    if (!open(share)) return head + title + '<p class="no">QR 로그 수집이 꺼져 있습니다. 차에서 <b>기본설정 → QR 로그 수집</b>을 열고 <b>QR 켜짐</b>이나 <b>문제 신고</b>를 누른 뒤 새로 고치세요.</p>';
    const row = (name, label, note, on) => '<label class="f"><input type="checkbox" name="f" value="' + name + '"' + (on ? ' checked' : '') + '><span><b>' + label + '</b><small>' + name + ' · ' + note + '</small></span></label>';
    const rep = report(share), parts = share.parts(), pt = probe(share);
    const logs = LABELS.filter(([n]) => parts[n].length).map(([n, label, note]) => row(n, label, kb(parts[n].reduce((k, p) => k + p.size, 0)) + ' · ' + note)).join('');
    return head + title + '<form action="/pick" method="get"><h3>문제 신고</h3>' +
        (rep ? row(REPORT, '문제 신고 파일', madeAt(share) + '에 만듦 · 위치, 이름, 연락처는 없음', true) : '<p class="no">아직 없습니다. 차에서 <b>문제 신고 → 신고 파일 묶기</b>를 누른 뒤 새로 고치세요.</p>') +
        '<h3>기록</h3>' + logs + (pt ? row('probe.txt', '프로브 로그', '차가 보내는 값의 상태') : '') + row('services.txt', '차량 서비스 목록', '차가 제공하는 서비스') +
        '<button class="all" type="button" id="all" hidden>모두 선택</button><button class="go" id="go">선택한 파일 받기</button></form>' +
        '<p>고른 파일은 zip 하나로 받습니다. 자동으로 보내지 않으니 받은 파일을 직접 전달하세요.</p>' +
        '<script>var c=[].slice.call(document.querySelectorAll("input")),g=document.getElementById("go"),a=document.getElementById("all");a.hidden=false;' +
        'function n(){return c.filter(function(x){return x.checked}).length}function u(){var k=n();g.disabled=!k;g.textContent=k?"선택한 파일 받기 ("+k+")":"받을 파일을 고르세요";a.textContent=k===c.length?"모두 해제":"모두 선택"}' +
        'c.forEach(function(x){x.onchange=u});a.onclick=function(){var v=n()!==c.length;c.forEach(function(x){x.checked=v});u()};window.onpageshow=u;u()</script>';
}
/** The names a request ticks: only those of the page, each once. */
function picked(url) {
    const known = [REPORT, 'probe.txt', 'services.txt'].concat(LABELS.map((l) => l[0])), q = String(url || '').split('?')[1] || '';
    const asked = q.split('&').filter((p) => p.slice(0, 2) === 'f=').map((p) => p.slice(2));
    return known.filter((n) => asked.indexOf(n) >= 0);
}
function entries(share, names) {
    const out = [], parts = share.parts(), add = (name, data) => { if (data && data.length) out.push({ name, data }); };
    names.forEach((n) => {
        if (n === REPORT) add(n, report(share));
        else if (n === 'probe.txt') { const t = probe(share); add(n, t && Buffer.from(t)); }
        else if (n === 'services.txt') { try { add(n, share.services.read()); } catch (e) {} }
        else parts[n].forEach((p) => add(p.file, share.readPlain(path.join(share.dir, p.file))));
    });
    return out;
}
function serve(share, q, r, u) {
    if (q.method !== 'GET') { q.resume(); r.writeHead(405); return r.end(); }
    if (u !== 'pick') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return r.end(page(share)); }
    const names = open(share) ? picked(q.url) : [], list = names.length ? entries(share, names) : [];
    if (!list.length) { r.writeHead(302, { Location: '/', 'Cache-Control': 'no-store' }); return r.end(); }
    const now = Date.now(), b = SETUP.zip(list, now, 1);   // (the quick way: up to 10 MB of nav-capture.log)
    r.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="redline-' + (names.length === 1 && names[0] === REPORT ? 'report' : 'files') + '-' + stamp(new Date(now)) + '.zip"', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
    return r.end(b);
}
module.exports = { serve, page, picked, LABELS };
