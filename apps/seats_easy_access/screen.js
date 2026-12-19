'use strict';
// Seats 0.11.0: one plain screen. Saves (exit position, M1, M2: Comfort's own memories, not the car's buttons); the
// driver (BMW profile) and their choice for ignition on (M1 / M2 / none); ignition off: exit position on / off (0.11.0);
// what Comfort reports and how the last ignition off and on went. 0.12.0: Get logs (the Seats helper's page, a QR code in
// the right panel while it is on). 0.16.0: the switch "door shut: before the ignition" (off by default) and the
// Occupancy check (seats-helper 0.6.0: the car's seat occupancy and belt values in the right panel). No pictures; drawn only while shown and only when what it shows changed.
const G = require('./kit/gauges');
const Seats = require('./seats');
const W = 1600, H = 520;
// the HMI bar buttons app.json still declares (the 0.7 screen's; kept so the Store's prepared UI stays valid): hidden
const OLD_BUTTONS = ['BTN_IGNITION_M1', 'BTN_LOG_SOURCE', 'BTN_DRIVER', 'BTN_PASSENGER', 'BTN_AXIS', 'BTN_MINUS', 'BTN_PLUS',
    'BTN_SAVE', 'BTN_M1', 'BTN_M2', 'BTN_M3', 'BTN_EXIT_SAVE', 'BTN_EXIT', 'BTN_ROOM', 'BTN_REFRESH', 'BTN_AUTO', 'BTN_STOP',
    'BTN_LOGS', 'BTN_LOG_HOLD', 'BTN_LOG_OLDER', 'BTN_LOG_NEWER', 'BTN_LOG_REFRESH'];
