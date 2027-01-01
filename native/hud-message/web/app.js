'use strict';
// The Decorate tab's screens: the up to eight saved HUD screens, and one being made (engine.js draws and changes it). The
// phone app (Decorate.java, window.Phone) keeps the list, hands it to the car while they are connected and says what the car
// shows. Nothing is loaded from the network.
const { Engine } = require('./engine'), Options = require('./options'), Share = require('./share');
const Phone = window.Phone || { load: () => window.TEST_LOAD || '{}', save: (t) => { window.TEST_SAVED = t; return true; } };
const root = document.getElementById('app'), MOST = Engine.MOST;
// (1.18, the user) the tabs in the order they are used: the design, what it shows, then where
const DESIGN = 0, ITEMS = 1, PLACE = 2;
let list = [], common = null, small = null, diesel = false, acc = null, link = 'off', car = null, edit = null, wide = false, wideY = 0, laid = false, tab = DESIGN, asking = null, sub = null;   // sub: the way back from a page beside the list and the editor (sharing, receiving)
const el = (tag, o, ...kids) => { const e = document.createElement(tag); Object.keys(o || {}).forEach((k) => { if (k === 'on') e.className += ' on'; else if (k === 'click') e.addEventListener('click', o[k]); else if (k === 'text') e.textContent = o[k]; else if (k === 'cls') e.className = o[k] + e.className; else if (o[k] !== undefined && (o[k] !== false || k.startsWith('aria-'))) e.setAttribute(k, o[k]); }); kids.flat().forEach((c) => { if (c) e.append(c); }); return e; };
const btn = (text, click, cls, o) => el('button', Object.assign({ cls: 'btn ' + (cls || ''), click, text }, o)), sizeName = (s) => (s ? '작은 HUD' : '큰 HUD');
function say(text) { const old = document.querySelector('.said'); if (old) old.remove(); const e = el('div', { cls: 'said', role: 'status', text }); document.body.append(e); setTimeout(() => e.remove(), 2600); }
function ask(title, text, choices) { closeAsk(); asking = el('div', { cls: 'ask', role: 'dialog', click: (e) => { if (e.target === asking) closeAsk(); } }, el('div', {}, el('b', { text: title }), el('p', { text }), choices.map(([t, act, cls]) => btn(t, () => { closeAsk(); act(); }, cls)))); document.body.append(asking); turned(); }
function closeAsk() { if (asking) asking.remove(); asking = null; if (edit) turned(); }
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// ---- kept on the phone
function load() {
    let v = {}; try { v = JSON.parse(Phone.load() || '{}') || {}; } catch (e) {}
    list = (Array.isArray(v.list) ? v.list : []).map((s) => { const values = s && Engine.check(s.values); return values ? { id: String(s.id || newId()), name: String(s.name || '화면').slice(0, 24), small: s.small === true, savedAt: Number(s.savedAt) || 0, values } : null; }).filter(Boolean).slice(0, MOST);
    small = typeof v.small === 'boolean' ? v.small : null; isDiesel(v.diesel === true); acc = v.acc && typeof v.acc === 'object' ? v.acc : null;
    // (1.23) the features' settings last saved; before, the newest screen's
    const last = list.slice().sort((a, b) => b.savedAt - a.savedAt)[0], c = v.common && typeof v.common === 'object' && Engine.check(Object.assign({ hudDesign: 'own' }, v.common)); common = c ? Engine.common(c) : last ? Engine.common(last.values) : null;
}
/** False: the phone could not write it (its storage is full). */
function store() { return Phone.save(JSON.stringify({ v: list.length ? Engine.version(JSON.stringify(list)) : 'none', small, diesel, acc: acc || undefined, common, list })); }
/** (1.58, the user) the stock ACC area as the car last connected has it: one for the whole car, moved in the car only. */
function accOf(c) { const v = {}; Engine.ACC.forEach((k) => { if (typeof c.values[k] === 'number') v[k] = c.values[k]; }); return { small: c.small, v }; }
const showAcc = () => edit.e.carAcc(acc && acc.small === edit.s.small ? acc.v : null);
/** (1.32, the user) a diesel car: its DPF alert and readouts are offered. As the car last connected said, kept until another says otherwise. */
function isDiesel(on) { diesel = on; Engine.diesel(on); }

// ---- pictures
const thumbs = new Map(), waiting = []; let working = false;
function paint(cv, w, h, rgba) { cv.width = w; cv.height = h; const c = cv.getContext('2d'), d = c.createImageData(w, h); d.data.set(rgba); c.putImageData(d, 0, 0); }
/** Pictures one after another, so that the screen stays quick. */
function later(job) { waiting.push(job); if (!working) { working = true; setTimeout(next, 0); } }
function next() { const j = waiting.shift(); if (!j) { working = false; return; } try { j(); } catch (e) { console.error(e); } setTimeout(next, 0); }
function flat(d) { // the whole HUD in one picture
    const V = d.view, cv = document.createElement('canvas'), k = Math.min(1, 640 / V.w); cv.width = V.w * k; cv.height = V.h * k; const c = cv.getContext('2d'), t = document.createElement('canvas'); c.scale(k, k);
    const put = (l) => { paint(t, l.iw, l.ih, l.rgba); c.drawImage(t, l.x - V.x, l.y - V.y, l.w, l.h); };   // (1.47) the turn zoom map is under the layout and the arrow
    d.layers.filter((l) => l.under).forEach(put); paint(t, d.face.w, d.face.h, d.face.d); c.drawImage(t, -V.x, -V.y); d.layers.filter((l) => !l.under).forEach(put); return cv;
}
function picture(box, key, make, crop) {
    const put = (src) => { const cv = document.createElement('canvas'), k = Math.min(box.clientWidth / crop[2], box.clientHeight / crop[3]), r = Math.min(3, window.devicePixelRatio || 1), w = crop[2] * k, h = crop[3] * k; cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.cssText = `width:${w}px;height:${h}px;left:${(box.clientWidth - w) / 2}px;top:${(box.clientHeight - h) / 2}px`; const s = src.width / crop[4]; cv.getContext('2d').drawImage(src, crop[0] * s, crop[1] * s, crop[2] * s, crop[3] * s, 0, 0, cv.width, cv.height); box.textContent = ''; box.append(cv); };
    const hit = thumbs.get(key); if (hit) return void requestAnimationFrame(() => box.isConnected && put(hit)); later(() => { if (!box.isConnected) return; const src = flat(make()); thumbs.set(key, src); if (thumbs.size > 60) thumbs.delete(thumbs.keys().next().value); put(src); });
}

