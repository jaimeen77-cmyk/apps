'use strict';
// (1.5.96, the user: "the CPU while driving is what to fix") why a display was repainted: what in its frame key changed
// since the last repaint (render-state.js key: the settings, the layout's parts, the Redline layout's values, the
// navigation, the turn arrows, the AR arrow), counted by display while the probe log is on (work-meter.js 'why:' parts;
// probe.txt, helper 0.14.7). Nothing in what is drawn changes. The keys are parsed only on a repaint, only while on.
let on = false;
function setOn(v) { on = !!v; }
function isOn() { return on; }
// the Redline layout's frame key (redline-hud.js key), by name
// (1.8.13) 'old' was added to the key after the style: every name after it was one off (readouts read as mode)
const RL = ['style', 'old', 'rpm', 'shift', 'redline', 'max', 'cue', 'blink', 'readouts', 'mode', 'clock', 'car', 'speed', 'tone', 'nav', 'gg', 'heading', 'eco', 'music', 'ev', 'drive', 'nixie', 'tyres'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function parse(k) { if (typeof k !== 'string') return null; try { return JSON.parse(k); } catch (e) { return null; } }
// what in one element of the key changed: its name, and for the Redline layout which of its values
const isConfig = (v) => typeof v === 'string' && v.indexOf('\u0000cfg') === 0;   // (1.5.100) the settings as a token (render-state.js)
function element(a, b) {
    if (isConfig(b)) return ['settings'];
    if (typeof b === 'string') { const p = parse(b);
        if (Array.isArray(p) && p.length === 4 && typeof p[1] === 'string') return [p[1]];   // a layout part (partKey)
        if (p && typeof p === 'object' && !Array.isArray(p)) return ['settings'];             // the display's settings
        return ['other']; }
    if (b && typeof b === 'object' && !Array.isArray(b)) return ['settings'];             // the display's settings, inlined
    if (!Array.isArray(b) || typeof b[0] !== 'string') return ['other'];
    if (b[0] !== 'redline' || !Array.isArray(a) || a[0] !== 'redline') return [b[0]];
    const x = parse(a[1]), y = parse(b[1]); if (!Array.isArray(x) || !Array.isArray(y)) return ['redline'];
    const out = [];
    y.forEach((v, i) => { if (same(x[i], v)) return; const n = RL[i] || 'redline';
        // rpm: the data ({rpm, gear, stage}); readouts, eco, music: which of their values
        if (v && typeof v === 'object' && !Array.isArray(v) && x[i] && typeof x[i] === 'object') { const ks = Object.keys(v).filter((k) => !same(x[i][k], v[k])); if (ks.length) { ks.forEach((k) => out.push(n === 'rpm' ? k : n + '.' + k)); return; } }
        out.push(n); });
    return out.length ? out : ['redline'];
}
/** The changes between two frame keys: ['rpm', 'speed', 'Direction', ...] (at most 4), 'first' with none before. */
function why(prev, next) {
    if (prev === null || prev === undefined) return ['first'];
    if (prev === next) return ['same key'];
    const a = parse(prev), b = parse(next);
    if (!Array.isArray(a) || !Array.isArray(b)) return ['other'];
    // the elements by their name (a layout part's, or the array's first), so one added or taken away is seen as itself
    const name = (v) => { if (isConfig(v)) return 'settings'; if (typeof v === 'string') { const p = parse(v); return Array.isArray(p) && p.length === 4 && typeof p[1] === 'string' ? 'part:' + p[1] : 'settings'; } if (v && typeof v === 'object' && !Array.isArray(v)) return 'settings'; return Array.isArray(v) && typeof v[0] === 'string' ? v[0] : '?'; };
    const A = {}; a.forEach((v) => { A[name(v)] = v; });
    const out = [], B = {};
    b.forEach((v) => { const n = name(v); B[n] = true; if (!(n in A)) out.push((n.replace(/^part:/, '')) + ' shown'); else if (!same(A[n], v)) element(A[n], v).forEach((x) => out.push(x)); });
    Object.keys(A).forEach((n) => { if (!B[n]) out.push(n.replace(/^part:/, '') + ' hidden'); });
    return (out.length ? out : ['order']).filter((x, i, l) => l.indexOf(x) === i).slice(0, 4);
}
/** Counts a repaint of display d (work-meter 'why:<d> <change>'), while on. */
function note(d, prev, next) {
    if (!on) return;
    try { const W = require('./work-meter'); why(prev, next).forEach((r) => W.count('why:' + d + ' ' + r)); } catch (e) {}
}
module.exports = { setOn, isOn, why, note, RL };
