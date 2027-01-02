'use strict';
// This module never talks to the vehicle or renderer; its inputs must be live.
const displayConfig=require('./display-config');
const {shiftSpec,ownAt,GOALS}=require('./shift-alert');
const PROFILES = {
    petrol: { label: 'Petrol', shiftRpm: 5500, redlineRpm: 6000, maxRpm: 7000,
        torqueScale: 500, powerScale: 300,
        ranges: { shiftRpm: [2000, 7500], redlineRpm: [3000, 8500], maxRpm: [4000, 10000] } },
    diesel: { label: 'Diesel', shiftRpm: 4200, redlineRpm: 5000, maxRpm: 6000,
        torqueScale: 700, powerScale: 300,
        ranges: { shiftRpm: [2000, 5000], redlineRpm: [3000, 5500], maxRpm: [4000, 7000] } },
    hybrid: { label: 'eDrive (PHEV)', shiftRpm: 5500, redlineRpm: 7000, maxRpm: 8000,
        torqueScale: 600, powerScale: 400,
        ranges: { shiftRpm: [2000, 7500], redlineRpm: [3000, 8500], maxRpm: [4000, 10000] } },
    m: { label: 'M', shiftRpm: 5500, redlineRpm: 7000, maxRpm: 9000,
        torqueScale: 800, powerScale: 600,
        ranges: { shiftRpm: [2000, 7500], redlineRpm: [3000, 8500], maxRpm: [4000, 10000] } },
};
// Zero RPM settings mean the selected profile's defaults, rather than engine-off.
const FRAME_RATE = 15;   // (1.5.94, the user: the CPU; probe-7: the frame's checks 18-24 % of a core whatever the layout) 15 a second (was 20); 30 while the rpm moves, 5 with nothing shown
const DEFAULTS = { hudAnimation: 'off', clusterMenu: 'off', rpmFrameRate: 20, rpmStep: 30, driveLock: 'on', appEnabled: true, autoStart: true, engineProfile: 'petrol', displayMode: 'sport', powerUnit: 'PS', torqueUnit: 'Nm', shiftRpm: 0, shiftGoal: 'accel', shiftAtEco: '', shiftAtAccel: '', shiftCap: 0, clusterYieldGuidance: 'phone', clusterYieldAcc: 'on', hudHideWaze: 'sport', hudRoadAlerts: 'on', roadLog: 'off', roadLogMissAt: 0, gifPageUntil: 0, gongTestAt: 0, gongListAt: 0, gongTestId: 0, greetSoundHello: 'off', greetSoundHelloId: 16, greetSoundBye: 'off', greetSoundByeId: 16, soundDoor: 'off', soundDoorId: 42, soundBlind: 'off', soundBlindId: 29, soundLightGo: 'off', soundLightGoId: 12, soundLeadGo: 'off', soundLeadGoId: 12, soundCutin: 'off', soundCutinId: 6, soundVru: 'off', soundVruId: 0, soundLane: 'off', soundLaneId: 55, soundHeadway: 'off', soundHeadwayId: 2, soundTpms: 'off', soundTpmsId: 16, soundIce: 'off', soundIceId: 16, soundRest: 'off', soundRestId: 16, soundBattery: 'off', soundBatteryId: 16, soundHour: 'off', soundHourId: 16, logClearAt: 0, frameRate: FRAME_RATE, displayTarget: 'map', widgetScale: 80 };
Object.assign(DEFAULTS,{hudTrafficMode:'off'});
Object.assign(DEFAULTS, { sportClusterOutput: 'redline', sportHudOutput: 'stock', allClusterOutput: 'stock', allHudOutput: 'stock',
    clusterOffsetX: 0, clusterOffsetY: 0, clusterWidthScale: 80, clusterHeightScale: 80,
    hudOffsetX: 0, hudOffsetY: -100, hudWidthScale: 75, hudHeightScale: 75,
    hudNavigationEnabled: true, hudNavOffsetX: 210, hudNavOffsetY: 30, hudNavWidthScale: 70, hudNavHeightScale: 70,
    hudAlertStyle: 'circle', hudAuxDisplay: 'gauges' });