// ---- the list
function askDelete(s) { ask('"' + s.name + '" 화면을 삭제할까요?', '폰에서 지웁니다. 차에 이미 받아온 화면은 그대로입니다.', [['삭제', () => { list = list.filter((x) => x.id !== s.id); store(); showList(); say('삭제했습니다'); }, 'go'], ['취소', () => {}]]); }
/** (1.35, the user) held for half a second: act, and the finger's release presses nothing, neither the row nor what opened under it. */
function onHold(e, act) {
    let t = null, at = null; const stop = () => { clearTimeout(t); t = null; };
    e.addEventListener('pointerdown', (p) => {
        stop(); if (p.button) return; at = [p.clientX, p.clientY];
        t = setTimeout(() => {
            t = null; const eat = (c) => { c.preventDefault(); c.stopPropagation(); }, up = () => { ['pointerup', 'pointercancel'].forEach((k) => window.removeEventListener(k, up, true)); setTimeout(() => window.removeEventListener('click', eat, true), 80); };
            window.addEventListener('click', eat, true); ['pointerup', 'pointercancel'].forEach((k) => window.addEventListener(k, up, true)); act();
        }, 500);
    });
    e.addEventListener('pointermove', (p) => { if (t && Math.hypot(p.clientX - at[0], p.clientY - at[1]) > 10) stop(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((k) => e.addEventListener(k, stop)); e.addEventListener('contextmenu', (c) => c.preventDefault()); return e;
}
/** A saved screen's row: its number, picture, name, layout and HUD size. */
function slot(s, i, click, brief) {
    const pic = el('i'), V = s.small ? [0, 0, 858, 280, 858] : [0, 0, 562, 280, 562]; picture(pic, 'w' + s.id + s.savedAt, () => Engine.thumb(s.values, s.small, true), V);
    return el('button', { cls: 'slot', click }, el('em', { text: i + 1 }), pic, el('div', {}, el('b', { text: s.name }), el('small', { text: Engine.nameOf(s.values) + (brief ? '' : ' · ' + sizeName(s.small)) })));
}
/** (1.37, the user) a new screen from a saved one: which one is asked when there are several. */
function askCopy() {
    if (list.length === 1) return copy(list[0].name, list[0].small, list[0].values);
    ask('어느 화면을 복사할까요?', '고른 화면과 똑같은 새 화면이 열립니다.', [['취소', () => {}]]);
    asking.querySelector('.btn').before(...list.map((s, i) => slot(s, i, () => { closeAsk(); copy(s.name, s.small, s.values); }, true)));
}
/** The same screen under a free name, open and not saved yet. */
function copy(name, sm, values) { begin({ id: newId(), name: freeName(name), small: sm, savedAt: 0, values: JSON.parse(JSON.stringify(values)) }, true); say('복사본입니다. 저장을 눌러야 남습니다'); }
function showList() {
    setTimeout(turned, 0);
    if (edit) edit.e.close(); edit = null; sub = null; const full = list.length >= MOST;
    root.replaceChildren(el('div', { cls: 'h', text: `저장한 화면 ${list.length} / ${MOST}` }), ...(list.length ? [el('div', { cls: 'note', text: '화면을 길게 누르면 지울 수 있습니다' })] : []), ...list.map((s, i) => {
        return onHold(slot(s, i, () => open(s)), () => askDelete(s));
    }), ...(full ? [] : [el('button', { cls: 'slot', click: create }, el('em', { text: list.length + 1 }), el('i', { cls: 'empty', text: '+' }), el('div', {}, el('b', { text: '새 화면 만들기' })))]),
    ...(full || !list.length ? [] : [el('button', { cls: 'slot', id: 'copy', click: askCopy }, el('em'), el('i', { cls: 'empty two' }), el('div', {}, el('b', { text: '기존 화면 복사해서 만들기' }), el('small', { text: '저장한 화면과 똑같이 시작합니다' })))]),
    btn('공유받은 화면 넣기', askReceive), btn('지금 차 화면 가져와 저장하기', take, '', Object.assign({ id: 'take' }, full || !car ? { disabled: '' } : {})), el('div', { id: 'state' }));
    showState();
}
function showState() {
    const e = document.getElementById('state'); if (!e) return;
    const t = { on: ['note', '저장한 화면은 차에서 "화면 받기"(1.7.7까지는 "앱에서 받기")를 누르면 HUD에 나옵니다. HUD 표시 설정에서 고른 화면의 메뉴와 HUD 위치·크기에 버튼이 있습니다.'], wait: ['note', '차와 연결하는 중입니다.'], old: ['warn', '차의 HUD Redline을 1.6.98 이상으로 업데이트해야 받아오기를 쓸 수 있습니다.'], other: ['warn', '다른 폰이 차와 연결되어 있습니다. 그 폰의 연결이 끝나면 이어집니다.'], none: ['warn', '먼저 연결 탭에서 차와 연결하세요. 화면은 지금도 만들어 저장할 수 있습니다.'] }[link]
        || ['note', '지금은 차와 연결되어 있지 않습니다. 화면은 만들어 저장할 수 있고, 차에서 받아오기는 연결된 동안에만 됩니다.'];
    e.className = t[0]; e.textContent = t[1];
}
function withSize(then) {
    if (car) return then(car.small); if (small !== null) return then(small);
    const pick = (v) => () => { small = v; store(); then(v); };
    ask('HUD 크기를 골라 주세요', '차와 연결되면 저절로 알 수 있습니다. 지금은 모르니 한 번만 고르세요. G29 Z4처럼 낮고 넓은 HUD가 작은 HUD입니다.', [['큰 HUD (대부분의 차)', pick(false), 'go'], ['작은 HUD (Z4)', pick(true)]]);
}
function freeName(base) { let n = base, i = 2; while (list.some((s) => s.name === n)) n = base.slice(0, 20) + ' ' + i++; return n; }
function create() { withSize((s) => { begin({ id: newId(), name: freeName('내 화면'), small: s, savedAt: 0, values: common ? Engine.withCommon(null, common, s) : null }, true); }); }
function take() {
    if (!car) return; const values = Engine.check(Object.assign({}, new Engine(null, car.small).values(), car.values)); if (!values) return say('차 화면을 읽지 못했습니다');
    if (list.length >= MOST) return; const s = { id: newId(), name: freeName('차 화면'), small: car.small, savedAt: Date.now(), values }; list.push(s); common = Engine.common(values); const kept = store(); showList(); say(!kept ? '저장하지 못했습니다. 폰의 저장 공간을 확인하세요' : '"' + s.name + '"(으)로 저장했습니다');
}
function open(s) { begin(s, false); }

// ---- one screen
function begin(s, fresh) { edit = { s, fresh, name: s.name, e: new Engine(s.values, s.small), open: new Set() }; edit.e.car = car && car.values || null; showAcc(); edit.common = JSON.stringify(Engine.common(edit.e.values())); edit.was = fresh ? '' : JSON.stringify([s.name, edit.e.values()]); tab = DESIGN; showEdit(); window.scrollTo(0, 0); }
const dirty = () => edit && JSON.stringify([edit.name.trim(), edit.e.values()]) !== edit.was;
function leave() { if (!edit) return; if (!dirty()) return showList(); ask('저장하지 않은 변경이 있습니다', '저장하고 나갈까요?', [['저장', save, 'go'], ['저장하지 않고 나가기', showList], ['계속 꾸미기', () => {}]]); }
function save() {
    const s = { id: edit.s.id, name: (edit.name.trim() || '내 화면').slice(0, 24), small: edit.s.small, savedAt: Date.now(), values: edit.e.values() }, i = list.findIndex((x) => x.id === s.id);
    if (i >= 0) list[i] = s; else if (list.length < MOST) list.push(s);
    // (1.39, the user) the features' settings stay this screen's own; a new screen starts with those last changed
    const now = Engine.common(s.values); if (!common || JSON.stringify(now) !== edit.common) common = now;
    const kept = store(); showList(); say(!kept ? '저장하지 못했습니다. 폰의 저장 공간을 확인하세요' : link === 'on' ? '저장했습니다. 차에서 "화면 받기"를 누르세요' : '저장했습니다');
}
function showEdit() {
    sub = null;
    const pv = el('div', { cls: 'pv', role: 'img', 'aria-label': 'HUD 미리보기' }), bar = el('div', { cls: 'bar' }), body = el('div', { id: 'body' }), name = el('input', { value: edit.name, maxlength: 24, 'aria-label': '화면 이름', enterkeyhint: 'done' });
    name.addEventListener('input', () => { edit.name = name.value; }); name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); });
    edit.pv = pv; edit.bar = bar; edit.body = body; edit.cv = {}; edit.tools = el('div', { cls: 'tools' }); edit.fit = el('div', { cls: 'fit' }); edit.seg = el('div', { cls: 'seg', role: 'tablist' }, ['디자인', '표시 항목', '배치'].map((t, i) => el('button', { role: 'tab', text: t, click: () => { tab = i; if (i !== PLACE) { edit.e.several(false); edit.e.select(null); } refresh(); window.scrollTo(0, 0); } })));
    root.replaceChildren(...[el('div', { cls: 'top' }, el('div', { cls: 'head' }, el('button', { text: '‹', 'aria-label': '목록으로', click: leave }), name, el('button', { text: '↶', 'aria-label': '되돌리기', id: 'undo', click: () => { edit.e.undo(); refresh(); } })), pv, bar, edit.seg, edit.tools, edit.fit), body, btn('저장', save, 'go'), edit.fresh ? null : btn('이 화면 공유하기', showShare), edit.fresh ? null : btn('이 화면 삭제', () => askDelete(edit.s)), edit.fresh || list.length >= MOST ? null : btn('복사해서 새 화면 만들기', () => { const v = edit.e.values(); edit.e.close(); copy(edit.name.trim() || '내 화면', edit.s.small, v); }), el('div', { cls: 'note', text: sizeName(edit.s.small) + '용 화면입니다.' })].filter(Boolean));
    touch(pv); refresh(); turned();
}
// (1.29, the user, from a mock-up) under the tabs where parts are moved
const severalBtn = (text) => el('button', { cls: 'sev' + (edit.e.many ? ' on' : ''), text, 'aria-label': '여러 개 선택', 'aria-pressed': !!edit.e.many, click: () => { edit.e.several(!edit.e.many); refresh(); } });
function tools() { edit.tools.replaceChildren(...(tab === PLACE ? [canTurn() ? el('button', { cls: 'turn', text: '가로모드 전환', click: () => lay(true) }) : null, severalBtn('여러 개 선택')].filter(Boolean) : []));
    // (1.33, the user: "the size is gone") one chosen in the list below had its size scrolled away under the picture: now under these buttons, always in sight
    const E = edit.e, one = tab === PLACE && !wide && (E.many || E.part(E.sel)); edit.fit.replaceChildren(...(one ? [E.many ? null : axisRow(E), sizeRow(E)].filter(Boolean) : [])); }
