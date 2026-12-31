'use strict';
// Seats 0.11.0: one plain screen. Saves (exit position, M1, M2: Comfort's own memories, not the car's buttons); the
// driver (BMW profile) and their choice for ignition on (M1 / M2 / none); ignition off: exit position on / off (0.11.0);
// what Comfort reports and how the last ignition off and on went. 0.12.0: Get logs (the Seats helper's page, a QR code in
// the right panel while it is on). 0.16.0: the switch "door shut: before the ignition" (off by default) and the
// Occupancy check (seats-helper 0.6.0: the car's seat occupancy and belt values in the right panel). 0.18.0 (the user):
// Get logs and the Occupancy check gone; one switch on the right, App on / off. No pictures; drawn only while shown and only when what it shows changed.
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
    '켜짐': 'On', '꺼짐': 'Off', '저장됨': 'saved', '저장됨(다시 저장)': 'saved (save again)', '없음': 'none', '연결됨': 'connected', '연결 중': 'connecting',
    '설치 안 됨 · Store에서 Comfort(IterioDev)를 설치하세요': 'not installed · install Comfort (IterioDev) from the Store',
    '하차 위치': 'Exit position', '마지막 시동 끔': 'Last ignition off',
    '시동 꺼짐 · 이동 준비': 'ignition off · about to move', '하차 위치 도착': 'at the exit position', 'Comfort가 움직이지 않음': 'Comfort did not move', '운전자별 시동 이동': 'Ignition move per driver',
    '프로필 없음 · 게스트': 'no profile, guest', '마지막 시동': 'Last ignition', '대기': 'idle', '시동 감지 · 8초 뒤 이동': 'ignition on · moving in 8 s',
    '이동 중': 'moving', '도착': 'arrived', '이미 그 자리': 'already there', '덜 감': 'short', '취소': 'cancelled', '시트가 옮겨져 있어 그대로 둠': 'seat moved meanwhile, left there', '이 운전자는 안 함': 'none for this driver',
    '1. 순정 스위치로 맞춘 뒤 [하차 위치 저장] / [M1 저장] / [M2 저장]을 누릅니다.': '1. Set the seat with its switches, then press [Save exit position] / [Save M1] / [Save M2].',
    '2. 운전자마다 시동을 켜면 M1으로 / M2로 / 안 함을 고릅니다. BMW 프로필로 구분합니다.': '2. Each driver picks: ignition on to M1 / to M2 / none. Drivers are told apart by BMW profile.',
    '3. 시동을 끄면 하차 위치로, 다시 타고 문을 닫거나 시동을 켜면 고른 자리로 갑니다.': '3. Ignition off: the exit position; back in with the door shut, or ignition on: the chosen memory.',
    '움직이는 때': 'Moves by', '문 · 시동': 'Doors, ignition', 'P에서 벨트': 'Belt, in P', '이 운전자가 벨트를 채우면': 'This driver, belt on',
    '2. 운전자마다 벨트를 채우면 M1으로 / M2로 / 안 함을 고릅니다. BMW 프로필로 구분합니다.': '2. Each driver picks: belt on to M1 / to M2 / none. Drivers are told apart by BMW profile.',
    '3. P에서 벨트를 채우면 고른 자리로, 풀면 하차 위치로 갑니다. 문과 시동으로는 안 움직입니다.': '3. In P, belt on: the chosen memory; belt off: the exit position. Not by the doors or the ignition.',
    '지금 벨트': 'Belt now', '채움': 'on', '풀림': 'off', '기어': 'gear', '이 차에서 벨트 값이 안 옴 · 문 · 시동을 고르세요': 'this car gives no belt value · choose Doors, ignition', '마지막 벨트 풂': 'Last belt off', '마지막 벨트 채움': 'Last belt on', '이동 준비': 'about to move', '저장한 자리에 못 미침': 'short of the saved place', '운전자별 이동': 'Move per driver',
    '벨트 값 확인': 'Belt check', '벨트 값 확인 끄기': 'Belt check off', '벨트를 채우고 풀면 아래에 바뀐 값이 나옵니다. 그 화면을 찍어 보내 주세요.': 'Fasten and unfasten the belt: what changes is listed below. Send a photo of it.', '아직 바뀐 값 없음': 'nothing changed yet', '받음': 'received', '기다리는 중': 'waiting', '안 옴': 'not given', '앱 작동': 'App', '차 전원 값': 'Car power value', '켜짐 · 한 번 주행하면 작동 시작': 'On · works after one drive', '이전': 'before', '읽는 중': 'reading', '이 차에서 안 옴': 'not given by this car', '읽지 못함': 'could not be read', '지금 시동': 'Ignition now', '마지막 꺼짐': 'last off', '꺼지는 것을 본 적 없음': 'never seen going off', '방금': 'just now', '분 전': ' min ago', '시간 전': ' h ago', '일 전': ' days ago', '문 닫힘 · 시동 전 이동': 'door shut · early move', '하차 위치로 되돌림': 'back to the exit position',
    'M1·M2는 Comfort에 저장되며 차의 메모리 버튼과 다릅니다. 시트 이동은 IterioDev의 Comfort가 합니다.': 'M1 and M2 are kept by Comfort, not on the car\'s memory buttons. The seat is moved by Comfort, made by IterioDev.',
};
const MOVE_TEXT = { idle: '대기', waiting: '시동 감지 · 8초 뒤 이동', sent: '이동 중', arrived: '도착', already: '이미 그 자리', short: '덜 감', cancelled: '취소', skipped: '이 운전자는 안 함', moved: '시트가 옮겨져 있어 그대로 둠', door: '문 닫힘 · 시동 전 이동', back: '하차 위치로 되돌림', belt: '이동 준비' };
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

    function button(cv, label, x, y, w, h, on, fn, id, dim, size) {
        cv.card(x, y, w, h, 14, [[0, on ? '#5e3039' : '#3d4146'], [0.5, on ? '#8f1f2b' : '#20262c'], [1, '#10151a']]);
        cv.strokeRoundRect(x, y, w, h, 14, 1, on ? '#cf4c57' : dim ? '#4a4e53' : '#8a8d91');
        cv.text(label, x + w / 2, y + h / 2 + (size || 24) * 0.375, size || 24, dim ? '#6f767e' : '#ffffff', { align: 'center', literal: true });
        if (!dim) cv.target(x, y, w, h, fn, id, 14);
    }
    function row(cv, y, label, value, color) {
        cv.text(label, 990, y, 20, '#91a1b6', { literal: true });
        cv.text(value, 1540, y, 20, color || '#f3f5f7', { align: 'right', literal: true });
    }
    /** 0.20.1: what came from each place (A-D belts, P Q gear), then the changes in order, the newest at the bottom right */
    function belt(cv, b) {
        const lit = { literal: true }, dim = '#91a1b6', cut = (t, w, size) => { while (t.length > 1 && cv.textWidth(t, size, lit) > w) t = t.slice(0, -1); return t; };
        cv.text(tr('벨트를 채우고 풀면 아래에 바뀐 값이 나옵니다. 그 화면을 찍어 보내 주세요.'), 58, 366, 16, '#dbe2e9', lit);
        b.sources.forEach((d, i) => cv.text(d.id + ' ' + tr({ ok: '받음', waiting: '기다리는 중', none: '안 옴', failed: '안 옴' }[d.state]), 58 + i * 146, 387, 16, d.state === 'ok' ? '#5ee08f' : d.state === 'waiting' ? dim : '#ffad45', lit));
        if (!b.changes.length) return cv.text(tr('아직 바뀐 값 없음'), 58, 410, 17, dim, lit);
        b.changes.slice(-10).forEach((c, i) => {
            const x = 58 + Math.floor(i / 5) * 440, y = 408 + (i % 5) * 20, d = new Date(c.t), two = (n) => String(n).padStart(2, '0');
            const end = ' ' + c.from + ' > ' + c.to, head = two(d.getHours()) + ':' + two(d.getMinutes()) + ':' + two(d.getSeconds()) + ' ' + c.id + ' ';
            // the end of a long name tells more than its start
            let k = c.k; while (k.length > 1 && cv.textWidth(head + k + end, 15, lit) > 425) k = k.slice(1);
            cv.text(cut(head + k + end, 425, 15), x, y, 15, '#f3f5f7', lit);
        });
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
        // the saves
        button(cv, tr('하차 위치 저장'), 58, 106, 280, 64, false, () => { seats.saveExit(); }, 'save-exit');
        button(cv, tr('M1 저장'), 354, 106, 280, 64, false, () => { seats.saveMemory(0); }, 'save-m1');
        button(cv, tr('M2 저장'), 650, 106, 280, 64, false, () => { seats.saveMemory(1); }, 'save-m2');
        // the driver and their choice
        const d = s.driver;
        cv.text(tr('운전자'), 58, 214, 20, '#91a1b6', { literal: true });
        const who = d ? (d.name || tr('이름 없는 프로필')) : tr('알 수 없음 (BMW 프로필 없음 · 게스트)');
        cv.text(who, 140, 214, 22, d ? '#f3f5f7' : '#ffad45', { literal: true });
        const byBelt = s.mode === 'belt';
        cv.text(tr(byBelt ? '이 운전자가 벨트를 채우면' : '이 운전자가 시동을 켜면'), 58, 262, 20, '#91a1b6', { literal: true });
        [['m1', 'M1으로', 300, 200], ['m2', 'M2로', 516, 200], ['none', '안 함', 732, 198]].forEach((b) =>
            button(cv, tr(b[1]), b[2], 232, b[3], 60, !!d && d.choice === b[0], () => { seats.choose(b[0]); }, 'choice-' + b[0], !d));
        // 0.21.0: what starts the moves
        cv.text(tr('움직이는 때'), 58, 334, 20, '#91a1b6', { literal: true });
        button(cv, tr('문 · 시동'), 300, 304, 308, 44, !byBelt, () => { seats.setMode('door'); }, 'mode-door', false, 22);
        button(cv, tr('P에서 벨트'), 622, 304, 308, 44, byBelt, () => { seats.setMode('belt'); }, 'mode-belt', false, 22);
        if (s.message) {
            let size = 20; while (size > 12 && cv.textWidth(s.message, size, { literal: true }) > 415) size--;
            cv.text(s.message, 300, 86, size, /안 됨|못함|알 수 없/.test(s.message) ? '#ffad45' : '#5ee08f', { literal: true });
        }
        // 0.20.1: the seat belt value check in place of the help, while it is on
        button(cv, tr(s.belt ? '벨트 값 확인 끄기' : '벨트 값 확인'), 730, 60, 200, 38, !!s.belt, () => { seats.belt.toggle(); }, 'belt', false, 18);
        if (s.belt) belt(cv, s.belt); else {
            ['1. 순정 스위치로 맞춘 뒤 [하차 위치 저장] / [M1 저장] / [M2 저장]을 누릅니다.',
                byBelt ? '2. 운전자마다 벨트를 채우면 M1으로 / M2로 / 안 함을 고릅니다. BMW 프로필로 구분합니다.' : '2. 운전자마다 시동을 켜면 M1으로 / M2로 / 안 함을 고릅니다. BMW 프로필로 구분합니다.',
                byBelt ? '3. P에서 벨트를 채우면 고른 자리로, 풀면 하차 위치로 갑니다. 문과 시동으로는 안 움직입니다.' : '3. 시동을 끄면 하차 위치로, 다시 타고 문을 닫거나 시동을 켜면 고른 자리로 갑니다.']
                .forEach((l, i) => cv.text(tr(l), 58, 380 + i * 30, 18, '#dbe2e9', { literal: true }));
            const b = s.beltNow;
            if (byBelt && b) cv.text(b.none ? tr('이 차에서 벨트 값이 안 옴 · 문 · 시동을 고르세요') : tr('지금 벨트') + ': ' + (b.belt === null ? '–' : tr(b.belt ? '채움' : '풀림')) + ' · ' + tr('기어') + ' ' + (b.gear || '–'), 58, 482, 18, b.none ? '#ffad45' : '#5ee08f', { literal: true });
            else cv.text(tr('M1·M2는 Comfort에 저장되며 차의 메모리 버튼과 다릅니다. 시트 이동은 IterioDev의 Comfort가 합니다.'), 58, 482, 16, '#91a1b6', { literal: true });
        }
        // the right side: what Comfort reports, the drivers, the last ignition move (Get logs on: its QR code)
        cv.strokeRoundRect(970, 70, 590, 410, 14, 1, '#39434f');
        const good = '#5ee08f', warn = '#ffad45', dim = '#91a1b6';
        if (s.comfort === 'connected') row(cv, 102, 'Comfort', tr('연결됨'), good);
        else { cv.text('Comfort', 990, 102, 20, dim, { literal: true }); cv.text(s.comfort === 'missing' ? tr('설치 안 됨 · Store에서 Comfort(IterioDev)를 설치하세요') : tr('연결 중'), 1540, 102, 17, warn, { align: 'right', literal: true }); }
        const saved = (v) => (st ? tr(v ? '저장됨' : '없음') : '–');
        // 0.12.2: saved before this app kept its counters: "save again" (the exit move is not checked until then)
        const exitText = st && st.exitSaved && !s.exitKnown ? tr('저장됨(다시 저장)') : saved(st && st.exitSaved);
        row(cv, 134, tr('하차 위치') + ' · M1 · M2', st ? [exitText, saved(st.mem[0]), saved(st.mem[1])].join(' · ') : '–', st && st.exitSaved && st.mem[0] && s.exitKnown ? good : st ? warn : dim);
        // the app's own switch
        const toggle = (label, y, on, fn, id) => {
            cv.text(tr(label), 990, y + 25, 20, dim, { literal: true });
            const bx = 1400, bw = 140, bh = 36;
            cv.card(bx, y, bw, bh, 12, [[0, on ? '#5e3039' : '#3d4146'], [1, on ? '#8f1f2b' : '#20262c']]);
            cv.strokeRoundRect(bx, y, bw, bh, 12, 1, on ? '#cf4c57' : '#8a8d91');
            cv.text(tr(on ? '켜짐' : '꺼짐'), bx + bw / 2, y + 25, 20, '#ffffff', { align: 'center', literal: true });
            cv.target(bx, y, bw, bh, fn, id, 12);
        };
        // 0.18.0: one switch - the app on / off (off: nothing moves)
        toggle('앱 작동', 149, !!s.appOn, () => { seats.toggleApp(); }, 'app');
        // 0.19.2: what Comfort says of the ignition now, and when it was last seen going off (never: nothing can move)
        const n = s.offSeen, ago = n === null ? '' : n < 1 ? tr('방금') : n < 60 ? n + tr('분 전') : n < 2880 ? Math.floor(n / 60) + tr('시간 전') : Math.floor(n / 1440) + tr('일 전');
        row(cv, 214, tr('지금 시동'), s.unproved ? tr('켜짐 · 한 번 주행하면 작동 시작') : st && st.carOn !== null ? tr(st.carOn ? '켜짐' : '꺼짐') + ' · ' + (n === null ? tr('꺼지는 것을 본 적 없음') : tr('마지막 꺼짐') + ' ' + ago) : '–', !st || st.carOn === null ? dim : n === null ? warn : '#f3f5f7');
        // 0.19.3 (value check): the head unit's own power state now and its values before (kept over a restart)
        // 0.20.0: names are long (ENTERTAINMENT_MODE_USER_ON): smaller, and only as many values as fit beside the label
        const room = 1540 - 990 - cv.textWidth(tr('차 전원 값'), 20, { literal: true }) - 24;
        let value = s.power === 'ok' ? s.powers[0] : tr({ waiting: '읽는 중', none: '이 차에서 안 옴' }[s.power] || '읽지 못함'), size = 20;
        if (s.power === 'ok') {
            const names = s.powers.some((v) => v.length > 8); if (names) size = 16;
            for (let k = 2; k <= s.powers.length; k++) {
                const t = s.powers[0] + ' · ' + tr('이전') + ' ' + s.powers.slice(1, k).join(', ');
                if (cv.textWidth(t, size, { literal: true }) > room) break;
                value = t;
            }
        }
        cv.text(tr('차 전원 값'), 990, 243, 20, dim, { literal: true });
        cv.text(value, 1540, 243, size, s.power === 'ok' ? '#f3f5f7' : s.power === 'waiting' ? dim : warn, { align: 'right', literal: true });
        cv.fillRect(990, 256, 550, 1, '#39434f');
        cv.text(tr(byBelt ? '운전자별 이동' : '운전자별 시동 이동'), 990, 282, 20, '#f3f5f7', { literal: true });
        const list = (s.drivers || []).slice(0, 3);
        list.forEach((e, i) => row(cv, 308 + i * 23, (e.name || tr('이름 없는 프로필')) + (e.current ? ' · ' + tr('지금') : ''), tr(CHOICE_TEXT[e.choice]), e.choice === 'none' ? dim : '#f3f5f7'));
        row(cv, 308 + list.length * 23, tr('프로필 없음 · 게스트'), tr('안 함'), dim);
        cv.fillRect(990, 392, 550, 1, '#39434f');
        // 0.21.0: moved, but not all the way (axes and counts): said so, not "Comfort did not move"
        const partly = s.off === 'short' && /^[A-Z]{3} /.test(s.offNote);
        const off = tr(partly ? '저장한 자리에 못 미침' : byBelt && s.off === 'waiting' ? '이동 준비' : OFF_TEXT[s.off] || s.off) + (s.off !== 'idle' && s.offNote ? ' · ' + s.offNote : '');
        row(cv, 424, tr(byBelt ? '마지막 벨트 풂' : '마지막 시동 끔'), off, s.off === 'short' || s.off === 'cancelled' ? warn : s.off === 'idle' ? dim : good);
        const mv = tr(MOVE_TEXT[s.move] || s.move);
        const target = s.move === 'back' || s.moveSlot === null || s.moveSlot === undefined ? '' : 'M' + (s.moveSlot + 1) + ' ';
        const text = s.move === 'idle' ? mv : (s.moveWho ? s.moveWho + ' → ' : '') + target + mv + (s.moveNote ? ' · ' + s.moveNote : '');
        row(cv, 458, tr(byBelt ? '마지막 벨트 채움' : '마지막 시동'), text, s.move === 'short' || s.move === 'cancelled' ? warn : s.move === 'idle' || s.move === 'skipped' || s.move === 'moved' ? dim : good);
        return draw(cv, theme);
    }
    function draw(cv, theme) {
        G.frame(cv, theme, [tr('시트 Easy Access')], 0, []);
        rendering = Promise.resolve(ctx.ui.image('MAIN_GFX', cv)).then(() => { rendering = null; }, (e) => { rendering = null; throw e; });
        return rendering;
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
