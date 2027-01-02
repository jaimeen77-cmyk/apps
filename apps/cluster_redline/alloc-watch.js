'use strict';
// (1.5.15, helper 0.13.10) Where the app's memory churns, and a cap on the JS heap's new space.
//
// probe-3/4 (1.5.14): the app is restarted at 220-240 MB rss; its JS heap is 45-60 MB, its buffers 20-45 MB, and the
// rest (about 100 MB) is the process's own C memory. Every drawing makes a new Canvas (a Uint8Array of w*h*4 bytes)
// that is freed again: freed C memory is rarely given back, so the churn shows as rss. count() reports how many MB of
// canvases were made since the last report and where (one in SAMPLE is looked up by its caller), for probe.txt.
//
// The new space (Node 8 on the car) was 32 MB reserved for 4-5 MB used: it grows 1 -> 2 -> ... -> 16 MB a half as
// the app allocates and does not shrink back. capNewSpace() stops its growth at CAP (V8's semi_space_growth_factor,
// read each time it grows), so up to about 24 MB less rss; the next probe shows if the car's Node takes the flag.
// (1.5.31, the user: saving memory costs CPU; probe-14: the collector 8.8 %) 16 MB: half as many collections of the new space
// (1.5.33, the user: memory stays under 200 MB now; spend a little more of it for less CPU) 32 MB, V8's own size: half as
// many collections again
// (1.5.73, probe-7/8/9: the car closed the app each time its rss went over about 210 MB, the new space's 32 MB swing
// among it) 16 MB again: the peaks up to 16 MB lower for a few more young collections
const SAMPLE = 16, CAP = 16 * 1048576, SITES = 8;
let installed = false, bytes = 0, made = 0, seen = 0, sites = new Map(), capped = null;

function siteOf() {
    const lines = String(new Error().stack || '').split('\n');
    for (let i = 3; i < lines.length; i++) {
        const l = lines[i];
        if (l.indexOf('/alloc-watch.js:') >= 0 || l.indexOf('/kit/') >= 0) continue;
        const m = /([\w.-]+\.js):(\d+)/.exec(l);
        if (m) return m[1] + ':' + m[2];
    }
    return '?';
}

/** Puts a counting Canvas into the kit's canvas module, before the drawing modules take it (main.js, first). */
// (1.5.84, probe-7: each CPU jump came with V8's compiler memory at 22-47 MB on one of its helper threads (started with
// the app) and the compiled code shrinking at a major collection just before: the code V8 had optimized was thrown
// away when idle (its memory reducer's collections age all code and flush it) and made again a few seconds later,
// 3-4 s of a core each time, every 30-60 s) the code kept: no memory reducer (the app's own collections stay:
// over HIGH_RSS, while the screen is closed, under memory pressure) and no code flushing or ageing. Costs the 2-3 MB of
// code the app runs anyway. Node 8's V8 6.2 knows these flags.
const V8_KEEP = ['--no-memory-reducer', '--no-flush-code', '--no-age-code'];
let tuned = null;
function keepCode(v8) { if (tuned !== null) return tuned; tuned = [];
    // (code flushing and ageing are gone from V8 7 on: there only the memory reducer, so nothing prints)
    const ver = String(process.versions && process.versions.v8 || '').split('.'), old = Number(ver[0]) < 7;
    V8_KEEP.filter((f) => old || f === '--no-memory-reducer').forEach((f) => { try { (v8 || require('v8')).setFlagsFromString(f); tuned.push(f.slice(5)); } catch (e) {} }); return tuned; }
function install(kit) {
    keepCode();
    if (installed) return true;
    try {
        const K = kit || require('./kit/canvas'), Base = K.Canvas;
        if (typeof Base !== 'function') return false;
        class Canvas extends Base {
            constructor(w, h) {
                super(w, h);
                const n = this.d ? this.d.length : 0; bytes += n; made++;
                if (++seen >= SAMPLE) { seen = 0; const s = siteOf(); sites.set(s, (sites.get(s) || 0) + n * SAMPLE); }
            }
        }
        K.Canvas = Canvas; installed = true; wrapLayers(); return true;
    } catch (e) { return false; }
}

/** Since the last call: MB of canvases made, how many, the biggest makers [site, MB]; then starts again. */
function count() {
    const top = Array.from(sites.entries()).sort((a, b) => b[1] - a[1]).slice(0, SITES).map((x) => [x[0], x[1]]);
    const out = { bytes, made, top, installed, gcs, trims };
    bytes = 0; made = 0; sites = new Map(); gcs = 0; trims = 0;
    return out;
}

