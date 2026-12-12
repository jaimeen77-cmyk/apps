'use strict';
// Seats 0.9.2: one plain screen. Three buttons (save the exit position; save M1; ignition M1 on/off) and what Comfort
// reports. M1 is Comfort's own (kept by Comfort), not the car's M1 button.
// No pictures; drawn only while shown and only when what it shows changed.
const G = require('./kit/gauges');
const Seats = require('./seats');
const W = 1600, H = 520;
// the HMI bar buttons app.json still declares (the 0.7 screen's; kept so the Store's prepared UI stays valid): hidden
const OLD_BUTTONS = ['BTN_IGNITION_M1', 'BTN_LOG_SOURCE', 'BTN_DRIVER', 'BTN_PASSENGER', 'BTN_AXIS', 'BTN_MINUS', 'BTN_PLUS',
    'BTN_SAVE', 'BTN_M1', 'BTN_M2', 'BTN_M3', 'BTN_EXIT_SAVE', 'BTN_EXIT', 'BTN_ROOM', 'BTN_REFRESH', 'BTN_AUTO', 'BTN_STOP',
    'BTN_LOGS', 'BTN_LOG_HOLD', 'BTN_LOG_OLDER', 'BTN_LOG_NEWER', 'BTN_LOG_REFRESH'];
const EN = {
    '시트 Easy Access': 'Seats Easy Access', '지금 자리를 하차 위치로 저장': 'Save this position as exit position',
    '시동 켜면 M1': 'Ignition on: M1', '지금 자리를 M1으로 저장': 'Save this position as M1', 'M1 (앱)': 'M1 (app)', '켜짐': 'On', '꺼짐': 'Off', '저장됨': 'saved', '없음': 'none',
    '연결됨': 'connected', '설치 안 됨 · Store에서 Comfort(IterioDev)를 설치하세요': 'not installed · install Comfort (IterioDev) from the Store',
    '연결 중': 'connecting', '하차 위치': 'Exit position', '문 열면 하차 위치로': 'Door open: exit position', '운전석 M1': 'Driver M1',
    '시동 M1': 'Ignition M1', '대기': 'idle', '시동 감지 · 8초 뒤 M1': 'ignition on · M1 in 8 s', 'M1로 이동 중': 'moving to M1',
    '도착': 'arrived', '이미 M1 위치': 'already at M1', '덜 감': 'short', '취소': 'cancelled',
    '1. 순정 시트 스위치로 내리기 편한 자리로 옮깁니다.': '1. Move the seat to an easy exit position with the seat switches.',
    '2. [지금 자리를 하차 위치로 저장]을 누릅니다. 문을 열면 이 자리로 갑니다.': '2. Press [Save this position as exit position]. Door open: the seat goes there.',
    '3. 운전 자세로 맞춘 뒤 [지금 자리를 M1으로 저장]을 누릅니다. 시동을 켜면 이 자리로 갑니다.': '3. In your driving position press [Save this position as M1]. Ignition on: the seat goes there.',
    '앱의 M1은 Comfort에 저장되며 차의 M1 버튼과 다릅니다.': 'The app\'s M1 is kept by Comfort, not on the car\'s M1 button.',
    '정차 상태에서만 저장할 수 있습니다': 'only while stationary', '시트 이동은 IterioDev의 Comfort가 합니다.': 'The seat is moved by Comfort, made by IterioDev.',
};
const M1_TEXT = { idle: '대기', waiting: '시동 감지 · 8초 뒤 M1', sent: 'M1로 이동 중', arrived: '도착', already: '이미 M1 위치', short: '덜 감', cancelled: '취소' };

