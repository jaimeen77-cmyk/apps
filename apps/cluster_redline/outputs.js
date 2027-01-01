'use strict';
const { EventEmitter } = require('events');
const { Controller } = require('./controller');
const { Policy, settings, screenSettings } = require('./policy');
const { Telemetry } = require('./telemetry');
const RL=require('./redline-hud'),D=require('./display-config'),{navAllowed,rpmOutput}=D;
const { tr } = require('./strings');
const { UploadPacer } = require('./upload');
const presence = require('./preview-presence');
const SWEEP = require('./sweep');
// One socket and one upload allowance, with independently released outputs.
class OutputClient extends EventEmitter {
    constructor(client) {
        super(); this.client = client; this.refs = new Set(); this.listeners = [];
        ['ready', 'disconnected', 'layer', 'target'].forEach((name) => this.forward(name));
        const refused = (op, ref, reason) => {
            if (!ref || this.refs.has(ref)) this.emit('refused', op, ref, reason);
        };
        client.on('refused', refused); this.listeners.push(['refused', refused]);
    }
    forward(name) { const fn = (...args) => this.emit(name, ...args); this.client.on(name, fn); this.listeners.push([name, fn]); }
    get ready() { return this.client.ready; }
    get targets() { return this.client.targets; }
    get quarantine() { return this.client.quarantine || ''; }   // (1.5.102) cluster-render's loss guard
    image(options) { const ref = this.client.image(options); if (ref) this.refs.add(ref); return ref; }
    // the GPU flipbook's (flipbook.js, 1.3.62): an atlas, a palette and an effect layer; only with a client that has them
    get effect() { return typeof this.client.effect === 'function' ? (options) => { const ref = this.client.effect(options); if (ref) this.refs.add(ref); return ref; } : undefined; }
    get asset() { return typeof this.client.asset === 'function' ? (options) => { const ref = this.client.asset(options); if (ref) this.refs.add(ref); return ref; } : undefined; }
    get animate() { return typeof this.client.animate === 'function' ? (ref, o) => this.client.animate(ref, o) : undefined; }
    uniform() { return this.client.uniform.apply(this.client, arguments); }
    bind() { return this.client.bind.apply(this.client, arguments); }
    stop() { return this.client.stop.apply(this.client, arguments); }
    pixels() { return this.client.pixels.apply(this.client, arguments); }
    set() { return this.client.set.apply(this.client, arguments); }
    canPaint(ref) { return this.client.canPaint?this.client.canPaint(ref):true; }
    contendWhenSent(ref) {
        if (this.client.contendWhenSent) return this.client.contendWhenSent(ref);
        return this.client.set(ref, { contend: true });
    }
    showWhenSent(ref) {
        if (this.client.showWhenSent) return this.client.showWhenSent(ref);
        return this.client.set(ref, { visible: true });
    }
    drop(ref) { this.refs.delete(ref); return this.client.drop(ref); }
    close() { this.listeners.forEach((pair) => this.client.removeListener(pair[0], pair[1])); }
}
// (1.6.84) the one Redline layout element drawn meanwhile: null all of them (no such preview, or Whole layout), '' none
function onlyPart(cfg,pv){return !pv||pv.mode!=='boxon'||D.partsOf(pv).includes('RpmGauge')?null:D.partsOf(pv).join('+');}
function previewConfig(cfg,name,pv){
    const out=Object.assign({},cfg),sel=D.partsOf(pv);
    if(pv.tab==='nav'){out.hudNavigationEnabled=true;out.navDisplayMode='all';D.NAV_PARTS.forEach(p=>{if(sel.includes(p.key))out[p.prefix+'Hidden']=false;});}
    else sel.forEach(k=>{Object.assign(out,D.partShown(cfg,name,k));if(name==='hud'&&k==='Gear')out.hudAlertHidden=false;});
    // (1.6.84) one readout of a group being placed: the group drawn as its own ones, so it can stand out
    if(sel.some(k=>/^RlRead[A-D]$/.test(k))){out[name+'RlReadSplit']=true;out[name+'RlReadHidden']=false;}
    // (1.6.84) HUD arrangement with the features shown: only the part selected (arrange-boxes.js outlines the others)
    if(pv.mode==='boxon'&&name==='hud'){
        if(pv.tab!=='nav')out.hudNavigationEnabled=false;else D.NAV_PARTS.forEach(p=>{if(!sel.includes(p.key))out[p.prefix+'Hidden']=true;});
        if(!RL.active(cfg)&&D.partsFor('hud',cfg).every(p=>!sel.includes(p.key)))out.hudRpmGaugeHidden=out.hudGearHidden=out.hudAlertHidden=out.hudAuxLeftHidden=out.hudAuxRightHidden=out.hudRpmValueHidden=out.hudMarkHidden=true;
    }
    // (1.3.109) every screen: the navigation too, whatever it is set to
    if(pv.mode==='all'&&name==='hud'){out.hudNavigationEnabled=true;out.navDisplayMode='all';}
    return out;
}
function redlineHudShown(s){return !!(s&&s.requested&&s.layerState==='shown'&&s.targetState==='shown'&&s.targetHolder!=='stock'&&s.targetHolder!=='foreign');}
function sampleNavigation(){
    const lane=(d,hl)=>({directions:[d],other:[],highlighted:hl,blocked:false});
    return {visible:true,maneuverVisible:true,reason:'layout_preview',kind:'intersection',maneuver:'RIGHT',distanceText:'300 m',description:tr('Navigation preview'),provider:'PREVIEW',then:{maneuver:'LEFT',gap:120},destText:'12.4 km',
        lanes:{visible:true,lanes:[lane('LEFT',false),lane('STRAIGHT_ON',false),lane('STRAIGHT_ON',false),lane('RIGHT',true)]}};
}
class Outputs {
    constructor(client, clusterPainter, hudPainter) {
        this.client = client; this.policy = new Policy(); this.telemetry = new Telemetry(); this.upload = new UploadPacer();
        this.gear = '--'; this.gearMode = null; this.profile = null; this.order = 0;
        this.onBudget = (cap) => this.upload.budget(cap); this.onReady = () => this.upload.reset();
        client.on('budget', this.onBudget); client.on('ready', this.onReady);
        this.cluster = new Controller(new OutputClient(client), clusterPainter, hudPainter, { upload: this.upload, liveLayout: true });
        this.hud = new Controller(new OutputClient(client), clusterPainter, hudPainter, { upload: this.upload, liveLayout: true });
        [this.cluster, this.hud].forEach((out) => { out.policy = this.policy; out.telemetry = this.telemetry; });
    }
    // The last frame sent to the Redline HUD carries the turn signals (the overlay can step aside).
    get turnPainted() { return !!this.hud.turnPainted; }
    get refused() { return this.cluster.refused || this.hud.refused; }
    set refused(value) { this.cluster.refused = this.hud.refused = value; }
    get transitions() { return this.cluster.transitions.concat(this.hud.transitions).sort((a,b) => a.at-b.at).slice(-24); }
    hide() { this.cluster.hide(); this.hud.hide(); }
    // (1.5.105) a display's BC state, its settings (the drive mode's own screen over the common one) and whether it shows the
    // Redline face, for these settings and this drive mode: kept until either changes (no preview: those are worked out each frame)
    fixedFor(name, cfg) {
        const mode = this.policy.mode, memo = this.fixed || (this.fixed = {}), f = memo[name];
        if (f && f.cfg === cfg && f.mode === mode) return f;
        const which = name === 'hud' ? 'Hud' : 'Cluster', bcNow = D.bcModeNow(cfg, mode, which), bcShow = bcNow && (name === 'hud' || cfg.bcCluster !== 'yield');
        const local = bcNow ? cfg : screenSettings(cfg, name, mode);
        return (memo[name] = { cfg, mode, bcNow, local, rpm: (bcShow || rpmOutput(local, which, mode)) && D.faceVisible(local, name) });
    }
    /** (1.7.98) Why the face cannot be drawn for want of the rpm ('rpm_unknown', 'engine_stopped', 'rpm_invalid'), until it has been there for 2 s; null: it can. */
    rpmMissing(now, cfg) {
        const why = this.policy.rpmWhy(now, cfg);
        if (why) { this.rpmLostAt = now; this.rpmLost = why; return why; }
        return this.rpmLostAt !== null && this.rpmLostAt !== undefined && now - this.rpmLostAt < 2000 ? this.rpmLost : null;
    }
    tick(now, raw) {
        const cfg = settings(raw), prefix = cfg.displayMode === 'all' ? 'all' : 'sport';
        if (this.profile !== null && this.profile !== cfg.engineProfile) {
            this.hide(); this.policy.reset(); this.telemetry.clear();
        }
        this.profile = cfg.engineProfile;
        SWEEP.engine(this.policy.rpm, now);   // (1.6.30) an engine start arms the start-up sweep (sweep.js)
        const states = {}, order = this.order++ % 2 ? ['hud','cluster'] : ['cluster','hud'];
        // Settings layout editor: draw the part being moved even when it is hidden, unused
        // in the current drive mode or has no live data (sample guidance / lit alert).
        const preview = presence.fresh()?D.layoutPreview(cfg):null;
        // HUD turn signals go into the Redline HUD image while it is on screen (shown, its slot not held by the
        // stock HUD or another app); otherwise turn-overlay.js shows them above whatever the HUD shows.
        const turnPreview=!!(preview&&preview.display==='hud'&&/^(Turn|Blind)/.test(preview.part||'')),turnInLayer=false;   // (1.5.32, the user: draw the turn signal right, a little more memory is fine) always its own overlay layers (an opacity flip at each flash, no HUD frame redrawn); was !!this.hudShown
        this.turnInLayer=turnInLayer;
        order.forEach((name) => {
            // Turn signal and blind spot parts are previewed on their own overlay layers, not by the Redline face.
            const out=this[name],pv=preview&&preview.display===name&&(preview.mode||!/^(Turn|Blind|CarAlert|Door)/.test(preview.part||''))?preview:null;
            // BC mode (bc-follow.js, a cluster RPM row set to it): the page shows the Redline cluster...
            // (1.5.105, the user: the CPU; probe-2: 'screens' 1.9 ms a frame) without a preview, what follows from the settings and
            // the drive mode alone worked out once while they stay the same (the same settings object: policy.js settings())
            const fx=pv?null:this.fixedFor(name,cfg);
            const bcNow=fx?fx.bcNow:!pv&&D.bcModeNow(cfg,this.policy.mode,name==='hud'?'Hud':'Cluster'),bcShow=bcNow&&(name==='hud'||cfg.bcCluster!=='yield');
            // the drive mode's own screen (1.3.84) over the common one; the layout editor and BC mode keep theirs
            // (1.5.8) a favourite's try-out (part Screen): what the drive mode would show, its own screen too (the common
            // screen alone made two favourites that differ in their drive-mode screens look the same)
            const screenPv=!!(pv&&pv.part==='Screen'),bcPv=screenPv&&D.bcModeNow(cfg,this.policy.mode,name==='hud'?'Hud':'Cluster');
            const local=fx?fx.local:pv&&!screenPv?previewConfig(cfg,name,pv):bcNow||bcPv?cfg:screenSettings(cfg,name,this.policy.mode);
            const rpm=fx?fx.rpm:pv&&(pv.tab!=='nav'||pv.mode)?true:(bcShow||rpmOutput(local,name==='hud'?'Hud':'Cluster',this.policy.mode))&&D.faceVisible(local,name);
            // (1.3.109) the menu's preview: a sample route on the HUD with every screen, or with the screens set when the navigation is on
            const navigation=pv&&(pv.tab==='nav'||name==='hud'&&(pv.mode==='all'||(pv.mode==='on'||pv.mode==='dimon')&&D.navAllowed(local,this.policy.mode)))?sampleNavigation():this.navigation;
            const nav=name==='hud'&&(pv&&pv.tab==='nav'||!this.hudStock&&navAllowed(local,this.policy.mode)&&navigation&&navigation.visible);
            const selected=rpm||nav?'redline':'stock',needs=!pv&&rpm&&D.faceRpmNeeded(local,name);
            // (1.7.98, a cafe report: the phone's guidance came on the HUD only with the layout on No layout) no engine rpm to draw the
            // face with (none from the car, the engine not started yet): the guidance shows without the face, as with No layout
            const faceOff=name==='hud'&&needs&&nav?this.rpmMissing(now,cfg):null;if(name==='hud'&&!(needs&&nav))this.rpmLostAt=null;
            out.faceOff=faceOff;out.renderRpm=rpm&&!faceOff;out.aux=this.aux||{};out.ev=pv?null:this.ev||null;out.turn=this.turn||null;
            out.requiresRpm=needs&&!faceOff;out.preview=pv;out.turnPreview=name==='hud'&&turnPreview;out.turnInLayer=name==='hud'&&turnInLayer;
            out.profile = cfg.engineProfile; out.gear = this.gear; out.gearMode = this.gearMode;
            // the HUD's guidance, and the cluster's with Navigation focus (1.3.72), in the drive modes navigation shows in
            out.navigation = (name === 'hud' || local.clusterDesign === 'rl-navfocus') && navAllowed(local,this.policy.mode) ? navigation : null;
            // Navigation setting: the cluster gives way to route guidance (Waze over CarPlay / Android Auto, or any).
            // (1.6.44) not with Route & standstill, which shows the guidance itself
            const yielded=name==='cluster'&&!pv&&D.wazeYield(cfg,this.policy.mode)&&local.clusterDesign!=='rl-guide'&&!!this.guidanceYield;
            // An open door: the cluster gives way so the car's own door-open warning is not covered (door-alert.js).
            const doorYield=name==='cluster'&&!pv&&!!this.doorYield;
            // the cruise control (ACC) shown on the cluster (1.3.97, the helper's FASuS): the car's own ACC display is not covered
            const accYield=name==='cluster'&&!pv&&!!this.accYield;
            // the driver greeting (3 s at engine start) has the HUD and the cluster to itself
            const greeting=!pv&&!!this.greetingHold;
            // ...or steps it aside for Waze / the stock map
            const bcYield=name==='cluster'&&bcNow&&cfg.bcCluster==='yield';
            // (1.6.17, the user) the cluster's Music layout (the album cover) with no song: the cluster's own screen
            const musicYield=name==='cluster'&&!pv&&local.clusterDesign==='rl-music'&&!local.clusterRpmGaugeHidden&&!(this.aux&&this.aux.music);
            // the cluster's Lane lines before the helper has the camera's lines, or without it: the cluster's own screen
            const lanesYield=name==='cluster'&&!pv&&local.clusterDesign==='rl-lanes'&&!local.clusterRpmGaugeHidden&&!(this.aux&&this.aux.lanes);
            const blocked=name==='hud' && this.hudBlocked || yielded || doorYield || accYield || greeting || bcYield || lanesYield || musicYield;
            const ov = { displayMode: pv||bcShow||D.allOutput(local,name==='hud'?'Hud':'Cluster',this.policy.mode)||nav?'all':'sport', displayTarget: name === 'hud' ? 'hud' : 'map', hudExclusive: name === 'hud' && !this.mapExclusive /* (1.7.46) zoom-map.js: its box hides them then */ && D.hidesOthers(cfg, this.policy.mode), appEnabled: cfg.appEnabled && selected === 'redline' && !blocked };
            // (1.4.44, CPU) the display's settings with these four: the same object while they and the settings are the
            // same (a copy of 500+ keys, and its check, was ~0.3 ms a frame on the host)
            const memo = this.displayCfg || (this.displayCfg = {}), m = memo[name];
            const arg = m && m.local === local && m.displayMode === ov.displayMode && m.hudExclusive === ov.hudExclusive && m.appEnabled === ov.appEnabled ? m.arg : (memo[name] = Object.assign({ local, arg: Object.assign({}, local, ov) }, ov)).arg;
            // (1.4.45) the parking radar's place while it shows: the HUD's parts under it are not painted (hud-compose.js)
            out.avoid = name === 'hud' ? this.pdcAvoid || null : null; out.alertAvoid = name === 'hud' ? this.alertAvoid || null : null; out.overAvoid = name === 'hud' ? this.overAvoid || null : null; out.accAvoid = name === 'hud' ? this.accAvoid || null : null;   // (1.6.4) a vehicle alert's place; (1.7.2) a door's, a danger alert's
            out.only = name === 'hud' ? onlyPart(local, pv) : null; out.faint = name === 'hud' ? D.faintPart(preview) : null;   // (1.6.84; 1.6.86: with a turn signal, door or alert being placed too)
            states[name] = out.tick(now, arg);
            // (1.7.87) before 'stock', which a page that steps aside is too: the turn zoom map took it for a layout and the map off the cluster
            if(bcYield && cfg.appEnabled)states[name].reason='bc_yield';
            else if (selected === 'stock' && cfg.appEnabled) states[name].reason = 'stock';
            else if(greeting && cfg.appEnabled)states[name].reason='greeting';
            else if(doorYield && cfg.appEnabled)states[name].reason='door_yield';
            else if(accYield && cfg.appEnabled)states[name].reason='acc_yield';
            else if(yielded && cfg.appEnabled)states[name].reason='cluster_yield';
            else if(lanesYield && cfg.appEnabled)states[name].reason='lanes_wait';
            else if(blocked && cfg.appEnabled)states[name].reason=this.hudBlockReason || 'hud_safety';
        });
        this.hudShown=redlineHudShown(states.hud);
        const active = states.cluster.requested ? states.cluster : states.hud.requested ? states.hud :
            (cfg[prefix+'ClusterOutput'] === 'redline' ? states.cluster : states.hud);
        return Object.assign({}, active, { requested: !!(states.cluster.requested || states.hud.requested), outputs: states, config: cfg });
    }
    close() {
        this.cluster.close(); this.hud.close(); this.policy.reset(); this.client.close();
        this.client.removeListener('budget', this.onBudget); this.client.removeListener('ready', this.onReady);
    }
}
module.exports = { Outputs, previewConfig, onlyPart, sampleNavigation, redlineHudShown };
