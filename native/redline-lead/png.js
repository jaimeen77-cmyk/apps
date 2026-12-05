'use strict';
// 0.13.22 (the user: the song's cover picture on the HUD): a small PNG reader for the car's cover files (Android Auto's
// /var/cache/projectedmodes/aapd-cover-art-<n>.png), on the car's Node 8 with its zlib: 8 / 16 bit, grey, RGB, palette,
// grey + alpha, RGBA, not interlaced. The picture comes out as RGB on black, then cut to a square and made small
// (thumb) for the app.
const zlib = require('zlib');
const MAX_SIDE = 4096;
/** {w, h, rgb} or throws. */
function decode(b) {
    if (!Buffer.isBuffer(b) || b.length < 33 || b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error('not png');
    let i = 8, w = 0, h = 0, depth = 0, type = 0, inter = 0, pal = null, trns = null; const idat = [];
    while (i + 8 <= b.length) {
        const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), d = b.slice(i + 8, i + 8 + n); i += 12 + n;
        if (t === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; inter = d[12]; }
        else if (t === 'PLTE') pal = d;
        else if (t === 'tRNS') trns = d;
        else if (t === 'IDAT') idat.push(d);
        else if (t === 'IEND') break;
    }
    if (!w || !h || w > MAX_SIDE || h > MAX_SIDE) throw new Error('size ' + w + 'x' + h);
    if (inter) throw new Error('interlaced');
    if (depth !== 8 && depth !== 16) throw new Error('depth ' + depth);
    const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type]; if (!ch) throw new Error('type ' + type);
    if (type === 3 && (!pal || depth !== 8)) throw new Error('palette');
    const raw = zlib.inflateSync(Buffer.concat(idat)), bpp = ch * depth / 8, stride = w * bpp;
    if (raw.length < h * (stride + 1)) throw new Error('short data');
    const cur = Buffer.alloc(stride), prev = Buffer.alloc(stride), rgb = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], o = y * (stride + 1) + 1;
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? cur[x - bpp] : 0, up = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let v = raw[o + x];
            if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
            else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
            cur[x] = v & 255;
        }
        for (let x = 0; x < w; x++) {
            const s = x * bpp, step = depth / 8, px = (k) => cur[s + k * step];   // 16 bit: the high byte
            let r, g, bl, al = 255;
            if (type === 0) { r = g = bl = px(0); } else if (type === 4) { r = g = bl = px(0); al = px(1); }
            else if (type === 2) { r = px(0); g = px(1); bl = px(2); } else if (type === 6) { r = px(0); g = px(1); bl = px(2); al = px(3); }
            else { const k = cur[s]; r = pal[k * 3] || 0; g = pal[k * 3 + 1] || 0; bl = pal[k * 3 + 2] || 0; if (trns && k < trns.length) al = trns[k]; }
            const d = (y * w + x) * 3; rgb[d] = r * al / 255; rgb[d + 1] = g * al / 255; rgb[d + 2] = bl * al / 255;
        }
        cur.copy(prev);
    }
    return { w, h, rgb };
}
/** The middle square of the picture, averaged down to size x size: an RGB Buffer. */
function thumb(img, size) {
    const s = Math.min(img.w, img.h), x0 = (img.w - s) >> 1, y0 = (img.h - s) >> 1, out = Buffer.alloc(size * size * 3);
    for (let ty = 0; ty < size; ty++) for (let tx = 0; tx < size; tx++) {
        const ax = x0 + Math.floor(tx * s / size), bx = Math.max(ax + 1, x0 + Math.floor((tx + 1) * s / size));
        const ay = y0 + Math.floor(ty * s / size), by = Math.max(ay + 1, y0 + Math.floor((ty + 1) * s / size));
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = ay; y < by; y++) for (let x = ax; x < bx; x++) { const i = (y * img.w + x) * 3; r += img.rgb[i]; g += img.rgb[i + 1]; b += img.rgb[i + 2]; n++; }
        const o = (ty * size + tx) * 3; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
    }
    return out;
}
module.exports = { decode, thumb };
