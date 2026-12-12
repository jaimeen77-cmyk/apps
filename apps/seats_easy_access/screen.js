'use strict';
// Seats 0.8.0: one plain screen, the seat check. No pictures; drawn only while shown and only when what it shows
// changed (the helper's status comes once a second while the check runs).
const G = require('./kit/gauges');
const Seats = require('./seats');
const W = 1600, H = 520;
// the HMI bar buttons app.json still declares (the 0.7 screen's; kept so the Store's prepared UI stays valid): hidden
const OLD_BUTTONS = ['BTN_IGNITION_M1', 'BTN_LOG_SOURCE', 'BTN_DRIVER', 'BTN_PASSENGER', 'BTN_AXIS', 'BTN_MINUS', 'BTN_PLUS',
    'BTN_SAVE', 'BTN_M1', 'BTN_M2', 'BTN_M3', 'BTN_EXIT_SAVE', 'BTN_EXIT', 'BTN_ROOM', 'BTN_REFRESH', 'BTN_AUTO', 'BTN_STOP',
    'BTN_LOGS', 'BTN_LOG_HOLD', 'BTN_LOG_OLDER', 'BTN_LOG_NEWER', 'BTN_LOG_REFRESH'];
const EN = {
    '시트 값 확인': 'Seat check', '켜짐': 'On', '꺼짐': 'Off', '시트 도우미': 'Seats helper', '연결됨': 'connected',
    '설치 안 됨 · Store에서 시트 도우미(seats-helper)를 설치하세요': 'not installed · install the Seats helper (seats-helper) from the Store',
    '연결 중': 'connecting', '연결 끊김': 'disconnected', '찾은 인터페이스': 'interfaces found', '메서드': 'methods', '값': 'values', '바뀜': 'changes',
    '읽는 중': 'reading', '시작 중': 'starting', '시트 인터페이스 없음': 'no seat interface found', '오류': 'error', '멈춤': 'stopped',
    '켜고 아래 순서대로 한 뒤, 휴대폰으로 QR을 찍어 seats.txt를 받으세요.': 'Turn it on, do the steps below, then scan the QR code with a phone and download seats.txt.',
    '1. 운전석 문 열기 → 닫기': '1. Driver door: open, close', '2. 시동 켜기': '2. Ignition on', '3. 순정 시트 스위치로 앞뒤 조금': '3. Seat switch: forward / back a little',
    '4. 순정 M1 버튼': '4. The M1 button', '5. 시동 끄기': '5. Ignition off', '동작 사이에 5초씩 기다리세요.': 'Wait 5 s between steps.',
    '읽기만 합니다. 차에 아무것도 보내지 않습니다.': 'Read only: nothing is sent to the car.',
    '시트 값 확인을 켜면 여기에 QR이 나옵니다': 'The QR code shows here while the seat check is on',
    '휴대폰을 차 Wi-Fi에 연결하세요': 'Phone on the car\'s Wi-Fi', '마지막 결과가 남아 있습니다 (켜면 새로 시작)': 'The last result is kept (on: a new one)',
    '차 핫스팟': 'car hotspot', '페이지 여는 중': 'opening the page', 'Wi-Fi 주소 없음': 'no Wi-Fi address',
};

