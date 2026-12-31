'use strict';
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { settings } = require('../../apps/cluster_redline/policy');
const D = require('../../apps/cluster_redline/display-config');
const project = path.resolve(process.argv[2] || '');
const stage = path.resolve(process.argv[3] || path.join(project, 'dist/cluster_redline'));
if (!process.argv[2]) throw new Error('Pass the original idrive7-apps project path');
const { headUnit } = require(path.join(project, 'kit/tools/hu-stub'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cluster-profile-'));
// Saved shift threshold survives; retired scales/prefixes must no longer override presets.
fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ shiftRpm: 6200, redlineRpm: 6800, maxRpm: 8000, gearPrefix: 'S', torqueScale: 1500, autoSport: false, frameRate: 60 }));
let frames = 0;
const hu = headUnit(stage, { dataDir: dir, image: async () => { frames++; }, log: { info() {}, warn() {}, error() {} } });
function effective() {
    // (the drive-mode setup is kept outside app.json: read too)
    const raw = {}; hu.spec.settings.map((s) => s.key).concat(['hudModeSetup', 'clusterModeSetup', 'shiftGoal']).forEach((k) => { raw[k] = hu.settings.get(k); }); return settings(raw);
}
(async () => {
    try {
        hu.start(); await new Promise((r) => setTimeout(r, 30));
        assert(frames > 0, 'actual app entry must draw settings on startup');
        assert.strictEqual(effective().appEnabled, false, 'legacy OFF must survive upgrade');
        const listeners = process.listenerCount('exit');
        hu.settings.set('appEnabled', true); assert.strictEqual(process.listenerCount('exit'), listeners + 1);
        hu.settings.set('appEnabled', false); assert.strictEqual(process.listenerCount('exit'), listeners, 'OFF must stop its worker and remove the shutdown listener');
        assert.strictEqual(effective().shiftRpm, 6000, '(1.6.43) the saved number no longer counts');
        assert.strictEqual(effective().frameRate, 15, 'saved 60fps must not override the fixed ceiling');
        assert.strictEqual(effective().redlineRpm, 6000); assert.strictEqual(effective().maxRpm, 7000);
        assert.strictEqual(effective().gearPrefix, undefined); assert.strictEqual(effective().torqueScale, 500);
        assert.strictEqual(effective().sportClusterOutput,'redline');assert.strictEqual(effective().sportHudOutput,'stock');
        const chooseNext=()=>{hu.handlers.BTN_VALUE_UP();hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();};
        // Basic tab: the first setup helper and the phone app (1.7.43), app, settings per driver, HUD lamps, Alerts (1.6.8), then Vehicle preset (its own list since 1.3.x: engine profile, power
        // unit, torque unit, shift rpm); the test pressed through the old flat list and had stopped reaching the engine profile
        hu.handlers.BTN_NEXT();hu.handlers.BTN_NEXT();hu.handlers.BTN_NEXT();hu.handlers.BTN_NEXT();hu.handlers.BTN_NEXT();hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();chooseNext();assert.strictEqual(effective().engineProfile,'diesel');assert.strictEqual(effective().shiftRpm,4400);
        hu.handlers.BTN_NEXT();chooseNext();assert.strictEqual(effective().powerUnit,'kW');
        hu.handlers.BTN_NEXT();chooseNext();assert.strictEqual(effective().torqueUnit,'kgfm');
        const drawn=()=>new Promise((r)=>setTimeout(r,60));
        // (1.7.72) the shift alert has its own screen: its buttons exist once it has been drawn
        hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();await drawn();hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();assert.strictEqual(effective().shiftGoal,'off');
        // (1.7.9) the HUD and cluster tabs: which screen first (the HUD: all modes common, Sport, ...; the cluster: Sport, ...), then
        // its menu, whose first buttons are what shows there: Redline app, Stock
        // (a screen's buttons exist once it has been drawn: wait for the frame, as a driver's press does)
        hu.handlers.BTN_HUD();hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();await drawn();hu.handlers.BTN_VALUE_UP();assert.strictEqual(D.modeSetup(effective(),'hud').sport.out,'redline');
        hu.handlers.BTN_NAV();hu.handlers.BTN_VALUE_UP();await drawn();hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();assert.strictEqual(effective().navDisplayMode,'excludeSport');
        // (1.5.0) Korean edition: the cluster settings show with Hidden settings (three presses on Basic) -> Cluster settings menu: On
        if(require(path.join(stage,'source/javascript/strings')).language()==='ko'){hu.handlers.BTN_BASIC();hu.handlers.BTN_BASIC();hu.handlers.BTN_BASIC();for(let i=0;i<4;i++)hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();assert.strictEqual(hu.settings.get('clusterMenu'),'on');}
        hu.handlers.BTN_CLUSTER();hu.handlers.BTN_VALUE_UP();await drawn();hu.handlers.BTN_NEXT();hu.handlers.BTN_VALUE_UP();assert.strictEqual(D.modeSetup(effective(),'cluster').sport.out,'stock');
        const saved=JSON.parse(fs.readFileSync(path.join(dir,'settings.json')));
        for(const key of ['appEnabled','engineProfile','powerUnit','torqueUnit','shiftGoal','hudModeSetup','clusterModeSetup','navDisplayMode','hudAlertStyle','clusterAlertStyle'])assert.strictEqual(saved[key],hu.settings.get(key),'persisted '+key);
        assert.strictEqual(saved._outputsV,1);
        assert(!hu.spec.settings.some(s => ['gearPrefix','redlineRpm','maxRpm','torqueScale','powerScale','autoSport','frameRate'].includes(s.key)));
        console.log('PASS: actual bilingual-ready entry/UI, legacy OFF and fixed 20fps migration, preset reset, four tabs and persisted per-display/NAV choices');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    process.exit(0);
})().catch((e) => { console.error(e); fs.rmSync(dir, { recursive: true, force: true }); process.exit(1); });
