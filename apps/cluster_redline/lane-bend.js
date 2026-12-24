'use strict';
// 1.6.63 (the user: "커브는 핸들 조향에 따라서 하면 되지 않나"): how far the lane picture's road bends, from the steering
// wheel (the helper's root read, ar-nav.js wheelOf: degrees, + left) and the speed. It is the bend the car drives now,
// not the road ahead. The wheel's own "straight" may sit a few degrees off, so it is learned while driving (~20 s),
// then followed slowly.
// 1.6.67 (the user: in Basic+ the road does not seem to bend where the car turns, slowly in a car park): until 1.6.66 the
// road stayed straight under 30 km/h, with the wheel past 90 degrees (a junction), with the turn signal on and until
// "straight" was learned, which needed 40 km/h; a 500 m bend moved it by 8 px only. Now it bends at any speed, standing
// too (the car may send no speed then), and any wheel angle. Before "straight" is known the wheel's own 0 is used with
// more play (PLAY_NEW); with the signal on too (PLAY_SIGNAL: a lane change is no bend, a turn is).
const RATIO = 14, WHEELBASE = 2.85, V_CH = 30;   // a G20's steering ratio and wheelbase (m), its characteristic speed (m/s): estimates
const PLAY = 1.5, PLAY_NEW = 10, PLAY_SIGNAL = 20, FAR_PX = 36, GAIN = 300, TAU_MS = 500, STEP = 4;
const LEARN_KMH = 25, LEARN_MAX = 25, LEARN_MS = 500, LEARN_N = 40, LEARN_LAST = 120, LEARN_SPREAD = 6, FOLLOW = 0.05;
/** The road's curvature (1/m, + left) from the wheel (degrees off straight) at a speed (km/h). */
function curvature(deg, kmh) { const v = kmh / 3.6; return Math.tan(deg / RATIO * Math.PI / 180) / (WHEELBASE * (1 + (v / V_CH) * (v / V_CH))); }
/** The far end's shift in the picture (HUD px, + right): 10 px at a 1000 m radius, 19 px at 500 m, 36 px at most. */
const farPx = (k) => -FAR_PX * Math.tanh(k * GAIN);
class LaneBend {
    constructor() { this.reset(); }
    reset() { this.zero = null; this.samples = []; this.learnAt = null; this.px = 0; this.out = 0; this.at = null; }
    /** The straight-ahead angle: the middle of the first samples once they agree, then followed 0.05 ° a second (a
     *  middle, not a mean: a long bend moves it little). */
    learn(now, wheel, kmh) {
        if (typeof wheel !== 'number' || typeof kmh !== 'number' || kmh < LEARN_KMH || Math.abs(wheel) > LEARN_MAX) return;
        if (this.learnAt !== null && now >= this.learnAt && now - this.learnAt < LEARN_MS) return;
        this.learnAt = now;
        if (this.zero !== null) { const d = wheel - this.zero, s = FOLLOW * LEARN_MS / 1000; this.zero += Math.max(-s, Math.min(s, d)); return; }
        const a = this.samples; a.push(wheel); if (a.length < LEARN_N) return;
        const q = a.slice().sort((x, y) => x - y), at = (p) => q[Math.floor((q.length - 1) * p)];
        if (at(0.75) - at(0.25) <= LEARN_SPREAD || a.length >= LEARN_LAST) { this.zero = at(0.5); this.samples = []; }
    }
    /** The bend to draw: HUD px at the far end (+ right), in steps of 4; wheel and kmh null when not known (no speed: standing). */
    tick(now, wheel, kmh, indicator) {
        const dt = this.at === null || now < this.at ? 0 : Math.min(1000, now - this.at); this.at = now;
        const turning = !!indicator && indicator !== 'off';
        if (!turning) this.learn(now, wheel, kmh);
        let want = 0;
        if (typeof wheel === 'number') {
            const w = wheel - (this.zero || 0), a = Math.abs(w), play = Math.max(this.zero === null ? PLAY_NEW : PLAY, turning ? PLAY_SIGNAL : 0);
            if (a > play) want = farPx(curvature(Math.sign(w) * Math.min(a, (a - play) * 2), typeof kmh === 'number' ? kmh : 0));   // past the play it soon counts in full
        }
        this.px += (want - this.px) * (1 - Math.exp(-dt / TAU_MS));
        // a step is left only when well past it: a wheel held still does not flicker between two
        if (Math.abs(this.px - this.out) >= STEP * 0.75) this.out = Math.round(this.px / STEP) * STEP || 0;
        return this.out;
    }
}
module.exports = { LaneBend, curvature, farPx, STEP, FAR_PX, LEARN_N, LEARN_MS };
