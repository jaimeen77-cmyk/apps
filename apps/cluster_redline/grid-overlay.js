'use strict';
// The HUD coordinate grid (1.4.2, QR log collection → HUD grid): the whole HUD picture (800 x 480) ruled every 50 px
// (yellow every 100), its x and y written in several rows and columns, so a photo of the windscreen tells where it cuts
// the picture off (display-config HUD_VIEW). Shown while that screen asks for it (the layoutPreview marker hud:Grid,
// ended with the settings screen); one picture, drawn once.
// (1.6.82) On the smaller HUD, which shows more to the sides (display-config VIEW_SMALL), from x -50 to 850.
const D = require('./display-config'), H = 480;
function drawGrid() {
    const { Canvas } = require('./kit/canvas'), X = D.isSmallHud() ? 50 : 0, W = 800 + 2 * X, cv = new Canvas(W, H); cv.clear([0, 0, 0, 0]);
    for (let x = 0; x <= W; x += 50) { const major = (x - X) % 100 === 0; cv.fillRect(Math.min(W - 2, x), 0, major ? 2 : 1, H, major ? [255, 220, 0, 255] : [80, 200, 255, 190]); }
    for (let y = 0; y <= H; y += 50) { const major = y % 100 === 0; cv.fillRect(0, Math.min(H - 2, y), W, major ? 2 : 1, major ? [255, 220, 0, 255] : [80, 200, 255, 190]); }
    for (let y = 25; y < H; y += 100) for (let x = 0; x < W; x += 50) cv.text('x' + (x - X), x + 3, y + 6, 13, (x - X) % 100 === 0 ? '#ffdc00' : '#8fd8ff', { literal: true, font: 'bold' });
    for (let x = 25; x < W; x += 100) for (let y = 50; y < H; y += 50) cv.text('y' + y, x + 3, y - 4, 13, y % 100 === 0 ? '#ff8ad8' : '#c9a8ff', { literal: true, font: 'bold' });
    return cv;
}
class GridOverlay {
    constructor(client) { this.client = client; this.layer = null; }
    tick(on) {
        if (!on) { this.hide(); return false; }
        let l = this.layer;
        const small = D.isSmallHud(), X = small ? 50 : 0, W = 800 + 2 * X; if (l && l.small !== small) { this.close(); l = null; }
        if (!l) { const ref = this.client.image({ target: 'hud', klass: 'overlay', z: 30, x: 0 - X, y: 0, w: W, h: H, iw: W, ih: H, visible: false }); if (!ref) return false; l = this.layer = { ref, small, drawn: false, visible: false }; }
        if (!l.drawn) { const im = drawGrid(); this.client.pixels(l.ref, null, Buffer.from(im.d.buffer, im.d.byteOffset, im.d.byteLength)); l.drawn = true; }
        if (!l.visible) { this.client.set(l.ref, { visible: true }); l.visible = true; }
        return true;
    }
    // (1.4.47) given back when hidden: 800 x 480, about 1.5 MB of the renderer's pixel memory every app shares, for a
    // screen used now and then (it was held until the app restarted)
    hide() { this.close(); }
    close() { if (this.layer) this.client.drop(this.layer.ref); this.layer = null; }
}
module.exports = { GridOverlay, drawGrid };
