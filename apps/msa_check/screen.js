'use strict';
// One screen, everything in one photo: does the car say MSA is available, the four values, the order they changed in.
const { Values } = require('./values');
const W = 1600, H = 520;
const GOOD = '#5ee08f', WARN = '#ffad45', DIM = '#91a1b6', TEXT = '#f3f5f7', BODY = '#dbe2e9', LINE = '#39434f';
const VERDICTS = {
    yes: { color: GOOD, title: '지원함', lines: ['차가 MSA 사용 가능으로 알려 줍니다.', '끄기 명령을 시험해 볼 만합니다.'] },
    no: { color: WARN, title: '지원 안 함', lines: ['차가 MSA 사용 불가로 알려 줍니다.', '이 방법으로는 끄기 어렵습니다.'] },
    waiting: { color: DIM, title: '읽는 중', lines: ['차의 값을 기다리고 있습니다.', '10초쯤 걸립니다.'] },
    unknown: { color: WARN, title: '값이 안 옴', lines: ['이 차가 MSA 지원 여부를 알려 주지 않습니다.'] },
};
const STEPS = ['1. 정차하고 시동을 켠 채 P에 둡니다.', '2. MSA 버튼을 10초 간격으로 세 번 누릅니다.', '3. 이 화면을 사진으로 찍어 보내 주세요.'];

function paint(cv, s, clear) {
    const say = (text, x, y, size, color, align) => cv.text(text, x, y, size, color, { align: align || 'left', literal: true });
    cv.clear('#11161c');
    cv.fillRect(38, 62, 4, 30, '#e6404a');
    say('MSA 값 확인', 58, 88, 28, TEXT);
    say('읽기만 합니다 · 차에 명령을 보내지 않습니다', 1562, 86, 20, DIM, 'right');
    // does the car offer it
    const v = VERDICTS[s.verdict];
    cv.strokeRoundRect(38, 112, 540, 164, 14, 1, v.color);
    say(v.title, 64, 172, 40, v.color);
    const lines = s.verdict === 'unknown' ? v.lines.concat(s.button ? '버튼 상태는 읽고 있습니다.' : '버튼 상태도 오지 않습니다.') : v.lines;
    lines.forEach((l, i) => say(l, 64, 216 + i * 32, 20, BODY));
    STEPS.forEach((l, i) => say(l, 38, 320 + i * 34, 20, BODY));
    cv.card(38, 422, 260, 58, 14, [[0, '#3d4146'], [0.5, '#20262c'], [1, '#10151a']]);
    cv.strokeRoundRect(38, 422, 260, 58, 14, 1, '#8a8d91');
    say('기록 지우기', 168, 459, 22, '#ffffff', 'center');
    if (cv.target) cv.target(38, 422, 260, 58, clear, 'clear', 14);
    // the values
    cv.strokeRoundRect(602, 112, 500, 368, 14, 1, LINE);
    say('지금 값', 626, 146, 20, TEXT);
    s.rows.forEach((r, i) => {
        const y = 162 + i * 79;
        cv.fillRect(626, y, 452, 1, LINE);
        say(r.label, 626, y + 36, 21, TEXT);
        say(r.source, 626, y + 60, 16, DIM);
        say(r.text, 1078, y + 48, 24, r.state === 'waiting' ? DIM : r.state === 'none' || r.value === 3 ? WARN : TEXT, 'right');
    });
    // the changes, oldest first
    cv.strokeRoundRect(1126, 112, 436, 368, 14, 1, LINE);
    say('바뀐 순서', 1150, 146, 20, TEXT);
    if (!s.changes.length) { cv.fillRect(1150, 162, 388, 1, LINE); say('아직 바뀐 값이 없습니다', 1150, 191, 19, DIM); }
    s.changes.forEach((c, i) => {
        const y = 162 + i * 44;
        cv.fillRect(1150, y, 388, 1, LINE);
        say(c.time, 1150, y + 29, 19, DIM);
        say(c.text, 1246, y + 29, 19, TEXT);
    });
    return cv;
}

function start(ctx, options) {
    const values = new Values(options);
    let last = '', drawing = null, again = false, forced = false, closed = false;
    const shown = () => !ctx.ui.isVisible || !!ctx.ui.isVisible('MAIN');
    function render(force) {
        if (closed || !shown()) return Promise.resolve();
        if (drawing) { again = true; forced = forced || !!force; return drawing; }
        const status = values.status(), signature = JSON.stringify(status);
        if (!force && signature === last) return Promise.resolve();
        last = signature;
        const done = () => { drawing = null; if (!again) return null; const f = forced; again = forced = false; return render(f); };
        drawing = Promise.resolve(ctx.ui.image('MAIN_GFX', paint(ctx.canvas(W, H), status, () => values.clear())))
            .then(done, (e) => { drawing = null; last = ''; throw e; });
        return drawing;
    }
    const redraw = (force) => render(force).catch((e) => ctx.log.error('screen', e));
    values.on('change', () => redraw());
    ctx.ui.onClick('BTN_CLEAR', () => values.clear());
    if (ctx.hideButton) ctx.hideButton('BTN_CLEAR');    // where the kit runs the screen, the button is on the page
    if (ctx.onLayout) ctx.onLayout(() => redraw(true));
    if (ctx.ui.onVisible) ctx.ui.onVisible((name, v) => { if (name === 'MAIN' && v !== false) redraw(true); });
    // twice a second: "waiting" ends without a change of the car's
    const loop = ctx.loop('MAIN', 2, () => render());
    const close = () => { closed = true; if (loop && loop.stop) loop.stop(); values.close(); };
    if (ctx.app && ctx.app.on) ctx.app.on('shutdown', close);
    const watching = values.start(ctx.signals, ctx.log);
    return render(true).then(() => ({ values, render, close, watching }));
}
module.exports = { start, paint, VERDICTS };