/** One more chosen, or no longer. */
function pick(id) { const E = edit.e, n = E.pick(id); refresh(); if (n.fixed) say(ACC_FIXED); else if (!n.ok) say('꺼져 있거나 보이지 않아 고를 수 없습니다'); else if (n.out.length) say('같이 움직이는 것이라 뺐습니다: ' + n.out.join(', ')); }
function refresh() { draw(); panel(); lowBar(); tools(); Array.from(edit.seg.children).forEach((b, i) => { b.className = i === tab ? 'on' : ''; b.setAttribute('aria-selected', i === tab); }); document.getElementById('undo').disabled = !edit.e.history.length; }
function draw() {
    const d = edit.e.draw(), V = d.view, pv = edit.pv; pv.style.width = wide ? Math.floor(Math.min(window.innerWidth, (window.innerHeight - BAR - 2) * V.w / V.h + 2)) + 'px' : ''; const W = pv.clientWidth, k = W / V.w, seen = new Set(); edit.k = k; edit.V = V; pv.style.height = Math.round(V.h * k) + 2 + 'px';
    const put = (id, v, w, h, rgba, x, y, dw, dh, z) => { let c = edit.cv[id]; if (!c) { c = edit.cv[id] = { cv: document.createElement('canvas'), v: null }; pv.append(c.cv); } if (c.v !== v) { paint(c.cv, w, h, rgba); c.v = v; } c.cv.style.cssText = `left:${(x - V.x) * k}px;top:${(y - V.y) * k}px;width:${dw * k}px;height:${dh * k}px;z-index:${z}`; seen.add(id); };
    put('face', d.faceV, d.face.w, d.face.h, d.face.d, 0, 0, 800, 480, 1); d.layers.forEach((l, i) => put(l.id, l.v, l.iw, l.ih, l.rgba, l.x, l.y, l.w, l.h, l.under ? 0 : i + 2));
    // as in the car's arrange screen: the chosen feature strong and on top, the others faint
    const c = tab === PLACE ? edit.e.part(edit.e.sel) : null; if (c && c.feature) d.layers.forEach((l, i) => { const s = edit.cv[l.id].cv.style; if (l.id.indexOf(c.key) === 0) s.zIndex = 60 + i; else s.opacity = 0.35; });
    Object.keys(edit.cv).forEach((id) => { if (!seen.has(id)) { edit.cv[id].cv.remove(); delete edit.cv[id]; } });
    pv.querySelectorAll('u').forEach((u) => u.remove()); if (tab === PLACE) d.stock.forEach((r) => { const u = el('u', { cls: 'stock', text: r.name }); u.style.cssText = `left:${(r.x - V.x) * k}px;top:${(r.y - V.y) * k}px;width:${r.w * k}px;height:${r.h * k}px`; pv.append(u); }); const mark = (r, cls) => { const u = el('u', { cls }), pad = 3; const x = Math.max(1, (r.x - V.x) * k - pad), y = Math.max(1, (r.y - V.y) * k - pad); u.style.cssText = `left:${x}px;top:${y}px;width:${Math.min(W - 1, (r.x + r.w - V.x) * k + pad) - x}px;height:${Math.min(V.h * k - 1, (r.y + r.h - V.y) * k + pad) - y}px;z-index:99`; pv.append(u); };
    if (tab === PLACE && d.sel) d.sel.rects.forEach((r) => mark(r, d.sel.on ? '' : 'off')); if (tab === PLACE && d.many) d.many.forEach((l) => l.forEach((r) => mark(r, 'many')));
}
// choosing in the picture and dragging: a drag starts at once on the chosen part, on another part it chooses that one
function touch(pv) {
    let s = null, frame = 0, held = 0; const still = () => { clearTimeout(held); held = 0; }, at = (e) => { const b = pv.getBoundingClientRect(); return [(e.clientX - b.left - 1) / edit.k + edit.V.x, (e.clientY - b.top - 1) / edit.k + edit.V.y]; };
    pv.addEventListener('pointerdown', (e) => {
        still(); const [x, y] = at(e), E = edit.e;
        // several: a tap takes one in or out, a drag that begins on one of them moves all
        if (E.many) { const hit = E.at(x, y), l = E.under(x, y); if (!hit) return; s = { x, y, m: null, pick: hit.id, fixed: !l.some((n) => E.has(n.c)) }; try { pv.setPointerCapture(e.pointerId); } catch (x2) {} e.preventDefault(); return; }
        const was = E.sel, hit = tab === PLACE ? E.grab(x, y) : E.at(x, y), on = tab === PLACE && hit && hit.id === was;
        if (!hit) return; if (tab !== PLACE) { tab = PLACE; } if (!on) { E.select(hit.id, false); refresh(); window.scrollTo(0, 0); } s = { x, y, m: null, tap: on }; if (hit.on) held = setTimeout(() => { if (!edit || edit.e !== E || !s || s.m) return; s = null; E.several(true, hit.id); refresh(); say('여러 개 선택: 같이 바꿀 것을 더 누르세요'); }, 550); try { pv.setPointerCapture(e.pointerId); } catch (x2) {} e.preventDefault();
    });
    pv.addEventListener('pointermove', (e) => { if (!s) return; const [x, y] = at(e); if (!s.m) { if (Math.abs(x - s.x) + Math.abs(y - s.y) < 6 / edit.k) return; still(); if (s.fixed) { s = null; return; } s.m = edit.e.dragStart(); if (!s.m) { s = null; if (edit.e.fixed(edit.e.part(edit.e.sel))) say(ACC_FIXED); return; } } edit.e.drag(s.m, x - s.x, y - s.y); if (!frame) frame = requestAnimationFrame(() => { frame = 0; if (edit) draw(); }); });
    const end = () => { still(); if (s && s.m) { edit.e.settle(); refresh(); } s = null; }; pv.addEventListener('pointerup', () => { if (s && s.pick && !s.m) { const id = s.pick; s = null; return pick(id); } const c = s && !s.m && s.tap && edit.e.tapped(s.x, s.y); if (c) { edit.e.select(c.id); refresh(); } end(); }); pv.addEventListener('pointercancel', end);
}
// (1.17, the user: "pressing one goes back up to the size, and finding it again takes time") one chosen in the list stays under the finger,
// though what stands above the list grows or shrinks with it
function choose(id, button) { const y = button.getBoundingClientRect().top; if (edit.e.many) pick(id); else { edit.e.select(id); refresh(); } const b = Array.from(edit.body.querySelectorAll('.chips button')).find((x) => x.dataset.id === id); if (!b) return; window.scrollBy(0, b.getBoundingClientRect().top - y);
    const hid = document.querySelector('.top').getBoundingClientRect().bottom + 6 - b.getBoundingClientRect().top; if (hid > 0) window.scrollBy(0, -hid); }
