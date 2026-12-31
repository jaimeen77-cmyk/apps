'use strict';
// (1.5.15) first: counts the canvases the drawing modules make, and caps the JS heap's new space (alloc-watch.js)
const allocWatch = require('./alloc-watch');
allocWatch.install();
// (1.5.17) looked at every 0.2 s: at 1 s it went past 8 MB to 16 between two looks (probe-9)
if (typeof setInterval === 'function') { const capTimer = setInterval(() => { allocWatch.capNewSpace(); if (allocWatch.cap()) clearInterval(capTimer); }, 200); if (capTimer.unref) capTimer.unref(); }
const fs = require('fs');
const path = require('path');
const mgu = require('./kit/mgu');
const { t } = require('./kit/i18n');
const { SettingsPage, W, H } = require('./settings-ui');
const { configure } = require('./settings-chrome');
const worker = require('./worker');
const { migrate } = require('./migrate');
const { mapStatus } = require('./output-status');
const { RenderQueue } = require('./render-queue');
const presence = require('./preview-presence');
const { DriverProfiles } = require('./driver-profiles');
const REASONS = {
    disabled: 'Automatic display off', renderer_unavailable: 'Waiting for cluster renderer',
    profile_unknown: 'Check engine profile', hybrid_engine_stopped: 'Hybrid engine stopped · hidden',
    renderer_refused: 'Renderer refused display', target_unavailable: 'Selected display target unavailable',
    mode_unknown: 'Waiting for drive mode', not_sport: 'Normal mode · hidden', rpm_unknown: 'Waiting for engine RPM',
    rpm_invalid: 'Check engine RPM', engine_stopped: 'Engine stopped · hidden', stabilizing: 'Confirming drive mode',
    recovering: 'Waiting for stable live signals', sport: 'Sport mode · display requested',
    comfort_plus: 'Comfort Plus · display requested',
    all_modes: 'All drive modes · display requested', stopped: 'Background app stopped',
    stock: 'Stock display',
    hud_safety: 'Check HUD guidance-yield settings',
    guidance_active: 'Stock navigation active · HUD released',
    guidance_calculating: 'Calculating route · HUD released',
    guidance_unknown: 'Waiting for navigation state · HUD released',
    guidance_stale: 'Navigation state stale · HUD released',
    guidance_unavailable: 'Navigation state unavailable · HUD released',
    navigation_maneuver_unknown: 'Waiting for navigation data · stock HUD preserved',
    navigation_provider_unknown: 'Waiting for navigation data · stock HUD preserved',
    navigation_calculating: 'Calculating route · HUD released',
    projection_unavailable: 'Waiting for phone guidance state · stock HUD preserved',
    projection_unknown: 'Waiting for phone guidance state · stock HUD preserved',
    projection_stale: 'Phone guidance state stale · stock HUD preserved',
    navigation_provider_mismatch: 'Waiting for phone guidance state · stock HUD preserved',
    renderer_recovering: 'Recovering renderer layer',
    renderer_quarantined: 'Renderer quarantined this app until the next ignition',
    cluster_yield: 'Route guidance active · cluster released',
    door_yield: 'Door open · cluster released for the car warning',
    acc_yield: 'Cruise control on · cluster released for the car display',
    greeting: 'Driver greeting',
};
// No logs: nothing goes to the system log or a log file. The kit's rotating log file (<id>.log) is removed
// and a folder put in its place so nothing can be appended to it; an earlier status file is removed too.
function quiet(ctx) {
    if (ctx.log) ['error', 'warn', 'info', 'debug'].forEach((level) => { ctx.log[level] = () => {}; });
    const file = path.join(ctx.dataDir, ((ctx.spec && ctx.spec.id) || 'cluster_redline') + '.log');
    [file, file + '.1', path.join(ctx.dataDir, 'cluster-redline-status.json')].forEach((p) => { try { if (fs.statSync(p).isFile()) fs.unlinkSync(p); } catch (e) {} });
    try { fs.mkdirSync(file); } catch (e) {}
}
mgu.run({ settingsUI: 'custom', async start(ctx) {
    quiet(ctx);
    configure(ctx);
    let old = {};
    try { old = JSON.parse(fs.readFileSync(path.join(ctx.dataDir, 'settings.json'), 'utf8')); } catch (e) {}
    migrate(ctx.settings, old);
    require('./bc-follow').recover(ctx.settings);   // (1.6.94) a BC page's setup left open as the app stopped
    // A new app process applies auto-start once; manual operation is independent.
    ctx.settings.set('appEnabled', ctx.settings.get('autoStart') === true);
    let background = null;
    const queue = new RenderQueue(render, report);
    const page = new SettingsPage(ctx.settings, () => queue.request(), ctx.spec.version);
    // Settings per driver (driver-profiles.js): whose settings are in use follows the head unit's user account.
    const drivers = new DriverProfiles({ settings: ctx.settings, signals: ctx.signals, log: ctx.log, fs, file: path.join(ctx.dataDir, 'driver-profiles.json'),
        keys: () => require('./settings-ui').driverKeys(ctx.settings.schema || []), changed: () => queue.request(),
        greet: (name, change) => require('./driver-greeting').driver(name, change), active: (on) => require('./driver-greeting').setEnabled(on),
        before: () => { if (page.bcFollow) page.bcFollow.driverLeaves(); page.driverLeaves(); }, applied: () => { if (page.bcFollow) page.bcFollow.show(); } });
    page.driverStatus = () => drivers.status();
    page.dataDir = ctx.dataDir;   // (My picture's GIFs for the settings previews: <data>/my-pictures/)
    // The BC button check (bc-diag.js): read once its screen is opened, redrawn on every change
    const bcDiag = new (require('./bc-diag').BcDiag)({ signals: ctx.signals, log: ctx.log, changed: () => queue.request() });
    page.bcDiag = bcDiag;
    // Following the BC button (bc-follow.js): a BC press moves the Redline cluster to that stock page's screen; the
    // design goes through the settings page's switch so each design keeps its own layout
    const bcFollow = new (require('./bc-follow').BcFollow)({ settings: ctx.settings, signals: ctx.signals, log: ctx.log, changed: () => queue.request(),
        apply: (values, display) => { const d = display === 'hud' ? 'hud' : 'cluster', v = Object.assign({}, values); delete v[d + 'Design']; page.setValues(Object.assign(values[d + 'Design'] ? page.designSwitch(values[d + 'Design'], d) : {}, v)); } });
    page.bcFollow = bcFollow;
    if (ctx.settings.get('_setupHelper') === 'new') page.openHelper(true);   // (1.6.111) a new install: the first setup helper, once
    // (1.4.12) leaving BC mode while a page (or a drive mode's own screen) is being set up for that display: finished and
    // saved first, so the common screen coming back does not take its changes
    bcFollow.beforeLeave = (d) => { const e = page.bcEdit; if (!e || (e.display === 'hud' ? 'hud' : 'cluster') !== d) return false; if (page.open === 'layout') { page.setPreview(false); page.placeDisplay = null; } page.bcSave(); return true; };
    bcFollow.editing = (d) => { const e = page.bcEdit; return e && (e.display === 'hud' ? 'hud' : 'cluster') === d ? e.snap || {} : null; };
    // 1.3.40-1.3.41 had its own on / off: on becomes BC mode in all drive modes (1.3.42)
    // (1.3.48 to 1.6.121 all the vehicle alerts came back here at every start: off, or chosen on the phone, they stay so now)
    // the Position check (1.3.93) never carries over an app start: whatever a new interface does while it is on, the next
    // start is as without it (an app that stopped in the middle of the check starts with it off)
    if (ctx.settings.get('positionCheck') === 'on') ctx.settings.set('positionCheck', 'off');
    if (ctx.settings.get('arTurnCheck') === 'on') ctx.settings.set('arTurnCheck', 'off');   // (1.5.60) the AR turn check too
    // the Fuel economy check (1.5.40) the same
    if (ctx.settings.get('economyCheck') === 'on') ctx.settings.set('economyCheck', 'off');
    // the Wiper check (1.5.41) the same
    if (ctx.settings.get('wiperCheck') === 'on') ctx.settings.set('wiperCheck', 'off');
    // 1.3.95: the nav-probe recording off once (the user's clean-up); it can be switched on again, then fetched by QR
    if (ctx.settings.get('navProbeReset95') !== true) { ctx.settings.set('navProbeLog', 'off'); ctx.settings.set('navProbeReset95', true); }
    // and the page for it never left open by an earlier run
    if (ctx.settings.get('navShare') === 'on') ctx.settings.set('navShare', 'off');
    if (ctx.settings.get('msgPageUntil')) ctx.settings.set('msgPageUntil', 0);   // (1.6.91) nor the phone's pairing
    if (ctx.settings.get('dpfPageUntil')) ctx.settings.set('dpfPageUntil', 0);   // (1.7.16) nor the DPF's values
    if (ctx.settings.get('bcFollow') === 'on') { if (ctx.settings.get('allClusterOutput') !== 'bc' && ctx.settings.get('sportClusterOutput') !== 'bc') ctx.settings.set('allClusterOutput', 'bc'); ctx.settings.set('bcFollow', 'off'); }
    // A preview left by an earlier process ends now; leaving the settings screen ends Position / size.
    if (ctx.settings.get('layoutPreview')) ctx.settings.set('layoutPreview', '');
    const SOFT_SAME_MS = 5000; let softLast = null, softAt = 0;
    if (ctx.ui && typeof ctx.ui.onVisible === 'function') ctx.ui.onVisible((name, visible) => { if (name === 'MAIN') softLast = null; if (name === 'MAIN' && !visible) page.leave(); });
    if (ctx.app && ctx.app.once) ctx.app.once('shutdown', () => { queue.stop(); drivers.stop(); bcDiag.stop(); bcFollow.stop(); });
    function report() {}   // no logs
    function syncWorker() {
        if (ctx.settings.get('appEnabled') === true && !background) background = worker.start(ctx);
        else if (ctx.settings.get('appEnabled') !== true && background) { background.stop(); background = null; }
    }
    ctx.settings.onChange((key) => {
        if (key === 'appEnabled') syncWorker();
        queue.request();
    });
    // MainApp starts a lightweight settings host; OFF stops live subscriptions and cluster output.
    syncWorker();
    // (1.5.16) the kit's display: on the GPU renderer or not, and covered by an HMI popup or the HMI's settings screen
    // (the kit's own test, display.js _shown)
    const disp = ctx.ui && ctx.ui.display;
    const softFrames = () => { try { return !!(disp && typeof disp.active === 'function' && !disp.active()); } catch (e) { return false; } };
    const coveredByHmi = () => { try { const u = ctx.ui; return !!(u && ((typeof u.hasFocus === 'function' && !u.hasFocus('MAIN')) || (typeof u.isVisible === 'function' && u.isVisible('SETTINGS')))); } catch (e) { return false; } };
    function sameSoft(cv) {
        if (!softFrames() || !cv || typeof cv.words !== 'function') { softLast = null; return false; }
        let b; try { const w = cv.words(); b = Buffer.from(w.buffer, w.byteOffset, w.byteLength); } catch (e) { softLast = null; return false; }
        const now = Date.now();
        if (softLast && now - softAt < SOFT_SAME_MS && softLast.equals(b)) return true;
        softLast = Buffer.from(b); softAt = now; return false;
    }
    async function render() {
        const wt = typeof process !== 'undefined' && process.cpuUsage ? require('./work-meter').start() : null;   // (1.5.73) the settings screen's time measured (work-meter.js), up to its picture handed over
        let state = background && background.status ? background.status() : null;
        if (state && (!isFinite(Date.parse(state.at)) || Date.now() - Date.parse(state.at) > 5000)) state = null;
        const reason = !ctx.settings.get('appEnabled') ? 'disabled' : state && state.reason;
        let status=t(REASONS[reason] || 'Waiting for background app');
        if (reason !== 'disabled' && state && state.outputs) status=['cluster','hud'].map((name)=>{
            const out=state.outputs[name];
            let message=REASONS[out.reason] || 'Waiting for status';
            if(out.requested) message=name==='cluster' ? mapStatus(out) : out.targetState==='shown' ? 'HUD area acquired' : 'Waiting for HUD area';
            return t(name==='cluster'?'Cluster':'HUD')+': '+require('./strings').tr(message)+(out.reason==='renderer_quarantined'&&out.quarantine?' ('+out.quarantine+')':'');
        });
        const cv = page.draw(ctx.canvas(W, H), status, state);
        page.targets = cv.targets;
        // (1.5.87, probe 1.5.86: 70 MB of new full-screen pictures in 30 s at this line while the menu was used, the app's
        // CPU 47-69%) with no GPU renderer showing the page the kit plays every frame into a new picture before it sees
        // that its pixels did not change; a page drawn the same as the last one (a BC press, a setting changed elsewhere)
        // is not handed over again; once every SOFT_SAME_MS anyway, and after the screen is opened again
        if (sameSoft(cv)) { require('./work-meter').add('menu', wt); return; }
        const shown = ctx.ui.image('MAIN_GFX', cv); require('./work-meter').add('menu', wt);
        await shown;
        // (1.5.16) a software frame (no GPU renderer showing the page): its picture and PNG collected soon (alloc-watch.js)
        if (softFrames()) allocWatch.relieve(Date.now());
    }
    // (1.4.56, Korean edition) every input goes through page.guard: nothing while driving with the lock on
    const G = (fn) => typeof page.guard === 'function' ? page.guard(fn) : fn;
    ctx.ui.onClick('BTN_BASIC', G(() => page.tapBasic()));   // three presses: the hidden Driving lock tab
    // (1.4.54) HUD three times opens the hidden cluster settings; the CLUSTER bar button does nothing until then
    ctx.ui.onClick('BTN_HUD',G(()=>page.tapHud()));
    ctx.ui.onClick('BTN_CLUSTER',G(()=>page.tapCluster()));
    // NAV pressed again (on the navigation tab) opens Favorites, so the bar buttons reach it without a new button.
    ctx.ui.onClick('BTN_NAV',G(()=>page.selectTab(page.tab===3&&!page.open?4:3)));
    ctx.ui.onClick('BTN_PREVIOUS', G(() => page.move(-1)));
    ctx.ui.onClick('BTN_NEXT', G(() => page.move(1)));
    ctx.ui.onClick('BTN_VALUE_DOWN',G(()=>page.back()));
    ctx.ui.onClick('BTN_VALUE_UP',G(()=>page.open?(typeof page.press==='function'?page.press():page.choose(page.choice)):page.activate()));   // (1.5.2) a layout: show, then select
    // Native RHMI bar buttons remain usable without a GPU/touch renderer.
    ctx.onTap(G((x, y) => {
        const target = (page.targets || []).find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
        if (target) target.act();
    }));
    ctx.onTab(G((i) => page.tapTab(i)));   // (1.4.54) the index among the visible tabs
    ctx.onLayout(() => queue.request());
    // (1.5.9) why the app closes (the user's probe.txt: restarts with no error in the log): a blocked event loop (the
    // head unit closes an app that stops answering) and the system's signals are written to the app's own log
    if (typeof setInterval === 'function' && typeof process !== 'undefined') {
        // (1.5.67, the user) to the app's own small file (app-log.js note), as the kit's log is a folder: start, blocked, signal, exit
        const AL = require('./app-log'), mbNow = () => Math.round(process.memoryUsage().rss / 1048576);
        AL.note(ctx.dataDir, 'start pid ' + process.pid + ' (rss ' + mbNow() + ' MB)');
        try { process.on('exit', (code) => AL.note(ctx.dataDir, 'exit code ' + code + ' (rss ' + mbNow() + ' MB)')); } catch (e) {}
        let lagAt = Date.now();
        const lag = setInterval(() => { const now = Date.now(), late = now - lagAt - 1000; lagAt = now; allocWatch.noteLag(late); if (late >= 1500) AL.note(ctx.dataDir, 'event loop blocked ' + late + ' ms (rss ' + mbNow() + ' MB)'); }, 1000);
        if (lag && lag.unref) lag.unref();
        ['SIGTERM', 'SIGHUP', 'SIGINT'].forEach((sig, i) => { try { process.once(sig, () => { AL.note(ctx.dataDir, 'signal ' + sig + ' (rss ' + mbNow() + ' MB): closing'); process.exit([143, 129, 130][i]); }); } catch (e) {} });
    }
    // (1.5.17) the head unit short of memory: the scenes' pools let go and a collection at once (every 2 s a look); and
    // while the app's screen is not open, a collection every minute (alloc-watch.js pressure / idle)
    if (typeof setInterval === 'function') {
        const trim = () => require('./retained-scene').trimAll();
        const mem = setInterval(() => { const now = Date.now(); if (!allocWatch.pressure(now, trim)) { let open = false; try { open = !!(ctx.ui && ctx.ui.isVisible && ctx.ui.isVisible('MAIN')); } catch (e) {} let rss; try { rss = process.memoryUsage().rss; } catch (e) {} allocWatch.idle(now, open, undefined, undefined, rss, trim); } }, 2000);
        if (mem.unref) mem.unref();
    }
    // GPU hosts can tick at their own refresh rate despite the requested 2 fps.
    // Only the periodic status refresh is throttled; menu actions still redraw immediately.
    let periodicAt = -Infinity, wasCovered = false;
    ctx.loop('MAIN', 2, () => {
        const now = Date.now();
        // (1.5.16, probe-5/6: ~100 MB of new pictures in 30 s after `covered by the HMI`, then the app restarted) with no
        // GPU renderer showing the page, each status refresh is a new full-screen picture and its PNG: every 3 s then,
        // and none while an HMI screen covers it (drawn again as it goes); menu actions still redraw at once
        const cov = coveredByHmi();
        if (wasCovered && !cov) periodicAt = -Infinity;
        wasCovered = cov;
        const gap = cov ? Infinity : softFrames() ? 3000 : 500;
        // Position / size previews last only while this screen is drawn (preview-presence.js).
        presence.touch(now);
        if (now < periodicAt || now - periodicAt >= gap) { periodicAt = now; queue.request(); }
    });
    // Static native button labels are set once, not on every position update.
    await Promise.all([ctx.ui.text('BTN_VALUE_DOWN','Back'),ctx.ui.text('BTN_VALUE_UP','Select')]);
    await queue.flush();
} });