function start(ctx, options) {
    const opts = options || {};
    let english = false; try { english = (opts.language || require('./kit/i18n').getLanguage()) === 'en'; } catch (e) {}
    const tr = (s) => (english && EN[s]) || s;
    const runtime = ctx.background || Seats.start(ctx, opts);
    const helper = runtime.helper;
    const shown = () => !ctx.ui.isVisible || !!ctx.ui.isVisible('MAIN');
    let last = '', rendering = null, closed = false, urlIndex = 0;
    if (ctx.hideButton) OLD_BUTTONS.forEach((id) => ctx.hideButton(id));

    function button(cv, label, x, y, w, h, on, fn, id) {
        cv.card(x, y, w, h, 14, [[0, on ? '#5e3039' : '#3d4146'], [0.5, on ? '#8f1f2b' : '#20262c'], [1, '#10151a']]);
        cv.strokeRoundRect(x, y, w, h, 14, 1, on ? '#cf4c57' : '#8a8d91');
        cv.text(label, x + w / 2, y + h / 2 + 9, 26, '#ffffff', { align: 'center', literal: true });
        cv.target(x, y, w, h, fn, id, 14);
    }
    function helperLine(s) {
        if (s.state === 'connected') return tr('시트 도우미') + ' ' + (s.version || '') + ' · ' + tr('연결됨');
        if (s.state === 'missing') return tr('시트 도우미') + ': ' + tr('설치 안 됨 · Store에서 시트 도우미(seats-helper)를 설치하세요');
        if (s.state === 'connecting') return tr('시트 도우미') + ': ' + tr('연결 중');
        return tr('시트 도우미') + ': ' + tr('연결 끊김') + (s.error ? ' (' + s.error + ')' : '');
    }
    function checkLine(c) {
        if (!c) return '';
        const reader = c.child === 'registered' ? tr('읽는 중') : c.child === 'none' ? tr('시트 인터페이스 없음') : c.child === 'error' ? tr('오류')
            : c.child === 'exited' ? tr('멈춤') : tr('시작 중');
        return tr('찾은 인터페이스') + ' ' + c.found + ' · ' + tr('메서드') + ' ' + c.methods + ' · ' + tr('값') + ' ' + c.values + ' · ' + tr('바뀜') + ' ' + c.changes + ' · ' + reader;
    }
    function render(force) {
        if (closed || !shown()) return Promise.resolve();
        if (rendering) return force ? rendering.then(() => render(true)) : rendering;
        const s = helper.status(), urls = s.page && s.page.listening && Array.isArray(s.page.urls) ? s.page.urls : [];
        const signature = JSON.stringify([s, urlIndex]);
        if (!force && signature === last) return Promise.resolve();
        last = signature;
        const cv = ctx.canvas(W, H).clear('#11161c');
        const theme = Object.assign({}, ctx.theme(), { sel: '#e6404a' });
        // the left half: the switch, the helper, how far the check is, what to do
        cv.fillRect(38, 66, 4, 25, '#e6404a');
        cv.text(tr('시트 값 확인'), 58, 88, 26, '#f3f5f7', { literal: true });
        button(cv, tr('시트 값 확인') + ' · ' + tr(s.checkOn ? '켜짐' : '꺼짐'), 58, 108, 420, 70, s.checkOn, () => { helper.setCheck(!helper.checkOn); render(); }, 'seat-check');
        cv.text(helperLine(s), 58, 214, 20, s.state === 'connected' ? '#5ee08f' : '#ffad45', { literal: true });
        const cl = s.checkOn ? checkLine(s.check) : s.saved ? tr('마지막 결과가 남아 있습니다 (켜면 새로 시작)') : '';
        if (cl) cv.text(cl, 58, 244, 20, '#c1cddd', { literal: true });
        cv.text(tr('켜고 아래 순서대로 한 뒤, 휴대폰으로 QR을 찍어 seats.txt를 받으세요.'), 58, 290, 19, '#dbe2e9', { literal: true });
        ['1. 운전석 문 열기 → 닫기', '2. 시동 켜기', '3. 순정 시트 스위치로 앞뒤 조금', '4. 순정 M1 버튼', '5. 시동 끄기']
            .forEach((l, i) => cv.text(tr(l), 78, 322 + i * 28, 20, '#c1cddd', { literal: true }));
        cv.text(tr('동작 사이에 5초씩 기다리세요.'), 58, 470, 18, '#91a1b6', { literal: true });
        cv.text(tr('읽기만 합니다. 차에 아무것도 보내지 않습니다.'), 58, 498, 18, '#91a1b6', { literal: true });
        // the right half: the QR code of the helper's page while it is open
        const cx = 1220;
        if (urls.length) {
            const k = urlIndex % urls.length, url = urls[k].url;
            let code = null; try { code = require('./kit/qr').encode(Buffer.from(url), { ecl: 'M' }); } catch (e) {}
            if (code) {
                const box = 260, m = Math.floor(box / (code.size + 8)), side = m * (code.size + 8), x0 = cx - side / 2, y0 = 70;
                cv.fillRect(x0, y0, side, side, '#ffffff');
                for (let y = 0; y < code.size; y++) for (let x = 0; x < code.size; x++) if (code.get(x, y)) cv.fillRect(x0 + (x + 4) * m, y0 + (y + 4) * m, m, m, '#000000');
                cv.text(url.replace(/^http:\/\//, '').replace(/\/$/, ''), cx, y0 + side + 36, 26, '#f3f5f7', { align: 'center', literal: true });
                cv.text((urls[k].iface === 'wlan_bridge' ? tr('차 핫스팟') : String(urls[k].iface || '')) + (urls.length > 1 ? ' · ' + (k + 1) + '/' + urls.length : ''), cx, y0 + side + 64, 18, '#91a1b6', { align: 'center', literal: true });
                cv.text(tr('휴대폰을 차 Wi-Fi에 연결하세요'), cx, y0 + side + 90, 18, '#91a1b6', { align: 'center', literal: true });
                if (urls.length > 1) cv.target(x0, y0, side, side, () => { urlIndex++; render(); }, 'seat-qr', 0);
            }
        } else {
            cv.strokeRoundRect(cx - 150, 90, 300, 300, 14, 1, '#39434f');
            const msg = s.checkOn && s.page && s.page.listening ? tr('Wi-Fi 주소 없음') : s.checkOn && s.state === 'connected' ? tr('페이지 여는 중') : tr('시트 값 확인을 켜면 여기에 QR이 나옵니다');
            // (two lines at most: split at ' 여기에' / 'here')
            const cut = msg.indexOf(' 여기에') > 0 ? msg.indexOf(' 여기에') : msg.indexOf(' here') > 0 ? msg.indexOf(' here') : -1;
            (cut > 0 ? [msg.slice(0, cut), msg.slice(cut + 1)] : [msg]).forEach((l, i, a) => cv.text(l, cx, 246 - (a.length - 1) * 13 + i * 26, 18, '#91a1b6', { align: 'center', literal: true }));
        }
        G.frame(cv, theme, [tr('시트 값 확인')], 0, []);
        rendering = Promise.resolve(ctx.ui.image('MAIN_GFX', cv)).then(() => { rendering = null; }, (e) => { rendering = null; throw e; });
        return rendering;
    }
    const onChange = () => { render().catch((e) => ctx.log.error(e)); };
    helper.on('change', onChange);
    if (ctx.onLayout) ctx.onLayout(() => render(true));
    if (ctx.ui.onVisible) ctx.ui.onVisible((name, v) => {
        if (name !== 'MAIN') return;
        helper.setShown(v !== false && shown());
        if (shown()) { last = ''; render(); }
    });
    helper.setShown(shown());
    const loop = ctx.loop ? ctx.loop('MAIN', 2, () => render()) : null;
    function close() {
        closed = true; if (loop && loop.stop) loop.stop();
        helper.removeListener('change', onChange); helper.setShown(false);
    }
    if (ctx.app && ctx.app.on) ctx.app.on('shutdown', close);
    return render(true).then(() => ({ helper, render, close }));
}
module.exports = { start, OLD_BUTTONS };