// (1.29, the user) the whole size, or the width or the height alone, as in the car
const AXES = [['both', '전체', '크기'], ['w', '가로', '가로'], ['h', '세로', '세로']];
const axisRow = (E) => (E.axes() ? el('div', { cls: 'seg axes', role: 'group', 'aria-label': '크기 조절 방향' }, AXES.map(([id, name]) => el('button', { text: name, cls: E.axis() === id ? 'on' : '', 'aria-pressed': E.axis() === id, click: () => { E.setAxis(id); refresh(); } }))) : null);
function sizeRow(E) {
    const z = E.size(); if (!z) return null; const n = el('span', { text: z.v + ' %' }), r = el('input', { type: 'range', min: z.lo, max: z.hi, step: 5, value: z.v, 'aria-label': '크기' });
    r.addEventListener('input', () => { E.setSize(+r.value); n.textContent = E.size().v + ' %'; draw(); }); r.addEventListener('change', () => { const why = Math.abs(E.size().v - r.value) < 6 ? '' : E.why() || '여기서는 더 바꿀 수 없습니다'; E.settle(); refresh(); if (why) say(why); });
    const now = AXES.findIndex((a) => a[0] === E.axis()), next = () => { E.setAxis(AXES[(now + 1) % 3][0]); refresh(); };
    return el('div', { cls: 'size' }, wide && E.axes() ? el('button', { cls: 'ax', text: AXES[now][2], 'aria-label': '크기 조절 방향 바꾸기', click: next }) : el('span', { text: wide || !now ? '크기' : AXES[now][1] }), r, n);
}
// (1.25, the user) fine moves in one low row: the place in numbers and four arrows, one step a press, going on while held
function moveRow(E) {
    const p = E.many ? E.chosen().length && {} : E.spot(); if (!p) return null; const x = el('b', { text: E.many ? '' : 'X ' + p.x }), y = el('b', { text: E.many ? '' : 'Y ' + p.y });
    const arrow = (name, cls, dx, dy) => {
        let t = 0; const b = el('button', { cls: 'ar ' + cls, 'aria-label': name }), stop = () => { clearTimeout(t); t = 0; };
        const step = () => { if (!edit || edit.e !== E || !b.getClientRects().length) return false; if (!E.nudge(dx, dy)) { say('HUD 끝이라 더 옮길 수 없습니다'); return false; } if (!E.many) { const q = E.spot(); x.textContent = 'X ' + q.x; y.textContent = 'Y ' + q.y; } draw(); document.getElementById('undo').disabled = false; return true; };
        const on = () => { t = step() ? setTimeout(on, 70) : 0; };
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); stop(); if (step()) t = setTimeout(on, 400); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach((k) => b.addEventListener(k, stop)); b.addEventListener('contextmenu', (e) => e.preventDefault());
        b.addEventListener('click', (e) => { if (!e.detail) step(); });   // a screen reader's press has no finger
        return b;
    };
    return el('div', { cls: 'move' }, el('span', { text: '위치' }), el('div', { cls: 'xy' }, x, y), arrow('왼쪽으로', 'l', -1, 0), arrow('오른쪽으로', 'r', 1, 0), arrow('위로', 'u', 0, -1), arrow('아래로', 'd', 0, 1));
}
/** (1.25, the user) under the large picture, the phone on its side: the chosen part's size and place, in one row. */
const BAR = 50;
function lowBar() {
    if (!wide) return edit.bar.replaceChildren(); const E = edit.e, c = tab === PLACE ? E.part(E.sel) : null;
    edit.bar.replaceChildren(...[canTurn() ? el('button', { cls: 'turn', text: '세로모드 전환', click: () => lay(false) }) : null, tab === PLACE ? severalBtn('여러 개') : null].concat(E.many ? [el('span', { cls: 'tip', text: E.many.length ? E.many.length + '개 선택' : '같이 옮길 것을 누르세요' }), sizeRow(E), moveRow(E)] : c ? [el('b', { cls: 'nmw', text: E.nameOf(c) }), sizeRow(E), moveRow(E)] : [el('span', { cls: 'tip', text: tab === PLACE ? '그림에서 옮길 것을 누르세요' : '옮기려면 배치에서 여세요' })]).filter(Boolean));
}
// (1.29, the user) with the music layout: its lyrics on or off, and which look, each as a small picture
function music(E) {
    const m = E.music(); if (!m) return []; const pick = (name, k, now, list) => choices({ name, list: list.map((x) => ({ id: x.id, name: x.name, on: x.id === now })), set: (id) => E.put({ [k]: id }) });
    const pic = (o) => { const i = el('i'), v = Object.assign(E.values(), { musicLook: o.id }); setTimeout(() => picture(i, 'm' + o.id + m.tint + E.small, () => Engine.thumb({ hudDesign: v.hudDesign, musicLook: o.id, musicTint: v.musicTint }, E.small, false), E.small ? [155, 0, 565, 190, 858] : [8, 0, 554, 190, 562]), 0); return el('button', { 'data-look': o.id, cls: o.id === m.look ? 'on' : '', 'aria-pressed': o.id === m.look, click: () => { E.put({ musicLook: o.id }); refresh(); } }, i, o.name); };
    return [el('div', { cls: 'h', text: '음악 화면' }), lever('가사', '노래 제목과 가수로 가사 사이트(lrclib.net)에서 찾습니다. 인터넷은 폰의 것을 씁니다', m.words, (on) => E.setWords(on)), el('div', { cls: 'op' }, el('div', { cls: 'lb', text: m.words ? '가사 화면' : '가사 없는 화면' }), el('div', { cls: 'grid two2' }, m.looks.map(pic))), m.words ? pick('가사 없는 곡일 때', 'musicNone', m.none, m.nones) : null, m.tints.length ? pick('앨범 그림 색 쓰기', 'musicTint', m.tint, m.words ? m.tints : m.tints.slice(0, 2)) : null].filter(Boolean);
}
function panel() {
    const E = edit.e, b = edit.body; if (tab === DESIGN) return design(b);
    if (tab === ITEMS) { const at = window.scrollY; b.replaceChildren(...[E.extras().length ? el('div', { cls: 'h', text: '레이아웃' }) : null, lamps(E), E.extras().length ? el('div', { cls: 'note', text: '빨간불이 켜진 것만 HUD에 나옵니다. 옮기고 크기를 바꾸는 것은 배치에서 합니다.' + (E.extras().some((x) => x.id === 'nixie') ? ' 숫자 닉시관은 큰 흰 숫자를 진공관 시계처럼 보여 줍니다.' : '') + ' 구버전 그림은 새로 그리기 전의 모양입니다.' + (E.design() === 'calm' ? ' 이 시계의 RPM 알림은 S, M 단에서만 나옵니다.' : '') }) : null].filter(Boolean), ...music(E), el('div', { cls: 'h', text: 'HUD에 보일 기능' }), el('div', { cls: 'note' }, el('b', { cls: 'own', text: '개별' }), ' 여기서 바꾼 것은 모두 이 화면에만 들어갑니다. 새로 만드는 화면은 마지막에 바꾼 설정으로 시작합니다.'), el('div', { cls: 'note' }, el('b', { cls: 'all', text: '전역' }), ' 경고 소리, 앞차 거리 보정, 확대지도 칼리브레이션처럼 모든 화면이 같이 쓰는 설정은 차의 기본설정 → 차량 설정에서 바꿉니다.'), ...[].concat(...E.items().map((f) => (Engine.HEADS[f.key] ? [el('div', { cls: 'h', text: Engine.HEADS[f.key] })] : []).concat(feature(E, f))))); window.scrollTo(0, at); return; }
    const c = E.part(E.sel), chip = (x) => el('button', { text: E.nameOf(x), cls: ((E.many ? E.has(x) : c && c.id === x.id) ? 'on' : '') + (x.on ? '' : ' dim'), 'data-id': x.id, 'aria-pressed': E.many ? E.has(x) : undefined, click: (ev) => choose(x.id, ev.currentTarget) }), kids = [];
    if (E.many) {
        const l = E.chosen(); kids.push(el('div', { cls: 'h', text: l.length ? l.length + '개 선택 (' + l.map((x) => E.nameOf(x)).join(', ') + ')' : '여러 개 선택' }), moveRow(E), el('div', { cls: 'note', text: l.length ? '고른 것 하나를 끌면 간격 그대로 같이 움직입니다. 다시 누르면 빠집니다. 크기를 밀면 모두 같은 비율로 커지고 작아집니다. 가로나 세로만은 하나씩 골라 바꿉니다.' : '그림이나 아래 목록에서 같이 옮기거나 크기를 바꿀 것을 모두 누르세요.' }), l.length ? el('div', { cls: 'two' }, btn('처음 위치로', () => { E.first(); refresh(); }), btn('선택 모두 풀기', () => { E.many = []; refresh(); })) : null);
    } else if (c) {
        const z = E.size(), col = E.colours(), still = E.fixed(c); kids.push(el('div', { cls: 'h', text: E.nameOf(c) }), moveRow(E));
        if (col) kids.push(el('div', { cls: 'chips', style: 'padding:6px 4px' }, col.list.map((o) => el('button', { cls: 'dot' + (o.id === col.now ? ' on' : ''), style: '--c:' + o.hex, text: o.name, click: () => { col.set(o.id); refresh(); } }))));
        kids.push(el('div', { cls: 'note', text: [still ? '' : !c.on ? '꺼져 있습니다. 켜면 옮길 수 있습니다.' : `그림에서 손가락으로 끌어 옮깁니다. 겹쳐 있으면 같은 곳을 한 번 더 눌러 다른 것을 고릅니다.${c.feature && z ? ` 가장 크게 ${z.hi} %까지 됩니다.` : ''}`, HINT[c.key] ? HINT[c.key] + '.' : c.feature && c.chip.p.kind !== 'msg' && Options.when(E, c) ? Options.when(E, c) + '.' : '', c.chip.p.kind === 'msg' ? '카톡, 문자, 전화가 올 때만 같은 자리에 나옵니다. 하나씩 켜고 끄는 것은 표시 항목에서 합니다.' : ''].join(' ').trim() }), el('div', { cls: 'two' }, still ? null : btn('처음 위치로', () => { E.first(); refresh(); }), !c.feature ? (MARK.test(c.key) ? btn('끄기', () => { E.setExtra('mark', false); refresh(); say('M 마크를 껐습니다'); }) : E.canSwitch(c) ? c.on ? btn('끄기', () => { const n = E.nameOf(c); E.toggle(c.id, false); refresh(); say(n + '을(를) 껐습니다'); }) : btn('켜기', () => { E.toggle(c.id, true); refresh(); }) : null) : c.on ? btn('끄기', () => { const n = E.nameOf(c); E.turnOff(c); refresh(); say(n + '을(를) 껐습니다'); }) : btn('켜기', () => { E.toggle(c.id, true); refresh(); })));
    } else kids.push(el('div', { cls: 'note', text: '그림에서 옮길 것을 누르거나 아래에서 고르세요. 그림에서 길게 누르면 여러 개를 고를 수 있습니다.' }));
    const layout = E.design() !== 'none'; kids.push(layout ? el('div', { cls: 'h', text: '레이아웃' }) : null, layout ? el('div', { cls: 'chips' }, [E.whole()].filter(Boolean).concat(E.layoutParts()).map(chip), E.markPart() ? null : el('button', { cls: 'dim', text: '+ M 마크', click: () => { E.setExtra('mark', true); if (E.many) { const m = E.markPart(); E.sel = null; if (m && m.on) E.pick(m.id); } refresh(); window.scrollTo(0, 0); } })) : null, el('div', { cls: 'h', text: '켜진 기능' }), el('div', { cls: 'chips' }, E.movable().map((f) => [f].concat(E.sides(f))).flat().map(chip)), el('div', { cls: 'note', text: '빗금은 차가 순정 속도, 표지, 크루즈(ACC)를 보여 주는 자리입니다. 차마다 조금 다를 수 있으니 비워 두는 것이 좋습니다.' }), btn('추천 배치', () => { const r = E.suggest(); refresh(); say(r.left.length ? '자리가 모자라 아직 겹칩니다: ' + r.left.join(', ') : r.speed ? '겹치지 않게 놓았지만 순정 속도를 가릴 수 있습니다' : '켜진 기능을 겹치지 않게 놓았습니다'); })); b.replaceChildren(...kids.filter(Boolean));
}
// (1.21, the user, from a mock-up) a feature: its switch at the right, and under its name, pressed, its settings; all closed at first
/** (1.59, the user: "only the names side by side, a red light on and off when pressed") the layout's parts, the M mark and the nixie digits. */
function lamps(E) {
    const list = E.faceParts().map((c) => ({ name: E.nameOf(c), on: c.on, set: (on) => E.toggle(c.id, on) })).concat(E.extras().map((x) => ({ name: x.name, on: x.on, set: (on) => E.setExtra(x.id, on) })));
    return list.length ? el('div', { cls: 'chips lamps' }, list.map((x) => el('button', { cls: x.on ? 'lit' : '', role: 'switch', 'aria-checked': x.on, text: x.name, click: () => { x.set(!x.on); refresh(); } }))) : null;
}
const lever = (name, note, on, set, cls) => el('button', { cls: 'row' + (cls || ''), role: 'switch', 'aria-checked': on, click: () => { set(!on); refresh(); } }, el('div', {}, name, note ? el('small', { text: note }) : null), el('s', { cls: on ? 'on' : '' }));
const switchOf = (name, on, press) => el('button', { cls: 'flip', role: 'switch', 'aria-checked': on, 'aria-label': name, click: () => { press(); refresh(); } }, el('s', { cls: on ? 'on' : '' }));
const choices = (r) => el('div', { cls: 'op' }, el('div', { cls: 'lb', text: r.name }), el('div', { cls: 'chips' }, r.list.map((o) => el('button', { cls: (o.hex ? 'dot' : '') + (o.on ? ' on' : o.car ? ' car' : ''), style: o.hex && '--c:' + o.hex, 'aria-pressed': o.on, text: o.name, click: () => { r.set(o.id); refresh(); } }))));
// (1.22, the user) one of a group (danger alerts, guidance): a dropdown in the dropdown
function item(E, r, subs) {
    const open = subs.length > 0 && edit.open.has(r.item), what = el('div', {}, r.name, r.note ? el('small', { text: r.note }) : null, r.when ? el('small', { cls: 'wh', text: r.when }) : null);
    return el('div', { cls: 'it' }, el('div', { cls: 'fh' }, subs.length ? el('button', { cls: 'nm', 'aria-expanded': open, 'data-key': r.item, click: () => { if (open) edit.open.delete(r.item); else { edit.open.add(r.item); if (r.on) E.select(r.id); } refresh(); } }, el('em', { cls: open ? 'open' : '' }), what) : el('div', { cls: 'nm' }, el('em'), what), switchOf(r.name, r.on, () => r.set(!r.on))),
        open ? el('div', { cls: 'in' }, subs.map((x) => (x.type === 'switch' ? lever(x.name, x.note, x.on, x.set) : choices(x))), r.hint ? el('div', { cls: 'note', text: r.hint }) : null) : null);
}
function feature(E, f) {
    const name = NAMES[f.key] || f.name.replace(/ 전체$/, ''), rows = Options.rows(E, f), open = rows.length > 0 && edit.open.has(f.key), sum = Options.summary(E, f), w = Options.when(E, f), said = w ? el('small', { cls: 'wh', text: w }) : null, flip = switchOf(name, f.on, () => E.flip(f, !f.on));
    if (!rows.length) return el('div', { cls: 'fx' }, el('div', { cls: 'fh' }, el('div', { cls: 'nm' }, el('em'), el('div', {}, name, el('small', { text: HINT[f.key] || sum }), said)), flip));
    return el('div', { cls: 'fx' }, el('div', { cls: 'fh' }, el('button', { cls: 'nm', 'aria-expanded': open, 'data-key': f.key, click: () => { if (open) edit.open.delete(f.key); else { edit.open.add(f.key); if (f.on) E.select(f.id); } refresh(); } }, el('em', { cls: open ? 'open' : '' }), el('div', {}, name, el('small', { text: sum }), said)), flip),
        open ? el('div', { cls: 'bx' }, rows.filter((r) => !r.of).map((r) => (r.item ? item(E, r, rows.filter((x) => x.of === r.item)) : r.type === 'switch' ? lever(r.name, r.note, r.on, r.set) : choices(r))), Options.leaves(E, f) ? el('div', { cls: 'note', text: E.car ? '점선은 지금 차에 맞춘 값입니다. 고르지 않으면 차의 값이 그대로 남습니다.' : '고르지 않은 기준값은 차에 맞춘 그대로 남습니다.' }) : null, HINT[f.key] ? el('div', { cls: 'note', text: HINT[f.key] + '.' }) : null) : null);
}
const NAMES = { Blind: '측후방 경고' };
const MARK = /^(Rl)?Mark$/;
const HINT = { Hour: '어떤 소리로 울릴지는 차의 정각 알림이나 경고 소리에서 들어 보고 고릅니다', ZoomMap: '차에 Maps on cluster 앱이 있어야 나옵니다. 지도 맞추기(칼리브레이션)는 차의 기본설정 → 차량 설정 → 카메라 · 확대지도에서 합니다',
    Acc: '차의 순정 크루즈 표시가 나오는 자리입니다. 크루즈가 켜졌을 때 이 네모에 겹치는 기능을 잠시 숨깁니다. 자리와 크기는 모든 화면이 같이 쓰는 전역 설정이라 차의 기본설정 → 차량 설정 → HUD · 계기판 → 순정 ACC 자리에서 바꿉니다' };
