'use strict';
// (1.21, the user, from a mock-up: "all the car's features there, to switch on and off; those that show together chosen under
// their box; the settings all done in the phone app, the lane lines too") what each feature of the list holds, as rows for the
// page (app.js): {type: 'switch', name, note, on, set(on)} or {type: 'pick', name, sub, many, list: [{id, name, hex, on, car}],
// set(id)}. sub: belongs to the switch above it; car: not chosen here, only what the car has now.
const D = require('car/display-config'), { LIMITS } = require('car/phone-screens');
const COLOURS = { blue: '파랑', white: '흰색', green: '초록', orange: '주황', lime: '형광' };
const KINDS = [['speed', '과속'], ['school', '어린이 보호구역'], ['camera', '단속 카메라']], LINKS = [['linkTel', '전화'], ['linkKakao', '카카오톡'], ['linkSms', '문자']];
const DANGER = [['hudCutin', '끼어들기'], ['hudVru', '보행자·자전거'], ['hudTpms', '타이어 공기압'], ['hudIce', '빙판 주의'], ['hudIceCold', '타이어 차가움'], ['hudRest', '휴식 알림'], ['hudBattery', '배터리 낮음']];
const UNIT = { psi: 'psi', bar: 'bar', kpa: 'kPa' }, SHOW = [['always', '계속'], ['10s', '10초만']], ROAD = '차선 표시를 끄면 알림창, 켜면 차선 그림. 최대 2초 보입니다', TEN = '10초 동안 보입니다';
const LOOKS = { hudLaneLook: [['basic', '기본'], ['plus', '기본+'], ['8bit', '8비트']], hudHeadway: [['simple', '간단히'], ['detail', '자세히']], hudHeadwayDepart: [['off', '꺼짐'], ['faster', '1 m'], ['quick', '1.5 m'], ['relaxed', '3 m']], hudWeather: [['always', '항상'], ['change', '바뀔 때만']], hudMusic: [['on', '항상'], ['change', '새 노래만 3초']] };
/** The rows of a feature, or [] when there is nothing to set. */
function rows(E, f) {
    const cfg = E.config(), out = [];
    // a value the car keeps unless it is chosen here: this screen's, else the car's own, else not known
    const now = (k) => (!LIMITS.includes(k) ? { v: cfg[k] } : E.v[k] !== undefined ? { v: E.v[k] } : { v: E.car ? E.car[k] : undefined, car: true });
    const pick = (name, k, list, o) => { const n = now(k); out.push(Object.assign({ type: 'pick', name, list: list.map(([id, t, hex]) => ({ id, name: t, hex, on: !n.car && n.v === id, car: !!n.car && n.v === id })), set: (id) => E.put({ [k]: id }) }, o)); };
    const look = (name, k, o) => pick(name, k, LOOKS[k], o), flip = (name, k, note) => out.push({ type: 'switch', name, note, on: cfg[k] !== 'off', set: (on) => E.put({ [k]: on ? 'on' : 'off' }) });
    const colour = (name, k, all) => pick(name, k, Object.keys(all).filter((id) => COLOURS[id]).map((id) => [id, COLOURS[id], all[id]]));
    // one of the settings the feature itself is switched with: the first one on switches the feature on, with that one alone
    const part = (name, k, note) => out.push({ type: 'switch', name, note, on: f.on && cfg[k] !== 'off', set: (on) => E.putPart(f, { [k]: on ? 'on' : 'off' }) }), own = (name, k) => look(name, k, { set: (id) => E.putPart(f, { [k]: id }) });
    if (f.key === 'Danger') DANGER.forEach(([k, name]) => {
        part(name, k, k === 'hudCutin' || k === 'hudVru' ? ROAD : k === 'hudRest' || k === 'hudBattery' ? TEN : undefined); if (!out[out.length - 1].on) return; const sub = { sub: true };
        if (k === 'hudTpms') {
            const u = now('hudTpmsUnit').v || 'psi', low = now('hudTpmsLow').v; pick('이 값 미만일 때', 'hudTpmsLow', D.TPMS_LOWS[u].map((x) => [x, String(x)]), { sub: true, set: (x) => E.put({ hudTpmsUnit: u, hudTpmsLow: x }) });
            pick('단위', 'hudTpmsUnit', D.TPMS_UNITS.map((x) => [x, UNIT[x]]), { sub: true, set: (x) => E.put({ hudTpmsUnit: x, hudTpmsLow: D.tpmsLowIn(x, low === undefined ? E.config().hudTpmsLow : low, low === undefined ? 'psi' : u) }) }); pick('보이는 동안', 'hudTpmsShow', SHOW, sub);
        }
        if (k === 'hudIce') pick('바깥 온도가 이 값 이하일 때', 'hudIceTemp', D.ICE_TEMPS.map((x) => [x, x + '°C']), sub);
        if (k === 'hudIceCold') pick('타이어 온도가 이 값 미만일 때', 'hudIceColdTemp', D.ICE_COLD_TEMPS.map((x) => [x, x + '°C']), sub);
        // one setting for both: under the last of the two that is on
        if (k === 'hudIceCold' || k === 'hudIce' && cfg.hudIceCold === 'off') pick(cfg.hudIce !== 'off' && k === 'hudIceCold' ? '빙판·타이어 차가움이 보이는 동안' : '보이는 동안', 'hudIceShow', SHOW, sub);
        if (k === 'hudRest') { pick('이만큼 운전하면', 'hudRestHours', D.REST_HOURS.map((x) => [x, x % 1 ? Math.floor(x) + '시간 30분' : x + '시간']), sub); pick('다시 알림', 'hudRestRepeat', [['30m', '30분마다'], ['once', '한 번만']], sub); }
        if (k === 'hudBattery') pick('시동 때 충전량이 이 값 미만일 때', 'hudBatteryLow', D.BATTERY_LOWS.map((x) => [x, x + ' %']), sub);
    });
    if (f.key === 'LaneLines') {
        look('모양', 'hudLaneLook'); flip('옆 차선', 'hudLaneSides'); flip('깜빡이 화살표', 'hudLaneArrows', '기본+와 8비트에서 나옵니다'); flip('앞차 속도 차이', 'hudLaneClosing');
        pick('차선 넘어감 경보', 'hudLaneSensitivity', [['off', '꺼짐'], ['1', '1 cm'], ['5', '5 cm'], ['10', '10 cm']]);
        const on = D.laneModesOf(cfg.hudLaneModes).split(','); pick('표시할 주행 모드', 'hudLaneModes', [['sport', '스포츠'], ['comfort', '컴포트'], ['eco', '에코'], ['adaptive', '어댑티브']], { many: true, set: (m) => E.put({ hudLaneModes: D.laneModesOf((on.includes(m) ? on.filter((x) => x !== m) : on.concat(m)).join(',')) }) }); out[out.length - 1].list.forEach((x) => { x.on = on.includes(x.id); });
        pick('차선 색 (기본, 기본+)', 'hudLaneSurface', [['dark', '기본값'], ['green', '연두']]); pick('차 색 (기본, 기본+)', 'hudLaneCars', [['grey', '회색'], ['white', '흰색']]);
    }
    if (f.key === 'Headway') { own('모양', 'hudHeadway'); look('앞차 출발 알림', 'hudHeadwayDepart'); colour('평소 색', 'hudHeadwayColor', { blue: '#3d9bff', white: '#f4f7fb' }); }
    if (f.key === 'Light') { flip('초록불 출발 알림', 'hudLightGo'); pick('테두리', 'hudLightStyle', [['black', '검정'], ['white', '흰색']]); }
    if (f.key === 'CarAlert') {
        const kinds = (on) => KINDS.map((k) => k[0]).filter(on), text = (l) => (l.length === 3 ? 'all' : l.length ? l.join('+') : 'off');
        KINDS.forEach(([id, name]) => out.push({ type: 'switch', name, on: f.on && D.alertHas(cfg.hudCarAlerts, id), set: (on) => E.putPart(f, { hudCarAlerts: text(kinds((k) => (k === id ? on : f.on && D.alertHas(cfg.hudCarAlerts, k)))) }) })); flip('알림에 가려지는 표시 숨기기', 'hudCarAlertClear');
    }
    if (f.key === 'Msg') LINKS.forEach(([k, name]) => part(name, k));
    if (f.key === 'Weather') { own('나오는 때', 'hudWeather'); pick('모양', 'hudWeatherStyle', [['box', '네모 상자'], ['text', '글자만']]); pick('기온 글자', 'hudWeatherTemp', [['same', '같은 크기'], ['big', '더 크게']]); }
    if (f.key === 'Turn') { pick('모양', 'hudTurnStyle', [['arrow', '화살표'], ['chevron3', '<<<  >>>'], ['chevron', '<  >']]); colour('색', 'hudTurnColor', D.TURN_COLORS); }
    if (f.key === 'Blind') colour('색', 'hudTurnBlindColor', { blue: '#3d9bff', white: '#f4f7fb' });
    E.sides(f).forEach((s) => out.push({ type: 'switch', name: /Left$/.test(s.key) ? '왼쪽' : '오른쪽', on: s.on, set: (on) => E.toggle(s.id, on) }));
    if (f.key === 'Direction') { pick('나오는 주행 모드', 'navDisplayMode', [['all', '모든 모드'], ['excludeSport', '스포츠 빼고']]); pick('화살표 모양', 'navArrowStyle', [['icon', '3D'], ['drawn', '기본'], ['glow', '글로우']]); colour('화살표 색', 'navColor', D.NAV_COLORS); flip('거리 칸', 'navSteps'); flip('가까우면 빨강', 'navNear'); }
    if (f.key === 'Text') colour('글자 색', 'navTextColor', D.NAV_COLORS);
    if (f.key === 'Music') own('나오는 때', 'hudMusic');
    if (f.key === 'Warm') { pick('오일 온도가 이만큼 오를 때까지', 'hudWarmOil', D.WARM_OILS.map((x) => [x, x + '°C'])); pick('차가울 때 레드존 시작', 'hudWarmRpm', D.WARM_RPMS.map((x) => [x, x ? x + ' rpm' : '평소대로'])); }
    if (f.key === 'Pdc') flip('가까운 칸 빛', 'hudPdcGlow');
    return out;
}
/** One line under a feature's name: what is chosen in it. */
function summary(E, f) {
    const cfg = E.config(), said = (k) => ((LOOKS[k] || []).find((x) => x[0] === cfg[k]) || ['', ''])[1], list = (a) => a.filter(Boolean).join(' · ');
    if (!f.on) { const n = E.kept(f); return f.key === 'Danger' ? '모두 꺼짐' + (n ? ` · 다시 켜면 골라 둔 ${n}개만 켜져요` : '') : '꺼짐'; }
    if (f.key === 'Danger') return DANGER.filter(([k]) => cfg[k] !== 'off').length + '개 켜짐';
    if (f.key === 'LaneLines') return list([said('hudLaneLook'), cfg.hudLaneSides === 'on' && '옆 차선']);
    if (f.key === 'Headway') return list([said('hudHeadway'), cfg.hudHeadwayDepart === 'off' ? '출발 알림 꺼짐' : '출발 알림 ' + said('hudHeadwayDepart')]);
    if (f.key === 'Light') return cfg.hudLightGo === 'off' ? '출발 알림 꺼짐' : '초록불 출발 알림';
    if (f.key === 'CarAlert') return list(KINDS.map(([k, name]) => D.alertHas(cfg.hudCarAlerts, k) && name));
    if (f.key === 'Msg') return list(LINKS.map(([k, name]) => cfg[k] !== 'off' && name));
    if (f.key === 'Weather') return said('hudWeather'); if (f.key === 'Music') return said('hudMusic');
    const s = E.sides(f); if (s.length) return s.every((x) => x.on) ? '좌우 모두' : s.some((x) => x.on && /Left$/.test(x.key)) ? '왼쪽만' : '오른쪽만';
    return '켜짐';
}
/** Whether a limit in these rows is left to the car. */
const leaves = (E, f) => { const has = { LaneLines: ['hudLaneSensitivity'], Warm: ['hudWarmOil', 'hudWarmRpm'], Danger: [E.v.hudTpms !== 'off' && 'hudTpmsLow', E.v.hudIce !== 'off' && 'hudIceTemp', E.v.hudIceCold !== 'off' && 'hudIceColdTemp', E.v.hudRest !== 'off' && 'hudRestHours', E.v.hudRest !== 'off' && 'hudRestRepeat', E.v.hudBattery !== 'off' && 'hudBatteryLow'] }[f.key] || []; return (f.key !== 'Danger' || f.on) && has.some((k) => k && E.v[k] === undefined); };
module.exports = { rows, summary, leaves };
