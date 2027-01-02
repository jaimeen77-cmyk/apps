'use strict';
// (1.21, the user, from a mock-up: "all the car's features there, to switch on and off; those that show together chosen under
// their box; the settings all done in the phone app, the lane lines too") what each feature of the list holds, as rows for the
// page (app.js): {type: 'switch', name, note, on, set(on)} or {type: 'pick', name, of, many, list: [{id, name, hex, on, car}],
// set(id)}. of: opens under that item (a group's); car: not chosen here, only what the car has now.
const D = require('car/display-config'), { LIMITS } = require('car/phone-screens');
const COLOURS = { blue: '파랑', white: '흰색', green: '초록', orange: '주황', lime: '형광' };
const KINDS = [['speed', '과속'], ['school', '어린이 보호구역'], ['camera', '단속 카메라']];
const DANGER = [['hudCutin', '끼어들기'], ['hudVru', '보행자·자전거'], ['hudTpms', '타이어 공기압'], ['hudIce', '빙판 주의'], ['hudIceCold', '타이어 차가움'], ['hudWarm', '엔진 예열'], ['hudRest', '휴식 알림'], ['hudBattery', '배터리 낮음'], ['hudDpf', 'DPF 재생']];
// (1.32) the DPF only for a diesel car, which the car says (app.js)
const dangers = () => DANGER.filter(([k]) => k !== 'hudDpf' || D.isDiesel());
const Box = require('car/badge-box'), { when } = require('car/when'), OVER = '떠 있는 동안 겹치는 표시';
const UNIT = { psi: 'psi', bar: 'bar', kpa: 'kPa' }, SHOW = [['always', '계속'], ['10s', '10초만']], ROAD = '항상 위험 알림 자리, 겹치면 최대 2초 덮음', UNDER = [['on', '가려짐'], ['off', '안 가려짐']];
const LOOKS = { hudLaneLook: [['basic', '기본'], ['plus', '기본+'], ['8bit', '8비트']], hudHeadway: [['simple', '간단히'], ['detail', '자세히']], hudHeadwayDepart: [['off', '꺼짐'], ['faster', '1 m'], ['quick', '1.5 m'], ['relaxed', '3 m']], hudWeather: [['always', '항상'], ['change', '바뀔 때만']], hudMusic: [['on', '항상'], ['change', '새 노래만 3초']] };
/** The rows of a feature, or [] when there is nothing to set. */
function rows(E, f) {
    const cfg = E.config(), out = [];
    // a value the car keeps unless it is chosen here: this screen's, else the car's own, else not known
    const now = (k) => (!LIMITS.includes(k) ? { v: cfg[k] } : E.v[k] !== undefined ? { v: E.v[k] } : { v: E.car ? E.car[k] : undefined, car: true });
    const pick = (name, k, list, o) => { const n = now(k); out.push(Object.assign({ type: 'pick', name, list: list.map(([id, t, hex]) => ({ id, name: t, hex, on: !n.car && n.v === id, car: !!n.car && n.v === id })), set: (id) => E.put({ [k]: id }) }, o)); };
    const look = (name, k, o) => pick(name, k, LOOKS[k], o), flip = (name, k, note) => out.push({ type: 'switch', name, note, on: cfg[k] !== 'off', set: (on) => E.put({ [k]: on ? 'on' : 'off' }) });
    // (1.29, the user) the badges' border and background, for the danger alerts and the vehicle alerts each
    const box = (kind) => out.push({ type: 'switch', name: '테두리와 배경' + (kind === 'danger' ? ' (알림 전체)' : ''), note: '끄면 글자와 그림만 나옵니다', on: Box.has(cfg, kind), set: (on) => E.put({ [Box.KEYS[kind]]: on ? 'on' : 'off' }) });
    const colour = (name, k, all) => pick(name, k, Object.keys(all).filter((id) => COLOURS[id]).map((id) => [id, COLOURS[id], all[id]]));
    // one of the settings the feature itself is switched with: the first one on switches the feature on, with that one alone
    const part = (name, k, note) => out.push({ type: 'switch', name, note, on: f.on && cfg[k] !== 'off', set: (on) => E.putPart(f, { [k]: on ? 'on' : 'off' }) }), own = (name, k) => look(name, k, { set: (id) => E.putPart(f, { [k]: id }) });
    // (1.22, the user) each alert opens by itself: of: the item a row belongs to
    if (f.key === 'Danger') dangers().forEach(([k, name]) => {
        const all = E.members('Danger')[0], road = k === 'hudCutin' || k === 'hudVru', head = { type: 'switch', name, item: k, when: when(k, cfg), id: all.id, on: all.on && cfg[k] !== 'off', set: (on) => E.groupDo('Danger', () => E.putPart(all, { [k]: on ? 'on' : 'off' })) }, sub = { of: k };
        out.push(head);
        const said = (key, text) => { const v = now(key).v; return v === undefined ? '' : text(v); }, shows = (key, long) => (cfg[key] === '10s' ? '10초만' : long || '계속'), note = (...l) => { head.note = l.filter(Boolean).join(' · '); };
        if (road) head.note = ROAD;
        if (k === 'hudTpms') {
            const u = now('hudTpmsUnit').v || 'psi', low = now('hudTpmsLow').v; note(said('hudTpmsLow', (x) => x + ' ' + UNIT[u] + ' 미만'), shows('hudTpmsShow')); pick('이 값 미만일 때', 'hudTpmsLow', D.TPMS_LOWS[u].map((x) => [x, String(x)]), { of: k, set: (x) => E.put({ hudTpmsUnit: u, hudTpmsLow: x }) });
            pick('단위', 'hudTpmsUnit', D.TPMS_UNITS.map((x) => [x, UNIT[x]]), { of: k, set: (x) => E.put({ hudTpmsUnit: x, hudTpmsLow: D.tpmsLowIn(x, low === undefined ? E.config().hudTpmsLow : low, low === undefined ? 'psi' : u) }) }); pick('보이는 동안', 'hudTpmsShow', SHOW, sub);
        }
        if (k === 'hudIce') { note(said('hudIceTemp', (x) => x + '°C 이하'), shows('hudIceShow')); pick('바깥 온도가 이 값 이하일 때', 'hudIceTemp', D.ICE_TEMPS.map((x) => [x, x + '°C']), sub); }
        if (k === 'hudIceCold') { note(said('hudIceColdTemp', (x) => x + '°C 미만'), shows('hudIceShow')); pick('타이어 온도가 이 값 미만일 때', 'hudIceColdTemp', D.ICE_COLD_TEMPS.map((x) => [x, x + '°C']), sub); }
        // one setting for both, in either
        if (k === 'hudIce' || k === 'hudIceCold') pick('보이는 동안 (빙판·타이어 차가움 함께)', 'hudIceShow', SHOW, sub);
        const hours = (x) => (x % 1 ? Math.floor(x) + '시간 30분' : x + '시간');
        if (k === 'hudRest') { note(said('hudRestHours', (x) => hours(x) + ' 운전하면')); pick('이만큼 운전하면', 'hudRestHours', D.REST_HOURS.map((x) => [x, hours(x)]), sub); pick('다시 알림', 'hudRestRepeat', [['30m', '30분마다'], ['once', '한 번만']], sub); }
        if (k === 'hudBattery') { note(said('hudBatteryLow', (x) => x + ' % 미만')); pick('시동 때 충전량이 이 값 미만일 때', 'hudBatteryLow', D.BATTERY_LOWS.map((x) => [x, x + ' %']), sub); }
        if (k === 'hudDpf') { note(shows('hudDpfShow', '재생하는 동안')); pick('표시 시간', 'hudDpfShow', [['always', '재생하는 동안'], ['10s', '시작할 때 10초만']], sub); }
        if (k === 'hudWarm') {
            note(said('hudWarmOil', (x) => x + '°C까지'), shows('hudWarmShow', '데워질 때까지')); pick('오일 온도가 이만큼 오를 때까지', 'hudWarmOil', D.WARM_OILS.map((x) => [x, x + '°C']), sub); pick('차가울 때 레드존 시작', 'hudWarmRpm', D.WARM_RPMS.map((x) => [x, x ? x + ' rpm' : '평소대로']), sub);
            pick('보이는 동안', 'hudWarmShow', [['always', '데워질 때까지'], ['10s', '10초만']], sub); head.hint = '10초만 고르면 알림은 사라져도 레드존은 데워질 때까지 낮습니다.';
        }
    });
    if (f.key === 'LaneLines') {
        look('모양', 'hudLaneLook'); flip('옆 차선', 'hudLaneSides'); flip('깜빡이 화살표', 'hudLaneArrows', '기본+와 8비트에서 나옵니다'); flip('앞차 속도 차이', 'hudLaneClosing');
        pick('차선 넘어감 경보', 'hudLaneSensitivity', [['off', '꺼짐'], ['1', '1 cm'], ['5', '5 cm'], ['10', '10 cm']]);
        const on = D.laneModesOf(cfg.hudLaneModes).split(','); pick('표시할 주행 모드', 'hudLaneModes', [['sport', '스포츠'], ['comfort', '컴포트'], ['eco', '에코'], ['adaptive', '어댑티브']], { many: true, set: (m) => E.put({ hudLaneModes: D.laneModesOf((on.includes(m) ? on.filter((x) => x !== m) : on.concat(m)).join(',')) }) }); out[out.length - 1].list.forEach((x) => { x.on = on.includes(x.id); });
        pick('차선 색 (기본, 기본+)', 'hudLaneSurface', [['dark', '기본값'], ['green', '연두']]); pick('차 색 (기본, 기본+)', 'hudLaneCars', [['grey', '회색'], ['white', '흰색']]);
    }
    if (f.key === 'Headway') { own('모양', 'hudHeadway'); look('앞차 출발 알림', 'hudHeadwayDepart'); colour('평소 색', 'hudHeadwayColor', { blue: '#3d9bff', white: '#f4f7fb' }); out.push({ type: 'switch', name: '구버전 그림', on: cfg.hudHeadwayLook === 'old', set: (on) => E.put({ hudHeadwayLook: on ? 'old' : 'new' }) }); }
    if (f.key === 'Light') { flip('초록불 출발 알림', 'hudLightGo'); pick('테두리', 'hudLightStyle', [['black', '검정'], ['white', '흰색']]); }
    if (f.key === 'CarAlert') {
        pick('모양', 'hudCarAlertLook', [['new', '기본'], ['simple', '간소화']]);
        const kinds = (on) => KINDS.map((k) => k[0]).filter(on), text = (l) => (l.length === 3 ? 'all' : l.length ? l.join('+') : 'off');
        KINDS.forEach(([id, name]) => out.push({ type: 'switch', name, on: f.on && D.alertHas(cfg.hudCarAlerts, id), set: (on) => E.putPart(f, { hudCarAlerts: text(kinds((k) => (k === id ? on : f.on && D.alertHas(cfg.hudCarAlerts, k)))) }) })); pick(OVER, 'hudCarAlertClear', UNDER); box('car');
    }
    if (f.key === 'Weather') { own('나오는 때', 'hudWeather'); pick('모양', 'hudWeatherStyle', [['box', '네모 상자'], ['text', '글자만']], { set: (id) => E.put(Object.assign(id === 'box' && cfg.hudBadgeBox === 'off' ? Box.weather(cfg, 'on') : {}, { hudWeatherStyle: id })) }); if (cfg.hudBadgeBox === 'off') out[out.length - 1].list.forEach((x) => { x.on = x.id === 'text'; }); pick('기온 글자', 'hudWeatherTemp', [['same', '같은 크기'], ['big', '더 크게']]); }
    if (f.key === 'Turn') { pick('모양', 'hudTurnStyle', [['arrow', '화살표'], ['chevron3', '<<<  >>>'], ['chevron', '<  >']]); colour('색', 'hudTurnColor', D.TURN_COLORS); }
    if (f.key === 'Blind') { colour('색', 'hudTurnBlindColor', { blue: '#3d9bff', white: '#f4f7fb' }); out.push({ type: 'switch', name: '구버전 그림', on: cfg.hudTurnBlindLook === 'old', set: (on) => E.put({ hudTurnBlindLook: on ? 'old' : 'new' }) }); }
    E.sides(f).forEach((s) => out.push({ type: 'switch', name: /Left$/.test(s.key) ? '왼쪽' : '오른쪽', on: s.on, set: (on) => E.toggle(s.id, on) }));
    if (f.key === 'Direction') { pick('나오는 주행 모드', 'navDisplayMode', [['all', '모든 모드'], ['excludeSport', '스포츠 빼고']]); pick('화살표 모양', 'navArrowStyle', [['icon', '3D'], ['drawn', '기본'], ['glow', '글로우']]); colour('화살표 색', 'navColor', D.NAV_COLORS); flip('거리 칸', 'navSteps'); flip('가까우면 빨강', 'navNear');
        const ON = [['on', '켜짐'], ['off', '꺼짐']]; pick('다다음 안내', 'navThen', ON); pick('경로 재탐색 알림', 'navReroute', ON); }
    if (f.key === 'Text') colour('글자 색', 'navTextColor', D.NAV_COLORS);
    // (1.50) on the hour; the sound's number is chosen in the car, where it is heard
    if (f.key === 'Hour') {
        const h = E.hourNow(), lever = (name, k, note, on) => out.push({ type: 'switch', name, note, on, set: (x) => E.put({ [k]: x ? 'on' : 'off' }) });
        lever('소리 알람', 'soundHour', '정각에 차에서 한 번 울립니다. 시계가 없어도 울립니다', h.sound); lever('시계 알림', 'hourClock', '떠 있는 시계가 정각부터 1분 동안 초록색으로 바뀝니다', h.clock);
    }
    if (f.key === 'Music') own('나오는 때', 'hudMusic');
    if (f.key === 'Pdc') { flip('가까운 칸 빛', 'hudPdcGlow'); pick(OVER, 'hudPdcClear', UNDER); }
    if (f.key === 'ZoomMap') { pick('크기', 'hudZoomMapSize', [['mini', '작게'], ['small', '보통'], ['big', '크게']]); pick('나오는 때', 'hudZoomMapAt', [[300, '300 m 전부터'], [500, '500 m 전부터'], [1000, '1000 m 전부터']]); flip('가까워지면 더 확대', 'hudZoomMapNear', '100 m까지 조금씩 20 % 더 크게'); }
    if (f.key === 'Door') pick(OVER, 'hudDoorClear', UNDER);
    if (f.key === 'Danger') { pick(OVER + ' (알림 전체)', 'hudDangerHides', UNDER); box('danger'); }
    return out;
}
/** One line under a feature's name: what is chosen in it. */
function summary(E, f) {
    const cfg = E.config(), said = (k) => ((LOOKS[k] || []).find((x) => x[0] === cfg[k]) || ['', ''])[1], list = (a) => a.filter(Boolean).join(' · ');
    if (f.key === 'Danger') {
        const l = E.members('Danger'), on = l.filter((x) => x.on), n = E.groupKept('Danger'); if (!on.length) return '모두 꺼짐' + (n ? ` · 다시 켜면 골라 둔 ${n}개만 켜져요` : '');
        return dangers().filter(([k]) => cfg[k] !== 'off').length + '개 켜짐';
    }
    if (!f.on) return '꺼짐';
    if (f.key === 'LaneLines') return list([said('hudLaneLook'), cfg.hudLaneSides === 'on' && '옆 차선']);
    if (f.key === 'Headway') return list([said('hudHeadway'), cfg.hudHeadwayDepart === 'off' ? '출발 알림 꺼짐' : '출발 알림 ' + said('hudHeadwayDepart')]);
    if (f.key === 'Light') return cfg.hudLightGo === 'off' ? '출발 알림 꺼짐' : '초록불 출발 알림';
    if (f.key === 'CarAlert') return list(KINDS.map(([k, name]) => D.alertHas(cfg.hudCarAlerts, k) && name));
    if (f.key === 'Weather') return said('hudWeather'); if (f.key === 'Music') return said('hudMusic');
    if (f.key === 'Hour') { const h = E.hourNow(); return list([h.sound && '소리', h.clock && '시계 색']); }
    if (f.key === 'ZoomMap') return list([{ mini: '작게', big: '크게' }[cfg.hudZoomMapSize] || '보통', cfg.hudZoomMapAt + ' m 전부터']);
    const s = E.sides(f); if (s.length) return s.every((x) => x.on) ? '좌우 모두' : s.some((x) => x.on && /Left$/.test(x.key)) ? '왼쪽만' : '오른쪽만';
    return '켜짐';
}
/** Whether a limit in these rows is left to the car. */
const leaves = (E, f) => { const has = { Hour: ['hourClock', 'soundHour'], LaneLines: ['hudLaneSensitivity'], Direction: ['navThen', 'navReroute'], Danger: [E.v.hudTpms !== 'off' && 'hudTpmsLow', E.v.hudIce !== 'off' && 'hudIceTemp', E.v.hudIceCold !== 'off' && 'hudIceColdTemp', E.v.hudRest !== 'off' && 'hudRestHours', E.v.hudRest !== 'off' && 'hudRestRepeat', E.v.hudBattery !== 'off' && 'hudBatteryLow', E.v.hudWarm !== 'off' && 'hudWarmOil', E.v.hudWarm !== 'off' && 'hudWarmRpm'] }[f.key] || []; return (f.key !== 'Danger' || E.groupOn('Danger')) && has.some((k) => k && E.v[k] === undefined); };
module.exports = { when: (E, f) => when(f.key, E.config()), rows, summary, leaves };