const ACC_FIXED = '순정 ACC 자리는 전역 설정이라 차에서 바꿉니다';
function design(b) {
    const E = edit.e, now = E.design(), a = E.aux();
    const old = E.oldOn(), is = old ? 'd|old' : 'd';   // (1.61) the earlier drawings: the whole list in them
    if (!b.querySelector('#aux') || b.dataset.tab !== is) { b.dataset.tab = is; b.replaceChildren(el('div', { cls: 'h', text: 'HUD 모양' }), lever('구버전 그림', '모양을 새로 그리기 전의 그림으로 보여 줍니다. 안 바뀐 모양은 그대로입니다', old, (on) => E.setOld(on)), el('div', { cls: 'grid' }, E.designs().map((d) => { const i = el('i'); const x = el('button', { 'data-id': d.id, click: () => { E.setDesign(d.id); refresh(); } }, i, d.name); if (d.id === 'none') { i.className = 'only'; i.textContent = '기능만 표시'; } else setTimeout(() => picture(i, is + d.id + E.small, () => { const v = new Engine(null, E.small); v.setDesign(d.id); v.setOld(old); const c = v.values(); return Engine.thumb(c, E.small, false); }, E.small ? [155, 0, 565, 190, 858] : [8, 0, 554, 190, 562]), 0); return x; })), el('div', { id: 'aux' })); }
    b.querySelectorAll('.grid button').forEach((x) => { x.className = x.dataset.id === now ? 'on' : ''; });
    const box = b.querySelector('#aux'), more = E.music() ? el('div', { cls: 'note', text: '가사와 음악 화면은 표시 항목에서 고릅니다.' }) : null; if (a.none) { box.replaceChildren(...[more, el('div', { cls: 'note', text: now === 'none' ? '레이아웃 없이 표시 항목에서 켠 기능만 나옵니다. 기어나 RPM 같은 앱의 계기는 그리지 않습니다.' : '이 모양에는 부가정보가 없습니다.' })].filter(Boolean)); return; }
    const modes = [a.gauges ? ['gauges', '게이지'] : null, ['values', '글자'], ['off', '없음']].filter(Boolean);
    box.replaceChildren(...[more, el('div', { cls: 'h', text: '부가정보' + (a.mode === 'off' ? '' : ` (${a.most}개까지)`) }), el('div', { cls: 'seg', style: 'margin:0 0 10px' }, modes.map(([id, t]) => el('button', { text: t, cls: a.mode === id ? 'on' : '', click: () => { E.setAuxMode(id); refresh(); } }))), a.mode === 'off' ? null : el('div', { cls: 'chips' }, a.list.map((m) => el('button', { text: m.name, cls: a.items.includes(m.id) ? 'on' : '', click: () => { if (E.toggleAux(m.id)) refresh(); else say(a.items.includes(m.id) ? '하나는 있어야 합니다. 없애려면 없음을 고르세요' : a.most + '개까지 고를 수 있습니다'); } })))].filter(Boolean));
}

