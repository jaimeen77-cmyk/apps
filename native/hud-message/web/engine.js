'use strict';
// The phone app's Decorate tab (1.13): one HUD screen being made, drawn and changed with the car app's own code
// (apps/cluster_redline, bundled by build.sh as car/...), so that the picture and the rules are the car's.
const D = require('car/display-config'), P = require('car/policy'), RL = require('car/redline-hud'), AB = require('car/arrange-boxes'), O = require('car/outputs'), PS = require('car/phone-screens'), BF = require('car/bc-features');
const compose = require('car/hud-compose'), { SettingsPage } = require('car/settings-ui'), { tr } = require('car/strings'), small = require('car/small-hud'), SP = require('car/spread');
const spec = require('car/kit/app-spec.json'), schema = spec.settings;
const defaultOf = (k) => { const s = schema.find((x) => x.key === k); return s && s.default !== undefined ? s.default : P.DEFAULTS[k]; };
const KEYS = PS.keys(schema, P.DEFAULTS), CHOICES = PS.choicesOf(schema), JAM = { 'jam-bar': 'Jam top alert bar', 'jam-circle': 'Jam circle alert' };
// layouts that need what a phone cannot give or that show nothing of their own here
const NOT_HERE = ['car', 'guide'];
// in a screen only when set in it
const ASIDE = PS.LIMITS.concat('arrangeWas');
// (1.58, the user) one place for the whole car, set in the car: shown here where the car has it, not moved nor sized
const FIXED = ['Acc'];
// (1.23, the user: "what I set stays when another one is opened or added") the features' settings, the same in every saved
// screen; the layout, its readouts, the places and the sizes stay each screen's own
const COMMON = BF.keys(schema, P.DEFAULTS).filter((k) => !PS.isPlace(k)).concat('arrangeWas');
// a first screen: easy to read, few parts
const FIRST = { hudDesign: 'rl-standard', hudHeadway: 'simple', hudTrafficLight: 'off', hudWeather: 'always', hudCarAlerts: 'all', hudDoorAlert: 'on' };
// the overlays' client: keeps the pictures, says which changed
class Layers {
    constructor() { this.l = new Map(); this.n = 0; }
    image(o) { const id = ++this.n; this.l.set(id, Object.assign({ v: 0 }, o)); return id; }
    pixels(ref, a, b) { const l = this.l.get(ref); if (l && b) { l.b = Uint8ClampedArray.from(b); l.v++; } }
    set(ref, o) { const l = this.l.get(ref); if (l) Object.assign(l, o); }
    drop(ref) { this.l.delete(ref); }
    list() { return Array.from(this.l.values()).filter((l) => l.visible && l.b); }
}
// each feature drawn over the HUD with its sample, as the car's own arrange screen shows it: what a feature is, whether it is on
const OVERLAYS = [
    ['Headway', 'headway-overlay', 'HeadwayOverlay', (c) => c.hudHeadway !== 'off', (o, c, on) => o.tick(null, c, c.hudHeadway === 'simple' ? 'simple' : 'detail', on)],
    ['Light', 'light-overlay', 'LightOverlay', (c) => c.hudTrafficLight !== 'off', (o, c, on) => o.tick(null, c, on)],
    ['Weather', 'weather-overlay', 'WeatherOverlay', (c) => c.hudWeather !== 'off', (o, c, on) => o.tick(null, c, on)],
    ['Danger', 'danger-hud', 'DangerOverlay', (c) => require('car/danger-hud').anyOn(c), (o, c, on) => o.tick([], c, on, 0)],
    ['Music', 'music-overlay', 'MusicOverlay', (c) => c.hudMusic !== 'off', (o, c, on) => o.tick(null, c, on ? require('car/music-draw').sample() : null, 0)],
    ['Pdc', 'pdc-overlay', 'PdcOverlay', (c) => c.hudPdc === 'on', (o, c, on) => o.tick(null, c, on)],
    ['ZoomMap', 'zoom-map', 'Preview', (c) => c.hudZoomMap === 'on', (o, c, on) => o.tick(null, c, on)],
    ['Launch', 'launch-overlay', 'LaunchOverlay', (c) => c.hudLaunch === 'on', (o, c, on) => o.tick(null, c, on)],
    ['LaneLines', 'lane-lines', 'LaneOverlay', (c) => c.hudLaneLines === 'on', (o, c, on) => o.tick(null, c, on, null, 0)],
    ['Door', 'door-alert', 'DoorOverlay', (c) => c.hudDoorAlert !== 'off', (o, c, on) => o.tick(on ? require('car/door-alert').SAMPLE : null, c)],
    ['Turn', 'turn-overlay', 'TurnOverlay', (c) => c.hudTurnSignals === 'on', (o, c, on) => (on ? o.tick(0, c, null, true) : o.hide())],
    ['Blind', 'blind-spot-overlay', 'BlindSpotOverlay', (c) => c.hudTurnBlindSpot === 'on', (o, c, on) => o.tick(c, null, null, on)],
    ['CarAlert', 'alert-overlay', 'AlertOverlay', (c) => c.hudCarAlerts !== 'off', (o, c, on) => o.tick(c, on ? Object.assign({ preview: true }, require('car/vehicle-alerts').SAMPLE) : null)],
];
const FILES = { 'zoom-map': () => require('car/zoom-map'), 'headway-overlay': () => require('car/headway-overlay'), 'light-overlay': () => require('car/light-overlay'), 'weather-overlay': () => require('car/weather-overlay'), 'danger-hud': () => require('car/danger-hud'), 'music-overlay': () => require('car/music-overlay'), 'pdc-overlay': () => require('car/pdc-overlay'),
    'launch-overlay': () => require('car/launch-overlay'), 'lane-lines': () => require('car/lane-lines'), 'door-alert': () => require('car/door-alert'), 'turn-overlay': () => require('car/turn-overlay'), 'blind-spot-overlay': () => require('car/blind-spot-overlay'), 'alert-overlay': () => require('car/alert-overlay') };
