'use strict';
// The HUD weather badge (1.4.32, the user: weather as a HUD feature, a small box only): the car's weather recognition
// (the front camera: clear, rain, snow, fog, glare and its intensity; lead-car helper 0.11.2, as root) with the outside
// temperature. An icon, the weather (its intensity with rain or snow) and the temperature; drawn at DW x DH, scaled.
// alert: the "turned to rain" look (Changes only), a coloured frame and "Rain starts".
const DW = 150, DH = 40;
const COL = { clear: [255, 206, 64], rain: [86, 170, 255], snow: [236, 242, 248], fog: [150, 162, 176], glare: [255, 150, 60], cloudy: [190, 200, 212] };
const NAME = { clear: 'Clear', rain: 'Rain', snow: 'Snow', fog: 'Fog', glare: 'Glare', cloudy: 'Cloudy' }, STARTS = { rain: 'Rain starts', snow: 'Snow starts', fog: 'Fog starts', glare: 'Glare starts' };
const GREY = [150, 162, 176], WHITE = [236, 242, 248];
const hex = (c) => '#' + c.map((n) => ('0' + n.toString(16)).slice(-2)).join('');
function cloud(cv, x, y, s, c) {
    [[0, 6, 13], [-14, 12, 9], [14, 11, 10], [-4, 0, 11]].forEach(([dx, dy, r]) => cv.circle(x + dx * s, y + dy * s, r * s, c.concat([255])));
    cv.roundRect(x - 22 * s, y + 10 * s, 44 * s, 12 * s, 6 * s, c.concat([255]));
}
function sun(cv, x, y, s, c, big) {
    cv.circle(x, y, 13 * s, c.concat([255]));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r0 = 18 * s, r1 = (big ? 30 : 25) * s; cv.line(x + Math.sin(a) * r0, y - Math.cos(a) * r0, x + Math.sin(a) * r1, y - Math.cos(a) * r1, 3.2 * s, c.concat([255])); }
}
/** The icon of a weather, centred at x, y, about 60 s across. */
function icon(cv, kind, x, y, s) {
    if (kind === 'clear') sun(cv, x, y, s, COL.clear);
    else if (kind === 'glare') { sun(cv, x, y, s, COL.glare, true); cv.circle(x, y, 6 * s, WHITE.concat([255])); }
    else if (kind === 'cloudy') cloud(cv, x, y - 2 * s, 1.15 * s, COL.cloudy);
    else if (kind === 'rain') { cloud(cv, x, y - 10 * s, s, GREY); for (let i = -1; i <= 1; i++) { const bx = x + i * 13 * s, by = y + 20 * s; cv.line(bx + 3 * s, by, bx - 3 * s, by + 13 * s, 3.4 * s, COL.rain.concat([255])); } }
    else if (kind === 'snow') { cloud(cv, x, y - 10 * s, s, GREY); for (let i = -1; i <= 1; i++) { const bx = x + i * 17 * s, by = y + 24 * s + (i === 0 ? 6 * s : 0); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3 + Math.PI / 2; cv.line(bx - Math.cos(a) * 5 * s, by - Math.sin(a) * 5 * s, bx + Math.cos(a) * 5 * s, by + Math.sin(a) * 5 * s, 2.2 * s, WHITE.concat([255])); } } }
    else if (kind === 'fog') [[-8, -22, 30], [-2, -8, 36], [-12, 6, 30], [0, 20, 26]].forEach(([dx, dy, w]) => cv.roundRect(x - w * s + dx * s, y + dy * s, w * 2 * s, 7 * s, 3.5 * s, GREY.concat([255])));
}
/** v: {kind, intensity, temp (°C or null), alert} */
function drawSized(v, w, h) {
    const { Canvas } = require('./kit/canvas'), tr = require('./strings').tr;
    const cv = new Canvas(Math.max(1, w), Math.max(1, h)); cv.clear([0, 0, 0, 0]);
    if (v.style === 'text') return textOnly(cv, v, w, h);
    const s = Math.min(w / DW, h / DH), x = (w - DW * s) / 2, y = (h - DH * s) / 2, c = COL[v.kind] || GREY, bw = DW * s, bh = DH * s;
    if (require('./badge-box').on('weather')) { cv.roundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, v.alert ? c.concat([60]) : [30, 34, 40, 230]);
    cv.strokeRoundRect(x + s, y + s, bw - 2 * s, bh - 2 * s, 10 * s, 1.6 * s, v.alert ? c.concat([255]) : [90, 98, 110, 255]); }
    icon(cv, v.kind, x + 22 * s, y + (v.kind === 'clear' || v.kind === 'glare' ? 20 : 21) * s, 0.42 * s);
    const name = v.alert && STARTS[v.kind] ? tr(STARTS[v.kind]) : tr(NAME[v.kind] || 'Weather') + ((v.kind === 'rain' || v.kind === 'snow') && typeof v.intensity === 'number' ? ' ' + v.intensity : '');
    const temp = typeof v.temp === 'number' && isFinite(v.temp) ? Math.round(v.temp) + '°C' : '';
    const tx = temp ? x + 82 * s : x + 92 * s, size = (name.length > 4 ? 17 : 20) * s;
    cv.text(name, tx, y + 28 * s, size, hex(c), { align: 'center', literal: true, font: 'bold' });
    if (temp) cv.text(temp, x + bw - 24 * s, y + 28 * s, 17 * s, hex(WHITE), { align: 'center', literal: true });
    return cv;
}
// (1.5.25, the user) Text only: no box, the icon, the weather in white and the temperature coloured (5 °C and under blue,
// 30 °C and over red, white between), all centred; big: the temperature larger. "Rain starts" keeps its colour.
const TEMP = { cold: [79, 178, 255], hot: [255, 59, 59] };
function textOnly(cv, v, w, h) {
    const tr = require('./strings').tr, s = Math.min(w / DW, h / DH), oy = (h - DH * s) / 2;
    const name = v.alert && STARTS[v.kind] ? tr(STARTS[v.kind]) : tr(NAME[v.kind] || 'Weather') + ((v.kind === 'rain' || v.kind === 'snow') && typeof v.intensity === 'number' ? ' ' + v.intensity : '');
    const t = typeof v.temp === 'number' && isFinite(v.temp) ? Math.round(v.temp) : null, temp = t === null ? '' : t + '°C';
    const tc = t === null ? WHITE : t <= 5 ? TEMP.cold : t >= 30 ? TEMP.hot : WHITE, nc = v.alert ? COL[v.kind] || WHITE : WHITE;
    const sN = (name.length > 4 ? 17 : 19) * s, sT = (v.big ? 24 : 19) * s, wI = 30 * s, gap = 8 * s;
    const wN = cv.textWidth(name, sN, { font: 'bold', literal: true }), wT = temp ? cv.textWidth(temp, sT, { font: 'bold', literal: true }) : 0;
    const x0 = (w - (wI + gap + wN + (temp ? gap + 2 * s + wT : 0))) / 2;
    icon(cv, v.kind, x0 + wI / 2, oy + (v.kind === 'clear' || v.kind === 'glare' ? 20 : 19) * s, 0.42 * s);
    cv.text(name, x0 + wI + gap, oy + 28 * s, sN, hex(nc), { font: 'bold', literal: true });
    if (temp) cv.text(temp, x0 + wI + gap + wN + gap + 2 * s, oy + (v.big ? 29 : 28) * s, sT, hex(tc), { font: 'bold', literal: true });
    return cv;
}
// a new picture only when what it shows changes
function key(v) { return v ? JSON.stringify([v.kind, v.intensity === undefined ? null : v.intensity, typeof v.temp === 'number' ? Math.round(v.temp) : null, !!v.alert, v.style || '', !!v.big]) + require('./badge-box').key('weather') : ''; }
const SAMPLE = { kind: 'rain', intensity: 3, temp: 6, alert: false };
module.exports = { drawSized, key, icon, SAMPLE, DW, DH, COL };