// ---- (1.19, the user, from a mock-up) shared with other drivers: a picture with a QR code, or the code alone (share.js)
const beside = (title, back) => { sub = back; return el('div', { cls: 'top' }, el('div', { cls: 'head' }, el('button', { text: '‹', 'aria-label': '뒤로', click: back }), el('b', { text: title }))); };
function poster(values, isSmall, code) {
    const q = Share.qr(code); if (!q) return null; const p = Share.plan(q.size), cv = document.createElement('canvas'), c = cv.getContext('2d'), side = (q.size + 8) * p.m; cv.width = p.W; cv.height = p.H; c.fillStyle = '#111417'; c.fillRect(0, 0, p.W, p.H);
    const src = flat(Engine.thumb(values, isSmall, true)), k = Math.min(980 / src.width, 520 / src.height), w = src.width * k, h = src.height * k; c.fillStyle = '#000'; c.fillRect(40, 40, 1000, 540); c.drawImage(src, 40 + (1000 - w) / 2, 40 + (540 - h) / 2, w, h); c.strokeStyle = '#3a4350'; c.lineWidth = 3; c.strokeRect(40, 40, 1000, 540);
    c.fillStyle = '#fff'; c.fillRect(p.x, p.y, side, side); c.fillStyle = '#000'; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) c.fillRect(p.x + (x + 4) * p.m, p.y + (y + 4) * p.m, p.m, p.m);
    const say1 = (t, x, y, size, col, bold) => { c.font = `${bold ? 700 : 400} ${size}px sans-serif`; c.fillStyle = col; c.fillText(t, x, y); }, X = p.beside ? p.x + side + 40 : 60, Y = p.beside ? 690 : p.y + side + 70, how = ['1. 이 사진을 저장', '2. 차에서 화면 받기, QR 찍기', '3. 저장한 사진 고르기', '앱: 꾸미기 > 공유받은 화면 넣기'];
    say1('HUD Redline', X, Y, 46, '#FF6674', true); say1(Engine.nameOf(values), X, Y + 62, 40, '#ECEEF1', true); say1(sizeName(isSmall) + '용', X, Y + 112, 30, '#A3ABB5'); const X2 = p.beside ? X : 560, Y2 = p.beside ? Y + 210 : Y - 10; say1('받는 방법', X2, Y2, 32, '#ECEEF1', true); how.forEach((t, i) => say1(t, X2, Y2 + 52 + i * 47, 30, '#C9CFD6'));
    return cv;
}
function showShare() {
    const values = edit.e.values(), isSmall = edit.s.small; if (values.hudDesign === 'rl-mypic') return say('내 GIF를 쓰는 모양은 공유할 수 없습니다'); const code = Share.encode(values, isSmall), cv = code && poster(values, isSmall, code), url = cv && cv.toDataURL('image/png'); if (!url) return say('사진을 만들지 못했습니다');
    const old = Phone.canShare && !Phone.canShare(); edit.e.select(null);
    turned(); root.replaceChildren(beside('화면 공유하기', () => { showEdit(); window.scrollTo(0, 0); }), el('img', { src: url, cls: 'poster', alt: 'HUD 그림과 QR 코드가 있는 공유할 사진' }), ...(old ? [] : [btn('사진 공유하기', () => { if (!Phone.share || !Phone.share(url.slice(url.indexOf(',') + 1))) say('사진을 저장하지 못했습니다. 폰의 저장 공간을 확인하세요'); }, 'go')]), btn('코드만 복사하기', () => { say(Phone.copy && Phone.copy(code) ? '코드를 복사했습니다. 붙여넣어 보내세요' : '복사하지 못했습니다'); }, old ? 'go' : ''),
        el('div', { cls: 'note', text: (old ? '사진 공유는 안드로이드 10부터 됩니다. ' : '사진은 갤러리에도 저장됩니다. ') + 'QR에는 HUD 모양, 켠 기능, 위치와 크기, 색만 들어갑니다. 화면 이름, 연락처, 메시지, 일정, 차 위치는 들어가지 않습니다.' })); window.scrollTo(0, 0);
}
const NO_CODE = { broken: '코드가 잘렸거나 손상되었습니다. 원본 사진이나 코드로 다시 해 보세요', design: '이 앱에 없는 HUD 모양입니다. 연결 탭에서 폰 앱을 업데이트한 뒤 다시 받으세요' };
function askReceive() {
    if (list.length >= MOST) return say(`${MOST}개가 꽉 찼습니다. 화면 하나를 길게 눌러 지우고 다시 누르세요`);
    withSize(() => ask('공유받은 화면 넣기', '카페에서 저장한 사진을 고르거나, 복사한 코드를 붙여넣으세요.', [['사진 고르기', pickPhoto, 'go'], ['코드 붙여넣기', () => { if (Phone.paste) Phone.paste(); }], ['취소', () => {}]]));
}
function pickPhoto() { if (Phone.pick) return void Phone.pick(); const f = el('input', { type: 'file', accept: 'image/*', style: 'display:none' }); f.addEventListener('change', () => { const x = f.files[0]; f.remove(); if (x) fromPhoto(x); }); document.body.append(f); f.click(); }
/** The code in a picture, looked for at a few sizes: a large photo is slow and no better, a small one has to stay as it is. */
async function codeIn(im) {
    const jsQR = require('jsqr'), most = Math.max(im.naturalWidth, im.naturalHeight); let seen = null;
    for (const side of [1200, 1800, 800, 2600]) {
        if (side > most && side !== 1200) continue; const k = Math.min(1, side / most), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k)); const c = cv.getContext('2d'); c.drawImage(im, 0, 0, cv.width, cv.height);
        const r = jsQR(c.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, { inversionAttempts: 'dontInvert' }); if (r) { seen = r.data; if (/#hr1\./.test(seen)) break; } await new Promise((ok) => setTimeout(ok, 0));
    }
    return seen;
}
async function fromPhoto(src) {
    say('사진에서 QR을 찾는 중입니다'); await new Promise((ok) => setTimeout(ok, 60)); let t = null; try { const im = new Image(); im.src = typeof src === 'string' ? src : URL.createObjectURL(src); await im.decode(); t = await codeIn(im); } catch (e) { return say('사진을 열지 못했습니다'); }
    if (!t) return say('사진에서 QR을 찾지 못했습니다. 원본 크기로 저장한 사진을 골라 주세요'); got(t, '이 QR은 HUD 화면이 아닙니다');
}
function got(text, none) { const g = Share.decode(text); if (g.error) return say(NO_CODE[g.error] || none); if (list.length >= MOST) return say('자리가 없습니다'); withSize((mine) => showGot(g, mine)); }
function showGot(g, mine) {
    if (edit) return; const busy = document.querySelector('.said'); if (busy) busy.remove(); const r = Share.forHud(g, mine), was = new Engine(r.values, mine), src = flat(was.draw()), on = was.features().filter((f) => f.on).map((f) => f.name.replace(/ 전체$/, '')), more = was.extras().filter((x) => x.on).map((x) => x.name), a = was.aux(); was.close();
    const line = (t, v) => (v ? el('div', { cls: 'fact' }, el('span', { text: t }), el('span', { text: v })) : null), name = el('input', { value: freeName('받은 화면'), maxlength: 24, 'aria-label': '화면 이름', enterkeyhint: 'done' }), pv = el('div', { cls: 'pv', role: 'img', 'aria-label': '받을 화면 미리보기' }, src); name.addEventListener('keydown', (e) => { if (e.key === 'Enter') name.blur(); }); src.style.cssText = 'position:static;display:block;width:100%';
    root.replaceChildren(...[beside('받기 전 미리 보기', showList), pv, r.same ? null : el('div', { cls: 'warn', text: `${sizeName(g.small)}에서 만든 화면입니다. 내 차는 ${sizeName(mine)}라서 모양과 켠 기능만 받고, 위치와 크기는 추천 배치로 맞췄습니다.` }), g.left ? el('div', { cls: 'warn', text: `다른 버전에서 만든 화면입니다. 이 앱이 모르는 것 ${g.left}개는 빼고 받습니다. 폰 앱을 업데이트한 뒤 받으면 그대로 나올 수 있습니다.` }) : null,
        line('모양', [Engine.nameOf(r.values)].concat(more).join(' · ')), line('부가정보', a.none || a.mode === 'off' ? '' : a.items.map((i) => (a.list.find((m) => m.id === i) || {}).name).filter(Boolean).join(', ')), line('켠 기능', on.join(', ') || '없음'), el('div', { cls: 'head', style: 'margin-top:14px' }, name),
        btn('내 목록에 저장', () => { if (list.length >= MOST) return say('자리가 없습니다'); const s = { id: newId(), name: (name.value.trim() || '받은 화면').slice(0, 24), small: mine, savedAt: Date.now(), values: r.values }; list.push(s); if (!store()) { list.pop(); return say('저장하지 못했습니다. 폰의 저장 공간을 확인하세요'); } showList(); say(link === 'on' ? '저장했습니다. 차에서 "화면 받기"를 누르세요' : '저장했습니다'); }, 'go'), el('div', { cls: 'note', text: '새 화면으로 따로 저장합니다. 내가 만든 화면과 지금 차 화면은 바뀌지 않습니다.' })].filter(Boolean)); window.scrollTo(0, 0);
}

