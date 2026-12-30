'use strict';
// (1.6.84, the user: "what is not selected faint, or only its outline: less load, and easier to tell") HUD arrangement with
// the features shown (settings-ui.js arranging): only the part selected is drawn as it is, framed; every other one is an
// outline with its name. One picture of the HUD's view, drawn again only when a place, the selection or what is on changes.
const D = require('./display-config'), RL = require('./redline-hud'), { placement } = require('./layout'), { tr } = require('./strings');
const kinds = (list, kind) => list.map((p) => Object.assign({ kind }, p));
// the HUD's own parts (settings-ui.js FEATURE_PARTS), in the order of the arrange screen
const FEATURE_PARTS = [].concat(kinds(D.TURN_PARTS, 'turn'), kinds(D.BLIND_PARTS, 'turn'), kinds(D.DOOR_PARTS, 'door'), kinds(D.HEADWAY_PARTS, 'headway'), kinds(D.LANE_PARTS, 'lanes'), kinds(D.LAUNCH_PARTS, 'launch'), kinds(D.LIGHT_PARTS, 'light'), kinds(D.ACC_PARTS, 'acc'), kinds(D.NAV_LAYOUT_PARTS, 'nav'),
    kinds(D.WEATHER_PARTS, 'weather'), kinds(D.DANGER_PARTS, 'danger'), kinds(D.MUSIC_PARTS, 'music'), kinds(D.AR_PARTS, 'arnav'), kinds(D.PDC_PARTS, 'pdc'), kinds(D.ZOOM_MAP_PARTS, 'zoommap'),
    // (1.6.78, the user) a phone's messages and calls too; (1.7.10, the user: "KakaoTalk, texts and calls among the features, working like
    // the others") each by itself. One place for the three (D.MSG_PARTS): moved and sized together
    [['Kakao', 'KakaoTalk'], ['Sms', 'Text'], ['Tel', 'Call']].map(([key, label]) => Object.assign({ kind: 'msg' }, D.MSG_PARTS[0], { key, label })));
const LINK = { Kakao: 'linkKakao', Sms: 'linkSms', Tel: 'linkTel' };
/** Whether a HUD feature is switched on. */
function featureOn(cfg, p) {
    const k = p.kind;
    if (k === 'turn') return /^Blind/.test(p.key) ? cfg.hudTurnBlindSpot === 'on' : cfg.hudTurnSignals === 'on';
    if (k === 'pdc') return cfg.hudPdc === 'on';
    if (k === 'zoommap') return cfg.hudZoomMap === 'on';
    if (k === 'msg') return cfg.hudMsg === 'on' && cfg[LINK[p.key]] !== 'off';
    if (k === 'door') return cfg.hudDoorAlert !== 'off';
    if (k === 'headway') return cfg.hudHeadway !== 'off';
    if (k === 'lanes') return cfg.hudLaneLines === 'on';
    if (k === 'launch') return cfg.hudLaunch === 'on';
    if (k === 'light') return cfg.hudTrafficLight !== 'off';
    if (k === 'weather') return cfg.hudWeather !== 'off';
    if (k === 'danger') return require('./danger-hud').anyOn(cfg);
    if (k === 'music') return cfg.hudMusic === 'on' || cfg.hudMusic === 'change';
    if (k === 'arnav') return cfg.hudDesign === 'rl-arnav' && !cfg.hudRpmGaugeHidden;
    if (k === 'acc') return cfg.hudYieldAcc !== 'off';
    if (k === 'nav') return p.key === 'CarAlert' ? cfg.hudCarAlerts !== 'off' : cfg.hudNavigationEnabled !== false && cfg.navDisplayMode !== 'stock';
    return true;
}
/** On and not turned off by itself (one side of the turn signals, a part of the navigation). */
const partOn = (cfg, p) => p.kind === 'danger' ? require('./danger-hud').anyShown(cfg) : featureOn(cfg, p) && !cfg[p.prefix + 'Hidden'];
// (1.6.84, the user: "turned off there the feature itself goes off, one that is off comes on") the settings a feature is
// switched with, each with the value for on where none is remembered; those with none (one side of the turn signals or blind
// spot signs, a part of the navigation) go by their own Hidden
const ON = { hudTurnSignals: 'on', hudTurnBlindSpot: 'on', hudDoorAlert: 'on', hudHeadway: 'simple', hudLaneLines: 'on', hudLaunch: 'on', hudTrafficLight: 'on', hudYieldAcc: 'on', hudWeather: 'always', hudWarm: 'off', hudMusic: 'on', hudPdc: 'on', hudZoomMap: 'on', hudCarAlerts: 'all', hudTpms: 'on', hudIce: 'on', hudIceCold: 'off', hudRest: 'on', hudBattery: 'on', hudDpf: 'on', hudCutin: 'on', hudVru: 'on', linkTel: 'on', linkKakao: 'on', linkSms: 'on' };
const SWITCH = { Turn: ['hudTurnSignals'], Blind: ['hudTurnBlindSpot'], Door: ['hudDoorAlert'], Headway: ['hudHeadway'], LaneLines: ['hudLaneLines'], Launch: ['hudLaunch'], Light: ['hudTrafficLight'], Acc: ['hudYieldAcc'], Weather: ['hudWeather'], Music: ['hudMusic'], Pdc: ['hudPdc'], ZoomMap: ['hudZoomMap'], CarAlert: ['hudCarAlerts'],
    // (1.7.11, the user) with the engine warm-up, which lowers the red zone too: on only by itself or as it was
    Danger: ['hudWarm', 'hudTpms', 'hudIce', 'hudIceCold', 'hudRest', 'hudBattery', 'hudDpf', 'hudCutin', 'hudVru'], Kakao: ['linkKakao'], Sms: ['linkSms'], Tel: ['linkTel'] };
