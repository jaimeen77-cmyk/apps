'use strict';
const { Policy, settings } = require('./policy');
const gear = require('./gear');
const { shiftGear } = require('./shift-alert');
const { Telemetry } = require('./telemetry');
const { UploadPacer } = require('./upload');
const { placement } = require('./layout');
const BOX = require('./hud-box');
const FB = require('./flipbook'), { Flipbook } = FB, { PictureLayer } = require('./picture-layer');
// Only these exact server contracts describe a lost layer or temporary
// resource/attachment failure. Malformed frames, unsupported targets, native
// slot refusals and guard decisions must not become retry loops.
const RETRY_MS = [2000, 5000, 10000], AGAIN_MS = 30000, FACE_MS = 3000;   // (1.7.77) then every AGAIN_MS, as the overlays (overlay-hold.js): it stopped for good after the third
// (1.6.29) Evening mode: the colour added to the frame's bright parts as they are sent (evening.js)
let EVENING = null; try { EVENING = require('./evening'); } catch (e) {}
let SWEEP = null; try { SWEEP = require('./sweep'); } catch (e) {}   // (1.6.30) the start-up sweep
function transientFailure(op, reason) {
    return ((op === 'frame' || op === 'set') && reason === 'no such layer') ||
        (op === 'layer' && (reason === 'too many layers' || reason === "the service's pixel memory is full")) ||
        (op === 'layer-state' && reason === 'image buffer or quad refused');
}
// (1.5.100) the regions' rows copied into the sent-frame snapshot (the rest of it is the same already)
function copyRegions(previous,next,w,regions){
    const h=previous.length/(w*4);
    regions.forEach(r=>{const x0=Math.max(0,r.x),x1=Math.min(w,r.x+r.w),y1=Math.min(h,r.y+r.h);if(x1<=x0)return;
        for(let y=Math.max(0,r.y);y<y1;y++){const a=(y*w+x0)*4;next.copy(previous,a,a,a+(x1-x0)*4);}});
}
try { require('./opt-watch').add('controller.js copyRegions', copyRegions); } catch (e) {}
class Controller {
    constructor(client, painter, hudPainter, options) {
        options = options || {};
        this.client = client; this.painter = painter; this.hudPainter = hudPainter; this.policy = new Policy();
        this.ref = 0; this.previous = null; this.evKey = ''; this.sentTint = ''; this.layerState = 'hidden'; this.refused = false;
        this.profile = null; this.layerRate = null;
        this.gear = '--'; this.gearMode = null; this.telemetry = new Telemetry(); this.layerScale = null;
        this.upload = options.upload || new UploadPacer(); this.ownsUpload = !options.upload; this.liveLayout = !!options.liveLayout;
        this.retryAfter = 0; this.recoverySince = null; this.recovering = false;
        this.transitions = []; this.lastReason = null;
        client.on('budget', (cap) => this.upload.budget(cap));
        // the Animation layout's GIFs on the GPU (flipbook.js, 1.3.62), one per display this controller shows
        this.flips = {};
        this.targetName = null; this.targetStates = {}; this.paintKey = null;
        this.renderCache = null;
        this.lean = ''; this.alone = false; this.faced = false;   // (1.7.98) leanFor()
        this.tight = false; this.box = null;   // (1.7.77) hud-box.js: the HUD's picture only as large as what is drawn, once the whole one was refused
        this.now = 0; this.failure = null; this.healthySince = null; this.layerReason = '';
        client.on('disconnected', () => { this.hide(); this.targetStates = {}; this.policy.reset(); this.telemetry.clear(); this.gear = '--'; this.gearMode = null; });
        client.on('refused', (op, ref, reason) => {
            // Delayed answers about an already dropped layer (including its
            // drop acknowledgement) cannot disable a newer live layer.
            if (op === 'drop' || (ref && ref !== this.ref)) return;
            this.fail(op, reason);
        });
        client.on('ready', () => { this.hide(); this.targetStates = {}; this.policy.reset(); this.refused = false; this.failure = null; this.tight = false; this.box = null; this.lean = ''; this.alone = false; });
        client.on('layer', (ref, state, reason) => {
            if (ref !== this.ref) return;
            this.layerState = state; this.layerReason = reason || '';
            if (state === 'error') this.fail('layer-state', this.layerReason);
            else if (state === 'shown') this.healthySince = this.now;
            else this.healthySince = null;
        });
        client.on('target', (target, state, holder, reason, guideDisabled) => {
            if (target !== 'map' && target !== 'panel' && target !== 'hud') return;
            this.targetStates[target] = { state: state, holder: holder || '', reason: reason || '', guideDisabled: !!guideDisabled };
        });
    }
    hide() {
        if (this.ref) this.client.drop(this.ref);
        this.ref = 0; this.previous = null; this.paintKey = null; this.layerState = 'hidden'; this.turnPainted = false;
        if (this.ownsUpload) this.upload.reset();
        this.placementKey = null;
        this.targetName = null; this.layerReason = ''; this.healthySince = null;
        this.navContend = false;
        if(this.renderCache)this.renderCache.reset();
        Object.keys(this.flips || {}).forEach((k) => this.flips[k].hide());
        // Target events describe the renderer's global slot, not this ref.
        // Keep the latest ownership through a drop: a new layer need not
        // produce another target event if the native slot has not changed.
    }
    /** (1.7.39) others-off.js: the HUD face and its picture as overlay layers from z on, above that one; null: as before. In place. */
    lift(z) {
        z = z || 0; if (z === (this.lifted || 0)) return; this.lifted = z;
        const at = (ref, up, own) => { if (ref) this.client.set(ref, z ? { klass: 'overlay', z: z + up } : { klass: 'content', z: own }); };
        at(this.ref, 0, 100); Object.keys(this.flips || {}).forEach((k) => at(this.flips[k].ref, 1, 101));
    }
    yieldGuidance() {
        // Retain the RPM image while letting the native HUD own the slot.
        // Missing/stale maneuvers clear on the next paced frame; they must
        // never make a fresh RPM image repeatedly drop and re-upload.
        if (this.ref && this.navContend) this.client.set(this.ref, { contend: false });
        this.navContend = false;
    }
    fail(op, reason) {
        const attempts = this.failure ? this.failure.attempts : 0;
        const retryable = transientFailure(op, reason || '');
        this.failure = { op: op || '', reason: reason || '', retryable: retryable,
            attempts: attempts, exhausted: retryable && attempts >= RETRY_MS.length,
            nextAt: retryable ? this.now + (attempts < RETRY_MS.length ? RETRY_MS[attempts] : AGAIN_MS) : null };
        if (retryable && BOX.MEMORY.indexOf(reason) >= 0 && this.targetName === 'hud') {
            // (1.7.98) what is drawn with the face was refused too: the guidance alone from now on (leanFor)
            if (this.tight && this.faced) this.lean = this.leanKey || 'any';
            this.tight = true; this.box = null;   // small again, it grows with what is drawn: it stayed as large as it was refused
        }
        this.hide(); this.refused = true;
    }
    /** (1.7.98, a cafe report: the phone's guidance came on the HUD only with the layout on No layout) whether the guidance is drawn
     *  without the HUD face: the picture with both was refused for the renderer's memory even as small as it gets. Without a turn
     *  the face is asked for again, as often as before; another layout is a new try. */
    leanFor(cfg, guided) {
        this.leanKey = [cfg.hudDesign, cfg.hudWidthScale, cfg.hudHeightScale].join('|');
        if (this.lean && this.lean !== this.leanKey) this.lean = '';
        if (this.lean && !this.alone && this.faced && this.ref && this.now - this.madeAt >= FACE_MS) this.lean = '';   // there is room for it again
        const alone = !!this.lean && guided;
        if (alone !== this.alone) {
            this.alone = alone;
            if (alone) { this.hide(); this.box = null; if (this.refused && this.failure && this.failure.retryable) { this.refused = false; this.failure = null; } }
        }
        return alone;
    }
    /** (1.7.78) another of the app's pictures was refused for the memory: the HUD's gives back what it does not draw on. True when it did. */
    shrink() {
        if (this.tight || !this.hudPainter || !this.hudPainter.fullTarget) return false;
        this.tight = true; const had = !!this.ref; if (had) this.hide();
        return had;
    }
    tick(now, config) {
        this.now = now;
        const cfg = settings(config);
        if (this.profile !== null && this.profile !== cfg.engineProfile) {
            this.hide(); this.policy.reset();
            this.telemetry.clear();
        } else if (this.ref && (this.layerRate !== cfg.frameRate || this.targetName !== cfg.displayTarget || (!this.liveLayout && this.layerScale !== cfg.widgetScale))) this.hide();
        this.profile = cfg.engineProfile;
        const alone = cfg.displayTarget === 'hud' && !!this.hudPainter && !!this.hudPainter.fullTarget && this.leanFor(cfg, this.renderRpm !== false && !this.preview && !!(this.navigation && this.navigation.visible));
        const targetBefore = this.targetStates[cfg.displayTarget] || {};
        const otherOwns = targetBefore.holder === 'stock' || targetBefore.holder === 'foreign';
        // Rebuild only our failed image, with fresh live data and a bounded
        // backoff. Native acquisition/parking/lock recovery stays native; no
        // periodic layer churn, service restart or guard reset is performed.
        if (this.refused && this.failure && this.failure.retryable &&
            now >= this.failure.nextAt && !otherOwns && this.policy.evaluate(now, this.client.ready, cfg,this.requiresRpm).show) {
            this.refused = false; this.failure.attempts++; this.failure.nextAt = null;
        }
        if (this.failure && !this.refused && this.healthySince !== null && now - this.healthySince >= 30000)
            this.failure = null;
        const d = this.policy.evaluate(now, this.client.ready && !this.refused, cfg,this.requiresRpm);
        d.gear = gear.display(this.gear, this.gearMode, 'auto');
        if (d.shift && !shiftGear(d.gear)) d.shift = false;   // (1.6.43, the user) the shift alert only in S and M
        // Layout preview: show the face without waiting for an engine and light the alert being moved.
        if (this.preview && d.show) {
            if (typeof d.rpm !== 'number') d.rpm = 0;
            if (this.preview.part === 'Alert' || this.preview.display === 'hud' && this.preview.part === 'Gear') d.shift = true;
        }
        // (1.5.102) kept off the display by cluster-render's loss guard (0.9.0): said so, with its reason
        if (d.reason === 'renderer_unavailable' && this.client.quarantine) { d.reason = 'renderer_quarantined'; d.quarantine = String(this.client.quarantine).slice(0, 160); }
        if (this.refused && this.failure && d.reason === 'renderer_unavailable') d.reason = this.failure.retryable && !this.failure.exhausted ? 'renderer_recovering' : 'renderer_refused';
        d.recovery = this.failure ? Object.assign({ state: this.refused ? this.failure.retryable && !this.failure.exhausted ? 'waiting' : 'failed' : 'retrying' }, this.failure) : null;
        Object.assign(d, this.telemetry.read(d.rpm, now));
        d.targetName = cfg.displayTarget;
        const target = this.targetStates[cfg.displayTarget] || {};
        d.layerReason = this.layerReason;
        d.targetState = target.state || 'idle'; d.targetHolder = target.holder || ''; d.targetReason = target.reason || '';
        d.guidanceRequested = cfg.displayTarget === 'map'; d.guidanceDisabled = !!target.guideDisabled;
        const panel = cfg.displayTarget === 'panel', hud = cfg.displayTarget === 'hud';
        const painter = hud ? this.hudPainter : this.painter;
        d.navigation = hud || cfg.clusterDesign === 'rl-navfocus' ? this.navigation : null;
        d.renderRpm=this.renderRpm!==false&&!alone;d.faceOff=alone?'memory':this.faceOff||null;d.aux=this.aux||{};d.avoid=this.avoid||null;d.alertAvoid=this.alertAvoid||null;d.overAvoid=this.overAvoid||null;d.accAvoid=this.accAvoid||null;d.only=typeof this.only==='string'?this.only:null;d.faint=this.faint||null;
        // HUD turn signals (worker: TurnSignal.read); a turn signal part being moved shows both, lit.
        const turn=this.turn||{};d.indicator=turn.indicator||'off';d.turnLit=!!turn.lit;d.turnStep=turn.step||0;d.turnPreview=!!(this.turnPreview||this.preview&&/^(Turn|Blind)/.test(this.preview.part||''));d.turnInLayer=!!this.turnInLayer;
        d.rendering=this.renderCache?this.renderCache.stats():null;
        const targetWidth = panel ? 1920 : hud ? 800 : 1088, targetHeight = panel ? 720 : 480;
        const geometry = cfg.displayTarget + ':' + targetWidth + 'x' + targetHeight;
        if (d.show && (!painter || cfg.displayTarget === 'unknown' || String(this.client.targets || '').split(',').indexOf(geometry) < 0)) {
            d.show = false; d.reason = 'target_unavailable';
        }
        if (!d.show) {
            if (this.ref && ['rpm_unknown', 'mode_unknown', 'rpm_invalid'].indexOf(d.reason) >= 0) { this.recovering = true; this.retryAfter = now + 2000; }
            this.recoverySince = null;
            if (['disabled', 'not_sport', 'engine_stopped', 'hybrid_engine_stopped'].indexOf(d.reason) >= 0) this.recovering = false;
        } else if (this.recovering) {
            if (this.recoverySince === null) this.recoverySince = now;
            if (now < this.retryAfter || now - this.recoverySince < 1000) { d.show = false; d.reason = 'recovering'; }
            else this.recovering = false;
        }
        if (this.lastReason !== d.reason) {
            this.transitions.push({ at: now, reason: d.reason, target: d.targetState });
            this.transitions = this.transitions.slice(-12); this.lastReason = d.reason;
        }
        if (!d.show) { this.hide(); return Object.assign(d, { requested: false, layerState: this.layerState }); }
        const rect = painter.fullTarget ? {x:0,y:0,w:targetWidth,h:targetHeight} : placement(cfg, cfg.displayTarget, painter);
        const placementKey = [rect.x, rect.y, rect.w, rect.h].join('|');
        const navContend = hud && cfg.hudNavigationEnabled && !!(d.navigation && d.navigation.visible);
        if (hud && !navContend) this.yieldGuidance();
        d.placement = rect;
        // (1.6.113) on electricity: the rpm bar shows the electric power (electric-power.js)
        d.ev = this.ev && !this.preview && d.renderRpm && typeof d.rpm === 'number' && d.rpm < 100 ? this.ev : null;
        // (1.6.30, the user) the start-up sweep (sweep.js): the drawn rpm runs to the gauge's top and back, once a start, once
        // this face is on the display; the shift light stays off meanwhile
        if (SWEEP && !this.preview && d.renderRpm && typeof d.rpm === 'number') {
            const sw = SWEEP.value(this, now, this.layerState === 'shown', (d.config && d.config.maxRpm) || 7000, d.rpm);
            if (sw !== null) { d.rpm = sw; d.shift = false; d.ev = null; }
        }
        d.flash = d.shift && Math.floor(now / 250) % 2 === 0;
        if (this.ref && this.placementKey !== placementKey) {
            if (this.liveLayout) this.client.set(this.ref, { x: rect.x, y: rect.y, w: rect.w, h: rect.h });
            else this.hide();
        }
        this.placementKey = placementKey;
        const tight = this.tight && hud && !!painter.fullTarget;
        const make = (at) => {
            this.madeAt = now;
            // Preserve alpha inside the image too; shrink its footprint so the
            // frame/text do not extend into the factory dials as 0.5.0 did.
            const lifted = hud && !!this.lifted;   // (1.7.39) others-off.js
            return this.client.image({ target: cfg.displayTarget, klass: panel || lifted ? 'overlay' : 'content', z: lifted ? this.lifted : 100,
                x: at.x, y: at.y, w: at.w, h: at.h, iw: tight ? at.w : painter.W, ih: tight ? at.h : painter.H, sampling: 'bilinear',
                // An exclusive image keeps its last complete frame if a write
                // fails; a nonexclusive image is hidden during the rewrite.
                // Alpha remains transparent over factory gauges. Other lower
                // custom layers in this compositor target are suspended.
                // Map requests stock-map takeover. HUD yields to stock content,
                // including guidance newly parked behind us. Stock unmapping is a
                // separate renderer policy (HUD defaults to disabled); this
                // app never changes it. Panel and HUD share a native scene ID,
                // so only the selected target has a layer here.
                // Follow the same guide hold as MapFeed on map only. The
                // renderer limits this to its supported maneuver-panel slots,
                // releases it with the map, and retains its guard/allowlist.
                // HUD contention is enabled after the composed pixels below.
                // Missing data yields the slot without destroying the RPM
                // image; native popup yielding and takeover limits still apply.
                visible: false, prewarm: false, exclusive: !hud, contend: !panel && !hud, guide_hold: !panel && !hud, fps: d.config.frameRate });
        };
        if (!this.ref) {
            if (tight && !this.box) this.box = BOX.start(cfg, painter.W, painter.H);
            this.ref = make(tight ? this.box : rect);
            if (!this.ref) { this.fail('layer', 'client did not create a layer'); d.show = false; d.reason = 'renderer_refused'; return d; }
            this.layerState = 'waiting';
            this.layerRate = d.config.frameRate;
            this.layerScale = cfg.widgetScale;
            this.targetName = cfg.displayTarget;
            this.exclusiveNow = !hud;
        }
        // (1.3.98) the HUD layer hides the layers under it (Waze on Map's HUD map) while asked (HUD · Hide Waze: in Sport, or
        // always); changed in place with set, no new layer
        if (hud && this.ref) { const ex = !!config.hudExclusive; if (this.exclusiveNow !== ex) { this.client.set(this.ref, { exclusive: ex ? 1 : 0 }); this.exclusiveNow = ex; } }
        // The Animation layout's GIF: drawn by the renderer from frames sent once (flipbook.js), so the image leaves it
        // out (a still placeholder: no repaint, nothing sent, for each new frame of it); painted as before until then.
        this.faced = d.renderRpm; this.flipbook(now, d, cfg, rect, painter, panel, hud);
        // Do not repaint a whole canvas 60 times/s when no source value changed.
        // Keep freshness/mode checks above this cache so stale signals still hide.
        const paintKey = painter.key ? painter.key(d) : [d.rpm,d.ev,d.shift,d.flash,d.gear,d.torqueNm,d.powerPS,d.torquePeak,d.powerPeak,JSON.stringify([cfg,d.renderRpm,d.aux,hud?d.navigation:null])].join('|');
        const ev = EVENING ? EVENING.current() : null, evKey = ev ? ev.key : '';
        if (this.previous && this.paintKey === paintKey && this.evKey === evKey && (!navContend || this.navContend)) return Object.assign(d, { requested: true, layerState: this.layerState });
        if (this.previous && this.client.canPaint && !this.client.canPaint(this.ref)) return Object.assign(d, { requested: true, layerState: this.layerState });
        if (this.previous && !this.upload.ready(now)) return Object.assign(d, { requested: true, layerState: this.layerState });
        if (!this.previous && !this.ownsUpload && !this.upload.ready(now)) return Object.assign(d, { requested: true, layerState: this.layerState });
        if(painter.createCache){if(!this.renderCache)this.renderCache=painter.createCache();Object.defineProperty(d,'renderCache',{value:this.renderCache,enumerable:false});}
        let pt = null; try { pt = typeof process !== 'undefined' && process.cpuUsage ? require('./work-meter').start() : null; } catch (e) {}   // (1.5.75) a repaint's CPU and count (work-meter.js)
        // (1.5.100) the repaint by stage while the probe log is on ('rp:' parts): draw, compare, send, copy
        let rp = () => {}; try { rp = require('./work-meter').laps(require('./repaint-why').isOn(), 'rp:'); } catch (e) {}
        const canvas = painter.draw(d), source=canvas.d; rp('draw');
        // (1.5.100) the regions the retained scene repainted, kept until a frame with them is sent: only they are compared
        // and copied (a frame held back by the upload budget sends them with the next one)
        // (1.6.23, the user: "a little of the music screen stays behind") only while the frame sent last came from that surface
        // too: after another canvas (the cluster's Music, cover-fill.js) its unchanged parts still show that canvas's pixels
        const regions = this.renderCache && Array.isArray(this.renderCache.regions) && canvas === this.renderCache.surface && this.sentFrom === canvas ? this.renderCache.regions : null;
        if (regions) this.pending = (this.pending || []).concat(regions); else this.pending = null;
        const pixels=ArrayBuffer.isView(source)?Buffer.from(source.buffer,source.byteOffset,source.byteLength):Buffer.from(source);
        // (1.6.29) Evening mode: what is sent gets the colour (the compare stays on the frame as drawn); a new level, or a
        // picture left as it is (the cluster's Music cover), sends the whole frame once again
        const add = ev && ev.add && !canvas.noTint ? ev.add : null, tintKey = add ? evKey : '', retint = !!this.previous && this.sentTint !== tintKey && painter.W && painter.H && pixels.length === painter.W * painter.H * 4;
        let delta = null;
        if (this.previous) {
            const within = this.pending && this.previous.length === pixels.length ? this.pending : null;
            delta = retint ? { rects: [{ x: 0, y: 0, w: painter.W, h: painter.H }], pixels } : within && !within.length ? { rects: [], pixels: Buffer.alloc(0) } : painter.difference(this.previous, pixels, within || undefined); rp('compare');
        }
        if (tight) {
            const box = BOX.grow(this.box, pixels, painter.W, painter.H, delta && delta.rects);
            if (box !== this.box) {
                // something is drawn outside of the box: a larger picture in its place
                const ref = make(box);
                if (ref) {
                    this.client.drop(this.ref); this.ref = ref; this.box = box; this.navContend = false; this.exclusiveNow = !hud; delta = null; this.previous = null;
                    if (config.hudExclusive) { this.client.set(ref, { exclusive: 1 }); this.exclusiveNow = true; }
                }
            }
            if (delta) delta = BOX.cut(pixels, painter.W, this.box, delta.rects);
            d.small = [this.box.w, this.box.h].join('x');
        }
        if (!this.previous) {
            const whole = tight ? BOX.cut(pixels, painter.W, this.box, [this.box]).pixels : pixels;
            this.upload.allow(whole.length, now, true, this);
            if (!this.ownsUpload) this.upload.waitUntil = now + Math.max(250, Math.ceil(whole.length / this.upload.rate * 1000));
            this.client.pixels(this.ref, null, add ? EVENING.tint(whole, add) : whole);
            // The production client waits if pixels are still queued behind
            // socket backpressure. Simple synchronous test/legacy clients can
            // keep the original frame -> visible calls.
            if (typeof this.client.showWhenSent === 'function') this.client.showWhenSent(this.ref);
            else this.client.set(this.ref, { visible: true });
            rp('send');
        } else {
            if (delta.rects.length && !this.upload.allow(delta.pixels.length, now, false, this)) return Object.assign(d, { requested: true, layerState: this.layerState });
            if (delta.rects.length) this.client.pixels(this.ref, delta.rects, add ? EVENING.tint(delta.pixels, add) : delta.pixels);
            rp('send');
        }
        // Retained canvases are mutable. Keep one stable sent-frame snapshot,
        // reusing its allocation instead of producing a full-frame GC stream.
        const fresh=!this.previous||this.previous.length!==pixels.length;
        if(fresh)this.previous=Buffer.alloc(pixels.length);
        if(!fresh&&this.pending&&painter.W&&painter.H&&pixels.length===painter.W*painter.H*4)copyRegions(this.previous,pixels,painter.W,this.pending);
        else pixels.copy(this.previous);
        rp('copy');
        this.sentFrom = canvas;
        this.sentTint = tintKey; this.evKey = evKey;
        this.pending = regions ? [] : null;
        try { if (pt) require('./work-meter').add('paint', pt); } catch (e) {}
        d.rendering=this.renderCache?this.renderCache.stats():null;
        try { const RW = require('./repaint-why'); if (RW.isOn()) RW.note(hud ? 'hud' : 'cluster', this.paintKey, paintKey); } catch (e) {}   // (1.5.96) why it repainted, while the probe log is on
        this.paintKey = paintKey; this.turnPainted = !!d.turnInLayer;
        if (navContend && !this.navContend) {
            if (typeof this.client.contendWhenSent === 'function') this.client.contendWhenSent(this.ref);
            else this.client.set(this.ref, { contend: true });
            this.navContend = true;
        }
        return Object.assign(d, { requested: true, layerState: this.layerState });
    }
    // The Animation layout's GIF on a layer of its own (picture-layer.js, 1.3.64; always, since 1.3.66), or 1.3.62's GPU flipbook (flipbook.js, off); without either, painted into the layout's image.
    flipbook(now, d, cfg, rect, painter, panel, hud) {
        const display = hud ? 'hud' : 'cluster', car = d.aux && d.aux.car, frame = d.renderRpm === false ? null : car && car[display];
        const kind = FB.isEnabled() ? 'gpu' : 'layer', id = kind + ':' + display;
        Object.keys(this.flips).forEach((k) => { if (k !== id) { this.flips[k].release(); delete this.flips[k]; } });
        if (!kind) return;
        let flip = this.flips[id];
        if (!flip) {
            if (!frame || !frame.mine || (kind === 'gpu' && typeof this.client.effect !== 'function')) return;
            flip = this.flips[id] = kind === 'gpu' ? new Flipbook(this.client, display, this.upload) : new PictureLayer(this.client, display, this.upload);
        }
        let box = null;
        if (frame && frame.mine) { try { box = require('./redline-hud').pictureBox(d, display); } catch (e) { box = null; } }
        const on = flip.update(now, { target: cfg.displayTarget, klass: panel || hud && this.lifted ? 'overlay' : 'content', z: hud && this.lifted ? this.lifted + 1 : 101, rect, iw: painter.W, ih: painter.H, box, frame, sent: !!this.previous });
        d.flipbook = flip.status();
        if (on) d.aux = Object.assign({}, d.aux, { car: Object.assign({}, car, { [display]: { flip: true, set: display } }) });
    }
    close() { this.hide(); Object.keys(this.flips).forEach((k) => this.flips[k].release()); this.policy.reset(); this.client.close(); }
}
module.exports = { transientFailure, Controller };