function start(ctx, options) {
    const opts = options || {};
    let english = false; try { english = (opts.language || require('./kit/i18n').getLanguage()) === 'en'; } catch (e) {}
    const tr = (s) => (english && EN[s]) || s;
    const runtime = ctx.background || Seats.start(ctx, opts);
    const seats = runtime.seats;
    const shown = () => !ctx.ui.isVisible || !!ctx.ui.isVisible('MAIN');
    let last = '', rendering = null, closed = false;
    if (ctx.hideButton) OLD_BUTTONS.forEach((id) => ctx.hideButton(id));

    function button(cv, label, x, y, w, h, on, fn, id) {
        cv.card(x, y, w, h, 14, [[0, on ? '#5e3039' : '#3d4146'], [0.5, on ? '#8f1f2b' : '#20262c'], [1, '#10151a']]);
        cv.strokeRoundRect(x, y, w, h, 14, 1, on ? '#cf4c57' : '#8a8d91');
        cv.text(label, x + w / 2, y + h / 2 + 9, 26, '#ffffff', { align: 'center', literal: true });
        cv.target(x, y, w, h, fn, id, 14);
    }
    function row(cv, y, label, value, good) {
        cv.text(tr(label), 1010, y, 21, '#91a1b6', { literal: true });
        cv.text(value, 1540, y, 21, good === false ? '#ffad45' : good ? '#5ee08f' : '#f3f5f7', { align: 'right', literal: true });
    }
    function render(force) {
        if (closed || !shown()) return Promise.resolve();
        if (rendering) return force ? rendering.then(() => render(true)) : rendering;
        const s = seats.status(), st = s.state;
        const signature = JSON.stringify(s);
        if (!force && signature === last) return Promise.resolve();
        last = signature;
        const cv = ctx.canvas(W, H).clear('#11161c');
        const theme = Object.assign({}, ctx.theme(), { sel: '#e6404a' });
        cv.fillRect(38, 66, 4, 25, '#e6404a');
        cv.text(tr('시트 Easy Access'), 58, 88, 26, '#f3f5f7', { literal: true });
        button(cv, tr('지금 자리를 하차 위치로 저장'), 58, 108, 430, 70, false, () => { seats.saveExit(); }, 'save-exit');
        button(cv, tr('지금 자리를 M1으로 저장'), 508, 108, 430, 70, false, () => { seats.saveM1(); }, 'save-m1');
        button(cv, tr('시동 켜면 M1') + ' · ' + tr(s.m1On ? '켜짐' : '꺼짐'), 58, 192, 430, 70, s.m1On, () => { seats.toggleM1(); }, 'ignition-m1');
        if (s.message) cv.text(s.message, 508, 236, 21, /안 됨/.test(s.message) ? '#ffad45' : '#5ee08f', { literal: true });
        ['1. 순정 시트 스위치로 내리기 편한 자리로 옮깁니다.', '2. [지금 자리를 하차 위치로 저장]을 누릅니다. 문을 열면 이 자리로 갑니다.',
            '3. 운전 자세로 맞춘 뒤 [지금 자리를 M1으로 저장]을 누릅니다. 시동을 켜면 이 자리로 갑니다.']
            .forEach((l, i) => cv.text(tr(l), 58, 318 + i * 34, 20, '#dbe2e9', { literal: true }));
        cv.text(tr('앱의 M1은 Comfort에 저장되며 차의 M1 버튼과 다릅니다.'), 58, 440, 18, '#91a1b6', { literal: true });
        cv.text(tr('시트 이동은 IterioDev의 Comfort가 합니다.'), 58, 470, 18, '#91a1b6', { literal: true });
        // the right side: what Comfort reports
        cv.strokeRoundRect(990, 70, 570, 400, 14, 1, '#39434f');
        const comfortText = s.comfort === 'connected' ? tr('연결됨') : s.comfort === 'missing' ? tr('설치 안 됨 · Store에서 Comfort(IterioDev)를 설치하세요') : tr('연결 중');
        if (s.comfort === 'connected') row(cv, 116, 'Comfort', comfortText, true);
        else { cv.text('Comfort', 1010, 116, 21, '#91a1b6', { literal: true }); cv.text(comfortText, 1010, 148, 19, '#ffad45', { literal: true }); }
        const y0 = s.comfort === 'connected' ? 172 : 204;
        row(cv, y0, '하차 위치', st ? tr(st.exitSaved ? '저장됨' : '없음') : '–', st ? st.exitSaved : null);
        row(cv, y0 + 52, '문 열면 하차 위치로', st ? tr(st.easyExit ? '켜짐' : '꺼짐') : '–', st ? st.easyExit : null);
        row(cv, y0 + 104, 'M1 (앱)', st ? tr(st.m1 ? '저장됨' : '없음') : '–', st ? !!st.m1 : null);
        const m1 = s.m1On ? tr(M1_TEXT[s.m1] || s.m1) + (s.m1Note ? ' · ' + s.m1Note : '') : tr('꺼짐');
        row(cv, y0 + 156, '시동 M1', m1, s.m1On ? (s.m1 === 'short' || s.m1 === 'cancelled' ? false : true) : null);
        G.frame(cv, theme, [tr('시트 Easy Access')], 0, []);
        rendering = Promise.resolve(ctx.ui.image('MAIN_GFX', cv)).then(() => { rendering = null; }, (e) => { rendering = null; throw e; });
        return rendering;
    }
    const onChange = () => { render().catch((e) => ctx.log.error(e)); };
    seats.on('change', onChange);
    if (ctx.onLayout) ctx.onLayout(() => render(true));
    if (ctx.ui.onVisible) ctx.ui.onVisible((name) => { if (name === 'MAIN' && shown()) { last = ''; render(); } });
    const loop = ctx.loop ? ctx.loop('MAIN', 2, () => render()) : null;
    function close() { closed = true; if (loop && loop.stop) loop.stop(); seats.removeListener('change', onChange); }
    if (ctx.app && ctx.app.on) ctx.app.on('shutdown', close);
    return render(true).then(() => ({ seats, render, close }));
}
module.exports = { start, OLD_BUTTONS };
