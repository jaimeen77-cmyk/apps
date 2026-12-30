'use strict';
// (1.7.39, the user: a danger or vehicle alert, an open door, the parking radar, the greeting and the goodbye hide other
// apps' pictures on the HUD too) cluster-render's exclusive hides every layer below it, whichever app's. Set on the alert
// itself it would hide this app's own HUD face and features as well, so it is a layer of its own: a few black pixels
// (black is no light on a HUD) above the other apps' and below all of ours. The other apps' HUD layers known are content
// (Waze on Map) and overlay z 0 (the original Redline); our overlays start at z 11. The HUD face is a content layer: while this one is
// up it is lifted above it, in place (controller.js lift). The car's own HUD content is no layer of the renderer: it stays.
const Z = 5, MAP_Z = 6, FACE_Z = 7, S = 8;   // (1.7.46) the turn zoom map (zoom-map.js) between the two, under the face
class OthersOff {
    /** client: the plain one (not overlay-hold's, which the greeting holds hidden); face: the HUD's controller. */
    constructor(client, face, map) { this.client = client; this.face = face; this.map = map || null; this.ref = 0; this.on = false; }
    tick(on) {
        on = !!on; if (on === this.on) return on;
        if (on && !this.ref) {
            this.ref = this.client.image({ target: 'hud', klass: 'overlay', z: Z, x: 396, y: 236, w: S, h: S, iw: S, ih: S, exclusive: true, visible: false });
            if (!this.ref) return false;
            const px = Buffer.alloc(S * S * 4); for (let i = 3; i < px.length; i += 4) px[i] = 1;   // black, all but clear
            this.client.pixels(this.ref, null, px);
        }
        // the face goes up before and comes down after, so that it is never hidden with the others
        if (on) this.lift(true);
        this.client.set(this.ref, { visible: on });
        if (!on) this.lift(false);
        this.on = on; return on;
    }
    lift(up) { this.face.lift(up ? FACE_Z : null); if (this.map) this.map.lift(up ? MAP_Z : null); }
    close() { if (this.on) this.lift(false); if (this.ref) this.client.drop(this.ref); this.ref = 0; this.on = false; }
}
/** Whether one of them shows now. danger: the danger alerts' list while shown (the engine warm-up alone is no danger). */
function wanted(now) {
    const danger = (now.danger || []).some((x) => x.kind === 'pair' ? x.v.some((y) => y.kind !== 'warm') : x.kind !== 'warm');
    return !!(danger || now.road || now.vehicle || now.door || now.pdc || now.greeting);
}
module.exports = { OthersOff, wanted, Z, MAP_Z, FACE_Z };
