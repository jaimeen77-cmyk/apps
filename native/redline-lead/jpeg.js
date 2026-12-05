'use strict';
// 0.13.23 (the user's probe-2: USB song covers are JPEG, 300 x 300, in /mnt/share/ent/covers/): a small baseline JPEG
// reader for the car's Node 8: Huffman, 8 bit, 1 or 3 components with any sampling (4:4:4, 4:2:2, 4:2:0 ...), restart
// markers, YCbCr (or Adobe RGB) to RGB. Progressive and arithmetic-coded pictures are refused with an error.
const MAX_SIDE = 4096;
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
    35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63];
/** A Huffman table as code length -> {code: value} maps. */
function huff(counts, vals) {
    const t = []; let code = 0, k = 0;
    for (let len = 1; len <= 16; len++) { const m = {}; for (let i = 0; i < counts[len - 1]; i++) m[code++] = vals[k++]; t[len] = m; code <<= 1; }
    return t;
}
const COS = (() => { const c = new Float64Array(64); for (let x = 0; x < 8; x++) for (let u = 0; u < 8; u++) c[x * 8 + u] = (u === 0 ? Math.SQRT1_2 : 1) * Math.cos((2 * x + 1) * u * Math.PI / 16) / 2; return c; })();
/** The 8 x 8 inverse DCT of blk (natural order) into out (0..255, level shifted). */
function idct(blk, out) {
    const tmp = new Float64Array(64);
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let v = 0; v < 8; v++) s += COS[y * 8 + v] * blk[v * 8 + u]; tmp[y * 8 + u] = s; }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let u = 0; u < 8; u++) s += COS[x * 8 + u] * tmp[y * 8 + u]; const v = Math.round(s + 128); out[y * 8 + x] = v < 0 ? 0 : v > 255 ? 255 : v; }
}
/** {w, h, rgb} or throws. */
function decode(b) {
    if (!Buffer.isBuffer(b) || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('not jpeg');
    const qt = [], hd = [], ha = []; let frame = null, ri = 0, adobe = -1, i = 2;
    while (i + 4 <= b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1]; if (m === 0xff) { i++; continue; }
        if (m === 0xd8 || (m >= 0xd0 && m <= 0xd7) || m === 0x01) { i += 2; continue; }
        if (m === 0xd9) break;
        const n = b.readUInt16BE(i + 2), d = b.slice(i + 4, i + 2 + n); i += 2 + n;
        if (m === 0xdb) { for (let p = 0; p < d.length;) { const pq = d[p] >> 4, tq = d[p] & 15, q = new Int32Array(64); p++; for (let k = 0; k < 64; k++) { q[ZZ[k]] = pq ? d.readUInt16BE(p + k * 2) : d[p + k]; } p += pq ? 128 : 64; qt[tq] = q; } }
        else if (m === 0xc4) { for (let p = 0; p < d.length;) { const tc = d[p] >> 4, th = d[p] & 15, counts = d.slice(p + 1, p + 17); let tot = 0; for (let k = 0; k < 16; k++) tot += counts[k]; const t = huff(counts, d.slice(p + 17, p + 17 + tot)); (tc ? ha : hd)[th] = t; p += 17 + tot; } }
        else if (m === 0xdd) ri = d.readUInt16BE(0);
        else if (m === 0xee && d.toString('latin1', 0, 5) === 'Adobe' && d.length >= 12) adobe = d[11];
        else if (m === 0xc0 || m === 0xc1) {
            if (d[0] !== 8) throw new Error('depth ' + d[0]);
            const h = d.readUInt16BE(1), w = d.readUInt16BE(3), nc = d[5], comps = [];
            if (!w || !h || w > MAX_SIDE || h > MAX_SIDE) throw new Error('size ' + w + 'x' + h);
            if (nc !== 1 && nc !== 3) throw new Error('components ' + nc);
            for (let k = 0; k < nc; k++) comps.push({ id: d[6 + k * 3], h: d[7 + k * 3] >> 4 || 1, v: d[7 + k * 3] & 15 || 1, tq: d[8 + k * 3] });
            frame = { w, h, comps };
        }
        else if (m >= 0xc2 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) throw new Error(m === 0xc2 ? 'progressive' : 'kind ' + m.toString(16));
        else if (m === 0xda) { if (!frame) throw new Error('no frame'); i = scan(b, i, d, frame, qt, hd, ha, ri); }
    }
    if (!frame || !frame.comps[0].px) throw new Error('no picture');
    return colour(frame, adobe);
}
/** One baseline scan from i (interleaved MCUs, or one component's own blocks); returns where its data ends. */
function scan(b, i, d, frame, qt, hd, ha, ri) {
    const ns = d[0], sc = [];
    for (let k = 0; k < ns; k++) { const c = frame.comps.find((x) => x.id === d[1 + k * 2]); if (!c) throw new Error('component'); c.td = d[2 + k * 2] >> 4; c.ta = d[2 + k * 2] & 15; sc.push(c); }
    const hmax = Math.max.apply(null, frame.comps.map((c) => c.h)), vmax = Math.max.apply(null, frame.comps.map((c) => c.v));
    const mcuX = Math.ceil(frame.w / (8 * hmax)), mcuY = Math.ceil(frame.h / (8 * vmax));
    frame.comps.forEach((c) => { if (!c.px) { c.bw = mcuX * c.h * 8; c.bh = mcuY * c.v * 8; c.px = new Uint8Array(c.bw * c.bh); } });
    sc.forEach((c) => { c.pred = 0; });
    let pos = i, bits = 0, nb = 0;
    const bit = () => {
        if (!nb) {
            let x = 0;
            if (pos < b.length) { x = b[pos];
                if (x !== 0xff) pos++; else if (b[pos + 1] === 0) pos += 2; else x = 0;   // at a marker: zeros, the marker kept
            }
            bits = x; nb = 8;
        }
        nb--; return (bits >> nb) & 1;
    };
    const receive = (n) => { let v = 0; for (let k = 0; k < n; k++) v = (v << 1) | bit(); return v; };
    const extend = (v, n) => n && v < (1 << (n - 1)) ? v - (1 << n) + 1 : v;
    const sym = (t) => { if (!t) throw new Error('no table'); let code = 0; for (let len = 1; len <= 16; len++) { code = (code << 1) | bit(); const m = t[len]; if (m && m[code] !== undefined) return m[code]; } throw new Error('bad code'); };
    const restart = () => { nb = 0; while (pos + 1 < b.length && !(b[pos] === 0xff && b[pos + 1] >= 0xd0 && b[pos + 1] <= 0xd7)) pos++; pos += 2; sc.forEach((c) => { c.pred = 0; }); };
    const blk = new Int32Array(64), out = new Uint8Array(64);
    const block = (c, bx, by) => {
        blk.fill(0); const q = qt[c.tq]; if (!q) throw new Error('no quant');
        const t = sym(hd[c.td]); c.pred += t ? extend(receive(t), t) : 0; blk[0] = c.pred * q[0];
        for (let k = 1; k < 64;) { const rs = sym(ha[c.ta]), r = rs >> 4, s = rs & 15;
            if (!s) { if (r !== 15) break; k += 16; continue; }
            k += r; if (k > 63) break; blk[ZZ[k]] = extend(receive(s), s) * q[ZZ[k]]; k++; }
        idct(blk, out);
        for (let y = 0; y < 8; y++) { const row = (by + y) * c.bw + bx; for (let x = 0; x < 8; x++) c.px[row + x] = out[y * 8 + x]; }
    };
    if (ns === 1) {   // one component alone: its own blocks over its own size
        const c = sc[0], cw = Math.ceil(Math.ceil(frame.w * c.h / hmax) / 8), ch = Math.ceil(Math.ceil(frame.h * c.v / vmax) / 8);
        for (let k = 0; k < cw * ch; k++) { if (ri && k && k % ri === 0) restart(); block(c, (k % cw) * 8, Math.floor(k / cw) * 8); }
    } else {
        for (let n = 0; n < mcuX * mcuY; n++) {
            if (ri && n && n % ri === 0) restart();
            const mx = n % mcuX, my = Math.floor(n / mcuX);
            sc.forEach((c) => { for (let v = 0; v < c.v; v++) for (let h = 0; h < c.h; h++) block(c, (mx * c.h + h) * 8, (my * c.v + v) * 8); });
        }
    }
    while (pos + 1 < b.length && !(b[pos] === 0xff && b[pos + 1] !== 0 && !(b[pos + 1] >= 0xd0 && b[pos + 1] <= 0xd7))) pos++;
    return pos;
}
/** The components (scaled up to full size) as RGB. */
function colour(f, adobe) {
    const w = f.w, h = f.h, rgb = Buffer.alloc(w * h * 3), hmax = Math.max.apply(null, f.comps.map((c) => c.h)), vmax = Math.max.apply(null, f.comps.map((c) => c.v));
    const at = (c, x, y) => c.px[Math.floor(y * c.v / vmax) * c.bw + Math.floor(x * c.h / hmax)];
    const ycc = f.comps.length === 3 && adobe !== 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 3;
        if (f.comps.length === 1) { rgb[o] = rgb[o + 1] = rgb[o + 2] = at(f.comps[0], x, y); continue; }
        const a = at(f.comps[0], x, y), p = at(f.comps[1], x, y), q = at(f.comps[2], x, y);
        if (!ycc) { rgb[o] = a; rgb[o + 1] = p; rgb[o + 2] = q; continue; }
        const cb = p - 128, cr = q - 128, cl = (v) => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
        rgb[o] = cl(a + 1.402 * cr); rgb[o + 1] = cl(a - 0.344136 * cb - 0.714136 * cr); rgb[o + 2] = cl(a + 1.772 * cb);
    }
    return { w, h, rgb };
}
module.exports = { decode };