const EN = {
    '시트 Easy Access': 'Seats Easy Access', '하차 위치 저장': 'Save exit position', 'M1 저장': 'Save M1', 'M2 저장': 'Save M2',
    '운전자': 'Driver', '이 운전자가 시동을 켜면': 'This driver, ignition on', 'M1으로': 'to M1', 'M2로': 'to M2', '안 함': 'none',
    '알 수 없음 (BMW 프로필 없음 · 게스트)': 'unknown (no BMW profile, guest)', '프로필 읽는 중': 'reading the profile', '이름 없는 프로필': 'profile without a name', '지금': 'now',
    '켜짐': 'On', '꺼짐': 'Off', '저장됨': 'saved', '저장됨(다시 저장)': 'saved (save again)', '기록 지우기': 'Delete logs', '한 번 더 누르면 지움': 'tap again to delete', '없음': 'none', '연결됨': 'connected', '연결 중': 'connecting',
    '설치 안 됨 · Store에서 Comfort(IterioDev)를 설치하세요': 'not installed · install Comfort (IterioDev) from the Store',
    '하차 위치': 'Exit position', '시동 끄면 하차 위치로': 'Ignition off: exit position', '마지막 시동 끔': 'Last ignition off',
    '시동 꺼짐 · 이동 준비': 'ignition off · about to move', '하차 위치 도착': 'at the exit position', 'Comfort가 움직이지 않음': 'Comfort did not move', '운전자별 시동 이동': 'Ignition move per driver',
    '프로필 없음 · 게스트': 'no profile, guest', '마지막 시동': 'Last ignition', '대기': 'idle', '시동 감지 · 8초 뒤 이동': 'ignition on · moving in 8 s',
    '이동 중': 'moving', '도착': 'arrived', '이미 그 자리': 'already there', '덜 감': 'short', '취소': 'cancelled', '시트가 옮겨져 있어 그대로 둠': 'seat moved meanwhile, left there', '이 운전자는 안 함': 'none for this driver',
    '1. 순정 스위치로 맞춘 뒤 [하차 위치 저장] / [M1 저장] / [M2 저장]을 누릅니다.': '1. Set the seat with its switches, then press [Save exit position] / [Save M1] / [Save M2].',
    '2. 운전자마다 시동을 켜면 M1으로 / M2로 / 안 함을 고릅니다. BMW 프로필로 구분합니다.': '2. Each driver picks: ignition on to M1 / to M2 / none. Drivers are told apart by BMW profile.',
    '3. 시동을 끄면 하차 위치로, 다시 타고 문을 닫거나 시동을 켜면 고른 자리로 갑니다.': '3. Ignition off: the exit position; back in with the door shut, or ignition on: the chosen memory.',
    '3. 시동을 끄면 하차 위치로, 시동을 켜면 고른 자리로 갑니다. 문을 여닫아도 그대로 둡니다.': '3. Ignition off: the exit position; ignition on: the chosen memory. Opening the door moves nothing.',
    '문 닫히면 시동 전 이동': 'Door shut: move before ignition', '착좌 확인': 'Occupancy check',
    '좌석 착좌·안전벨트 값 (읽기만)': 'Seat occupancy and belt values (read only)', '값 찾는 중': 'looking for the values',
    '제공': 'offered', '제공 안 됨': 'not offered', '응답 없음': 'no answer', '값 없음': 'no value', '읽기 프로그램 오류': 'reader error',
    '앉기 · 내리기 · 버튼만 눌러 켜기 · 시동 켜기를 10초씩 해 보세요': 'Sit down, get out, power on without starting, start: 10 s each',
    '바뀐 값은 seats.log에 남습니다 · 10분 뒤 저절로 꺼집니다': 'Changes go to seats.log · turns itself off after 10 min',
    '찾은 인터페이스': 'interfaces found', '구독': 'subscribed', '카탈로그 없음': 'no catalog',
    '문 닫힘 · 시동 전 이동': 'door shut · early move', '하차 위치로 되돌림': 'back to the exit position',
    '기록 받기': 'Get logs', '시트 도우미': 'Seats helper', '설치 안 됨 · Store에서 시트 도우미(seats-helper)를 설치하세요': 'not installed · install the Seats helper (seats-helper) from the Store',
    '도우미 연결 중': 'connecting to the helper', '페이지 여는 중': 'opening the page', 'Wi-Fi 주소 없음': 'no Wi-Fi address', '차 핫스팟': 'car hotspot',
    '휴대폰을 차 Wi-Fi에 연결하고 QR을 찍으세요': 'Join the car\'s Wi-Fi with a phone and scan the QR code',
    '시트 앱 기록': 'Seats log', 'Comfort 기록': 'Comfort log', '15분 뒤 저절로 꺼집니다': 'Turns itself off after 15 min',
    'M1·M2는 Comfort에 저장되며 차의 메모리 버튼과 다릅니다. 시트 이동은 IterioDev의 Comfort가 합니다.': 'M1 and M2 are kept by Comfort, not on the car\'s memory buttons. The seat is moved by Comfort, made by IterioDev.',
};
const MOVE_TEXT = { idle: '대기', waiting: '시동 감지 · 8초 뒤 이동', sent: '이동 중', arrived: '도착', already: '이미 그 자리', short: '덜 감', cancelled: '취소', skipped: '이 운전자는 안 함', moved: '시트가 옮겨져 있어 그대로 둠', door: '문 닫힘 · 시동 전 이동', back: '하차 위치로 되돌림' };
const OFF_TEXT = { idle: '대기', waiting: '시동 꺼짐 · 이동 준비', sent: '이동 중', arrived: '하차 위치 도착', short: 'Comfort가 움직이지 않음', cancelled: '취소' };
const CHOICE_TEXT = { m1: 'M1', m2: 'M2', none: '안 함' };