// what the phone's list calls them, in its order; big: covers much of the HUD and shows only at times, so only while it is chosen
const FEATURES = [['Direction'], ['Text'], ['Lanes'], ['Dest'], ['Light'], ['ZoomMap'], ['Danger'], ['CarAlert'], ['Door'], ['Turn', 'TurnLeft', 'TurnRight'], ['Blind', 'BlindLeft', 'BlindRight'], ['Headway'], ['LaneLines'], ['Acc'], ['Pdc'], ['Launch'], ['Weather'], ['Music'], ['Kakao'], ['Sms'], ['Tel']];
// (1.28, the user) by kind, as the car's HUD arrangement: a heading over the first of each
const HEADS = { Direction: '길안내', Danger: '위험 알림', Turn: '주행 보조', Launch: '그 외' };
const WORDS = [['cover', '작은 그림 + 가사 두 줄'], ['big', '가사 한 줄 + 제목'], ['lines', '가사 세 줄'], ['only', '가사만 아주 크게']], NO_WORDS = [['title', '그림 + 제목'], ['full', '그림 전체']], WITHOUT = [['title', '그림 + 제목'], ['full', '그림 전체'], ['name', '제목만']], TINTS = [['off', '끔'], ['line', '진행 줄'], ['words', '진행 줄 + 가사']];
const GROUPS = { Danger: ['Danger'], Guide: ['Direction', 'Text', 'Lanes', 'Dest', 'Light'] };
/** How far a point is from a rectangle, 0 in it. */
const off = (r, x, y) => Math.max(r.x - x, x - r.x - r.w, r.y - y, y - r.y - r.h, 0);
const BIG = ['Pdc', 'Kakao', 'Sms', 'Tel', 'Door', 'Launch', 'CarAlert', 'Danger', 'Acc', 'Dest'];
const COLOURS = { Headway: 'hudHeadwayColor', Turn: 'hudTurnColor', TurnLeft: 'hudTurnColor', TurnRight: 'hudTurnColor', Blind: 'hudTurnBlindColor', BlindLeft: 'hudTurnBlindColor', BlindRight: 'hudTurnBlindColor', Direction: 'navColor', Text: 'navTextColor' };
const COLOUR_NAMES = { blue: '파랑', white: '흰색', green: '초록', orange: '주황', lime: '형광' };
const coloursOf = (k) => k === 'hudHeadwayColor' || k === 'hudTurnBlindColor' ? { blue: '#3d9bff', white: '#f4f7fb' } : k === 'hudTurnColor' ? D.TURN_COLORS : D.NAV_COLORS;
const WHOLE = 'l:Whole';   // all parts of a design at once (Engine.whole)
class Engine {
    constructor(values, isSmall, onChange) {
        this.changed = onChange || (() => {}); this.small = !!isSmall; D.setSmallHud(this.small); this.v = {}; schema.forEach((s) => { this.v[s.key] = s.default; });
        this.v.hudMsg = 'on'; this.v.driveLock = 'off'; Object.assign(this.v, values || Object.assign(PS.valuesOf(KEYS, () => undefined, defaultOf), FIRST)); if (!values) ASIDE.forEach((k) => { delete this.v[k]; }); PS.ACC.forEach((k) => { delete this.v[k]; }); this.v.allHudOutput = 'redline'; this.v.hudAnimation = 'on';
        const self = this, settings = { schema, get: (k) => self.v[k], set: (k, x) => { self.v[k] = x; }, setMany: (o) => { Object.assign(self.v, o); }, onChange() {} };
        this.page = new SettingsPage(settings, () => {}, spec.version); this.page.selectTab(0); this.page.open = 'place'; this.page.placeDisplay = 'hud'; this.page.placeMode = 'off'; this.page.openPlace(null);
        this.layers = new Layers(); this.over = OVERLAYS.map(([id, file, cls, on, tick]) => { const c = new Layers(); return { id, on, tick, c, o: new (FILES[file]()[cls])(c) }; });
        this.car = null; this.sel = null; this.many = null; this.history = []; this.faceKey = null; this.face = null;
    }
    close() { D.setSmallHud(false); }
    config() { return this.page.configNow(); }
    /** The car's own stock ACC area (its settings, null: not known yet), as large a HUD as this one. */
    carAcc(v) { PS.ACC.forEach((k) => { if (v && typeof v[k] === 'number' && isFinite(v[k])) this.v[k] = v[k]; else delete this.v[k]; }); }
    fixed(c) { return !!c && c.feature && FIXED.includes(c.key); }
    /** The features' limits only when set here: else the car keeps the ones set in the car. The stock ACC area never. */
    values() { const o = PS.valuesOf(KEYS, (k) => this.v[k], defaultOf); PS.ACC.forEach((k) => { delete o[k]; }); PS.LIMITS.forEach((k) => { if (this.v[k] === undefined) delete o[k]; }); o.arrangeWas = PS.wasOf(o.arrangeWas); if (!o.arrangeWas || o.arrangeWas === '{}') delete o.arrangeWas; return o; }
    /** Undo goes back one change; a drag or a slider is one. */
    mark(tag) { if (this.inOne) return; const t = JSON.stringify(this.values()); if (tag && this.tag === tag && this.history.length) return; this.tag = tag || null; this.history.push(t); if (this.history.length > 40) this.history.shift(); }
    settle() { if (this.inOne) return; this.tag = null; if (this.history.length && this.history[this.history.length - 1] === JSON.stringify(this.values())) this.history.pop(); }
    undo() { const t = this.history.pop(); this.tag = null; if (!t) return false; ASIDE.forEach((k) => { delete this.v[k]; }); Object.assign(this.v, JSON.parse(t)); if (!this.part(this.sel)) this.sel = null; if (this.many) this.many = this.chosen().map((c) => c.id); return true; }
    // ---- the layout
    designs() { const cfg = this.config(); return ['none'].concat(Object.keys(JAM), RL.stylesFor('hud', cfg).filter((s) => s !== 'none')).filter((s) => !NOT_HERE.includes(s)).map((s) => ({ id: s, name: tr(JAM[s] || RL.NAMES[s]) })); }
    design() { const c = this.config(); return RL.active(c, 'hud') ? RL.style(c, 'hud') : c.hudAlertStyle === 'circle' ? 'jam-circle' : 'jam-bar'; }
    setDesign(s) {
        this.mark(); const own = !!JAM[s], v = this.page.designSwitch(own ? 'own' : 'rl-' + s, 'hud'); if (own) v.hudAlertStyle = s === 'jam-circle' ? 'circle' : 'bar'; Object.assign(this.v, v);
        if (s === 'arnav') { const a = D.auxConfig(this.v.hudAuxConfig); if (a.mode === 'gauges') this.v.hudAuxConfig = JSON.stringify({ mode: 'values', items: a.items }); } this.sel = null; this.settle();
    }
    static nameOf(values) { const c = P.settings(values); return tr(RL.active(c, 'hud') ? RL.NAMES[RL.style(c, 'hud')] : JAM[c.hudAlertStyle === 'circle' ? 'jam-circle' : 'jam-bar']); }
    // the readouts: which, and as gauges or text
    aux() { const c = this.config(), a = D.auxConfig(c.hudAuxConfig), st = this.design(), plain = st === 'arnav' || st === 'music'; return { mode: a.mode, items: a.items.slice(), none: !!RL.ELEMENTS[st] && !RL.ELEMENTS[st].some((x) => /^read/.test(x)), most: a.mode === 'gauges' ? 2 : 4, gauges: !plain, list: D.metricsNow().filter((m) => a.mode === 'gauges' ? !(D.NO_SCALE.includes(m) && RL.VERTICAL_GAUGES.includes(st)) : !D.GAUGE_ONLY.includes(m)).map((id) => ({ id, name: tr(D.LABELS[id]) })) }; }
    setAuxMode(mode) { const a = this.aux(); this.mark(); let items = a.items.filter((m) => mode === 'gauges' || !D.GAUGE_ONLY.includes(m)); if (mode === 'gauges') items = items.slice(0, 2); if (mode !== 'off' && !items.length) items = ['oil']; this.v.hudAuxConfig = JSON.stringify({ mode, items: mode === 'off' ? [] : items }); this.sel = null; this.settle(); }
    toggleAux(id) { const a = this.aux(), i = a.items.indexOf(id); if (i < 0 && a.items.length >= a.most) return false; if (i >= 0 && a.items.length === 1) return false; this.mark(); if (i >= 0) a.items.splice(i, 1); else a.items.push(id); this.v.hudAuxConfig = JSON.stringify({ mode: a.mode, items: a.items }); this.sel = null; this.settle(); return true; }
    // ---- (1.29, the user) the music layout's lyrics and look, as in the car's list of looks (settings-ui.js MUSIC_LOOKS)
    /** null on the other layouts. looks: with the lyrics or without, as they are now. */
    music() { const c = this.config(); if (this.design() !== 'music') return null; const words = !!WORDS.find((x) => x[0] === c.musicLook), list = (l) => l.map(([id, name]) => ({ id, name })); return { words, look: c.musicLook, looks: list(words ? WORDS : NO_WORDS), none: c.musicNone, nones: list(WITHOUT), tint: c.musicTint, tints: c.musicLook === 'full' ? [] : list(TINTS) }; }
    /** The lyrics on again: the look they had here last. */
    setWords(on) { const m = this.music(); if (!m || m.words === on) return; const was = this.wasLook; this.wasLook = m.look; this.put({ musicLook: (on ? WORDS : NO_WORDS).some((x) => x[0] === was) ? was : on ? 'cover' : 'title' }); }
    // ---- the parts
    chips() {
        const cfg = this.config(), { face, feat } = this.page.arrangeChips(cfg), name = (c) => tr(c.p.kind === 'nav' && c.p.key === 'Text' ? 'Navigation text' : c.p.label);
        return face.concat(feat).map((c) => ({ id: (c.kind ? 'f:' : 'l:') + c.p.key, key: c.p.key, name: name(c), feature: !!c.kind && c.p.kind !== 'arnav', on: this.page.arrangeOn(cfg, c.p, c.kind), chip: c }))
            .filter((c) => c.on || c.key !== 'RlMark' && c.key !== 'Mark');   // (1.28) the M mark switched off is in the car's row; here its own '+' button (setExtra)
    }
    part(id) { return id === WHOLE ? this.whole() : id ? this.chips().find((c) => c.id === id) || null : null; }
    /** (the user: "the bar and the circle alert have no whole layout to choose") the app's own two designs have no part that is the whole, as
     *  a Redline layout's first one is: all of their parts that are on, chosen together as with the car's Whole layout button. */
    whole() { return RL.active(this.config(), 'hud') ? null : { id: WHOLE, key: 'Whole', name: tr('Whole layout'), feature: false, on: true, whole: true, chip: { p: { key: 'Whole' }, kind: null, i: 0 } }; }
    wholeParts() { return this.layoutParts().filter((c) => c.on); }
    /** Those not on the HUD now (the readouts off) go along, as in the car: in their place when they are on again. */
    wholeRest() { const l = this.wholeParts().map((c) => c.key); return D.partsFor('hud', this.config()).map((p) => p.key).filter((k) => !l.includes(k)); }
    features() { const all = this.chips().filter((c) => c.feature), out = []; FEATURES.forEach((f) => { const c = all.find((x) => x.key === f[0]); if (c) out.push(c); }); all.forEach((c) => { if (!FEATURES.some((f) => f.includes(c.key))) out.push(c); }); return out; }
    /** The left and the right of a feature with two sides that is on (the turn signals, the blind spot signs), else none. */
    sides(f) { const l = f.on && FEATURES.find((x) => x[0] === f.key && x.length > 1); return l ? this.chips().filter((c) => c.feature && l.indexOf(c.key) > 0) : []; }
    /** (1.29, the user: "the three move the very same thing") KakaoTalk, texts and calls have one place: one button for those that
     *  are on, named after them, wherever a part is moved. Their switches stay apart (items). */
    messages() { return this.features().filter((f) => f.chip.p.kind === 'msg' && f.on); }
    nameOf(c) { const l = c && c.chip.p.kind === 'msg' && c.on ? this.messages() : []; return l.length ? l.map((f) => f.name).join('·') : c ? c.name : ''; }
    movable() { const l = this.messages(), one = l.find((f) => f.id === this.sel) || l[0]; return this.features().filter((f) => f.on && (f.chip.p.kind !== 'msg' || f.id === one.id)); }
    /** One moved alone off; the messages all. */
    turnOff(c) { if (c.chip.p.kind === 'msg') this.once(() => this.messages().forEach((f) => this.toggle(f.id, false))); else this.toggle(c.id, false); this.sel = null; }
    layoutParts() { return this.chips().filter((c) => !c.feature); }
    // ---- (1.15, the user: "no M mark to add or move on the phone, no nixie digits") the car's layout picker's switches; (1.61) the earlier drawings too
    /** [{id, name, on}]; the M mark, on, is a part of the layout (moved and sized), the nixie digits and the earlier drawings only a look. */
    extras() { const c = this.config(); if (this.design() === 'none') return []; return [{ id: 'mark', name: tr('M mark'), on: D.markOn(c, 'hud') }].concat(c.hudDesign === 'rl-music' ? [] : [{ id: 'nixie', name: tr('Nixie digits'), on: D.nixieOn(c) }], [{ id: 'old', name: tr('Earlier look'), on: D.oldOn(c, 'hud') }]); }
    /** The M mark switched on is chosen, ready to be moved. */
    setExtra(id, on) { const x = this.extras().find((e) => e.id === id); if (!x || x.on === on) return; this.mark(); this.v[{ mark: 'hudRlMarkHidden', nixie: 'hudRlNixieHidden', old: 'hudRlOldHidden' }[id]] = !on; if (id === 'mark') { const m = this.markPart(); this.select(m && m.on ? m.id : null); } this.settle(); }
    /** (1.61) the earlier drawings, whatever the layout: the design tab's switch. */
    oldOn() { return D.oldOn(this.config(), 'hud'); }
    setOld(on) { if (this.oldOn() === on) return; this.mark(); this.v.hudRlOldHidden = !on; this.settle(); }
    /** (1.59, the user: "on and off for the layouts' parts too, in the app as well") the parts of the layout in use, each with its switch: not the
     *  whole layout, nor the M mark (extras). AR navigation's arrow is the layout itself. */
    faceParts() { return this.design() === 'none' ? [] : this.layoutParts().filter((c) => !c.chip.p.uniform && c.key !== 'RlMark' && c.key !== 'Mark' && c.key !== 'ArNav'); }
    canSwitch(c) { return !!c && this.faceParts().some((x) => x.id === c.id); }
    markPart() { return this.layoutParts().find((c) => c.key === 'RlMark' || c.key === 'Mark') || null; }
    /** held: chosen on purpose (in the list, or by a second tap), so what lies on it does not take the finger from it (grab). */
    select(id, held) { const c = this.part(id); this.sel = c ? c.id : null; this.held = held !== false; if (c) { this.page.layoutKind = c.chip.kind; this.page.layoutSelected = new Set(c.whole ? this.wholeParts().map((x) => x.key).concat(this.wholeRest()) : [c.key]); this.page.layoutPart = c.chip.i; this.page.sizeAxis = 'both'; this.page.arrangeReset = null; this.page.layoutNote = null; } return c; }
    /** Where a part is on the HUD picture: rectangles. */
    rects(c, cfg) {
        cfg = cfg || this.config(); if (!c) return []; const p = c.chip.p;
        if (c.whole) { const l = [].concat(...this.wholeParts().map((x) => this.rects(x, cfg))); if (!l.length) return []; const x = Math.min(...l.map((r) => r.x)), y = Math.min(...l.map((r) => r.y)); return [{ x, y, w: Math.max(...l.map((r) => r.x + r.w)) - x, h: Math.max(...l.map((r) => r.y + r.h)) - y }]; }
        if (c.chip.kind || p.kind === 'arnav') return [].concat(AB.rectOf(cfg, p.kind, p.key) || []);
        if (cfg.hudRpmGaugeHidden && p.key !== 'RpmGauge' && RL.active(cfg, 'hud')) return [];
        if (!RL.active(cfg, 'hud')) return SP.ownRects(cfg, p.key);
        if (cfg.hudDesign === 'rl-arnav' && p.key === 'RpmGauge') return [].concat(AB.rectOf(cfg, 'arnav', 'ArNav') || []);
        return [this.page.rlRect(cfg, p)];
    }
    /** About where the car shows its own things, never drawn over by choice: from photos (spread.js), another car can differ a little.
     *  Its cruise control: the car's stock ACC area, the very box of the ACC give way (1.58); measured on the usual HUD only. */
    stock() {
        return [Object.assign({ name: '표지' }, SP.stockSign()), Object.assign({ name: '순정 속도' }, SP.stockSpeed())].concat(this.small ? [] : [Object.assign({ name: '순정 ACC' }, D.accRect(this.config()))]);
    }
    /** Why the last size did not go further, in the car's words. */
    why() { if (this.many) return this.stop || ''; const n = this.page.layoutNote; return n ? tr(n.text) : ''; }
    /** All that lies at a point of the HUD: { c, a: its area, out: only near it, d: from its middle }. Both sides of a feature
     *  are for the list only; so is AR navigation's whole layout, the very box of its road. */
    under(x, y) {
        const cfg = this.config(), pad = 8, shown = this.shown(cfg), l = this.chips(), road = l.some((c) => c.key === 'ArNav' && c.on), out = [];
        l.forEach((c) => { if (!c.on || c.feature && !shown(c.key) || c.key === 'Turn' || c.key === 'Blind' || c.key === 'RpmGauge' && road) return; this.rects(c, cfg).forEach((r) => { if (off(r, x, y) <= pad) out.push({ c, a: r.w * r.h, out: off(r, x, y) > 0, d: Math.hypot((x - r.x - r.w / 2) / r.w, (y - r.y - r.h / 2) / r.h) }); }); });
        return out;
    }
    /** The one a finger means: one the point is in before one only near it, the smaller one; of two about as large
     *  (readouts close together), the one whose middle is nearer. */
    at(x, y) { let b = null; this.under(x, y).forEach((n) => { if (!b || (n.out !== b.out ? b.out : n.a * 1.5 < b.a || n.a < b.a * 1.5 && n.d < b.d)) b = n; }); return b && b.c; }
    /** What a finger coming down takes: what lies there, also on a larger one that is chosen (1.16, the user: "what lies in the
     *  large AR box always gets the whole chosen"). The chosen one keeps it a little beside it too, it may be small, and
     *  anywhere in it when it is held. */
    grab(x, y) {
        const c = this.part(this.sel), hit = this.at(x, y); if (!c || !c.on || !hit || hit.id === c.id) { return hit || (c && c.on && this.near(c, x, y) <= 14 ? c : null); }
        const near = this.near(c, x, y); return near > 14 || (near || !this.held) && !this.near(hit, x, y) ? hit : c;
    }
    near(c, x, y) { return Math.min(...this.rects(c).map((r) => off(r, x, y))); }
    /** What a tap on the chosen part chooses: the next one lying there, from the one a finger means to the largest, and round again. */
    tapped(x, y) {
        const hit = this.at(x, y), l = this.under(x, y).filter((n) => !n.out && n.c !== hit).sort((a, b) => a.a - b.a).map((n) => n.c.id), ids = (hit ? [hit.id] : []).concat(l).filter((id, i, a) => a.indexOf(id) === i), next = ids[(ids.indexOf(this.sel) + 1) % ids.length];
        return next && next !== this.sel ? this.part(next) : null;
    }
    keysOf(c) { if (c.whole) c = this.wholeParts()[0]; const pre = c.chip.kind || c.chip.p.kind === 'arnav' ? c.chip.p.prefix : 'hud' + c.key; return [pre + 'OffsetX', pre + 'OffsetY']; }
    /** Dragged: from (the places as the finger came down) moved by dx, dy on the HUD, held inside it. */
    dragStart() { if (this.many) { const g = this.groupStart(); if (g) this.mark(); return g; } const c = this.part(this.sel); if (!c || !c.on || this.fixed(c)) return null; if (c.whole) { const g = this.groupStart(); if (g) this.mark(); return g; } const s = this.startOf(c, this.config()); if (s) this.mark(); return s; }
    startOf(c, cfg) { const k = this.keysOf(c), at = this.rects(c, cfg)[0]; if (!at) return null;
        const probe = (key, ax) => { for (const d of [24, -24]) { const r = this.rects(c, Object.assign({}, cfg, { [key]: (cfg[key] || 0) + d }))[0], f = r ? (r[ax] - at[ax]) / d : 0; if (f > 0.05) return f; } return 1; };
        return { c, k, x0: cfg[k[0]] || 0, y0: cfg[k[1]] || 0, fx: probe(k[0], 'x'), fy: probe(k[1], 'y') }; }
    drag(s, dx, dy) {
        if (s.l) return this.groupMove(s, dx, dy);
        const cl = (v) => Math.max(-1000, Math.min(1000, Math.round(v))), V = D.HUD_VIEW, cfg = this.config(), c = Object.assign({}, cfg, { [s.k[0]]: cl(s.x0 + dx / s.fx), [s.k[1]]: cl(s.y0 + dy / s.fy) });
        // not past what the windscreen shows; the car holds it at the picture's edge itself
        const rs = this.rects(s.c, c), x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y)), x2 = Math.max(...rs.map((r) => r.x + r.w)), y2 = Math.max(...rs.map((r) => r.y + r.h)), over = (a, b, lo, hi) => b - a > hi - lo ? 0 : a < lo ? lo - a : b > hi ? hi - b : 0;
        const ox = over(x, x2, V.x, V.x + V.w), oy = over(y, y2, V.y, V.y + V.h); this.v[s.k[0]] = cl(c[s.k[0]] + ox / s.fx); this.v[s.k[1]] = cl(c[s.k[1]] + oy / s.fy);
    }
    // ---- (1.29, the user, from a mock-up) several parts chosen together and moved as one, the distances between them kept
    /** Begun with the part that is chosen, if it can be moved; ended, a single one left stays chosen. */
    several(on, id) { if (!!this.many === on) return; if (on) { const c = this.part(id || this.sel); this.many = []; this.sel = null; if (c) this.pick(c.id); } else { const l = this.many; this.many = null; this.select(l.length === 1 ? l[0] : null); } }
    chosen() { return (this.many || []).map((id) => this.part(id)).filter((c) => c && c.on); }
    has(c) { if (c.whole) return !!this.many && this.wholeParts().every((x) => !this.rects(x).length || this.many.includes(x.id)); return !!this.many && (this.many.includes(c.id) || c.chip.p.kind === 'msg' && this.chosen().some((x) => x.chip.p.kind === 'msg')); }
    /** In or out of the chosen ones. {ok: false}: it is off, or not on the HUD; out: the names of those it replaces, since they move with it anyway. */
    pick(id) {
        const c = this.part(id); if (!c) return { ok: false, out: [] };
        // the whole: every part of the layout in, or all of them out
        if (c.whole) { const l = this.wholeParts().filter((x) => this.rects(x).length).map((x) => x.id), all = this.has(c); this.many = this.many.filter((x) => !l.includes(x)).concat(all ? [] : l); return { ok: true, out: [] }; }
        const msg = c.chip.p.kind === 'msg';
        if (this.has(c)) { this.many = this.many.filter((x) => x !== id && !(msg && this.part(x).chip.p.kind === 'msg')); return { ok: true, out: [] }; }
        if (!c.on || !this.rects(c).length || this.fixed(c)) return { ok: false, out: [], fixed: this.fixed(c) };
        const out = this.chosen().filter((x) => this.together(c, x) || this.together(x, c)); this.many = this.many.filter((x) => !out.some((o) => o.id === x)).concat(id); return { ok: true, out: out.map((x) => this.nameOf(x)) };
    }
    /** Whether moving a moves b too: a whole and its parts, both sides and one of them. */
    together(a, b) {
        const cfg = this.config(), was = this.rects(b, cfg);
        return this.keysOf(a).some((k) => [40, -40].some((d) => this.rects(b, Object.assign({}, cfg, { [k]: (cfg[k] || 0) + d })).some((r, i) => was[i] && (Math.abs(r.x - was[i].x) > 1 || Math.abs(r.y - was[i].y) > 1))));
    }
    /** As dragStart and drag: from the places at the start, all moved by the same way on the HUD, held where the first one meets its edge. */
    groupStart() {
        const cfg = this.config(), l = (this.many ? this.chosen() : this.wholeParts()).map((c) => Object.assign({ at: this.rects(c, cfg) }, this.startOf(c, cfg))).filter((s) => s.at.length); if (!l.length) return null;
        const none = this.many ? [] : this.wholeRest().map((key) => { const k = ['hud' + key + 'OffsetX', 'hud' + key + 'OffsetY']; return { k, x0: cfg[k[0]] || 0, y0: cfg[k[1]] || 0 }; }); const all = [].concat(...l.map((s) => s.at));
        return { l, none, x: Math.min(...all.map((r) => r.x)), y: Math.min(...all.map((r) => r.y)), x2: Math.max(...all.map((r) => r.x + r.w)), y2: Math.max(...all.map((r) => r.y + r.h)), dx: 0, dy: 0 };
    }
    groupMove(g, dx, dy) {
        const V = D.HUD_VIEW, hold = (d, a, b, lo, hi) => Math.max(Math.min(0, lo - a), Math.min(Math.max(0, hi - b), d)); g.dx = hold(dx, g.x, g.x2, V.x, V.x + V.w); g.dy = hold(dy, g.y, g.y2, V.y, V.y + V.h);
        const base = this.config(), at = (s, i, ax, v) => { const r = this.rects(s.c, Object.assign({}, base, { [s.k[i]]: v }))[0]; return r ? r[ax] - s.at[0][ax] : 0; };
        // a part of a scaled layout moves by another measure than its number: corrected until it has gone as far as the others
        const put = (s, i, ax, d, from, f) => { let v = Math.round(from + d / f), went = at(s, i, ax, v); for (let n = 0; n < 4; n++) { const by = Math.round((d - went) / f); if (!by || Math.abs(v + by) > 1000) break; v += by; went = at(s, i, ax, v); } v = Math.max(-1000, Math.min(1000, v)); this.v[s.k[i]] = v; return Math.abs(d - went) > 0.5 && Math.abs(at(s, i, ax, v + Math.sign(d) * 8) - went) < 0.5 ? went : null; };
        // the car holds a layout's part at an edge of its own: then none goes further than that one
        [['x', 'dx', 'x0', 'fx'], ['y', 'dy', 'y0', 'fy']].forEach(([ax, way, from, f], i) => { for (let n = 0; n < 3; n++) { const d = g[way], stop = g.l.map((s) => put(s, i, ax, d, s[from], s[f])).filter((w) => w !== null); if (!stop.length) break; const least = stop.reduce((a, b) => (Math.abs(b) < Math.abs(a) ? b : a)); g[way] = least * d > 0 ? least : 0; } });
        g.none.forEach((s) => { this.v[s.k[0]] = Math.round(s.x0 + g.dx); this.v[s.k[1]] = Math.round(s.y0 + g.dy); });
    }
    /** One step of all; false at the edge. Steps in a row go from the same start, so that rounding does not pull the parts apart. */
    groupNudge(dx, dy) {
        const ids = this.many ? this.many.join() : this.sel; if (this.tag !== 'many' || !this.run || this.run.ids !== ids) { const g = this.groupStart(); if (!g) return false; this.mark('many'); this.run = Object.assign(g, { ids }); }
        const g = this.run, x = g.dx, y = g.dy; this.groupMove(g, x + dx, y + dy); if (Math.abs(g.dx - x) + Math.abs(g.dy - y) > 0.01) return true; if (!x && !y) this.settle(); return false;
    }
    /** (1.25, the user) The chosen part's place as the car's arrange screen writes it, or null when it cannot be moved now. */
    spot() { const c = this.part(this.sel); if (!c || !c.on || this.fixed(c)) return null; const cfg = this.config(), [x, y] = this.keysOf(c); return this.rects(c, cfg)[0] ? { x: cfg[x] || 0, y: cfg[y] || 0 } : null; }
    /** One step on the HUD, dx or dy -1 or 1; false at the edge. Steps on one part in a row are one change to undo. */
    nudge(dx, dy) {
        if (this.many || this.sel === WHOLE && this.part(WHOLE)) return this.groupNudge(dx, dy);
        const c = this.part(this.sel), cfg = this.config(), was = c && c.on && !this.fixed(c) ? this.rects(c, cfg) : []; if (!was.length) return false;
        const by = dx || dy, key = this.keysOf(c)[dx ? 0 : 1], [ax, len] = dx ? ['x', 'w'] : ['y', 'h'], V = D.HUD_VIEW, past = (rs) => Math.max(0, V[ax] - Math.min(...rs.map((r) => r[ax])), Math.max(...rs.map((r) => r[ax] + r[len])) - V[ax] - V[len]);
        // a small part of a scaled layout moves less than the number says, and a number past the edge has to come back first
        for (let v = (cfg[key] || 0) + by, i = 0; i < 200 && Math.abs(v) <= 1000; v += by, i++) {
            const rs = this.rects(c, Object.assign({}, cfg, { [key]: v })); if (!rs.length) return false; if (!rs.some((r, n) => was[n] && (r[ax] - was[n][ax]) * by > 0)) continue;
            if (past(rs) > past(was)) return false; this.mark('nudge' + this.sel); this.v[key] = v; return true;
        }
        return false;
    }
    /** The chosen part's size in percent (of the whole, or of its width or height: axis) and how far it may go, or null. */
    size() {
        if (this.many) return this.groupSize(); const c = this.part(this.sel); if (!c || this.fixed(c)) return null; const cfg = this.config(), p = c.chip.p, own = c.chip.kind || p.kind === 'arnav', a = this.axis(), hi = D.sizeMax('hud');
        if (own && a !== 'both') { const st = this.page.stretchOf(p) + 'Scale', v = cfg[st + (a === 'w' ? 'X' : 'Y')] || 100, o = cfg[st + (a === 'w' ? 'Y' : 'X')] || 100; return { v, lo: Math.max(D.STRETCH_LO, Math.ceil(o / 1.3 / 5) * 5), hi: Math.min(D.STRETCH_HI, Math.floor(o * 1.3 / 5) * 5) }; }
        const k = own ? p.scale : 'hud' + (c.whole ? this.wholeParts()[0].key : c.key) + (a === 'h' ? 'HeightScale' : 'WidthScale'); return k && cfg[k] !== undefined ? { v: Math.round(cfg[k]), lo: 50, hi } : null;
    }
    /** (1.29, the user) As in the car: the whole size, or only the width or the height, for what can be stretched. */
    axes() { const c = this.part(this.sel); if (!c || this.fixed(c)) return false; const p = c.chip.p; return c.chip.kind || p.kind === 'arnav' ? !!this.page.stretchOf(p) : !p.uniform; }
    axis() { return this.axes() && this.page.sizeAxis || 'both'; }
    setAxis(a) { this.page.sizeAxis = this.axes() ? a : 'both'; }
    // step by step with the car's own rules, until there or not possible
    setSize(v) { if (this.many) return this.groupScale(v); this.mark('size' + this.axis() + this.sel); for (let i = 0; i < 80; i++) { const s = this.size(); if (!s || Math.abs(s.v - v) < 3) return true; const before = JSON.stringify(this.values()); this.page.adjust(2, v > s.v ? 1 : -1); if (JSON.stringify(this.values()) === before) return false; const n = this.size(); if ((n.v - v) * (s.v - v) < 0) return true; } return true; }
    // ---- (1.46, the user: "several chosen cannot be sized") the chosen ones grow and shrink as one picture, as the car does it
    // (settings-ui.js groupScale): each by the same factor, about their middle, so that the gaps keep their proportion where the HUD has the room
    /** Where a part's size is kept; none: it has no size. */
    sizeKeys(c, cfg) { const p = c.chip.p, own = c.chip.kind || p.kind === 'arnav'; return (own ? [p.scale] : ['hud' + c.key + 'WidthScale', 'hud' + c.key + 'HeightScale']).filter((k) => k && cfg[k] !== undefined); }
    /** The largest one's size in percent, for all, and how far it may go: none under 50 %, none over the largest. */
    groupSize() {
        const cfg = this.config(), l = [].concat(...this.chosen().map((c) => this.sizeKeys(c, cfg).map((k) => cfg[k]))); if (!l.length) return null; const v = Math.max(...l), least = Math.min(...l);
        return { v: Math.round(v), lo: Math.min(v, Math.ceil(50 * v / least / 5) * 5), hi: Math.max(v, D.sizeMax('hud')) };
    }
    /** To this size, or as near to it as all of them fit in the HUD. Until settle() always from the sizes at the start, so that rounding does not add up. */
    groupScale(v) {
        const ids = this.many.join(); if (this.tag !== 'sizes' || !this.grow || this.grow.ids !== ids) {
            const g = this.groupStart(), z = this.groupSize(); if (!g || !z) return false; const cfg = this.config(); this.mark('sizes');
            const box = (rs) => { const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y)); return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y }; };
            const keys = {}; g.l.forEach((s) => { s.box = box(s.at); s.sizes = this.sizeKeys(s.c, cfg); s.k.concat(s.sizes).forEach((k) => { keys[k] = this.v[k]; }); s.sizes.forEach((k) => { s[k] = cfg[k]; }); }); this.grow = Object.assign(g, { ids, z, keys, box });
        }
        const g = this.grow, to = Math.max(g.z.lo, Math.min(g.z.hi, Math.round(v / 5) * 5)); this.stop = '';
        for (let n = to; ; n += n > g.z.v ? -5 : 5) { if (Math.abs(n - g.z.v) < 5) { Object.assign(this.v, g.keys); if (to === n) return true; break; } const why = this.scaled(g, n); if (!why) return n === to; this.stop = this.stop || why; }
        return false;
    }
    /** All at n percent (the largest one's), or why not. */
    scaled(g, n) {
        const f = n / g.z.v, V = D.HUD_VIEW, hi = D.sizeMax('hud'); Object.assign(this.v, g.keys);
        g.l.forEach((s) => s.sizes.forEach((k) => { this.v[k] = Math.max(Math.min(50, s[k]), Math.min(Math.max(hi, s[k]), Math.round(s[k] * f / 5) * 5)); }));
        let cfg = this.config(); const now = g.l.map((s) => g.box(this.rects(s.c, cfg))), mx = (g.x + g.x2) / 2, my = (g.y + g.y2) / 2;
        if (f > 1 && g.l.some((s, i) => s.sizes.some((k) => cfg[k] > s[k]) && now[i].w <= s.box.w && now[i].h <= s.box.h)) return '더 커질 수 없는 것이 있습니다';
        // the gaps by the same factor while all fit in the HUD; else as much as fits, and at the last each grows in its place, held inside
        // (one that reached past the HUD before may stay so far out)
        const at = g.l.map(() => ({})); for (const [ax, len, m, a, b] of [['x', 'w', mx, g.x, g.x2], ['y', 'h', my, g.y, g.y2]]) {
            const lo = Math.min(V[ax], a), end = Math.max(V[ax] + V[len], b), put = (by) => g.l.map((s, i) => m + (s.box[ax] + s.box[len] / 2 - m) * by - now[i][len] / 2); if (now.some((r) => r[len] > end - lo + 0.5)) return '더 키우면 HUD 밖으로 나갑니다';
            let by = f, l = put(by), p, q; const reach = () => { p = Math.min(...l); q = Math.max(...l.map((v, i) => v + now[i][len])); return q - p > end - lo + 0.5; }; while (reach() && by > 1) { by = Math.max(1, by - 0.02); l = put(by); }
            const all = reach() ? 0 : p < lo ? lo - p : q > end ? end - q : 0; l.forEach((v, i) => { at[i][ax] = Math.max(lo, Math.min(end - now[i][len], v + all)); });
        }
        // a part of a scaled layout moves by another measure than its number (measured as it goes: at an edge it is less), and the car holds some at an edge of their own
        let far = 0; g.l.forEach((s, i) => { ['x', 'y'].forEach((ax, j) => { const want = at[i][ax]; let is = g.box(this.rects(s.c, cfg))[ax], by = s['f' + ax]; for (let t = 0; t < 8; t++) { const d = Math.round((want - is) / by), was = is; if (!d) break; this.v[s.k[j]] = Math.max(-1000, Math.min(1000, (cfg[s.k[j]] || 0) + d)); cfg = this.config(); is = g.box(this.rects(s.c, cfg))[ax]; const went = (is - was) / d; if (went > 0.05) by = went; } far = Math.max(far, Math.abs(want - is)); }); });
        return f > 1 && far > 4 ? '끝에 닿은 것이 있어 더 키울 수 없습니다. 안쪽으로 옮긴 뒤 키우세요' : '';
    }
    toggle(id, on) { const c = this.part(id); if (!c || c.on === on) return; this.mark(); this.select(id); this.page.arrangeSwitch();
        // the second side switched off too: the feature itself, so that it comes back with both
        const all = !on && this.features().find((f) => this.sides(f).some((s) => s.id === id)); if (all && !this.sides(all).some((s) => s.on)) { this.select(all.id); this.page.arrangeSwitch(); }
        if (!this.part(id) || !on) this.sel = null; else this.sel = id; this.settle(); }
    // ---- (1.21) the settings in a feature's box (options.js)
    /** Several steps as one change to undo. */
    once(fn) { if (this.inOne) return fn(); this.mark(); this.inOne = true; try { fn(); } finally { this.inOne = false; } this.settle(); }
    put(values) { this.mark(); Object.assign(this.v, values); this.settle(); }
    /** One of the settings a feature is switched with. The last one off: the feature is off, and comes back with that one; one
     *  switched on while the feature is off: it alone, at a free place as when the feature is switched on. */
    putPart(f, values) {
        const was = this.config(), keys = AB.SWITCH[f.key];
        this.once(() => {
            if (!f.on) { this.toggle(f.id, true); keys.forEach((k) => { this.v[k] = values[k] || 'off'; }); return; }
            const off = keys.every((k) => (values[k] || was[k]) === 'off'); if (off) this.toggle(f.id, false); else Object.assign(this.v, values);
        });
    }
    // (1.22, the user) several features under one name in the list, each with its own switch, settings and place on the HUD: the
    // guidance's parts with the traffic light. (1.28) the danger alerts, with the engine warm-up, are one feature in one place
    /** The list of the page. (1.28, the user, from the car's HUD arrangement: "in this order") every feature by itself, as there; the
     *  danger alerts are one. The guidance's parts still know each other (toggleIn): switched on after all were off, one comes alone. */
    items() { const l = this.features().map((f) => (f.key === 'Danger' ? Object.assign({}, f, { group: true }) : f)), i = l.findIndex((f) => f.key === 'Weather'); l.splice(i < 0 ? l.length : i + 1, 0, this.hour()); return l; }
    // (1.50, the user) on the hour, under the weather as in the car: nothing with a place of its own on the HUD, so no part to move.
    // Not chosen here: as the car has it, or as it is at first
    /** {clock, sound}: whether each is on. */
    hourNow() { const of = (k) => (this.v[k] !== undefined ? this.v[k] : this.car && this.car[k] !== undefined ? this.car[k] : defaultOf(k)); return { clock: of('hourClock') !== 'off', sound: of('soundHour') === 'on' }; }
    hour() { const h = this.hourNow(); return { id: 'hour', key: 'Hour', name: tr('On the hour'), feature: true, on: h.clock || h.sound }; }
    members(k) { const l = this.features(); return GROUPS[k].map((x) => l.find((f) => f.key === x)).filter(Boolean); }
    groupOn(k) { return this.members(k).some((f) => f.on); }
    // the guidance's parts have one switch together besides their own (hudNavigationEnabled): off, each keeps its own
    navs(k) { return this.members(k).filter((f) => f.chip.p.kind === 'nav'); }
    /** How many come back with a group that is off. */
    groupKept(k) { return this.members(k).reduce((n, f) => n + this.kept(f), 0); }
    /** fn switches some of a group; when that leaves none on, only what was on just before comes back. */
    groupDo(k, fn) {
        this.once(() => {
            const was = this.members(k).filter((f) => f.on).map((f) => f.key); fn(); if (!was.length || this.groupOn(k)) return;
            let w = {}; try { w = JSON.parse(this.v.arrangeWas || '{}') || {}; } catch (e) {} GROUPS[k].forEach((x) => { if (!was.includes(x)) delete w[x]; }); this.v.arrangeWas = JSON.stringify(w);
            const navs = this.navs(k); if (navs.length && !navs.some((f) => was.includes(f.key))) navs.forEach((f) => { this.v[f.chip.p.prefix + 'Hidden'] = true; });
        });
    }
    /** One of a group by its own switch. */
    toggleIn(k, f, on) {
        this.groupDo(k, () => {
            const navs = this.navs(k), nav = navs.some((x) => x.key === f.key), others = navs.filter((x) => x.key !== f.key);
            // the first guidance part on: it alone; the group's last one off: it is the one to come back
            if (nav && on && !navs.some((x) => x.on)) others.forEach((x) => { this.v[x.chip.p.prefix + 'Hidden'] = true; });
            if (nav && !on && !this.members(k).some((x) => x.on && x.key !== f.key)) { this.v.hudNavigationEnabled = false; this.sel = null; } else this.toggle(f.id, on);
        });
    }
    /** A feature's switch in the list. */
    flip(f, on) { if (f.key === 'Hour') this.put(on ? { hourClock: 'on' } : { hourClock: 'off', soundHour: 'off' }); else if (GROUPS.Guide.includes(f.key)) this.toggleIn('Guide', f, on); else if (f.group) this.toggleGroup(f.key, on); else this.toggle(f.id, on); }
    toggleGroup(k, on) {
        this.groupDo(k, () => {
            const l = this.members(k); if (!on) return l.forEach((f) => this.toggle(f.id, false));
            const back = l.filter((f) => this.kept(f)); (back.length ? back : l.slice(0, 1)).forEach((f) => this.toggle(f.id, true));
        });
        const d = on && this.members(k).find((f) => f.on); this.sel = d ? d.id : null;
    }
    /** How many settings of a feature that is off come back with it; 0: none remembered. */
    kept(f) { let w = null; try { w = (JSON.parse(this.v.arrangeWas || '{}') || {})[f.key]; } catch (e) {} return w ? AB.SWITCH[f.key].filter((k) => w[k] && w[k] !== 'off').length : 0; }
    first() { if (this.many) { const l = this.many; this.many = null; this.once(() => l.forEach((id) => { this.select(id); this.first(); })); this.sel = null; this.many = l; return; } const c = this.part(this.sel); if (!c || this.fixed(c)) return; this.mark(); this.select(this.sel); this.page.arrangeDefault(); this.page.arrangeDefault(); this.settle(); }
    suggest() { this.mark(); Object.assign(this.v, SP.all(this.config())); this.settle(); return { left: SP.overlapping(this.config()).map((l) => tr(l)), speed: SP.onStock(this.config()) }; }
    colours() {
        const c = this.part(this.sel), k = c && COLOURS[c.key]; if (!k) return null; const l = coloursOf(k);
        return { now: this.config()[k], list: Object.keys(l).filter((id) => COLOUR_NAMES[id]).map((id) => ({ id, name: COLOUR_NAMES[id], hex: l[id] })), set: (id) => { this.mark(); this.v[k] = id; this.settle(); } };
    }
    // ---- the picture
    /** Which features the picture shows: those on; the large ones that show only at times, only while chosen. */
    shown(cfg) { const l = (this.many || [this.sel]).map((id) => this.part(id)).filter(Boolean).map((c) => c.key); return (key) => !BIG.includes(key) || l.includes(key); }
    /** {view, face: {w, h, rgba}, layers: [{id, x, y, w, h, iw, ih, rgba, v}]}: the face again only when what it shows changed. */
    draw() {
        const cfg = this.config(), V = Object.assign({}, D.HUD_VIEW), shown = this.shown(cfg), c = this.part(this.sel);
        const key = JSON.stringify(Object.keys(cfg).filter((k) => /^(hud|nav|music|calm|lyrics)/.test(k) && !/^hud(Headway|Light|Weather|Warm|Danger|Tpms|Ice|Rest|Battery|Dpf|Pdc|ZoomMap|Launch|Lane[LAMCS]|Cutin|Vru|Door|Turn|CarAlert|Msg|Acc|Traffic|Rl?Layouts)/.test(k)).map((k) => cfg[k])) + V.x + (c && c.key === 'Dest');
        if (key !== this.faceKey) { this.faceKey = key; this.face = Engine.face(cfg); this.faceV = (this.faceV || 0) + 1; }
        require('car/badge-box').set(cfg); const layers = []; this.over.forEach((o) => { o.tick(o.o, cfg, o.on(cfg) && shown(o.id)); const side = o.id === 'Turn' || o.id === 'Blind' ? (l) => (o.o.layers.left && o.c.l.get(o.o.layers.left.ref) === l ? 'Left' : 'Right') : () => '';   // (the car's preview draws both sides, one switched off too)
            o.c.list().filter((l) => !side(l) || !cfg[(o.id === 'Turn' ? 'hudTurn' : 'hudTurnBlind') + side(l) + 'Hidden']).forEach((l, i) => layers.push({ id: o.id + side(l) + i, x: l.x, y: l.y, w: l.w, h: l.h, iw: l.iw, ih: l.ih, rgba: l.b, v: l.v, z: l.z || 0, under: o.id === 'ZoomMap' })); });
        if ((this.many ? this.chosen() : [c]).some((x) => x && x.chip.p.kind === 'msg')) {
            const PM = require('car/phone-message'); if (!this.msg) { this.msgc = new Layers(); this.msg = new PM.MessageOverlay(this.msgc); } this.msg.tick(PM.preview('open', cfg.hudMsgText, PM.openBox(cfg)), cfg);
            this.msgc.list().forEach((l, i) => layers.push({ id: 'Msg' + i, x: l.x, y: l.y, w: l.w, h: l.h, iw: l.iw, ih: l.ih, rgba: l.b, v: l.v, z: l.z || 0 }));
        }
        layers.sort((a, b) => a.z - b.z); return { view: V, face: this.face, faceV: this.faceV, stock: this.stock(), layers, sel: c ? { id: c.id, name: c.name, on: c.on, feature: c.feature, rects: this.rects(c, cfg) } : null, many: this.many && this.chosen().map((x) => this.rects(x, cfg)) };
    }
    static face(cfg) {
        const pv = { part: '', also: [], display: 'hud', mode: 'on', tab: '' }, nav = cfg.hudNavigationEnabled !== false && cfg.navDisplayMode !== 'stock' ? O.sampleNavigation() : null;
        const music = require('car/music-draw').sample(); if (cfg.lyricsHud) music.lyrics = require('car/lyrics').sampleView(cfg.musicLook); return compose.draw({ config: cfg, rpm: 4200, gear: 'D4', mode: 'COMFORT', aux: Engine.AUX(music), torqueNm: 250, powerPS: 150, navigation: nav, heading: 315, renderRpm: true, preview: pv });
    }
    static diesel(on) { D.setDiesel(on); }
    static AUX(music) { return { boost: 0.8, oil: 96, coolant: 92, gearbox: 81, outside: 18, avgSpeed: 62, economy: 11.2, batteryVoltage: 14.1, batteryCharge: 84, phoneCharge: 62, speedNow: 62, dpfSoot: 18.4, dpfKm: 312, range: 420, power: 150, torque: 250, gLat: 0.3, gLong: -0.25, gforce: 0.39, compass: { deg: 315 }, music }; }
    /** A small picture of a layout, or of a whole saved screen: {w, h, rgba}. */
    static thumb(values, isSmall, whole) {
        const was = D.isSmallHud(); try { const e = new Engine(values, isSmall); if (!whole) Object.assign(e.v, { hudNavigationEnabled: false }); const d = require('car/faint').without(() => e.draw()); return whole ? d : { view: d.view, face: d.face, layers: [] }; } finally { D.setSmallHud(was); }
    }
}
/** The features' settings of a screen: which are on and how they are set, the limits only when chosen. */
Engine.common = (values) => { const o = {}; COMMON.forEach((k) => { if (values && values[k] !== undefined) o[k] = values[k]; }); return o; };
/** A screen's values (null: a new one) with these features' settings; what comes on by it gets a free place, as when it is switched on there. */
Engine.withCommon = (values, common, isSmall) => {
    const was = D.isSmallHud(); try {
        const e = new Engine(values, isSmall), o = Engine.common(common), on = () => e.features().filter((f) => f.on).map((f) => f.id); if (!Object.keys(o).length) return e.values();
        const before = on(), own = Object.assign({}, e.v); Object.assign(e.v, o); const come = on().filter((id) => !before.includes(id)); e.v = own; come.forEach((id) => e.toggle(id, true));
        Object.assign(e.v, o); COMMON.forEach((k) => { if (o[k] === undefined && (PS.LIMITS.includes(k) || k === 'arrangeWas')) delete e.v[k]; }); return e.values();
    } finally { D.setSmallHud(was); }
};
/** The saved list as the car takes it, its version, and a list from a file checked. */
Engine.check = (v) => PS.checkValues(v, KEYS, defaultOf, CHOICES); Engine.MOST = PS.MOST; Engine.version = PS.versionOf; Engine.fitted = PS.fitted; Engine.isPlace = PS.isPlace; Engine.app = spec.version;
// (1.19) for share.js
Engine.keys = KEYS; Engine.defaultOf = (k) => (k === 'hudRlLayouts' ? '{}' : defaultOf(k)); Engine.ACC = PS.ACC; Engine.known = (design) => design === 'own' || !!RL.NAMES[String(design).replace(/^rl-/, '')];
Engine.HEADS = HEADS;
module.exports = { Engine };
