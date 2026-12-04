'use strict';
// (1.5.39; first tried in 1.5.36, whose screen did not open on the car: now only the background loop notes and steps)
// The user's probes 16-18: the app restarted while switching Sport / Comfort or turning the lane lines on and off, and
// its own log could not be written (probe-20: its <id>.log is a folder). What the app did just before, kept in memory
// and sent with the probe's "last lines": drive mode changes, settings changed, an output's layer dropped / made and
// its first frame, each with the app's rss then and each second for the next SPAN_S seconds.
const KEEP = 16, SPAN_S = 8;
let lines = [], open = [], fileNote = null, stepAt = -Infinity;
const rss = () => { try { return Math.round(process.memoryUsage().rss / 1048576); } catch (e) { return 0; } };
const hms = (t) => new Date(t).toISOString().slice(11, 19);
/** From the background loop (each tick; once a second at most): the rss added to the lines still being followed. */
function step(now) {
    const t = typeof now === 'number' ? now : Date.now();
    if (!open.length || t - stepAt < 950) return;
    stepAt = t;
    const r = rss();
    open = open.filter((e) => { e.trace.push(r); return e.trace.length < SPAN_S; });
}
/** what: a few words ("mode COMFORT>SPORT", "menu covered", "hud layer dropped", ...); the same within a second folds in. */
function note(what, now) {
    const at = typeof now === 'number' ? now : Date.now(), last = lines[lines.length - 1];
    if (last && last.what === what && at - last.at < 1000) { last.n++; return; }
    const e = { at, what, rss: rss(), trace: [], n: 1 };
    lines.push(e); if (lines.length > KEEP) lines.shift();
    open.push(e);
}
/** The lines for probe.txt, oldest first: "14:58:42 menu covered x2 · rss 177 > 180 221 207 ..." */
function text() {
    const out = lines.map((e) => hms(e.at) + ' ' + e.what + (e.n > 1 ? ' x' + e.n : '') + ' · rss ' + e.rss + (e.trace.length ? ' > ' + e.trace.join(' ') : ''));
    if (fileNote) out.unshift(fileNote);
    return out;
}
/** Whether the kit's log file can be written (it was last written 11-29 on the user's car): one line, checked once. */
function checkFile(file) {
    if (fileNote || !file) return fileNote;
    const fs = require('fs');
    let before = null; try { before = fs.statSync(file).mtime.toISOString(); } catch (e) { before = 'none (' + (e.code || e.message) + ')'; }
    try { fs.appendFileSync(file, new Date().toISOString() + ' INFO events: log check (1.5.36)\n'); fileNote = 'log file ' + file + ': written before ' + before + ', write ok'; }
    catch (e) { fileNote = 'log file ' + file + ': written before ' + before + ', write failed: ' + (e.code || e.message); }
    return fileNote;
}
function reset() { lines = []; open = []; fileNote = null; stepAt = -Infinity; }
module.exports = { note, step, text, checkFile, reset, KEEP, SPAN_S };