function start(ctx, options) {
    const opts = options || {};
    let english = false; try { english = (opts.language || require('./kit/i18n').getLanguage()) === 'en'; } catch (e) {}
    const tr = (s) => (english && EN[s]) || s;
    const runtime = ctx.background || Seats.start(ctx, opts);
    const seats = runtime.seats;
    const shown = () => !ctx.ui.isVisible || !!ctx.ui.isVisible('MAIN');
    let last = '', rendering = null, closed = false;
    if (ctx.hideButton) OLD_BUTTONS.forEach((id) => ctx.hideButton(id));

    function button(cv, label, x, y, w, h, on, fn, id, dim) {
        cv.card(x, y, w, h, 14, [[0, on ? '#5e3039' : '#3d4146'], [0.5, on ? '#8f1f2b' : '#20262c'], [1, '#10151a']]);
        cv.strokeRoundRect(x, y, w, h, 14, 1, on ? '#cf4c57' : dim ? '#4a4e53' : '#8a8d91');
        cv.text(label, x + w / 2, y + h / 2 + 9, 24, dim ? '#6f767e' : '#ffffff', { align: 'center', literal: true });
        if (!dim) cv.target(x, y, w, h, fn, id, 14);
    }
    function row(cv, y, label, value, color) {
        cv.text(label, 990, y, 20, '#91a1b6', { literal: true });
        cv.text(value, 1540, y, 20, color || '#f3f5f7', { align: 'right', literal: true });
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
        const lg = s.logs || { on: false };
        button(cv, tr('기록 받기') + ' · ' + tr(lg.on ? '켜짐' : '꺼짐'), 650, 46, 280, 48, lg.on, () => { seats.toggleLogs(); }, 'logs');
        const oc = s.occ || { on: false };
        button(cv, tr('착좌 확인') + ' · ' + tr(oc.on ? '켜짐' : '꺼짐'), 354, 46, 280, 48, oc.on, () => { seats.toggleOcc(); }, 'occ');
        // the saves
        button(cv, tr('하차 위치 저장'), 58, 106, 280, 64, false, () => { seats.saveExit(); }, 'save-exit');
        button(cv, tr('M1 저장'), 354, 106, 280, 64, false, () => { seats.saveMemory(0); }, 'save-m1');
        button(cv, tr('M2 저장'), 650, 106, 280, 64, false, () => { seats.saveMemory(1); }, 'save-m2');
        // the driver and their choice
        const d = s.driver;
        cv.text(tr('운전자'), 58, 214, 20, '#91a1b6', { literal: true });
        const who = d ? (d.name || tr('이름 없는 프로필')) : tr('알 수 없음 (BMW 프로필 없음 · 게스트)');
        cv.text(who, 140, 214, 22, d ? '#f3f5f7' : '#ffad45', { literal: true });
        cv.text(tr('이 운전자가 시동을 켜면'), 58, 262, 20, '#91a1b6', { literal: true });
        [['m1', 'M1으로', 300, 200], ['m2', 'M2로', 516, 200], ['none', '안 함', 732, 198]].forEach((b) =>
            button(cv, tr(b[1]), b[2], 232, b[3], 60, !!d && d.choice === b[0], () => { seats.choose(b[0]); }, 'choice-' + b[0], !d));
        if (s.message) cv.text(s.message, 58, 330, 20, /안 됨|못함|알 수 없/.test(s.message) ? '#ffad45' : '#5ee08f', { literal: true });
        ['1. 순정 스위치로 맞춘 뒤 [하차 위치 저장] / [M1 저장] / [M2 저장]을 누릅니다.',
            '2. 운전자마다 시동을 켜면 M1으로 / M2로 / 안 함을 고릅니다. BMW 프로필로 구분합니다.',
            s.early ? '3. 시동을 끄면 하차 위치로, 다시 타고 문을 닫거나 시동을 켜면 고른 자리로 갑니다.' : '3. 시동을 끄면 하차 위치로, 시동을 켜면 고른 자리로 갑니다. 문을 여닫아도 그대로 둡니다.']
            .forEach((l, i) => cv.text(tr(l), 58, 380 + i * 30, 18, '#dbe2e9', { literal: true }));
        cv.text(tr('M1·M2는 Comfort에 저장되며 차의 메모리 버튼과 다릅니다. 시트 이동은 IterioDev의 Comfort가 합니다.'), 58, 482, 16, '#91a1b6', { literal: true });
        // the right side: what Comfort reports, the drivers, the last ignition move (Get logs on: its QR code)
        cv.strokeRoundRect(970, 70, 590, 410, 14, 1, '#39434f');
        if (oc.on) { occPanel(cv, oc); return draw(cv, theme); }
        if (lg.on) { logsPanel(cv, lg); return draw(cv, theme); }
        const good = '#5ee08f', warn = '#ffad45', dim = '#91a1b6';
        if (s.comfort === 'connected') row(cv, 106, 'Comfort', tr('연결됨'), good);
        else { cv.text('Comfort', 990, 106, 20, dim, { literal: true }); cv.text(s.comfort === 'missing' ? tr('설치 안 됨 · Store에서 Comfort(IterioDev)를 설치하세요') : tr('연결 중'), 1540, 106, 17, warn, { align: 'right', literal: true }); }
        const saved = (v) => (st ? tr(v ? '저장됨' : '없음') : '–');
        // 0.12.2: saved before this app kept its counters: "save again" (the exit move is not checked until then)
        const exitText = st && st.exitSaved && !s.exitKnown ? tr('저장됨(다시 저장)') : saved(st && st.exitSaved);
        row(cv, 146, tr('하차 위치') + ' · M1 · M2', st ? [exitText, saved(st.mem[0]), saved(st.mem[1])].join(' · ') : '–', st && st.exitSaved && st.mem[0] && s.exitKnown ? good : st ? warn : dim);
        // ignition off: exit position; 0.16.0 door shut: the memory before the ignition (the app's own switches)
        const toggle = (label, y, on, fn, id) => {
            cv.text(tr(label), 990, y + 25, 20, dim, { literal: true });
            const bx = 1400, bw = 140, bh = 36;
            cv.card(bx, y, bw, bh, 12, [[0, on ? '#5e3039' : '#3d4146'], [1, on ? '#8f1f2b' : '#20262c']]);
            cv.strokeRoundRect(bx, y, bw, bh, 12, 1, on ? '#cf4c57' : '#8a8d91');
            cv.text(tr(on ? '켜짐' : '꺼짐'), bx + bw / 2, y + 25, 20, '#ffffff', { align: 'center', literal: true });
            cv.target(bx, y, bw, bh, fn, id, 12);
        };
        toggle('시동 끄면 하차 위치로', 160, !!s.offExit, () => { seats.toggleOffExit(); }, 'off-exit');
        toggle('문 닫히면 시동 전 이동', 202, !!s.early, () => { seats.toggleEarly(); }, 'early');
        cv.fillRect(990, 248, 550, 1, '#39434f');
        cv.text(tr('운전자별 시동 이동'), 990, 276, 20, '#f3f5f7', { literal: true });
        const list = (s.drivers || []).slice(0, 3);
        list.forEach((e, i) => row(cv, 304 + i * 23, (e.name || tr('이름 없는 프로필')) + (e.current ? ' · ' + tr('지금') : ''), tr(CHOICE_TEXT[e.choice]), e.choice === 'none' ? dim : '#f3f5f7'));
        row(cv, 304 + list.length * 23, tr('프로필 없음 · 게스트'), tr('안 함'), dim);
        cv.fillRect(990, 392, 550, 1, '#39434f');
        const off = tr(OFF_TEXT[s.off] || s.off) + (s.off !== 'idle' && s.offNote ? ' · ' + s.offNote : '');
        row(cv, 424, tr('마지막 시동 끔'), off, s.off === 'short' || s.off === 'cancelled' ? warn : s.off === 'idle' ? dim : good);
        const mv = tr(MOVE_TEXT[s.move] || s.move);
        const target = s.move === 'back' || s.moveSlot === null || s.moveSlot === undefined ? '' : 'M' + (s.moveSlot + 1) + ' ';
        const text = s.move === 'idle' ? mv : (s.moveWho ? s.moveWho + ' → ' : '') + target + mv + (s.moveNote ? ' · ' + s.moveNote : '');
        row(cv, 458, tr('마지막 시동'), text, s.move === 'short' || s.move === 'cancelled' ? warn : s.move === 'idle' || s.move === 'skipped' || s.move === 'moved' ? dim : good);
        return draw(cv, theme);
    }
    function draw(cv, theme) {
        G.frame(cv, theme, [tr('시트 Easy Access')], 0, []);
        rendering = Promise.resolve(ctx.ui.image('MAIN_GFX', cv)).then(() => { rendering = null; }, (e) => { rendering = null; throw e; });
        return rendering;
    }
    /** 0.16.0: the occupancy check - each value the helper subscribed: offered or not, its last bytes, how many came */
    function occPanel(cv, oc) {
        const dim = '#91a1b6', warn = '#ffad45', good = '#5ee08f';
        cv.text(tr('착좌 확인'), 990, 106, 22, '#f3f5f7', { literal: true });
        cv.text(tr('좌석 착좌·안전벨트 값 (읽기만)'), 1540, 106, 16, dim, { align: 'right', literal: true });
        if (oc.state === 'missing') {
            cv.text(tr('설치 안 됨 · Store에서 시트 도우미(seats-helper)를 설치하세요'), 990, 150, 18, warn, { literal: true });
            return;
        }
        const c = oc.check;
        if (!c) { cv.text(tr(oc.state === 'connected' ? '값 찾는 중' : '도우미 연결 중'), 990, 150, 18, dim, { literal: true }); return; }
        const head = (c.catalog ? tr('찾은 인터페이스') + ' ' + c.found + ' · ' : tr('카탈로그 없음') + ' · ') + tr('구독') + ' ' + c.specs +
            (c.child === 'error' ? ' · ' + tr('읽기 프로그램 오류') + (c.error ? ' ' + c.error : '') : '');
        cv.text(head, 990, 138, 16, c.child === 'error' ? warn : dim, { literal: true });
        const items = c.items.slice(0, 9);
        items.forEach((i, n) => {
            const y = 170 + n * 26, state = i.offered === true ? '제공' : i.offered === false ? '제공 안 됨' : '응답 없음';
            cv.text(i.name.length > 34 ? i.name.slice(0, 33) + '…' : i.name, 990, y, 16, '#dbe2e9', { literal: true });
            const val = i.hex !== null ? (i.hex.length > 18 ? i.hex.slice(0, 17) + '…' : i.hex || '-') + ' ×' + i.n : tr(state);
            cv.text(val, 1540, y, 16, i.hex !== null ? good : i.offered === true ? '#f3f5f7' : dim, { align: 'right', literal: true });
        });
        cv.text(tr('앉기 · 내리기 · 버튼만 눌러 켜기 · 시동 켜기를 10초씩 해 보세요'), 990, 420, 16, dim, { literal: true });
        cv.text(tr('바뀐 값은 seats.log에 남습니다 · 10분 뒤 저절로 꺼집니다'), 990, 446, 16, dim, { literal: true });
        if (oc.version) cv.text(tr('시트 도우미') + ' ' + oc.version, 1540, 470, 15, dim, { align: 'right', literal: true });
    }
    /** Get logs: the helper's page as a QR code, its address, the two files */
    let urlIndex = 0, clearArm = 0;   // 0.12.2: Delete logs asks for a second tap within 4 s
    function logsPanel(cv, lg) {
        const dim = '#91a1b6', warn = '#ffad45', urls = lg.page && lg.page.listening && Array.isArray(lg.page.urls) ? lg.page.urls : [];
        const qx = 1000, qy = 96, box = 250;
        if (lg.state === 'missing') {
            cv.text(tr('시트 도우미'), 990, 120, 22, '#f3f5f7', { literal: true });
            cv.text(tr('설치 안 됨 · Store에서 시트 도우미(seats-helper)를 설치하세요'), 990, 160, 18, warn, { literal: true });
            return;
        }
        let code = null; const k = urls.length ? urlIndex % urls.length : 0, url = urls.length ? urls[k].url : null;
        if (url) try { code = require('./kit/qr').encode(Buffer.from(url), { ecl: 'M' }); } catch (e) { code = null; }
        if (code) {
            const m = Math.floor(box / (code.size + 8)), side = m * (code.size + 8);
            cv.fillRect(qx, qy, side, side, '#ffffff');
            for (let y = 0; y < code.size; y++) for (let x = 0; x < code.size; x++) if (code.get(x, y)) cv.fillRect(qx + (x + 4) * m, qy + (y + 4) * m, m, m, '#000000');
            if (urls.length > 1) cv.target(qx, qy, side, side, () => { urlIndex++; render(true); }, 'logs-qr', 0);
        } else {
            cv.strokeRoundRect(qx, qy, box, box, 14, 1, '#39434f');
            const msg = lg.state !== 'connected' ? '도우미 연결 중' : lg.page && lg.page.listening ? 'Wi-Fi 주소 없음' : '페이지 여는 중';
            cv.text(tr(msg), qx + box / 2, qy + box / 2 + 6, 18, dim, { align: 'center', literal: true });
        }
        const tx = 1280;
        cv.text(tr('기록 받기'), tx, 120, 22, '#f3f5f7', { literal: true });
        if (url) {
            cv.text(url.replace(/^http:\/\//, '').replace(/\/$/, ''), tx, 160, 22, '#f3f5f7', { literal: true });
            cv.text((urls[k].iface === 'wlan_bridge' ? tr('차 핫스팟') : String(urls[k].iface || '')) + (urls.length > 1 ? ' · ' + (k + 1) + '/' + urls.length : ''), tx, 188, 17, dim, { literal: true });
        }
        const f = lg.files || {}, size = (n) => (typeof n === 'number' ? Math.max(1, Math.round(n / 1024)) + ' KB' : tr('없음'));
        [['시트 앱 기록', 'seats.log', 236], ['Comfort 기록', 'comfort.log', 296]].forEach((r) => {
            cv.text(tr(r[0]), tx, r[2], 18, '#dbe2e9', { literal: true });
            cv.text(size(f[r[1]]), 1540, r[2], 18, typeof f[r[1]] === 'number' ? '#5ee08f' : dim, { align: 'right', literal: true });
            cv.text(r[1], tx, r[2] + 24, 15, dim, { literal: true });
        });
        // 0.12.2 (the user): Delete logs - seats.log removed, Comfort's log given from now on; a second tap within 4 s
        {
            const armed = Date.now() - clearArm < 4000, bx = 1280, by = 334, bw = 260, bh = 38;
            cv.card(bx, by, bw, bh, 12, [[0, armed ? '#5e3039' : '#3d4146'], [1, armed ? '#8f1f2b' : '#20262c']]);
            cv.strokeRoundRect(bx, by, bw, bh, 12, 1, armed ? '#cf4c57' : '#8a8d91');
            cv.text(tr(armed ? '한 번 더 누르면 지움' : '기록 지우기'), bx + bw / 2, by + 26, 18, '#ffffff', { align: 'center', literal: true });
            cv.target(bx, by, bw, bh, () => {
                if (Date.now() - clearArm < 4000) { clearArm = 0; seats.clearLogs(); } else { clearArm = Date.now(); setTimeout(() => render(true), 4100); }
                render(true);
            }, 'logs-clear', 12);
        }
        cv.text(tr('휴대폰을 차 Wi-Fi에 연결하고 QR을 찍으세요'), 990, 402, 18, dim, { literal: true });
        cv.text(tr('15분 뒤 저절로 꺼집니다'), 990, 432, 17, dim, { literal: true });
        if (lg.version) cv.text(tr('시트 도우미') + ' ' + lg.version, 1540, 456, 15, dim, { align: 'right', literal: true });
    }
    const onChange = () => { render().catch((e) => ctx.log.error(e)); };
    seats.on('change', onChange);
    if (ctx.onLayout) ctx.onLayout(() => render(true));
    if (ctx.ui.onVisible) ctx.ui.onVisible((name, v) => {
        if (name !== 'MAIN') return;
        seats.setShown(v !== false && shown());
        if (shown()) { last = ''; render(); }
    });
    seats.setShown(shown());
    const loop = ctx.loop ? ctx.loop('MAIN', 2, () => render()) : null;
    function close() { closed = true; if (loop && loop.stop) loop.stop(); seats.removeListener('change', onChange); seats.setShown(false); }
    if (ctx.app && ctx.app.on) ctx.app.on('shutdown', close);
    return render(true).then(() => ({ seats, render, close }));
}
module.exports = { start, OLD_BUTTONS };