/** Once the new space reaches CAP, it grows no more. Returns its reserved bytes (or null). */
function capNewSpace(v8) {
    try {
        const V = v8 || require('v8'), s = V.getHeapSpaceStatistics().filter((x) => x.space_name === 'new_space')[0];
        if (!s) return null;
        if (!capped && s.space_size >= CAP) { V.setFlagsFromString('--semi_space_growth_factor=1'); capped = { at: s.space_size }; }
        return s.space_size;
    } catch (e) { return null; }
}

function cap() { return capped; }

// (1.5.16) a collection after the kit's software frames: with no GPU renderer showing the page (an HMI screen over it),
// each settings frame is a new full-screen picture and its PNG (probe-5/6: ~100 MB in 30 s). The kit collects after
// them when global.gc exists, which it does not on the car; the app takes V8's gc for itself (not global.gc, so the
// kit's own loops stay as they are) and collects at most once every GC_MS.
const GC_MS = 3000;
let gcFn, gcAt = -Infinity, gcs = 0;
function gcOf(v8, vm) {
    if (gcFn !== undefined) return gcFn;
    gcFn = null;
    try { (v8 || require('v8')).setFlagsFromString('--expose_gc'); const f = (vm || require('vm')).runInNewContext('gc'); if (typeof f === 'function') gcFn = f; } catch (e) {}
    return gcFn;
}
/** After a software frame: collects if GC_MS went by since the last time. now: ms. Returns true when it collected. */
function relieve(now, v8, vm) {
    if (now - gcAt < GC_MS) return false;
    const f = gcOf(v8, vm); if (!f) return false;
    gcAt = now; gcs++;
    try { f(); } catch (e) { return false; }
    return true;
}


// (1.5.17, probe-8/9: the app closed at 135 and 186 MB as the head unit's free memory fell by 270-1000 MB in seconds,
// at start-up and as another app grew; the app is the biggest Node app) when the head unit runs short, the app lets
// go of what it keeps for later (the scenes' pools) and collects at once, so it is smaller when the system looks for
// memory. Short: less than LOW_MB available, or DROP_MB less than PRESSURE_MS ago; at most once every TRIM_MS.
// (1.5.75, the user: standing, only the car ahead and music shown, the CPU up now and then; probe-11/12: the head unit
// has 1230-1490 MB free as a rule) 1200 MB was its everyday low: each dip let go of the scenes' pools, collected, and the
// next frames made their pictures again (the 6-21 MB bursts of 'canvases the app made'). Now a real shortage only, and
// once a minute at most
const LOW_MB = 800, DROP_MB = 250, PRESSURE_MS = 10000, TRIM_MS = 60000;
let avail = [], trimAt = -Infinity, trims = 0;
function availableMb(read) {
    try {
        const txt = read ? read() : require('fs').readFileSync('/proc/meminfo', 'utf8'), m = /MemAvailable:\s+(\d+)\s*kB/.exec(txt);
        return m ? Number(m[1]) / 1024 : null;
    } catch (e) { return null; }
}
/** Looks at the head unit's free memory (every 2 s); returns true when it trimmed. trim(): lets go (the scenes' pools). */
function pressure(now, trim, read, v8, vm) {
    const mb = availableMb(read); if (mb === null) return false;
    avail = avail.filter((a) => now - a.at <= PRESSURE_MS); avail.push({ at: now, mb });
    const top = Math.max.apply(null, avail.map((a) => a.mb));
    if (!(mb < LOW_MB || top - mb >= DROP_MB) || now - trimAt < TRIM_MS) return false;
    trimAt = now; trims++;
    try { if (trim) trim(); } catch (e) {}
    gcAt = -Infinity; relieve(now, v8, vm);
    return true;
}

