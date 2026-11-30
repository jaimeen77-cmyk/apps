'use strict';
// Surrounding vehicles (1.4.18, hidden menu, a test): the road ahead as a picture, from the front camera's objects and
// lane lines the lead-car helper sends (redline-lead: cam.objects [{id, type, x m ahead, y m left}], lane.data.lines).
// Drawn only on the settings screen (Basic settings tapped three times -> Hidden menu -> Surrounding vehicles); nothing
// of it goes to the HUD or the cluster yet. An original drawing: a perspective road of three lanes, our car from behind
// at its foot, each road user as a box of its kind at its place, the car followed marked.
// Object types (the camera's classificationType): 0 pedestrian, 1 cyclist, 2 motorbike, 3 car, 4 truck / bus / van,
// 5 other; 6 road boundary and 7 bridge are not drawn.
const LANE = 3.5, EYE = 26, FAR = 120, NEAR = -4.6;
const KINDS = {
    0: { w: 0.6, h: 1.75, len: 0.4, color: '#ff6464', name: 'Pedestrian' },
    1: { w: 0.7, h: 1.7, len: 1.7, color: '#ffc845', name: 'Cyclist' },
    2: { w: 0.85, h: 1.45, len: 2.0, color: '#ffc845', name: 'Motorbike' },
    3: { w: 1.85, h: 1.45, len: 4.6, color: '#9fb4c9', name: 'Passenger car' },
    4: { w: 2.5, h: 3.0, len: 9.0, color: '#c7a874', name: 'Truck / bus' },
    5: { w: 1.6, h: 1.4, len: 3.0, color: '#8d97a4', name: 'Other' },
};
/** A sample road for checking the picture without a car: cars beside and ahead, a truck, a motorbike, a pedestrian. */
const SAMPLE = {
    sample: true, speed: 62, lead: 7,
    lines: [{ y0: 1.75, slope: 0.004, color: 'white' }, { y0: -1.75, slope: 0.004, color: 'white' }],
    objects: [{ id: 7, type: 3, x: 24, y: 0.1 }, { id: 3, type: 4, x: 38, y: 3.6 }, { id: 9, type: 3, x: 9, y: -3.4 },
        { id: 12, type: 2, x: 55, y: -3.2 }, { id: 4, type: 3, x: 70, y: 0.4 }, { id: 15, type: 0, x: 30, y: 7.4 }, { id: 21, type: 3, x: 16, y: 3.8 }],
};
/** The scene from the helper's last message (laneLines.helper.last): {objects, lines, lead, at} or null. */
function sceneOf(msg, lane) {
    const cam = msg && msg.cam;
    const objects = cam && Array.isArray(cam.objects) ? cam.objects.filter((o) => o && typeof o.x === 'number' && typeof o.y === 'number' && KINDS[o.type] && o.x > -6 && o.x < FAR && Math.abs(o.y) < 14)
        .slice(0, 24).map((o) => ({ id: o.id, type: o.type, x: Math.round(o.x * 10) / 10, y: Math.round(o.y * 10) / 10 })) : [];
    const lines = (lane && Array.isArray(lane.lines) ? lane.lines : []).filter((l) => l && typeof l.y === 'number').map((l) => {
        const slope = typeof l.angle === 'number' && Math.abs(l.angle) < 30 ? Math.tan(l.angle * Math.PI / 180) : 0;
        return { y0: Math.round((l.y - (typeof l.x === 'number' ? l.x : 0) * slope) * 100) / 100, slope: Math.round(slope * 1000) / 1000, color: l.color === 2 ? 'yellow' : 'white' };
    }).filter((l) => Math.abs(l.y0) < 8).slice(0, 4);
    return { objects, lines, lead: cam && cam.lead ? cam.lead.id : null, at: cam && typeof cam.at === 'number' ? cam.at : null };
}
/** Paints the scene in x, y, w, h of cv. */
function draw(cv, x, y, w, h, scene) {
    const s = scene || { objects: [], lines: [] };
    const horizon = y + Math.round(h * 0.14), bottom = y + h, cx = x + w / 2;
    const F = (bottom - horizon) * (EYE + NEAR), G = F * w / 4400;
    // our own lane: its two lines (the nearest left and right of us) or a lane of 3.5 m round us
    const lines = s.lines || [], left = lines.filter((l) => l.y0 > 0).sort((a, b) => a.y0 - b.y0)[0], right = lines.filter((l) => l.y0 < 0).sort((a, b) => b.y0 - a.y0)[0];
    const slope = left && right ? (left.slope + right.slope) / 2 : left ? left.slope : right ? right.slope : 0;
    const yl = left ? left.y0 : right ? right.y0 + LANE : LANE / 2, yr = right ? right.y0 : yl - LANE;
    const edges = [yl + LANE, yl, yr, yr - LANE];
    const P = (ax, ay) => { const z = Math.max(0.5, ax + EYE); return [cx - (ay + ax * slope) * G / z, horizon + F / z]; };
    const xs = [NEAR, -2, 0, 4, 9, 15, 22, 30, 40, 55, 75, 95, FAR, 200, 400, 1000];
    cv.gradientRect(x, y, w, horizon - y + 1, [[0, '#04060b'], [1, '#1b2a44']]);
    cv.gradientRect(x, horizon, w, bottom - horizon, [[0, '#0c1320'], [1, '#05080d']]);
    cv.fillRect(x, horizon - 1, w, 2, '#3a5578');
    // the road: three lanes, ours a little lighter
    for (let i = 0; i < xs.length - 1; i++) {
        const a = xs[i], b = xs[i + 1];
        cv.quad([P(a, edges[0]), P(b, edges[0]), P(b, edges[3]), P(a, edges[3])], '#151b25');
        cv.quad([P(a, yl), P(b, yl), P(b, yr), P(a, yr)], '#1d2634');
    }
    // the lines: the outer edges solid, our lane's dashed (6 m apart, 3 m long), yellow where the camera says so
    const mark = (ly, a, b, c) => { const hw = 0.09; cv.quad([P(a, ly + hw), P(b, ly + hw), P(b, ly - hw), P(a, ly - hw)], c); };
    [edges[0], edges[3]].forEach((ly) => { for (let i = 0; i < xs.length - 1; i++) mark(ly, xs[i], xs[i + 1], '#55606f'); });
    [[yl, left], [yr, right]].forEach(([ly, l]) => { const c = l && l.color === 'yellow' ? '#e8c14a' : l ? '#e9eef5' : '#7c8796';
        for (let d = NEAR; d < 200; d += 6) mark(ly, d, d + 3, c); });
    // the road users, far first; a box of its kind: its back, then its roof going away
    (s.objects || []).filter((o) => KINDS[o.type]).sort((a, b) => b.x - a.x).forEach((o) => {
        const k = KINDS[o.type], lead = s.lead !== null && s.lead !== undefined && o.id === s.lead;
        const [bx, by] = P(o.x, o.y), z = Math.max(0.5, o.x + EYE), half = k.w / 2 * G / z, tall = k.h * G / z;
        const [fx, fy] = P(o.x + k.len, o.y), z2 = Math.max(0.5, o.x + k.len + EYE), half2 = k.w / 2 * G / z2, tall2 = k.h * G / z2;
        if (by < horizon || by > bottom + tall) return;
        const color = lead ? '#3ddc6a' : k.color;
        cv.quad([[bx - half, by - tall], [bx + half, by - tall], [fx + half2, fy - tall2], [fx - half2, fy - tall2]], shade(color, 0.55));
        cv.roundRect(bx - half, by - tall, half * 2, tall, Math.max(1, half * 0.18), color);
        if (o.type >= 2) { const lh = Math.max(2, tall * 0.12); cv.fillRect(bx - half * 0.92, by - tall * 0.42, half * 0.4, lh, '#ff3b30'); cv.fillRect(bx + half * 0.52, by - tall * 0.42, half * 0.4, lh, '#ff3b30'); }
        if (lead) cv.fillRect(bx - half, by + 3, half * 2, 4, '#3ddc6a');
        if (o.x < 80) cv.text(Math.round(o.x) + ' m', bx, by - tall - 6, Math.max(13, Math.min(22, 260 / z)), lead ? '#3ddc6a' : '#c1cddd', { align: 'center', literal: true });
    });
    // our car from behind at the foot of the road
    {const [bx, by] = P(NEAR, 0), z = NEAR + EYE, half = 0.95 * G / z, tall = 1.4 * G / z;
     const [fx, fy] = P(0, 0), z2 = EYE, half2 = 0.95 * G / z2, tall2 = 1.4 * G / z2;
     cv.quad([[bx - half * 0.8, by - tall], [bx + half * 0.8, by - tall], [fx + half2 * 0.8, fy - tall2], [fx - half2 * 0.8, fy - tall2]], '#20252e');
     cv.roundRect(bx - half, by - tall * 0.62, half * 2, tall * 0.62, half * 0.12, '#2a2f38');
     cv.roundRect(bx - half * 0.8, by - tall, half * 1.6, tall * 0.42, half * 0.12, '#1a1e25');
     cv.fillRect(bx - half * 0.95, by - tall * 0.5, half * 0.5, tall * 0.1, '#f32b40'); cv.fillRect(bx + half * 0.45, by - tall * 0.5, half * 0.5, tall * 0.1, '#f32b40');
     cv.fillRect(bx - half * 0.45, by - tall * 0.5 + tall * 0.03, half * 0.9, Math.max(2, tall * 0.03), '#f32b40');}
}
function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16), c = (v) => ('0' + Math.round(v * f).toString(16)).slice(-2);
    return '#' + c(n >> 16 & 255) + c(n >> 8 & 255) + c(n & 255);
}
/** Counts by kind for the screen's text: [[name, count]] */
function counts(scene) {
    const n = {}; (scene && scene.objects || []).forEach((o) => { if (KINDS[o.type]) n[o.type] = (n[o.type] || 0) + 1; });
    return Object.keys(n).sort().map((t) => [KINDS[t].name, n[t]]);
}
module.exports = { draw, sceneOf, counts, SAMPLE, KINDS };