/** The settings that switch a feature off or on: { values, was }, was: what to bring back (hudHeadway 'detail', the danger
 *  alerts that were on); null when it cannot be switched on here (the AR layout's own parts with another layout). */
function switched(cfg, p, on, was) {
    const keys = SWITCH[p.key], values = {}, kept = Object.assign({}, was);
    if (!on) {
        if (keys) { kept[p.key] = {}; keys.forEach((k) => { kept[p.key][k] = cfg[k]; values[k] = 'off'; }); } else values[p.key === 'ArNav' ? 'hudRpmGaugeHidden' : p.prefix + 'Hidden'] = true;   // the AR arrow is the layout itself
        return { values, was: kept };
    }
    if (p.kind === 'arnav' && cfg.hudDesign !== 'rl-arnav') return null;
    values[p.prefix + 'Hidden'] = false; if (p.kind === 'danger') values.hudWarmHidden = false;
    if (keys && !featureOn(cfg, p)) {
        const back = kept[p.key] || {}, some = keys.some((k) => back[k] && back[k] !== 'off');
        keys.forEach((k) => { values[k] = some ? back[k] || 'off' : ON[k]; }); delete kept[p.key];
        // Phone link itself off: it comes on with this one alone
        if (p.kind === 'msg' && cfg.hudMsg !== 'on') { Object.keys(LINK).forEach((k) => { if (k !== p.key) values[LINK[k]] = 'off'; }); values.hudMsg = 'on'; }
    }
    if (p.kind === 'turn') {
        const blind = /^Blind/.test(p.key), all = blind ? 'hudTurnBlind' : 'hudTurn';
        if (!featureOn(cfg, p)) values[blind ? 'hudTurnBlindSpot' : 'hudTurnSignals'] = 'on';
        values[all + 'Hidden'] = false; if (keys && cfg[all + 'LeftHidden'] && cfg[all + 'RightHidden']) values[all + 'LeftHidden'] = values[all + 'RightHidden'] = false;
    }
    if (p.kind === 'nav' && !keys && !featureOn(cfg, p)) { values.hudNavigationEnabled = true; if (cfg.navDisplayMode === 'stock') values.navDisplayMode = 'all'; }
    if (p.kind === 'arnav') values.hudRpmGaugeHidden = false;
    return { values, was: kept };
}
/** A HUD feature's place: a rectangle, both sides' for the turn signals and blind spot signs; null for anything else. */
function rectOf(cfg, k, key) {
    if (k === 'light') return D.lightRect(cfg);
    if (k === 'weather') return D.weatherRect(cfg);
    if (k === 'music') return D.musicRect(cfg);
    if (k === 'arnav') return key === 'ArPlace' ? D.arPlaceRect(cfg) : D.arNavRect(cfg);
    if (k === 'pdc') return D.pdcRect(cfg);
    if (k === 'zoommap') return D.zoomMapRect(cfg);
    if (k === 'acc') return D.accRect(cfg);
    if (k === 'door') return D.doorRect(cfg);
    if (k === 'msg') return D.msgRect(cfg, key);
    if (k === 'danger') return D.dangerRect(cfg);
    if (k === 'headway') return D.headwayRect(cfg);
    if (k === 'lanes') return D.laneRect(cfg);
    if (k === 'launch') return D.launchRect(cfg);
    if (k === 'turn') { const f = /^Blind/.test(key) ? D.blindRect : D.turnRect, sides = /Right$/.test(key) ? ['right'] : /Left$/.test(key) ? ['left'] : ['left', 'right']; return sides.map((s) => f(cfg, s)); }
    if (k === 'nav' && D.NAV_LAYOUT_PARTS.some((n) => n.key === key)) return D.navRect(cfg, key);
    return null;
}
/** The layout's parts with their places: [{ key, r }], the ones shown (a Redline layout; the default design has one, whole). */
function faceRects(cfg) {
    const HUD = require('./hud-draw'), face = placement(cfg, 'hud', HUD);
    if (cfg.hudRpmGaugeHidden) return [];
    if (!RL.active(cfg)) return [{ key: '', r: Object.assign({}, face, { y: Math.min(face.th - face.h, face.y + 30) }) }];   // (hud-compose OWN_DY)
    return RL.placed({ config: cfg, rpm: 0, gear: '--', aux: {} }, RL.rect(cfg, face, 'hud'), 'hud', face).map((e) => ({ key: e.key, r: e.r }));
}
/** What the picture shows for a marker (display-config layoutPreview, mode boxon): [{ name, r, sel }]. */
function boxes(cfg, pv) {
    // the preview's Msg: the one place of a phone's messages and calls
    const part = pv.part || '', all = D.partsOf(pv), links = FEATURE_PARTS.filter((p) => p.kind === 'msg'), out = [], both = all.some((p) => /^(Turn|Blind)/.test(p));
    const isFace = !!part && part !== 'Msg' && !FEATURE_PARTS.some((p) => p.key === part);
    if (isFace) cfg = Object.assign({}, cfg, { ['hud' + part + 'Hidden']: false }, /^RlRead[A-D]$/.test(part) ? { hudRlReadSplit: true, hudRlReadHidden: false } : null);   // drawn though hidden, while it is placed
    const labels = {}; D.partsFor('hud', cfg).forEach((p) => { labels[p.key] = p.label; });
    // the whole layout selected, or a part of the default design (drawn whole): no outline over it
    const whole = isFace && (part === 'RpmGauge' || !RL.active(cfg));
    // (1.6.100) AR navigation too: its readouts (the arrow and the dong name are among the features below)
    faceRects(cfg).forEach((e) => { const sel = all.includes(e.key) || all.includes('RlRead') && /^RlRead/.test(e.key); if (!whole) out.push({ name: tr(labels[e.key] || 'Layout'), r: e.r, sel }); });
    FEATURE_PARTS.forEach((p) => {
        if (p.key === 'Turn' || p.key === 'Blind') return;   // each side has its own
        if (p.kind === 'msg') {
            if (p !== links[0]) return; const sel = all.includes('Msg'), on = links.filter((x) => featureOn(cfg, x));
            if (sel || on.length) out.push({ name: (on.length ? on : links).map((x) => tr(x.label)).join(' · '), r: D.msgRect(cfg, 'Msg'), sel }); return;
        }
        const sel = all.includes(p.key) || all.includes('Turn') && /^Turn/.test(p.key) || all.includes('Blind') && /^Blind/.test(p.key);
        if (!sel && (cfg[p.prefix + 'Hidden'] || !featureOn(cfg, p))) return;
        if (p.kind === 'arnav' && cfg.hudDesign !== 'rl-arnav') return;
        // the turn signals and blind spot signs are drawn together: no outline over the other ones
        if (!sel && both && p.kind === 'turn' && featureOn(cfg, p)) return;
        [].concat(rectOf(cfg, p.kind, p.key) || []).forEach((r) => out.push({ name: tr(p.kind === 'nav' && p.key === 'Text' ? 'Navigation text' : p.label), r, sel }));
    });
    return out;
}
function draw(list, V) {
    const { Canvas } = require('./kit/canvas'), cv = new Canvas(V.w, V.h), lit = { literal: true }; cv.clear([0, 0, 0, 0]);
    list.slice().sort((a, b) => (a.sel ? 1 : 0) - (b.sel ? 1 : 0)).forEach(({ name, r, sel }) => {
        const x = Math.max(0, r.x - V.x), y = Math.max(0, r.y - V.y), x2 = Math.min(V.w, r.x - V.x + r.w), y2 = Math.min(V.h, r.y - V.y + r.h), w = x2 - x, h = y2 - y;
        if (w < 6 || h < 6) return;
        if (sel) { cv.strokeRoundRect(x + 1, y + 1, w - 2, h - 2, 5, 2, '#ffffff'); return; }
        cv.strokeRoundRect(x + 1, y + 1, w - 2, h - 2, 5, 1.5, '#8b97a5');
        let z = Math.min(17, h - 2); while (z > 10 && cv.textWidth(name, z, lit) > w - 6) z--;
        if (z < 8) return;
        // a large one (a message, the parking radar) has its name in the corner, clear of those inside it
        if (w * h > V.w * V.h * 0.2) cv.text(name, x + 7, y + z + 3, z, '#a9b4c0', lit);
        else cv.text(name, x + w / 2, y + h / 2 + z * 0.36, z, '#a9b4c0', { literal: true, align: 'center' });
    });
    return cv;
}
class ArrangeBoxes {
    constructor(client) { this.client = client; this.layer = null; }
    /** pv: the preview marker; its picture shows only with the arrange screen's Outline look. */
    tick(cfg, pv) {
        if (!pv || pv.display !== 'hud' || pv.mode !== 'boxon') { this.close(); return false; }
        const V = D.HUD_VIEW, at = [V.x, V.y, V.w, V.h].join(); let l = this.layer;
        if (l && l.at !== at) { this.close(); l = null; }   // the smaller HUD found meanwhile
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 29, x: V.x, y: V.y, w: V.w, h: V.h, iw: V.w, ih: V.h, visible: false }); if (!ref) return false; l = this.layer = { ref, at, cfg: null, mark: null, key: null, visible: false }; }
        const mark = D.partsOf(pv).join('+') + pv.mode;
        if (l.cfg !== cfg || l.mark !== mark) {
            l.cfg = cfg; l.mark = mark; const list = boxes(cfg, pv), key = JSON.stringify(list);
            if (l.key !== key) { const im = draw(list, V); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.key = key; }
        }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }   // its picture not kept
}
/** The overlays' client for one feature: its layers' opacity lowered while another part is selected (the Faint look).
 *  Nothing is drawn again for it: only the layers' opacity is set. */
function faintClient(client) {
    const refs = new Map(), c = Object.create(client); let k = 1;
    c.image = (o) => { const ref = client.image(k === 1 ? o : Object.assign({}, o, { opacity: (o.opacity === undefined ? 1 : o.opacity) * k })); if (ref) refs.set(ref, o.opacity === undefined ? 1 : o.opacity); return ref; };
    c.set = (ref, o) => { if (o.opacity === undefined || !refs.has(ref)) return client.set(ref, o); refs.set(ref, o.opacity); return client.set(ref, k === 1 ? o : Object.assign({}, o, { opacity: o.opacity * k })); };
    c.drop = (ref) => { refs.delete(ref); return client.drop(ref); };
    /** faint: true while another part is selected; to: how much of it is left. */
    c.faint = (faint, to) => { const v = faint ? to === undefined ? D.FAINT : to : 1; if (v === k) return; k = v; refs.forEach((o, ref) => client.set(ref, { opacity: o * k })); };
    return c;
}
module.exports = { faintClient, faceRects, FEATURE_PARTS, featureOn, partOn, switched, SWITCH, ON, rectOf, boxes, draw, ArrangeBoxes };