const MODES = { 1: 'SPORT', 2: 'SPORT_PLUS', 3: 'SPORT_INDIVIDUAL', 4: 'COMFORT', 5: 'COMFORT_PLUS',
    6: 'COMFORT_INDIVIDUAL', 7: 'ECO_PRO', 8: 'ECO_PRO_PLUS', 9: 'ECO_PRO_INDIVIDUAL', 10: 'ADAPTIVE',
    SPORT_DYNAMIC: 'SPORT', SPORT_EXPERT: 'SPORT_PLUS', SPORT_INDIVIDUAL: 'SPORT_INDIVIDUAL',
    COMFORT: 'COMFORT', COMFORT_PLUS: 'COMFORT_PLUS', ECO_PRO_EFFICIENT: 'ECO_PRO' };
Object.assign(MODES, {"28": "BOOST", "24": "EASE_MODUS", "13": "OFFROAD_GRIP", "11": "OFFROAD_ICE", "14": "OFFROAD_ROUGH", "12": "OFFROAD_SMOOTH", "22": "PHEV_BATTERYCONTROL", "21": "PHEV_ELECTRIC_INDIVIDUAL", "20": "PHEV_ELECTRIC_STANDARD", "19": "PHEV_HYBRID_COMFORT", "18": "PHEV_HYBRID_ECO", "17": "PHEV_HYBRID_STANDARD", "16": "PHEV_SPORT_INDIVIDUAL", "23": "PHEV_SPORT_PLUS", "15": "PHEV_SPORT_STANDARD", "27": "TRACTION_ASSIST", "ADAPTIVE": "ADAPTIVE", "BOOST": "BOOST", "COMFORT": "COMFORT", "COMFORT_INDIVIDUAL": "COMFORT_INDIVIDUAL", "COMFORT_PLUS": "COMFORT_PLUS", "EASE_MODUS": "EASE_MODUS", "ECO_PRO_EFFICIENT": "ECO_PRO_EFFICIENT", "ECO_PRO_INDIVIDUAL": "ECO_PRO_INDIVIDUAL", "ECO_PRO_PLUS": "ECO_PRO_PLUS", "OFFROAD_GRIP": "OFFROAD_GRIP", "OFFROAD_ICE": "OFFROAD_ICE", "OFFROAD_ROUGH": "OFFROAD_ROUGH", "OFFROAD_SMOOTH": "OFFROAD_SMOOTH", "PHEV_BATTERYCONTROL": "PHEV_BATTERYCONTROL", "PHEV_ELECTRIC_INDIVIDUAL": "PHEV_ELECTRIC_INDIVIDUAL", "PHEV_ELECTRIC_STANDARD": "PHEV_ELECTRIC_STANDARD", "PHEV_HYBRID_COMFORT": "PHEV_HYBRID_COMFORT", "PHEV_HYBRID_ECO": "PHEV_HYBRID_ECO", "PHEV_HYBRID_STANDARD": "PHEV_HYBRID_STANDARD", "PHEV_SPORT_INDIVIDUAL": "PHEV_SPORT_INDIVIDUAL", "PHEV_SPORT_PLUS": "PHEV_SPORT_PLUS", "PHEV_SPORT_STANDARD": "PHEV_SPORT_STANDARD", "SPORT_INDIVIDUAL": "SPORT_INDIVIDUAL", "TRACTION_ASSIST": "TRACTION_ASSIST"});
Object.assign(MODES, { SPORT:'SPORT', SPORT_PLUS:'SPORT_PLUS', ECO_PRO:'ECO_PRO' });
const SPORT = ['SPORT', 'SPORT_PLUS', 'SPORT_INDIVIDUAL', 'PHEV_SPORT_STANDARD', 'PHEV_SPORT_PLUS', 'PHEV_SPORT_INDIVIDUAL'];
// Sport selection is restricted to Sport modes; all includes every valid catalog mode.
const AUTOMATIC_MODES = SPORT;
Object.assign(DEFAULTS,displayConfig.defaults);
// Settings already normalised here carry their normalised values under this symbol (enumerable, so
// Object.assign copies it; JSON and Object.keys skip symbols). The worker, the outputs and both controllers each
// used to normalise the same settings every frame. A copy that still matches them, except for the outputs' own
// overrides with valid values, is taken as it is; any other change is normalised in full.
const NORMALISED = Symbol('normalised');
const OVERRIDES = { displayMode: ['sport', 'all'], displayTarget: ['map', 'hud', 'panel'], appEnabled: [true, false] };
// (1.4.0) values the outputs add for the controller only (read from its input, never normalised): hudExclusive (1.3.98,
// hiding Waze on the HUD). Before, it made every frame normalise the whole settings again (twice per display).
const ADDED = { hudExclusive: [true, false] };
function unchanged(raw) {
    const snap = raw[NORMALISED], keys = Object.keys(raw);
    if (!snap || typeof snap !== 'object') return false;
    let added = 0;
    for (let i = 0; i < keys.length; i++) {
        const k = keys[i], own = Object.prototype.hasOwnProperty.call(snap, k);
        if (own && raw[k] === snap[k]) continue;
        if (!own && ADDED[k] && ADDED[k].indexOf(raw[k]) >= 0) { added++; continue; }
        if (!OVERRIDES[k] || OVERRIDES[k].indexOf(raw[k]) < 0 || !own) return false;
    }
    return keys.length - added === Object.keys(snap).length;
}
// (1.4.44, CPU) settings are read, never changed, once made: a result handed back is used as it is, and a copy that
// still matches its snapshot is taken as it is (no new copy). With 500+ keys each copy and check cost ~0.1-0.2 ms
// on the host, five a frame (the outputs, both displays' controllers and their policies): about 1 ms a frame.
const RESULTS = new WeakSet();
function settings(raw) {
    if (raw && typeof raw === 'object' && RESULTS.has(raw)) return raw;
    if (raw && raw[NORMALISED] && unchanged(raw)) { RESULTS.add(raw); return raw; }
    const out = full(raw);
    out[NORMALISED] = Object.assign({}, out);
    RESULTS.add(out);
    return out;
}
function full(raw) {
    raw = raw || {};
    const out = Object.assign({}, DEFAULTS);
    out.hudTrafficMode='off'; // Removed experiment: ignore saved values and old favorites.
    // Retain an old owner's OFF choice; removed manual scales/prefixes are ignored.
    if (typeof raw.appEnabled === 'boolean') out.appEnabled = raw.appEnabled;
    else if (raw.autoSport === false) out.appEnabled = false;
    if (typeof raw.autoStart === 'boolean') out.autoStart = raw.autoStart;
    if (typeof raw.hudNavigationEnabled === 'boolean') out.hudNavigationEnabled = raw.hudNavigationEnabled;
    if (['bar','circle'].indexOf(raw.hudAlertStyle)>=0) out.hudAlertStyle=raw.hudAlertStyle;
    if (['gauges','values','off'].indexOf(raw.hudAuxDisplay)>=0) out.hudAuxDisplay=raw.hudAuxDisplay;
    if (['sport', 'all'].indexOf(raw.displayMode) >= 0) out.displayMode = raw.displayMode;
    if (['PS', 'kW'].indexOf(raw.powerUnit) >= 0) out.powerUnit = raw.powerUnit;
    if (['Nm', 'kgfm'].indexOf(raw.torqueUnit) >= 0) out.torqueUnit = raw.torqueUnit;
    if (Object.prototype.hasOwnProperty.call(raw, 'engineProfile')) {
        out.engineProfile = typeof raw.engineProfile === 'string' && Object.prototype.hasOwnProperty.call(PROFILES, raw.engineProfile)
            ? raw.engineProfile : 'unknown';
    }
    const profile = PROFILES[out.engineProfile] || PROFILES.petrol;
    // (1.6.43) the shift alert's choice (shift-alert.js); shiftRpm is what follows from it, no longer chosen (kept in app.json
    // so the Store settings templates stay valid); shiftCap: the cold engine's limit (warm-hud.js)
    out.shiftGoal = GOALS.indexOf(raw.shiftGoal) >= 0 ? raw.shiftGoal : 'accel';
    out.shiftCap = typeof raw.shiftCap === 'number' && raw.shiftCap > 0 ? raw.shiftCap : 0;
    // (1.7.73) the change point by hand, a word such as 'petrol:6400' (shift-alert.js)
    ['shiftAtEco', 'shiftAtAccel'].forEach((k) => { out[k] = /^[a-z]+:\d{4}$/.test(raw[k]) ? raw[k] : ''; });
    out.shiftRpm = shiftSpec(out).shift;
    // Cluster yields while route guidance (Waze included) shows on the HUD (kept outside app.json): off / on ('phone';
    // the earlier third choice 'any' reads as on).
    out.roadLog = 'off';   // (1.6.104, the user) the warning recording and message.log with it: their row gone, off also where it was on
    ['roadLogMissAt', 'logClearAt', 'gifPageUntil', 'setupPageUntil', 'reportPageUntil', 'camPageUntil', 'screenPageUntil', 'msgPageUntil', 'dpfPageUntil', 'msgTestAt', 'planClearAt'].forEach((k) => { out[k] = typeof raw[k] === 'number' && isFinite(raw[k]) ? raw[k] : 0; });
    // (1.4.37) the gong test: when Play / List was pressed, and the gong's number (0-255)
    ['gongTestAt', 'gongListAt'].forEach((k) => { out[k] = typeof raw[k] === 'number' && isFinite(raw[k]) ? raw[k] : 0; });
    // (1.4.40) the greetings' sounds: on / off (off by default) and the car's gong type value (16 SAMPLE_GONG by default)
    // (1.4.41) the alerts' sounds the same way (Basic → HUD lamps → Alert sounds)
    // (1.4.40, 1.4.41) the greetings' and the alerts' sounds: on / off (off by default) and the car's gong type value; the
    // alerts' sounds are the user's choice (2026-12-02) and have no - / +: a value saved before does not hold them
    const SOUND_IDS = { greetSoundHello: 16, greetSoundBye: 16, soundDoor: 42, soundBlind: 29, soundLightGo: 12, soundLeadGo: 12, soundCutin: 6, soundVru: 0, soundLane: 55, soundHeadway: 2, soundTpms: 16, soundIce: 16, soundRest: 16, soundBattery: 16, soundHour: 16 };
    Object.keys(SOUND_IDS).forEach((k) => { out[k] = raw[k] === 'on' ? 'on' : 'off'; const v = raw[k + 'Id']; out[k + 'Id'] = typeof v === 'number' && isFinite(v) && v >= 0 ? Math.min(255, Math.round(v)) : SOUND_IDS[k]; });
    out.gongTestId = typeof raw.gongTestId === 'number' && isFinite(raw.gongTestId) ? Math.max(0, Math.min(255, Math.round(raw.gongTestId))) : 0;
    out.hudRoadAlerts = raw.hudRoadAlerts === 'off' ? 'off' : 'on';
    out.hudHideWaze = raw.hudHideWaze === 'always' || raw.hudHideWaze === 'off' ? raw.hudHideWaze : 'sport';
    // (1.4.13, the user) the cluster cannot give way to ACC (the car shows its Assist view there): off for good, the row gone
    out.clusterYieldAcc = 'off';
    out.clusterYieldGuidance = raw.clusterYieldGuidance === 'nosport' ? 'nosport' : raw.clusterYieldGuidance === 'off' ? 'off' : 'phone';   // (1.8.2, the user) on unless chosen otherwise (off until 1.8.1)
    ['redlineRpm', 'maxRpm', 'torqueScale', 'powerScale'].forEach((key) => { out[key] = profile[key]; });
    // (1.7.73, the user) the change point set by hand for Acceleration: the red zone starts there
    if (out.shiftGoal === 'accel') out.redlineRpm = ownAt(out, 'accel') || out.redlineRpm;
    // Fixed request ceiling. Retired saved 12/30/60 fps choices never override it.
    if (Object.prototype.hasOwnProperty.call(raw, 'displayTarget')) out.displayTarget = ['map', 'panel', 'hud'].indexOf(raw.displayTarget) >= 0 ? raw.displayTarget : 'unknown';
    if ([60, 65, 70, 75, 80, 85, 90, 100].indexOf(raw.widgetScale) >= 0) out.widgetScale = raw.widgetScale;
    const outputKeys = ['sportClusterOutput', 'sportHudOutput', 'allClusterOutput', 'allHudOutput'];
    // BC mode (1.3.42 the cluster rows; 1.3.48 the HUD rows too)
    outputKeys.forEach((key) => { if (raw[key] !== undefined) out[key] = ['redline', 'stock'].concat(/^all/.test(key) ? ['nosport'] : [], ['bc']).indexOf(raw[key]) >= 0 ? raw[key] : 'stock'; });
    // Direct legacy callers retain their selected single output. The entry
    // migrates persisted choices before the worker reads the new schema.
    if (raw.displayTarget && outputKeys.every((key) => raw[key] === undefined)) {
        ['sport', 'all'].forEach((mode) => {
            out[mode + 'ClusterOutput'] = ['map','panel'].indexOf(raw.displayTarget) >= 0 ? 'redline' : 'stock';
            out[mode + 'HudOutput'] = raw.displayTarget === 'hud' ? 'redline' : 'stock';
        });
    }
    ['cluster', 'hud', 'hudNav'].forEach((target) => {
        ['OffsetX', 'OffsetY'].forEach((suffix) => {
            const key = target + suffix, value = raw[key];
            // (1.7.7) the route arrow by one pixel, as every other part of the HUD: set on the phone, it jumped by 10
            const step = target === 'hudNav' ? 1 : 10;
            if (typeof value === 'number' && isFinite(value)) out[key] = Math.max(-1000, Math.min(1000, Math.round(value / step) * step));
        });
        ['WidthScale', 'HeightScale'].forEach((suffix) => {
            const key = target + suffix, value = raw[key], max = target === 'hudNav' ? 200 : target === 'hud' && suffix === 'HeightScale' ? 150 : 100;
            if (typeof value === 'number' && isFinite(value)) out[key] = Math.max(20, Math.min(max, Math.round(value / 5) * 5));
            else if (target === 'cluster' && typeof raw.widgetScale === 'number') out[key] = out.widgetScale;
        });
    });
    // Red-zone start and shift alert are independent display settings.
    out.maxRpm = Math.max(out.maxRpm, out.redlineRpm);
    return displayConfig.normalize(raw,out);
}
function modeOf(raw) { return (typeof raw === 'number' || typeof raw === 'string') && Object.prototype.hasOwnProperty.call(MODES, raw) ? MODES[raw] : null; }
const RPM_EASE_MS = 70, RPM_SNAP = 3000;
// (1.5.73, the user: 26 % CPU now and then standing still) the idle rpm wanders by 10-30 rpm: each 10 rpm step repainted
// the whole HUD, and over 20 rpm the frames went to 30 a second. The rpm drawn moves on only by RPM_STEP or more (about a
// pixel of a gauge), and the 30 frames only while the rpm is RPM_MOVING or more from it
// (1.5.88, the user: the CPU's real causes fixed in 1.5.84-1.5.87) back to 10 rpm steps and 30 frames from 20 rpm away
// (1.5.99, the user: the CPU while driving; probe 1.5.98: the gauge's repaints a whole HUD each, about 20 ms, up to
// 8.7 a second) 60 rpm steps (about 2 pixels of a gauge), and 20 frames a second only 60 rpm or more away
// (1.7.40, the user: each 30 rpm, at 20 frames a second) 30 rpm steps, and the 20 frames from that same step away; the
// other steps of Hidden settings likewise, never under 30 (the 10 rpm step would keep the idle rpm at 20 frames)
const RPM_STEP = 30, RPM_MOVING_LEAST = 30, MODE_WAIT = 5000;
class Policy {
    constructor() { this.eDrive = false; this.reset(); }   // eDrive: the car recognised as one (hv-battery.js, 1.6.113)
    reset() { this.drawn = null; this.mode = null; this.modeRaw = null; this.modeGuess = false; this.modeGone = null; this.modeMissing = false; this.missAt = null; this.rpm = null; this.modeAt = null; this.rpmAt = null; this.activeSince = null; this.runningSeen = false; }
    modeSample(raw, now) {
        // (1.7.98) a value the car sent that is no mode here: HUD now names it, apart from no value at all
        this.modeRaw = modeOf(raw) || (typeof raw !== 'number' && typeof raw !== 'string') ? null : String(raw).slice(0, 24);
        if (this.modeGuess && !modeOf(raw)) return;   // guessMode keeps it
        this.modeGuess = false;
        const next = modeOf(raw), wasActive = AUTOMATIC_MODES.indexOf(this.mode) >= 0 && this.modeAt !== null && now >= this.modeAt && now - this.modeAt <= 3500;
        const isActive = AUTOMATIC_MODES.indexOf(next) >= 0;
        this.activeSince = isActive ? (wasActive && this.activeSince !== null ? this.activeSince : now) : null;
        this.mode = next; this.modeAt = next ? now : null;
    }
    /** (1.7.98, a cafe report: the engine running, yet HUD now: not shown (mode_unknown), neither the layout nor the turn) no
     *  drive mode this app knows for MODE_WAIT while the engine runs: taken as Comfort until the car sends one. With no sign of
     *  the engine (the car off) nothing is taken and nothing shows, as before. */
    guessMode(now, cfg) {
        const why = this.rpmWhy(now, cfg), runs = why !== 'rpm_unknown' && why !== 'engine_stopped';
        if (this.modeGuess) { if (runs) this.modeAt = now; else { this.modeGuess = false; this.mode = null; this.modeAt = null; this.modeGone = null; } return; }
        if (this.modeAt !== null && now >= this.modeAt && now - this.modeAt <= 3500) { this.modeGone = null; this.modeMissing = false; this.missAt = null; return; }
        // missing that long, the engine speed is asked for whatever the layout (data-demand.js): it may have been left out
        if (this.missAt === null || now < this.missAt) this.missAt = now;
        if (now - this.missAt >= MODE_WAIT) this.modeMissing = true;
        if (!runs) { this.modeGone = null; return; }
        if (this.modeGone === null || now < this.modeGone) this.modeGone = now;
        if (now - this.modeGone >= MODE_WAIT) { this.modeGuess = true; this.mode = 'COMFORT'; this.modeAt = now; this.activeSince = null; }
    }
    // (1.5.32, the user: the RPM gauges move in jerks) the rpm drawn eases towards the rpm the car sent (RPM_EASE_MS), so a
    // gauge moves at every frame instead of jumping at each value the car sends; the shift light, the engine stopped and
    // the checks above use the rpm as sent. A big jump (more than RPM_SNAP), the first value and an engine stopped or starting (under
    // 100) are drawn at once.
    shownRpm(now) {
        if (this.rpm === null) { this.drawn = null; return null; }
        const d = this.drawn;
        if (!d || this.rpm < 100 || d.v < 100 || Math.abs(this.rpm - d.v) > RPM_SNAP || now < d.at) { this.drawn = { v: this.rpm, at: now }; return Math.round(this.rpm); }
        const dt = now - d.at; if (dt > 0) { d.v += (this.rpm - d.v) * (1 - Math.exp(-dt / RPM_EASE_MS)); d.at = now; }
        if (Math.abs(this.rpm - d.v) < 5) d.v = this.rpm;
        const r = Math.round(d.v / 10) * 10;
        if (typeof d.shown !== 'number' || Math.abs(r - d.shown) >= (this.rpmStep || RPM_STEP)) d.shown = r;   // (1.6.3) the step chosen in Hidden settings
        return d.shown;
    }
    /** (1.5.32) the drawn rpm still on its way to the car's (the background app then draws more often) */
    rpmMoving() { return !!(this.drawn && this.rpm !== null && Math.abs(this.rpm - this.drawn.v) >= Math.max(RPM_MOVING_LEAST, this.rpmStep || RPM_STEP)); }
    rpmSample(rpm, now) {
        if (this.drawn && this.rpm !== null) this.shownRpm(now);   // eased up to now towards the old value, then on from there
        this.rpm = typeof rpm === 'number' && isFinite(rpm) && rpm >= 0 && rpm <= 10000 ? rpm : null;
        this.rpmAt = this.rpm === null ? null : now;
        if (this.rpm === null) this.runningSeen = false;
        else if (this.rpm >= 100) this.runningSeen = true;
    }
    /** Why the rpm cannot be drawn now, or null (1.7.98: of its own, outputs.js asks it too). */
    rpmWhy(now, cfg) {
        if (!(this.rpmAt !== null && now >= this.rpmAt && now - this.rpmAt <= 1800)) return 'rpm_unknown';
        // Fresh zero RPM after a running sample is a live stopped engine, not
        // a reason to release the display at every automatic stop/start.
        // A cold boot still waits for the engine; stale/invalid data and
        // lifecycle/provider loss keep their normal release behavior.
        // (1.5.5, the user: eDrive shows no HUD) an eDrive car (PHEV) drives off on its electric motor: the engine may not
        // run for the whole drive, so with the eDrive profile a fresh zero RPM shows the display (the bar empty until the
        // engine starts); the other profiles still wait for the engine after a cold boot
        if (this.rpm < 100 && !this.runningSeen && cfg.engineProfile !== 'hybrid' && !this.eDrive) return 'engine_stopped';
        return this.rpm > cfg.maxRpm + 1000 ? 'rpm_invalid' : null;
    }
    evaluate(now, ready, config, requireRpm) {
        const cfg = settings(config); this.rpmStep = cfg.rpmStep; this.guessMode(now, cfg);
        const fresh = (at, ttl) => at !== null && now >= at && now - at <= ttl;
        let reason = cfg.displayMode === 'all' ? 'all_modes' : 'sport';
        if (!cfg.appEnabled) reason = 'disabled';
        else if (!Object.prototype.hasOwnProperty.call(PROFILES, cfg.engineProfile)) reason = 'profile_unknown';
        else if (!ready) reason = 'renderer_unavailable';
        else if (!fresh(this.modeAt, 3500)) reason = 'mode_unknown';
        else if (cfg.displayMode === 'sport' && AUTOMATIC_MODES.indexOf(this.mode) < 0) reason = 'not_sport';
        else if (requireRpm !== false && this.rpmWhy(now, cfg)) reason = this.rpmWhy(now, cfg);
        else if (cfg.displayMode === 'sport' && (this.activeSince === null || now - this.activeSince < 1000)) reason = 'stabilizing';
        const show = reason === 'sport' || reason === 'all_modes';
        return { show: show, reason: reason, mode: this.mode, modeRaw: this.modeRaw, modeGuess: this.modeGuess, rpm: this.shownRpm(now), engineStopped: this.rpm !== null && this.rpm < 100,
            shift: show && this.rpm >= shiftSpec(cfg).shift && cfg.shiftGoal !== 'off', config: cfg };
    }
}
// The settings a display draws with in a drive mode (1.3.84): its group's own screen over the common one, when the
// group shows the Redline app with a screen of its own; else the settings as they are. Kept per normalised settings
// (the same object while nothing changes), so a frame does not normalise again.
const SCREENS = new WeakMap();
function screenSettings(cfg, display, mode) {
    const d = display === 'hud' ? 'hud' : 'cluster', e = displayConfig.modeEntry(cfg, d, mode);
    if (e.out !== 'redline' || !e.screen) return cfg;
    const snap = cfg[NORMALISED], key = d + '|' + e.group;
    let per = snap && SCREENS.get(snap);
    if (per && per[key]) return per[key];
    const out = settings(Object.assign({}, cfg, displayConfig.screenValues(e.screen, d)));
    if (snap) { if (!per) { per = {}; SCREENS.set(snap, per); } per[key] = out; }
    return out;
}
module.exports = { Policy, DEFAULTS, FRAME_RATE, PROFILES, settings, modeOf, SPORT, screenSettings, unchanged };