// ---- from the phone app
/** A picture was chosen: served by the phone app as this file (Decorate.java). */
let picks = 0; window.fromPicture = () => { if (!edit) fromPhoto('picked?' + ++picks); };
/** The clipboard's text, after 코드 붙여넣기. */
window.fromClipboard = (t) => { if (!edit) got(t, '복사한 코드가 없습니다. 받은 코드를 먼저 복사하세요'); };
window.fromPhone = (t) => { let v = {}; try { v = typeof t === 'string' ? JSON.parse(t) : t; } catch (e) { return; } link = v.link || 'off'; if ('car' in v) { car = v.car && v.car.values ? v.car : null; if (car) { const d = typeof car.diesel === 'boolean' ? car.diesel : diesel, other = d !== diesel; if (other) { isDiesel(d); thumbs.clear(); } if (other || small !== car.small) { small = car.small; store(); } const at = accOf(car), moved = JSON.stringify(at) !== JSON.stringify(acc); if (moved) { acc = at; store(); if (edit) showAcc(); } if ((other || moved) && edit && !sub) refresh(); } } if (!edit && !sub) { const b = document.getElementById('take'); if (b) b.disabled = list.length >= MOST || !car; showState(); } };
/** The back key: true when it was used here. */
window.goBack = () => { if (asking) { closeAsk(); return true; } if (sub) { sub(); return true; } if (wide && laid) { lay(false); return true; } if (edit) { leave(); return true; } return false; };
/** (1.29, the user: "a press lays it down and brings it back, with the phone's auto-rotate off too") the phone app turns the
 *  display itself: true on its side, false upright, null as the phone does it again (a screen no longer open). */
