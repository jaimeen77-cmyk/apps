'use strict';
// The HUD compass's picture (1.4.18, style B): a dark rounded label, a red pointer, the point and the degrees
// ("북동 47°"; "NE 47°" in English); "--" grey while the heading is not known. Dark is see-through on the HUD glass.
const { point, NAMES } = require('./compass');
const DW = 110, DH = 34;
/** v: {h: degrees | null} */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), lang = require('./strings').language();
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = (h - DH * s) / 2, known = v && typeof v.h === 'number';
    cv.roundRect(x + s, y + s, (DW - 2) * s, (DH - 2) * s, 9 * s, [10, 14, 20, 200]);
    cv.triangle([[x + 16 * s, y + 8 * s], [x + 22 * s, y + 25 * s], [x + 10 * s, y + 25 * s]], known ? [255, 90, 74, 255] : [90, 96, 106, 255]);
    const words = known ? (NAMES[lang] || NAMES.en)[point(v.h)] + ' ' + v.h + '°' : '--';
    cv.text(words, x + 30 * s, y + 23 * s, 16 * s, known ? '#ffffff' : '#8d97a4', { font: 'bold', literal: true });
    return cv;
}
// what is drawn (a new picture only when it changes)
function key(v) { return v ? String(typeof v.h === 'number' ? v.h : '-') : ''; }
const SAMPLE = { h: 47 };
module.exports = { drawSized, key, SAMPLE, DW, DH };