// (1.5.17) while the app's screen is not open, a collection every IDLE_MS: probe-8/9's JS heap held 69 MB for 41 used
const IDLE_MS = 60000;
let idleAt = -Infinity;
// (1.5.33, the user: a little more memory for less CPU) only while the app's rss is over IDLE_RSS (rss given): below it a
// full collection every minute costs CPU (and a stutter) for nothing that matters
const IDLE_RSS = 180 * 1048576;
// (1.5.73, probe-7/8/9: closed by the car at 211-232 MB, never below) over HIGH_RSS a collection at once (every GC_MS
// at most), the scenes' pools let go too (trim), not once a minute: the app stays under the line the car closes it at
// (1.5.92, probe-6: the app sat at 184-200 MB for an hour, so the collection over 190 ran again and again, major
// collections 13-16 % of a core) over 200 MB, and at most every HIGH_MIN_MS
const HIGH_RSS = 200 * 1048576, HIGH_MIN_MS = 20000;
// (1.5.75) when a collection over the line did not bring the app 10 MB lower (memory V8 does not hold), the next one waits
// HIGH_BACK_MS, not GC_MS: a full collection and the pools made again every 3 s for nothing
const HIGH_BACK_MS = 60000;   // (1.5.92) 60 s (was 30)
let highs = 0, highRss = null, highAt = -Infinity;
// (1.8.13, the user's car: ten BC presses in ten seconds, 215 to 232 MB, and the car closed the app) each page's first
// drawing leaves garbage, and over the line the next collection waited up to 60 s: now one at once when the rss rose JUMP
// within JUMP_MS, JUMP_MIN_MS after the last collection at the soonest (a full one stops the app for about 0.2 s in the car)
const JUMP = 10 * 1048576, JUMP_MS = 10000, JUMP_MIN_MS = 5000;
let jumps = 0, seenRss = [];
function jumped(now, rss) {
    seenRss = seenRss.filter((a) => now - a.at <= JUMP_MS && a.at >= gcAt); seenRss.push({ at: now, rss });
    return rss >= HIGH_RSS && now - gcAt >= JUMP_MIN_MS && rss - Math.min.apply(null, seenRss.map((a) => a.rss)) >= JUMP;
}
function idle(now, open, v8, vm, rss, trim) {
    if (typeof rss === 'number' && jumped(now, rss)) { jumps++; highRss = rss; highAt = now; idleAt = now; return relieve(now, v8, vm); }
    if (typeof rss === 'number' && rss >= HIGH_RSS && now - gcAt >= GC_MS && now - highAt >= HIGH_MIN_MS && !(highRss !== null && rss > highRss - 10 * 1048576 && now - highAt < HIGH_BACK_MS)) {
        highs++; highRss = rss; highAt = now; try { if (trim) trim(); } catch (e) {} idleAt = now; return relieve(now, v8, vm); }
    // (1.5.30, probe-11/12: the JS heap held 74 MB for 31 used with the settings screen open) the screen open or not
    if (now - idleAt < IDLE_MS) return false;
    if (typeof rss === 'number' && rss < IDLE_RSS) return false;
    idleAt = now; return relieve(now, v8, vm);
}


// (1.5.18, helper 0.13.11; the user: is it the CPU?) the longest the event loop stood still (main.js's 1 s timer came
// late), sent with each report: probe.txt shows it beside the app's and the head unit's CPU
let lagMax = 0;
function noteLag(ms) { if (typeof ms === 'number' && ms > lagMax) lagMax = ms; }
function takeLag() { const v = lagMax; lagMax = 0; return v; }


// (1.5.28) what the app keeps on purpose: the outputs' scenes (surface, parts' pictures, pool) and the kit's layers it
// asked for (the layout pictures; the kit keeps the last 120, a picture of w x h x 4 bytes when drawn in software)
let layers = new Map(), layersWrapped = false;
function wrapLayers(G) {
    if (layersWrapped) return; layersWrapped = true;
    try {
        const K = G || require('./kit/gauges'), orig = K.layer; if (typeof orig !== 'function') return;
        K.layer = function (key, w, h) { layers.delete(key); layers.set(key, (w | 0) * (h | 0) * 4); while (layers.size > 120) layers.delete(layers.keys().next().value); return orig.apply(this, arguments); };
    } catch (e) {}
}
function kept() {
    const out = { scenes: 0, sceneBytes: 0, poolBytes: 0, layers: layers.size, layerBytes: 0 };
    layers.forEach((b) => { out.layerBytes += b; });
    try { require('./retained-scene').scenes().forEach((s) => { out.scenes++; const st = s.stats(); out.sceneBytes += st.bytes; out.poolBytes += s.poolBytes || 0; }); } catch (e) {}
    return out;
}

module.exports = { keepCode, V8_KEEP, tuned: () => tuned, HIGH_BACK_MS, HIGH_RSS, HIGH_MIN_MS, highs: () => highs, jumps: () => jumps, JUMP, JUMP_MS, JUMP_MIN_MS, IDLE_RSS, kept, wrapLayers, noteLag, takeLag, install, count, capNewSpace, cap, relieve, pressure, idle, availableMb, SAMPLE, CAP, GC_MS, LOW_MB, DROP_MB, TRIM_MS, IDLE_MS };