const canTurn = () => !!Phone.turn && Math.min(window.screen.width, window.screen.height) < 600;
let turnedTo = null;
function lay(side) { if (!canTurn() || side === null && turnedTo === null) return; turnedTo = side; laid = side === true; Phone.turn(side === null ? 0 : side ? 1 : 2); }
/** (1.23, the user, from a mock-up) the phone turned on its side while a screen is open: the HUD's picture alone, as large as it
 *  goes, without this app's bars and the phone's, under it one row to size and move (1.25); upright again: as before. By the phone's own size, since the keyboard also
 *  makes the page low; not on a tablet, which has room for both. */
function turned() {
    if (window.screen.height > window.screen.width) laid = false; if (!edit || sub) lay(null);
    const on = !!edit && !sub && !asking && window.screen.width > window.screen.height && window.screen.height < 600 && window.innerWidth > window.innerHeight; if (on === wide) return; if (on) wideY = window.scrollY;
    wide = on; document.documentElement.classList.toggle('wide', on); if (document.activeElement) document.activeElement.blur(); if (Phone.full) Phone.full(on); if (edit && !sub) { refresh(); if (!on) window.scrollTo(0, wideY); }
}
window.addEventListener('resize', () => { turned(); if (edit && !sub) draw(); }); window.addEventListener('orientationchange', () => setTimeout(turned, 300));
load(); showList(); if (Phone.ready) Phone.ready();
window.TEST = { Engine, Share, codeIn, got, get edit() { return edit; }, get list() { return list; } };
